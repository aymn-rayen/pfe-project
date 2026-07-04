from sqlalchemy import (
    String, ForeignKey, Date, UniqueConstraint, CheckConstraint, Boolean, Numeric, Integer, func
)
from sqlalchemy.orm import Mapped, mapped_column, relationship
from datetime import date
from typing import Optional, List
from app.database import BaseNova, BaseGpec


# ==========================================================
# BDD NOVA-RH (Base name : 'gpec')
# ==========================================================

class GaAgent(BaseNova):
    __tablename__ = "ga_agent"
    __table_args__ = {"schema": "public"}

    matricule: Mapped[str] = mapped_column(String(255), primary_key=True, index=True)
    nom: Mapped[Optional[str]] = mapped_column(String(255))
    prenom: Mapped[Optional[str]] = mapped_column(String(255))
    date_naissance: Mapped[Optional[date]] = mapped_column("datenaissance", Date)
    date_recrutement: Mapped[Optional[date]] = mapped_column("daterecrutement", Date)

    # lié au référentiel emplois
    emploi: Mapped[Optional[str]] = mapped_column(
        String(255),
        ForeignKey("public.t_ref_emplois.codeemplois")
    )

    libelleemploi: Mapped[Optional[str]] = mapped_column(String(255))
    sexe: Mapped[Optional[str]] = mapped_column(String(1))
    classementpersonnel: Mapped[Optional[str]] = mapped_column(String(255))

    # --- Relations internes NOVA-RH ---
    events_carriere: Mapped[List["TEventCarriere"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )
    notes_annuelles: Mapped[List["PromAvNoteAnnuel"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )
    formations_suivies: Mapped[List["GaFormationSuivie"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )
    formations_initiales: Mapped[List["GaFormationInitiale"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )
    langues_maitrisees: Mapped[List["GaLangueMaitrisee"]] = relationship(
        back_populates="agent", cascade="all, delete-orphan"
    )
    emploi_ref: Mapped[Optional["TRefEmplois"]] = relationship(
        back_populates="agents"
    )

    # --- Relations logiques inter-bases (NOVA-RH ↔ GPEC) ---
    @property
    def evaluations(self) -> List["GpecEvaluation"]:
        return []

    @property
    def age(self) -> Optional[int]:
        if self.date_naissance:
            today = date.today()
            return today.year - self.date_naissance.year - (
                (today.month, today.day) < (self.date_naissance.month, self.date_naissance.day)
            )
        return None


class TEventCarriere(BaseNova):
    __tablename__ = "t_event_carriere"
    __table_args__ = {"schema": "public"}

    matricule: Mapped[str] = mapped_column(
        String(255),
        ForeignKey("public.ga_agent.matricule"),
        primary_key=True
    )
    date_event: Mapped[date] = mapped_column("dateeffet", Date, primary_key=True)
    code_event: Mapped[str] = mapped_column(
        "codeeventpre",
        String(255),
        ForeignKey("public.t_ref_event_carriere.codeeventpre"),
        primary_key=True
    )
    intituleevent: Mapped[Optional[str]] = mapped_column(String(255))
    famevent: Mapped[Optional[str]] = mapped_column(String(255))
    libelleposte: Mapped[Optional[str]] = mapped_column(String(255))
    codeposte: Mapped[Optional[str]] = mapped_column(String(255))

    agent: Mapped["GaAgent"] = relationship(back_populates="events_carriere")
    ref_event_carriere: Mapped["TRefEventCarriere"] = relationship(back_populates="events_carriere")


class TRefEventCarriere(BaseNova):
    __tablename__ = "t_ref_event_carriere"
    __table_args__ = {"schema": "public"}

    code_event: Mapped[str] = mapped_column("codeeventpre", String(4), primary_key=True)
    libelle_event: Mapped[Optional[str]] = mapped_column("libelleevent", String(100))
    codefameventcar: Mapped[Optional[str]] = mapped_column(String(1))

    events_carriere: Mapped[List["TEventCarriere"]] = relationship(back_populates="ref_event_carriere")


class PromAvNoteAnnuel(BaseNova):
    __tablename__ = "prom_av_note_annuel"
    __table_args__ = {"schema": "public"}

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(
        String(10),
        ForeignKey("public.ga_agent.matricule"),
        index=True
    )
    annee: Mapped[int] = mapped_column(Integer)
    note: Mapped[float] = mapped_column(Numeric(10, 4))
    societe: Mapped[Optional[str]] = mapped_column(String(55))

    agent: Mapped["GaAgent"] = relationship(back_populates="notes_annuelles")


class ThemeFormation(BaseNova):
    __tablename__ = "theme_formation"
    __table_args__ = {"schema": "public"}

    idtheme: Mapped[int] = mapped_column("idtheme", Integer, primary_key=True, autoincrement=True)
    libelletheme: Mapped[Optional[str]] = mapped_column(String(255))


class GaFormationSuivie(BaseNova):
    __tablename__ = "ga_formationsuivie"
    __table_args__ = {"schema": "public"}

    id: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(
        "agent_id",
        String(255),
        ForeignKey("public.ga_agent.matricule"),
        index=True
    )
    theme: Mapped[Optional[str]] = mapped_column(String(255))
    date_debut: Mapped[Optional[date]] = mapped_column("datedebut", Date)
    date_fin: Mapped[Optional[date]] = mapped_column("datefin", Date)

    agent: Mapped["GaAgent"] = relationship(back_populates="formations_suivies")


class GaFormationInitiale(BaseNova):
    __tablename__ = "ga_formationinitiale"
    __table_args__ = {"schema": "public"}

    idformationinitiale: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(
        "agent_id",
        String(255),
        ForeignKey("public.ga_agent.matricule"),
        index=True
    )
    libellediplome: Mapped[Optional[str]] = mapped_column(String(255))
    codediplome: Mapped[Optional[str]] = mapped_column(String(255))
    niveauformation: Mapped[Optional[str]] = mapped_column(String(255))
    libelleetablissement: Mapped[Optional[str]] = mapped_column(String(255))
    dateobtention: Mapped[Optional[date]] = mapped_column(Date)

    agent: Mapped["GaAgent"] = relationship(back_populates="formations_initiales")


class TRefEmplois(BaseNova):
    __tablename__ = "t_ref_emplois"
    __table_args__ = {"schema": "public"}

    codeemplois: Mapped[str] = mapped_column(String(255), primary_key=True)
    libellelongemplois: Mapped[Optional[str]] = mapped_column(String(255))
    libellecourtemplois: Mapped[Optional[str]] = mapped_column(String(255))
    etatactif: Mapped[Optional[bool]] = mapped_column(Boolean)
    chef_dep_div: Mapped[Optional[bool]] = mapped_column(Boolean)

    agents: Mapped[List["GaAgent"]] = relationship(back_populates="emploi_ref")


class GaLangueMaitrisee(BaseNova):
    __tablename__ = "ga_languemaitrisee"
    __table_args__ = {"schema": "public"}

    idlanguemaitrisee: Mapped[int] = mapped_column(Integer, primary_key=True, autoincrement=True)
    agent_id: Mapped[str] = mapped_column(
        String(255),
        ForeignKey("public.ga_agent.matricule"),
        index=True
    )
    langue: Mapped[Optional[str]] = mapped_column(String(100))
    niveauecrit: Mapped[Optional[str]] = mapped_column(String(100))
    niveaulu: Mapped[Optional[str]] = mapped_column(String(100))
    niveauparle: Mapped[Optional[str]] = mapped_column(String(100))

    agent: Mapped["GaAgent"] = relationship(back_populates="langues_maitrisees")


# ==========================================================
# BDD GPEC (Base 'gpec_db')
# ==========================================================

class GpecCategorie(BaseGpec):
    __tablename__ = "gpec_categorie"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    libelle: Mapped[str] = mapped_column(String(100), unique=True, nullable=False)

    competences: Mapped[List["GpecCompetence"]] = relationship(
        back_populates="categorie", cascade="all, delete-orphan"
    )





class GpecConditionPoste(BaseGpec):
    __tablename__ = "gpec_condition_poste"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    libelleposte: Mapped[Optional[str]] = mapped_column("libelle", String)
    code_poste: Mapped[Optional[str]] = mapped_column("codeposte", String, index=True)
    temp_ST_Poste: Mapped[Optional[int]] = mapped_column(Integer)
    anciennete: Mapped[Optional[int]] = mapped_column(Integer)
    age_max: Mapped[Optional[int]] = mapped_column(Integer)
    ecartClassement: Mapped[Optional[int]] = mapped_column(Integer)
    Exercice_responsabilite: Mapped[Optional[str]] = mapped_column("Exercice", String)

    classements: Mapped[List["GpecConditionClassement"]] = relationship(
        "GpecConditionClassement", back_populates="condition_poste", cascade="all, delete-orphan"
    )
    diplomes: Mapped[List["GpecConditionDiplome"]] = relationship(
        "GpecConditionDiplome", back_populates="condition_poste", cascade="all, delete-orphan"
    )
    sanctions: Mapped[List["GpecSanction"]] = relationship(
        "GpecSanction", back_populates="condition_poste", cascade="all, delete-orphan"
    )

    @property
    def impact_fin(self) -> list:
        return [
            {"event_id": s.event_id, "duree": s.duree}
            for s in self.sanctions
            if s.type_sanction == "impact_fin"
        ]

    @property
    def sanctions_list(self) -> list:
        return [
            {"event_id": s.event_id, "duree": s.duree}
            for s in self.sanctions
            if s.type_sanction == "sanction"
        ]


class GpecConditionClassement(BaseGpec):
    __tablename__ = "gpec_condition_classement"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    condition_poste_id: Mapped[int] = mapped_column(ForeignKey("gpec_condition_poste.id", ondelete="CASCADE"))
    classement: Mapped[str] = mapped_column(String(10))

    condition_poste: Mapped["GpecConditionPoste"] = relationship("GpecConditionPoste", back_populates="classements")


class GpecDiplome(BaseGpec):
    __tablename__ = "gpec_diplome"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    libelle: Mapped[str] = mapped_column(String(100))


class GpecConditionDiplome(BaseGpec):
    __tablename__ = "gpec_condition_diplome"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    condition_poste_id: Mapped[int] = mapped_column(ForeignKey("gpec_condition_poste.id", ondelete="CASCADE"))
    diplome_id: Mapped[int] = mapped_column(ForeignKey("gpec_diplome.id", ondelete="CASCADE"))

    condition_poste: Mapped["GpecConditionPoste"] = relationship("GpecConditionPoste", back_populates="diplomes")
    diplome: Mapped["GpecDiplome"] = relationship("GpecDiplome")


class GpecCompetence(BaseGpec):
    __tablename__ = "gpec_competence"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    code: Mapped[Optional[str]] = mapped_column(String, unique=True)
    libelle: Mapped[Optional[str]] = mapped_column(String)
    categorie_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_categorie.id", ondelete="SET NULL")
    )

    categorie: Mapped[Optional["GpecCategorie"]] = relationship(back_populates="competences")
    evaluations_details: Mapped[List["GpecEvaluationDetail"]] = relationship(
        back_populates="competence", cascade="all, delete-orphan"
    )
    requises_pour_postes: Mapped[List["GpecCompetenceRequise"]] = relationship(
        back_populates="competence", cascade="all, delete-orphan"
    )



class GpecCompetenceRequise(BaseGpec):
    __tablename__ = "gpec_competence_requise"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    codeemplois: Mapped[Optional[str]] = mapped_column(String(255), index=True)
    competence_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_competence.id", ondelete="CASCADE")
    )
    niveau_requis: Mapped[Optional[int]] = mapped_column(Integer)

    competence: Mapped[Optional["GpecCompetence"]] = relationship(back_populates="requises_pour_postes")

    __table_args__ = (
        UniqueConstraint("codeemplois", "competence_id", name="uq_poste_competence"),
        CheckConstraint("niveau_requis >= 1 AND niveau_requis <= 4", name="chk_niveau_requis_valide")
    )


class GpecEvaluation(BaseGpec):
    __tablename__ = "gpec_evaluation"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(String, index=True, nullable=False)
    annee: Mapped[Optional[int]] = mapped_column(Integer)
    date_eval: Mapped[Optional[date]] = mapped_column(Date)
    evaluateur: Mapped[Optional[str]] = mapped_column(String)
    statut: Mapped[Optional[str]] = mapped_column(String, default="Brouillon")
    score_couverture: Mapped[Optional[float]] = mapped_column(Numeric(5,2), nullable=True)

    details: Mapped[List["GpecEvaluationDetail"]] = relationship(
        back_populates="evaluation", cascade="all, delete-orphan"
    )
    ecarts: Mapped[List["GpecEcart"]] = relationship(
        back_populates="evaluation", cascade="all, delete-orphan"
    )

    @property
    def agent_nova(self) -> Optional["GaAgent"]:
        return None

    __table_args__ = (
        UniqueConstraint("matricule", "annee", name="uq_evaluation_matricule_annee"),
    )


class GpecEvaluationDetail(BaseGpec):
    __tablename__ = "gpec_evaluation_detail"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    evaluation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_evaluation.id", ondelete="CASCADE")
    )
    competence_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_competence.id", ondelete="CASCADE")
    )
    niveau_obtenu: Mapped[Optional[int]] = mapped_column(Integer)

    evaluation: Mapped[Optional["GpecEvaluation"]] = relationship(back_populates="details")
    competence: Mapped[Optional["GpecCompetence"]] = relationship(back_populates="evaluations_details")
    plans_developpement: Mapped[List["GpecPlanDeveloppement"]] = relationship(
        back_populates="evaluation_detail", cascade="all, delete-orphan"
    )

    __table_args__ = (
        UniqueConstraint("evaluation_id", "competence_id", name="uq_eval_detail_competence"),
        CheckConstraint("niveau_obtenu >= 1 AND niveau_obtenu <= 4", name="chk_niveau_obtenu_valide"),
    )


