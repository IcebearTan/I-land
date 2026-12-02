from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..config import (
    get_active_season,
    get_unlocked_outfits,
    is_christmas_outfit_enabled,
    is_decor_enabled,
)
from ..db import get_db
from ..deps import get_current_user, require_human_session
from ..models import User, Visit, jdump, jload
from ..room_runtime import room_runtimes, study_runtime

router = APIRouter(prefix="/api", tags=["misc"])


@router.get("/ping")
def ping():
    return {"pong": True}


@router.get("/meta")
def meta(db: Session = Depends(get_db)):
    from ..models import User, WorldState

    world = db.get(WorldState, 1)
    data = jload(world.data_json, {}) if world else {}
    users = db.query(User).filter(User.name.in_(["bear", "her"])).all()
    displays = {row.name: row.display for row in users}
    season = get_active_season()
    decor_enabled = is_decor_enabled(season)
    christmas_outfit_enabled = is_christmas_outfit_enabled(season)
    unlocked_outfits = get_unlocked_outfits(season)

    def _visible_outfit(val: str | None) -> str:
        o = (val or "default").strip().lower()
        if o == "christmas" and not christmas_outfit_enabled:
            return "winter"
        return o if o in unlocked_outfits else "default"

    outfits = {row.name: _visible_outfit(row.outfit) for row in users}
    return {
        "site_title": data.get("site_title", "I-land"),
        "start_date": data.get("start_date", ""),
        "season": season,
        "features": {
            "decor_enabled": decor_enabled,
            "christmas_outfit_enabled": christmas_outfit_enabled,
            "unlocked_outfits": list(unlocked_outfits),
        },
        # 岛民昵称与当前穿搭（登录页、头像与各面板共用）
        "names": {"bear": displays.get("bear") or "小熊", "her": displays.get("her") or "她"},
        "outfits": {"bear": outfits.get("bear") or "default", "her": outfits.get("her") or "default"},
    }


class HeartbeatIn(BaseModel):
    action_note: Optional[str] = None
    last_pos: Optional[dict] = None


@router.post("/heartbeat")
def heartbeat(
    body: HeartbeatIn,
    db: Session = Depends(get_db),
    user: User = Depends(require_human_session),
):
    from datetime import datetime

    visit = db.get(Visit, user.id)
    if visit is None:
        visit = Visit(user_id=user.id)
    visit.last_seen = datetime.utcnow()
    if body.last_pos is not None:
        visit.last_pos_json = jdump(body.last_pos)
    if body.action_note is not None:
        visit.action_note = body.action_note
    db.add(visit)
    db.commit()
    return {"ok": True}


def _companion_account(account: str) -> Optional[str]:
    if account == "bear":
        return "her"
    if account == "her":
        return "bear"
    return None


@router.get("/presence")
def presence(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """对方最近一次登岛与实时房间/自习状态（自动清理已结束的旧“正在阁楼”足迹）。"""
    comp_acc = _companion_account(user.name)
    comp_user = (
        db.exec(select(User).where(User.name == comp_acc)).first()
        if comp_acc
        else None
    )
    other = (
        db.get(Visit, comp_user.id)
        if comp_user and comp_user.id is not None
        else db.query(Visit).filter(Visit.user_id != user.id).first()
    )

    online_room: Optional[str] = None
    study_summary = study_runtime.read_summary(db)
    if comp_acc:
        for room_name, runtime in room_runtimes.items():
            summary = study_summary if room_name == "study" else runtime.read_summary(db)
            if any(m["account"] == comp_acc for m in summary["members"]):
                online_room = room_name
                break

    comp_timer = study_summary["timers"].get(comp_acc) if comp_acc else None
    study_phase = comp_timer["phase"] if comp_timer else "idle"
    study_active = study_phase in ("focusing", "stopwatch")
    study_ends_at_ms = int(comp_timer["ends_at_ms"]) if comp_timer else 0
    study_goal = str(comp_timer["goal_text"] or "") if comp_timer else ""
    in_study = online_room == "study"

    # 自愈历史或已过期遗留的“正在阁楼...”足迹文案，避免人不在时仍显示正在学习
    action_note = (other.action_note or "") if other else ""
    if other is not None and action_note.startswith("正在阁楼") and not study_active and not in_study:
        other.action_note = ""
        db.add(other)
        db.commit()
        action_note = ""

    if other is None and online_room is None and not study_active:
        return {"visit": None}

    now_iso = datetime.utcnow().isoformat()
    return {
        "visit": {
            "user_id": other.user_id if other else (comp_user.id if comp_user else 0),
            "last_seen": other.last_seen.isoformat() if other else now_iso,
            "last_pos": jload(other.last_pos_json, {}) if other else {},
            "action_note": action_note,
            "online_room": online_room,
            "study_active": study_active,
            "study_phase": study_phase,
            "study_ends_at_ms": study_ends_at_ms,
            "study_goal": study_goal,
            "outfit": (comp_user.outfit or "default") if comp_user else "default",
            "server_now_ms": study_runtime.utc_ms(),
        }
    }
