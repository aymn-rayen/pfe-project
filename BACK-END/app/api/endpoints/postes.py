from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas, models
from app.database import get_db_gpec, get_db_nova

router = APIRouter()

@router.get("/")
def list_emplois(
    q: str = None, 
    skip: int = 0,
    limit: int = 20,
    db_nova: Session = Depends(get_db_nova),
    db_gpec: Session = Depends(get_db_gpec)
):
    """Liste les emplois (NOVA-RH) avec pagination et recherche"""
    emplois = crud.get_emplois(db_nova, search=q, skip=skip, limit=limit)
    total = crud.count_emplois(db_nova, search=q)
    
    if not emplois:
        return {"items": [], "total": total}
        
    codes = [e.codeemplois for e in emplois]
    from sqlalchemy import func
    counts = db_gpec.query(
        models.GpecCompetenceRequise.codeemplois, 
        func.count(models.GpecCompetenceRequise.id).label('count')
    ).filter(models.GpecCompetenceRequise.codeemplois.in_(codes)).group_by(models.GpecCompetenceRequise.codeemplois).all()
    
    counts_map = {c.codeemplois: c.count for c in counts}
    
    for e in emplois:
        e.nb_competences_requises = counts_map.get(e.codeemplois, 0)
        
    return {"items": emplois, "total": total}


@router.post("/{codeemplois}/competences/bulk")
def bulk_save_job_skills(codeemplois: str, data: schemas.CompetenceRequiseBulkSave, db: Session = Depends(get_db_gpec)):
    """Sauvegarde massive des compétences d'un poste (Full Sync)"""
    success = crud.bulk_upsert_competences_requises(db, codeemplois, data.skills)
    if not success:
        raise HTTPException(status_code=500, detail="Error during bulk update")
    return {"status": "success", "message": "Compétences mises à jour"}


@router.post("/vacants/", response_model=schemas.PosteVacant)
def create_vacant_post(poste_data: schemas.PosteVacantCreate, db: Session = Depends(get_db_gpec)):
    """Crée un poste vacant avec ses exigences"""
    try:
        return crud.create_poste_vacant(db=db, poste_data=poste_data)
    except Exception as e:
        print(f"DEBUG ERROR: {str(e)}")
        raise HTTPException(status_code=500, detail=f"Erreur DB: {str(e)}")


@router.get("/vacants/", response_model=List[dict])
def list_vacant_posts(db: Session = Depends(get_db_gpec), db_nova: Session = Depends(get_db_nova)):
    """Liste tous les postes vacants enrichis avec infos NOVA-RH et conditions GPEC"""
    vacants = crud.get_postes_vacants(db)
    conditions = crud.get_conditions_poste(db)
    conditions_map = {c.code_poste: c for c in conditions}

    result = []
    for pv in vacants:
        emploi = db_nova.query(models.TRefEmplois).filter(
            models.TRefEmplois.codeemplois == pv.codeemplois
        ).first()
        cond = conditions_map.get(pv.codeemplois)

        # Compétences requises
        comp_requises = db.query(models.GpecCompetenceRequise).filter(
            models.GpecCompetenceRequise.codeemplois == pv.codeemplois
        ).all()

        result.append({
            "id": pv.id,
            "codeemplois": pv.codeemplois,
            "date_publication": pv.date_publication,
            "est_actif": pv.est_actif,
            "statut": pv.statut,
            "libellelongemplois": emploi.libellelongemplois if emploi else None,
            "libellecourtemplois": emploi.libellecourtemplois if emploi else None,
            "chef_dep_div": emploi.chef_dep_div if emploi else False,
            "a_conditions": cond is not None,
            "anciennete": cond.anciennete if cond else None,
            "age_max": cond.age_max if cond else None,
            "classements": [c.classement for c in cond.classements] if cond else [],
            "nb_competences_requises": len(comp_requises),
            "competences_requises": [
                {
                    "competence_id": cr.competence_id,
                    "niveau_requis": cr.niveau_requis,
                    "libelle": cr.competence.libelle if cr.competence else None
                } for cr in comp_requises
            ],
        })
    return result

# --- Gestion des Compétences Requises ---

@router.get("/{codeemplois}/competences", response_model=List[schemas.CompetenceRequiseOut])
def get_job_requirements(codeemplois: str, db: Session = Depends(get_db_gpec)):
    """Récupère les compétences requises pour un poste spécifique"""
    return crud.get_competences_par_poste(db, codeemplois)

@router.post("/{codeemplois}/competences", response_model=schemas.CompetenceRequiseOut)
def add_job_requirement(codeemplois: str, req_data: schemas.CompetenceRequiseJobCreate, db: Session = Depends(get_db_gpec)):
    """Ajoute une compétence requise à un emploi"""
    try:
        return crud.create_competence_requise(db, codeemplois, req_data.competence_id, req_data.niveau_requis)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de l'ajout de la compétence requise")


