from datetime import date as Date

from sqlmodel import Session

from app.db import engine
from app.models import Anniversary
from app.routers.tree import resolve_auto_style, serialize_tree_ornament


def _login(client, name="小熊", password="123456"):
    res = client.post("/api/auth/login", json={"name": name, "password": password})
    assert res.status_code == 200


def test_tree_ornament_get_and_put(client):
    _login(client)
    res = client.get("/api/tree/ornament")
    assert res.status_code == 200
    body = res.json()
    assert body["ornament"]["mode"] == "auto"
    assert len(body["presets"]) >= 7

    bad = client.put("/api/tree/ornament", json={"mode": "unknown-theme"})
    assert bad.status_code == 400

    put = client.put("/api/tree/ornament", json={"mode": "qixi"})
    assert put.status_code == 200
    assert put.json()["ornament"]["mode"] == "qixi"
    assert put.json()["ornament"]["active_style"] == "qixi"
    assert put.json()["ornament"]["updated_by"] == "bear"

    digest = client.get("/api/agent/digest")
    assert digest.status_code == 200
    assert digest.json()["ancient_tree"]["active_style"] == "qixi"

    reset = client.put("/api/tree/ornament", json={"mode": "auto"})
    assert reset.status_code == 200
    assert reset.json()["ornament"]["mode"] == "auto"


def test_tree_auto_holiday_and_anniversary_resolution(client):
    _login(client)
    with Session(engine) as db:
        style_spring, _ = resolve_auto_style(db, Date(2026, 2, 18))
        assert style_spring == "spring"

        style_qixi, _ = resolve_auto_style(db, Date(2026, 8, 19))
        assert style_qixi == "qixi"

        style_mid, _ = resolve_auto_style(db, Date(2026, 9, 25))
        assert style_mid == "midautumn"

        style_xmas, _ = resolve_auto_style(db, Date(2026, 12, 24))
        assert style_xmas == "christmas"

        style_plain, _ = resolve_auto_style(db, Date(2026, 6, 10))
        assert style_plain == "windchime"

        # 纪念日优先级高于普通日期与普通节日
        ann = Anniversary(name="初次登岛纪念", date="2025-06-10", repeat="yearly", pinned=True)
        db.add(ann)
        db.commit()
        db.refresh(ann)
        try:
            style_ann, reason = resolve_auto_style(db, Date(2026, 6, 10))
            assert style_ann == "anniversary"
            assert "初次登岛纪念" in reason
            snap = serialize_tree_ornament(db, Date(2026, 6, 10))
            assert snap["active_style"] == "anniversary"
        finally:
            db.delete(ann)
            db.commit()
