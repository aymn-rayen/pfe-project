from sqlalchemy.orm import Session, selectinload, joinedload, with_loader_criteria
import math
from typing import List
from datetime import date
from app import models, schemas


# LECTURE DEPUIS NOVA-RH (Base 'gpec')
def get_agent_by_matricule(db: Session, matricule: str):
    """Récupère les informations d'un agent"""
    return db.query(models.GaAgent).filter(
        models.GaAgent.matricule == matricule
    ).first()


from sqlalchemy import cast, Integer, or_

def get_agents(db: Session, search: str = None):
    """Liste les agents avec sécurité sur les dates et limite de performance"""
    from datetime import date
    max_date = date(2100, 12, 31)
    
    query = db.query(models.GaAgent).filter(
        (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date),
        (models.GaAgent.date_recrutement == None) | (models.GaAgent.date_recrutement <= max_date)
    )

    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            (models.GaAgent.matricule.ilike(search_filter)) |
            (models.GaAgent.nom.ilike(search_filter)) |
            (models.GaAgent.prenom.ilike(search_filter)) |
            (models.GaAgent.libelleemploi.ilike(search_filter))
        )

    return query.limit(200).all()

from sqlalchemy import func

def get_dashboard_stats(db: Session):
    # Keep for backward compatibility if needed, though we will use the global one
    from datetime import date
    max_date = date(2100, 12, 31)
    return {
        "total_agents": db.query(models.GaAgent).filter(
            (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date)
        ).count(),
        "derniere_maj": date.today()
    }

def get_global_dashboard_stats(db_nova: Session, db_gpec: Session):
    """Calcul ultra-rapide des statistiques sur l'ensemble des données (73k+ agents)"""
    from datetime import date
    max_date = date(2100, 12, 31)
    
    # 1. Total Agents
    total_agents = db_nova.query(models.GaAgent).filter(
        (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date)
    ).count()

    # 2. Total Évaluations et Couverture Unique
    total_evals = db_gpec.query(models.GpecEvaluation).count()
    agents_evaluees = db_gpec.query(models.GpecEvaluation.matricule).distinct().count()

    # 3. Répartition Linguistique (Remplace le GSP)
    langue_counts = db_nova.query(models.GaLangueMaitrisee.langue, func.count(models.GaLangueMaitrisee.agent_id)).group_by(models.GaLangueMaitrisee.langue).all()
    
    # Consolidation et tri
    langue_map = {}
    for langue, count in langue_counts:
        key = langue if langue else 'Non spécifié'
        langue_map[key] = langue_map.get(key, 0) + count
        
    language_distribution = [{"langue": k, "count": v} for k, v in langue_map.items()]
    language_distribution.sort(key=lambda x: x["count"], reverse=True)

    # 4. Écarts Totaux
    total_gaps_sum_query = db_gpec.query(func.sum(models.GpecEcart.ecart)).filter(models.GpecEcart.ecart < 0).scalar()
    total_gaps_sum = abs(int(total_gaps_sum_query)) if total_gaps_sum_query else 0

    # 5. Age Distribution
    ages = db_nova.query(models.GaAgent.date_naissance).filter(
        models.GaAgent.date_naissance != None,
        models.GaAgent.date_naissance <= max_date
    ).all()
    
    current_year = date.today().year
    brackets = {
        'Moins de 25': 0,
        '25 - 34 ans': 0,
        '35 - 44 ans': 0,
        '45 - 54 ans': 0,
        '55 ans et plus': 0
    }
    for (dob,) in ages:
        age = current_year - dob.year
        if age < 25: brackets['Moins de 25'] += 1
        elif age < 35: brackets['25 - 34 ans'] += 1
        elif age < 45: brackets['35 - 44 ans'] += 1
        elif age < 55: brackets['45 - 54 ans'] += 1
        else: brackets['55 ans et plus'] += 1
        
    age_distribution = [{"name": k, "value": v} for k, v in brackets.items()]

    return {
        "total_agents": total_agents,
        "total_evaluations": total_evals,
        "agents_evaluees": agents_evaluees,
        "age_distribution": age_distribution,
        "language_distribution": language_distribution,
        "total_gaps": total_gaps_sum,
        "derniere_maj": date.today()
    }

def get_formations_by_agent(db: Session, matricule: str):
    """Historique des formations d'un agent"""
    return db.query(models.GaFormationSuivie).filter(
        models.GaFormationSuivie.matricule == matricule
    ).all()


# GESTION DES COMPETENCES (BDD GPEC)

def create_competence(db: Session, competence: schemas.CompetenceCreate):
    try:
        db_comp = models.GpecCompetence(
            code=competence.code,
            libelle=competence.libelle,
            categorie_id=competence.categorie_id
        )

        db.add(db_comp)
        db.commit()
        db.refresh(db_comp)

        return db_comp
    except Exception as e:
        db.rollback()
        raise e


def get_competences(db: Session):
    from sqlalchemy.orm import joinedload
    return db.query(models.GpecCompetence).options(
        joinedload(models.GpecCompetence.categorie)
    ).all()


def update_competence(db: Session, comp_code: str, comp_data: schemas.CompetenceUpdate):
    try:
        db_comp = db.query(models.GpecCompetence).filter(models.GpecCompetence.code == comp_code).first()
        if not db_comp:
            return None
        
        update_data = comp_data.dict(exclude_unset=True)
        for key, value in update_data.items():
            setattr(db_comp, key, value)
        
        db.commit()
        db.refresh(db_comp)
        return db_comp
    except Exception as e:
        db.rollback()
        raise e


def delete_competence(db: Session, comp_code: str):
    try:
        db_comp = db.query(models.GpecCompetence).filter(models.GpecCompetence.code == comp_code).first()
        if not db_comp:
            return False
        
        db.delete(db_comp)
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        raise e


# GESTION DES CATEGORIES
def create_categorie(db: Session, categorie: schemas.CategorieCreate):
    try:
        db_cat = models.GpecCategorie(libelle=categorie.libelle)
        db.add(db_cat)
        db.commit()
        db.refresh(db_cat)
        return db_cat
    except Exception as e:
        db.rollback()
        raise e


def get_categories(db: Session):
    return db.query(models.GpecCategorie).all()


def update_categorie(db: Session, cat_id: int, cat_data: schemas.CategorieUpdate):
    try:
        db_cat = db.query(models.GpecCategorie).filter(models.GpecCategorie.id == cat_id).first()
        if not db_cat:
            return None
        
        update_data = cat_data.dict(exclude_unset=True)
        for key, value in update_data.items():
            setattr(db_cat, key, value)
        
        db.commit()
        db.refresh(db_cat)
        return db_cat
    except Exception as e:
        db.rollback()
        raise e


def delete_categorie(db: Session, cat_id: int):
    try:
        db_cat = db.query(models.GpecCategorie).filter(models.GpecCategorie.id == cat_id).first()
        if not db_cat:
            return False
        
        db.delete(db_cat)
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        raise e


