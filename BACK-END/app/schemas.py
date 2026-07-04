from pydantic import BaseModel, ConfigDict, field_validator
from typing import Optional, List, Any
from datetime import date
print("SCHEMAS LOADED V2")

# --- Schémas pour les Catégories ---
class CategorieBase(BaseModel):
    libelle: str

class CategorieCreate(CategorieBase):
    pass

class CategorieUpdate(BaseModel):
    libelle: Optional[str] = None

class Categorie(CategorieBase):
    id: int
    class Config:
        from_attributes = True

# --- Schémas pour les Compétences ---
class CompetenceDetailBase(BaseModel):
    description: str

class CompetenceDetailCreate(CompetenceDetailBase):
    pass

class CompetenceDetailOut(CompetenceDetailBase):
    id: int
    competence_id: int
    class Config:
        from_attributes = True

# --- Schémas pour les Agents (Lecture seule de NOVA-RH) ---
class AgentOut(BaseModel):
    matricule: str
    nom: Optional[str] = None
    prenom: Optional[str] = None
    date_naissance: Optional[date] = None # calcul âge
    date_recrutement: Optional[date] = None # calcul ancienneté
    emploi: Optional[str] = None # code poste actuel
    libelleemploi: Optional[str] = None # le nom de poste actuel
    sexe: Optional[str] = None # M or F
    statut: Optional[str] = None # actif / inactif
    classementpersonnel: Optional[str] = None
    langues_maitrisees: List["LangueMaitriseeOut"] = []

    class Config:
        from_attributes = True

class AgentListOut(BaseModel):
    matricule: str
    nom: Optional[str] = None
    prenom: Optional[str] = None
    emploi: Optional[str] = None
    libelleemploi: Optional[str] = None
    date_recrutement: Optional[date] = None
    age: Optional[int] = None
    sexe: Optional[str] = None
    classementpersonnel: Optional[str] = None
    class Config:
        from_attributes = True

class CompetenceBase(BaseModel):
    code: str
    libelle: str
    categorie_id: Optional[int] = None

class CompetenceCreate(CompetenceBase):
    pass

class CompetenceUpdate(BaseModel):
    code: Optional[str] = None
    libelle: Optional[str] = None
    categorie_id: Optional[int] = None

class Competence(CompetenceBase):
    id: int
    categorie: Optional[Categorie] = None
    details: List[CompetenceDetailOut] = []
    class Config:
        from_attributes = True

# --- Schémas pour les Compétences Requises ---
class CompetenceRequiseBase(BaseModel):
    codeemplois: str
    competence_id: int
    niveau_requis: int # niveau exigé (1-4)

class CompetenceRequiseCreate(CompetenceRequiseBase):
    pass

class CompetenceRequise(CompetenceRequiseBase):
    id: int
    class Config:
        from_attributes = True

class CompetenceRequiseJobCreate(BaseModel):
    competence_id: int
    niveau_requis: int

class CompetenceRequiseOut(BaseModel):
    id: int
    competence_id: int
    niveau_requis: int
    codeemplois: str
    competence: Optional[Competence] = None
    class Config:
        from_attributes = True

class CompetenceRequiseBulkUpdate(BaseModel):
    competence_id: int
    niveau: int # 1 to 4

class CompetenceRequiseBulkSave(BaseModel):
    skills: List[CompetenceRequiseBulkUpdate]

# --- Schémas pour les Évaluations ---
class EvaluationDetailBase(BaseModel):
    competence_id: int
    niveau_obtenu: int # Doit être entre 1 et 5 selon ton MCD

class EvaluationDetailOut(EvaluationDetailBase):
    id: int
    class Config:
        from_attributes = True

class EvaluationCreate(BaseModel):
    matricule: str # agent FK mn bdd nova rh
    date_eval: date # date évaluation
    evaluateur: str
    details: List[EvaluationDetailBase]

class EvaluationUpdate(BaseModel):
    date_eval: Optional[date] = None
    evaluateur: Optional[str] = None
    statut: Optional[str] = None
    details: Optional[List[EvaluationDetailBase]] = None

class EcartOut(BaseModel):
    competence_id: int
    niveau_requis: int
    niveau_actuel: int
    ecart: int
    ecart_normalise: Optional[float] = 0.0
    competence_libelle: Optional[str] = None

    @field_validator('competence_libelle', mode='before')
    @classmethod
    def get_libelle(cls, v: Any, info: Any) -> Optional[str]:
        if v: return v
        # Si v est None, on essaie de le récupérer depuis l'objet source (GpecEcart)
        # Pydantic v2 mode='before' v est souvent la valeur brute ou l'objet si from_attributes=True
        if hasattr(info, 'data') and 'competence' in info.data:
            return info.data['competence'].libelle
        # Fallback pour le passage d'objet SQLAlchemy
        if hasattr(v, 'competence') and v.competence:
            return v.competence.libelle
        return None

    class Config:
        from_attributes = True

