"""阶段 3B 后端测试：双人共享仓库、手工圣诞快递、防剧透、防堵门摆放校验与实时客厅广播。"""
from datetime import datetime
from uuid import uuid4

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.db import engine
from app.main import app
from app.models import GardenBouquet, Note, TreeCapsule
from .conftest import current_login


def _login(client: TestClient, account: str) -> None:
    res = client.post("/api/auth/login", json={"name": current_login(client, account), "password": "123456"})
    assert res.status_code == 200, res.text


def test_warehouse_parcel_lifecycle_and_zero_spoiler():
    with TestClient(app) as bear, TestClient(app) as her:
        _login(bear, "bear")
        _login(her, "her")
        lease_h = None
        try:
            # 1. 非小熊禁止寄送手工圣诞快递
            r_forbid = her.post(
                "/api/warehouse/parcels",
                json={
                    "box_style": "kraft_red",
                    "card_title": "test",
                    "card_body": "no",
                    "items": [{"item_id": "xmas_tree", "qty": 1}],
                },
            )
            assert r_forbid.status_code == 403

            # 2. 小熊寄送一份圣诞快递
            r_send = bear.post(
                "/api/warehouse/parcels",
                json={
                    "box_style": "pine_gold",
                    "card_title": "第一箱圣诞惊喜",
                    "card_body": "先把圣诞树和圣诞袜送进客厅！",
                    "items": [
                        {"item_id": "xmas_tree", "qty": 1},
                        {"item_id": "stockings_garland", "qty": 1},
                    ],
                },
            )
            assert r_send.status_code == 201, r_send.text
            parcel_id = r_send.json()["parcel"]["id"]

            # 3. 未签收前，Yearning 视角严格零剧透（看不见 card_title/card_body/items，也不暴露未解锁目录）
            wh_her = her.get("/api/warehouse").json()
            assert wh_her["can_send_parcel"] is False
            assert wh_her["catalog"] == []
            assert wh_her["fixture_styles"] == []
            pending = [p for p in wh_her["parcels"] if p["id"] == parcel_id][0]
            assert pending["signed_at"] is None
            assert pending["item_count"] == 2
            assert pending["card_title"] == ""
            assert pending["card_body"] == ""
            assert pending["items"] == []

            # 4. 小熊不能替她签收拆箱
            r_bear_sign = bear.post(f"/api/warehouse/parcels/{parcel_id}/sign")
            assert r_bear_sign.status_code == 403

            # 5. 加入客厅房间后，房间快照里实时包含 pending_parcels
            join = her.post(
                "/api/rooms/interior/join",
                json={"client_id": str(uuid4()), "page_id": str(uuid4()), "entry_generation": 1},
            )
            assert join.status_code == 200
            lease_h = join.json()["lease_id"]
            snap = join.json()["snapshot"]
            assert any(p["id"] == parcel_id for p in snap["pending_parcels"])

            # 6. Yearning 签收拆箱 → 返回完整卡片 + 装饰入共享仓库
            r_sign = her.post(f"/api/warehouse/parcels/{parcel_id}/sign")
            assert r_sign.status_code == 200, r_sign.text
            signed = r_sign.json()
            assert signed["parcel"]["card_title"] == "第一箱圣诞惊喜"
            assert signed["parcel"]["card_body"] == "先把圣诞树和圣诞袜送进客厅！"
            assert signed["inventory"]["xmas_tree"] == 1
            assert signed["inventory"]["stockings_garland"] == 1

            # 7. 客厅自由摆放校验：挡住大门通道必须被拒绝 (422)
            r_block = her.put(
                "/api/warehouse/placements",
                json={"placements": [{"item_id": "xmas_tree", "x": 256, "y": 168, "flipped": False}]},
            )
            assert r_block.status_code == 422

            # 8. 超出仓库持有数量必须被拒绝 (422)
            r_over = her.put(
                "/api/warehouse/placements",
                json={
                    "placements": [
                        {"item_id": "xmas_tree", "x": 32, "y": 112, "flipped": False},
                        {"item_id": "xmas_tree", "x": 72, "y": 112, "flipped": False},
                    ]
                },
            )
            assert r_over.status_code == 422

            # 9. 合法 8px 自由摆放（地面立件 + 墙面挂饰）保存成功并进入客厅实时快照
            r_save = her.put(
                "/api/warehouse/placements",
                json={
                    "placements": [
                        {"item_id": "xmas_tree", "x": 32, "y": 112, "flipped": False},
                        {"item_id": "stockings_garland", "x": 48, "y": 60, "flipped": True},
                    ]
                },
            )
            assert r_save.status_code == 200, r_save.text
            saved = r_save.json()["placements"]
            assert len(saved) == 2

            # 10. 确认 /api/agent/digest 与岛屿纪念馆汇总正常
            with Session(engine) as db:
                now = datetime.utcnow()
                db.add(Note(from_user="bear", to_user="her", text="海边漂流瓶测试", mood="warm", read_at=now))
                db.add(
                    GardenBouquet(
                        from_user="bear",
                        to_user="her",
                        flower_id="sunflower",
                        message="送你一束光",
                        opened_at=now,
                    )
                )
                db.add(
                    TreeCapsule(
                        tree_id="ancient-oak",
                        author="bear",
                        note="树下纸条",
                        opened_at=now,
                        opened_by="her",
                    )
                )
                db.commit()

            wh_after = bear.get("/api/warehouse").json()
            assert len(wh_after["keepsakes"]["bottles"]) >= 1
            assert len(wh_after["keepsakes"]["bouquets"]) >= 1
            assert len(wh_after["keepsakes"]["capsules"]) >= 1

            digest = bear.get("/api/agent/digest").json()
            assert digest["warehouse"]["decor_types_owned"] >= 2
            assert digest["warehouse"]["placed_count"] == 2
            assert digest["warehouse"]["keepsakes"]["bottles"] >= 1
        finally:
            if lease_h:
                her.post("/api/rooms/interior/leave", json={"lease_id": lease_h})


