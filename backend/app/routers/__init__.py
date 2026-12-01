from .agent import router as agent_router
from .anniversaries import router as anniversaries_router
from .auth import router as auth_router
from .capsules import router as capsules_router
from .garden import router as garden_router
from .letters import router as letters_router
from .lighthouse import router as lighthouse_router
from .memories import router as memories_router
from .misc import router as misc_router
from .settings import router as settings_router
from .uploads import router as uploads_router
from .world import router as world_router
from .rooms import router as rooms_router
from .study import router as study_router
from .wardrobe import router as wardrobe_router
from .warehouse import router as warehouse_router

__all__ = [
    "agent_router",
    "anniversaries_router",
    "auth_router",
    "capsules_router",
    "garden_router",
    "letters_router",
    "lighthouse_router",
    "memories_router",
    "misc_router",
    "settings_router",
    "uploads_router",
    "world_router",
    "rooms_router",
    "study_router",
    "wardrobe_router",
    "warehouse_router",
]