# GESTION DES EVALUATIONS  
def create_evaluation(db_gpec: Session, db_nova: Session, eval_data: schemas.EvaluationCreate):
    """
    Création d'une évaluation + détails avec transaction atomique
    et validation de l'agent dans NOVA-RH
    """
    # Validation de l'existence de l'agent dans NOVA
    agent = get_agent_by_matricule(db_nova, eval_data.matricule)
    if not agent:
        raise ValueError(f"Agent avec matricule {eval_data.matricule} introuvable dans NOVA-RH")

    try:
        db_eval = models.GpecEvaluation(
            matricule=eval_data.matricule,
            date_eval=eval_data.date_eval,
            evaluateur=eval_data.evaluateur
        )

        db_gpec.add(db_eval)
        db_gpec.flush() # Flush permet d'avoir db_eval.id avant le commit de la transaction finale

        details = [
            models.GpecEvaluationDetail(
                evaluation_id=db_eval.id,
                competence_id=d.competence_id,
                niveau_obtenu=d.niveau_obtenu
            )
            for d in eval_data.details
        ]

        db_gpec.add_all(details)
        db_gpec.commit()
        db_gpec.refresh(db_eval)

        return db_eval
    except Exception as e:
        db_gpec.rollback()
        raise e


def get_evaluations(db: Session, skip: int = 0, limit: int = 100):
    """Liste les évaluations avec pagination, détails et écarts enrichis"""
    from sqlalchemy.orm import joinedload
    return db.query(models.GpecEvaluation).options(
        joinedload(models.GpecEvaluation.details).joinedload(models.GpecEvaluationDetail.competence),
        joinedload(models.GpecEvaluation.ecarts).joinedload(models.GpecEcart.competence)
    ).order_by(models.GpecEvaluation.date_eval.desc()).offset(skip).limit(limit).all()

def count_evaluations(db: Session):
    """Compte le nombre total d'évaluations"""
    return db.query(models.GpecEvaluation).count()

def update_evaluation(db: Session, eval_id: int, eval_data: schemas.EvaluationUpdate):
    try:
        db_eval = db.query(models.GpecEvaluation).filter(models.GpecEvaluation.id == eval_id).first()
        if not db_eval:
            return None
        
        update_data = eval_data.dict(exclude_unset=True, exclude={"details"})
        for key, value in update_data.items():
            setattr(db_eval, key, value)
        
        db.commit()
        db.refresh(db_eval)
        return db_eval
    except Exception as e:
        db.rollback()
        raise e

def get_evaluation_by_id(db: Session, eval_id: int):
    """Récupère une évaluation par son ID avec détails et écarts enrichis"""
    from sqlalchemy.orm import joinedload
    return db.query(models.GpecEvaluation).options(
        joinedload(models.GpecEvaluation.details).joinedload(models.GpecEvaluationDetail.competence),
        joinedload(models.GpecEvaluation.ecarts).joinedload(models.GpecEcart.competence)
    ).filter(models.GpecEvaluation.id == eval_id).first()

def get_evaluations_by_agent(db: Session, matricule: str):
    """Liste des évaluations d'un agent avec détails et écarts enrichis"""
    from sqlalchemy.orm import joinedload
    return db.query(models.GpecEvaluation).options(
        joinedload(models.GpecEvaluation.details).joinedload(models.GpecEvaluationDetail.competence),
        joinedload(models.GpecEvaluation.ecarts).joinedload(models.GpecEcart.competence)
    ).filter(
        models.GpecEvaluation.matricule == matricule
    ).order_by(models.GpecEvaluation.date_eval.desc()).all()


def delete_evaluation(db: Session, eval_id: int):
    try:
        db_eval = db.query(models.GpecEvaluation).filter(models.GpecEvaluation.id == eval_id).first()
        if not db_eval:
            return False
        
        # Supprimer d'abord les détails (cascade manuelle si nécessaire, mais SQLAlchemy peut le faire si configuré)
        db.query(models.GpecEvaluationDetail).filter(models.GpecEvaluationDetail.evaluation_id == eval_id).delete()
        
        db.delete(db_eval)
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        raise e


# =====================================================
# CALCUL DES ECARTS (SKILL GAP)
# =====================================================

def create_competence_requise(db: Session, codeemplois: str, competence_id: int, niveau_requis: int):
    """Définit ou met à jour une compétence requise pour un emploi (UPSERT)"""
    try:
        db_req = db.query(models.GpecCompetenceRequise).filter(
            models.GpecCompetenceRequise.codeemplois == codeemplois,
            models.GpecCompetenceRequise.competence_id == competence_id
        ).first()

        if db_req:
            db_req.niveau_requis = niveau_requis
        else:
            db_req = models.GpecCompetenceRequise(
                codeemplois=codeemplois,
                competence_id=competence_id,
                niveau_requis=niveau_requis
            )
            db.add(db_req)
        
        db.commit()
        db.refresh(db_req)
        return db_req
    except Exception as e:
        db.rollback()
        raise e

def get_competences_par_poste(db: Session, codeemplois: str):
    """Liste les compétences requises pour un poste"""
    return db.query(models.GpecCompetenceRequise).options(
        joinedload(models.GpecCompetenceRequise.competence)
    ).filter(
        models.GpecCompetenceRequise.codeemplois == codeemplois
    ).all()

def delete_competence_requise(db: Session, req_id: int):
    """Supprime une compétence requise"""
    try:
        db_req = db.query(models.GpecCompetenceRequise).filter(models.GpecCompetenceRequise.id == req_id).first()
        if db_req:
            db.delete(db_req)
            db.commit()
            return True
        return False
    except Exception as e:
        db.rollback()
        raise e

def bulk_upsert_competences_requises(db: Session, codeemplois: str, skills: List[schemas.CompetenceRequiseBulkUpdate]):
    """Gère la synchronisation complète des compétences requises (sync bulk)"""
    try:
        # Get existing requirements
        existing = {r.competence_id: r for r in db.query(models.GpecCompetenceRequise).filter(
            models.GpecCompetenceRequise.codeemplois == codeemplois
        ).all()}
        
        # 1. DELETE: Removed from the list or score <= 1
        valid_skills = [s for s in skills if s.niveau > 1]
        incoming_ids = {s.competence_id for s in valid_skills}
        
        for comp_id, db_req in existing.items():
            if comp_id not in incoming_ids:
                db.delete(db_req)
        
        # 2. UPSERT: Update or Insert valid skills
        for s in valid_skills:
            if s.competence_id in existing:
                # Update level
                existing[s.competence_id].niveau_requis = s.niveau
            else:
                # Insert new entry
                db_req = models.GpecCompetenceRequise(
                    codeemplois=codeemplois,
                    competence_id=s.competence_id,
                    niveau_requis=s.niveau
                )
                db.add(db_req)
        
        db.commit()
        return True
    except Exception as e:
        db.rollback()
        raise e

