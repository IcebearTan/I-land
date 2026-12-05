"""双人共享仓库、手工圣诞快递与客厅 8px 自由摆放校验服务。"""
from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlmodel import Session, select

from .config import is_decor_enabled
from .fixture_catalog import (
    FIXTURE_ITEM_BY_ID,
    FIXTURE_SLOT_MAP,
    FIXTURE_SLOTS,
    FIXTURE_STYLES,
    default_fixtures_by_scene,
    find_fixture_style,
)
from .models import (
    GardenBouquet,
    HomeFixture,
    HomeParcel,
    HomePlacement,
    Note,
    TreeCapsule,
    WarehouseItem,
    jload,
)

BOX_STYLES = ("kraft_red", "pine_gold")
GRID_STEP = 8

# 客厅/阁楼自由摆放装饰目录（与前端 decorCatalog.ts 严格对齐）
DECOR_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "id": "xmas_tree",
        "name": "星光圣诞松树",
        "surface": "floor",
        "scenes": ("home",),
        "category": "christmas",
        "w": 36,
        "h": 52,
        "foot": {"ox": 6, "oy": 40, "w": 24, "h": 11},
        "glow": True,
        "desc": "挂满红蓝彩球与暖光串灯的松树，夜晚亮起顶星暖芒。",
    },
    {
        "id": "gift_pile",
        "name": "缎带礼盒堆",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 28,
        "h": 22,
        "foot": {"ox": 3, "oy": 12, "w": 22, "h": 9},
        "glow": False,
        "desc": "三只扎着蝴蝶结的节日礼盒，客厅与阁楼两侧都能摆。",
    },
    {
        "id": "reindeer_lamp",
        "name": "暖光木雕驯鹿",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 24,
        "h": 28,
        "foot": {"ox": 5, "oy": 18, "w": 16, "h": 9},
        "glow": True,
        "desc": "系着小红围巾的木雕驯鹿，胸前挂着一盏暖光小提灯。",
    },
    {
        "id": "nutcracker",
        "name": "胡桃夹子卫兵",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 16,
        "h": 30,
        "foot": {"ox": 2, "oy": 20, "w": 12, "h": 9},
        "glow": False,
        "desc": "红军服高礼帽的木偶卫兵，守着暖炉或书柜都合适。",
    },
    {
        "id": "gingerbread_stand",
        "name": "姜饼小屋茶几",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 24,
        "h": 28,
        "foot": {"ox": 3, "oy": 19, "w": 18, "h": 8},
        "glow": True,
        "desc": "橡木小凳上的糖霜姜饼屋，窗里透出烘焙般的暖光。",
    },
    {
        "id": "snowglobe_stand",
        "name": "雪花水晶球座",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 18,
        "h": 24,
        "foot": {"ox": 3, "oy": 16, "w": 12, "h": 7},
        "glow": False,
        "desc": "封存着迷你松树与小屋的水晶球，像把冬天藏进房间。",
    },
    {
        "id": "candy_cane_basket",
        "name": "拐杖糖松枝篮",
        "surface": "floor",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 20,
        "h": 22,
        "foot": {"ox": 3, "oy": 13, "w": 14, "h": 8},
        "glow": False,
        "desc": "装满薄荷拐杖糖和冬青松枝的编织藤篮。",
    },
    {
        "id": "tartan_mat",
        "name": "冬日格子门垫",
        "surface": "rug",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 36,
        "h": 20,
        "foot": {"ox": 2, "oy": 2, "w": 32, "h": 16},
        "glow": False,
        "desc": "红绿苏格兰格纹流苏织垫，平铺在地面不挡脚。",
    },
    {
        "id": "holly_wreath",
        "name": "冬青铃铛花环",
        "surface": "wall",
        "scenes": ("home", "study"),
        "category": "christmas",
        "w": 22,
        "h": 22,
        "foot": {"ox": 2, "oy": 2, "w": 18, "h": 18},
        "glow": False,
        "desc": "松枝红果与双铜铃编成的挂饰花环，客厅与阁楼侧墙都能挂。",
    },
    {
        "id": "stockings_garland",
        "name": "壁炉圣诞袜挂饰",
        "surface": "wall",
        "scenes": ("home",),
        "category": "christmas",
        "w": 46,
        "h": 18,
        "foot": {"ox": 2, "oy": 2, "w": 42, "h": 14},
        "glow": False,
        "desc": "挂着三只针织圣诞袜的松枝花环，搭在壁炉台正合适。",
    },
    {
        "id": "desk_mini_tree",
        "name": "迷你桌上松树",
        "surface": "desk",
        "scenes": ("study",),
        "category": "study_desk",
        "w": 14,
        "h": 22,
        "foot": {"ox": 2, "oy": 15, "w": 10, "h": 7},
        "glow": True,
        "desc": "陶土小盆里的迷你圣诞松树，摆在阁楼书桌角陪你们自习。",
    },
    {
        "id": "desk_candle",
        "name": "肉桂双支烛台",
        "surface": "desk",
        "scenes": ("study",),
        "category": "study_desk",
        "w": 14,
        "h": 16,
        "foot": {"ox": 1, "oy": 10, "w": 12, "h": 6},
        "glow": True,
        "desc": "黄铜小碟上的红白香氛蜡烛与冬青叶，夜读时发着微暖烛光。",
    },
    {
        "id": "desk_musicbox",
        "name": "雪屋八音盒",
        "surface": "desk",
        "scenes": ("study",),
        "category": "study_desk",
        "w": 16,
        "h": 16,
        "foot": {"ox": 1, "oy": 10, "w": 14, "h": 6},
        "glow": True,
        "desc": "核桃木底座上的雪顶小红屋八音盒，窗格透出柔和暖意。",
    },
    {
        "id": "desk_cocoa",
        "name": "热可可棉花糖盘",
        "surface": "desk",
        "scenes": ("study",),
        "category": "study_desk",
        "w": 16,
        "h": 14,
        "foot": {"ox": 1, "oy": 8, "w": 14, "h": 6},
        "glow": False,
        "desc": "两杯浮着白棉花糖的热可可，并肩学习歇息时一人一杯。",
    },
    {
        "id": "desk_anniv180_plush",
        "name": "小熊与黑猫玩偶",
        "surface": "desk",
        "scenes": ("study",),
        "category": "study_desk",
        "w": 20,
        "h": 18,
        "foot": {"ox": 2, "oy": 11, "w": 16, "h": 7},
        "glow": False,
        "desc": "180 天纪念限定：围巾小白熊与铃铛小黑猫依偎捧着红心，摆在阁楼书桌角陪你们并肩自习。",
    },
)
DECOR_BY_ID: dict[str, dict[str, Any]] = {item["id"]: item for item in DECOR_CATALOG}
PARCEL_ITEM_IDS: set[str] = set(DECOR_BY_ID) | set(FIXTURE_ITEM_BY_ID)

