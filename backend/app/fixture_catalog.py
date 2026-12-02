"""双人小屋（1F 客厅 + 2F 阁楼）可更换大件家具与桌面装备目录。"""
from __future__ import annotations

from typing import Any

# 全部可更换槽位定义（固定锚点、沿用原碰撞与交互，支持一键换款）
FIXTURE_SLOTS: tuple[dict[str, Any], ...] = (
    {"scene": "home", "slot": "sofa", "name": "客厅沙发", "default_style": "classic"},
    {"scene": "home", "slot": "fireplace", "name": "客厅壁炉", "default_style": "classic"},
    {"scene": "home", "slot": "tv", "name": "电视机柜", "default_style": "classic"},
    {"scene": "home", "slot": "rug", "name": "客厅地毯", "default_style": "classic"},
    {"scene": "study", "slot": "desk", "name": "双人书桌", "default_style": "classic"},
    {"scene": "study", "slot": "chair", "name": "双人椅子", "default_style": "classic"},
    {"scene": "study", "slot": "rug", "name": "阁楼地毯", "default_style": "classic"},
    {"scene": "study", "slot": "desk_gear_bear", "name": "小熊桌面", "default_style": "classic"},
    {"scene": "study", "slot": "desk_gear_her", "name": "她的桌面", "default_style": "classic"},
)

FIXTURE_SLOT_MAP: dict[tuple[str, str], dict[str, Any]] = {
    (s["scene"], s["slot"]): s for s in FIXTURE_SLOTS
}

# 可快递发放的家具/装备解锁款式（item_id 复用 WarehouseItem 仓库与快递体系）
FIXTURE_STYLES: tuple[dict[str, Any], ...] = (
    {
        "item_id": "fixture_home_sofa_winter",
        "style_id": "winter_hearth",
        "scene": "home",
        "slots": ("sofa",),
        "name": "暖冬绒红沙发",
        "theme": "暖冬壁炉",
        "desc": "绯红拉扣天鹅绒靠背配羊羔绒软垫，扶手搭着苏格兰格纹毛毯。",
    },
    {
        "item_id": "fixture_home_fireplace_winter",
        "style_id": "winter_hearth",
        "scene": "home",
        "slots": ("fireplace",),
        "name": "暖冬红砖壁炉",
        "theme": "暖冬壁炉",
        "desc": "暖红陶砖配奶油拱石，炉架挂着松枝花环、三支红白蜡烛与雪山小画。",
    },
    {
        "item_id": "fixture_home_tv_winter",
        "style_id": "winter_hearth",
        "scene": "home",
        "slots": ("tv",),
        "name": "奶油松绿电视柜",
        "theme": "暖冬壁炉",
        "desc": "奶油胡桃木复古电视机配松绿双抽屉矮柜，顶角系着一小簇冬青丝带。",
    },
    {
        "item_id": "fixture_home_rug_winter",
        "style_id": "winter_hearth",
        "scene": "home",
        "slots": ("rug",),
        "name": "圣诞格纹羊毛毯",
        "theme": "暖冬壁炉",
        "desc": "松林绿与暖绯红双边镶框，中间织着冬日星芒的厚实羊毛地毯。",
    },
    {
        "item_id": "fixture_study_desk_winter",
        "style_id": "winter_hearth",
        "scene": "study",
        "slots": ("desk",),
        "name": "奶油松木双人书桌",
        "theme": "暖冬壁炉",
        "desc": "蜜色厚实松木台面配奶油白柜体与森林绿抽屉，桌沿点缀精致冬青枝。",
    },
    {
        "item_id": "fixture_study_chair_winter",
        "style_id": "winter_hearth",
        "scene": "study",
        "slots": ("chair",),
        "name": "绯红绒垫书桌椅",
        "theme": "暖冬壁炉",
        "desc": "奶油实木椅架配暖绯红软垫，椅背系着一枚小小松绿蝴蝶结。",
    },
    {
        "item_id": "fixture_study_rug_winter",
        "style_id": "winter_hearth",
        "scene": "study",
        "slots": ("rug",),
        "name": "雪花编织阁楼大毯",
        "theme": "暖冬壁炉",
        "desc": "铺满阁楼地面的奶油羊绒雪花大毯，陪你们暖暖和和并肩自习。",
    },
    {
        "item_id": "fixture_study_laptop",
        "style_id": "laptop",
        "scene": "study",
        "slots": ("desk_gear_bear", "desk_gear_her"),
        "name": "像素笔记本电脑",
        "theme": "书房装备",
        "desc": "解锁阁楼双人书桌「精装书本 ↔ 笔记本电脑」自由切换，专注时亮屏打字。",
    },
)

FIXTURE_ITEM_BY_ID: dict[str, dict[str, Any]] = {f["item_id"]: f for f in FIXTURE_STYLES}


def default_fixtures_by_scene() -> dict[str, dict[str, str]]:
    out: dict[str, dict[str, str]] = {"home": {}, "study": {}}
    for slot in FIXTURE_SLOTS:
        out[slot["scene"]][slot["slot"]] = slot["default_style"]
    return out


def find_fixture_style(scene: str, slot: str, style_id: str) -> dict[str, Any] | None:
    for item in FIXTURE_STYLES:
        if item["scene"] == scene and slot in item["slots"] and item["style_id"] == style_id:
            return item
    return None
