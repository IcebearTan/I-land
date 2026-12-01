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

            # 3. 未签收前，Yearning 视角严格零剧透（看不见 card_body 与 items）
            wh_her = her.get("/api/warehouse").json()
            assert wh_her["can_send_parcel"] is False
            pending = [p for p in wh_her["parcels"] if p["id"] == parcel_id][0]
            assert pending["signed_at"] is None
            assert pending["item_count"] == 2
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