def test_study_decor_and_whole_house_fixtures():
    """阶段 3F 测试：一楼/二楼大件换款、书本↔电脑独立切换、阁楼桌面/侧边摆放及跨场景库存核算。"""
    with TestClient(app) as bear, TestClient(app) as her:
        _login(bear, "bear")
        _login(her, "her")
        lease_study = None
        try:
            # 1. 未解锁款式前禁止换款 (403)
            r_locked = bear.put(
                "/api/warehouse/fixtures",
                json={"scene": "home", "fixtures": {"sofa": "winter_hearth"}},
            )
            assert r_locked.status_code == 403

            # 2. 小熊寄送一批包含新家具款式、笔记本电脑与阁楼桌面小物的快递
            r_send = bear.post(
                "/api/warehouse/parcels",
                json={
                    "box_style": "pine_gold",
                    "card_title": "暖冬全屋焕新礼盒",
                    "card_body": "把客厅沙发、阁楼书桌、笔记本电脑和桌面小物一起寄来啦！",
                    "items": [
                        {"item_id": "fixture_home_sofa_winter", "qty": 1},
                        {"item_id": "fixture_study_desk_winter", "qty": 1},
                        {"item_id": "fixture_study_laptop", "qty": 1},
                        {"item_id": "desk_mini_tree", "qty": 1},
                        {"item_id": "desk_cocoa", "qty": 1},
                        {"item_id": "snowglobe_stand", "qty": 1},
                    ],
                },
            )
            assert r_send.status_code == 201, r_send.text
            pid = r_send.json()["parcel"]["id"]
            assert her.post(f"/api/warehouse/parcels/{pid}/sign").status_code == 200

            # 3. 切换 1F 沙发款式 & 2F 书桌 + 仅小熊切换笔记本电脑（她保持书本）
            r_f1 = bear.put(
                "/api/warehouse/fixtures",
                json={"scene": "home", "fixtures": {"sofa": "winter_hearth"}},
            )
            assert r_f1.status_code == 200
            assert r_f1.json()["fixtures"]["sofa"] == "winter_hearth"

            r_f2 = her.put(
                "/api/warehouse/fixtures",
                json={"scene": "study", "fixtures": {"desk": "winter_hearth", "desk_gear_bear": "laptop"}},
            )
            assert r_f2.status_code == 200
            assert r_f2.json()["fixtures"]["desk"] == "winter_hearth"
            assert r_f2.json()["fixtures"]["desk_gear_bear"] == "laptop"
            assert r_f2.json()["fixtures"]["desk_gear_her"] == "classic"

            # 4. 阁楼桌面摆放：挡住左侧台灯 (x=88) 应被拒 (422)
            r_lamp = her.put(
                "/api/warehouse/placements",
                json={"scene": "study", "placements": [{"item_id": "desk_mini_tree", "x": 88, "y": 144, "flipped": False}]},
            )
            assert r_lamp.status_code == 422

            # 5. 阁楼合法摆放：桌面小物 + 左侧地面水晶球保存成功，且进入阁楼房间快照
            r_study_ok = her.put(
                "/api/warehouse/placements",
                json={
                    "scene": "study",
                    "placements": [
                        {"item_id": "desk_mini_tree", "x": 112, "y": 144, "flipped": False},
                        {"item_id": "desk_cocoa", "x": 168, "y": 152, "flipped": False},
                        {"item_id": "snowglobe_stand", "x": 24, "y": 196, "flipped": False},
                    ],
                },
            )
            assert r_study_ok.status_code == 200, r_study_ok.text
            assert len(r_study_ok.json()["placements"]) == 3

            # 6. 跨场景库存共享核算：水晶球仅 1 个且已在阁楼摆出，此时客厅再摆必须被拒 (422)
            r_dup = bear.put(
                "/api/warehouse/placements",
                json={"scene": "home", "placements": [{"item_id": "snowglobe_stand", "x": 80, "y": 120, "flipped": False}]},
            )
            assert r_dup.status_code == 422

            # 7. 加入阁楼房间检查实时快照同时携带 placements 与 fixtures
            join = her.post(
                "/api/rooms/study/join",
                json={"client_id": str(uuid4()), "page_id": str(uuid4()), "entry_generation": 1},
            )
            assert join.status_code == 200
            lease_study = join.json()["lease_id"]
            snap = join.json()["snapshot"]
            assert len(snap["placements"]) == 3
            assert snap["fixtures"]["desk"] == "winter_hearth"
            assert snap["fixtures"]["desk_gear_bear"] == "laptop"

            # 8. 切回 classic 书本永远可用
            r_back = bear.put(
                "/api/warehouse/fixtures",
                json={"scene": "study", "fixtures": {"desk_gear_bear": "classic"}},
            )
            assert r_back.status_code == 200
            assert r_back.json()["fixtures"]["desk_gear_bear"] == "classic"
        finally:
            if lease_study:
                her.post("/api/rooms/study/leave", json={"lease_id": lease_study})
