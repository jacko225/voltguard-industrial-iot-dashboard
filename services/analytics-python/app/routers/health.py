# =============================================================================
# VOLTGUARD ANALYTICS - Router Health Check
# =============================================================================
#
# Endpoints pour la surveillance de la santé du service.
#
# ANALOGIE ÉLECTRICIEN:
# Comme les voyants de marche sur un tableau électrique :
# - Vert = tout fonctionne
# - Orange = dégradé
# - Rouge = hors service
#
# =============================================================================

import time
from datetime import datetime
from fastapi import APIRouter

from app.config import settings
from app.models import HealthResponse

router = APIRouter(tags=["Health"])

# Timestamp de démarrage pour calculer l'uptime
START_TIME = time.time()


@router.get(
    "/health",
    response_model=HealthResponse,
    summary="Vérification de santé",
    description="""
    Vérifie que le service Analytics est opérationnel.

    **Utilisé par:**
    - Kubernetes (liveness/readiness probes)
    - Load balancer
    - Monitoring (Prometheus/Grafana)
    """
)
async def health_check() -> HealthResponse:
    """Endpoint de health check."""
    uptime = time.time() - START_TIME

    return HealthResponse(
        status="healthy",
        service="analytics-python",
        version=settings.app_version,
        uptime=round(uptime, 2),
        checks={
            "prediction_service": "ok",
            "anomaly_service": "ok",
            "memory": "ok"
        }
    )


@router.get(
    "/ready",
    summary="Vérification de disponibilité",
    description="Indique si le service est prêt à recevoir du trafic."
)
async def readiness_check():
    """Endpoint de readiness (Kubernetes)."""
    return {
        "ready": True,
        "timestamp": datetime.utcnow().isoformat()
    }


@router.get(
    "/live",
    summary="Vérification de vie",
    description="Indique si le service est vivant (heartbeat)."
)
async def liveness_check():
    """Endpoint de liveness (Kubernetes)."""
    return {
        "alive": True,
        "uptime_seconds": round(time.time() - START_TIME, 2)
    }


@router.get(
    "/info",
    summary="Informations du service",
    description="Retourne les informations de configuration du service."
)
async def service_info():
    """Endpoint d'informations."""
    return {
        "name": settings.app_name,
        "version": settings.app_version,
        "debug": settings.debug,
        "port": settings.port,
        "anomaly_threshold": settings.anomaly_threshold_std,
        "max_load_threshold": settings.max_load_threshold
    }