# 客厅禁堵关键通行区（仅限制 floor 地面立件，不限制 rug 门垫与 wall 挂饰）
PROTECTED_ZONES: tuple[tuple[str, dict[str, int]], ...] = (
    ("小屋大门通道", {"x": 246, "y": 192, "w": 52, "h": 36}),
    ("阁楼木梯口", {"x": 110, "y": 104, "w": 26, "h": 28}),
    ("沙发入座区", {"x": 128, "y": 164, "w": 76, "h": 54}),
    ("衣帽架前", {"x": 258, "y": 168, "w": 42, "h": 26}),
    ("共享储物箱", {"x": 22, "y": 182, "w": 38, "h": 34}),
)

# 阁楼禁堵通行与固定书桌区（左右两翼与地毯南沿可自由摆放小型摆件）
STUDY_PROTECTED_FLOOR_ZONES: tuple[tuple[str, dict[str, int]], ...] = (
    ("橡木书柜底座", {"x": 14, "y": 178, "w": 62, "h": 12}),
    ("双人书桌与座椅区", {"x": 72, "y": 160, "w": 176, "h": 58}),
    ("下楼木梯口", {"x": 260, "y": 222, "w": 48, "h": 32}),
)

# 阁楼书桌桌面保留区（避开两盏台灯、中央花瓶与两套书本/电脑核心区）
STUDY_DESK_RESERVED_X: tuple[tuple[str, int, int], ...] = (
    ("左侧台灯", 85, 99),
    ("中央花瓶", 155, 165),
    ("右侧台灯", 221, 235),
)


