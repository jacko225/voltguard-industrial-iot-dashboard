# =============================================================================
# VOLTGUARD ANALYTICS - Routers
# =============================================================================

from .prediction import router as prediction_router
from .anomaly import router as anomaly_router
from .health import router as health_router

__all__ = [
    "prediction_router",
    "anomaly_router",
    "health_router",
]
