"""双人共享仓库、手工圣诞快递寄送/签收与客厅自由摆放 API。"""
from __future__ import annotations

from datetime import datetime
from typing import Literal

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel, Field
from sqlmodel import Session, delete, select

from ..config import is_decor_enabled
from ..db import get_db
from ..deps import get_current_user
from ..fixture_catalog import FIXTURE_SLOTS, FIXTURE_STYLES
from ..models import HomeFixture, HomeParcel, HomePlacement, User, WarehouseItem, jdump, jload
from ..room_runtime import home_runtime, study_runtime
from ..warehouse_service import (
    BOX_STYLES,
    DECOR_CATALOG,
    PARCEL_ITEM_IDS,
    build_keepsakes,
    get_fixtures_by_scene,
    serialize_parcel,
    serialize_placement,
    validate_fixture_change,
    validate_placements,
)


def require_decor_enabled() -> None:
    if not is_decor_enabled():
        raise HTTPException(403, "共享仓库、圣诞快递与全屋装修系统将在第二波（圣诞筹备季）开放哦")


router = APIRouter(
    prefix="/api/warehouse",
    tags=["warehouse"],
    dependencies=[Depends(get_current_user), Depends(require_decor_enabled)],
)


class ParcelItemIn(BaseModel):
    item_id: str
    qty: int = Field(default=1, ge=1, le=3)


class ParcelCreateIn(BaseModel):
    box_style: Literal["kraft_red", "pine_gold"] = "kraft_red"
    card_title: str = Field(default="给你的圣诞小快递", max_length=40)
    card_body: str = Field(default="", max_length=500)
    items: list[ParcelItemIn] = Field(min_length=1, max_length=8)


class PlacementIn(BaseModel):
    item_id: str
    x: int
    y: int
    flipped: bool = False


class PlacementsSaveIn(BaseModel):
    scene: Literal["home", "study"] = "home"
    placements: list[PlacementIn] = Field(default_factory=list)


class FixturesSaveIn(BaseModel):
    scene: Literal["home", "study"] = "home"
    fixtures: dict[str, str] = Field(default_factory=dict)


@router.get("")
def get_warehouse(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    """获取共享装饰仓、客厅/阁楼当前摆放与家具款式、待签与历史快递、以及岛屿纪念馆。"""
    inv_rows = db.exec(select(WarehouseItem)).all()
    inventory = {row.item_id: row.quantity for row in inv_rows if row.quantity > 0}
    all_placements = [
        serialize_placement(row)
        for row in db.exec(select(HomePlacement).order_by(HomePlacement.y, HomePlacement.id)).all()
    ]
    home_placements = [p for p in all_placements if p["scene"] == "home"]
    study_placements = [p for p in all_placements if p["scene"] == "study"]
    parcels = [
        serialize_parcel(row, viewer=user.name)
        for row in db.exec(select(HomeParcel).order_by(HomeParcel.created_at.desc(), HomeParcel.id.desc())).all()
    ]
    is_sender = user.name == "bear"
    visible_catalog = (
        list(DECOR_CATALOG)
        if is_sender
        else [item for item in DECOR_CATALOG if inventory.get(item["id"], 0) > 0]
    )
    visible_fixture_styles = (
        list(FIXTURE_STYLES)
        if is_sender
        else [st for st in FIXTURE_STYLES if inventory.get(st["item_id"], 0) > 0]
    )
    return {
        "can_send_parcel": is_sender,
        "catalog": visible_catalog,
        "fixture_slots": list(FIXTURE_SLOTS),
        "fixture_styles": visible_fixture_styles,
        "box_styles": list(BOX_STYLES),
        "inventory": inventory,
        "placements": home_placements,
        "placements_by_scene": {"home": home_placements, "study": study_placements},
        "fixtures": get_fixtures_by_scene(db),
        "parcels": parcels,
        "keepsakes": build_keepsakes(db),
    }


@router.post("/parcels", status_code=201)
def send_parcel(
    body: ParcelCreateIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """仅小熊可手工打包装饰或家具款式并寄送惊喜快递到小屋门口。"""
    if user.name != "bear":
        raise HTTPException(403, "圣诞惊喜快递由小熊亲手打包寄出哦")

    merged: dict[str, int] = {}
    for entry in body.items:
        item_id = entry.item_id.strip()
        if item_id not in PARCEL_ITEM_IDS:
            raise HTTPException(422, f"未知物品：{item_id}")
        merged[item_id] = merged.get(item_id, 0) + int(entry.qty)
    if sum(merged.values()) > 8:
        raise HTTPException(422, "单次快递最多打包 8 件物品，分几批寄更有拆箱惊喜感")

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
        if item_id not in PARCEL_ITEM_IDS:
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
    study_runtime.publish_external(db)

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
    """保存客厅或阁楼的 8px 自由摆放布置并实时广播给同屋的另一半。"""
    scene = body.scene
    cleaned = validate_placements(db, [p.model_dump() for p in body.placements], scene=scene)
    now = datetime.utcnow()
    db.exec(delete(HomePlacement).where(HomePlacement.scene == scene))
    for item in cleaned:
        db.add(
            HomePlacement(
                scene=scene,
                item_id=item["item_id"],
                x=item["x"],
                y=item["y"],
                flipped=item["flipped"],
                placed_by=user.name,
                updated_at=now,
            )
        )
    db.commit()
    (home_runtime if scene == "home" else study_runtime).publish_external(db)
    rows = db.exec(
        select(HomePlacement)
        .where(HomePlacement.scene == scene)
        .order_by(HomePlacement.y, HomePlacement.id)
    ).all()
    return {"scene": scene, "placements": [serialize_placement(r) for r in rows]}


@router.put("/fixtures")
def save_fixtures(
    body: FixturesSaveIn,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    """切换一楼客厅或二楼阁楼的大件家具与桌面装备款式并实时同步。"""
    scene = body.scene
    for slot, style_id in body.fixtures.items():
        validate_fixture_change(db, scene=scene, slot=slot, style_id=str(style_id).strip())

    now = datetime.utcnow()
    for slot, style_id in body.fixtures.items():
        style = str(style_id).strip()
        key = f"{scene}:{slot}"
        row = db.get(HomeFixture, key)
        if row is None:
            row = HomeFixture(key=key, scene=scene, slot=slot, style_id=style, updated_by=user.name, updated_at=now)
        else:
            row.style_id = style
            row.updated_by = user.name
            row.updated_at = now
        db.add(row)
    db.commit()
    (home_runtime if scene == "home" else study_runtime).publish_external(db)
    return {"scene": scene, "fixtures": get_fixtures_by_scene(db)[scene]}
