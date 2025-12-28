# =============================================================================
# VOLTGUARD ANALYTICS - Router Détection d'Anomalies
# =============================================================================
#
# Endpoints API pour la détection d'anomalies (IDS industriel).
#
# CYBERSÉCURITÉ:
# Ces endpoints permettent de détecter des comportements anormaux
# qui pourraient indiquer une cyberattaque sur l'infrastructure industrielle.
#
# =============================================================================

from fastapi import APIRouter, HTTPException, Query
from typing import List, Optional

from app.models import (
    AnomalyInput,
    AnomalyResponse,
    AnomalyAlert,
    AlertSeverity,
)
from app.services import AnomalyDetectionService

router = APIRouter(prefix="/anomaly", tags=["Anomaly Detection"])

# Instance du service
anomaly_service = AnomalyDetectionService()


@router.post(
    "/analyze",
    response_model=AnomalyResponse,
    summary="Analyser une valeur pour anomalies",
    description="""
    Analyse une valeur par rapport à son historique pour détecter des anomalies.

    **Méthode:** Z-score (écart à la moyenne normalisé)

    **Analogie Électricien:**
    Comme un contrôleur d'isolement qui détecte une dérive avant la panne.

    **Cas d'usage Cyber:**
    - Détection de manipulation de compteurs
    - Identification de sabotage industriel
    - Repérage de patterns d'attaque

    **Entrées:**
    - `current_value`: Valeur actuelle à analyser
    - `historical_values`: Historique (minimum 5 valeurs)
    - `equipment_id`: (optionnel) Identifiant de l'équipement
    - `metric_type`: Type de métrique (power, voltage, current...)

    **Sortie:**
    - `is_anomaly`: Anomalie détectée ou non
    - `anomaly_score`: Score de 0 (normal) à 1 (très anormal)
    - `alerts`: Liste des alertes générées
    """
)
async def analyze_anomaly(data: AnomalyInput) -> AnomalyResponse:
    """Endpoint d'analyse d'anomalie."""
    try:
        return anomaly_service.analyze(data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur d'analyse: {str(e)}")


@router.post(
    "/analyze-pattern",
    response_model=AnomalyResponse,
    summary="Analyser un pattern temporel",
    description="""
    Compare un pattern de consommation actuel à un pattern de référence.

    **Méthode:** Corrélation de Pearson

    **Cas d'usage:**
    - Comparaison jour/jour pour détecter des anomalies subtiles
    - Identification de changements de comportement progressifs
    - Détection d'attaques "low and slow"
    """
)
async def analyze_pattern(
    current_values: List[float],
    baseline_values: List[float],
    equipment_id: Optional[str] = None
) -> AnomalyResponse:
    """Endpoint d'analyse de pattern."""
    try:
        return anomaly_service.analyze_pattern(
            current_values=current_values,
            baseline_values=baseline_values,
            equipment_id=equipment_id
        )
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur d'analyse: {str(e)}")


@router.post(
    "/check-cyber",
    response_model=Optional[AnomalyAlert],
    summary="Vérification cybersécurité",
    description="""
    Vérifie si une valeur pourrait indiquer une cyberattaque.

    **Vérifications:**
    - Valeur hors plage physiquement possible → manipulation
    - Valeur suspecte (trop ronde) → spoofing potentiel
    - Incohérence avec les limites de l'équipement
    """
)
async def check_cyber_anomaly(
    value: float,
    min_expected: float,
    max_expected: float,
    equipment_id: str,
    metric_type: str = "power"
) -> Optional[AnomalyAlert]:
    """Endpoint de vérification cyber."""
    try:
        return anomaly_service.detect_cyber_anomaly(
            value=value,
            expected_range=(min_expected, max_expected),
            equipment_id=equipment_id,
            metric_type=metric_type
        )
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de vérification: {str(e)}")


@router.get(
    "/alerts",
    response_model=List[AnomalyAlert],
    summary="Récupérer les alertes récentes",
    description="Retourne les dernières alertes d'anomalie générées."
)
async def get_alerts(
    limit: int = Query(default=50, le=500, description="Nombre maximum d'alertes"),
    severity: Optional[AlertSeverity] = Query(default=None, description="Filtrer par sévérité")
) -> List[AnomalyAlert]:
    """Endpoint de récupération des alertes."""
    return anomaly_service.get_recent_alerts(limit=limit, severity=severity)


@router.get(
    "/alerts/stats",
    summary="Statistiques des alertes",
    description="Retourne les statistiques des alertes générées."
)
async def get_alert_stats():
    """Endpoint de statistiques des alertes."""
    return anomaly_service.get_alert_stats()


@router.post(
    "/simulate-attack",
    response_model=AnomalyResponse,
    summary="Simuler une attaque (test)",
    description="""
    **⚠️ Endpoint de test uniquement**

    Simule différents types d'attaques pour tester le système de détection.

    **Types disponibles:**
    - `spike`: Pic de consommation anormal
    - `drop`: Chute brutale (coupure simulée)
    - `manipulation`: Valeur physiquement impossible
    - `pattern_shift`: Changement de pattern
    """
)
async def simulate_attack(
    attack_type: str = Query(..., description="Type d'attaque à simuler"),
    equipment_id: str = Query(default="TEST-001", description="Équipement cible")
) -> AnomalyResponse:
    """Endpoint de simulation d'attaque."""

    # Valeurs historiques normales (baseline)
    normal_history = [100, 102, 98, 101, 99, 100, 103, 97, 100, 101]

    if attack_type == "spike":
        # Simulation d'un pic anormal (300% de la normale)
        return anomaly_service.analyze(AnomalyInput(
            current_value=300.0,
            historical_values=normal_history,
            equipment_id=equipment_id,
            metric_type="power"
        ))

    elif attack_type == "drop":
        # Simulation d'une chute brutale
        return anomaly_service.analyze(AnomalyInput(
            current_value=10.0,
            historical_values=normal_history,
            equipment_id=equipment_id,
            metric_type="power"
        ))

    elif attack_type == "manipulation":
        # Simulation d'une valeur impossible (négative)
        alert = anomaly_service.detect_cyber_anomaly(
            value=-50.0,
            expected_range=(0, 500),
            equipment_id=equipment_id,
            metric_type="power"
        )
        return AnomalyResponse(
            is_anomaly=True,
            anomaly_score=1.0,
            deviation_std=float('inf'),
            alerts=[alert] if alert else [],
            analysis_details={"attack_type": "manipulation", "detected": True}
        )

    elif attack_type == "pattern_shift":
        # Simulation d'un changement de pattern
        shifted_pattern = [150, 152, 148, 151, 149, 150, 153, 147, 150, 151]
        return anomaly_service.analyze_pattern(
            current_values=shifted_pattern,
            baseline_values=normal_history,
            equipment_id=equipment_id
        )

    else:
        raise HTTPException(
            status_code=400,
            detail=f"Type d'attaque inconnu: {attack_type}. Types valides: spike, drop, manipulation, pattern_shift"
        )
