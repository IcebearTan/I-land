"""海风花圃领域规则：花卉目录、服务端真实时间成长、双人照料加速与状态序列化。"""

from __future__ import annotations

import math
import time
from typing import Any, Optional

from sqlmodel import Session, select

from .config import get_active_season
from .models import GardenBouquet, GardenDiscovery, GardenDisplay, GardenPlot, User, jload

GARDEN_SLOTS = 6  # 首期 2x3，后续扩展可直接上调槽位数
WATER_COOLDOWN_SEC = 6 * 3600  # 每人每格 6 小时可浇水一次
WATER_BOOST_RATIO = 0.15  # 每次浇水缩短 15% 总成长时长
CO_NURTURE_BOOST_RATIO = 0.15  # 达成双人共同照料额外缩短 15%
NOTE_MAX_LEN = 24
BOUQUET_MSG_MAX_LEN = 80

WINTER_SEASONS = ("winter", "winter_prep", "christmas")
FESTIVE_WINTER_SEASONS = ("winter_prep", "christmas")
ALL_SEASONS = ("default", "winter", "winter_prep", "christmas")

FLOWER_CATALOG: list[dict[str, Any]] = [
    # ---- 海风春夏常驻花卉（default 当季；冬季旧花在土里暖床护养不枯萎，图鉴与花篮永久保留） ----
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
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
        "season_group": "spring",
        "seasons": ["default"],
        "category": "flower",
        "edible": False,
    },
    # ---- 全季常青（春夏与凛冬均可种植） ----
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
        "season_group": "all",
        "seasons": list(ALL_SEASONS),
        "category": "flower",
        "edible": False,
    },
    # ---- 第一波 · 纯冬令作物（4 种冬花 + 2 种冬日可食果实，0 圣诞剧透） ----
    {
        "id": "snowdrop",
        "name": "霜铃雪滴花",
        "grow_seconds": 12 * 3600,
        "meaning": "再冷的冬天也会先为你开",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "凛冬当季自带种子",
        "night_glow": False,
        "accent": "#eaf4fc",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
    {
        "id": "camellia",
        "name": "绯雪山茶",
        "grow_seconds": 16 * 3600,
        "meaning": "雪地里最暖的一抹红",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "凛冬当季自带种子",
        "night_glow": False,
        "accent": "#da424e",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
    {
        "id": "wintersweet",
        "name": "踏雪腊梅",
        "grow_seconds": 18 * 3600,
        "meaning": "把整季暗香留到你回来",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "凛冬当季自带种子",
        "night_glow": False,
        "accent": "#f4c042",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
    {
        "id": "strawberry",
        "name": "霜糖草莓",
        "grow_seconds": 14 * 3600,
        "meaning": "冬天咬开的第一口甜，分你最大那颗",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "凛冬当季自带果苗",
        "night_glow": False,
        "accent": "#e4383c",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "crop",
        "edible": True,
    },
    {
        "id": "chestnut",
        "name": "暖冬甜栗",
        "grow_seconds": 20 * 3600,
        "meaning": "揣在口袋里热乎乎的，牵手就不冷啦",
        "unlock_type": "winter_harvests",
        "unlock_target": 1,
        "unlock_hint": "冬季累计采收 1 株作物解锁",
        "night_glow": False,
        "accent": "#9a522a",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "crop",
        "edible": True,
    },
    {
        "id": "winterberry",
        "name": "冬青红果",
        "grow_seconds": 22 * 3600,
        "meaning": "把冬天串成一颗颗亮晶晶的甜果",
        "unlock_type": "winter_harvests",
        "unlock_target": 2,
        "unlock_hint": "冬季累计采收 2 株作物解锁",
        "night_glow": True,
        "accent": "#d8303c",
        "season_group": "winter",
        "seasons": list(WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
    # ---- 第二/三波 · 圣诞筹备与盛装限定花卉（第一波纯冬态下完全隐藏，零提前剧透） ----
    {
        "id": "poinsettia",
        "name": "绒星一品红",
        "grow_seconds": 20 * 3600,
        "meaning": "平安夜的红星先点亮给你",
        "unlock_type": "starter",
        "unlock_target": 0,
        "unlock_hint": "圣诞筹备季自动解锁",
        "night_glow": False,
        "accent": "#e4383c",
        "season_group": "winter",
        "seasons": list(FESTIVE_WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
    {
        "id": "mistletoe",
        "name": "星夜槲寄生",
        "grow_seconds": 28 * 3600,
        "meaning": "站在槲寄生下，就顺理成章抱紧你",
        "unlock_type": "winter_co_nurtured",
        "unlock_target": 2,
        "unlock_hint": "冬季双人共育成熟 2 株作物解锁",
        "night_glow": True,
        "accent": "#dcecf6",
        "season_group": "winter",
        "seasons": list(FESTIVE_WINTER_SEASONS),
        "category": "flower",
        "edible": False,
    },
]

FLOWER_BY_ID: dict[str, dict[str, Any]] = {f["id"]: f for f in FLOWER_CATALOG}
WINTER_CROP_IDS: set[str] = {f["id"] for f in FLOWER_CATALOG if f["season_group"] == "winter"}


def is_in_season(spec: dict[str, Any], season: Optional[str] = None) -> bool:
    active = season or get_active_season()
    return active in spec["seasons"]


def is_visible_in_almanac(
    spec: dict[str, Any],
    season: str,
    disc: Optional[GardenDiscovery],
    active_ids: set[str],
) -> bool:
    """图鉴展示规则：当季始终可见；春夏旧花冬季归档保留；未开放波次的圣诞限定严守零剧透。"""
    if season in spec["seasons"]:
        return True
    # 有历史记录/在土里/花瓶或花束里涉及到的品种永不消失
    if spec["id"] in active_ids or (disc is not None and (disc.harvest_count > 0 or disc.bear_basket > 0 or disc.her_basket > 0)):
        return True
    # 冬季时保留春夏常驻花在“海风春夏”归档分区，老玩家收藏一目了然
    if season in WINTER_SEASONS and spec["season_group"] == "spring":
        return True
    return False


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


def compute_unlock_map(discoveries: dict[str, GardenDiscovery]) -> tuple[dict[str, bool], int, int, int, int]:
    total_harvests = sum(d.harvest_count for d in discoveries.values())
    total_co = sum(d.co_nurtured_count for d in discoveries.values())
    winter_harvests = sum(d.harvest_count for fid, d in discoveries.items() if fid in WINTER_CROP_IDS)
    winter_co = sum(d.co_nurtured_count for fid, d in discoveries.items() if fid in WINTER_CROP_IDS)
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
        elif utype == "winter_harvests":
            unlocked[spec["id"]] = winter_harvests >= target
        elif utype == "winter_co_nurtured":
            unlocked[spec["id"]] = winter_co >= target
        else:
            unlocked[spec["id"]] = False
    return unlocked, total_harvests, total_co, winter_harvests, winter_co


def serialize_plot(
    plot: GardenPlot,
    viewer: str,
    names: dict[str, str],
    now_ms: int,
    season: Optional[str] = None,
) -> dict[str, Any]:
    active_season = season or get_active_season()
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
            "off_season": False,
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
        "off_season": not is_in_season(spec, active_season),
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


def build_garden_state(
    db: Session,
    viewer: str,
    now_ms: Optional[int] = None,
    season: Optional[str] = None,
) -> dict[str, Any]:
    ts = utc_now_ms() if now_ms is None else now_ms
    active_season = season or get_active_season()
    plots, display = ensure_garden_rows(db)
    names = user_display_map(db)
    disc_map = {d.flower_id: d for d in db.exec(select(GardenDiscovery)).all()}
    unlocked_map, total_harvests, total_co, winter_harvests, winter_co = compute_unlock_map(disc_map)

    bouquet_rows = db.exec(
        select(GardenBouquet).order_by(GardenBouquet.created_at.desc(), GardenBouquet.id.desc()).limit(40)
    ).all()
    active_ids: set[str] = {p.flower_id for p in plots if p.flower_id}
    if display.vase_flower_id:
        active_ids.add(display.vase_flower_id)
    for b in bouquet_rows:
        if b.flower_id:
            active_ids.add(b.flower_id)

    plot_views = [serialize_plot(p, viewer, names, ts, active_season) for p in plots]
    almanac: list[dict[str, Any]] = []
    discovered_count = 0
    starlight_count = 0
    in_season_discovered_count = 0
    in_season_catalog_total = 0
    edible_basket_count = 0
    for spec in FLOWER_CATALOG:
        fid = spec["id"]
        d = disc_map.get(fid)
        if not is_visible_in_almanac(spec, active_season, d, active_ids):
            continue
        in_season = is_in_season(spec, active_season)
        discovered = bool(d and d.harvest_count > 0)
        starlight = bool(d and d.co_nurtured_count > 0)
        if discovered:
            discovered_count += 1
        if starlight:
            starlight_count += 1
        if in_season:
            in_season_catalog_total += 1
            if discovered:
                in_season_discovered_count += 1
        basket = (d.bear_basket if viewer == "bear" else d.her_basket) if d else 0
        if spec.get("edible"):
            edible_basket_count += basket
        almanac.append(
            {
                **spec,
                "in_season": in_season,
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
        "season": active_season,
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
            "winter_harvests": winter_harvests,
            "winter_co_nurtured": winter_co,
            "edible_basket_count": edible_basket_count,
            "discovered_count": discovered_count,
            "starlight_count": starlight_count,
            "catalog_total": len(almanac),
            "in_season_discovered_count": in_season_discovered_count,
            "in_season_catalog_total": in_season_catalog_total,
        },
    }


def build_garden_digest(db: Session, viewer: str, now_ms: Optional[int] = None) -> dict[str, Any]:
    """供 /api/agent/digest 使用的轻量摘要（不泄露未拆花束寄语正文，保护惊喜感）。"""
    state = build_garden_state(db, viewer, now_ms)
    unread_top = next((b for b in state["bouquets"] if b["unread"]), None)
    return {
        "season": state["season"],
        "stats": state["stats"],
        "vase": state["vase"],
        "plantable_flowers": [
            {
                "id": item["id"],
                "name": item["name"],
                "category": item["category"],
                "edible": item["edible"],
            }
            for item in state["almanac"]
            if item["in_season"] and item["unlocked"]
        ],
        "plots": [
            {
                "slot": p["slot"],
                "flower_id": p["flower_id"],
                "stage": p["stage"],
                "progress": p["progress"],
                "co_nurtured": p["co_nurtured"],
                "off_season": p["off_season"],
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