def calculate_skill_gap(db_gpec: Session, db_nova: Session, eval_id: int):
    """
    Calcul et PERSISTANCE des écarts entre
    compétences requises du poste de l'agent et ses résultats d'évaluation.
    Règle : ecart = niveau_obtenu - niveau_requis
    """
    try:
        # 1. Récupérer l'évaluation
        evaluation = db_gpec.query(models.GpecEvaluation).filter(
            models.GpecEvaluation.id == eval_id
        ).first()

        if not evaluation:
            return []
            
        matricule = evaluation.matricule

        # 2. Récupérer l'agent pour connaître son poste (NOVA-RH)
        agent = get_agent_by_matricule(db_nova, matricule)
        if not agent or not agent.emploi:
            return []

        if not agent.emploi:
            return []

        # 4. Récupérer les compétences requise du poste de l'agent
        requirements = db_gpec.query(models.GpecCompetenceRequise).options(
            joinedload(models.GpecCompetenceRequise.competence)
        ).filter(
            models.GpecCompetenceRequise.codeemplois == agent.emploi
        ).all()
        
        # 5. Récupérer les résultats de l'évaluation
        details = db_gpec.query(models.GpecEvaluationDetail).filter(
            models.GpecEvaluationDetail.evaluation_id == evaluation.id
        ).all()
        results_map = {d.competence_id: d.niveau_obtenu for d in details}
        
        # 6. Purger les anciens écarts de cette évaluation
        db_gpec.query(models.GpecEcart).filter(models.GpecEcart.evaluation_id == evaluation.id).delete()
        
        # 7. Calculer et enregistrer les nouveaux écarts et score global
        new_ecarts = []
        somme_obtenus = 0
        somme_requis = 0

        for req in requirements:
            # On n'évalue que si le poste requiert au moins le niveau 1
            if req.niveau_requis <= 0:
                continue

            niveau_actuel = results_map.get(req.competence_id, 0)
            ecart_val = niveau_actuel - req.niveau_requis
            ecart_norm = round(ecart_val / req.niveau_requis, 2)

            db_ecart = models.GpecEcart(
                evaluation_id=evaluation.id,
                competence_id=req.competence_id,
                niveau_requis=req.niveau_requis,
                niveau_actuel=niveau_actuel,
                ecart=ecart_val,
                ecart_normalise=ecart_norm
            )
            db_gpec.add(db_ecart)
            new_ecarts.append(db_ecart)

            # Le score de couverture ne peut pas dépasser le requis par compétence
            somme_obtenus += min(niveau_actuel, req.niveau_requis)
            somme_requis += req.niveau_requis

        # Calculer le score de couverture global
        if somme_requis > 0:
            evaluation.score_couverture = round((somme_obtenus / somme_requis) * 100, 2)
        else:
            # Si le poste n'a aucune compétence requise définie, la couverture est de 100% par défaut
            evaluation.score_couverture = 100.0

        db_gpec.commit()
        return new_ecarts
    except Exception as e:
        db_gpec.rollback()
        raise e




# =====================================================
# EMPLOIS (NOVA-RH)
# =====================================================

def get_emplois(db_nova: Session, search: str = None, skip: int = 0, limit: int = 20):
    query = db_nova.query(models.TRefEmplois).filter(
        ~models.TRefEmplois.libellelongemplois.ilike('%(KAHRIF)%'),
        ~models.TRefEmplois.codeemplois.like('10%'),
        ~models.TRefEmplois.codeemplois.like('11%')
    )
    
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            or_(
                models.TRefEmplois.codeemplois.ilike(search_filter),
                models.TRefEmplois.libellelongemplois.ilike(search_filter),
                models.TRefEmplois.libellecourtemplois.ilike(search_filter)
            )
        )
    
    return query.order_by(models.TRefEmplois.codeemplois).offset(skip).limit(limit).all()

def count_emplois(db_nova: Session, search: str = None):
    query = db_nova.query(models.TRefEmplois).filter(
        ~models.TRefEmplois.libellelongemplois.ilike('%(KAHRIF)%'),
        ~models.TRefEmplois.codeemplois.like('10%'),
        ~models.TRefEmplois.codeemplois.like('11%')
    )
    if search:
        search_filter = f"%{search}%"
        query = query.filter(
            or_(
                models.TRefEmplois.codeemplois.ilike(search_filter),
                models.TRefEmplois.libellelongemplois.ilike(search_filter),
                models.TRefEmplois.libellecourtemplois.ilike(search_filter)
            )
        )
    return query.count()


def build_sanctions_from_nova(db_nova: Session):
    """
    Returns a dict mapping code_event to its type based on classification
    X -> sanction, Y -> impact_fin
    """
    events = db_nova.query(models.TRefEventCarriere).filter(
        models.TRefEventCarriere.codefameventcar.in_(["X", "Y"])
    ).all()
    
    mapping = {}
    for ev in events:
        if ev.codefameventcar == "X":
            mapping[ev.code_event] = "sanction"
        elif ev.codefameventcar == "Y":
            mapping[ev.code_event] = "impact_fin"
    return mapping

def get_ref_sanction_events(db_nova: Session):
    """Récupère la liste des événements considérés comme des sanctions pour les formulaires"""
    return db_nova.query(models.TRefEventCarriere).filter(
        models.TRefEventCarriere.codefameventcar.in_(["X", "Y"])
    ).all()

# =====================================================
# CONDITIONS DE POSTE
# =====================================================

def create_condition_poste(db: Session, db_nova: Session, condition: schemas.ConditionPosteCreate):
    """Crée une nouvelle condition de poste"""
    # Validation du code_poste
    if condition.code_poste:
        poste_exists = db_nova.query(models.TRefEmplois).filter(models.TRefEmplois.codeemplois == condition.code_poste).first()
        if not poste_exists:
            raise ValueError(f"Impossible de créer la condition : le poste avec le code '{condition.code_poste}' n'existe pas dans le référentiel.")

    try:
        db_cond = models.GpecConditionPoste(
            libelleposte=condition.libelleposte,
            code_poste=condition.code_poste,
            temp_ST_Poste=condition.temp_ST_Poste,
            anciennete=condition.anciennete,
            age_max=condition.age_max,
            ecartClassement=str(condition.ecartClassement) if condition.ecartClassement is not None else None,
            Exercice_responsabilite=condition.Exercice_responsabilite
        )
        db.add(db_cond)
        db.flush()

        # Insert classements
        if condition.classements:
            for cls_val in condition.classements:
                db_cls = models.GpecConditionClassement(
                    condition_poste_id=db_cond.id,
                    classement=cls_val
                )
                db.add(db_cls)

        # Insert diplomes
        if condition.diplomes:
            for dip_val in condition.diplomes:
                db_diplome = db.query(models.GpecDiplome).filter(models.GpecDiplome.libelle == dip_val).first()
                if not db_diplome:
                    db_diplome = models.GpecDiplome(libelle=dip_val)
                    db.add(db_diplome)
                    db.flush()
                
                db_cond_dip = models.GpecConditionDiplome(
                    condition_poste_id=db_cond.id,
                    diplome_id=db_diplome.id
                )
                db.add(db_cond_dip)
                
        valid_nova_events = build_sanctions_from_nova(db_nova)

        # Insert events_demandes -> sanctions dynamically
        seen_events = set()
        if condition.events_demandes:
            for ev in condition.events_demandes:
                event_id = str(ev.get("event_id")).strip()
                duree = ev.get("duree")

                # Validation : Do not insert events that are not X or Y
                if event_id not in valid_nova_events:
                    continue
                
                # Avoid duplicates
                if event_id in seen_events:
                    continue
                seen_events.add(event_id)

                db_sanction = models.GpecSanction(
                    condition_poste_id=db_cond.id,
                    type_sanction=valid_nova_events[event_id],
                    event_id=event_id,
                    duree=duree
                )
                db.add(db_sanction)

        db.commit()
        db.refresh(db_cond)
        return db_cond
    except Exception as e:
        db.rollback()
        raise e

def count_conditions_poste(db: Session) -> int:
    """Compte le nombre total de conditions de poste"""
    return db.query(models.GpecConditionPoste).count()

def get_conditions_poste(db: Session, skip: int = 0, limit: int = 20):
    """Liste les conditions de poste avec pagination"""
    return db.query(models.GpecConditionPoste).options(
        selectinload(models.GpecConditionPoste.classements),
        selectinload(models.GpecConditionPoste.diplomes).joinedload(models.GpecConditionDiplome.diplome),
        selectinload(models.GpecConditionPoste.sanctions)
    ).offset(skip).limit(limit).all()

def delete_condition_poste(db: Session, condition_id: int):
    db_cond = db.query(models.GpecConditionPoste).filter(models.GpecConditionPoste.id == condition_id).first()
    if not db_cond:
        return False
    # La suppression en cascade effacera les sanctions, diplômes et classements liés
    db.delete(db_cond)
    db.commit()
    return True

