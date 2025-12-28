# =============================================================================
# VOLTGUARD ANALYTICS - Router Prédiction
# =============================================================================
#
# Endpoints API pour la prédiction de charge électrique.
#
# =============================================================================

from fastapi import APIRouter, HTTPException
from typing import Optional

from app.models import PowerInput, PredictionResponse
from app.services import PredictionService

router = APIRouter(prefix="/predict", tags=["Prediction"])

# Instance du service
prediction_service = PredictionService()


@router.post(
    "",
    response_model=PredictionResponse,
    summary="Prédire la charge électrique",
    description="""
    Prédit la charge électrique pour l'heure suivante.

    **Analogie Électricien:**
    Comme anticiper un pic de courant sur une colonne montante pour préparer le délestage.

    **Entrées:**
    - `current_consumption`: Consommation actuelle en kW
    - `historical_avg`: Moyenne historique pour comparaison
    - `equipment_id`: (optionnel) Identifiant de l'équipement

    **Sortie:**
    - Charge prédite avec score de confiance
    - Recommandation d'action (maintenir, délester, etc.)
    """
)
async def predict_load(data: PowerInput) -> PredictionResponse:
    """Endpoint de prédiction de charge."""
    try:
        return prediction_service.predict_load(data)
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur de prédiction: {str(e)}")


@router.post(
    "/batch",
    response_model=list[PredictionResponse],
    summary="Prédictions en lot",
    description="Effectue plusieurs prédictions en une seule requête."
)
async def predict_batch(data: list[PowerInput]) -> list[PredictionResponse]:
    """Endpoint de prédiction en lot."""
    if len(data) > 100:
        raise HTTPException(
            status_code=400,
            detail="Maximum 100 prédictions par requête"
        )

    results = []
    for item in data:
        try:
            result = prediction_service.predict_load(item)
            results.append(result)
        except Exception as e:
            raise HTTPException(
                status_code=500,
                detail=f"Erreur sur équipement {item.equipment_id}: {str(e)}"
            )

    return results


@router.get(
    "/stats",
    summary="Statistiques de prédiction",
    description="Retourne les statistiques du service de prédiction."
)
async def get_stats():
    """Endpoint de statistiques."""
    return prediction_service.get_prediction_stats()
