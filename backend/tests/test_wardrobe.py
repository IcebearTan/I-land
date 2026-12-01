"""阶段 3A 双人衣橱持久化、房间快照实时同步与 Donut 摘要测试。"""

from uuid import uuid4

from fastapi.testclient import TestClient

from app.main import app
from .conftest import current_login

BEAR_TOKEN = "tok_bear_wardrobe_test_001"
HER_TOKEN = "tok_her_wardrobe_test_002"
TOKENS_ENV = f"bear:{BEAR_TOKEN},her:{HER_TOKEN}"


def _login(client: TestClient, account: str) -> None:
    res = client.post("/api/auth/login", json={"name": current_login(client, account), "password": "123456"})
    assert res.status_code == 200


def test_wardrobe_outfit_persistence_meta_and_room_sync(monkeypatch):
    monkeypatch.setenv("ILAND_AGENT_TOKENS", TOKENS_ENV)
    monkeypatch.setenv("ILAND_AGENT_ALLOW_TESTCLIENT", "1")

    with TestClient(app) as bear, TestClient(app) as her:
        _login(bear, "bear")
        _login(her, "her")
        try:
            # 1. 默认穿搭 & 4 套完整目录（含夏日黑猫纪念装）
            res = bear.get("/api/wardrobe")
            assert res.status_code == 200
            data = res.json()
            assert data["current_outfit"] == "default"
            assert [o["id"] for o in data["outfits"]] == ["default", "summer_cat", "winter", "christmas"]

            # 2. 非法穿搭被拒绝
            bad = bear.put("/api/wardrobe/outfit", json={"outfit": "space_suit"})
            assert bad.status_code == 422

            # 3. 两人同时在客厅在线时换装，实时快照成员 outfit 立即更新
            j_bear = bear.post("/api/rooms/interior/join", json={"client_id": str(uuid4())})
            j_her = her.post("/api/rooms/interior/join", json={"client_id": str(uuid4())})
            assert j_bear.status_code == 200 and j_her.status_code == 200
            lease_b = j_bear.json()["lease_id"]
            lease_h = j_her.json()["lease_id"]

            upd_h = her.put("/api/wardrobe/outfit", json={"outfit": "winter"})
            assert upd_h.status_code == 200
            assert upd_h.json()["current_outfit"] == "winter"

            upd_b = bear.put("/api/wardrobe/outfit", json={"outfit": "christmas"})
            assert upd_b.status_code == 200
            assert upd_b.json()["members"] == {"bear": "christmas", "her": "winter"}

            snap = bear.get("/api/rooms/interior").json()
            by_acc = {m["account"]: m["outfit"] for m in snap["members"]}
            assert by_acc == {"bear": "christmas", "her": "winter"}

            # 4. /api/auth/me、/api/meta 与 Donut /api/agent/digest 全部同步反映
            assert her.get("/api/auth/me").json()["user"]["outfit"] == "winter"
            meta = bear.get("/api/meta").json()
            assert meta["season"] in ("default", "winter_prep", "christmas")
            assert meta["outfits"] == {"bear": "christmas", "her": "winter"}

            digest = bear.get("/api/agent/digest", headers={"Authorization": f"Bearer {BEAR_TOKEN}"}).json()
            assert digest["actor"]["outfit"] == "christmas"
            assert digest["companion"]["outfit"] == "winter"
            assert digest["wardrobe"]["bear"] == "christmas"
            assert digest["wardrobe"]["her"] == "winter"

            # 5. Agent Token 可切换夏日黑猫纪念装
            ag = bear.put(
                "/api/wardrobe/outfit",
                headers={"Authorization": f"Bearer {HER_TOKEN}"},
                json={"outfit": "summer_cat"},
            )
            assert ag.status_code == 200
            assert ag.json()["current_outfit"] == "summer_cat"

            bear.post("/api/rooms/interior/leave", json={"lease_id": lease_b})
            her.post("/api/rooms/interior/leave", json={"lease_id": lease_h})
        finally:
            bear.put("/api/wardrobe/outfit", json={"outfit": "default"})
            her.put("/api/wardrobe/outfit", json={"outfit": "default"})
