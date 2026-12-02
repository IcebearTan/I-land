"""阶段三三波分层推送（winter / winter_prep / christmas）服务端门控与 Donut 摘要契约单测。"""
from __future__ import annotations

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.db import engine
from app.main import app
from app.warehouse_service import build_interior_decor_snapshot, build_study_decor_snapshot
from .conftest import current_login


def _login(client: TestClient, account: str = "bear") -> None:
    res = client.post("/api/auth/login", json={"name": current_login(client, account), "password": "123456"})
    assert res.status_code == 200


def test_wave1_pure_winter_gates_christmas_outfit_and_warehouse(monkeypatch):
    monkeypatch.setenv("ILAND_SEASON", "winter")
    monkeypatch.delenv("ILAND_DECOR_ENABLED", raising=False)
    monkeypatch.delenv("ILAND_CHRISTMAS_OUTFIT_ENABLED", raising=False)
    monkeypatch.setenv("ILAND_AGENT_TOKENS", "bear:tok-bear,her:tok-her")
    monkeypatch.setenv("ILAND_AGENT_ALLOW_TESTCLIENT", "1")

    with TestClient(app) as client:
        meta = client.get("/api/meta").json()
        assert meta["season"] == "winter"
        assert meta["features"]["decor_enabled"] is False
        assert meta["features"]["christmas_outfit_enabled"] is False
        assert meta["features"]["unlocked_outfits"] == ["default", "summer_cat", "winter"]

        _login(client, "bear")
        try:
            # 衣橱：仅开放前 3 套，允许穿冬装，禁止穿圣诞装
            w = client.get("/api/wardrobe").json()
            assert [o["id"] for o in w["outfits"]] == ["default", "summer_cat", "winter"]
            assert client.put("/api/wardrobe/outfit", json={"outfit": "winter"}).status_code == 200
            assert client.put("/api/wardrobe/outfit", json={"outfit": "christmas"}).status_code == 403

            # 共享仓库 / 快递 / 摆放接口在第一波全部 403 拦截
            assert client.get("/api/warehouse").status_code == 403
            assert client.post(
                "/api/warehouse/parcels",
                json={
                    "box_style": "kraft_red",
                    "card_title": "test",
                    "card_body": "",
                    "items": [{"item_id": "xmas_tree", "qty": 1}],
                },
            ).status_code == 403

            # Donut Agent digest 同步暴露波次门控与零剧透状态
            digest = client.get("/api/agent/digest", headers={"Authorization": "Bearer tok-bear"}).json()
            assert digest["island"]["season"] == "winter"
            assert digest["island"]["features"]["decor_enabled"] is False
            assert digest["wardrobe"]["unlocked_outfits"] == ["default", "summer_cat", "winter"]
            assert digest["warehouse"]["enabled"] is False

            # 房间快照不泄露摆放或快递
            with Session(engine) as s:
                home_snap = build_interior_decor_snapshot(s)
                study_snap = build_study_decor_snapshot(s)
            assert home_snap["placements"] == []
            assert home_snap["pending_parcels"] == []
            assert study_snap["placements"] == []
        finally:
            client.put("/api/wardrobe/outfit", json={"outfit": "default"})


def test_wave2_and_wave3_unlock_decor_parcels_and_christmas_outfit(monkeypatch):
    monkeypatch.setenv("ILAND_AGENT_TOKENS", "bear:tok-bear,her:tok-her")
    monkeypatch.setenv("ILAND_AGENT_ALLOW_TESTCLIENT", "1")

    with TestClient(app) as client:
        _login(client, "bear")
        try:
            for wave_season in ("winter_prep", "christmas"):
                monkeypatch.setenv("ILAND_SEASON", wave_season)
                monkeypatch.delenv("ILAND_DECOR_ENABLED", raising=False)
                monkeypatch.delenv("ILAND_CHRISTMAS_OUTFIT_ENABLED", raising=False)

                meta = client.get("/api/meta").json()
                assert meta["season"] == wave_season
                assert meta["features"]["decor_enabled"] is True
                assert meta["features"]["christmas_outfit_enabled"] is True
                assert "christmas" in meta["features"]["unlocked_outfits"]

                assert client.put("/api/wardrobe/outfit", json={"outfit": "christmas"}).status_code == 200
                assert client.get("/api/warehouse").status_code == 200

                digest = client.get("/api/agent/digest", headers={"Authorization": "Bearer tok-bear"}).json()
                assert digest["island"]["season"] == wave_season
                assert digest["island"]["features"]["decor_enabled"] is True
                assert digest["warehouse"]["enabled"] is True

            # 支持显式环境变量关闭仓库（即使季节处于 winter_prep）
            monkeypatch.setenv("ILAND_SEASON", "winter_prep")
            monkeypatch.setenv("ILAND_DECOR_ENABLED", "0")
            assert client.get("/api/warehouse").status_code == 403
        finally:
            monkeypatch.delenv("ILAND_DECOR_ENABLED", raising=False)
            client.put("/api/wardrobe/outfit", json={"outfit": "default"})


