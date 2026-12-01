"""双人共享仓库、手工圣诞快递寄送/签收与客厅自由摆放 API。"""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, delete, select

from ..db import get_db
from ..deps import get_current_user
from ..models import HomeParcel, HomePlacement, User, WarehouseItem, jdump, jload
from ..room_runtime import home_runtime
from ..warehouse_service import (
    BOX_STYLES,
    DECOR_BY_ID,
    DECOR_CATALOG,
    build_keepsakes,
    serialize_parcel,
    serialize_placement,
    validate_placements,
)

router = APIRouter(prefix="/api/warehouse", tags=["warehouse"], dependencies=[Depends(get_current_user)])


class ParcelItemIn(BaseModel):
    item_id: str
    qty: int = Field(default=1, ge=1, le=3)


class ParcelCreateIn(BaseModel):
    box_style: Literal["kraft_red", "pine_gold"] = "kraft_red"
    card_title: str = Field(default="给你的圣诞小快递", max_length=40)
    card_body: str = Field(default="", max_length=500)
    items: list[ParcelItemIn] = Field(min_length=1, max_length=6)


class PlacementIn(BaseModel):
    item_id: str
    x: int
    y: int
    flipped: bool = False


class PlacementsSaveIn(BaseModel):
    placements: list[PlacementIn] = Field(default_factory=list)


@router.get("")
def get_warehouse(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """获取共享装饰仓、客厅当前摆放、待签与历史快递、以及岛屿纪念馆。"""
    inv_rows = db.exec(select(WarehouseItem)).all()
    inventory = {row.item_id: row.quantity for row in inv_rows if row.quantity > 0}
    placements = [
        serialize_placement(row)
        for row in db.exec(select(HomePlacement).order_by(HomePlacement.y, HomePlacement.id)).all()
    ]
    parcels = [
        serialize_parcel(row, viewer=user.name)
        for row in db.exec(select(HomeParcel).order_by(HomeParcel.created_at.desc(), HomeParcel.id.desc())).all()
    ]
    return {
        "can_send_parcel": user.name == "bear",
        "catalog": list(DECOR_CATALOG),
        "box_styles": list(BOX_STYLES),
        "inventory": inventory,
        "placements": placements,
        "parcels": parcels,
        "keepsakes": build_keepsakes(db),
    }


@router.post("/parcels", status_code=201)
def send_parcel(
    body: ParcelCreateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """仅小熊可手工打包装饰并寄送圣诞快递到小屋门口。"""
    if user.name != "bear":
        raise HTTPException(403, "圣诞惊喜快递由小熊亲手打包寄出哦")

    merged: dict[str, int] = {}
    for entry in body.items:
        item_id = entry.item_id.strip()
        if item_id not in DECOR_BY_ID:
            raise HTTPException(422, f"未知装饰：{item_id}")
        merged[item_id] = merged.get(item_id, 0) + int(entry.qty)
    if sum(merged.values()) > 6:
        raise HTTPException(422, "单次快递最多打包 6 件装饰，分几批寄更有拆箱惊喜感")

    title = body.card_title.strip() or "给你的圣诞小快递"
    card_body = body.card_body.strip()
    items_payload = [{"item_id": k, "qty": v} for k, v in merged.items()]

    parcel = HomeParcel(
        from_user=user.name,
        to_user="her",
        box_style=body.box_style,
        card_title=title,
        card_body=card_body,
        items_json=jdump(items_payload),
    )
    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    home_runtime.publish_external(db)
    return {"parcel": serialize_parcel(parcel, viewer=user.name)}


@router.post("/parcels/{parcel_id}/sign")
def sign_parcel(
    parcel_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """收件人拆箱签收快递，自动将所有圣诞装饰收入双人共享仓库。"""
    parcel = db.get(HomeParcel, parcel_id)
    if not parcel:
        raise HTTPException(404, "没找到这份快递")
    if parcel.signed_at is not None:
        raise HTTPException(409, "这份快递已经签收拆开啦")
    if user.name != parcel.to_user:
        raise HTTPException(403, "这份惊喜快递是寄给她的，留给她亲自拆开吧")

    items = jload(parcel.items_json, []) or []
    now = datetime.utcnow()
    for entry in items:
        item_id = str(entry.get("item_id", "")).strip()
        qty = max(1, int(entry.get("qty", 1)))
        if item_id not in DECOR_BY_ID:
            continue
        row = db.get(WarehouseItem, item_id)
        if row is None:
            row = WarehouseItem(item_id=item_id, quantity=qty, unlocked_at=now, unlocked_by=user.name)
        else:
            row.quantity += qty
        db.add(row)

    parcel.signed_at = now
    parcel.signed_by = user.name
    db.add(parcel)
    db.commit()
    db.refresh(parcel)
    home_runtime.publish_external(db)

    inv_rows = db.exec(select(WarehouseItem)).all()
    return {
        "parcel": serialize_parcel(parcel, viewer=user.name),
        "inventory": {row.item_id: row.quantity for row in inv_rows if row.quantity > 0},
    }


@router.put("/placements")
def save_placements(
    body: PlacementsSaveIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """保存客厅 8px 自由摆放布置并实时广播给客厅内的另一半。"""
    cleaned = validate_placements(db, [p.model_dump() for p in body.placements])
    now = datetime.utcnow()
    db.exec(delete(HomePlacement))
    for item in cleaned:
        db.add(
            HomePlacement(
                item_id=item["item_id"],
                x=item["x"],
                y=item["y"],
                flipped=item["flipped"],
                placed_by=user.name,
                updated_at=now,
            )
        )
    db.commit()
    home_runtime.publish_external(db)
    rows = db.exec(select(HomePlacement).order_by(HomePlacement.y, HomePlacement.id)).all()
    return {"placements": [serialize_placement(r) for r in rows]}
