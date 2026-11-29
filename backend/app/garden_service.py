"""海风花圃领域规则：花卉目录、服务端真实时间成长、双人照料加速与状态序列化。"""

from __future__ import annotations

import math
import time
from typing import Any, Optional

from sqlmodel import Session, select

from .models import GardenBouquet, GardenDiscovery, GardenDisplay, GardenPlot, User, jload

GARDEN_SLOTS = 6  # 首期 2x3，后续扩展可直接上调槽位数
WATER_COOLDOWN_SEC = 6 * 3600  # 每人每格 6 小时可浇水一次
WATER_BOOST_RATIO = 0.15  # 每次浇水缩短 15% 总成长时长
CO_NURTURE_BOOST_RATIO = 0.15  # 达成双人共同照料额外缩短 15%
NOTE_MAX_LEN = 24
BOUQUET_MSG_MAX_LEN = 80

FLOWER_CATALOG: list[dict[str, Any]] = [
    {
        "id": "sunflower",
        "name": "暖阳向日葵",
        "grow_seconds": 12 * 3600,
        "meaning": "每天都想向着你",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "开园自带种子",
        "night_glow": False,
        "accent": "#f4b942",
    },
    {
        "id": "daisy",
        "name": "奶油小雏菊",
        "grow_seconds": 12 * 3600,
        "meaning": "平淡日子也闪闪发光",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "开园自带种子",
        "night_glow": False,
        "accent": "#fdf3d6",
    },
    {
        "id": "bluebell",
        "name": "海盐蓝风铃",
        "grow_seconds": 16 * 3600,
        "meaning": "听见海风就想起你",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "开园自带种子",
        "night_glow": False,
        "accent": "#7ab8e8",
    },
    {
        "id": "tulip",
        "name": "晚霞郁金香",
        "grow_seconds": 18 * 3600,
        "meaning": "傍晚的橘色天空分你一半",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "开园自带种子",
        "night_glow": False,
        "accent": "#eb7d66",
    },
    {
        "id": "rose",
        "name": "蜜桃小蔷薇",
        "grow_seconds": 20 * 3600,
        "meaning": "一点点甜，刚好装满今天",
        "unlock_type": "harvests",
        "unlock_target": 2,
        "unlock_hint": "累计采收 2 朵花解锁",
        "night_glow": False,
        "accent": "#f08fa3",
    },
    {
        "id": "lavender",
        "name": "海风薰衣草",
        "grow_seconds": 24 * 3600,
        "meaning": "想把安静的晚风寄给你",
        "unlock_type": "harvests",
        "unlock_target": 4,
        "unlock_hint": "累计采收 4 朵花解锁",
        "night_glow": False,
        "accent": "#a58cd6",
    },
    {
        "id": "lily",
        "name": "月光白铃兰",
        "grow_seconds": 28 * 3600,
        "meaning": "有你的夜里从来不黑",
        "unlock_type": "harvests",
        "unlock_target": 6,
        "unlock_hint": "累计采收 6 朵花解锁",
        "night_glow": True,
        "accent": "#e4f4ff",
    },
    {
        "id": "cotton",
        "name": "白熊棉花花",
        "grow_seconds": 32 * 3600,
        "meaning": "像拥抱一样软乎乎",
        "unlock_type": "co_nurtured",
        "unlock_target": 3,
        "unlock_hint": "双人共同照料成熟 3 株解锁",
        "night_glow": True,
        "accent": "#fff8ee",
    },
]

FLOWER_BY_ID: dict[str, dict[str, Any]] = {f["id"]: f for f in FLOWER_CATALOG}


def utc_now_ms() -> int:
    return int(time.time() * 1000)


def partner_account(account: str) -> str:
    return "her" if account == "bear" else "bear"


def ensure_garden_rows(db: Session) -> tuple[list[GardenPlot], GardenDisplay]:
    """确保固定槽位与园艺台花瓶记录已初始化。"""
    existing = {p.slot: p for p in db.exec(select(GardenPlot)).all()}
    dirty = False
    for slot in range(GARDEN_SLOTS):
        if slot not in existing:
            row = GardenPlot(slot=slot)
            db.add(row)
            existing[slot] = row
            dirty = True
    display = db.get(GardenDisplay, 1)
    if display is None:
        display = GardenDisplay(id=1)
        db.add(display)
        dirty = True
    if dirty:
        db.commit()
        for slot in range(GARDEN_SLOTS):
            db.refresh(existing[slot])
        db.refresh(display)
    return [existing[i] for i in range(GARDEN_SLOTS)], display


