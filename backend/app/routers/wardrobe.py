"""双人衣橱接口：支持跨全岛 6 大场景实时换装与持久化（兼容 Donut Agent Token）。"""

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlmodel import Session, select

from ..config import ACTIVE_SEASON
from ..db import get_db
from ..deps import get_current_user
from ..models import User
from ..room_runtime import room_runtimes

router = APIRouter(prefix="/api/wardrobe", tags=["wardrobe"])

VALID_OUTFITS = ("default", "summer_cat", "winter", "christmas")

OUTFIT_CATALOG = [
    {
        "id": "default",
        "name": "日常田园装",
        "season_tag": "四季",
        "bear_desc": "经典清爽白熊，毛茸茸圆耳朵",
        "her_desc": "奶油泡泡袖针织开衫与暖焦糖百褶裙",
    },
    {
        "id": "summer_cat",
        "name": "夏日黑猫装",
        "season_tag": "夏日纪念",
        "bear_desc": "浅草绿海岛小短袖，胸前暖黄小爪印",
        "her_desc": "初登小岛的草绿黑猫短袖与复古牛仔裤",
    },
    {
        "id": "winter",
        "name": "暖冬围巾大衣",
        "season_tag": "冬日",
        "bear_desc": "暖驼色牛角扣冬外套配红金格纹厚围巾",
        "her_desc": "燕麦色毛呢冬大衣、莓果红围巾与焦糖短靴",
    },
    {
        "id": "christmas",
        "name": "圣诞欢聚毛衣",
        "season_tag": "圣诞限定",
        "bear_desc": "暖红金星提花毛衣，耳间歪戴迷你圣诞帽",
        "her_desc": "松针绿雪花毛衣、莓果毛边裙与冬青发夹",
    },
]


class OutfitUpdateIn(BaseModel):
    outfit: str


def normalize_outfit(value: str | None) -> str:
    v = (value or "").strip().lower()
    return v if v in VALID_OUTFITS else "default"


def build_wardrobe_state(db: Session, user: User) -> dict:
    users = db.exec(select(User).where(User.name.in_(["bear", "her"]))).all()
    by_acc = {row.name: normalize_outfit(row.outfit) for row in users}
    by_acc.setdefault("bear", "default")
    by_acc.setdefault("her", "default")
    comp_acc = "her" if user.name == "bear" else ("bear" if user.name == "her" else None)
    return {
        "season": ACTIVE_SEASON,
        "current_outfit": normalize_outfit(user.outfit),
        "companion_outfit": by_acc.get(comp_acc, "default") if comp_acc else "default",
        "members": by_acc,
        "outfits": OUTFIT_CATALOG,
    }


@router.get("")
def get_wardrobe(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    return build_wardrobe_state(db, user)


@router.put("/outfit")
def update_outfit(
    body: OutfitUpdateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    target = (body.outfit or "").strip().lower()
    if target not in VALID_OUTFITS:
        raise HTTPException(422, f"衣橱里还没有这套衣服哦（可选：{', '.join(VALID_OUTFITS)}）")
    user.outfit = target
    db.add(user)
    db.commit()
    db.refresh(user)
    if user.id is not None:
        for runtime in room_runtimes.values():
            runtime.sync_user_outfit(user.id, target, db)
    return {"ok": True, **build_wardrobe_state(db, user)}