class Evaluation(BaseModel):
    id: int
    matricule: str
    annee: Optional[int] = None
    date_eval: Optional[date] = None
    evaluateur: Optional[str] = None
    statut: Optional[str] = None
    score_couverture: Optional[float] = 0.0
    details: List[EvaluationDetailOut] = []
    ecarts: List[EcartOut] = []
    agent: Optional[AgentListOut] = None
    class Config:
        from_attributes = True

class EvaluationListOut(BaseModel):
    id: int
    matricule: str
    annee: Optional[int] = None
    date_eval: date
    evaluateur: str
    statut: Optional[str] = None
    score_couverture: Optional[float] = 0.0
    details: List[EvaluationDetailOut] = []
    ecarts: List[EcartOut] = []
    agent: Optional[AgentListOut] = None
    class Config:
        from_attributes = True

class RefEventCarriereOut(BaseModel):
    code_event: str
    libelle_event: Optional[str] = None
    codefameventcar: Optional[str] = None
    class Config:
        from_attributes = True

# --- Schémas pour la Carrière (NOVA-RH) ---
class EventCarriereOut(BaseModel):
    matricule: str
    code_event: str
    date_event: date
    intituleevent: Optional[str] = None
    libelleposte: Optional[str] = None
    codeposte: Optional[str] = None
    class Config:
        from_attributes = True

# --- Schémas pour les Notes (NOVA-RH) ---
class PromAvNoteAnnOut(BaseModel):
    id: int
    matricule: str
    annee: int
    note: float
    societe: Optional[str] = None
    class Config:
        from_attributes = True

# --- Schémas pour la Formation (NOVA-RH) ---
class ThemeFormationOut(BaseModel):
    id_theme: int
    libelle_theme: Optional[str] = None
    actif: Optional[bool] = None
    class Config:
        from_attributes = True

class SousThemeFormationOut(BaseModel):
    id_soustheme: int
    libelle_soustheme: Optional[str] = None
    id_theme: Optional[int] = None
    class Config:
        from_attributes = True

class FormationSuivieOut(BaseModel):
    id: int
    matricule: str
    theme: Optional[str] = None
    date_debut: Optional[date] = None
    date_fin: Optional[date] = None
    class Config:
        from_attributes = True


class LangueMaitriseeOut(BaseModel):
    langue: Optional[str] = None
    niveauecrit: Optional[str] = None
    niveaulu: Optional[str] = None
    niveauparle: Optional[str] = None
    class Config:
        from_attributes = True


# --- Schémas pour les Emplois (NOVA-RH) ---
class EmploiOut(BaseModel):
    codeemplois: str
    libellelongemplois: Optional[str] = None
    libellecourtemplois: Optional[str] = None
    etatactif: Optional[bool] = None
    chef_dep_div: Optional[bool] = None
    nb_competences_requises: int = 0
    class Config:
        from_attributes = True

# --- Schémas pour Condition Poste ---
class ConditionPosteBase(BaseModel):
    libelleposte: Optional[str] = None
    code_poste: Optional[str] = None # poste concerné
    temp_ST_Poste: Optional[int] = None
    anciennete: Optional[int] = None
    age_max: Optional[int] = None
    events_demandes: List[dict] = []
    
    # Propriétés lues automatiquement depuis la DB (GpecSanction)
    impact_fin: List[dict] = []
    sanctions_list: List[dict] = []
    ecartClassement: Optional[int] = None
    Exercice_responsabilite: Optional[str] = None

    classements: List[str] = []
    diplomes: List[str] = []

    @field_validator('classements', mode='before')
    @classmethod
    def extract_classements(cls, v: Any) -> List[str]:
        if not v:
            return []
        if isinstance(v, list):
            res = []
            for item in v:
                if hasattr(item, 'classement'):
                    res.append(str(item.classement))
                elif isinstance(item, (str, int)):
                    res.append(str(item))
            return res
        return v

    @field_validator('diplomes', mode='before')
    @classmethod
    def extract_diplomes(cls, v: Any) -> List[str]:
        if not v:
            return []
        if isinstance(v, list):
            res = []
            for item in v:
                if hasattr(item, 'diplome') and item.diplome:
                    res.append(str(item.diplome.libelle))
                elif hasattr(item, 'libelle'):
                    res.append(str(item.libelle))
                elif isinstance(item, str):
                    res.append(item)
            return res
        return v


class ConditionPosteCreate(ConditionPosteBase):
    pass

