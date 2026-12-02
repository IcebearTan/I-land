import os
from pathlib import Path

BASE_DIR = Path(__file__).resolve().parent.parent  # backend/

DB_PATH = Path(os.getenv("ILAND_DB_PATH", str(BASE_DIR / "iland.db")))
UPLOADS_DIR = Path(os.getenv("ILAND_UPLOADS_DIR", str(BASE_DIR / "uploads")))

# 前端构建产物目录：本地默认 backend/../frontend/dist，容器内用环境变量对齐
FRONTEND_DIST = Path(os.getenv("ILAND_FRONTEND_DIST", str(BASE_DIR.parent / "frontend" / "dist")))

# 种子用户格式: "name:password:display,name:password:display"
SEED_USERS = os.getenv("ILAND_SEED_USERS", "bear:123456:小熊,her:123456:她")

SESSION_COOKIE = "iland_session"
SESSION_DAYS = 30
# 可选：与统一门户共享的短时效 SSO 签名密钥（未设置时 SSO 接口自动关闭）
SSO_SECRET = os.getenv("ILAND_SSO_SECRET", "").strip()
# 本机回环 Donut Agent 令牌，格式："bear:<secret1>,her:<secret2>"（未设置时自动关闭 Agent 认证）
AGENT_TOKENS_RAW = os.getenv("ILAND_AGENT_TOKENS", "").strip()
# HTTPS 反向代理（如 Caddy/Nginx TLS）部署时设 ILAND_COOKIE_SECURE=1，
# 本地 http 开发保持默认，两种环境同一份代码。
COOKIE_SECURE = os.getenv("ILAND_COOKIE_SECURE", "") == "1"
# 全局季节主题（发布端统一控制，不自动按日期切肤）：
# default（日常）| winter（第一波纯初雪冬态，无装修队/无圣诞灯饰）| winter_prep（第二波圣诞筹备装修队）| christmas（第三波圣诞盛装亮灯）
VALID_SEASONS = ("default", "winter", "winter_prep", "christmas")


def get_active_season() -> str:
    raw = os.getenv("ILAND_SEASON", "default").strip().lower()
    return raw if raw in VALID_SEASONS else "default"


def _parse_bool_env(name: str) -> bool | None:
    raw = os.getenv(name)
    if raw is None or not raw.strip():
        return None
    low = raw.strip().lower()
    if low in {"1", "true", "yes", "on"}:
        return True
    if low in {"0", "false", "no", "off"}:
        return False
    return None


def is_decor_enabled(season: str | None = None) -> bool:
    """共享仓库、圣诞快递与全屋室内装修开关：第一波纯冬态默认关闭，第二/三波默认开启；支持 ILAND_DECOR_ENABLED 显式覆盖。"""
    explicit = _parse_bool_env("ILAND_DECOR_ENABLED")
    if explicit is not None:
        return explicit
    s = season or get_active_season()
    return s != "winter"


def is_christmas_outfit_enabled(season: str | None = None) -> bool:
    """衣橱第四套圣诞盛装开关：第一波纯冬态默认关闭（仅开冬装及前两套），第二/三波默认开启；支持显式覆盖。"""
    explicit = _parse_bool_env("ILAND_CHRISTMAS_OUTFIT_ENABLED")
    if explicit is not None:
        return explicit
    s = season or get_active_season()
    return s != "winter"


def get_unlocked_outfits(season: str | None = None) -> tuple[str, ...]:
    if is_christmas_outfit_enabled(season):
        return ("default", "summer_cat", "winter", "christmas")
    return ("default", "summer_cat", "winter")


ACTIVE_SEASON = get_active_season()


def parse_agent_tokens(raw: str | None = None) -> dict[str, str]:
    """解析 ILAND_AGENT_TOKENS 为 {token: account_name} 映射。"""
    source = os.getenv("ILAND_AGENT_TOKENS", "").strip() if raw is None else raw.strip()
    mapping: dict[str, str] = {}
    if not source:
        return mapping
    for entry in source.split(","):
        item = entry.strip()
        if not item or ":" not in item:
            continue
        account, token = item.split(":", 1)
        account, token = account.strip(), token.strip()
        if account and token:
            mapping[token] = account
    return mapping


def is_loopback_host(host: str | None) -> bool:
    """仅允许本机回环地址使用 Agent Token；单测可通过环境变量显式兼容 TestClient。"""
    if host in {"127.0.0.1", "::1"}:
        return True
    if host == "testclient" and os.getenv("ILAND_AGENT_ALLOW_TESTCLIENT", "") == "1":
        return True
    return False

# 图片上传限制：真机验证后可再调
MAX_UPLOAD_BYTES = 20 * 1024 * 1024  # 单文件 20MB
MAX_IMAGE_PIXELS = 40_000_000  # 解码像素上限（约 6300×6300），防解压炸弹
MAX_MEMORY_PHOTOS = 9  # 每条记忆最多照片数
MEMORY_TRASH_DAYS = 30  # 「最近删除」恢复窗口
