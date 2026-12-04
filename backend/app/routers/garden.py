"""海风花圃 REST 路由：播种、双人浇水、木牌、采收、送花束、拆封与园艺台花瓶。"""

from __future__ import annotations

from datetime import datetime
from typing import Optional

from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy import update
from sqlmodel import Session, select

from ..config import get_active_season
from ..db import get_db
from ..deps import get_current_user
from ..garden_service import (
    BOUQUET_MSG_MAX_LEN,
    CO_NURTURE_BOOST_RATIO,
    FLOWER_BY_ID,
    GARDEN_SLOTS,
    NOTE_MAX_LEN,
    WATER_BOOST_RATIO,
    WATER_COOLDOWN_SEC,
    build_garden_state,
    compute_unlock_map,
    ensure_garden_rows,
    is_in_season,
    partner_account,
    serialize_plot,
    user_display_map,
    utc_now_ms,
)
from ..models import GardenBouquet, GardenDiscovery, GardenDisplay, GardenPlot, User, jdump, jload
from ..room_runtime import garden_runtime

router = APIRouter(prefix="/api/garden", tags=["garden"], dependencies=[Depends(get_current_user)])


def _notify_garden(db: Session) -> None:
    garden_runtime.bump_garden_rev(db)


class PlantBody(BaseModel):
    flower_id: str
    note: str = ""


class NoteBody(BaseModel):
    note: str = ""


class HarvestBody(BaseModel):
    send_to_partner: bool = False
    message: str = ""


class SendBouquetBody(BaseModel):
    flower_id: str
    message: str = ""


class VaseBody(BaseModel):
    flower_id: str = ""
    co_nurtured: bool = False


def _validate_slot(slot: int) -> int:
    if slot < 0 or slot >= GARDEN_SLOTS:
        raise HTTPException(404, "花圃格子不存在")
    return slot


def _clean_text(text: str, limit: int) -> str:
    return (text or "").strip()[:limit]


def _get_or_create_discovery(db: Session, flower_id: str) -> GardenDiscovery:
    row = db.get(GardenDiscovery, flower_id)
    if row is None:
        row = GardenDiscovery(flower_id=flower_id)
        db.add(row)
        db.flush()
    return row


@router.get("")
def get_garden(db: Session = Depends(get_db), user: User = Depends(get_current_user)):
    return build_garden_state(db, user.name)


