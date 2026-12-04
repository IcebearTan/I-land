"""全岛 6 场景实时同屏、WS 轻量位置同步、跨房间在线足迹与花圃实时刷新测试。"""

from uuid import uuid4

import pytest
from starlette.websockets import WebSocketDisconnect

from app.room_runtime import room_runtimes
from .conftest import current_login

ORIGIN = {"origin": "http://testserver"}


def login(client, account: str):
    res = client.post(
        "/api/auth/login",
        json={"name": current_login(client, account), "password": "123456"},
    )
    assert res.status_code == 200, res.text


def join(client, room: str, **extra):
    res = client.post(
        f"/api/rooms/{room}/join",
        json={"client_id": str(uuid4()), **extra},
        headers=ORIGIN,
    )
    assert res.status_code == 200
    return res.json()


def test_island_and_garden_rooms_presence_and_cross_transfer(client, second_client):
    login(client, "bear")
    login(second_client, "her")

    j_island = join(client, "island", x=310, y=420, facing="right")
    snap = j_island["snapshot"]
    assert snap["room"] == "island"
    assert snap["online_rooms"] == {"bear": "island"}
    assert snap["members"][0]["x"] == 310.0
    assert snap["members"][0]["y"] == 420.0
    assert snap["members"][0]["facing"] == "right"

    pres = second_client.get("/api/presence").json()["visit"]
    assert pres["online_room"] == "island"

    j_garden = join(client, "garden", x=160, y=148, facing="up")
    assert j_garden["snapshot"]["room"] == "garden"
    assert j_garden["snapshot"]["online_rooms"] == {"bear": "garden"}
    assert room_runtimes["island"].members == {}

    pres2 = second_client.get("/api/presence").json()["visit"]
    assert pres2["online_room"] == "garden"

    digest = second_client.get("/api/agent/digest").json()
    assert set(digest["rooms"].keys()) == {"island", "garden", "seaside", "interior", "study", "grove"}
    assert digest["presence"]["online_room"] == "garden"


def test_ws_move_broadcasts_lightweight_pos_and_rejects_invalid(client, second_client):
    login(client, "bear")
    login(second_client, "her")

    one = join(client, "island", x=200, y=200, facing="down")
    two = join(second_client, "island", x=240, y=220, facing="left")

    with (
        client.websocket_connect(f"/api/rooms/island/events?lease_id={one['lease_id']}", headers=ORIGIN) as ws1,
        second_client.websocket_connect(f"/api/rooms/island/events?lease_id={two['lease_id']}", headers=ORIGIN) as ws2,
    ):
        assert ws1.receive_json()["room"] == "island"
        assert ws2.receive_json()["room"] == "island"

        ws1.send_json({"type": "move", "x": 325.5, "y": 410.25, "facing": "right", "moving": True})
        pos_msg = ws2.receive_json()
        assert pos_msg == {
            "type": "pos",
            "room": "island",
            "account": "bear",
            "x": 325.5,
            "y": 410.25,
            "facing": "right",
            "moving": True,
        }

        # 非法消息依然按 1008 关闭
        ws1.send_json({"type": "hack", "rate": 120})
        with pytest.raises(WebSocketDisconnect) as err:
            ws1.receive_json()
        assert err.value.code == 1008


def test_cross_room_presence_push_and_garden_rev_sync(client, second_client):
    login(client, "bear")
    login(second_client, "her")

    one = join(client, "garden", x=160, y=150)
    with client.websocket_connect(f"/api/rooms/garden/events?lease_id={one['lease_id']}", headers=ORIGIN) as ws1:
        init = ws1.receive_json()
        base_rev = init["garden_rev"]

        # 她在主岛上线，在花圃里的 bear 立刻收到跨房间 presence 帧
        join(second_client, "island", x=180, y=260)
        pres_evt = ws1.receive_json()
        assert pres_evt["type"] == "presence"
        assert pres_evt["online_rooms"] == {"bear": "garden", "her": "island"}

        # 她在花圃种花，bear 的花圃 WS 立刻收到 garden_rev 递增快照
        plant_res = second_client.post("/api/garden/plots/0/plant", json={"flower_id": "sunflower", "note": "向日葵"})
        assert plant_res.status_code == 200, plant_res.text
        updated = ws1.receive_json()
        assert updated["room"] == "garden"
        assert updated["garden_rev"] > base_rev

        # 清理测试种下的 0 号格，避免污染后续共享临时库的花圃测试
        clear_res = second_client.delete("/api/garden/plots/0")
        assert clear_res.status_code == 200
        cleared = ws1.receive_json()
        assert cleared["garden_rev"] > updated["garden_rev"]
