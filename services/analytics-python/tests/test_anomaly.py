# =============================================================================
# VOLTGUARD ANALYTICS - Tests de Détection d'Anomalies
# =============================================================================
#
# Tests unitaires pour le service IDS industriel.
#
# Ces tests simulent différents scénarios d'attaque et vérifient
# que le système les détecte correctement.
#
# =============================================================================

import pytest
from fastapi.testclient import TestClient

from app.main import app
from app.services import AnomalyDetectionService
from app.models import AlertSeverity, AnomalyType


client = TestClient(app)


class TestAnomalyEndpoint:
    """Tests pour l'endpoint /anomaly/analyze."""

    def test_analyze_normal_value(self):
        """Test avec une valeur normale (pas d'anomalie)."""
        response = client.post("/anomaly/analyze", json={
            "current_value": 100.0,
            "historical_values": [98, 102, 99, 101, 100, 103, 97, 100, 101, 99],
            "equipment_id": "TGBT-001",
            "metric_type": "power"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is False
        assert data["anomaly_score"] < 0.5

    def test_analyze_spike_anomaly(self):
        """Test de détection d'un pic anormal."""
        response = client.post("/anomaly/analyze", json={
            "current_value": 300.0,  # Pic à 300% de la normale
            "historical_values": [100, 102, 98, 101, 99, 100, 103, 97, 100, 101],
            "equipment_id": "TGBT-001",
            "metric_type": "power"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is True
        assert data["anomaly_score"] > 0.5
        assert len(data["alerts"]) > 0

    def test_analyze_drop_anomaly(self):
        """Test de détection d'une chute brutale."""
        response = client.post("/anomaly/analyze", json={
            "current_value": 10.0,  # Chute à 10% de la normale
            "historical_values": [100, 102, 98, 101, 99, 100, 103, 97, 100, 101],
            "equipment_id": "MOTOR-042",
            "metric_type": "power"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is True
        assert len(data["alerts"]) > 0
        # Vérifier que c'est bien une alerte de type "drop"
        assert any(
            alert["anomaly_type"] == "consumption_drop"
            for alert in data["alerts"]
        )


class TestCyberAnomalyEndpoint:
    """Tests pour l'endpoint /anomaly/check-cyber."""

    def test_detect_impossible_value(self):
        """Test de détection d'une valeur physiquement impossible."""
        response = client.post("/anomaly/check-cyber", params={
            "value": -50.0,  # Valeur négative = impossible
            "min_expected": 0.0,
            "max_expected": 500.0,
            "equipment_id": "METER-001",
            "metric_type": "power"
        })

        assert response.status_code == 200
        data = response.json()

        # Devrait détecter l'anomalie
        assert data is not None
        assert data["anomaly_type"] == "suspicious_access"
        assert data["severity"] in ["critical", "emergency"]

    def test_normal_value_no_alert(self):
        """Test qu'une valeur normale ne génère pas d'alerte."""
        response = client.post("/anomaly/check-cyber", params={
            "value": 250.0,
            "min_expected": 0.0,
            "max_expected": 500.0,
            "equipment_id": "METER-001",
            "metric_type": "power"
        })

        assert response.status_code == 200
        # Pas d'alerte pour une valeur normale
        assert response.json() is None


class TestSimulateAttack:
    """Tests pour l'endpoint de simulation d'attaque."""

    def test_simulate_spike_attack(self):
        """Test de simulation d'attaque par pic."""
        response = client.post("/anomaly/simulate-attack", params={
            "attack_type": "spike",
            "equipment_id": "TEST-001"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is True
        assert len(data["alerts"]) > 0

    def test_simulate_drop_attack(self):
        """Test de simulation d'attaque par coupure."""
        response = client.post("/anomaly/simulate-attack", params={
            "attack_type": "drop",
            "equipment_id": "TEST-001"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is True

    def test_simulate_manipulation_attack(self):
        """Test de simulation d'attaque par manipulation."""
        response = client.post("/anomaly/simulate-attack", params={
            "attack_type": "manipulation",
            "equipment_id": "TEST-001"
        })

        assert response.status_code == 200
        data = response.json()

        assert data["is_anomaly"] is True
        assert data["anomaly_score"] == 1.0

    def test_simulate_invalid_attack_type(self):
        """Test avec un type d'attaque invalide."""
        response = client.post("/anomaly/simulate-attack", params={
            "attack_type": "invalid_type",
            "equipment_id": "TEST-001"
        })

        assert response.status_code == 400


class TestAnomalyService:
    """Tests unitaires pour le service de détection."""

    def setup_method(self):
        """Initialisation avant chaque test."""
        self.service = AnomalyDetectionService()

    def test_z_score_calculation(self):
        """Test du calcul du Z-score."""
        # Z-score de la moyenne = 0
        z = self.service._calculate_z_score(100, 100, 10)
        assert z == 0.0

        # Z-score à 2 écart-types au-dessus
        z = self.service._calculate_z_score(120, 100, 10)
        assert z == 2.0

    def test_correlation_calculation(self):
        """Test du calcul de corrélation."""
        # Corrélation parfaite
        series1 = [1, 2, 3, 4, 5]
        series2 = [1, 2, 3, 4, 5]
        corr = self.service._calculate_correlation(series1, series2)
        assert abs(corr - 1.0) < 0.001

        # Corrélation inverse
        series3 = [5, 4, 3, 2, 1]
        corr = self.service._calculate_correlation(series1, series3)
        assert abs(corr - (-1.0)) < 0.001

    def test_alert_storage(self):
        """Test du stockage des alertes."""
        from app.models import AnomalyInput

        # Générer une anomalie
        self.service.analyze(AnomalyInput(
            current_value=500.0,  # Très haute
            historical_values=[100, 100, 100, 100, 100],
            equipment_id="TEST",
            metric_type="power"
        ))

        alerts = self.service.get_recent_alerts()
        assert len(alerts) > 0

    def test_alert_stats(self):
        """Test des statistiques d'alertes."""
        from app.models import AnomalyInput

        # Générer plusieurs anomalies
        for val in [500, 10, 600]:  # Pics et chutes
            self.service.analyze(AnomalyInput(
                current_value=val,
                historical_values=[100, 100, 100, 100, 100],
                equipment_id="TEST",
                metric_type="power"
            ))

        stats = self.service.get_alert_stats()

        assert stats["total_alerts"] >= 3
        assert "by_severity" in stats
        assert "by_type" in stats