def _overlap(a: dict[str, int], b: dict[str, int]) -> bool:
    return (
        a["x"] < b["x"] + b["w"]
        and a["x"] + a["w"] > b["x"]
        and a["y"] < b["y"] + b["h"]
        and a["y"] + a["h"] > b["y"]
    )


def snap_coord(val: int) -> int:
    return int(round(val / GRID_STEP) * GRID_STEP)


def get_fixtures_by_scene(db: Session) -> dict[str, dict[str, str]]:
    """返回一楼客厅与二楼阁楼各家具位的当前款式映射。"""
    result = default_fixtures_by_scene()
    for row in db.exec(select(HomeFixture)).all():
        if row.scene in result and row.slot in result[row.scene]:
            result[row.scene][row.slot] = row.style_id or "classic"
    return result


def validate_fixture_change(
    db: Session,
    *,
    scene: str,
    slot: str,
    style_id: str,
) -> None:
    """校验大件家具/桌面装备换款请求（classic 永久可用，其余需共享仓库已解锁）。"""
    if (scene, slot) not in FIXTURE_SLOT_MAP:
        raise HTTPException(422, f"未知家具位：{scene}:{slot}")
    if style_id == "classic":
        return
    spec = find_fixture_style(scene, slot, style_id)
    if not spec:
        raise HTTPException(422, f"该家具位不支持款式：{style_id}")
    owned = db.get(WarehouseItem, spec["item_id"])
    if not owned or owned.quantity <= 0:
        raise HTTPException(403, f"「{spec['name']}」尚未拆箱入库，等小熊寄来快递就能换上啦")


def validate_placements(
    db: Session,
    entries: list[dict[str, Any]],
    *,
    scene: str = "home",
) -> list[dict[str, Any]]:
    """校验客厅或阁楼摆放列表：跨场景共享库存上限、网格范围与核心通道防遮挡。"""
    if scene not in ("home", "study"):
        raise HTTPException(422, f"不支持的场景：{scene}")
    max_items = 40 if scene == "home" else 24
    if len(entries) > max_items:
        raise HTTPException(422, f"当前房间最多同时摆放 {max_items} 件装饰")

    owned = {row.item_id: row.quantity for row in db.exec(select(WarehouseItem)).all()}
    other_scene = "study" if scene == "home" else "home"
    other_used: dict[str, int] = {}
    for row in db.exec(select(HomePlacement).where(HomePlacement.scene == other_scene)).all():
        other_used[row.item_id] = other_used.get(row.item_id, 0) + 1

    used_counts: dict[str, int] = {}
    cleaned: list[dict[str, Any]] = []

    for entry in entries:
        item_id = str(entry.get("item_id", "")).strip()
        spec = DECOR_BY_ID.get(item_id)
        if not spec:
            raise HTTPException(422, f"未知装饰：{item_id}")
        if scene not in spec.get("scenes", ("home",)):
            raise HTTPException(422, f"「{spec['name']}」不适合摆放在当前区域")
        used_counts[item_id] = used_counts.get(item_id, 0) + 1
        if used_counts[item_id] + other_used.get(item_id, 0) > owned.get(item_id, 0):
            raise HTTPException(422, f"「{spec['name']}」超出共享仓库剩余持有数量")

        x = int(entry.get("x", 0))
        y = int(entry.get("y", 0))
        flipped = bool(entry.get("flipped", False))
        w, h = int(spec["w"]), int(spec["h"])
        surface = spec["surface"]

        if scene == "home":
            if surface == "wall":
                if not (20 <= x <= 300 - w and 18 <= y <= 100 - h):
                    raise HTTPException(422, f"「{spec['name']}」需挂在客厅后墙区域内")
            elif surface == "rug":
                if not (20 <= x <= 300 - w and 104 <= y <= 226 - h):
                    raise HTTPException(422, f"「{spec['name']}」需平铺在客厅木地板内")
            else:
                foot = spec["foot"]
                fx = x + int(foot["ox"])
                fy = y + int(foot["oy"])
                fw, fh = int(foot["w"]), int(foot["h"])
                if not (20 <= x <= 300 - w and 104 <= fy and fy + fh <= 226):
                    raise HTTPException(422, f"「{spec['name']}」超出客厅地板可摆放范围")
                foot_rect = {"x": fx, "y": fy, "w": fw, "h": fh}
                for zone_name, zone_rect in PROTECTED_ZONES:
                    if _overlap(foot_rect, zone_rect):
                        raise HTTPException(422, f"「{spec['name']}」挡住了{zone_name}，换个位置吧")
        else:
            if surface == "desk":
                bottom = y + h
                if not (76 <= x <= 244 - w and 156 <= bottom <= 174):
                    raise HTTPException(422, f"「{spec['name']}」需摆放在双人书桌台面内")
                for zone_name, rx0, rx1 in STUDY_DESK_RESERVED_X:
                    if x < rx1 and x + w > rx0:
                        raise HTTPException(422, f"「{spec['name']}」挡住了{zone_name}，往旁边挪一点吧")
            elif surface == "wall":
                if not (240 <= x <= 308 - w and 112 <= y <= 176 - h):
                    raise HTTPException(422, f"「{spec['name']}」需挂在阁楼右侧暖木墙面内")
            elif surface == "rug":
                if not (16 <= x <= 304 - w and 184 <= y <= 250 - h):
                    raise HTTPException(422, f"「{spec['name']}」需平铺在阁楼地板内")
            else:
                foot = spec["foot"]
                fx = x + int(foot["ox"])
                fy = y + int(foot["oy"])
                fw, fh = int(foot["w"]), int(foot["h"])
                if not (16 <= x <= 304 - w and 184 <= fy and fy + fh <= 252):
                    raise HTTPException(422, f"「{spec['name']}」超出阁楼左右两侧地板范围")
                foot_rect = {"x": fx, "y": fy, "w": fw, "h": fh}
                for zone_name, zone_rect in STUDY_PROTECTED_FLOOR_ZONES:
                    if _overlap(foot_rect, zone_rect):
                        raise HTTPException(422, f"「{spec['name']}」挡住了{zone_name}，换个角落摆吧")

        cleaned.append({"scene": scene, "item_id": item_id, "x": x, "y": y, "flipped": flipped})
    return cleaned


