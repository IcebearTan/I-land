"""树下时间胶囊完整后端测试：埋藏、照片关联、约定日期防剧透、自然偶遇挖开、归档隔离与零剧透 digest。"""

from datetime import date as Date, datetime, timedelta

from fastapi.testclient import TestClient
from sqlmodel import Session

from app.db import engine
from app.main import app
from app.models import Attachment, TreeCapsule
from .conftest import current_login, make_png


def _login(client: TestClient, account: str) -> None:
    res = client.post("/api/auth/login", json={"name": current_login(client, account), "password": "123456"})
    assert res.status_code == 200


def _cleanup_capsules(ids: list[int]) -> None:
    if not ids:
        return
    with Session(engine) as db:
        for cid in ids:
            row = db.get(TreeCapsule, cid)
            if row is not None:
                db.delete(row)
        db.commit()


def test_capsule_bury_discover_and_zero_spoiler():
    created_ids: list[int] = []
    try:
        with TestClient(app) as bear, TestClient(app) as her:
            _login(bear, "bear")
            _login(her, "her")

            # 1. bear 上传照片并在 ne-oak-1 下埋藏一颗偶遇即开的时间胶囊
            up = bear.post("/api/uploads", files={"file": ("oak.png", make_png(), "image/png")})
            assert up.status_code == 201
            att_id = up.json()["attachment"]["id"]

            buried = bear.post(
                "/api/capsules",
                json={
                    "tree_id": "ne-oak-1",
                    "marker_style": "clover",
                    "unlock_mode": "on_find",
                    "note": "那天风吹过这棵树，我就想把此刻藏下来。",
                    "attachment_id": att_id,
                },
            )
            assert buried.status_code == 201
            cap = buried.json()["capsule"]
            created_ids.append(cap["id"])
            assert cap["tree_id"] == "ne-oak-1"
            assert cap["tree_name"] == "高坡橡树"
            assert cap["attachment"]["id"] == att_id

            with Session(engine) as db:
                att = db.get(Attachment, att_id)
                assert att is not None and att.linked is True

            # 2. 同一棵树不能重复埋藏；her 若试图往同一棵树埋，返回友好碰撞码而不泄露内容
            dup_self = bear.post(
                "/api/capsules",
                json={"tree_id": "ne-oak-1", "note": "重复测试"},
            )
            assert dup_self.status_code == 409
            dup_partner = her.post(
                "/api/capsules",
                json={"tree_id": "ne-oak-1", "note": "我也想埋在这里"},
            )
            assert dup_partner.status_code == 409
            assert dup_partner.json()["detail"]["code"] == "tree_occupied_by_surprise"
            assert "那天风吹过这棵树" not in dup_partner.text

            # 3. 零剧透校验：field 只给极简痕迹；archive 不暴露对方未发现胶囊；digest 不暴露未发现数
            field_her = her.get("/api/capsules/field")
            assert field_her.status_code == 200
            traces = [t for t in field_her.json()["traces"] if t["tree_id"] == "ne-oak-1"]
            assert len(traces) == 1
            assert set(traces[0].keys()) == {"tree_id", "marker_style", "is_mine", "mature_signal"}
            assert traces[0]["is_mine"] is False
            assert traces[0]["marker_style"] == "clover"
            assert "那天风吹过这棵树" not in field_her.text

            arch_her = her.get("/api/capsules/archive")
            assert arch_her.status_code == 200
            assert all(item["id"] != cap["id"] for item in arch_her.json()["opened"])
            assert all(item["id"] != cap["id"] for item in arch_her.json()["mine_buried"])
            assert "那天风吹过这棵树" not in arch_her.text

            digest_her = her.get("/api/agent/digest")
            assert digest_her.status_code == 200
            caps_digest = digest_her.json()["capsules"]
            assert set(caps_digest.keys()) == {"opened_count", "latest_opened"}
            assert "ne-oak-1" not in digest_her.text
            assert "那天风吹过这棵树" not in digest_her.text

            # 4. bear 查看自己埋的胶囊不会误消耗土里的惊喜
            self_inspect = bear.post("/api/capsules/ne-oak-1/inspect")
            assert self_inspect.status_code == 200
            assert self_inspect.json()["status"] == "mine_waiting"

            # 5. her 偶遇拨开树根：第一步只询问是否打开，严禁改库或泄露内容/作者/埋藏日期
            peek = her.post("/api/capsules/ne-oak-1/inspect")
            assert peek.status_code == 200
            peek_data = peek.json()
            assert peek_data["status"] == "ready_to_open"
            assert peek_data["patina_stage"] == "fresh"
            assert peek_data["marker_style"] == "clover"
            assert peek_data["is_mine"] is False
            for forbidden in ("note", "author", "author_display", "attachment", "buried_at", "created_at", "capsule"):
                assert forbidden not in peek_data
            assert "那天风吹过这棵树" not in peek.text

            # 尚未确认打开时，树根微痕仍在，且不会出现在已开启时光匣
            field_still = her.get("/api/capsules/field")
            assert any(t["tree_id"] == "ne-oak-1" for t in field_still.json()["traces"])
            arch_still = her.get("/api/capsules/archive")
            assert all(item["id"] != cap["id"] for item in arch_still.json()["opened"])

            # 6. her 确认打开（confirm_open=True）：原子开启并进入双方共享的时光匣
            found = her.post("/api/capsules/ne-oak-1/inspect", json={"confirm_open": True})
            assert found.status_code == 200
            found_data = found.json()
            assert found_data["status"] == "opened"
            assert found_data["just_opened"] is True
            assert found_data["capsule"]["patina_stage"] == "fresh"
            assert found_data["capsule"]["note"] == "那天风吹过这棵树，我就想把此刻藏下来。"
            assert found_data["capsule"]["opened_by"] == "her"
            assert found_data["capsule"]["attachment"]["urls"]["display"].startswith("/api/files/")

            # 开启后不再出现在 field，且不可再被删除
            field_after = her.get("/api/capsules/field")
            assert all(t["tree_id"] != "ne-oak-1" for t in field_after.json()["traces"])
            assert bear.delete(f"/api/capsules/{cap['id']}").status_code == 409

            arch_after = her.get("/api/capsules/archive")
            assert any(item["id"] == cap["id"] for item in arch_after.json()["opened"])
    finally:
        _cleanup_capsules(created_ids)


