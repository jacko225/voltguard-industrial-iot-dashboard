# =============================================================================
# VOLTGUARD ANALYTICS - Schémas Pydantic
# =============================================================================
#
# Modèles de données pour les requêtes et réponses API.
#
# ANALOGIE ÉLECTRICIEN:
# Ces schémas sont comme les "fiches techniques" des équipements :
# - Ils définissent exactement quelles données sont attendues
# - Ils valident automatiquement les entrées (comme un contrôle Consuel)
# - Ils documentent le contrat entre les services
#
# =============================================================================

from datetime import datetime
from enum import Enum
from typing import List, Optional
from pydantic import BaseModel, Field


# =============================================================================
# ENUMS
# =============================================================================

class AlertSeverity(str, Enum):
    """
    Niveaux de sévérité des alertes.

    Analogie: Comme les niveaux d'habilitation électrique
    - INFO: Observation (B0)
    - WARNING: Vigilance requise (B1)
    - CRITICAL: Intervention urgente (BR)
    - EMERGENCY: Coupure immédiate (BC)
    """
    INFO = "info"
    WARNING = "warning"
    CRITICAL = "critical"
    EMERGENCY = "emergency"


class AnomalyType(str, Enum):
    """Types d'anomalies détectables."""
    CONSUMPTION_SPIKE = "consumption_spike"      # Pic de consommation anormal
    CONSUMPTION_DROP = "consumption_drop"        # Chute brutale (coupure?)
    PATTERN_DEVIATION = "pattern_deviation"      # Écart au pattern habituel
    FREQUENCY_ANOMALY = "frequency_anomaly"      # Anomalie de fréquence réseau
    SUSPICIOUS_ACCESS = "suspicious_access"      # Accès suspect (cyber)


# =============================================================================
# MODÈLES DE PRÉDICTION
# =============================================================================

class PowerInput(BaseModel):
    """
    Données d'entrée pour la prédiction de charge.

    Comme les mesures d'un analyseur de réseau :
    - Consommation actuelle instantanée
    - Moyenne historique pour comparaison
    """
    current_consumption: float = Field(
        ...,
        ge=0,
        description="Consommation actuelle en kW",
        examples=[245.5]
    )
    historical_avg: float = Field(
        ...,
        ge=0,
        description="Moyenne historique de consommation en kW",
        examples=[220.0]
    )
    equipment_id: Optional[str] = Field(
        None,
        description="Identifiant de l'équipement (optionnel)",
        examples=["TGBT-001"]
    )
    timestamp: Optional[datetime] = Field(
        None,
        description="Horodatage de la mesure"
    )


class PredictionResponse(BaseModel):
    """
    Réponse de prédiction de charge.

    Comme le rapport d'un bureau de contrôle :
    - Valeur prédite
    - Niveau de confiance
    - Recommandations d'action
    """
    predicted_load: float = Field(
        ...,
        description="Charge prédite en kW"
    )
    unit: str = Field(
        default="kW",
        description="Unité de mesure"
    )
    confidence_score: float = Field(
        ...,
        ge=0,
        le=1,
        description="Score de confiance (0-1)"
    )
    recommendation: str = Field(
        ...,
        description="Recommandation d'action"
    )
    prediction_horizon: str = Field(
        default="1h",
        description="Horizon de prédiction"
    )
    model_version: str = Field(
        default="1.0.0",
        description="Version du modèle de prédiction"
    )


# =============================================================================
# MODÈLES DE DÉTECTION D'ANOMALIES
# =============================================================================

class MetricPoint(BaseModel):
    """Point de mesure individuel."""
    timestamp: datetime
    value: float
    equipment_id: Optional[str] = None


class EquipmentMetrics(BaseModel):
    """
    Métriques d'un équipement pour analyse.

    Comme les relevés d'un compteur divisionnaire :
    - Série temporelle de mesures
    - Identification de l'équipement
    """
    equipment_id: str = Field(
        ...,
        description="Identifiant unique de l'équipement",
        examples=["TGBT-001"]
    )
    equipment_type: str = Field(
        ...,
        description="Type d'équipement",
        examples=["transformer", "motor", "ups"]
    )
    metrics: List[MetricPoint] = Field(
        ...,
        min_length=2,
        description="Série de points de mesure"
    )
    metric_type: str = Field(
        default="power",
        description="Type de métrique (power, voltage, current, frequency)"
    )


class AnomalyInput(BaseModel):
    """
    Données d'entrée pour la détection d'anomalies.

    Comme une demande d'inspection thermographique :
    - Données actuelles à analyser
    - Contexte historique pour comparaison
    """
    current_value: float = Field(
        ...,
        description="Valeur actuelle à analyser"
    )
    historical_values: List[float] = Field(
        ...,
        min_length=5,
        description="Historique des valeurs pour comparaison"
    )
    equipment_id: Optional[str] = Field(
        None,
        description="Identifiant de l'équipement"
    )
    metric_type: str = Field(
        default="power",
        description="Type de métrique analysée"
    )


class AnomalyAlert(BaseModel):
    """
    Alerte d'anomalie détectée.

    Comme un rapport de défaut :
    - Type et sévérité
    - Description détaillée
    - Actions recommandées
    """
    alert_id: str = Field(
        ...,
        description="Identifiant unique de l'alerte"
    )
    anomaly_type: AnomalyType = Field(
        ...,
        description="Type d'anomalie détectée"
    )
    severity: AlertSeverity = Field(
        ...,
        description="Niveau de sévérité"
    )
    equipment_id: Optional[str] = Field(
        None,
        description="Équipement concerné"
    )
    description: str = Field(
        ...,
        description="Description de l'anomalie"
    )
    detected_value: float = Field(
        ...,
        description="Valeur ayant déclenché l'alerte"
    )
    expected_range: str = Field(
        ...,
        description="Plage de valeurs attendue"
    )
    recommended_action: str = Field(
        ...,
        description="Action recommandée"
    )
    timestamp: datetime = Field(
        default_factory=datetime.utcnow,
        description="Horodatage de détection"
    )


class AnomalyResponse(BaseModel):
    """
    Réponse de l'analyse d'anomalies.

    Comme le verdict d'un contrôle Consuel :
    - Anomalie détectée ou non
    - Score de déviation
    - Alertes générées
    """
    is_anomaly: bool = Field(
        ...,
        description="Anomalie détectée ou non"
    )
    anomaly_score: float = Field(
        ...,
        ge=0,
        le=1,
        description="Score d'anomalie (0 = normal, 1 = très anormal)"
    )
    deviation_std: float = Field(
        ...,
        description="Écart en nombre d'écart-types"
    )
    alerts: List[AnomalyAlert] = Field(
        default=[],
        description="Liste des alertes générées"
    )
    analysis_details: dict = Field(
        default={},
        description="Détails de l'analyse"
    )


# =============================================================================
# MODÈLES SYSTÈME
# =============================================================================

class HealthResponse(BaseModel):
    """
    Réponse du health check.

    Comme le voyant de marche d'un tableau :
    - Vert = service opérationnel
    - Orange = dégradé
    - Rouge = hors service
    """
    status: str = Field(
        ...,
        description="État du service"
    )
    service: str = Field(
        ...,
        description="Nom du service"
    )
    version: str = Field(
        ...,
        description="Version du service"
    )
    uptime: Optional[float] = Field(
        None,
        description="Temps de fonctionnement en secondes"
    )
    checks: Optional[dict] = Field(
        None,
        description="Résultats des vérifications de santé"
    )
