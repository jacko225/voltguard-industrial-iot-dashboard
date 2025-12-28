# =============================================================================
# VOLTGUARD ANALYTICS - Application Principale
# =============================================================================
#
# Service d'analyse prédictive et détection d'anomalies pour VoltGuard.
#
# DOUBLE MISSION:
# 1. 📊 Optimisation : Prédire la charge électrique pour éviter les surcharges
# 2. 🛡️ Cybersécurité : Détecter les anomalies suspectes (IDS industriel)
#
# ANALOGIE ÉLECTRICIEN:
# Ce service est comme un "analyseur de réseau" intelligent combiné
# à un "contrôleur d'isolement permanent" :
# - Il mesure en continu les paramètres
# - Il prédit les évolutions
# - Il alerte sur les comportements anormaux
#
# TECHNOLOGIES:
# - FastAPI : Framework moderne, rapide et auto-documenté
# - Pydantic : Validation des données
# - Uvicorn : Serveur ASGI haute performance
#
# =============================================================================

import logging
from contextlib import asynccontextmanager

import uvicorn
from fastapi import FastAPI, Request
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse

from app.config import settings
from app.routers import prediction_router, anomaly_router, health_router

# Configuration du logging
logging.basicConfig(
    level=getattr(logging, settings.log_level),
    format=settings.log_format
)
logger = logging.getLogger(__name__)


# =============================================================================
# LIFECYCLE
# =============================================================================

@asynccontextmanager
async def lifespan(app: FastAPI):
    """
    Gestionnaire de cycle de vie de l'application.

    Analogie:
    Comme la procédure de mise sous tension d'un tableau électrique :
    - Startup : Vérifications, initialisations
    - Shutdown : Coupure propre, sauvegarde d'état
    """
    # Startup
    logger.info("🚀 VoltGuard Analytics - Démarrage...")
    logger.info(f"📊 Version: {settings.app_version}")
    logger.info(f"🔧 Mode debug: {settings.debug}")
    logger.info(f"⚡ Seuil de charge max: {settings.max_load_threshold} kW")
    logger.info(f"🔍 Seuil d'anomalie: {settings.anomaly_threshold_std} σ")

    yield

    # Shutdown
    logger.info("🔌 VoltGuard Analytics - Arrêt en cours...")
    logger.info("✅ Service arrêté proprement")


# =============================================================================
# APPLICATION
# =============================================================================

app = FastAPI(
    title="VoltGuard Analytics API",
    description="""
## 🔬 Service d'Analyse Prédictive et Détection d'Anomalies

Ce microservice fait partie de la plateforme VoltGuard IoT et remplit deux missions critiques :

### 📊 Prédiction de Charge
Anticipe la consommation électrique pour optimiser la gestion d'énergie.
- Modèle de prédiction (mock ML pour demo)
- Recommandations de délestage
- Score de confiance

### 🛡️ Détection d'Anomalies (IDS Industriel)
Identifie les comportements suspects pouvant indiquer une cyberattaque.
- Analyse statistique (Z-score)
- Corrélation de patterns
- Détection de valeurs impossibles (manipulation)

---

**Analogie Électricien:**
Comme un analyseur de réseau couplé à un contrôleur d'isolement permanent.
Il surveille, prédit et alerte - en continu.

---

*VoltGuard - Sécuriser l'énergie de demain*
    """,
    version=settings.app_version,
    docs_url="/docs",
    redoc_url="/redoc",
    openapi_url="/openapi.json",
    lifespan=lifespan
)


# =============================================================================
# MIDDLEWARE
# =============================================================================

# CORS - Cross-Origin Resource Sharing
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.cors_origins.split(","),
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)


@app.middleware("http")
async def log_requests(request: Request, call_next):
    """
    Middleware de logging des requêtes.

    Utile pour :
    - Debugging
    - Audit de sécurité
    - Métriques de performance
    """
    logger.debug(f"📥 {request.method} {request.url.path}")

    response = await call_next(request)

    logger.debug(f"📤 {request.method} {request.url.path} → {response.status_code}")

    return response


# =============================================================================
# EXCEPTION HANDLERS
# =============================================================================

@app.exception_handler(Exception)
async def global_exception_handler(request: Request, exc: Exception):
    """
    Gestionnaire global d'exceptions.

    En production, on logguerait vers un SIEM pour analyse.
    """
    logger.error(f"❌ Erreur non gérée: {exc}", exc_info=True)

    return JSONResponse(
        status_code=500,
        content={
            "error": "internal_server_error",
            "message": "Une erreur interne s'est produite",
            "detail": str(exc) if settings.debug else None
        }
    )


# =============================================================================
# ROUTERS
# =============================================================================

# Inclusion des routers
app.include_router(health_router)
app.include_router(prediction_router)
app.include_router(anomaly_router)


# =============================================================================
# ROOT ENDPOINT
# =============================================================================

@app.get("/", tags=["Root"])
async def root():
    """
    Endpoint racine - Information de base sur le service.
    """
    return {
        "service": "VoltGuard Analytics",
        "version": settings.app_version,
        "status": "operational",
        "documentation": "/docs",
        "health": "/health"
    }


# =============================================================================
# ENTRYPOINT
# =============================================================================

if __name__ == "__main__":
    uvicorn.run(
        "app.main:app",
        host=settings.host,
        port=settings.port,
        reload=settings.debug,
        workers=1 if settings.debug else settings.workers,
        log_level=settings.log_level.lower()
    )