class GpecEcart(BaseGpec):
    __tablename__ = "gpec_ecart"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    evaluation_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_evaluation.id", ondelete="CASCADE")
    )
    competence_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_competence.id", ondelete="CASCADE")
    )
    niveau_requis: Mapped[Optional[int]] = mapped_column(Integer)
    niveau_actuel: Mapped[Optional[int]] = mapped_column(Integer)
    ecart: Mapped[Optional[int]] = mapped_column(Integer)
    ecart_normalise: Mapped[Optional[float]] = mapped_column(Numeric(5,2), nullable=True)

    evaluation: Mapped[Optional["GpecEvaluation"]] = relationship(back_populates="ecarts")
    competence: Mapped[Optional["GpecCompetence"]] = relationship()


class GpecPlanDeveloppement(BaseGpec):
    __tablename__ = "gpec_plan_developpement"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    matricule: Mapped[Optional[str]] = mapped_column(String, index=True)
    formation: Mapped[Optional[str]] = mapped_column(String)
    date_prevue: Mapped[Optional[date]] = mapped_column(Date)
    responsable: Mapped[Optional[str]] = mapped_column(String)
    statut: Mapped[str] = mapped_column("status", String, default="planifié")
    competence_manquante: Mapped[Optional[str]] = mapped_column(String)
    valide_admin: Mapped[bool] = mapped_column(Boolean, default=False)
    valide_agent: Mapped[bool] = mapped_column(Boolean, default=False)
    action_formation_recommandee: Mapped[Optional[str]] = mapped_column(String)
    priorite: Mapped[int] = mapped_column(Integer, default=1)
    created_at: Mapped[date] = mapped_column(Date, server_default=func.now(), default=date.today)
    
    evaluation_detail_id: Mapped[Optional[int]] = mapped_column(
        ForeignKey("gpec_evaluation_detail.id", ondelete="CASCADE")
    )

    evaluation_detail: Mapped[Optional["GpecEvaluationDetail"]] = relationship(
        back_populates="plans_developpement"
    )