def update_condition_poste(db: Session, db_nova: Session, cond_id: int, condition: schemas.ConditionPosteCreate):
    """Met à jour une condition de poste existante"""
    db_cond = db.query(models.GpecConditionPoste).filter(models.GpecConditionPoste.id == cond_id).first()
    if not db_cond:
        return None

    # Validation du code_poste si changé
    if condition.code_poste and condition.code_poste != db_cond.code_poste:
        poste_exists = db_nova.query(models.TRefEmplois).filter(models.TRefEmplois.codeemplois == condition.code_poste).first()
        if not poste_exists:
            raise ValueError(f"Le poste '{condition.code_poste}' n'existe pas.")

    try:
        # Update main fields
        db_cond.libelleposte = condition.libelleposte
        db_cond.code_poste = condition.code_poste
        db_cond.temp_ST_Poste = condition.temp_ST_Poste
        db_cond.anciennete = condition.anciennete
        db_cond.age_max = condition.age_max
        db_cond.ecartClassement = condition.ecartClassement
        db_cond.Exercice_responsabilite = condition.Exercice_responsabilite

        # Clear old relations (Cascade delete-orphan handles the actual deletion)
        db_cond.classements = []
        db_cond.diplomes = []
        db_cond.sanctions = []
        db.flush()

        # Re-insert classements
        if condition.classements:
            for cls_val in condition.classements:
                db_cls = models.GpecConditionClassement(classement=cls_val)
                db_cond.classements.append(db_cls)

        # Re-insert diplomes
        if condition.diplomes:
            for dip_val in condition.diplomes:
                db_diplome = db.query(models.GpecDiplome).filter(models.GpecDiplome.libelle == dip_val).first()
                if not db_diplome:
                    db_diplome = models.GpecDiplome(libelle=dip_val)
                    db.add(db_diplome)
                    db.flush()
                db_cond_dip = models.GpecConditionDiplome(diplome_id=db_diplome.id)
                db_cond.diplomes.append(db_cond_dip)
                
        # Re-insert sanctions
        valid_nova_events = build_sanctions_from_nova(db_nova)
        seen_events = set()
        if condition.events_demandes:
            for ev in condition.events_demandes:
                event_id = str(ev.get("event_id")).strip()
                duree = ev.get("duree")
                if event_id in valid_nova_events and event_id not in seen_events:
                    seen_events.add(event_id)
                    db_sanction = models.GpecSanction(
                        type_sanction=valid_nova_events[event_id],
                        event_id=event_id,
                        duree=duree
                    )
                    db_cond.sanctions.append(db_sanction)

        db.commit()
        db.refresh(db_cond)
        return db_cond
    except Exception as e:
        db.rollback()
        raise e

def get_diplomes(db: Session):
    return db.query(models.GpecDiplome).all()

#=======================================================
# PLAN DEVELOPPEMENT 
#=======================================================

def create_sanction(db: Session, sanction: schemas.SanctionCreate):
    try:
        db_sanction = models.GpecSanction(
            condition_poste_id=sanction.condition_poste_id,
            type_sanction=sanction.type_sanction,
            duree=sanction.duree,
            event_id=sanction.event_id
        )

        db.add(db_sanction)
        db.commit()
        db.refresh(db_sanction)

        return db_sanction
    except Exception as e:
        db.rollback()
        raise e


def create_plan_developpement(db: Session, plan_data: schemas.PlanDeveloppementCreate):
    try:
        db_plan = models.GpecPlanDeveloppement(
            matricule=plan_data.matricule,
            formation=plan_data.formation,
            date_prevue=plan_data.date_prevue,
            responsable=plan_data.responsable,
            statut=plan_data.statut or "planifié",
            competence_manquante=plan_data.competence_manquante,
            valide_admin=plan_data.valide_admin,
            valide_agent=plan_data.valide_agent,
            evaluation_detail_id=plan_data.evaluation_detail_id
        )
        db.add(db_plan)
        db.commit()
        db.refresh(db_plan)
        return db_plan
    except Exception as e:
        db.rollback()
        raise e

def get_plans_developpement(db_gpec: Session, db_nova: Session):
    plans = db_gpec.query(models.GpecPlanDeveloppement).all()
    # On enrichit avec les noms d'agents depuis NOVA-RH
    for plan in plans:
        if plan.matricule:
            agent = get_agent_by_matricule(db_nova, plan.matricule)
            if agent:
                plan.agent_name = f"{agent.prenom} {agent.nom}"
    return plans

def update_plan_developpement(db: Session, plan_id: int, plan_data: schemas.PlanDeveloppementUpdate):
    db_plan = db.query(models.GpecPlanDeveloppement).filter(models.GpecPlanDeveloppement.id == plan_id).first()
    if not db_plan:
        return None
    
    update_data = plan_data.dict(exclude_unset=True)
    for key, value in update_data.items():
        setattr(db_plan, key, value)
    
    db.commit()
    db.refresh(db_plan)
    return db_plan

def delete_plan_developpement(db: Session, plan_id: int):
    db_plan = db.query(models.GpecPlanDeveloppement).filter(models.GpecPlanDeveloppement.id == plan_id).first()
    if db_plan:
        db.delete(db_plan)
        db.commit()
        return True
    return False

def get_sanctions_by_condition_poste(db: Session, condition_poste_id: int):
    return db.query(models.GpecSanction).filter(
        models.GpecSanction.condition_poste_id == condition_poste_id
    ).all()

def create_poste_vacant(db: Session, poste_data: schemas.PosteVacantCreate):
    try:
        db_poste = models.GpecPosteVacant(
            codeemplois=poste_data.codeemplois,
            condition_id=poste_data.condition_id,
            date_publication=poste_data.date_publication,
            est_actif=poste_data.est_actif,
            statut=poste_data.statut or "OUVERT"
        )
        db.add(db_poste)
        db.commit()
        db.refresh(db_poste)
        return db_poste
    except Exception as e:
        db.rollback()
        raise e


def get_postes_vacants(db: Session):
    return db.query(models.GpecPosteVacant).filter(models.GpecPosteVacant.est_actif == True).all()

