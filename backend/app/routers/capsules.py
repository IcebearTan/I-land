"""树下时间胶囊 REST 接口：极简字条+图片、不区分给谁、零系统提示自然偶遇。"""

from datetime import datetime
from typing import Literal, Optional

from fastapi import APIRouter, Depends, HTTPException, status
from pydantic import BaseModel, Field
from sqlmodel import Session, select

from ..attachments import mark_attachments_linked
from ..capsule_service import (
    ISLAND_TREE_NAMES,
    MARKER_STYLES,
    MAX_NOTE_LENGTH,
    capsule_lock_status,
    capsule_patina_stage,
    parse_unlock_date,
    serialize_capsule,
    serialize_field_trace,
    today_shanghai,
    tree_display_name,
    user_display_map,
)
from ..db import get_db
from ..deps import get_current_user
from ..models import Attachment, TreeCapsule, User

router = APIRouter(prefix="/api/capsules", tags=["capsules"], dependencies=[Depends(get_current_user)])


class CapsuleCreateIn(BaseModel):
    tree_id: str = Field(min_length=1, max_length=32)
    marker_style: Literal["soil", "pebble", "clover"] = "soil"
    unlock_mode: Literal["on_find", "scheduled"] = "on_find"
    unlock_date: Optional[str] = Field(default=None, max_length=16)
    note: str = Field(default="", max_length=MAX_NOTE_LENGTH)
    attachment_id: str = Field(default="", max_length=64)


class CapsuleInspectIn(BaseModel):
    open_own: bool = False
    confirm_open: bool = False


def _find_unopened_at_tree(db: Session, tree_id: str) -> Optional[TreeCapsule]:
    return db.exec(
        select(TreeCapsule)
        .where(TreeCapsule.tree_id == tree_id, TreeCapsule.opened_at.is_(None))
        .order_by(TreeCapsule.id.asc())
    ).first()


@router.get("/field")
def list_capsule_field(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """返回岛上所有未挖开胶囊的极简地表痕迹（严格零剧透，不含内容、照片、日期与作者）。"""
    rows = db.exec(
        select(TreeCapsule)
        .where(TreeCapsule.opened_at.is_(None))
        .order_by(TreeCapsule.id.asc())
    ).all()
    now_utc = datetime.utcnow()
    today = today_shanghai()
    return {
        "traces": [serialize_field_trace(row, user.name, now_utc, today) for row in rows],
    }


@router.get("/archive")
def list_capsule_archive(
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """返回已挖开的时光胶囊（双人共享）与自己仍埋在树下的清单；绝不列出对方尚未发现的胶囊。"""
    displays = user_display_map(db)
    opened_rows = db.exec(
        select(TreeCapsule)
        .where(TreeCapsule.opened_at.is_not(None))
        .order_by(TreeCapsule.opened_at.desc(), TreeCapsule.id.desc())
    ).all()
    mine_rows = db.exec(
        select(TreeCapsule)
        .where(TreeCapsule.opened_at.is_(None), TreeCapsule.author == user.name)
        .order_by(TreeCapsule.created_at.desc(), TreeCapsule.id.desc())
    ).all()
    today = today_shanghai()
    mine_out = []
    for row in mine_rows:
        locked, days_left = capsule_lock_status(row, today)
        item = serialize_capsule(row, db, displays)
        item["locked"] = locked
        item["days_left"] = days_left
        mine_out.append(item)
    return {
        "opened": [serialize_capsule(row, db, displays) for row in opened_rows],
        "mine_buried": mine_out,
    }


@router.post("", status_code=status.HTTP_201_CREATED)
def bury_capsule(
    body: CapsuleCreateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """在指定树根下埋藏一颗时间胶囊（仅需字条或照片，不区分给谁）。"""
    tree_id = body.tree_id.strip()
    if tree_id not in ISLAND_TREE_NAMES:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "这棵树不在小岛地图里")

    clean_note = body.note.strip()
    clean_att = body.attachment_id.strip()
    if not clean_note and not clean_att:
        raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "至少写一句字条，或者放一张照片再埋下去吧")

    if clean_att:
        att = db.get(Attachment, clean_att)
        if att is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "选中的照片不存在，请重新上传")

    unlock_date_iso: Optional[str] = None
    if body.unlock_mode == "scheduled":
        parsed = parse_unlock_date(body.unlock_date)
        if parsed is None:
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "请选择有效的约定开启日期（YYYY-MM-DD）")
        if parsed < today_shanghai():
            raise HTTPException(status.HTTP_422_UNPROCESSABLE_ENTITY, "约定日期不能早于今天哦")
        unlock_date_iso = parsed.isoformat()

    existing = _find_unopened_at_tree(db, tree_id)
    if existing is not None:
        if existing.author == user.name:
            raise HTTPException(
                status.HTTP_409_CONFLICT,
                {"code": "tree_occupied_by_self", "message": "这棵树下已经埋着你的一颗胶囊啦"},
            )
        raise HTTPException(
            status.HTTP_409_CONFLICT,
            {"code": "tree_occupied_by_surprise", "message": "刚刨开树根土，铲尖碰到了一个硬邦邦的小铁盒……"},
        )

    capsule = TreeCapsule(
        tree_id=tree_id,
        author=user.name,
        marker_style=body.marker_style,
        unlock_mode=body.unlock_mode,
        unlock_date=unlock_date_iso,
        note=clean_note,
        attachment_id=clean_att,
    )
    db.add(capsule)
    if clean_att:
        mark_attachments_linked(db, [clean_att])
    db.commit()
    db.refresh(capsule)
    return {"ok": True, "capsule": serialize_capsule(capsule, db)}


