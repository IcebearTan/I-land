"""海风花圃专项测试：2x3 槽位、慢节奏成长、双人照料、幂等采收、图鉴解锁、花束礼物、花瓶与 digest。"""

from sqlmodel import Session

from app.db import engine
from app.garden_service import GARDEN_SLOTS, WATER_COOLDOWN_SEC
from app.models import GardenPlot
from tests.conftest import current_login


def _login(c, account: str):
    res = c.post("/api/auth/login", json={"name": current_login(c, account), "password": "123456"})
    assert res.status_code == 200


def _fast_forward_plot(slot: int, hours: int = 40):
    """仅用于测试：将指定槽位种植时间前推 N 小时以验证服务端成熟结算。"""
    with Session(engine) as db:
        plot = db.get(GardenPlot, slot)
        assert plot is not None
        plot.planted_at_ms -= hours * 3600 * 1000
        db.add(plot)
        db.commit()


def test_garden_auth_and_initial_state(client):
    client.post("/api/auth/logout")
    assert client.get("/api/garden").status_code == 401

    _login(client, "bear")
    res = client.get("/api/garden")
    assert res.status_code == 200
    data = res.json()
    assert data["slot_count"] == GARDEN_SLOTS == 6
    assert len(data["plots"]) == 6
    assert len(data["almanac"]) == 8
    starters = {item["id"] for item in data["almanac"] if item["unlocked"]}
    assert starters == {"sunflower", "daisy", "bluebell", "tulip"}


def test_plant_water_co_nurture_and_note(client, second_client):
    _login(client, "bear")
    _login(second_client, "her")

    # 未解锁的种子不能种
    locked = client.post("/api/garden/plots/0/plant", json={"flower_id": "rose"})
    assert locked.status_code == 400

    # 种下暖阳向日葵并附木牌
    p = client.post("/api/garden/plots/0/plant", json={"flower_id": "sunflower", "note": "留给你一起收"})
    assert p.status_code == 200
    slot0 = p.json()["state"]["plots"][0]
    assert slot0["flower_id"] == "sunflower"
    assert slot0["stage"] == "seed"
    assert slot0["note"] == "留给你一起收"
    assert slot0["can_water"] is True

    # 同一格不能重复种
    assert client.post("/api/garden/plots/0/plant", json={"flower_id": "daisy"}).status_code == 409

    # 小熊首次浇水（12h * 15% = 1.8h 加速），进入 6h 冷却
    w1 = client.post("/api/garden/plots/0/water")
    assert w1.status_code == 200
    assert w1.json()["triggered_co_nurture"] is False
    assert w1.json()["cooldown_seconds"] == WATER_COOLDOWN_SEC
    assert w1.json()["state"]["plots"][0]["can_water"] is False
    assert w1.json()["state"]["plots"][0]["soil_wet"] is True

    # 冷却中不能连浇
    assert client.post("/api/garden/plots/0/water").status_code == 409

    # 另一半来浇水：触发双人照料 + 额外加速
    w2 = second_client.post("/api/garden/plots/0/water")
    assert w2.status_code == 200
    assert w2.json()["triggered_co_nurture"] is True
    slot0_after = w2.json()["state"]["plots"][0]
    assert slot0_after["co_nurtured"] is True
    assert set(slot0_after["watered_by"]) == {"bear", "her"}
    assert slot0_after["progress"] >= 0.44  # 15% + 15% + 15% = 45%

    # 更新木牌
    n = second_client.put("/api/garden/plots/0/note", json={"note": "我来帮你浇过水啦"})
    assert n.status_code == 200
    assert n.json()["state"]["plots"][0]["note"] == "我来帮你浇过水啦"


def test_harvest_unlock_bouquet_vase_and_digest(client, second_client):
    _login(client, "bear")
    _login(second_client, "her")

    # 没成熟不能采收
    assert client.post("/api/garden/plots/0/harvest").status_code == 400

    # 让 0 号格成熟并采收入篮
    _fast_forward_plot(0, hours=20)
    hv1 = client.post("/api/garden/plots/0/harvest", json={"send_to_partner": False})
    assert hv1.status_code == 200
    info = hv1.json()["harvested"]
    assert info["flower_id"] == "sunflower"
    assert info["co_nurtured"] is True
    assert info["is_new_discovery"] is True
    assert info["is_new_starlight"] is True

    # 重复采收返回 409，绝不复制
    assert second_client.post("/api/garden/plots/0/harvest").status_code == 409

    # 再种一朵小雏菊、成熟并直接扎花束送给对方（同时触发累计 2 朵解锁蜜桃小蔷薇）
    assert client.post("/api/garden/plots/1/plant", json={"flower_id": "daisy"}).status_code == 200
    _fast_forward_plot(1, hours=20)
    hv2 = client.post(
        "/api/garden/plots/1/harvest",
        json={"send_to_partner": True, "message": "送你一束今天刚开的小雏菊"},
    )
    assert hv2.status_code == 200
    bouquet_id = hv2.json()["harvested"]["bouquet_id"]
    assert bouquet_id is not None

    # 蜜桃小蔷薇已解锁
    almanac = {item["id"]: item for item in hv2.json()["state"]["almanac"]}
    assert almanac["rose"]["unlocked"] is True
    assert almanac["sunflower"]["my_basket"] == 1

    # 从花篮再送一朵向日葵，且送完后不能再超发
    s1 = client.post("/api/garden/bouquets", json={"flower_id": "sunflower", "message": "向阳花给你"})
    assert s1.status_code == 200
    assert client.post("/api/garden/bouquets", json={"flower_id": "sunflower"}).status_code == 409

    # 送花人自己不能拆对方的花束
    assert client.post(f"/api/garden/bouquets/{bouquet_id}/open").status_code == 403

    # /api/agent/digest 包含 garden 摘要且不泄露未拆花束正文
    digest = second_client.get("/api/agent/digest").json()
    assert "garden" in digest
    assert digest["garden"]["stats"]["unopened_bouquets"] >= 2
    top_b = digest["garden"]["latest_unopened_bouquet"]
    assert top_b is not None
    assert "message" not in top_b

    # 收花人拆封
    opened = second_client.post(f"/api/garden/bouquets/{bouquet_id}/open")
    assert opened.status_code == 200
    b_map = {b["id"]: b for b in opened.json()["state"]["bouquets"]}
    assert b_map[bouquet_id]["unread"] is False
    assert b_map[bouquet_id]["message"] == "送你一束今天刚开的小雏菊"

    # 园艺台花瓶插花与清空
    v1 = second_client.put("/api/garden/vase", json={"flower_id": "sunflower", "co_nurtured": True})
    assert v1.status_code == 200
    assert v1.json()["state"]["vase"]["flower_id"] == "sunflower"
    assert v1.json()["state"]["vase"]["co_nurtured"] is True

    # 未收获/未收到的花不能插进花瓶
    assert second_client.put("/api/garden/vase", json={"flower_id": "cotton"}).status_code == 400

    # 清空花瓶 & 铲除空位测试
    v0 = client.put("/api/garden/vase", json={"flower_id": ""})
    assert v0.status_code == 200
    assert v0.json()["state"]["vase"]["flower_id"] == ""

    assert client.post("/api/garden/plots/2/plant", json={"flower_id": "rose"}).status_code == 200
    clr = client.delete("/api/garden/plots/2")
    assert clr.status_code == 200
    assert clr.json()["state"]["plots"][2]["stage"] == "empty"