def serialize_parcel(parcel: HomeParcel, *, viewer: str) -> dict[str, Any]:
    items = jload(parcel.items_json, []) or []
    total_qty = sum(int(it.get("qty", 1)) for it in items)
    # 惊喜防剧透：未拆封前收件人仅见外观与件数，发件人小熊与签收后可见完整卡片和清单
    reveal = parcel.signed_at is not None or viewer == parcel.from_user
    return {
        "id": parcel.id,
        "from_user": parcel.from_user,
        "to_user": parcel.to_user,
        "box_style": parcel.box_style,
        "item_count": total_qty,
        "card_title": parcel.card_title if reveal else "",
        "card_body": parcel.card_body if reveal else "",
        "items": items if reveal else [],
        "created_at": parcel.created_at.isoformat(),
        "signed_at": parcel.signed_at.isoformat() if parcel.signed_at else None,
        "signed_by": parcel.signed_by,
    }


def serialize_placement(row: HomePlacement) -> dict[str, Any]:
    return {
        "id": row.id,
        "scene": row.scene or "home",
        "item_id": row.item_id,
        "x": row.x,
        "y": row.y,
        "flipped": row.flipped,
        "placed_by": row.placed_by,
    }


def build_interior_decor_snapshot(db: Session) -> dict[str, Any]:
    """供客厅 RoomRuntime 广播的实时装饰、大件家具款式与门口待签快递快照（零剧透）。"""
    if not is_decor_enabled():
        return {
            "placements": [],
            "fixtures": default_fixtures_by_scene()["home"],
            "pending_parcels": [],
        }
    placements = [
        serialize_placement(row)
        for row in db.exec(
            select(HomePlacement)
            .where(HomePlacement.scene == "home")
            .order_by(HomePlacement.y, HomePlacement.id)
        ).all()
    ]
    pending_rows = db.exec(
        select(HomeParcel)
        .where(HomeParcel.signed_at.is_(None))
        .order_by(HomeParcel.created_at, HomeParcel.id)
    ).all()
    pending_parcels = [
        {
            "id": p.id,
            "from_user": p.from_user,
            "to_user": p.to_user,
            "box_style": p.box_style,
            "item_count": sum(int(it.get("qty", 1)) for it in (jload(p.items_json, []) or [])),
            "created_at": p.created_at.isoformat(),
        }
        for p in pending_rows
    ]
    return {
        "placements": placements,
        "fixtures": get_fixtures_by_scene(db)["home"],
        "pending_parcels": pending_parcels,
    }