def compute_unlock_map(discoveries: dict[str, GardenDiscovery]) -> tuple[dict[str, bool], int, int]:
    total_harvests = sum(d.harvest_count for d in discoveries.values())
    total_co = sum(d.co_nurtured_count for d in discoveries.values())
    unlocked: dict[str, bool] = {}
    for spec in FLOWER_CATALOG:
        utype = spec["unlock_type"]
        target = int(spec["unlock_target"])
        if utype == "starter":
            unlocked[spec["id"]] = True
        elif utype == "harvests":
            unlocked[spec["id"]] = total_harvests >= target
        elif utype == "co_nurtured":
            unlocked[spec["id"]] = total_co >= target
        else:
            unlocked[spec["id"]] = False
    return unlocked, total_harvests, total_co


def serialize_plot(
    plot: GardenPlot,
    viewer: str,
    names: dict[str, str],
    now_ms: int,
) -> dict[str, Any]:
    water_log_raw = jload(plot.water_log_json, {})
    water_log: dict[str, int] = {}
    if isinstance(water_log_raw, dict):
        for k, v in water_log_raw.items():
            if isinstance(k, str) and isinstance(v, (int, float)):
                water_log[k] = int(v)

    if not plot.flower_id or plot.flower_id not in FLOWER_BY_ID:
        return {
            "slot": plot.slot,
            "flower_id": "",
            "stage": "empty",
            "progress": 0.0,
            "remaining_seconds": 0,
            "grow_seconds": 0,
            "planted_by": "",
            "planted_by_display": "",
            "planted_at_ms": 0,
            "co_nurtured": False,
            "soil_wet": False,
            "can_water": False,
            "next_water_in_seconds": 0,
            "watered_by": [],
            "last_watered_by": "",
            "last_watered_by_display": "",
            "last_watered_at_ms": 0,
            "note": "",
            "note_by": "",
            "note_by_display": "",
            "version": plot.version,
        }

    spec = FLOWER_BY_ID[plot.flower_id]
    grow_seconds = int(spec["grow_seconds"])
    elapsed = max(0.0, (now_ms - plot.planted_at_ms) / 1000.0) + max(0, plot.bonus_seconds)
    progress = min(1.0, elapsed / grow_seconds) if grow_seconds > 0 else 1.0
    if progress >= 1.0:
        stage = "bloom"
    elif progress >= 0.70:
        stage = "bud"
    elif progress >= 0.30:
        stage = "sprout"
    else:
        stage = "seed"

    remaining_seconds = 0 if stage == "bloom" else max(1, math.ceil(grow_seconds - elapsed))
    last_actor = ""
    last_ms = 0
    for actor, ts in water_log.items():
        if ts >= last_ms:
            last_ms = ts
            last_actor = actor

    soil_wet = last_ms > 0 and (now_ms - last_ms) < WATER_COOLDOWN_SEC * 1000
    viewer_last = water_log.get(viewer, 0)
    cooldown_left = 0
    if viewer_last > 0:
        diff_sec = (now_ms - viewer_last) / 1000.0
        if diff_sec < WATER_COOLDOWN_SEC:
            cooldown_left = max(1, math.ceil(WATER_COOLDOWN_SEC - diff_sec))
    can_water = stage != "bloom" and cooldown_left == 0

    return {
        "slot": plot.slot,
        "flower_id": plot.flower_id,
        "stage": stage,
        "progress": round(progress, 4),
        "remaining_seconds": remaining_seconds,
        "grow_seconds": grow_seconds,
        "planted_by": plot.planted_by,
        "planted_by_display": names.get(plot.planted_by, plot.planted_by),
        "planted_at_ms": plot.planted_at_ms,
        "co_nurtured": bool(plot.co_nurtured),
        "soil_wet": soil_wet,
        "can_water": can_water,
        "next_water_in_seconds": 0 if stage == "bloom" else cooldown_left,
        "watered_by": sorted(water_log.keys()),
        "last_watered_by": last_actor,
        "last_watered_by_display": names.get(last_actor, last_actor) if last_actor else "",
        "last_watered_at_ms": last_ms,
        "note": plot.note,
        "note_by": plot.note_by,
        "note_by_display": names.get(plot.note_by, plot.note_by) if plot.note_by else "",
        "version": plot.version,
    }


def user_display_map(db: Session) -> dict[str, str]:
    users = db.exec(select(User)).all()
    return {u.name: (u.display or u.name) for u in users}


