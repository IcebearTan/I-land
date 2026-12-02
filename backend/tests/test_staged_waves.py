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