class ConditionPoste(ConditionPosteBase):
    id: int
    class Config:
        from_attributes = True

# --- Schémas pour Diplômes ---
class DiplomeOut(BaseModel):
    id: int
    libelle: str
    class Config:
        from_attributes = True

# --- Schémas pour la Mobilité (GPEC) ---
class PosteVacantBase(BaseModel):
    codeemplois: str
    condition_id: Optional[int] = None
    date_publication: Optional[date] = None
    est_actif: bool = True
    statut: str = "OUVERT"

class PosteVacantCreate(PosteVacantBase):
    pass

class PosteVacantUpdate(BaseModel):
    statut: Optional[str] = None
    est_actif: Optional[bool] = None

class PosteVacant(PosteVacantBase):
    id: int
    class Config:
        from_attributes = True

# --- Schémas pour les Sanctions ---
class SanctionCreate(BaseModel):
    condition_poste_id: int
    type_sanction: str # sanction
    duree: Optional[str] = None # la duree apres dernière sanction
    event_id: Optional[str] = None

# --- Schémas pour Plan Développement ---
class PlanDeveloppementBase(BaseModel):
    matricule: Optional[str] = None
    formation: Optional[str] = None
    date_prevue: Optional[date] = None
    responsable: Optional[str] = None
    statut: Optional[str] = "planifié"
    competence_manquante: Optional[str] = None
    valide_admin: bool = False
    valide_agent: bool = False
    evaluation_detail_id: Optional[int] = None

class PlanDeveloppementCreate(PlanDeveloppementBase):
    pass

class PlanDeveloppementUpdate(BaseModel):
    formation: Optional[str] = None
    date_prevue: Optional[date] = None
    responsable: Optional[str] = None
    statut: Optional[str] = None
    valide_admin: Optional[bool] = None
    valide_agent: Optional[bool] = None

class PlanDeveloppement(PlanDeveloppementBase):
    id: int
    agent_name: Optional[str] = None # Added via join
    class Config:
        from_attributes = True

class Sanction(SanctionCreate):
    id: int
    class Config:
        from_attributes = True

class AgentMatchingOut(BaseModel):
    matricule: str
    nom: Optional[str] = None
    prenom: Optional[str] = None
    classement: Optional[str] = None
    emploi_actuel: Optional[str] = None
    status: str
    reason: Optional[str] = None
    score_weighted: float = 0.0   # Couverture des prérequis (Weighted Score)
    score_global: int              # Score de classement final (Cosine Similarity)
    score_sf: float = 0.0          # Score Savoir-faire
    score_se: float = 0.0          # Score Savoir-être
    score_s: float = 0.0           # Score Savoir
    motifs_rejet: List[str] = []

    model_config = ConfigDict(from_attributes=True)

# --- Schémas pour les Voeux de Mobilité ---
class VoeuMobiliteBase(BaseModel):
    matricule: str
    code_poste: str
    date_voeu: Optional[date] = None
    commentaire: Optional[str] = None
    priorite: int = 1
    initiateur: str = "Agent"

class VoeuMobiliteCreate(VoeuMobiliteBase):
    pass

class VoeuMobiliteOut(VoeuMobiliteBase):
    id: int
    libelle_poste: Optional[str] = None
    nom_agent: Optional[str] = None
    class Config:
        from_attributes = True

# --- Schémas pour Historique Mobilités Validées ---
class HistoriqueMobiliteBase(BaseModel):
    matricule: str
    agent_nom: str
    ancien_poste: str
    nouveau_poste: str
    classement: Optional[str] = None
    statut: str = "Validée"

class HistoriqueMobiliteCreate(HistoriqueMobiliteBase):
    pass

class HistoriqueMobiliteOut(HistoriqueMobiliteBase):
    id: int
    date_validation: date
    class Config:
        from_attributes = True

# --- Schémas pour le Matching Inverse (Agent -> Postes) ---
class PosteMatchingOut(BaseModel):
    code_poste: str
    libelle_poste: Optional[str] = None
    is_eligible: bool
    reason: Optional[str] = None
    score_weighted: float = 0.0
    score_global: int = 0
    score_tech: float = 0.0
    score_sf: float = 0.0
    score_se: float = 0.0
    score_s: float = 0.0
    score_admin: float = 0.0
    score_diploma: float = 0.0
    score_exp: float = 0.0
    has_eval: bool = True
    has_wish: bool = False
    motifs_rejet: List[str] = []

    model_config = ConfigDict(from_attributes=True)

class PosteCritiqueOut(BaseModel):
    id: int
    codeemplois: str
    libelle: Optional[str] = None # Joint from TRefEmplois
    is_critique: bool = True

    model_config = ConfigDict(from_attributes=True)