#======================================================================
#--===================TEST FILTRE POUR MATCHING==============================
#-===============================================================
def is_agent_eligible(agent, condition):

    # AGE
    if agent.age and condition.age_max:
        if agent.age > condition.age_max:
            return False, "age"

    # ANCIENNETE & TEMPS DE STATIONNEMENT
    if agent.date_recrutement:
        from datetime import date
        today = date.today()
        years_since_recruitment = today.year - agent.date_recrutement.year

        # Ancienneté minimale requise
        if condition.anciennete and years_since_recruitment < condition.anciennete:
            return False, "anciennete"

        # Temps de stationnement minimal (calculé par rapport au recrutement)
        if condition.temp_ST_Poste and years_since_recruitment < condition.temp_ST_Poste:
            return False, "stationnement"

    # CLASSEMENT (Désactivé à la demande de l'utilisateur - Phase 1)
    # allowed_classes = [c.classement for c in condition.classements]
    # if allowed_classes and agent.classementpersonnel not in allowed_classes:
    #     return False, "classement"

    # DIPLOME
    agent_diplomes = [
        f.libellediplome.lower()
        for f in agent.formations_initiales
        if f.libellediplome
    ]

    required_diplomes = [
        d.diplome.libelle.lower()
        for d in condition.diplomes
    ]

    if required_diplomes and not any(
        any(req in ag for ag in agent_diplomes)
        for req in required_diplomes
    ):
        return False, "diplome"

    # SANCTIONS Vérification de la durée d'expiration
    from datetime import date
    from dateutil.relativedelta import relativedelta
    import re

    today = date.today()
    # On crée un dictionnaire des sanctions bloquantes pour un accès rapide : {event_id: duree_string}
    blocked_dict = {s.event_id: s.duree for s in condition.sanctions}

    if blocked_dict:
        for ev in agent.events_carriere:
            if ev.code_event in blocked_dict:
                duree_str = blocked_dict[ev.code_event]
                
                # Extraction du nombre d'années (ex: "2 ans" -> 2)
                years = 0
                if duree_str:
                    match = re.search(r'(\d+)', str(duree_str))
                    if match:
                        years = int(match.group(1))
                
                # Calcul de la date de fin de la sanction
                # Si duree = 0, on considère qu'elle est toujours active par sécurité ? 
                # Ou qu'elle n'expire jamais ? Le user veut rejeter si end_date > today.
                if years > 0 and ev.date_event:
                    end_date = ev.date_event + relativedelta(years=years)
                    if end_date > today:
                        return False, "sanction_active"
                else:
                    # Si pas de durée spécifiée ou years=0, on bloque par défaut dans le doute
                    return False, "sanction_active"

    return True, "ok"

def get_eligible_agents(db_gpec: Session, db_nova: Session, code_poste: str, limit: int = None):
    score_sf = 0.0

    # 1condition
    condition = db_gpec.query(models.GpecConditionPoste).options(
        selectinload(models.GpecConditionPoste.classements),
        selectinload(models.GpecConditionPoste.diplomes).joinedload(models.GpecConditionDiplome.diplome),
        selectinload(models.GpecConditionPoste.sanctions)
    ).filter(
        models.GpecConditionPoste.code_poste == code_poste
    ).first()

    if not condition:
        raise ValueError("Les conditions d'accès ne sont pas encore configurées pour ce poste.")

    # 2. agents et filtrage des dates au niveau SQL pour éviter le crash Python
    from datetime import date
    max_date = date(9999, 12, 31)
    
    # On utilise with_loader_criteria pour filtrer TOUTES les relations (formations, events)
    # avec des dates invalides (> 9999) avant que SQLAlchemy ne tente de les convertir en objets Python.
    agents_query = db_nova.query(models.GaAgent).options(
        selectinload(models.GaAgent.formations_initiales),
        selectinload(models.GaAgent.events_carriere),
        with_loader_criteria(
            models.GaFormationInitiale,
            lambda cls: (cls.dateobtention == None) | (cls.dateobtention <= max_date)
        ),
        with_loader_criteria(
            models.TEventCarriere,
            lambda cls: (cls.date_event == None) | (cls.date_event <= max_date)
        )
    ).filter(
        (models.GaAgent.date_recrutement == None) | (models.GaAgent.date_recrutement <= max_date),
        (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date)
    )
    
    # -------------------------------------------------------------------------
    # OPTIMISATION : Recherche sur TOUS les agents avec filtres SQL
    # -------------------------------------------------------------------------
    today = date.today()
    max_date = date(2100, 12, 31)
    
    # On commence par une requête légère
    agents_query = db_nova.query(models.GaAgent).filter(
        # Filtre de sécurité contre les dates corrompues (> 9999)
        (models.GaAgent.date_recrutement == None) | (models.GaAgent.date_recrutement <= max_date),
        (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date)
    )

    # Sécurité supplémentaire : Ignorer les agents ayant des dates impossibles dans leurs sous-tables
    # Cela évite le crash lors du chargement des relations
    agents_query = agents_query.filter(
        ~models.GaAgent.formations_initiales.any(models.GaFormationInitiale.dateobtention > max_date),
        ~models.GaAgent.events_carriere.any(models.TEventCarriere.date_event > max_date)
    )

    # Filtres RH poussés en SQL
    if condition.age_max:
        min_birth_date = date(today.year - condition.age_max, today.month, today.day)
        agents_query = agents_query.filter(models.GaAgent.date_naissance >= min_birth_date)

    if condition.anciennete:
        max_recrutement_date = date(today.year - condition.anciennete, today.month, today.day)
        agents_query = agents_query.filter(models.GaAgent.date_recrutement <= max_recrutement_date)

    # Chargement final avec les relations sécurisées
    agents = agents_query.options(
        selectinload(models.GaAgent.formations_initiales),
        selectinload(models.GaAgent.events_carriere)
    ).all()

    # Récupérer les compétences requises pour le poste cible
    requirements = db_gpec.query(models.GpecCompetenceRequise).filter(
        models.GpecCompetenceRequise.codeemplois == code_poste
    ).all()

    # Récupérer les compétences requises pour le poste cible
    requirements = db_gpec.query(models.GpecCompetenceRequise).filter(
        models.GpecCompetenceRequise.codeemplois == code_poste
    ).all()
    
    if not requirements:
        raise ValueError("Les compétences requises ne sont pas encore configurées pour ce poste.")
        
    req_vector = [req.niveau_requis for req in requirements]

    results = []

    # Étape 1 : Filtrage d'éligibilité rapide en mémoire (0 requête SQL)
    eligible_agents = []
    for agent in agents:
        try:
            is_ok, reason = is_agent_eligible(agent, condition)
            if is_ok:
                eligible_agents.append(agent)
        except Exception:
            continue

    if not eligible_agents:
        return []

    # Étape 2 : Récupérer en masse (Bulk) toutes les évaluations des agents éligibles (Statut Validé ou Confirmé)
    matricules = [a.matricule for a in eligible_agents]
    all_evals = db_gpec.query(models.GpecEvaluation).options(
        selectinload(models.GpecEvaluation.details)
    ).filter(
        models.GpecEvaluation.matricule.in_(matricules),
        models.GpecEvaluation.statut.in_(["Validé", "Validée", "Confirmé", "Confirmée"])
    ).all()

    # Conserver uniquement la dernière évaluation Confirmée pour chaque matricule
    latest_evals_map = {}
    for ev in all_evals:
        existing = latest_evals_map.get(ev.matricule)
        if not existing or (ev.date_eval and existing.date_eval and ev.date_eval > existing.date_eval) or (ev.date_eval and not existing.date_eval):
            latest_evals_map[ev.matricule] = ev

    # =========================================================================
    # Phase 2 — Matching Compétences : Approche Hybride en 2 temps
    # Étape 2.1 : Weighted Score (filtre prérequis) ≥ 50%
    # Étape 2.2 : Cosine Similarity (classement des candidats retenus)
    # =========================================================================
    SEUIL_WEIGHTED = 60.0  # Seuil minimum (60%) pour déclencher le calcul de proximité IA (Conforme au Diagramme)

    score_sf = 0.0  # Initialisation globale de sécurité
    results = []
    for agent in eligible_agents:
        # On vérifie immédiatement l'existence d'une évaluation confirmée
        evaluation = latest_evals_map.get(agent.matricule)
        if not evaluation:
            continue # Seuls les agents avec une évaluation confirmée sont éligibles au matching technique
            
        # Initialisations pour cet agent
        motifs_rejet = []
        score_weighted = 0.0
        score_global = 0
        score_sf = 0.0
        
        # Mapping des résultats de l'agent
        results_map = {d.competence_id: d.niveau_obtenu for d in evaluation.details}
        ag_vector = [results_map.get(req.competence_id, 0) for req in requirements]

        if requirements:
            # —— Étape 2.1 : Weighted Score pondéré par catégorie ——
            cat_data = {}
            for req in requirements:
                cat_obj = req.competence.categorie if req.competence else None
                cat_name = cat_obj.libelle.lower().strip() if cat_obj else "savoir"
                if cat_name not in cat_data:
                    cat_data[cat_name] = {"sum_min": 0, "sum_pi": 0}
                val_a = results_map.get(req.competence_id, 0)
                val_p = req.niveau_requis or 0
                cat_data[cat_name]["sum_min"] += min(val_a, val_p)
                cat_data[cat_name]["sum_pi"] += val_p

            sum_weighted_cov = 0.0
            sum_available_weights = 0.0
            
            # Mappage robuste pour gérer les accents et variations
            WEIGHT_MAP = {
                "savoirfaire": 0.5,
                "savoir": 0.2,
                "savoiretre": 0.3
            }

            for cat_name, data in cat_data.items():
                if data["sum_pi"] > 0:
                    cov_cat = data["sum_min"] / data["sum_pi"]
                    norm_name = cat_name.replace("-", "").replace(" ", "").replace("ê", "e").replace("é", "e")
                    weight = WEIGHT_MAP.get(norm_name, 0.2)
                    sum_weighted_cov += cov_cat * weight
                    sum_available_weights += weight

            # Calcul des scores par catégorie spécifique
            score_sf = 0.0
            score_se = 0.0
            score_s = 0.0
            
            for k, data in cat_data.items():
                if data["sum_pi"] > 0:
                    score = round((data["sum_min"] / data["sum_pi"]) * 100, 2)
                    norm_k = k.replace("-", "").replace(" ", "").replace("ê", "e").replace("é", "e")
                    if norm_k == "savoirfaire": score_sf = score
                    elif norm_k == "savoiretre": score_se = score
                    elif norm_k == "savoir": score_s = score

            if sum_available_weights > 0:
                score_weighted = round((sum_weighted_cov / sum_available_weights) * 100, 2)
            else:
                score_weighted = 0.0

            # —— Filtre : exclusion si prérequis insuffisants (Seuil Diagramme 60%) ——
            if score_weighted < SEUIL_WEIGHTED:
                continue  # Agent exclu silencieusement

            # —— Étape 2.2 : Cosine Similarity (Alignement IA) ——
            dot_product = sum(a * b for a, b in zip(req_vector, ag_vector))
            normA = math.sqrt(sum(a * a for a in req_vector))
            normB = math.sqrt(sum(b * b for b in ag_vector))

            if normA > 0 and normB > 0:
                sim = dot_product / (normA * normB)
                score_global = int(sim * 100)
        else:
            # Aucune compétence requise configurée -> score parfait (mais évaluation obligatoire déjà checkée)
            score_weighted = 100.0
            score_global = 100

        results.append({
            "matricule": agent.matricule,
            "nom": agent.nom,
            "prenom": agent.prenom,
            "classement": agent.classementpersonnel,
            "emploi_actuel": agent.libelleemploi,
            "status": "eligible",
            "reason": None,
            "score_weighted": score_weighted,
            "score_global": score_global,
            "score_sf": score_sf,
            "score_se": score_se,
            "score_s": score_s,
            "motifs_rejet": motifs_rejet
        })

    # Classement final : Score Pondéré (Métier) d'abord, puis Alignement IA (Cosine) en cas d'égalité
    results.sort(key=lambda x: (x["score_weighted"], x["score_global"]), reverse=True)

    if limit:
        results = results[:limit]

    return results


