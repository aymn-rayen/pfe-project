from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas, database
from app.services import recommendation_service

router = APIRouter()

@router.get("/recommend/{matricule}")
def recommend_formations_endpoint(matricule: str, db: Session = Depends(database.get_db_gpec)):
    """
    Retourne les recommandations de formation basées sur les écarts de compétences.
    """
    return recommendation_service.get_recommendations_for_agent(db, matricule)

@router.get("/recommend_adhoc")
def recommend_adhoc_endpoint(query: str):
    """
    Retourne les recommandations pour une lacune saisie manuellement.
    """
    if not query:
        return []
    return recommendation_service.nlp_engine.find_matches(query)

@router.get("/", response_model=List[schemas.PlanDeveloppement])
def read_plans(db_gpec: Session = Depends(database.get_db_gpec), db_nova: Session = Depends(database.get_db_nova)):
    return crud.get_plans_developpement(db_gpec, db_nova)

@router.post("/", response_model=schemas.PlanDeveloppement)
def create_plan(plan: schemas.PlanDeveloppementCreate, db: Session = Depends(database.get_db_gpec)):
    return crud.create_plan_developpement(db, plan)

@router.put("/{plan_id}", response_model=schemas.PlanDeveloppement)
def update_plan(plan_id: int, plan: schemas.PlanDeveloppementUpdate, db: Session = Depends(database.get_db_gpec)):
    db_plan = crud.update_plan_developpement(db, plan_id, plan)
    if not db_plan:
        raise HTTPException(status_code=404, detail="Plan de développement introuvable")
    return db_plan

@router.delete("/{plan_id}")
def delete_plan(plan_id: int, db: Session = Depends(database.get_db_gpec)):
    success = crud.delete_plan_developpement(db, plan_id)
    if not success:
        raise HTTPException(status_code=404, detail="Plan de développement introuvable")
    return {"message": "Plan supprimé avec succès"}
