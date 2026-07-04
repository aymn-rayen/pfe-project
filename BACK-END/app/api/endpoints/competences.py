from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.orm import Session
from typing import List
from app import crud, schemas
from app.database import get_db_gpec

router = APIRouter()

@router.post("/", response_model=schemas.Competence)
def create_competence(competence: schemas.CompetenceCreate, db: Session = Depends(get_db_gpec)):
    """Ajoute une compétence dans le référentiel GPEC"""
    try:
        return crud.create_competence(db=db, competence=competence)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la création de la compétence")


@router.get("/", response_model=List[schemas.Competence])
def read_competences(db: Session = Depends(get_db_gpec)):
    """Liste toutes les compétences disponibles"""
    return crud.get_competences(db)

@router.put("/{comp_code}", response_model=schemas.Competence)
def update_competence(comp_code: str, comp_data: schemas.CompetenceUpdate, db: Session = Depends(get_db_gpec)):
    """Met à jour une compétence"""
    try:
        db_comp = crud.update_competence(db=db, comp_code=comp_code, comp_data=comp_data)
        if not db_comp:
            raise HTTPException(status_code=404, detail="Compétence non trouvée")
        return db_comp
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la mise à jour de la compétence")


@router.delete("/{comp_code}")
def delete_competence(comp_code: str, db: Session = Depends(get_db_gpec)):
    """Supprime une compétence"""
    try:
        success = crud.delete_competence(db=db, comp_code=comp_code)
        if not success:
            raise HTTPException(status_code=404, detail="Compétence non trouvée")
        return {"status": "success", "message": "Compétence supprimée"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la suppression de la compétence")


@router.post("/categories/", response_model=schemas.Categorie)
def create_categorie(categorie: schemas.CategorieCreate, db: Session = Depends(get_db_gpec)):
    """Ajoute une catégorie de compétences"""
    try:
        return crud.create_categorie(db=db, categorie=categorie)
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la création de la catégorie")


@router.get("/categories/", response_model=List[schemas.Categorie])
def read_categories(db: Session = Depends(get_db_gpec)):
    """Liste toutes les catégories"""
    return crud.get_categories(db)

@router.put("/categories/{cat_id}", response_model=schemas.Categorie)
def update_categorie(cat_id: int, cat_data: schemas.CategorieUpdate, db: Session = Depends(get_db_gpec)):
    """Met à jour une catégorie"""
    try:
        db_cat = crud.update_categorie(db=db, cat_id=cat_id, cat_data=cat_data)
        if not db_cat:
            raise HTTPException(status_code=404, detail="Catégorie non trouvée")
        return db_cat
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la mise à jour de la catégorie")


@router.delete("/categories/{cat_id}")
def delete_categorie(cat_id: int, db: Session = Depends(get_db_gpec)):
    """Supprime une catégorie"""
    try:
        success = crud.delete_categorie(db=db, cat_id=cat_id)
        if not success:
            raise HTTPException(status_code=404, detail="Catégorie non trouvée")
        return {"status": "success", "message": "Catégorie supprimée"}
    except Exception as e:
        raise HTTPException(status_code=500, detail="Erreur interne lors de la suppression de la catégorie")

