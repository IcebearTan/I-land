import json
from datetime import datetime
from typing import Optional

from sqlmodel import Field, SQLModel


def jdump(x) -> str:
    return json.dumps(x, ensure_ascii=False)


def jload(s: Optional[str], default=None):
    if not s:
        return default
    try:
        return json.loads(s)
    except (TypeError, ValueError):
        return default


class User(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str = Field(unique=True, index=True)  # 不变的身份键，信件/附件仍关联 bear/her
    login_name: Optional[str] = Field(default=None, unique=True, index=True)
    display: str = ""
    pass_hash: str
    sprite: str = "bear"  # bear | her
    outfit: str = "default"  # default | summer_cat | winter | christmas
    created_at: datetime = Field(default_factory=datetime.utcnow)


class AuthSession(SQLModel, table=True):
    token: Optional[str] = Field(default=None, primary_key=True)
    user_id: int = Field(foreign_key="user.id", index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)
    expires_at: datetime


class UserPreference(SQLModel, table=True):
    """个人偏好按不变 user_id 保存；新增表不会改写旧信、记忆或账号。"""

    user_id: int = Field(primary_key=True, foreign_key="user.id")
    music_enabled: bool = True
    ambience_enabled: bool = True
    muted: bool = False  # 默认开启；浏览器仍遵守首次交互解锁
    music_volume: float = 0.35
    ambience_volume: float = 0.55


class RoomClock(SQLModel, table=True):
    """共享景色锚点持久化；座位、连接与姿势只在单进程内存中保存。"""

    room: str = Field(primary_key=True)
    virtual_base_ms: int
    real_anchor_utc_ms: int
    rate: int = 1
    version: int = 1
    following_real: bool = True
    time_zone: str = "Asia/Shanghai"
    changed_by: Optional[str] = None


class Letter(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    date: str  # YYYY-MM-DD 写信日期
    title: str
    excerpt: str = ""  # 信封寄语（拆封前可见）
    body: str = ""  # 信件正文（拆开火漆后可见）
    author: str  # bear | her
    theme: str = ""  # "" | "classic" | "seaside" | "blossom" | "qixi"
    pages_json: str = "[]"  # 图片路径列表
    read_at: Optional[datetime] = None  # 收件人首次拆信时间
    created_at: datetime = Field(default_factory=datetime.utcnow)


class Anniversary(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    name: str
    date: str  # YYYY-MM-DD（农历节日记公历，逐年手动登记）
    repeat: str = "yearly"  # yearly | monthly | once
    icon: str = "heart"
    note: str = ""
    color: str = "rose"
    style: str = "letter"
    pinned: bool = False


class Memory(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    date: str  # YYYY-MM-DD（用户选择的日历日，不做时区偏移）
    title: str
    description: str = ""
    mood: str = ""
    weather_json: str = "{}"  # {type, note}
    location: str = ""
    photos_json: str = "[]"  # 旧数据：uploads 路径列表（只读兼容）
    attachments_json: str = "[]"  # 有序 Attachment id 列表（新体系）
    created_by: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    version: int = 1  # 乐观锁：每次修改 +1
    updated_by: str = ""
    updated_at: Optional[datetime] = None
    deleted_at: Optional[datetime] = None  # 软删除时间；空 = 正常
    deleted_by: str = ""
    client_id: str = Field(default="", index=True)  # 创建幂等标识，防超时重试重复建卡


class Attachment(SQLModel, table=True):
    """上传文件元数据；实际字节存 UPLOADS_DIR，通过 /api/files/{id}/{variant} 访问"""

    id: str = Field(primary_key=True)  # 服务端生成的随机标识（token_urlsafe）
    owner: str = ""  # 上传者账号名
    original_name: str = ""  # 用户原始文件名（仅记录）
    content_type: str = "image/webp"  # 统一转 webp 后的类型
    size: int = 0  # 原件字节大小
    width: int = 0
    height: int = 0
    file_stem: str = ""  # UPLOADS_DIR 内的相对路径主干，三档图按后缀推导
    linked: bool = False  # 是否已被记忆等正式记录引用（未引用 = 待清理候选）
    created_at: datetime = Field(default_factory=datetime.utcnow)


class RoomTelevision(SQLModel, table=True):
    """客厅共享节目；成员/座位仍是内存租约，不能从此表恢复在线。"""

    room: str = Field(default="interior", primary_key=True)
    powered: bool = False
    channel: int = 0
    position_ms: int = 0
    anchor_utc_ms: int
    version: int = 1
    changed_by: Optional[str] = None


class Note(SQLModel, table=True):
    id: Optional[int] = Field(default=None, primary_key=True)
    from_user: str
    to_user: str
    text: str
    mood: str = ""
    read_at: Optional[datetime] = None
    favorite: bool = False
    created_at: datetime = Field(default_factory=datetime.utcnow)


class WorldState(SQLModel, table=True):
    """整岛游戏世界状态（作物/花瓶/装饰/彩旗…），单文档 + 乐观锁"""

    id: int = Field(default=1, primary_key=True)
    version: int = 1
    data_json: str = "{}"


class Visit(SQLModel, table=True):
    user_id: int = Field(primary_key=True, foreign_key="user.id")
    last_seen: datetime = Field(default_factory=datetime.utcnow)
    last_pos_json: str = "{}"  # {x, y}
    action_note: str = ""


class LighthouseSignal(SQLModel, table=True):
    """小岛灯语信号塔：双人共享的当前灯光色与一句话灯语。"""

    id: int = Field(default=1, primary_key=True)
    preset: str = "amber"  # amber | coral | lavender | sea | ivory
    message: str = ""
    updated_by: str = ""
    updated_by_display: str = ""
    updated_at: Optional[datetime] = None


class StudyTimerState(SQLModel, table=True):
    """双人自习室各自番茄钟锚点（按 bear/her 主键持久化，刷新与锁屏零漂移）。"""

    account: str = Field(primary_key=True)  # bear | her
    phase: str = "idle"  # idle | focusing | resting | stopwatch
    focus_minutes: int = 25
    break_minutes: int = 5
    started_at_ms: int = 0
    ends_at_ms: int = 0
    goal_text: str = ""
    synced_with: str = ""
    version: int = 1
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class StudySession(SQLModel, table=True):
    """自习室专注完成足迹（满 5 分钟温柔计入，中途停止零惩罚）。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    account: str = Field(index=True)  # bear | her
    goal_text: str = ""
    duration_minutes: int = 25
    together: bool = False
    date: str = Field(index=True)  # YYYY-MM-DD（Asia/Shanghai）
    started_at: datetime = Field(default_factory=datetime.utcnow)
    completed_at: datetime = Field(default_factory=datetime.utcnow)


class StudyMessage(SQLModel, table=True):
    """阁楼书房专属轻聊消息（支持文本与题目截图附件）。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    sender: str = Field(index=True)  # bear | her
    body: str = ""
    attachment_id: str = ""
    client_id: str = Field(default="", index=True)
    created_at: datetime = Field(default_factory=datetime.utcnow)


class GardenPlot(SQLModel, table=True):
    """海风花圃土格（首期 2x3 共 6 格，按 slot 0..N-1 持久化）。"""

    slot: int = Field(primary_key=True)
    flower_id: str = ""
    planted_by: str = ""  # bear | her
    planted_at_ms: int = 0
    bonus_seconds: int = 0
    water_log_json: str = "{}"  # {"bear": utc_ms, "her": utc_ms}
    co_nurtured: bool = False
    note: str = ""
    note_by: str = ""
    version: int = 1


class GardenDiscovery(SQLModel, table=True):
    """海风花圃图鉴解锁、收获累计与各自花篮库存。"""

    flower_id: str = Field(primary_key=True)
    first_harvested_at: Optional[datetime] = None
    first_harvested_by: str = ""
    harvest_count: int = 0
    co_nurtured_count: int = 0
    bear_basket: int = 0
    her_basket: int = 0


class GardenBouquet(SQLModel, table=True):
    """海风花圃互送花束与卡片寄语记录。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    from_user: str = Field(index=True)
    to_user: str = Field(index=True)
    flower_id: str
    co_nurtured: bool = False
    message: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    opened_at: Optional[datetime] = None


class GardenDisplay(SQLModel, table=True):
    """海风花圃园艺台花瓶当前展示的花朵（单行共享）。"""

    id: int = Field(default=1, primary_key=True)
    vase_flower_id: str = ""
    vase_co_nurtured: bool = False
    vase_updated_by: str = ""
    vase_updated_at: Optional[datetime] = None


class TreeCapsule(SQLModel, table=True):
    """树下时间胶囊（不区分给谁、极简字条与图片、零系统提示自然偶遇）。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    tree_id: str = Field(index=True)  # 19 棵海岛命名树之一（含 ancient-oak）
    author: str = Field(index=True)  # bear | her
    marker_style: str = "soil"  # soil | pebble | clover
    unlock_mode: str = "on_find"  # on_find | scheduled
    unlock_date: Optional[str] = None  # YYYY-MM-DD（仅 scheduled 使用，Asia/Shanghai）
    note: str = ""
    attachment_id: str = ""
    created_at: datetime = Field(default_factory=datetime.utcnow)
    opened_at: Optional[datetime] = Field(default=None, index=True)
    opened_by: str = ""


class WarehouseItem(SQLModel, table=True):
    """双人共享仓库中的室内装饰库存（签收快递后自动入库）。"""

    item_id: str = Field(primary_key=True)
    quantity: int = 0
    unlocked_at: datetime = Field(default_factory=datetime.utcnow)
    unlocked_by: str = ""


class HomeParcel(SQLModel, table=True):
    """小熊手工打包寄送至小屋门口的圣诞惊喜快递。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    from_user: str = Field(default="bear", index=True)
    to_user: str = Field(default="her", index=True)
    box_style: str = "kraft_red"  # kraft_red | pine_gold
    card_title: str = ""
    card_body: str = ""
    items_json: str = "[]"  # [{"item_id": "xmas_tree", "qty": 1}, ...]
    created_at: datetime = Field(default_factory=datetime.utcnow)
    signed_at: Optional[datetime] = Field(default=None, index=True)
    signed_by: str = ""


class HomePlacement(SQLModel, table=True):
    """客厅/阁楼 8px 像素格自由摆放记录（实时同步至同屋双方）。"""

    id: Optional[int] = Field(default=None, primary_key=True)
    scene: str = Field(default="home", index=True)  # home | study
    item_id: str = Field(index=True)
    x: int
    y: int
    flipped: bool = False
    placed_by: str = ""
    updated_at: datetime = Field(default_factory=datetime.utcnow)


class HomeFixture(SQLModel, table=True):
    """一楼客厅与二楼阁楼固定大件家具及桌面装备款式（如 classic / winter_hearth / laptop）。"""

    key: str = Field(primary_key=True)  # "{scene}:{slot}", e.g. "home:sofa", "study:desk_gear_bear"
    scene: str = Field(index=True)
    slot: str = Field(index=True)
    style_id: str = Field(default="classic")
    updated_by: str = ""
    updated_at: datetime = Field(default_factory=datetime.utcnow)




