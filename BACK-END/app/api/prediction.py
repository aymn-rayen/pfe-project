# app/api/prediction.py
# ─────────────────────────────────────────────────────────────────────────────
# Router FastAPI — Endpoints de prédiction ML
# Ajoute ce fichier dans ton dossier app/api/
# ─────────────────────────────────────────────────────────────────────────────

import pandas as pd
from fastapi import APIRouter, HTTPException, status, Depends
from app.database import get_db_nova, get_db_gpec
from app.services.ml_service import (
    ml_service,
    predict_agents,
    predict_single,
    get_model_info,
)
from app.schemas_prediction import (
    AgentPredictionInput,
    BatchPredictionInput,
    AgentPredictionResult,
    BatchPredictionResult,
    ModelInfoResponse,
)

router = APIRouter(
    prefix="/prediction",
    tags=["🤖 Prédiction ML — Risque de Départ"],
)


# ─────────────────────────────────────────────────────────────────────────────
# GET /prediction/model-info
# ─────────────────────────────────────────────────────────────────────────────

@router.get(
    "/model-info",
    response_model=ModelInfoResponse,
    summary="Informations sur le modèle ML déployé",
)
def get_model_info_endpoint():
    """
    Retourne les métadonnées du modèle XGBoost déployé.
    """
    try:
        info = get_model_info()
        return ModelInfoResponse(**info)
    except FileNotFoundError as e:
        raise HTTPException(
            status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
            detail=str(e)
        )


# ─────────────────────────────────────────────────────────────────────────────
# POST /prediction/single
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/single",
    response_model=AgentPredictionResult,
    summary="Prédiction pour un agent unique",
    status_code=status.HTTP_200_OK,
)
def predict_single_agent(agent: AgentPredictionInput):
    """
    Prédit le risque de départ pour **un seul agent**.
    """
    try:
        data = agent.model_dump()
        result = predict_single(data)
        return AgentPredictionResult(**result)
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erreur de prédiction : {str(e)}"
        )


# ─────────────────────────────────────────────────────────────────────────────
# POST /prediction/batch
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/batch",
    response_model=BatchPredictionResult,
    summary="Prédiction en lot pour plusieurs agents",
    status_code=status.HTTP_200_OK,
)
def predict_batch_agents(payload: BatchPredictionInput):
    """
    Prédit le risque de départ pour **une liste d'agents** (max 500).
    """
    try:
        raw_data = [a.model_dump() for a in payload.agents]
        df = pd.DataFrame(raw_data)
        results_raw = predict_agents(df)

        results = [AgentPredictionResult(**r) for r in results_raw]

        # Statistiques globales
        flagged = sum(r.departure_flag for r in results)
        risk_summary = {"Low": 0, "Medium": 0, "High": 0, "Very High": 0}
        for r in results:
            risk_summary[r.departure_risk.value] += 1

        return BatchPredictionResult(
            total=len(results),
            flagged=flagged,
            results=results,
            risk_summary=risk_summary,
            model_info=get_model_info(),
        )
    except ValueError as e:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=str(e)
        )
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erreur de prédiction batch : {str(e)}"
        )


# ─────────────────────────────────────────────────────────────────────────────
# GET /prediction/agent/{matricule}
# ─────────────────────────────────────────────────────────────────────────────

@router.get(
    "/agent/{matricule}",
    response_model=AgentPredictionResult,
    summary="Prédiction depuis le matricule (données NOVA-RH)",
)
def predict_from_matricule(matricule: str, db_nova=Depends(get_db_nova), db_gpec=Depends(get_db_gpec)):
    """
    Récupère les données d'un agent depuis NOVA-RH et prédit son risque.
    """
    from app import crud
    agent_data = crud.get_agent_ml_data(db_nova, db_gpec, matricule)
    
    if not agent_data:
        raise HTTPException(status_code=404, detail=f"Agent {matricule} introuvable")
        
    try:
        result = predict_single(agent_data)
        return AgentPredictionResult(**result)
    except Exception as e:
        raise HTTPException(
            status_code=status.HTTP_500_INTERNAL_SERVER_ERROR,
            detail=f"Erreur de prédiction : {str(e)}"
        )
