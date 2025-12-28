# =============================================================================
# VOLTGUARD ANALYTICS - Service de Prédiction
# =============================================================================
#
# Service de prédiction de charge électrique.
#
# ANALOGIE ÉLECTRICIEN:
# Comme un "gestionnaire d'énergie" intelligent :
# - Analyse les patterns de consommation
# - Prédit les pics pour anticiper le délestage
# - Optimise la répartition de charge sur les départs
#
# CYBERSÉCURITÉ:
# En production, ce service pourrait détecter des attaques :
# - Manipulation des compteurs (valeurs incohérentes)
# - Sabotage industriel (charge artificielle)
# - Déni de service sur les automates
#
# =============================================================================

import random
import logging
from datetime import datetime
from typing import Optional

from app.config import settings
from app.models import PowerInput, PredictionResponse

logger = logging.getLogger(__name__)


class PredictionService:
    """
    Service de prédiction de charge électrique.

    Simule un modèle ML pour le portfolio.
    En production, ce serait un vrai modèle entraîné (TensorFlow, scikit-learn).
    """

    def __init__(self):
        """Initialise le service de prédiction."""
        self.model_version = "1.0.0"
        self.last_predictions: list = []
        self.max_history = 1000

    def predict_load(self, data: PowerInput) -> PredictionResponse:
        """
        Prédit la charge électrique future.

        Algorithme simplifié (mock ML):
        1. Moyenne pondérée entre consommation actuelle et historique
        2. Ajout d'une variance simulée
        3. Calcul du score de confiance basé sur la cohérence des données

        Args:
            data: Données d'entrée avec consommation actuelle et historique

        Returns:
            PredictionResponse avec charge prédite et recommandations
        """
        logger.info(f"Prédiction demandée pour équipement: {data.equipment_id or 'unknown'}")

        # Calcul de la prédiction (moyenne pondérée)
        base_prediction = (
            data.current_consumption * settings.prediction_weight_current +
            data.historical_avg * settings.prediction_weight_historical
        )

        # Ajout de variance simulée (simule l'incertitude du modèle)
        variance = random.uniform(
            -settings.max_variance,
            settings.max_variance
        )
        predicted_load = round(base_prediction + variance, 2)

        # Calcul du score de confiance
        confidence_score = self._calculate_confidence(
            data.current_consumption,
            data.historical_avg,
            predicted_load
        )

        # Génération de la recommandation
        recommendation = self._generate_recommendation(
            predicted_load,
            data.current_consumption
        )

        # Stockage pour historique (utile pour améliorer le modèle)
        self._store_prediction(data, predicted_load)

        return PredictionResponse(
            predicted_load=predicted_load,
            unit="kW",
            confidence_score=confidence_score,
            recommendation=recommendation,
            prediction_horizon="1h",
            model_version=self.model_version
        )

    def _calculate_confidence(
        self,
        current: float,
        historical: float,
        predicted: float
    ) -> float:
        """
        Calcule le score de confiance de la prédiction.

        Logique:
        - Plus l'écart entre current et historical est faible, plus on est confiant
        - Un écart important signifie une situation inhabituelle

        Analogie:
        Comme la "qualité du signal" d'un analyseur de réseau.
        """
        if historical == 0:
            return settings.min_confidence_score

        # Écart relatif entre consommation actuelle et historique
        deviation = abs(current - historical) / historical

        # Score inversement proportionnel à l'écart
        base_confidence = max(0.5, 1.0 - deviation)

        # Ajustement aléatoire pour simulation
        noise = random.uniform(-0.05, 0.05)
        confidence = min(0.99, max(settings.min_confidence_score, base_confidence + noise))

        return round(confidence, 2)

    def _generate_recommendation(
        self,
        predicted: float,
        current: float
    ) -> str:
        """
        Génère une recommandation basée sur la prédiction.

        Analogie:
        Comme les conseils d'un gestionnaire d'énergie :
        - Délestage si surcharge prévue
        - Maintien si situation normale
        - Optimisation si marge disponible
        """
        # Seuil de surcharge
        if predicted > settings.max_load_threshold:
            severity = "urgent" if predicted > settings.max_load_threshold * 1.2 else "suggéré"
            return f"⚡ Délestage {severity} - Charge prévue: {predicted} kW > seuil {settings.max_load_threshold} kW"

        # Augmentation significative
        if current > 0 and (predicted - current) / current > 0.2:
            return "📈 Augmentation prévue - Préparer la capacité de réserve"

        # Diminution significative
        if current > 0 and (current - predicted) / current > 0.2:
            return "📉 Diminution prévue - Possibilité de maintenance programmée"

        # Situation stable
        return "✅ Maintenir la charge actuelle - Situation nominale"

    def _store_prediction(self, data: PowerInput, predicted: float) -> None:
        """
        Stocke la prédiction pour historique.

        En production, ces données serviraient à :
        - Recalibrer le modèle (online learning)
        - Calculer les métriques de précision
        - Détecter les drifts du modèle
        """
        self.last_predictions.append({
            "timestamp": datetime.utcnow().isoformat(),
            "input": {
                "current": data.current_consumption,
                "historical": data.historical_avg,
                "equipment_id": data.equipment_id
            },
            "predicted": predicted
        })

        # Limite la taille de l'historique
        if len(self.last_predictions) > self.max_history:
            self.last_predictions = self.last_predictions[-self.max_history:]

    def get_prediction_stats(self) -> dict:
        """
        Retourne les statistiques de prédiction.

        Utile pour le monitoring et le debugging.
        """
        if not self.last_predictions:
            return {
                "total_predictions": 0,
                "avg_predicted_load": 0,
                "model_version": self.model_version
            }

        predictions = [p["predicted"] for p in self.last_predictions]

        return {
            "total_predictions": len(self.last_predictions),
            "avg_predicted_load": round(sum(predictions) / len(predictions), 2),
            "min_predicted": min(predictions),
            "max_predicted": max(predictions),
            "model_version": self.model_version
        }


# Instance singleton du service
prediction_service = PredictionService()
