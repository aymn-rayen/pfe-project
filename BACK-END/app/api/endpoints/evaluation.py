from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas, models
from app.database import get_db_gpec, get_db_nova

router = APIRouter()

@router.get("/")
def read_evaluations(
    skip: int = 0, 
    limit: int = 20, 
    db_gpec: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Liste les fiches d'évaluation enrichies avec les noms/prénoms des agents"""
    items = crud.get_evaluations(db_gpec, skip=skip, limit=limit)
    total = crud.count_evaluations(db_gpec)
    
    # Enrichissement avec les noms des agents (Cross-DB)
    enriched_items = []
    for item in items:
        agent = crud.get_agent_by_matricule(db_nova, item.matricule)
        # On ajoute dynamiquement l'objet agent pour que le schéma puisse le lire
        item.agent = agent
        enriched_items.append(item)
        
    return {"items": enriched_items, "total": total}

@router.get("/{eval_id}", response_model=schemas.Evaluation)
def read_evaluation(eval_id: int, db: Session = Depends(get_db_gpec)):
    """Récupère une évaluation par ID"""
    db_eval = crud.get_evaluation_by_id(db, eval_id)
    if not db_eval:
        raise HTTPException(status_code=404, detail="Évaluation non trouvée")
    return db_eval

@router.get("/agent/{matricule}", response_model=List[schemas.EvaluationListOut])
def read_agent_evaluations(
    matricule: str, 
    db_gpec: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Liste toutes les évaluations d'un agent spécifique avec enrichissement d'identité"""
    items = crud.get_evaluations_by_agent(db_gpec, matricule)
    agent = crud.get_agent_by_matricule(db_nova, matricule)
    
    enriched_items = []
    for item in items:
        item.agent = agent
        enriched_items.append(item)
    return enriched_items

@router.post("/", response_model=schemas.Evaluation)
def create_evaluation(
    eval_data: schemas.EvaluationCreate, 
    db_gpec: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Crée une fiche d'évaluation et enregistre les notes"""
    if not eval_data.date_eval:
        raise HTTPException(status_code=400, detail="La date de l'évaluation est obligatoire")

    # Nous enlevons la restriction pour permettre de tester plusieurs créations d'évaluations le même jour.
    
    try:
        return crud.create_evaluation(db_gpec=db_gpec, db_nova=db_nova, eval_data=eval_data)
    except ValueError as ve:
        raise HTTPException(status_code=404, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la création de l'évaluation")

@router.post("/{eval_id}/calculer-ecarts")
def calculate_gaps(
    eval_id: int, 
    db_gpec: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Calcule et enregistre les écarts (Skill Gap) en base pour une évaluation donnée"""
    try:
        ecarts = crud.calculate_skill_gap(db_gpec=db_gpec, db_nova=db_nova, eval_id=eval_id)
        # On ne bloque plus l'interface si l'écart est vide, on laisse passer
        return {"status": "success", "message": f"{len(ecarts)} écarts calculés et enregistrés"}
    except Exception as e:
        import traceback
        traceback.print_exc()
        raise HTTPException(status_code=500, detail=f"Erreur interne lors du calcul des écarts: {str(e)}")



@router.get("/{eval_id}/ecarts", response_model=List[schemas.EcartOut])
def get_gaps(eval_id: int, db: Session = Depends(get_db_gpec)):
    """Récupère les écarts déjà calculés pour une évaluation par son ID"""
    return db.query(models.GpecEcart).filter(models.GpecEcart.evaluation_id == eval_id).all()

@router.put("/{eval_id}", response_model=schemas.Evaluation)
def update_evaluation(eval_id: int, eval_data: schemas.EvaluationUpdate, db: Session = Depends(get_db_gpec)):
    """Met à jour une évaluation et éventuellement ses détails"""
    try:
        db_eval = crud.update_evaluation(db=db, eval_id=eval_id, eval_data=eval_data)
        if not db_eval:
            raise HTTPException(status_code=404, detail="Évaluation non trouvée")
        return db_eval
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la mise à jour de l'évaluation")

@router.delete("/{eval_id}")
def delete_evaluation(eval_id: int, db: Session = Depends(get_db_gpec)):
    """Supprime une fiche d'évaluation et ses détails"""
    try:
        success = crud.delete_evaluation(db=db, eval_id=eval_id)
        if not success:
            raise HTTPException(status_code=404, detail="Évaluation non trouvée")
        return {"status": "success", "message": "Évaluation et ses détails supprimés"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la suppression de l'évaluation")