@router.delete("/{codeemplois}/competences/{req_id}")
def remove_job_requirement(req_id: int, db: Session = Depends(get_db_gpec)):
    """Supprime une compétence requise d'un emploi"""
    try:
        if not crud.delete_competence_requise(db, req_id):
            raise HTTPException(status_code=404, detail="Exigence non trouvée")
        return {"status": "success", "message": "Compétence requise supprimée"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la suppression de l'exigence")


@router.patch("/vacants/{id}/statut")
def update_vacant_statut(id: int, data: schemas.PosteVacantUpdate, db: Session = Depends(get_db_gpec)):
    """Met à jour le statut d'un poste vacant (OUVERT, EN_COURS, CLOTURE, POURVU)"""
    poste = db.query(models.GpecPosteVacant).filter(models.GpecPosteVacant.id == id).first()
    if not poste:
        raise HTTPException(status_code=404, detail="Poste vacant non trouvé")
    if data.statut is not None:
        valid_statuts = ["OUVERT", "EN_COURS", "CLOTURE", "POURVU"]
        if data.statut.upper() not in valid_statuts:
            raise HTTPException(status_code=400, detail=f"Statut invalide. Valeurs acceptées : {valid_statuts}")
        poste.statut = data.statut.upper()
    if data.est_actif is not None:
        poste.est_actif = data.est_actif
    db.commit()
    db.refresh(poste)
    return {"status": "success", "id": poste.id, "statut": poste.statut}

@router.put("/vacants/{id}/fermer")
def fermer_poste(id: int, db: Session = Depends(get_db_gpec)):
    """Désactive un poste vacant"""
    try:
        poste = db.query(models.GpecPosteVacant).filter(models.GpecPosteVacant.id == id).first()
        if not poste:
            raise HTTPException(status_code=404, detail="Poste vacant non trouvé")
        poste.est_actif = False
        poste.statut = "CLOTURE"
        db.commit()
        return {"status": "success", "message": "Poste vacant fermé (désactivé)"}
    except Exception as e:
        db.rollback()
        raise HTTPException(status_code=500, detail="Erreur interne lors de la fermeture du poste vacant")

# --- Gestion des Conditions de Poste ---

@router.get("/conditions/")
def list_conditions(skip: int = 0, limit: int = 20, db: Session = Depends(get_db_gpec)):
    """Liste les conditions de poste avec pagination"""
    items = crud.get_conditions_poste(db, skip=skip, limit=limit)
    total = crud.count_conditions_poste(db)
    # Conversion explicite vers le schéma pour formater les classements/diplômes
    from app.schemas import ConditionPoste
    formatted_items = [ConditionPoste.from_orm(item) for item in items]
    return {"items": formatted_items, "total": total}

@router.post("/conditions/", response_model=schemas.ConditionPoste)
def create_condition(
    condition: schemas.ConditionPosteCreate, 
    db: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Crée une nouvelle condition de poste (âge, ancienneté, diplôme...)"""
    try:
        return crud.create_condition_poste(db, db_nova, condition)
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur lors de la création de la condition de poste")


@router.put("/conditions/{cond_id}", response_model=schemas.ConditionPoste)
def update_condition(
    cond_id: int, 
    condition: schemas.ConditionPosteCreate, 
    db: Session = Depends(get_db_gpec),
    db_nova: Session = Depends(get_db_nova)
):
    """Met à jour une condition de poste existante"""
    try:
        updated = crud.update_condition_poste(db, db_nova, cond_id, condition)
        if not updated:
            raise HTTPException(status_code=404, detail="Condition non trouvée")
        return updated
    except ValueError as ve:
        raise HTTPException(status_code=400, detail=str(ve))
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur lors de la mise à jour de la condition")

@router.delete("/conditions/{cond_id}")
def delete_condition(cond_id: int, db: Session = Depends(get_db_gpec)):
    """Supprime une condition de poste"""
    try:
        if not crud.delete_condition_poste(db, cond_id):
            raise HTTPException(status_code=404, detail="Condition non trouvée")
        return {"status": "success", "message": "Condition de poste supprimée"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur lors de la suppression de la condition de poste")

# --- Gestion des Diplômes ---

@router.get("/diplomes/all", response_model=List[schemas.DiplomeOut])
def list_diplomes(db: Session = Depends(get_db_gpec)):
    """Liste tous les diplômes définis dans la GPEC"""
    return crud.get_diplomes(db)

# --- Gestion des Sanctions de Référence ---

@router.get("/sanctions/ref", response_model=List[schemas.RefEventCarriereOut])
def list_ref_sanctions(db_nova: Session = Depends(get_db_nova)):
    """Liste tous les événements considérés comme des sanctions (type X, Y) depuis NOVA-RH"""
    return crud.get_ref_sanction_events(db_nova)