def test_scheduled_capsule_lock_anti_leak_and_retrieve():
    created_ids: list[int] = []
    future_date = (Date.today() + timedelta(days=10)).isoformat()
    try:
        with TestClient(app) as bear, TestClient(app) as her:
            _login(bear, "bear")
            _login(her, "her")

            buried = bear.post(
                "/api/capsules",
                json={
                    "tree_id": "ancient-oak",
                    "marker_style": "pebble",
                    "unlock_mode": "scheduled",
                    "unlock_date": future_date,
                    "note": "绝不能提前剧透的未来情话",
                },
            )
            assert buried.status_code == 201
            cap_id = buried.json()["capsule"]["id"]
            created_ids.append(cap_id)

            # 1. her 提前拨开树根：仅返回封存倒计时与风化外观，绝不泄露 note/author/attachment/buried_at
            locked_res = her.post("/api/capsules/ancient-oak/inspect")
            assert locked_res.status_code == 200
            payload = locked_res.json()
            assert payload["status"] == "locked"
            assert payload["patina_stage"] == "fresh"
            assert payload["unlock_date"] == future_date
            assert payload["days_left"] >= 9
            for forbidden in ("note", "author", "author_display", "attachment", "buried_at", "created_at"):
                assert forbidden not in payload
            assert "绝不能提前剧透的未来情话" not in locked_res.text

            # 2. her 无法取回/删除 bear 埋下的胶囊 (403)
            assert her.delete(f"/api/capsules/{cap_id}").status_code == 403

            # 3. 模拟熟化信号（把 created_at 往前调 25 天 + 设为 on_find 不影响，测 scheduled 过期 +7 天）
            with Session(engine) as db:
                row = db.get(TreeCapsule, cap_id)
                assert row is not None
                row.unlock_date = (Date.today() - timedelta(days=8)).isoformat()
                row.created_at = datetime.utcnow() - timedelta(days=25)
                db.add(row)
                db.commit()

            field_mature = her.get("/api/capsules/field").json()["traces"]
            oak_trace = next(t for t in field_mature if t["tree_id"] == "ancient-oak")
            assert oak_trace["mature_signal"] is True

            # 4. bear 自己可以在未被人挖开前轻轻取回
            del_res = bear.delete(f"/api/capsules/{cap_id}")
            assert del_res.status_code == 200
            created_ids.remove(cap_id)
            assert bear.post("/api/capsules/ancient-oak/inspect").status_code == 404
    finally:
        _cleanup_capsules(created_ids)


def test_capsule_patina_stages_and_zero_date_leak():
    created_ids: list[int] = []
    try:
        with TestClient(app) as bear, TestClient(app) as her:
            _login(bear, "bear")
            _login(her, "her")

            buried = bear.post(
                "/api/capsules",
                json={
                    "tree_id": "se-oak-1",
                    "marker_style": "soil",
                    "unlock_mode": "on_find",
                    "note": "跨过四季的一封小字条",
                },
            )
            assert buried.status_code == 201
            cap_id = buried.json()["capsule"]["id"]
            created_ids.append(cap_id)

            expectations = [
                (0, "fresh"),
                (2, "fresh"),
                (3, "settled"),
                (20, "settled"),
                (21, "weathered"),
                (89, "weathered"),
                (90, "aged"),
                (180, "aged"),
            ]
            for age_days, expected_stage in expectations:
                with Session(engine) as db:
                    row = db.get(TreeCapsule, cap_id)
                    assert row is not None
                    row.created_at = datetime.utcnow() - timedelta(days=age_days, hours=1)
                    db.add(row)
                    db.commit()

                res = her.post("/api/capsules/se-oak-1/inspect")
                assert res.status_code == 200
                data = res.json()
                assert data["status"] == "ready_to_open"
                assert data["patina_stage"] == expected_stage
                assert "buried_at" not in data
                assert "created_at" not in data
                assert "note" not in data

            opened = her.post("/api/capsules/se-oak-1/inspect", json={"confirm_open": True})
            assert opened.status_code == 200
            assert opened.json()["status"] == "opened"
            assert opened.json()["capsule"]["patina_stage"] == "aged"
    finally:
        _cleanup_capsules(created_ids)