@router.post("/{tree_id}/inspect")
def inspect_tree_capsule(
    tree_id: str,
    body: Optional[CapsuleInspectIn] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """拨开树根查看埋藏的时间胶囊：他人胶囊先确认再开启（严守零日期/零内容剧透），确认后原子开启入匣。"""
    clean_tree = tree_id.strip()
    if clean_tree not in ISLAND_TREE_NAMES:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "这棵树不在小岛地图里")

    capsule = _find_unopened_at_tree(db, clean_tree)
    if capsule is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "树根下只有松软的泥土，什么也没埋")

    today = today_shanghai()
    now_utc = datetime.utcnow()
    locked, days_left = capsule_lock_status(capsule, today)
    patina = capsule_patina_stage(capsule, now_utc)
    marker = capsule.marker_style if capsule.marker_style in MARKER_STYLES else "soil"
    open_own = bool(body.open_own) if body is not None else False
    confirm_open = bool(body.confirm_open) if body is not None else False

    # 自己查看自己埋的胶囊：默认不消耗土里的惊喜，但约定日期到期后允许主动亲手开启
    if capsule.author == user.name:
        if not locked and open_own:
            capsule.opened_at = now_utc
            capsule.opened_by = user.name
            db.add(capsule)
            db.commit()
            db.refresh(capsule)
            return {
                "status": "opened",
                "just_opened": True,
                "capsule": serialize_capsule(capsule, db),
            }
        return {
            "status": "mine_waiting",
            "locked": locked,
            "unlock_date": capsule.unlock_date,
            "days_left": days_left,
            "can_open_own": (capsule.unlock_mode == "scheduled" and not locked),
            "capsule": serialize_capsule(capsule, db),
        }

    # 另一半偶遇发现：若约定日期未到，严禁泄露字条、照片、作者与埋藏日期，仅以风化外观传递岁月感
    if locked:
        return {
            "status": "locked",
            "tree_id": capsule.tree_id,
            "tree_name": tree_display_name(capsule.tree_id),
            "marker_style": marker,
            "patina_stage": patina,
            "unlock_date": capsule.unlock_date,
            "days_left": days_left,
            "is_mine": False,
        }

    # 另一半首次发现已可开启的胶囊：先询问是否打开，严禁提前改库或泄露任何内容与日期
    if not confirm_open:
        return {
            "status": "ready_to_open",
            "tree_id": capsule.tree_id,
            "tree_name": tree_display_name(capsule.tree_id),
            "marker_style": marker,
            "unlock_mode": capsule.unlock_mode,
            "patina_stage": patina,
            "is_mine": False,
        }

    capsule.opened_at = now_utc
    capsule.opened_by = user.name
    db.add(capsule)
    db.commit()
    db.refresh(capsule)
    return {
        "status": "opened",
        "just_opened": True,
        "capsule": serialize_capsule(capsule, db),
    }


@router.delete("/{capsule_id}")
def retrieve_own_capsule(
    capsule_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """允许埋藏者在尚未被发现前轻轻取回自己的胶囊；已挖开或他人的胶囊不可删除。"""
    capsule = db.get(TreeCapsule, capsule_id)
    if capsule is None:
        raise HTTPException(status.HTTP_404_NOT_FOUND, "这颗时间胶囊不存在")
    if capsule.author != user.name:
        raise HTTPException(status.HTTP_403_FORBIDDEN, "只能取回自己埋下的时间胶囊")
    if capsule.opened_at is not None:
        raise HTTPException(status.HTTP_409_CONFLICT, "这颗时间胶囊已经挖开珍藏在时光匣里了")
    db.delete(capsule)
    db.commit()
    return {"ok": True, "deleted_id": capsule_id}