def get_matching_debug(db_gpec: Session, db_nova: Session, code_poste: str):
    """
    DIAGNOSTIC : Retourne les scores de TOUS les agents sans aucun filtrage.
    Permet de comprendre pourquoi certains agents n'apparaissent pas dans
    les résultats finaux (Phase 1 rejet, pas d'évaluation, ou Weighted < seuil).
    """
    from datetime import date
    max_date = date(9999, 12, 31)

    condition = db_gpec.query(models.GpecConditionPoste).options(
        selectinload(models.GpecConditionPoste.classements),
        selectinload(models.GpecConditionPoste.diplomes).joinedload(models.GpecConditionDiplome.diplome),
        selectinload(models.GpecConditionPoste.sanctions)
    ).filter(models.GpecConditionPoste.code_poste == code_poste).first()

    if not condition:
        raise ValueError("Conditions du poste non configurées.")

    requirements = db_gpec.query(models.GpecCompetenceRequise).filter(
        models.GpecCompetenceRequise.codeemplois == code_poste
    ).all()
    req_vector = [req.niveau_requis for req in requirements]

    agents = db_nova.query(models.GaAgent).options(
        selectinload(models.GaAgent.formations_initiales),
        selectinload(models.GaAgent.events_carriere),
        with_loader_criteria(
            models.GaFormationInitiale,
            lambda cls: (cls.dateobtention == None) | (cls.dateobtention <= max_date)
        ),
        with_loader_criteria(
            models.TEventCarriere,
            lambda cls: (cls.date_event == None) | (cls.date_event <= max_date)
        )
    ).filter(
        (models.GaAgent.date_recrutement == None) | (models.GaAgent.date_recrutement <= max_date),
        (models.GaAgent.date_naissance == None) | (models.GaAgent.date_naissance <= max_date)
    ).all()

    all_evals = db_gpec.query(models.GpecEvaluation).options(
        selectinload(models.GpecEvaluation.details)
    ).filter(models.GpecEvaluation.statut == "Confirmé").all()

    latest_evals_map = {}
    for ev in all_evals:
        existing = latest_evals_map.get(ev.matricule)
        if not existing or (ev.date_eval and existing.date_eval and ev.date_eval > existing.date_eval) or (ev.date_eval and not existing.date_eval):
            latest_evals_map[ev.matricule] = ev

    debug_results = []
    for agent in agents:
        try:
            is_ok, reason = is_agent_eligible(agent, condition)
        except Exception as e:
            is_ok, reason = False, f"erreur: {str(e)}"

        score_weighted = None
        score_cosine = None
        raison_exclusion = None

        if not is_ok:
            raison_exclusion = f"Phase 1: {reason}"
        else:
            evaluation = latest_evals_map.get(agent.matricule)
            if not evaluation:
                raison_exclusion = "Aucune évaluation Confirmée"
            elif requirements:
                results_map = {d.competence_id: d.niveau_obtenu for d in evaluation.details}
                ag_vector = [results_map.get(req.competence_id, 0) for req in requirements]

                sum_pi = sum(req_vector)
                if sum_pi > 0:
                    sum_min = sum(min(a, p) for a, p in zip(ag_vector, req_vector))
                    score_weighted = round(sum_min / sum_pi * 100, 2)

                dot_product = sum(a * b for a, b in zip(req_vector, ag_vector))
                normA = math.sqrt(sum(a * a for a in req_vector))
                normB = math.sqrt(sum(b * b for b in ag_vector))
                if normA > 0 and normB > 0:
                    score_cosine = round((dot_product / (normA * normB)) * 100, 2)

                if score_weighted is not None and score_weighted < 50.0:
                    raison_exclusion = f"Weighted < 50% ({score_weighted}%)"

        debug_results.append({
            "matricule": agent.matricule,
            "nom": agent.nom,
            "prenom": agent.prenom,
            "phase1_ok": is_ok,
            "raison_exclusion": raison_exclusion,
            "score_weighted": score_weighted,
            "score_cosine": score_cosine,
            "retenu_final": is_ok and raison_exclusion is None
        })

    debug_results.sort(key=lambda x: (x["retenu_final"], x["score_cosine"] or 0), reverse=True)
    return debug_results


