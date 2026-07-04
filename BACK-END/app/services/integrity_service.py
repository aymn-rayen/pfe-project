from sqlalchemy.orm import Session
from sqlalchemy import select, func
from app import models
from typing import List, Dict, Any

class IntegrityService:
    @staticmethod
    def get_orphan_report(db_nova: Session, db_gpec: Session) -> Dict[str, Any]:
        """
        Génère un rapport sur les données orphelines entre GPEC et NOVA-RH.
        """
        # 1. Recherche des agents orphelins (dans GPEC mais plus dans NOVA)
        # On récupère tous les matricules distincts présents dans les tables GPEC
        eval_matricules = db_gpec.query(models.GpecEvaluation.matricule).distinct().all()
        plan_matricules = db_gpec.query(models.GpecPlanDeveloppement.matricule).distinct().all()
        voeu_matricules = db_gpec.query(models.GpecVoeuMobilite.matricule).distinct().all()
        
        all_gpec_matricules = {m[0] for m in (eval_matricules + plan_matricules + voeu_matricules) if m[0]}
        
        # On vérifie leur existence dans NOVA
        existing_matricules = {
            m[0] for m in db_nova.query(models.GaAgent.matricule)
            .filter(models.GaAgent.matricule.in_(list(all_gpec_matricules)))
            .all()
        }
        
        orphan_matricules = all_gpec_matricules - existing_matricules
        
        # 2. Recherche des codes emplois orphelins
        req_postes = db_gpec.query(models.GpecCompetenceRequise.codeemplois).distinct().all()
        cond_postes = db_gpec.query(models.GpecConditionPoste.code_poste).distinct().all()
        vacant_postes = db_gpec.query(models.GpecPosteVacant.codeemplois).distinct().all()
        
        all_gpec_postes = {p[0] for p in (req_postes + cond_postes + vacant_postes) if p[0]}
        
        existing_postes = {
            p[0] for p in db_nova.query(models.TRefEmplois.codeemplois)
            .filter(models.TRefEmplois.codeemplois.in_(list(all_gpec_postes)))
            .all()
        }
        
        orphan_postes = all_gpec_postes - existing_postes
        
        return {
            "summary": {
                "orphan_agents_count": len(orphan_matricules),
                "orphan_postes_count": len(orphan_postes),
                "status": "ANOMALY_FOUND" if (orphan_matricules or orphan_postes) else "HEALTHY"
            },
            "details": {
                "orphan_matricules": list(orphan_matricules),
                "orphan_postes": list(orphan_postes)
            }
        }

    @staticmethod
    def cleanup_orphans(db_gpec: Session, orphan_matricules: List[str]):
        """
        Exemple de remédiation : marquer les données comme historiques 
        au lieu de les supprimer brutalement.
        """
        # Pour les évaluations, on pourrait ajouter un préfixe au matricule ou un flag
        # Ici on montre le principe
        pass

    @staticmethod
    def migrate_job_code(db_gpec: Session, old_code: str, new_code: str):
        """
        Permet de mettre à jour les références GPEC en cas de changement de code dans NOVA-RH.
        """
        # Update GpecCompetenceRequise
        db_gpec.query(models.GpecCompetenceRequise).filter(
            models.GpecCompetenceRequise.codeemplois == old_code
        ).update({models.GpecCompetenceRequise.codeemplois: new_code})
        
        # Update GpecConditionPoste
        db_gpec.query(models.GpecConditionPoste).filter(
            models.GpecConditionPoste.code_poste == old_code
        ).update({models.GpecConditionPoste.code_poste: new_code})
        
        db_gpec.commit()