@router.post("/plots/{slot}/plant")
def plant_flower(
    slot: int,
    body: PlantBody,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _validate_slot(slot)
    fid = (body.flower_id or "").strip()
    if fid not in FLOWER_BY_ID:
        raise HTTPException(400, "未知的花卉品种")

    active_season = get_active_season()
    if not is_in_season(FLOWER_BY_ID[fid], active_season):
        raise HTTPException(400, "这颗种子当前季节休眠中，等换季再种吧")

    ensure_garden_rows(db)
    disc_map = {d.flower_id: d for d in db.exec(select(GardenDiscovery)).all()}
    unlocked, *_ = compute_unlock_map(disc_map)
    if not unlocked.get(fid, False):
        raise HTTPException(400, "这颗种子还没解锁，先收获或一起照料更多花吧")

    plot = db.get(GardenPlot, slot)
    if plot is None:
        raise HTTPException(404, "花圃格子不存在")
    if plot.flower_id:
        raise HTTPException(409, "这格土里已经种着花啦")

    now_ms = utc_now_ms()
    note = _clean_text(body.note, NOTE_MAX_LEN)
    res = db.exec(
        update(GardenPlot)
        .where(GardenPlot.slot == slot, GardenPlot.version == plot.version, GardenPlot.flower_id == "")
        .values(
            flower_id=fid,
            planted_by=user.name,
            planted_at_ms=now_ms,
            bonus_seconds=0,
            water_log_json="{}",
            co_nurtured=False,
            note=note,
            note_by=user.name if note else "",
            version=plot.version + 1,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "这格刚被另一半抢先种下啦")
    db.commit()
    _notify_garden(db)
    return {"ok": True, "state": build_garden_state(db, user.name, now_ms)}


@router.post("/plots/{slot}/water")
def water_flower(
    slot: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _validate_slot(slot)
    ensure_garden_rows(db)
    plot = db.get(GardenPlot, slot)
    if plot is None or not plot.flower_id or plot.flower_id not in FLOWER_BY_ID:
        raise HTTPException(400, "这格还是空土呢，先种下一颗种子吧")

    now_ms = utc_now_ms()
    names = user_display_map(db)
    view = serialize_plot(plot, user.name, names, now_ms)
    if view["stage"] == "bloom":
        raise HTTPException(400, "这朵花已经盛开啦，不用再浇水了")
    if not view["can_water"]:
        raise HTTPException(409, "刚浇过水不久，让它安静吸收一会儿吧")

    spec = FLOWER_BY_ID[plot.flower_id]
    grow_seconds = int(spec["grow_seconds"])
    water_log = jload(plot.water_log_json, {})
    if not isinstance(water_log, dict):
        water_log = {}
    water_log[user.name] = now_ms

    added = max(60, round(grow_seconds * WATER_BOOST_RATIO))
    triggered_co = False
    new_co = bool(plot.co_nurtured)
    if not new_co and ("bear" in water_log and "her" in water_log):
        new_co = True
        triggered_co = True
        added += max(60, round(grow_seconds * CO_NURTURE_BOOST_RATIO))

    res = db.exec(
        update(GardenPlot)
        .where(GardenPlot.slot == slot, GardenPlot.version == plot.version, GardenPlot.flower_id == plot.flower_id)
        .values(
            bonus_seconds=plot.bonus_seconds + added,
            water_log_json=jdump(water_log),
            co_nurtured=new_co,
            version=plot.version + 1,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "花圃状态刚更新，请再点一次")
    db.commit()
    _notify_garden(db)
    return {
        "ok": True,
        "bonus_added_seconds": added,
        "triggered_co_nurture": triggered_co,
        "cooldown_seconds": WATER_COOLDOWN_SEC,
        "state": build_garden_state(db, user.name, now_ms),
    }


@router.put("/plots/{slot}/note")
def update_plot_note(
    slot: int,
    body: NoteBody,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _validate_slot(slot)
    ensure_garden_rows(db)
    plot = db.get(GardenPlot, slot)
    if plot is None or not plot.flower_id:
        raise HTTPException(400, "先种下一株花，再插小木牌吧")
    note = _clean_text(body.note, NOTE_MAX_LEN)
    plot.note = note
    plot.note_by = user.name if note else ""
    plot.version += 1
    db.add(plot)
    db.commit()
    _notify_garden(db)
    return {"ok": True, "state": build_garden_state(db, user.name)}


@router.post("/plots/{slot}/harvest")
def harvest_flower(
    slot: int,
    body: Optional[HarvestBody] = None,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _validate_slot(slot)
    payload = body or HarvestBody()
    ensure_garden_rows(db)
    plot = db.get(GardenPlot, slot)
    if plot is None or not plot.flower_id or plot.flower_id not in FLOWER_BY_ID:
        raise HTTPException(409, "这格里的花已经被采收啦")

    now_ms = utc_now_ms()
    names = user_display_map(db)
    view = serialize_plot(plot, user.name, names, now_ms)
    if view["stage"] != "bloom":
        raise HTTPException(400, "花还没完全盛开，再耐心等等它")

    fid = plot.flower_id
    co_nurtured = bool(plot.co_nurtured)

    # 原子清空土格，确保并发双击/双人同时采收不会复制成果
    res = db.exec(
        update(GardenPlot)
        .where(GardenPlot.slot == slot, GardenPlot.version == plot.version, GardenPlot.flower_id == fid)
        .values(
            flower_id="",
            planted_by="",
            planted_at_ms=0,
            bonus_seconds=0,
            water_log_json="{}",
            co_nurtured=False,
            note="",
            note_by="",
            version=plot.version + 1,
        )
    )
    if res.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "这朵花刚刚已经被收进花篮啦")

    disc = _get_or_create_discovery(db, fid)
    is_new_discovery = disc.harvest_count == 0
    is_new_starlight = co_nurtured and disc.co_nurtured_count == 0
    if disc.first_harvested_at is None:
        disc.first_harvested_at = datetime.utcnow()
        disc.first_harvested_by = user.name
    disc.harvest_count += 1
    if co_nurtured:
        disc.co_nurtured_count += 1

    created_bouquet_id: Optional[int] = None
    if payload.send_to_partner:
        bouquet = GardenBouquet(
            from_user=user.name,
            to_user=partner_account(user.name),
            flower_id=fid,
            co_nurtured=co_nurtured,
            message=_clean_text(payload.message, BOUQUET_MSG_MAX_LEN),
        )
        db.add(bouquet)
        db.flush()
        created_bouquet_id = bouquet.id
    else:
        if user.name == "bear":
            disc.bear_basket += 1
        else:
            disc.her_basket += 1

    db.add(disc)
    db.commit()
    _notify_garden(db)
    return {
        "ok": True,
        "harvested": {
            "flower_id": fid,
            "flower_name": FLOWER_BY_ID[fid]["name"],
            "co_nurtured": co_nurtured,
            "is_new_discovery": is_new_discovery,
            "is_new_starlight": is_new_starlight,
            "bouquet_id": created_bouquet_id,
        },
        "state": build_garden_state(db, user.name, now_ms),
    }


@router.delete("/plots/{slot}")
def clear_plot(
    slot: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _validate_slot(slot)
    ensure_garden_rows(db)
    plot = db.get(GardenPlot, slot)
    if plot is None:
        raise HTTPException(404, "花圃格子不存在")
    plot.flower_id = ""
    plot.planted_by = ""
    plot.planted_at_ms = 0
    plot.bonus_seconds = 0
    plot.water_log_json = "{}"
    plot.co_nurtured = False
    plot.note = ""
    plot.note_by = ""
    plot.version += 1
    db.add(plot)
    db.commit()
    _notify_garden(db)
    return {"ok": True, "state": build_garden_state(db, user.name)}


@router.post("/bouquets")
def send_bouquet(
    body: SendBouquetBody,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    fid = (body.flower_id or "").strip()
    if fid not in FLOWER_BY_ID:
        raise HTTPException(400, "未知的花卉品种")

    col = GardenDiscovery.bear_basket if user.name == "bear" else GardenDiscovery.her_basket
    res = db.exec(
        update(GardenDiscovery)
        .where(GardenDiscovery.flower_id == fid, col >= 1)
        .values({col.key: col - 1})
    )
    if res.rowcount != 1:
        db.rollback()
        raise HTTPException(409, "花篮里目前没有这朵花可以送出哦")

    disc = db.get(GardenDiscovery, fid)
    bouquet = GardenBouquet(
        from_user=user.name,
        to_user=partner_account(user.name),
        flower_id=fid,
        co_nurtured=bool(disc and disc.co_nurtured_count > 0),
        message=_clean_text(body.message, BOUQUET_MSG_MAX_LEN),
    )
    db.add(bouquet)
    db.commit()
    db.refresh(bouquet)
    _notify_garden(db)
    return {"ok": True, "bouquet_id": bouquet.id, "state": build_garden_state(db, user.name)}


@router.post("/bouquets/{bouquet_id}/open")
def open_bouquet(
    bouquet_id: int,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    bouquet = db.get(GardenBouquet, bouquet_id)
    if bouquet is None:
        raise HTTPException(404, "花束不存在")
    if bouquet.to_user != user.name:
        raise HTTPException(403, "这是送给另一半的花束哦，留给 TA 亲自拆开吧")
    if bouquet.opened_at is None:
        bouquet.opened_at = datetime.utcnow()
        db.add(bouquet)
        db.commit()
        _notify_garden(db)
    return {"ok": True, "state": build_garden_state(db, user.name)}


@router.put("/vase")
def update_vase(
    body: VaseBody,
    db: Session = Depends(get_db),
    user: User = Depends(get_current_user),
):
    _, display = ensure_garden_rows(db)
    fid = (body.flower_id or "").strip()
    if not fid:
        display.vase_flower_id = ""
        display.vase_co_nurtured = False
        display.vase_updated_by = user.name
        display.vase_updated_at = datetime.utcnow()
        db.add(display)
        db.commit()
        _notify_garden(db)
        return {"ok": True, "state": build_garden_state(db, user.name)}

    if fid not in FLOWER_BY_ID:
        raise HTTPException(400, "未知的花卉品种")

    disc = db.get(GardenDiscovery, fid)
    received = db.exec(
        select(GardenBouquet).where(GardenBouquet.flower_id == fid).limit(1)
    ).first()
    if (disc is None or disc.harvest_count <= 0) and received is None:
        raise HTTPException(400, "先收获或收到这朵花，再插进花瓶吧")

    display.vase_flower_id = fid
    display.vase_co_nurtured = bool(body.co_nurtured and ((disc and disc.co_nurtured_count > 0) or (received and received.co_nurtured)))
    display.vase_updated_by = user.name
    display.vase_updated_at = datetime.utcnow()
    db.add(display)
    db.commit()
    _notify_garden(db)
    return {"ok": True, "state": build_garden_state(db, user.name)}