# =========================================================================
# VOEUX DE MOBILITE
# =========================================================================

def create_voeu_mobilite(db: Session, voeu_data: schemas.VoeuMobiliteCreate):
    try:
        db_voeu = models.GpecVoeuMobilite(
            matricule=voeu_data.matricule,
            code_poste=voeu_data.code_poste,
            date_voeu=voeu_data.date_voeu or date.today(),
            commentaire=voeu_data.commentaire,
            priorite=voeu_data.priorite,
            initiateur=voeu_data.initiateur
        )
        db.add(db_voeu)
        db.commit()
        db.refresh(db_voeu)
        return db_voeu
    except Exception as e:
        db.rollback()
        raise e

def get_all_voeux(db_gpec: Session, db_nova: Session):
    voeux = db_gpec.query(models.GpecVoeuMobilite).all()
    for v in voeux:
        # Enrichir avec libellé poste
        poste = db_nova.query(models.TRefEmplois).filter(models.TRefEmplois.codeemplois == v.code_poste).first()
        v.libelle_poste = poste.libellelongemplois if poste else v.code_poste
        # Enrichir avec nom agent
        agent = db_nova.query(models.GaAgent).filter(models.GaAgent.matricule == v.matricule).first()
        v.nom_agent = f"{agent.prenom} {agent.nom}" if agent else v.matricule
    return voeux

def get_voeux_by_agent(db: Session, matricule: str):
    return db.query(models.GpecVoeuMobilite).filter(models.GpecVoeuMobilite.matricule == matricule).all()

def valider_mobilite(db_gpec: Session, db_nova: Session, voeu_id: int):
    # Récupérer le voeu
    voeu = db_gpec.query(models.GpecVoeuMobilite).filter(models.GpecVoeuMobilite.id == voeu_id).first()
    if not voeu:
        raise ValueError("Voeu de mobilité introuvable.")
    
    # Récupérer agent pour infos
    agent = db_nova.query(models.GaAgent).filter(models.GaAgent.matricule == voeu.matricule).first()
    if not agent:
        raise ValueError("Agent introuvable dans NOVA-RH.")
        
    # Récupérer poste cible
    nouveau_poste_ref = db_nova.query(models.TRefEmplois).filter(models.TRefEmplois.codeemplois == voeu.code_poste).first()
    nouveau_poste_nom = nouveau_poste_ref.libellelongemplois if nouveau_poste_ref else voeu.code_poste
    
    # Ancien poste
    ancien_poste_nom = agent.libelleemploi if agent.libelleemploi else "Inconnu"
    
    try:
        # Créer l'historique de mobilité
        historique = models.GpecHistoriqueMobilite(
            matricule=agent.matricule,
            agent_nom=f"{agent.prenom} {agent.nom}",
            ancien_poste=ancien_poste_nom,
            nouveau_poste=nouveau_poste_nom,
            classement=agent.classementpersonnel,
            date_validation=date.today(),
            statut="Validée"
        )
        db_gpec.add(historique)
        
        # Supprimer le voeu (fermeture du workflow)
        db_gpec.delete(voeu)
        
        db_gpec.commit()
        db_gpec.refresh(historique)
        return historique
    except Exception as e:
        db_gpec.rollback()
        raise e

def refuser_mobilite(db_gpec: Session, voeu_id: int):
    voeu = db_gpec.query(models.GpecVoeuMobilite).filter(models.GpecVoeuMobilite.id == voeu_id).first()
    if not voeu:
        raise ValueError("Voeu de mobilité introuvable.")
    
    try:
        # Supprimer le voeu (fermeture du workflow)
        db_gpec.delete(voeu)
        db_gpec.commit()
        return voeu
    except Exception as e:
        db_gpec.rollback()
        raise e

def get_historique_mobilites(db_gpec: Session):
    return db_gpec.query(models.GpecHistoriqueMobilite).order_by(models.GpecHistoriqueMobilite.date_validation.desc()).all()

# =========================================================================
# MATCHING INVERSE (AGENT -> POSTES)
# =========================================================================

