# =============================================================================
# VOLTGUARD ANALYTICS - Tests de Prédiction
# =============================================================================
#
# Tests unitaires pour le service de prédiction de charge.
#
# =============================================================================

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import PredictionService


client = TestClient(app)


class TestPredictionEndpoint:
    """Tests pour l'endpoint /predict."""

    def test_predict_normal_load(self):
        """Test de prédiction avec valeurs normales."""
        response = client.post("/predict", json={
            "current_consumption": 245.5,
            "historical_avg": 220.0
        })

        assert response.status_code == 200
        data = response.json()

        assert "predicted_load" in data
        assert "confidence_score" in data
        assert "recommendation" in data
        assert data["unit"] == "kW"
        assert 0 <= data["confidence_score"] <= 1

    def test_predict_with_equipment_id(self):
        """Test de prédiction avec identifiant d'équipement."""
        response = client.post("/predict", json={
            "current_consumption": 100.0,
            "historical_avg": 100.0,
            "equipment_id": "TGBT-001"
        })

        assert response.status_code == 200

    def test_predict_high_load(self):
        """Test de prédiction avec charge élevée (devrait recommander délestage)."""
        response = client.post("/predict", json={
            "current_consumption": 600.0,
            "historical_avg": 400.0
        })

        assert response.status_code == 200
        data = response.json()

        # Devrait recommander un délestage
        assert "délestage" in data["recommendation"].lower() or data["predicted_load"] > 500

    def test_predict_negative_value_rejected(self):
        """Test que les valeurs négatives sont rejetées."""
        response = client.post("/predict", json={
            "current_consumption": -10.0,
            "historical_avg": 100.0
        })

        assert response.status_code == 422  # Validation error


class TestPredictionService:
    """Tests unitaires pour le service de prédiction."""

    def setup_method(self):
        """Initialisation avant chaque test."""
        self.service = PredictionService()

    def test_prediction_in_range(self):
        """La prédiction doit être dans une plage raisonnable."""
        from app.models import PowerInput

        result = self.service.predict_load(PowerInput(
            current_consumption=100.0,
            historical_avg=100.0
        ))

        # La prédiction ne devrait pas être trop éloignée de l'input
        assert 80 <= result.predicted_load <= 120

    def test_confidence_score_range(self):
        """Le score de confiance doit être entre 0 et 1."""
        from app.models import PowerInput

        result = self.service.predict_load(PowerInput(
            current_consumption=100.0,
            historical_avg=100.0
        ))

        assert 0 <= result.confidence_score <= 1

    def test_stats_after_predictions(self):
        """Les statistiques doivent être mises à jour après les prédictions."""
        from app.models import PowerInput

        # Effectuer quelques prédictions
        for i in range(5):
            self.service.predict_load(PowerInput(
                current_consumption=100.0 + i,
                historical_avg=100.0
            ))

        stats = self.service.get_prediction_stats()

        assert stats["total_predictions"] == 5
        assert "avg_predicted_load" in stats


class TestHealthEndpoint:
    """Tests pour les endpoints de santé."""

    def test_health_check(self):
        """Test du health check."""
        response = client.get("/health")

        assert response.status_code == 200
        data = response.json()

        assert data["status"] == "healthy"
        assert data["service"] == "analytics-python"
        assert "version" in data

    def test_readiness(self):
        """Test du readiness check."""
        response = client.get("/ready")

        assert response.status_code == 200
        assert response.json()["ready"] is True

    def test_liveness(self):
        """Test du liveness check."""
        response = client.get("/live")

        assert response.status_code == 200
        assert response.json()["alive"] is True