def build_garden_state(db: Session, viewer: str, now_ms: Optional[int] = None) -> dict[str, Any]:
    ts = utc_now_ms() if now_ms is None else now_ms
    plots, display = ensure_garden_rows(db)
    names = user_display_map(db)
    disc_map = {d.flower_id: d for d in db.exec(select(GardenDiscovery)).all()}
    unlocked_map, total_harvests, total_co = compute_unlock_map(disc_map)

    plot_views = [serialize_plot(p, viewer, names, ts) for p in plots]
    almanac: list[dict[str, Any]] = []
    discovered_count = 0
    starlight_count = 0
    for spec in FLOWER_CATALOG:
        fid = spec["id"]
        d = disc_map.get(fid)
        discovered = bool(d and d.harvest_count > 0)
        starlight = bool(d and d.co_nurtured_count > 0)
        if discovered:
            discovered_count += 1
        if starlight:
            starlight_count += 1
        basket = (d.bear_basket if viewer == "bear" else d.her_basket) if d else 0
        almanac.append(
            {
                **spec,
                "unlocked": unlocked_map[fid],
                "discovered": discovered,
                "starlight_discovered": starlight,
                "harvest_count": d.harvest_count if d else 0,
                "co_nurtured_count": d.co_nurtured_count if d else 0,
                "first_harvested_at": d.first_harvested_at.isoformat() if (d and d.first_harvested_at) else None,
                "first_harvested_by": d.first_harvested_by if d else "",
                "first_harvested_by_display": names.get(d.first_harvested_by, d.first_harvested_by) if (d and d.first_harvested_by) else "",
                "my_basket": basket,
            }
        )

    bouquet_rows = db.exec(
        select(GardenBouquet).order_by(GardenBouquet.created_at.desc(), GardenBouquet.id.desc()).limit(40)
    ).all()
    bouquets = [
        {
            "id": b.id,
            "from_user": b.from_user,
            "from_display": names.get(b.from_user, b.from_user),
            "to_user": b.to_user,
            "to_display": names.get(b.to_user, b.to_user),
            "flower_id": b.flower_id,
            "flower_name": FLOWER_BY_ID.get(b.flower_id, {}).get("name", b.flower_id),
            "co_nurtured": bool(b.co_nurtured),
            "message": b.message,
            "created_at": b.created_at.isoformat(),
            "opened_at": b.opened_at.isoformat() if b.opened_at else None,
            "unread": b.to_user == viewer and b.opened_at is None,
        }
        for b in bouquet_rows
    ]
    unopened_count = sum(1 for b in bouquets if b["unread"])
    blooming_count = sum(1 for p in plot_views if p["stage"] == "bloom")
    growing_count = sum(1 for p in plot_views if p["stage"] in ("seed", "sprout", "bud"))
    can_water_count = sum(1 for p in plot_views if p["can_water"])

    return {
        "actor": viewer,
        "slot_count": GARDEN_SLOTS,
        "server_now_ms": ts,
        "plots": plot_views,
        "almanac": almanac,
        "bouquets": bouquets,
        "vase": {
            "flower_id": display.vase_flower_id,
            "flower_name": FLOWER_BY_ID.get(display.vase_flower_id, {}).get("name", "") if display.vase_flower_id else "",
            "co_nurtured": bool(display.vase_co_nurtured),
            "updated_by": display.vase_updated_by,
            "updated_by_display": names.get(display.vase_updated_by, display.vase_updated_by) if display.vase_updated_by else "",
            "updated_at": display.vase_updated_at.isoformat() if display.vase_updated_at else None,
        },
        "stats": {
            "blooming_count": blooming_count,
            "growing_count": growing_count,
            "empty_count": GARDEN_SLOTS - blooming_count - growing_count,
            "can_water_count": can_water_count,
            "unopened_bouquets": unopened_count,
            "total_harvests": total_harvests,
            "total_co_nurtured": total_co,
            "discovered_count": discovered_count,
            "starlight_count": starlight_count,
            "catalog_total": len(FLOWER_CATALOG),
        },
    }


def build_garden_digest(db: Session, viewer: str, now_ms: Optional[int] = None) -> dict[str, Any]:
    """供 /api/agent/digest 使用的轻量摘要（不泄露未拆花束寄语正文，保护惊喜感）。"""
    state = build_garden_state(db, viewer, now_ms)
    unread_top = next((b for b in state["bouquets"] if b["unread"]), None)
    return {
        "stats": state["stats"],
        "vase": state["vase"],
        "plots": [
            {
                "slot": p["slot"],
                "flower_id": p["flower_id"],
                "stage": p["stage"],
                "progress": p["progress"],
                "co_nurtured": p["co_nurtured"],
                "can_water": p["can_water"],
                "note": p["note"],
            }
            for p in state["plots"]
            if p["flower_id"]
        ],
        "latest_unopened_bouquet": (
            {
                "id": unread_top["id"],
                "from_user": unread_top["from_user"],
                "from_display": unread_top["from_display"],
                "flower_id": unread_top["flower_id"],
                "flower_name": unread_top["flower_name"],
                "created_at": unread_top["created_at"],
            }
            if unread_top
            else None
        ),
    }