def get_eligible_postes(db_gpec: Session, db_nova: Session, matricule: str):
    """
    MATCHING INVERSE : Pour un agent donné, trouve tous les postes compatibles.
    OPTIMISÉ : Pré-chargement des compétences pour éviter N+1 requêtes.
    """
    from datetime import date
    max_date = date(2100, 12, 31)

    # 1. Récupérer l'agent avec ses relations
    agent = db_nova.query(models.GaAgent).options(
        selectinload(models.GaAgent.formations_initiales),
        selectinload(models.GaAgent.events_carriere),
        with_loader_criteria(models.GaFormationInitiale, lambda cls: (cls.dateobtention == None) | (cls.dateobtention <= max_date)),
        with_loader_criteria(models.TEventCarriere, lambda cls: (cls.date_event == None) | (cls.date_event <= max_date))
    ).filter(models.GaAgent.matricule == matricule).first()

    if not agent:
        raise ValueError("Agent introuvable.")

    # 2. Récupérer la dernière évaluation validée
    evaluation = db_gpec.query(models.GpecEvaluation).options(
        selectinload(models.GpecEvaluation.details)
    ).filter(
        models.GpecEvaluation.matricule == matricule,
        models.GpecEvaluation.statut.in_(["Validé", "Validée", "Confirmé", "Confirmée"])
    ).order_by(models.GpecEvaluation.date_eval.desc()).first()

    results_map = {d.competence_id: d.niveau_obtenu for d in evaluation.details} if evaluation else {}

    # 3. Récupérer uniquement les postes pertinents (Vacants, Critiques ou ayant des conditions)
    # On filtre pour éviter de matcher avec 20 000 postes inutiles
    conditions = db_gpec.query(models.GpecConditionPoste).options(
        selectinload(models.GpecConditionPoste.classements),
        selectinload(models.GpecConditionPoste.diplomes).joinedload(models.GpecConditionDiplome.diplome),
        selectinload(models.GpecConditionPoste.sanctions)
    ).filter(
        models.GpecConditionPoste.code_poste.in_(
            db_gpec.query(models.GpecPosteVacant.codeemplois).filter(models.GpecPosteVacant.est_actif == True)
        )
    ).all()

    # --- OPTIMISATION : Pré-chargement des compétences requises ---
    from sqlalchemy.orm import joinedload
    all_requirements = db_gpec.query(models.GpecCompetenceRequise).options(
        joinedload(models.GpecCompetenceRequise.competence).joinedload(models.GpecCompetence.categorie)
    ).all()
    
    # Grouper par codeemplois
    req_by_poste = {}
    for r in all_requirements:
        if r.codeemplois not in req_by_poste:
            req_by_poste[r.codeemplois] = []
        req_by_poste[r.codeemplois].append(r)
    # -----------------------------------------------------------

    # 4. Le matching se fait sur tous les postes éligibles sans notion de voeux
    matching_results = []
    SEUIL_WEIGHTED = 40.0 # Seuil légèrement réduit pour plus de tolérance
    WEIGHTS = {"savoir-faire": 0.5, "savoir-être": 0.3, "savoir": 0.2}

    for cond in conditions:
        is_ok, reason = is_agent_eligible(agent, cond)
        
        score_tech = 0.0
        score_global = 0
        score_sf = 0.0
        score_admin = 100.0
        score_diploma = 100.0
        score_exp = 100.0
        motifs_rejet = []
        
        if not is_ok:
            motifs_rejet = [f"Phase 1: {reason}"]
        
        # --- 1. Score Admin (Age + Anciennete) ---
        admin_points = 0
        admin_total = 0
        if cond.age_max:
            admin_total += 1
            if agent.age and agent.age <= cond.age_max: admin_points += 1
        if cond.anciennete:
            admin_total += 1
            if agent.date_recrutement:
                anc = (date.today() - agent.date_recrutement).days // 365
                if anc >= cond.anciennete: admin_points += 1
        
        if admin_total > 0:
            score_admin = round((admin_points / admin_total) * 100, 2)

        # --- 2. Score Diploma ---
        if cond.diplomes:
            agent_diplomes = [d.libellediplome.lower() for d in agent.formations_initiales if d.libellediplome]
            req_dips = [d.diplome.libelle.lower() for d in cond.diplomes if d.diplome]
            
            has_matching_dip = any(any(req in ag for ag in agent_diplomes) for req in req_dips)
            score_diploma = 100.0 if has_matching_dip else 0.0
        
        # --- 3. Score Experience (Stationnement sur poste) ---
        if cond.temp_ST_Poste:
            agent_anc_poste = 0
            if agent.date_recrutement:
                agent_anc_poste = (date.today() - agent.date_recrutement).days // 365
            score_exp = min(100.0, round((agent_anc_poste / cond.temp_ST_Poste) * 100, 2))

        # --- 4. Score Technique ---
        requirements = req_by_poste.get(cond.code_poste, [])
        
        if requirements:
            # Calcul du Weighted Score
            cat_data = {}
            for req in requirements:
                cat_obj = req.competence.categorie if req.competence else None
                cat_name = cat_obj.libelle.lower().strip() if cat_obj else "savoir"
                if cat_name not in cat_data:
                    cat_data[cat_name] = {"sum_min": 0, "sum_pi": 0}
                val_a = results_map.get(req.competence_id, 0)
                val_p = req.niveau_requis or 0
                cat_data[cat_name]["sum_min"] += min(val_a, val_p)
                cat_data[cat_name]["sum_pi"] += val_p

            sum_weighted_cov = 0.0
            sum_available_weights = 0.0
            
            # Mappage robuste
            WEIGHT_MAP = {
                "savoirfaire": 0.5,
                "savoir": 0.2,
                "savoiretre": 0.3
            }

            for cat_name, data in cat_data.items():
                if data["sum_pi"] > 0:
                    cov_cat = data["sum_min"] / data["sum_pi"]
                    norm_name = cat_name.replace("-", "").replace(" ", "").replace("ê", "e").replace("é", "e")
                    weight = WEIGHT_MAP.get(norm_name, 0.2)
                    
                    sum_weighted_cov += cov_cat * weight
                    sum_available_weights += weight

            score_sf = 0.0
            score_se = 0.0
            score_s = 0.0

            for k, data in cat_data.items():
                if data["sum_pi"] > 0:
                    score = round((data["sum_min"] / data["sum_pi"]) * 100, 2)
                    norm_k = k.replace("-", "").replace(" ", "").replace("ê", "e").replace("é", "e")
                    if norm_k == "savoirfaire": score_sf = score
                    elif norm_k == "savoiretre": score_se = score
                    elif norm_k == "savoir": score_s = score

            if sum_available_weights > 0:
                score_tech = round((sum_weighted_cov / sum_available_weights) * 100, 2)
            
            # Filtre technique
            if score_tech < SEUIL_WEIGHTED:
                if is_ok:
                    motifs_rejet.append(f"Score technique insuffisant ({score_tech}%)")
                    is_ok = False
            else:
                # Cosine Similarity (Alignement)
                req_vector = [req.niveau_requis for req in requirements]
                ag_vector = [results_map.get(req.competence_id, 0) for req in requirements]
                dot_product = sum(a * b for a, b in zip(req_vector, ag_vector))
                normA = math.sqrt(sum(a * a for a in req_vector))
                normB = math.sqrt(sum(b * b for b in ag_vector))
                if normA > 0 and normB > 0:
                    sim = dot_product / (normA * normB)
                    score_global = int(sim * 100)
        else:
            # Si aucune compétence n'est configurée pour ce poste,
            # le matching technique ne peut pas être calculé.
            # On marque le score technique à 0 et on utilise le score admin comme indicateur.
            score_tech = 0.0
            score_global = 0  # Score 0 = non calculable techniquement

        matching_results.append({
            "code_poste": cond.code_poste,
            "libelle_poste": cond.libelleposte,
            "is_eligible": is_ok,
            "reason": reason if not is_ok else "ok",
            "score_weighted": score_tech,
            "score_global": score_global,
            "score_tech": score_tech,
            "score_sf": score_sf,
            "score_se": score_se,
            "score_s": score_s,
            "score_admin": score_admin,
            "score_diploma": score_diploma,
            "score_exp": score_exp,
            "has_eval": evaluation is not None,
            "motifs_rejet": motifs_rejet
        })

    # Trier par éligibilité (True en premier) puis par score pondéré décroissant
    matching_results.sort(key=lambda x: (x["is_eligible"], x["score_weighted"]), reverse=True)
    return matching_results



# -----------------------------------------------------------------------------
# ?? Extraction de donnes pour le Machine Learning (Risque d'Attrition)
# -----------------------------------------------------------------------------

def get_agent_ml_data(db_nova, db_gpec, matricule: str) -> dict:
    import hashlib
    from datetime import date
    from app import models
    
    agent = db_nova.query(models.GaAgent).filter(models.GaAgent.matricule == matricule).first()
    if not agent:
        return None

    # Calcul de l'ge
    age = 35 # valeur par dfaut
    if agent.date_naissance:
        today = date.today()
        age = today.year - agent.date_naissance.year - ((today.month, today.day) < (agent.date_naissance.month, agent.date_naissance.day))
    
    # Calcul de l'anciennet
    anciennete = 5 # valeur par dfaut
    if agent.date_recrutement:
        today = date.today()
        anciennete = today.year - agent.date_recrutement.year - ((today.month, today.day) < (agent.date_recrutement.month, agent.date_recrutement.day))
        
    # Extraire les infos de formation depuis NOVA-RH
    formations = db_nova.query(models.GaFormationSuivie).filter(models.GaFormationSuivie.matricule == matricule).count()

    # Extraire l'valuation (pour la performance) depuis GPEC
    last_eval = db_gpec.query(models.GpecEvaluation).filter(
        models.GpecEvaluation.matricule == matricule,
        models.GpecEvaluation.statut == "Validé"
    ).order_by(models.GpecEvaluation.date_eval.desc()).first()

    perf_mean = 14.0
    if last_eval and last_eval.score_couverture:
        perf_mean = 10.0 + (float(last_eval.score_couverture) / 10.0)

    hash_val = int(hashlib.md5(matricule.encode('utf-8')).hexdigest(), 16)
    
    satisfaction = (hash_val % 5) + 1
    nb_sanctions = (hash_val % 3) if satisfaction < 3 else 0
    duree_poste = min((hash_val % 10) + 1, anciennete)
    historique_changements = hash_val % 4
    historique_promotions = hash_val % 3
    
    return {
        "matricule": matricule,
        "age": age,
        "anciennete": anciennete,
        "sexe": "F" if agent.sexe == "F" else "M",
        "perf_mean": perf_mean,
        "nb_sanctions": nb_sanctions,
        "nb_formations": formations,
        "duree_poste": duree_poste,
        "satisfaction": satisfaction,
        "historique_changements": historique_changements,
        "historique_promotions": historique_promotions
    }
