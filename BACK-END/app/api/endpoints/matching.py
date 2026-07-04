from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List, Any
from app import crud, schemas
from app.database import get_db_gpec, get_db_nova

router = APIRouter()

# =========================================================================
# SUCCESSION (Routes originales - version verions2)
# =========================================================================

@router.get("/succession/plan", response_model=List[Any])
def get_succession_plan(db_gpec: Session = Depends(get_db_gpec)):
    """
    La notion de poste critique a été supprimée du système.
    Cet endpoint retourne une liste vide.
    """
    return []

@router.get("/succession/plan/{code_poste}", response_model=List[Any])
def get_succession_details(code_poste: str, db_gpec: Session = Depends(get_db_gpec), db_nova: Session = Depends(get_db_nova)):
    """
    Calcule à la volée les successeurs d'un poste spécifique (Lazy loading)
    """
    try:
        # Optimisation : On limite à 20 successeurs potentiels pour accélérer le calcul
        candidates = crud.get_eligible_agents(db_gpec, db_nova, code_poste, limit=20)
        
        successeurs = []
        for c in candidates:
            score = c['score_global']
            if score >= 75:
                niveau = "Prêt maintenant"
            elif score >= 50:
                niveau = "Dans 1 an"
            else:
                niveau = "Dans 3 ans"
            
            successeurs.append({
                "matricule": c['matricule'],
                "nom": f"{c['nom']} {c['prenom']}",
                "niveau": niveau,
                "score": score
            })
        return successeurs
    except Exception as e:
        # En cas d'erreur spécifique (pas de compétences ou autres)
        return []

# =========================================================================
# MATCHING DIRECT (Poste -> Agents) - Route originale
# =========================================================================

@router.get("/{code_poste}", response_model=List[schemas.AgentMatchingOut])
def matching(code_poste: str,
             limit: int = None,
             db_gpec: Session = Depends(get_db_gpec),
             db_nova: Session = Depends(get_db_nova)):
    """
    Calcule l'éligibilité des agents pour un poste donné en fonction des conditions.
    Phase 1 : Filtrage RH (âge, ancienneté, diplôme, sanctions)
    Phase 2 : Scoring hybride (Weighted Score ≥ 60% → classement par Cosine Similarity)
    """
    try:
        return crud.get_eligible_agents(db_gpec, db_nova, code_poste, limit=limit)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur lors du matching: {str(e)}")


@router.get("/{code_poste}/debug", response_model=List[Any])
def matching_debug(code_poste: str,
                   db_gpec: Session = Depends(get_db_gpec),
                   db_nova: Session = Depends(get_db_nova)):
    """
    DIAGNOSTIC : Retourne les scores de TOUS les agents (sans filtrage).
    """
    try:
        return crud.get_matching_debug(db_gpec, db_nova, code_poste)
    except ValueError as e:
        raise HTTPException(status_code=400, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur diagnostic: {str(e)}")


# =========================================================================
# MATCHING INVERSE (Agent -> Postes) - Fonctionnalité PFE conservée
# =========================================================================

@router.get("/agent/{matricule}", response_model=List[schemas.PosteMatchingOut])
def matching_inverse(matricule: str, 
                     db_gpec: Session = Depends(get_db_gpec), 
                     db_nova: Session = Depends(get_db_nova)):
    """
    MATCHING INVERSE : Pour un agent, liste tous les postes compatibles.
    """
    try:
        return crud.get_eligible_postes(db_gpec, db_nova, matricule)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=f"Erreur matching inverse: {str(e)}")


# =========================================================================
# VOEUX DE MOBILITE - Fonctionnalité PFE conservée
# =========================================================================

@router.get("/voeux/all", response_model=List[schemas.VoeuMobiliteOut])
def get_all_voeux(db_gpec: Session = Depends(get_db_gpec), db_nova: Session = Depends(get_db_nova)):
    """Liste tous les voeux de mobilité formulés par les agents"""
    return crud.get_all_voeux(db_gpec, db_nova)

@router.post("/voeux", response_model=schemas.VoeuMobiliteOut)
def create_voeu(voeu: schemas.VoeuMobiliteCreate, db: Session = Depends(get_db_gpec)):
    """Enregistre un nouveau voeu de mobilité"""
    try:
        return crud.create_voeu_mobilite(db, voeu)
    except Exception as e:
        raise HTTPException(status_code=400, detail=f"Erreur lors de l'enregistrement du voeu: {str(e)}")

@router.get("/voeux/{matricule}", response_model=List[schemas.VoeuMobiliteOut])
def get_agent_voeux(matricule: str, db: Session = Depends(get_db_gpec)):
    """Liste les voeux d'un agent spécifique"""
    return crud.get_voeux_by_agent(db, matricule)