class GpecPosteVacant(BaseGpec):
    __tablename__ = "gpec_poste_vacant"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    codeemplois: Mapped[Optional[str]] = mapped_column(String(255), index=True)
    condition_id: Mapped[Optional[int]] = mapped_column(Integer, ForeignKey("gpec_condition_poste.id", ondelete="SET NULL"), nullable=True)
    date_publication: Mapped[Optional[date]] = mapped_column(Date)
    est_actif: Mapped[bool] = mapped_column(Boolean, default=True)
    statut: Mapped[str] = mapped_column(String(20), default="OUVERT")


class GpecSanction(BaseGpec):
    __tablename__ = "gpec_sanction"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    condition_poste_id: Mapped[Optional[int]] = mapped_column(ForeignKey("gpec_condition_poste.id", ondelete="CASCADE"))
    type_sanction: Mapped[Optional[str]] = mapped_column(String)
    duree: Mapped[Optional[str]] = mapped_column(String)
    event_id: Mapped[Optional[str]] = mapped_column(String)

    condition_poste: Mapped["GpecConditionPoste"] = relationship("GpecConditionPoste", back_populates="sanctions")

    @property
    def event_nova(self):
        return None

class GpecVoeuMobilite(BaseGpec):
    __tablename__ = "gpec_voeu_mobilite"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(String(255), index=True)
    code_poste: Mapped[str] = mapped_column(String(255), index=True)
    date_voeu: Mapped[date] = mapped_column(Date, default=date.today)
    commentaire: Mapped[Optional[str]] = mapped_column(String)
    priorite: Mapped[int] = mapped_column(Integer, default=1) # 1: Normal, 2: Elevé, 3: Urgent
    statut: Mapped[Optional[str]] = mapped_column(String, default="En attente")
    initiateur: Mapped[str] = mapped_column(String, default="Agent") # "Agent" ou "Manager"

    __table_args__ = (
        UniqueConstraint("matricule", "code_poste", name="uq_voeu_agent_poste"),
    )

class GpecHistoriqueMobilite(BaseGpec):
    __tablename__ = "mobilites_validees"

    id: Mapped[int] = mapped_column(primary_key=True, autoincrement=True)
    matricule: Mapped[str] = mapped_column(String(255), index=True)
    agent_nom: Mapped[str] = mapped_column(String(255))
    ancien_poste: Mapped[str] = mapped_column(String(255))
    nouveau_poste: Mapped[str] = mapped_column(String(255))
    classement: Mapped[Optional[str]] = mapped_column(String(50))
    date_validation: Mapped[date] = mapped_column(Date, default=date.today)
    statut: Mapped[str] = mapped_column(String(50), default="Validée")
