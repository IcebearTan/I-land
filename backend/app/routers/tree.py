"""百年古橡树节日与日常挂饰状态接口（存于 WorldState.data_json["ancient_tree"]）。"""

import calendar
from datetime import date as Date, datetime, timedelta, timezone
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..db import get_db
from ..deps import get_current_user
from ..models import Anniversary, User, Visit, WorldState, jdump, jload

router = APIRouter(prefix="/api/tree", tags=["tree"])

SHANGHAI_TZ = timezone(timedelta(hours=8))

TREE_ORNAMENT_PRESETS: list[dict[str, str]] = [
    {"id": "auto", "label": "随节气与纪念日自动换装", "color": "#a8d67a", "hint": "平时挂风铃，纪念日与佳节自动换上对应挂饰"},
    {"id": "windchime", "label": "日常 · 海风风铃", "color": "#b8e0d2", "hint": "树枝垂挂清脆木风铃与贝壳，海风拂过轻晃"},
    {"id": "anniversary", "label": "纪念日 · 暖灯彩旗", "color": "#ffd98a", "hint": "树梢拉起小彩旗与柔光暖灯，庆祝我们的日子"},
    {"id": "spring", "label": "新春 · 红灯笼祈福带", "color": "#e8636c", "hint": "暖红纸灯笼与祈福红绸点亮北坡树荫"},
    {"id": "qixi", "label": "星夜 · 银河星光串灯", "color": "#c9b6ff", "hint": "枝桠间垂下星点小串灯，夜晚格外温柔"},
    {"id": "midautumn", "label": "金秋 · 桂花圆月灯", "color": "#f6c46c", "hint": "缀满细碎金桂与圆月纸灯笼的秋夜古树"},
    {"id": "christmas", "label": "冬日 · 暖彩灯与薄雪", "color": "#9ad0e6", "hint": "树冠落一层轻雪，挂起松果与暖色小彩灯"},
]

PRESET_MAP = {p["id"]: p for p in TREE_ORNAMENT_PRESETS}
STYLE_IDS = {p["id"] for p in TREE_ORNAMENT_PRESETS if p["id"] != "auto"}

# 2025-2030 传统佳节公历窗口（闭区间 YYYY-MM-DD）
FESTIVAL_WINDOWS: list[tuple[str, str, str, str]] = [
    ("2025-01-28", "2025-02-12", "spring", "新春佳节"),
    ("2026-02-16", "2026-03-03", "spring", "新春佳节"),
    ("2027-02-05", "2027-02-20", "spring", "新春佳节"),
    ("2028-01-25", "2028-02-09", "spring", "新春佳节"),
    ("2029-02-12", "2029-02-27", "spring", "新春佳节"),
    ("2030-02-02", "2030-02-17", "spring", "新春佳节"),
    ("2025-08-28", "2025-08-30", "qixi", "七夕星夜"),
    ("2026-08-18", "2026-08-20", "qixi", "七夕星夜"),
    ("2027-08-07", "2027-08-09", "qixi", "七夕星夜"),
    ("2028-08-25", "2028-08-27", "qixi", "七夕星夜"),
    ("2029-08-15", "2029-08-17", "qixi", "七夕星夜"),
    ("2030-08-04", "2030-08-06", "qixi", "七夕星夜"),
    ("2025-10-04", "2025-10-08", "midautumn", "中秋月夜"),
    ("2026-09-23", "2026-09-27", "midautumn", "中秋月夜"),
    ("2027-09-13", "2027-09-17", "midautumn", "中秋月夜"),
    ("2028-10-01", "2028-10-05", "midautumn", "中秋月夜"),
    ("2029-09-20", "2029-09-24", "midautumn", "中秋月夜"),
    ("2030-09-10", "2030-09-14", "midautumn", "中秋月夜"),
]


def _today_shanghai() -> Date:
    return datetime.now(SHANGHAI_TZ).date()


