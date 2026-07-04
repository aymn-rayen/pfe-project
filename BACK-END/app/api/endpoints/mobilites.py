from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session
from typing import List
from app.database import get_db_gpec, get_db_nova
from app import models, crud, schemas
from pydantic import BaseModel
from datetime import date

router = APIRouter()

@router.post("/voeux", response_model=schemas.VoeuMobiliteOut)
def create_voeu(voeu: schemas.VoeuMobiliteCreate, db: Session = Depends(get_db_gpec)):
    # Vérifier si déjà existant
    db_voeu = db.query(models.GpecVoeuMobilite).filter(
        models.GpecVoeuMobilite.matricule == voeu.matricule,
        models.GpecVoeuMobilite.code_poste == voeu.code_poste
    ).first()
    if db_voeu:
        raise HTTPException(status_code=400, detail="Voeu déjà enregistré pour cet agent et ce poste.")
    
    return crud.create_voeu_mobilite(db, voeu)

@router.get("/voeux", response_model=List[schemas.VoeuMobiliteOut])
def get_voeux(db_gpec: Session = Depends(get_db_gpec), db_nova: Session = Depends(get_db_nova)):
    return crud.get_all_voeux(db_gpec, db_nova)

@router.put("/voeux/{voeu_id}", response_model=schemas.VoeuMobiliteOut)
def update_voeu(voeu_id: int, voeu_update: schemas.VoeuMobiliteBase, db: Session = Depends(get_db_gpec)):
    db_voeu = db.query(models.GpecVoeuMobilite).filter(models.GpecVoeuMobilite.id == voeu_id).first()
    if not db_voeu:
        raise HTTPException(status_code=404, detail="Voeu non trouvé")
    
    db_voeu.statut = voeu_update.statut
    db.commit()
    db.refresh(db_voeu)
    return db_voeu

@router.post("/valider/{voeu_id}", response_model=schemas.HistoriqueMobiliteOut)
def valider_mobilite(voeu_id: int, db_gpec: Session = Depends(get_db_gpec), db_nova: Session = Depends(get_db_nova)):
    try:
        return crud.valider_mobilite(db_gpec, db_nova, voeu_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.post("/refuser/{voeu_id}", response_model=schemas.VoeuMobiliteOut)
def refuser_mobilite(voeu_id: int, db_gpec: Session = Depends(get_db_gpec)):
    try:
        return crud.refuser_mobilite(db_gpec, voeu_id)
    except ValueError as e:
        raise HTTPException(status_code=404, detail=str(e))
    except Exception as e:
        raise HTTPException(status_code=500, detail=str(e))

@router.get("/historique", response_model=List[schemas.HistoriqueMobiliteOut])
def get_historique(db_gpec: Session = Depends(get_db_gpec)):
    return crud.get_historique_mobilites(db_gpec)

@router.delete("/historique/{id}")
def delete_historique(id: int, db: Session = Depends(get_db_gpec)):
    historique = db.query(models.GpecHistoriqueMobilite).filter(models.GpecHistoriqueMobilite.id == id).first()
    if not historique:
        raise HTTPException(status_code=404, detail="Historique introuvable")
    db.delete(historique)
    db.commit()
    return {"message": "Historique supprimé avec succès"}
