from fastapi import APIRouter, Depends, HTTPException
from typing import List
from sqlalchemy.orm import Session
from app import crud, schemas, models
from app.database import get_db_nova, get_db_gpec

router = APIRouter()

@router.get("/", response_model=List[schemas.AgentListOut])
def read_agents(q: str = None, db: Session = Depends(get_db_nova)):
    """Liste les agents avec sécurité sur les dates et limite de performance"""
    from datetime import date
    max_date = date(2100, 12, 31)
    
    query = db.query(models.GaAgent)

    if q:
        search_filter = f"%{q}%"
        query = query.filter(
            (models.GaAgent.matricule.ilike(search_filter)) |
            (models.GaAgent.nom.ilike(search_filter)) |
            (models.GaAgent.prenom.ilike(search_filter)) |
            (models.GaAgent.libelleemploi.ilike(search_filter))
        )

    return query.limit(200).all() # On limite à 200 pour l'affichage fluide

@router.get("/stats")
def get_agents_stats(db: Session = Depends(get_db_nova)):
    """Retourne le nombre total d'agents (utile pour le Dashboard)"""
    return crud.get_dashboard_stats(db)

@router.get("/stats/global")
def get_global_stats(db_nova: Session = Depends(get_db_nova), db_gpec: Session = Depends(get_db_gpec)):
    """Retourne les statistiques consolidées réelles sur les 73 000+ agents."""
    return crud.get_global_dashboard_stats(db_nova, db_gpec)

@router.get("/{matricule}", response_model=schemas.AgentOut)
def read_agent(matricule: str, db: Session = Depends(get_db_nova)):
    """Récupère un agent depuis la BDD NOVA-RH"""
    db_agent = crud.get_agent_by_matricule(db, matricule)
    if db_agent is None:
        raise HTTPException(status_code=404, detail="Agent non trouvé dans NOVA-RH")
    return db_agent

@router.get("/{matricule}/formations", response_model=List[schemas.FormationSuivieOut])
def read_agent_formations(matricule: str, db: Session = Depends(get_db_nova)):
    """Récupère l'historique des formations d'un agent depuis NOVA-RH"""
    formations = crud.get_formations_by_agent(db, matricule)
    return formations