def _is_anniversary_today(item: Anniversary, today: Date) -> bool:
    try:
        origin = Date.fromisoformat(item.date)
    except ValueError:
        return False
    if item.repeat == "once":
        return origin == today
    if item.repeat == "monthly":
        last_day = calendar.monthrange(today.year, today.month)[1]
        return today.day == min(origin.day, last_day)
    last_day = calendar.monthrange(today.year, origin.month)[1]
    return today.month == origin.month and today.day == min(origin.day, last_day)


def resolve_auto_style(db: Session, today: Optional[Date] = None) -> tuple[str, str]:
    day = today or _today_shanghai()
    anniversaries = db.exec(select(Anniversary).order_by(Anniversary.pinned.desc(), Anniversary.id)).all()
    for item in anniversaries:
        if _is_anniversary_today(item, day):
            return "anniversary", f"今天是「{item.name}」"

    iso = day.isoformat()
    for start, end, style, label in FESTIVAL_WINDOWS:
        if start <= iso <= end:
            return style, f"此刻正逢{label}"

    if (day.month == 2 and 13 <= day.day <= 15):
        return "qixi", "此刻正逢浪漫星夜"
    if (day.month == 12 and 20 <= day.day <= 27):
        return "christmas", "此刻正逢冬日暖灯季"
    return "windchime", "海风拂过树梢的日常"


def _read_tree_state(db: Session) -> dict:
    world = db.get(WorldState, 1)
    if world is None:
        return {}
    data = jload(world.data_json, {})
    raw = data.get("ancient_tree") if isinstance(data, dict) else None
    return raw if isinstance(raw, dict) else {}


def serialize_tree_ornament(db: Session, today: Optional[Date] = None) -> dict:
    saved = _read_tree_state(db)
    mode = str(saved.get("mode", "auto") or "auto")
    if mode not in PRESET_MAP:
        mode = "auto"

    if mode == "auto":
        active_style, reason = resolve_auto_style(db, today)
    else:
        active_style = mode if mode in STYLE_IDS else "windchime"
        reason = "已手动挑选这套装扮"

    meta = PRESET_MAP.get(active_style, PRESET_MAP["windchime"])
    return {
        "mode": mode,
        "active_style": active_style,
        "label": meta["label"],
        "color": meta["color"],
        "reason": reason,
        "updated_by": str(saved.get("updated_by", "") or ""),
        "updated_by_display": str(saved.get("updated_by_display", "") or ""),
        "updated_at": saved.get("updated_at") or None,
    }


@router.get("/ornament")
def get_tree_ornament(
    _: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    return {
        "ornament": serialize_tree_ornament(db),
        "presets": TREE_ORNAMENT_PRESETS,
    }


class TreeOrnamentPut(BaseModel):
    mode: str = Field(min_length=1, max_length=24)


@router.put("/ornament")
def put_tree_ornament(
    body: TreeOrnamentPut,
    user: User = Depends(get_current_user),
    db: Session = Depends(get_db),
):
    mode = body.mode.strip()
    if mode not in PRESET_MAP:
        raise HTTPException(status_code=400, detail="未知的古树挂饰样式")

    now = datetime.utcnow()
    world = db.get(WorldState, 1)
    if world is None:
        world = WorldState(id=1, version=1, data_json="{}")
    data = jload(world.data_json, {})
    if not isinstance(data, dict):
        data = {}
    data["ancient_tree"] = {
        "mode": mode,
        "updated_by": user.name,
        "updated_by_display": user.display or user.name,
        "updated_at": now.isoformat(),
    }
    world.version += 1
    world.data_json = jdump(data)
    db.add(world)

    visit = db.get(Visit, user.id)
    note = f"给百年古树换上了「{PRESET_MAP[mode]['label']}」"
    if visit is None:
        visit = Visit(user_id=user.id, last_seen=now, action_note=note)
    else:
        visit.last_seen = now
        visit.action_note = note
    db.add(visit)
    db.commit()
    return {"ok": True, "ornament": serialize_tree_ornament(db)}
