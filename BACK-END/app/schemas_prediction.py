# app/schemas_prediction.py
# ─────────────────────────────────────────────────────────────────────────────
# Schémas Pydantic pour les endpoints de prédiction ML
# Ajoute ces schémas dans ton schemas.py existant ou importe ce fichier
# ─────────────────────────────────────────────────────────────────────────────

from pydantic import BaseModel, Field, field_validator
from typing import Optional, Literal
from enum import Enum


class RiskLevel(str, Enum):
    LOW       = "Low"
    MEDIUM    = "Medium"
    HIGH      = "High"
    VERY_HIGH = "Very High"


# ─────────────────────────────────────────────────────────────────────────────
# Schéma d'entrée — données brutes d'un agent
# ─────────────────────────────────────────────────────────────────────────────

class AgentPredictionInput(BaseModel):
    """Données brutes nécessaires pour la prédiction de départ d'un agent."""

    matricule:               Optional[str]  = Field(None, example="451686")
    age:                     int            = Field(..., ge=18, le=70,  example=35)
    anciennete:              int            = Field(..., ge=0,  le=45,  example=8)
    perf_mean:               float          = Field(..., ge=10, le=20,  example=14.5)
    nb_sanctions:            int            = Field(..., ge=0,  le=3,   example=0)
    nb_formations:           int            = Field(..., ge=0,  le=50,  example=3)
    sexe:                    Literal["M", "F"]                          = Field(..., example="M")
    duree_poste:             int            = Field(..., ge=0,  le=45,  example=4)
    satisfaction:            int            = Field(..., ge=1,  le=5,   example=3)
    historique_changements:  int            = Field(..., ge=0,  le=20,  example=2)
    historique_promotions:   int            = Field(..., ge=0,  le=20,  example=1)

    @field_validator("anciennete")
    @classmethod
    def anciennete_vs_age(cls, v, info):
        age = info.data.get("age")
        if age and v > age - 18:
            raise ValueError(f"anciennete ({v}) ne peut pas dépasser age-18 ({age-18})")
        return v

    @field_validator("duree_poste")
    @classmethod
    def duree_vs_anciennete(cls, v, info):
        anc = info.data.get("anciennete")
        if anc is not None and v > anc:
            raise ValueError(f"duree_poste ({v}) ne peut pas dépasser anciennete ({anc})")
        return v

    model_config = {"json_schema_extra": {"example": {
        "matricule": "451686",
        "age": 35, "anciennete": 8, "perf_mean": 14.5,
        "nb_sanctions": 0, "nb_formations": 3, "sexe": "M",
        "duree_poste": 4, "satisfaction": 3,
        "historique_changements": 2, "historique_promotions": 1
    }}}


class BatchPredictionInput(BaseModel):
    """Liste d'agents pour prédiction en lot."""
    agents: list[AgentPredictionInput] = Field(..., min_length=1, max_length=500)


# ─────────────────────────────────────────────────────────────────────────────
# Schémas de sortie
# ─────────────────────────────────────────────────────────────────────────────

class AgentPredictionResult(BaseModel):
    """Résultat de prédiction pour un agent."""
    matricule:       str
    departure_proba: float = Field(..., ge=0, le=1)
    departure_risk:  RiskLevel
    departure_flag:  int   = Field(..., ge=0, le=1)
    risk_color:      str
    threshold_used:  float
    features:        Optional[dict] = None


class BatchPredictionResult(BaseModel):
    """Résultats de prédiction pour un lot d'agents."""
    total:          int
    flagged:        int
    results:        list[AgentPredictionResult]
    risk_summary:   dict[str, int]   # {"Low": 45, "Medium": 12, ...}
    model_info:     dict


class ModelInfoResponse(BaseModel):
    """Informations sur le modèle ML déployé."""
    model_name:    str
    test_pr_auc:   float
    test_roc_auc:  float
    threshold:     float
    train_date:    str
    dataset_size:  int
    departure_rate: float
    status:        str = "loaded"
