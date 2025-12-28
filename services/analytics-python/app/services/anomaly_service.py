# =============================================================================
# VOLTGUARD ANALYTICS - Service de Détection d'Anomalies
# =============================================================================
#
# Module IDS (Intrusion Detection System) pour environnement industriel.
#
# ANALOGIE ÉLECTRICIEN:
# Comme un "contrôleur d'isolement permanent" :
# - Surveille en continu les paramètres du réseau
# - Détecte les dérives AVANT la panne
# - Alerte sur les comportements anormaux
#
# CYBERSÉCURITÉ:
# Ce module détecte les anomalies qui pourraient indiquer :
# - Attaque sur les automates (modification des setpoints)
# - Sabotage industriel (surcharge artificielle)
# - Reconnaissance réseau (patterns d'accès inhabituels)
# - Man-in-the-middle (valeurs incohérentes)
#
# =============================================================================

import logging
import uuid
import statistics
from datetime import datetime
from typing import List, Optional, Tuple

from app.config import settings
from app.models import (
    AnomalyInput,
    AnomalyResponse,
    AnomalyAlert,
    AnomalyType,
    AlertSeverity,
)

logger = logging.getLogger(__name__)


class AnomalyDetectionService:
    """
    Service de détection d'anomalies industrielles.

    Utilise des méthodes statistiques simples (Z-score, IQR).
    En production, on utiliserait du ML (Isolation Forest, LSTM autoencoder).
    """

    def __init__(self):
        """Initialise le service de détection."""
        self.alert_history: List[AnomalyAlert] = []
        self.max_alert_history = 1000

    def analyze(self, data: AnomalyInput) -> AnomalyResponse:
        """
        Analyse les données pour détecter des anomalies.

        Méthode: Z-score (écart à la moyenne en nombre d'écart-types)
        - Si |z-score| > seuil → anomalie détectée
        - Plus le z-score est élevé, plus l'anomalie est sévère

        Args:
            data: Données d'entrée avec valeur actuelle et historique

        Returns:
            AnomalyResponse avec résultat de l'analyse
        """
        logger.info(f"Analyse d'anomalie pour équipement: {data.equipment_id or 'unknown'}")

        # Calcul des statistiques de base
        stats = self._calculate_statistics(data.historical_values)

        # Calcul du Z-score
        z_score = self._calculate_z_score(
            data.current_value,
            stats["mean"],
            stats["std"]
        )

        # Calcul du score d'anomalie normalisé (0-1)
        anomaly_score = self._normalize_z_score(abs(z_score))

        # Détermination si anomalie
        is_anomaly = abs(z_score) > settings.anomaly_threshold_std

        # Génération des alertes si anomalie
        alerts = []
        if is_anomaly:
            alert = self._generate_alert(
                data=data,
                z_score=z_score,
                stats=stats
            )
            alerts.append(alert)
            self._store_alert(alert)

        return AnomalyResponse(
            is_anomaly=is_anomaly,
            anomaly_score=round(anomaly_score, 3),
            deviation_std=round(z_score, 2),
            alerts=alerts,
            analysis_details={
                "method": "z-score",
                "threshold_std": settings.anomaly_threshold_std,
                "historical_stats": stats,
                "sample_size": len(data.historical_values)
            }
        )

    def analyze_pattern(
        self,
        current_values: List[float],
        baseline_values: List[float],
        equipment_id: Optional[str] = None
    ) -> AnomalyResponse:
        """
        Analyse un pattern temporel pour détecter des anomalies.

        Compare le pattern actuel à un baseline (ex: même heure hier).
        Utile pour détecter des attaques qui modifient le comportement
        sans créer de pics évidents.

        Analogie:
        Comme comparer la courbe de charge d'aujourd'hui à celle d'hier.
        Une différence significative peut indiquer un problème.
        """
        if len(current_values) != len(baseline_values):
            raise ValueError("Les séries doivent avoir la même longueur")

        # Calcul de la corrélation entre les patterns
        correlation = self._calculate_correlation(current_values, baseline_values)

        # Calcul de l'erreur moyenne
        errors = [abs(c - b) for c, b in zip(current_values, baseline_values)]
        mean_error = statistics.mean(errors)
        max_error = max(errors)

        # Seuils pour la détection de pattern
        is_anomaly = correlation < 0.7 or max_error > statistics.stdev(baseline_values) * 3

        anomaly_score = 1.0 - correlation if correlation < 1.0 else 0.0

        alerts = []
        if is_anomaly:
            alert = AnomalyAlert(
                alert_id=str(uuid.uuid4()),
                anomaly_type=AnomalyType.PATTERN_DEVIATION,
                severity=AlertSeverity.WARNING if correlation > 0.5 else AlertSeverity.CRITICAL,
                equipment_id=equipment_id,
                description=f"Déviation du pattern habituel détectée (corrélation: {correlation:.2f})",
                detected_value=mean_error,
                expected_range=f"Corrélation > 0.7",
                recommended_action="Vérifier l'équipement et les accès récents",
                timestamp=datetime.utcnow()
            )
            alerts.append(alert)
            self._store_alert(alert)

        return AnomalyResponse(
            is_anomaly=is_anomaly,
            anomaly_score=round(anomaly_score, 3),
            deviation_std=round(1 - correlation, 2),
            alerts=alerts,
            analysis_details={
                "method": "pattern_correlation",
                "correlation": round(correlation, 3),
                "mean_error": round(mean_error, 2),
                "max_error": round(max_error, 2)
            }
        )

    def detect_cyber_anomaly(
        self,
        value: float,
        expected_range: Tuple[float, float],
        equipment_id: str,
        metric_type: str = "power"
    ) -> Optional[AnomalyAlert]:
        """
        Détecte une anomalie potentiellement liée à une cyberattaque.

        Scénarios de détection:
        1. Valeur hors plage physiquement possible → manipulation
        2. Changement brutal sans événement système → injection
        3. Valeur "trop parfaite" (exactement ronde) → spoofing

        Analogie:
        Comme un électricien qui voit un compteur afficher -50 kW
        → impossible physiquement, donc équipement défaillant ou piraté.
        """
        min_val, max_val = expected_range

        # Vérification: valeur hors plage
        if value < min_val or value > max_val:
            severity = AlertSeverity.CRITICAL if value < 0 or value > max_val * 2 else AlertSeverity.WARNING

            alert = AnomalyAlert(
                alert_id=str(uuid.uuid4()),
                anomaly_type=AnomalyType.SUSPICIOUS_ACCESS,
                severity=severity,
                equipment_id=equipment_id,
                description=f"Valeur {metric_type} hors plage autorisée: {value}",
                detected_value=value,
                expected_range=f"[{min_val}, {max_val}]",
                recommended_action="Vérifier l'intégrité de l'équipement et les logs d'accès",
                timestamp=datetime.utcnow()
            )
            self._store_alert(alert)
            return alert

        # Vérification: valeur suspecte (trop ronde = possible spoofing)
        if value != 0 and value == round(value, 0) and value % 100 == 0:
            logger.warning(f"Valeur suspecte détectée (trop ronde): {value}")
            # On ne génère pas d'alerte mais on log pour investigation

        return None

    def _calculate_statistics(self, values: List[float]) -> dict:
        """Calcule les statistiques descriptives d'une série."""
        if len(values) < 2:
            return {
                "mean": values[0] if values else 0,
                "std": 0,
                "min": values[0] if values else 0,
                "max": values[0] if values else 0,
                "median": values[0] if values else 0
            }

        return {
            "mean": round(statistics.mean(values), 2),
            "std": round(statistics.stdev(values), 2),
            "min": round(min(values), 2),
            "max": round(max(values), 2),
            "median": round(statistics.median(values), 2)
        }

    def _calculate_z_score(
        self,
        value: float,
        mean: float,
        std: float
    ) -> float:
        """
        Calcule le Z-score (écart normalisé).

        Z = (valeur - moyenne) / écart-type
        """
        if std == 0:
            return 0.0 if value == mean else float('inf') if value > mean else float('-inf')

        return (value - mean) / std

    def _normalize_z_score(self, z_score: float) -> float:
        """
        Normalise le Z-score en score d'anomalie (0-1).

        Utilise une fonction sigmoïde pour mapper le Z-score.
        """
        import math

        # Sigmoïde centrée sur le seuil
        x = z_score - settings.anomaly_threshold_std
        return 1 / (1 + math.exp(-x))

    def _calculate_correlation(
        self,
        series1: List[float],
        series2: List[float]
    ) -> float:
        """
        Calcule le coefficient de corrélation de Pearson.

        Mesure la similarité entre deux patterns.
        """
        n = len(series1)
        if n < 2:
            return 1.0

        mean1 = sum(series1) / n
        mean2 = sum(series2) / n

        numerator = sum((x - mean1) * (y - mean2) for x, y in zip(series1, series2))
        denominator = (
            sum((x - mean1) ** 2 for x in series1) ** 0.5 *
            sum((y - mean2) ** 2 for y in series2) ** 0.5
        )

        if denominator == 0:
            return 1.0

        return numerator / denominator

    def _generate_alert(
        self,
        data: AnomalyInput,
        z_score: float,
        stats: dict
    ) -> AnomalyAlert:
        """Génère une alerte basée sur l'analyse."""

        # Détermination du type d'anomalie
        if z_score > 0:
            anomaly_type = AnomalyType.CONSUMPTION_SPIKE
            description = f"Pic de {data.metric_type} détecté: {data.current_value} (moyenne: {stats['mean']})"
        else:
            anomaly_type = AnomalyType.CONSUMPTION_DROP
            description = f"Chute de {data.metric_type} détectée: {data.current_value} (moyenne: {stats['mean']})"

        # Détermination de la sévérité
        abs_z = abs(z_score)
        if abs_z > 4:
            severity = AlertSeverity.EMERGENCY
            action = "🚨 COUPURE D'URGENCE RECOMMANDÉE - Vérifier immédiatement l'équipement"
        elif abs_z > 3:
            severity = AlertSeverity.CRITICAL
            action = "⚠️ Intervention urgente requise - Inspecter l'équipement"
        elif abs_z > 2.5:
            severity = AlertSeverity.WARNING
            action = "📋 Planifier une inspection - Surveiller l'évolution"
        else:
            severity = AlertSeverity.INFO
            action = "📊 À surveiller - Enregistrer pour analyse"

        return AnomalyAlert(
            alert_id=str(uuid.uuid4()),
            anomaly_type=anomaly_type,
            severity=severity,
            equipment_id=data.equipment_id,
            description=description,
            detected_value=data.current_value,
            expected_range=f"[{stats['mean'] - 2*stats['std']:.1f}, {stats['mean'] + 2*stats['std']:.1f}]",
            recommended_action=action,
            timestamp=datetime.utcnow()
        )

    def _store_alert(self, alert: AnomalyAlert) -> None:
        """Stocke l'alerte dans l'historique."""
        self.alert_history.append(alert)

        if len(self.alert_history) > self.max_alert_history:
            self.alert_history = self.alert_history[-self.max_alert_history:]

    def get_recent_alerts(
        self,
        limit: int = 50,
        severity: Optional[AlertSeverity] = None
    ) -> List[AnomalyAlert]:
        """Retourne les alertes récentes, optionnellement filtrées."""
        alerts = self.alert_history

        if severity:
            alerts = [a for a in alerts if a.severity == severity]

        return alerts[-limit:]

    def get_alert_stats(self) -> dict:
        """Retourne les statistiques des alertes."""
        if not self.alert_history:
            return {"total_alerts": 0, "by_severity": {}, "by_type": {}}

        by_severity = {}
        by_type = {}

        for alert in self.alert_history:
            by_severity[alert.severity.value] = by_severity.get(alert.severity.value, 0) + 1
            by_type[alert.anomaly_type.value] = by_type.get(alert.anomaly_type.value, 0) + 1

        return {
            "total_alerts": len(self.alert_history),
            "by_severity": by_severity,
            "by_type": by_type
        }


# Instance singleton du service
anomaly_service = AnomalyDetectionService()
