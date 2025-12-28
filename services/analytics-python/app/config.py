# =============================================================================
# VOLTGUARD ANALYTICS - Configuration
# =============================================================================
#
# Configuration centralisée du service Analytics.
#
# ANALOGIE ÉLECTRICIEN:
# Comme les réglages d'un disjoncteur différentiel :
# - Seuils de déclenchement configurables
# - Sensibilité ajustable selon l'environnement
# - Paramètres de sécurité définis une fois, appliqués partout
#
# =============================================================================

import os
from pydantic_settings import BaseSettings
from typing import Optional


class Settings(BaseSettings):
    """
    Configuration du service Analytics.
    Les valeurs peuvent être surchargées par des variables d'environnement.
    """

    # ==========================================================================
    # APPLICATION
    # ==========================================================================
    app_name: str = "VoltGuard Analytics"
    app_version: str = "1.0.0"
    debug: bool = False

    # ==========================================================================
    # SERVEUR
    # ==========================================================================
    host: str = "0.0.0.0"
    port: int = 5000
    workers: int = 4

    # ==========================================================================
    # SÉCURITÉ
    # ==========================================================================
    # Clé API pour l'authentification inter-services
    api_key: Optional[str] = None

    # CORS - Origins autorisées
    cors_origins: str = "http://localhost:3000,http://localhost:8080"

    # ==========================================================================
    # SEUILS D'ANOMALIE (Réglages "disjoncteur")
    # ==========================================================================
    # Écart-type au-delà duquel on considère une anomalie
    anomaly_threshold_std: float = 2.5

    # Seuil de confiance minimum pour les prédictions
    min_confidence_score: float = 0.7

    # Charge maximale avant recommandation de délestage (kW)
    max_load_threshold: float = 500.0

    # Nombre de points historiques pour la détection d'anomalies
    history_window_size: int = 100

    # ==========================================================================
    # MODÈLE ML (Mock pour le portfolio)
    # ==========================================================================
    # Poids pour la prédiction (current vs historical)
    prediction_weight_current: float = 0.7
    prediction_weight_historical: float = 0.3

    # Variance maximale pour la simulation
    max_variance: float = 5.0

    # ==========================================================================
    # LOGGING
    # ==========================================================================
    log_level: str = "INFO"
    log_format: str = "%(asctime)s - %(name)s - %(levelname)s - %(message)s"

    # ==========================================================================
    # REDIS (pour cache des métriques en production)
    # ==========================================================================
    redis_url: Optional[str] = None
    cache_ttl: int = 300  # 5 minutes

    class Config:
        env_prefix = "VOLTGUARD_"
        case_sensitive = False


# Instance globale de configuration
settings = Settings()
