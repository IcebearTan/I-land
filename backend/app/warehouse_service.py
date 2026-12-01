"""双人共享仓库、手工圣诞快递与客厅 8px 自由摆放校验服务。"""
from __future__ import annotations

from datetime import datetime
from typing import Any

from fastapi import HTTPException
from sqlmodel import Session, select

from .models import (
    GardenBouquet,
    HomeParcel,
    HomePlacement,
    Note,
    TreeCapsule,
    WarehouseItem,
    jload,
)

BOX_STYLES = ("kraft_red", "pine_gold")
GRID_STEP = 8

# 首批 10 款客厅圣诞自由摆放装饰目录（与前端 decorCatalog.ts 严格对齐）
DECOR_CATALOG: tuple[dict[str, Any], ...] = (
    {
        "id": "xmas_tree",
        "name": "星光圣诞松树",
        "surface": "floor",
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
        "category": "christmas",
        "w": 28,
        "h": 22,
        "foot": {"ox": 3, "oy": 12, "w": 22, "h": 9},
        "glow": False,
        "desc": "三只扎着蝴蝶结的节日礼盒，摆在圣诞树旁正好。",
    },
    {
        "id": "reindeer_lamp",
        "name": "暖光木雕驯鹿",
        "surface": "floor",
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
        "category": "christmas",
        "w": 16,
        "h": 30,
        "foot": {"ox": 2, "oy": 20, "w": 12, "h": 9},
        "glow": False,
        "desc": "红军服高礼帽的木偶卫兵，帮你们守着客厅的暖炉。",
    },
    {
        "id": "gingerbread_stand",
        "name": "姜饼小屋茶几",
        "surface": "floor",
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
        "category": "christmas",
        "w": 18,
        "h": 24,
        "foot": {"ox": 3, "oy": 16, "w": 12, "h": 7},
        "glow": False,
        "desc": "封存着迷你松树与小屋的水晶球，像把冬天藏进客厅。",
    },
    {
        "id": "candy_cane_basket",
        "name": "拐杖糖松枝篮",
        "surface": "floor",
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
        "category": "christmas",
        "w": 22,
        "h": 22,
        "foot": {"ox": 2, "oy": 2, "w": 18, "h": 18},
        "glow": False,
        "desc": "松枝红果与双铜铃编成的挂饰花环，可挂后墙任意处。",
    },
    {
        "id": "stockings_garland",
        "name": "壁炉圣诞袜挂饰",
        "surface": "wall",
        "category": "christmas",
        "w": 46,
        "h": 18,
        "foot": {"ox": 2, "oy": 2, "w": 42, "h": 14},
        "glow": False,
        "desc": "挂着三只针织圣诞袜的松枝花环，搭在壁炉台正合适。",
    },
)
DECOR_BY_ID: dict[str, dict[str, Any]] = {item["id"]: item for item in DECOR_CATALOG}

# 客厅禁堵关键通行区（仅限制 floor 地面立件，不限制 rug 门垫与 wall 挂饰）
PROTECTED_ZONES: tuple[tuple[str, dict[str, int]], ...] = (
    ("小屋大门通道", {"x": 246, "y": 192, "w": 52, "h": 36}),
    ("阁楼木梯口", {"x": 110, "y": 104, "w": 26, "h": 28}),
    ("沙发入座区", {"x": 128, "y": 164, "w": 76, "h": 54}),
    ("衣帽架前", {"x": 258, "y": 168, "w": 42, "h": 26}),
    ("共享储物箱", {"x": 22, "y": 182, "w": 38, "h": 34}),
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


def validate_placements(db: Session, entries: list[dict[str, Any]]) -> list[dict[str, Any]]:
    """校验客厅摆放列表：库存上限、网格范围与核心通道防遮挡。"""
    if len(entries) > 40:
        raise HTTPException(422, "客厅最多同时摆放 40 件装饰")
    owned = {row.item_id: row.quantity for row in db.exec(select(WarehouseItem)).all()}
    used_counts: dict[str, int] = {}
    cleaned: list[dict[str, Any]] = []

    for entry in entries:
        item_id = str(entry.get("item_id", "")).strip()
        spec = DECOR_BY_ID.get(item_id)
        if not spec:
            raise HTTPException(422, f"未知装饰：{item_id}")
        used_counts[item_id] = used_counts.get(item_id, 0) + 1
        if used_counts[item_id] > owned.get(item_id, 0):
            raise HTTPException(422, f"「{spec['name']}」超出共享仓库持有数量")

        x = int(entry.get("x", 0))
        y = int(entry.get("y", 0))
        flipped = bool(entry.get("flipped", False))
        w, h = int(spec["w"]), int(spec["h"])
        surface = spec["surface"]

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

        cleaned.append({"item_id": item_id, "x": x, "y": y, "flipped": flipped})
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
        "item_id": row.item_id,
        "x": row.x,
        "y": row.y,
        "flipped": row.flipped,
        "placed_by": row.placed_by,
    }


def build_interior_decor_snapshot(db: Session) -> dict[str, Any]:
    """供客厅 RoomRuntime 广播的实时装饰与门口待签快递快照（零剧透）。"""
    placements = [
        serialize_placement(row)
        for row in db.exec(select(HomePlacement).order_by(HomePlacement.y, HomePlacement.id)).all()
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
    return {"placements": placements, "pending_parcels": pending_parcels}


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
    inv = db.exec(select(WarehouseItem)).all()
    placements = db.exec(select(HomePlacement)).all()
    pending = db.exec(select(HomeParcel).where(HomeParcel.signed_at.is_(None))).all()
    keepsakes = build_keepsakes(db)
    return {
        "decor_types_owned": sum(1 for row in inv if row.quantity > 0),
        "decor_total_qty": sum(row.quantity for row in inv),
        "placed_count": len(placements),
        "pending_parcels_count": len(pending),
        "pending_for_viewer": sum(1 for p in pending if p.to_user == viewer),
        "keepsakes": {
            "bottles": len(keepsakes["bottles"]),
            "bouquets": len(keepsakes["bouquets"]),
            "capsules": len(keepsakes["capsules"]),
        },
    }
