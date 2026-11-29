"""树下时间胶囊领域逻辑：19 棵海岛命名树校验、自然熟化信号、序列化与零剧透摘要。"""

from datetime import date as Date, datetime, timedelta, timezone
from typing import Optional

from sqlmodel import Session, select

from .attachments import attachment_out
from .models import Attachment, TreeCapsule, User

SHANGHAI_TZ = timezone(timedelta(hours=8))

MARKER_STYLES = ("soil", "pebble", "clover")
UNLOCK_MODES = ("on_find", "scheduled")
PATINA_STAGES = ("fresh", "settled", "weathered", "aged")
MAX_NOTE_LENGTH = 600

# 与前端 frontend/src/game/art/island.ts 中的 19 棵树（百年古树 + 18 棵命名树）严格一致
ISLAND_TREE_NAMES: dict[str, str] = {
    "ancient-oak": "百年古树",
    "nw-olive-1": "西北坡老橄榄树",
    "nw-oak-1": "林间橡树",
    "nw-oak-2": "北坡橡树",
    "n-oak-1": "屋后橡树",
    "n-oak-2": "山脊橡树",
    "n-olive-1": "北坡橄榄树",
    "ne-oak-1": "高坡橡树",
    "ne-oak-2": "风口橡树",
    "ne-oak-3": "东北林橡树",
    "w-oak-1": "西岸橡树",
    "w-olive-1": "花圃旁橄榄树",
    "garden-oak-1": "花棚后橡树",
    "e-oak-1": "长椅旁橡树",
    "e-oak-2": "灯塔后海风树",
    "e-olive-1": "东坡橄榄树",
    "sw-oak-1": "南岸草坪树",
    "sw-oak-2": "花圃南角树",
    "se-oak-1": "东岬海风树",
}


def today_shanghai() -> Date:
    return datetime.now(SHANGHAI_TZ).date()


def tree_display_name(tree_id: str) -> str:
    return ISLAND_TREE_NAMES.get(tree_id, tree_id)


def parse_unlock_date(raw: Optional[str]) -> Optional[Date]:
    if not raw:
        return None
    try:
        return Date.fromisoformat(raw.strip())
    except ValueError:
        return None


def capsule_lock_status(capsule: TreeCapsule, today: Optional[Date] = None) -> tuple[bool, int]:
    """返回 (是否尚未到期, 剩余天数)。on_find 永不锁；scheduled 对比 Asia/Shanghai 日历日。"""
    if capsule.unlock_mode != "scheduled":
        return False, 0
    target = parse_unlock_date(capsule.unlock_date)
    if target is None:
        return False, 0
    now_date = today or today_shanghai()
    if now_date < target:
        return True, (target - now_date).days
    return False, 0


def is_mature_signal(capsule: TreeCapsule, now_utc: datetime, today: Date) -> bool:
    """长久未被发现的自然微信号（仅在画面上长出一朵野花或一只萤火虫，零文案提示）。"""
    if capsule.opened_at is not None:
        return False
    if capsule.unlock_mode == "scheduled":
        target = parse_unlock_date(capsule.unlock_date)
        return target is not None and (today - target).days >= 7
    return (now_utc - capsule.created_at).days >= 21


def capsule_patina_stage(capsule: TreeCapsule, now_utc: Optional[datetime] = None) -> str:
    """按埋藏时长返回 4 阶像素铁盒风化外观，对外绝不泄露具体埋藏日期。"""
    ref = capsule.opened_at if capsule.opened_at is not None else (now_utc or datetime.utcnow())
    age_days = max(0, (ref - capsule.created_at).days)
    if age_days < 3:
        return "fresh"
    if age_days < 21:
        return "settled"
    if age_days < 90:
        return "weathered"
    return "aged"


def user_display_map(db: Session) -> dict[str, str]:
    rows = db.exec(select(User)).all()
    return {u.name: (u.display or u.name) for u in rows}


def serialize_field_trace(
    capsule: TreeCapsule,
    viewer: str,
    now_utc: datetime,
    today: Date,
) -> dict:
    """严守零剧透：仅提供岛上树根像素痕迹渲染所需的最小字段，绝不暴露内容/日期/埋藏者。"""
    return {
        "tree_id": capsule.tree_id,
        "marker_style": capsule.marker_style if capsule.marker_style in MARKER_STYLES else "soil",
        "is_mine": capsule.author == viewer,
        "mature_signal": is_mature_signal(capsule, now_utc, today),
    }


def serialize_capsule(
    capsule: TreeCapsule,
    db: Session,
    displays: Optional[dict[str, str]] = None,
) -> dict:
    names = displays if displays is not None else user_display_map(db)
    attachment = None
    if capsule.attachment_id:
        att = db.get(Attachment, capsule.attachment_id)
        if att is not None:
            attachment = attachment_out(att)
    return {
        "id": capsule.id,
        "tree_id": capsule.tree_id,
        "tree_name": tree_display_name(capsule.tree_id),
        "author": capsule.author,
        "author_display": names.get(capsule.author, capsule.author),
        "marker_style": capsule.marker_style if capsule.marker_style in MARKER_STYLES else "soil",
        "patina_stage": capsule_patina_stage(capsule),
        "unlock_mode": capsule.unlock_mode,
        "unlock_date": capsule.unlock_date,
        "note": capsule.note,
        "attachment_id": capsule.attachment_id,
        "attachment": attachment,
        "created_at": capsule.created_at.isoformat(),
        "opened_at": capsule.opened_at.isoformat() if capsule.opened_at else None,
        "opened_by": capsule.opened_by,
        "opened_by_display": names.get(capsule.opened_by, capsule.opened_by) if capsule.opened_by else "",
    }


def build_capsule_digest(db: Session) -> dict:
    """供 /api/agent/digest 使用的严格零剧透摘要：只统计已挖开的时光胶囊，绝不暴露未发现数量或树位。"""
    opened = db.exec(
        select(TreeCapsule)
        .where(TreeCapsule.opened_at.is_not(None))
        .order_by(TreeCapsule.opened_at.desc(), TreeCapsule.id.desc())
    ).all()
    latest = None
    if opened:
        top = opened[0]
        latest = {
            "id": top.id,
            "tree_id": top.tree_id,
            "tree_name": tree_display_name(top.tree_id),
            "opened_at": top.opened_at.isoformat() if top.opened_at else None,
            "opened_by": top.opened_by,
        }
    return {
        "opened_count": len(opened),
        "latest_opened": latest,
    }