def build_study_decor_snapshot(db: Session) -> dict[str, Any]:
    """供阁楼 Study RoomRuntime 广播的实时装饰与大件/桌面装备款式快照。"""
    if not is_decor_enabled():
        return {
            "placements": [],
            "fixtures": default_fixtures_by_scene()["study"],
        }
    placements = [
        serialize_placement(row)
        for row in db.exec(
            select(HomePlacement)
            .where(HomePlacement.scene == "study")
            .order_by(HomePlacement.y, HomePlacement.id)
        ).all()
    ]
    return {
        "placements": placements,
        "fixtures": get_fixtures_by_scene(db)["study"],
    }


def build_keepsakes(db: Session) -> dict[str, list[dict[str, Any]]]:
    """只读聚合岛屿纪念馆：已读漂流瓶、已拆花圃花束、已启封时间胶囊。"""
    bottles = [
        {
            "id": n.id,
            "from_user": n.from_user,
            "to_user": n.to_user,
            "text": n.text,
            "mood": n.mood,
            "created_at": n.created_at.isoformat(),
            "read_at": n.read_at.isoformat() if n.read_at else None,
        }
        for n in db.exec(
            select(Note).where(Note.read_at.is_not(None)).order_by(Note.read_at.desc(), Note.id.desc())
        ).all()
    ]
    bouquets = [
        {
            "id": b.id,
            "from_user": b.from_user,
            "to_user": b.to_user,
            "flower_id": b.flower_id,
            "co_nurtured": b.co_nurtured,
            "message": b.message,
            "created_at": b.created_at.isoformat(),
            "opened_at": b.opened_at.isoformat() if b.opened_at else None,
        }
        for b in db.exec(
            select(GardenBouquet)
            .where(GardenBouquet.opened_at.is_not(None))
            .order_by(GardenBouquet.opened_at.desc(), GardenBouquet.id.desc())
        ).all()
    ]
    capsules = [
        {
            "id": c.id,
            "tree_id": c.tree_id,
            "author": c.author,
            "opened_by": c.opened_by,
            "note": c.note,
            "attachment_id": c.attachment_id,
            "created_at": c.created_at.isoformat(),
            "opened_at": c.opened_at.isoformat() if c.opened_at else None,
        }
        for c in db.exec(
            select(TreeCapsule)
            .where(TreeCapsule.opened_at.is_not(None))
            .order_by(TreeCapsule.opened_at.desc(), TreeCapsule.id.desc())
        ).all()
    ]
    return {"bottles": bottles, "bouquets": bouquets, "capsules": capsules}


def build_warehouse_digest(db: Session, viewer: str) -> dict[str, Any]:
    """供 /api/agent/digest 使用的零剧透仓库与快递摘要。"""
    if not is_decor_enabled():
        return {
            "enabled": False,
            "notice": "共享仓库、圣诞快递与全屋装修系统将在第二波（圣诞筹备季）开放",
        }
    inv = db.exec(select(WarehouseItem)).all()
    placements = db.exec(select(HomePlacement)).all()
    pending = db.exec(select(HomeParcel).where(HomeParcel.signed_at.is_(None))).all()
    keepsakes = build_keepsakes(db)
    fixtures = get_fixtures_by_scene(db)
    return {
        "enabled": True,
        "decor_types_owned": sum(1 for row in inv if row.quantity > 0),
        "decor_total_qty": sum(row.quantity for row in inv),
        "placed_count": sum(1 for p in placements if (p.scene or "home") == "home"),
        "study_placed_count": sum(1 for p in placements if p.scene == "study"),
        "fixtures": fixtures,
        "pending_parcels_count": len(pending),
        "pending_for_viewer": sum(1 for p in pending if p.to_user == viewer),
        "keepsakes": {
            "bottles": len(keepsakes["bottles"]),
            "bouquets": len(keepsakes["bouquets"]),
            "capsules": len(keepsakes["capsules"]),
        },
    }