def test_garden_winter_waves_and_off_season_care(monkeypatch):
    """第一波纯冬令（4 冬花 + 草莓/栗子，0 圣诞剧透）、旧花跨季暖床护养，以及第二波圣诞限定解锁。"""
    from sqlmodel import Session
    from app.db import engine
    from app.models import GardenPlot

    monkeypatch.setenv("ILAND_AGENT_TOKENS", "bear:tok-bear,her:tok-her")
    monkeypatch.setenv("ILAND_AGENT_ALLOW_TESTCLIENT", "1")
    monkeypatch.delenv("ILAND_SEASON", raising=False)

    with TestClient(app) as client:
        login = client.post("/api/auth/login", json={"name": current_login(client, "bear"), "password": "123456"})
        assert login.status_code == 200
        try:
            # 1) 常规季先在 0 号格种一株暖阳向日葵
            client.delete("/api/garden/plots/0")
            client.delete("/api/garden/plots/1")
            client.delete("/api/garden/plots/2")
            assert client.post("/api/garden/plots/0/plant", json={"flower_id": "sunflower"}).status_code == 200

            # 2) 切入第一波纯冬态（winter）
            monkeypatch.setenv("ILAND_SEASON", "winter")
            g1 = client.get("/api/garden").json()
            assert g1["season"] == "winter"
            ids_w1 = {item["id"] for item in g1["almanac"]}
            assert {"snowdrop", "camellia", "wintersweet", "winterberry", "strawberry", "chestnut", "cotton"}.issubset(ids_w1)
            # 第一波严格不剧透圣诞限定一品红与槲寄生
            assert "poinsettia" not in ids_w1
            assert "mistletoe" not in ids_w1
            # 0 号格旧春夏花跨季留存，不枯萎且可照常照料
            assert g1["plots"][0]["flower_id"] == "sunflower"
            assert g1["plots"][0]["off_season"] is True
            assert client.post("/api/garden/plots/0/water").status_code == 200

            # 非当季春夏花 & 未开放第二波节日花均不能新播
            assert client.post("/api/garden/plots/1/plant", json={"flower_id": "daisy"}).status_code == 400
            assert client.post("/api/garden/plots/1/plant", json={"flower_id": "poinsettia"}).status_code == 400

            # 播下霜糖草莓（冬日可食作物），催熟并采收入篮 -> 自动解锁暖冬甜栗
            p_sb = client.post("/api/garden/plots/1/plant", json={"flower_id": "strawberry", "note": "冬日第一颗草莓"})
            assert p_sb.status_code == 200
            with Session(engine) as db:
                plot1 = db.get(GardenPlot, 1)
                assert plot1 is not None
                plot1.planted_at_ms -= 30 * 3600 * 1000
                db.add(plot1)
                db.commit()
            hv = client.post("/api/garden/plots/1/harvest", json={"send_to_partner": False})
            assert hv.status_code == 200
            st_after = hv.json()["state"]
            assert st_after["stats"]["edible_basket_count"] >= 1
            almanac_w1 = {it["id"]: it for it in st_after["almanac"]}
            assert almanac_w1["strawberry"]["edible"] is True
            assert almanac_w1["strawberry"]["category"] == "crop"
            assert almanac_w1["chestnut"]["unlocked"] is True

            # Donut digest 同步返回当季可播列表，无圣诞剧透
            digest_w1 = client.get("/api/agent/digest", headers={"Authorization": "Bearer tok-bear"}).json()
            plantable_w1 = {f["id"] for f in digest_w1["garden"]["plantable_flowers"]}
            assert {"snowdrop", "camellia", "wintersweet", "strawberry", "chestnut"}.issubset(plantable_w1)
            assert "sunflower" not in plantable_w1
            assert "poinsettia" not in plantable_w1

            # 3) 切入第二波（winter_prep）：正式开放绒星一品红与星夜槲寄生
            monkeypatch.setenv("ILAND_SEASON", "winter_prep")
            g2 = client.get("/api/garden").json()
            almanac_w2 = {it["id"]: it for it in g2["almanac"]}
            assert almanac_w2["poinsettia"]["unlocked"] is True
            assert almanac_w2["poinsettia"]["in_season"] is True
            assert "mistletoe" in almanac_w2
            assert client.post("/api/garden/plots/2/plant", json={"flower_id": "poinsettia"}).status_code == 200
        finally:
            client.delete("/api/garden/plots/0")
            client.delete("/api/garden/plots/1")
            client.delete("/api/garden/plots/2")
            monkeypatch.delenv("ILAND_SEASON", raising=False)
