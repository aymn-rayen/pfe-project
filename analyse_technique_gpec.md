# 📋 Analyse Technique Complète du Système GPEC
## Rapport d'Expertise — Soutenance de Projet

**Projet** : Système de Gestion Prévisionnelle des Emplois et des Compétences (GPEC)
**Organisation** : Sonelgaz
**Date** : Avril 2026

---

# Table des Matières

1. [Architecture Technique Globale](#1-architecture-technique-globale)
2. [Modèle de Données (ORM SQLAlchemy)](#2-modèle-de-données-orm-sqlalchemy)
3. [Interfaces Utilisateur (Frontend React)](#3-interfaces-utilisateur-frontend-react)
4. [Modules Backend (API FastAPI)](#4-modules-backend-api-fastapi)
5. [Algorithmes et Méthodes Métier](#5-algorithmes-et-méthodes-métier)
6. [Synthèse des Endpoints REST](#6-synthèse-des-endpoints-rest)
7. [Évaluation Critique du Système](#7-évaluation-critique-du-système)

---

# 1. Architecture Technique Globale

## 1.1 Diagramme d'Architecture

```
┌──────────────────────────────────────────────────────────────────┐
│                     COUCHE PRÉSENTATION                         │
│   React.js (Vite) + Vanilla CSS + Recharts + Framer Motion      │
│   Port : 5173                                                    │
└────────────────────────────┬─────────────────────────────────────┘
                             │ HTTP REST (JSON)
                             │ CORS autorisé
                             ▼
┌──────────────────────────────────────────────────────────────────┐
│                     COUCHE MÉTIER (API)                          │
│   FastAPI (Python 3.10+) + Uvicorn                               │
│   Port : 8000                                                    │
│   ┌─────────────┬──────────────┬───────────────┬───────────────┐ │
│   │  agents.py  │ evaluation.py│  matching.py  │   plans.py    │ │
│   │  postes.py  │competences.py│               │               │ │
│   └──────┬──────┴──────┬───────┴───────┬───────┴───────┬───────┘ │
│          └─────────────┴───────────────┘               │         │
│                        │ crud.py (Logique Métier)       │         │
│                        │ services/recommendation_service│         │
└────────────────────────┼───────────────────────────────┼─────────┘
                         │                               │
           ┌─────────────┴──────────┐    ┌──────────────┴────────┐
           │    PostgreSQL           │    │   PostgreSQL           │
           │  BDD "gpec" (NOVA-RH)   │    │  BDD "gpec_db" (GPEC)  │
           │  Lecture seule          │    │  Lecture/Écriture       │
           │  Agents, Formations,    │    │  Compétences, Évals,   │
           │  Événements carrière    │    │  Écarts, Conditions,   │
           │                         │    │  Plans, Succession     │
           └─────────────────────────┘    └────────────────────────┘
```

## 1.2 Stack Technologique

| Couche | Technologie | Rôle |
|:---|:---|:---|
| **Frontend** | React 18 + Vite | SPA, interface moderne et réactive |
| **Styling** | Vanilla CSS (Design System) | Contrôle total, design premium |
| **Icônes** | Lucide React | Bibliothèque d'icônes SVG |
| **Graphiques** | Recharts | Radar Charts, Bar Charts, Pie Charts |
| **Animations** | Framer Motion | Transitions fluides, micro-animations |
| **Backend** | FastAPI (Python) | API REST haute performance, doc Swagger |
| **ORM** | SQLAlchemy 2.0 (Mapped) | Mapping objet-relationnel typé |
| **Validation** | Pydantic v2 | Schémas de validation des données |
| **BDD** | PostgreSQL (×2 instances) | Persistance relationnelle |
| **NLP/ML** | RapidFuzz + Pandas | Matching textuel pour recommandations |

## 1.3 Architecture Hybride à Double Base de Données

Le système repose sur une **architecture à double source de données** — un choix architectural stratégique :

### Base NOVA-RH (`gpec`) — Lecture Seule
Contient les données administratives héritées du SIRH existant :
- `ga_agent` : Informations personnelles des agents (matricule, nom, date de naissance, emploi)
- `t_event_carriere` : Historique des événements de carrière (mutations, sanctions)
- `ga_formationsuivie` : Formations suivies par les agents
- `ga_formationinitiale` : Diplômes et formations initiales
- `t_ref_emplois` : Référentiel des emplois
- `t_ref_event_carriere` : Référentiel des types d'événements (codes famille X = sanction, Y = impact financier)
- `prom_av_note_annuel` : Notes annuelles de promotion

### Base GPEC (`gpec_db`) — Lecture/Écriture
Contient les données métier créées par le module GPEC :
- `gpec_competence` : Catalogue des compétences
- `gpec_categorie` : Catégorisation des compétences
- `gpec_competence_requise` : Niveaux requis par emploi (matrice poste/compétence)
- `gpec_evaluation` + `gpec_evaluation_detail` : Fiches d'évaluation et notations
- `gpec_ecart` : Résultats du calcul des écarts (Skill Gap)
- `gpec_condition_poste` : Critères d'éligibilité pour les postes
- `gpec_sanction` / `gpec_diplome` : Conditions associées aux postes
- `gpec_plan_developpement` : Plans de développement individuels
- `gpec_poste_vacant` : Postes publiés en mobilité interne

### Connexion (database.py)

```python
# Deux engines SQLAlchemy distincts
URL_NOVA = "postgresql://postgres:1234@localhost/gpec"
URL_GPEC = "postgresql://postgres:1234@localhost/gpec_db"

engine_nova = create_engine(URL_NOVA)
engine_gpec = create_engine(URL_GPEC)

# Deux DeclarativeBases distinctes
BaseNova = declarative_base()  # Modèles NOVA-RH
BaseGpec = declarative_base()  # Modèles GPEC

# Injection de dépendance FastAPI
def get_db_nova():
    db = SessionNova()
    try:
        yield db
    finally:
        db.close()
```

### 1.4 Gestion de l'Intégrité Référentielle Inter-Schémas (Points de Vigilance)

L'utilisation de deux bases de données distinctes (Hybrid Architecture) introduit un défi technique : l'impossibilité d'utiliser des contraintes de clés étrangères (FK) SQL natives entre les schémas. Le système utilise des **"Clés Douces"** (Soft Keys) basées sur le `matricule` et le `codeemplois`.

Pour garantir l'intégrité et répondre aux exigences du jury, trois niveaux de sécurité ont été implémentés :

#### A. Validation à l'Écriture (Contrôle Actif)
Lors de chaque création ou modification dans le module GPEC, le backend effectue une validation synchrone :
- **Création d'évaluation** : Vérifie l'existence réelle du `matricule` dans NOVA-RH avant d'autoriser l'insertion.
- **Configuration de poste** : Vérifie la validité du `code_poste` dans le référentiel des emplois NOVA-RH.
- *Fichiers concernés* : `crud.py` (méthodes `create_evaluation`, `create_condition_poste`).

#### B. Audit d'Intégrité (Détection d'Anomalies)
Un service dédié (`IntegrityService`) permet de scanner périodiquement la base GPEC pour identifier les données orphelines résultant de suppressions ou modifications dans NOVA-RH :
- **Détection des Agents Sortis** : Analyse les matricules présents dans GPEC mais absents de NOVA-RH.
- **Détection des Emplois Obsolètes** : Identifie les codes emplois ayant changé ou ayant été supprimés dans le SIRH source.

#### C. Stratégie de Remédiation
En cas d'anomalie détectée, le système privilégie la **Conservation Historique** plutôt que la suppression :
1. **Agents supprimés** : Les évaluations sont conservées pour l'archivage légal et statistique mais marquées comme "Agent Sorti".
2. **Changement de Code Emploi** : Une procédure de migration (`migrate_job_code`) permet de reporter les compétences requises d'un ancien code vers un nouveau pour éviter les données orphelines.

---

# 2. Modèle de Données (ORM SQLAlchemy)

## 2.1 Entités NOVA-RH (Lecture Seule)

### GaAgent (Table : `ga_agent`)
L'entité centrale du système. Représente un collaborateur.

| Attribut | Type SQL | Description |
|:---|:---|:---|
| `matricule` | String(255), PK | Identifiant unique RH |
| `nom` / `prenom` | String(255) | Identité |
| `date_naissance` | Date | Utilisé pour calculer l'âge |
| `date_recrutement` | Date | Utilisé pour calculer l'ancienneté |
| `emploi` | String(255), FK → `t_ref_emplois` | Code emploi actuel |
| `libelleemploi` | String(255) | Libellé du poste |
| `sexe` | String(1) | M/F |
| `classementpersonnel` | String(255) | Grade/échelon |

**Propriété calculée** :
```python
@property
def age(self) -> Optional[int]:
    if self.date_naissance:
        today = date.today()
        return today.year - self.date_naissance.year - (
            (today.month, today.day) < (self.date_naissance.month, self.date_naissance.day)
        )
    return None
```
→ Calcul précis de l'âge avec correction du jour anniversaire.

**Relations** :
- `events_carriere` → `TEventCarriere` (historique sanctions, mutations)
- `formations_suivies` → `GaFormationSuivie` (formations continues)
- `formations_initiales` → `GaFormationInitiale` (diplômes)
- `langues_maitrisees` → `GaLangueMaitrisee`
- `notes_annuelles` → `PromAvNoteAnn`

### TEventCarriere (Table : `t_event_carriere`)
Historique de tous les événements de carrière d'un agent.

| Attribut | Description |
|:---|:---|
| `matricule` | FK → ga_agent (PK composite) |
| `date_event` | Date de l'événement (PK composite) |
| `code_event` | FK → t_ref_event_carriere (PK composite) |
| `intituleevent` | Description textuelle |

**Rôle critique** : Utilisé par le moteur de matching pour vérifier si un agent a des sanctions actives (famille X ou Y).

### TRefEmplois (Table : `t_ref_emplois`)
Référentiel des emplois de l'organisation.

| Attribut | Description |
|:---|:---|
| `codeemplois` | PK — Code unique de l'emploi |
| `libellelongemplois` | Libellé complet |
| `libellecourtemplois` | Libellé abrégé |
| `chef_dep_div` | Boolean — Poste de responsabilité |

## 2.2 Entités GPEC (Lecture/Écriture)

### GpecCompetence (Table : `gpec_competence`)
```
id (PK, auto) | code (unique) | libelle | categorie_id (FK → gpec_categorie)
```
- Reliée à `GpecCategorie` (Many-to-One)
- Reliée à `GpecCompetenceRequise` (One-to-Many) : les niveaux requis par poste
- Reliée à `GpecEvaluationDetail` (One-to-Many) : les notes obtenues

### GpecCompetenceRequise (Table : `gpec_competence_requise`)
**La matrice Poste × Compétence** — pivot de tout le système.

| Attribut | Contrainte | Description |
|:---|:---|:---|
| `codeemplois` | Index | Code de l'emploi cible |
| `competence_id` | FK, CASCADE | Compétence requise |
| `niveau_requis` | CHECK 1-4 | Niveau exigé (1=Absente, 4=Acquise) |

Contrainte d'unicité : `UniqueConstraint("codeemplois", "competence_id")` — Empêche les doublons.

### GpecEvaluation (Table : `gpec_evaluation`)

| Attribut | Description |
|:---|:---|
| `id` | PK auto-incrémentée |
| `matricule` | Clé vers NOVA-RH (pas une FK SQL car cross-database) |
| `date_eval` | Date de l'évaluation |
| `evaluateur` | Nom de l'évaluateur |
| `statut` | `"Brouillon"` ou `"Confirmé"` |
| `score_couverture` | Numeric(5,2) — Score global calculé automatiquement |

Contrainte : `UniqueConstraint("matricule", "annee")` — Un agent ne peut être évalué qu'une fois par année.

### GpecEvaluationDetail (Table : `gpec_evaluation_detail`)
Ligne de détail d'une évaluation — une note par compétence.

| Attribut | Contrainte |
|:---|:---|
| `evaluation_id` | FK, CASCADE |
| `competence_id` | FK, CASCADE |
| `niveau_obtenu` | CHECK 1-4 |

### GpecEcart (Table : `gpec_ecart`)
Résultat persisté du calcul Skill Gap.

| Attribut | Description |
|:---|:---|
| `evaluation_id` | FK → évaluation source |
| `competence_id` | FK → compétence mesurée |
| `niveau_requis` | Copie du requis au moment du calcul |
| `niveau_actuel` | Copie de la note obtenue |
| `ecart` | `niveau_actuel - niveau_requis` (entier) |
| `ecart_normalise` | `ecart / niveau_requis` (décimal -1.0 à +1.0) |

### GpecConditionPoste (Table : `gpec_condition_poste`)
Définit les **critères d'éligibilité RH** pour accéder à un poste.

| Attribut | Type | Description |
|:---|:---|:---|
| `code_poste` | String, Index | Code emploi cible |
| `libelleposte` | String | Nom du poste |
| `anciennete` | Integer | Années minimales d'ancienneté |
| `age_max` | Integer | Âge maximum autorisé |
| `temp_ST_Poste` | Integer | Temps de stationnement minimal |
| `is_critique` | Boolean | **Flag crucial** — Si `true`, le poste apparaît dans le plan de succession |
| `ecartClassement` | String | Écart de classement autorisé |

**Sous-relations** (cascade delete-orphan) :
- `classements` → `GpecConditionClassement` : grades autorisés
- `diplomes` → `GpecConditionDiplome` → `GpecDiplome` : diplômes requis
- `sanctions` → `GpecSanction` : événements bloquants (event_id + durée d'expiration)

### GpecPlanDeveloppement (Table : `gpec_plan_developpement`)

| Attribut | Description |
|:---|:---|
| `matricule` | Agent concerné |
| `formation` | Intitulé de la formation |
| `date_prevue` | Date prévue |
| `responsable` | Responsable du suivi |
| `status` | `"planifié"`, `"en cours"`, `"terminé"` |
| `evaluation_detail_id` | FK optionnelle → lien avec l'écart source |

---

# 3. Interfaces Utilisateur (Frontend React)

Le frontend comporte **15 pages** React organisées en modules fonctionnels. Chaque page est une SPA avec état local (`useState`) et données serveur via **React Query** (hooks personnalisés).

---

## 3.1 Dashboard (`Dashboard.jsx`) — Tableau de Bord Exécutif

**Rôle** : Vue consolidée et stratégique de l'ensemble du système GPEC. Page d'accueil du décideur RH.

**Données affichées** :
| Élément | Source | Méthode |
|:---|:---|:---|
| Total Agents | `useAgents()` → `GET /agents/` | Comptage client-side |
| Agents Évalués | `useEvaluations()` → `GET /evaluations/` | `evaluations.length` |
| Postes Vacants | `usePostesVacants()` → `GET /postes/vacants/` | Comptage |
| Points d'Écart | Calcul dans `useMemo()` | `∑ |ecart|` sur toutes les évaluations |
| Taux de Couverture | Calcul dans `useMemo()` | `(evalsWithGap / totalEvals) × 100` |

**Visualisations** :
1. **Bar Chart horizontal** : Top 8 compétences les plus lacunaires, agrégées depuis les écarts de toutes les évaluations.
2. **Pie Chart (Donut)** : Distribution des niveaux de maîtrise (Débutant à Expert).
3. **Bar Chart vertical** : Pyramide démographique des âges (tranches : <25, 25-34, 35-44, 45-54, 55+).
4. **Alertes dynamiques** : Postes vacants urgents + agents sans évaluation.
5. **Dernières évaluations** : Liste scrollable des 6 dernières fiches avec statut.

**Technologies UI** : `KPICard` avec `framer-motion` (stagger animation), `Recharts` (ResponsiveContainer).

---

## 3.2 Agents (`Agents.jsx`) — Annuaire des Collaborateurs

**Rôle** : Annuaire complet avec recherche en temps réel et pagination.

**Fonctionnalités** :
- **Recherche multi-champs** : Nom, Prénom, Matricule, Libellé Emploi (filtre `ilike` côté serveur)
- **Pagination client-side** : 10 agents/page, navigation avec boutons Précédent/Suivant
- **Avatars dynamiques** : Initiales colorées générées algorithmiquement (hash du matricule → palette HSL)
- **Navigation** : Clic sur une ligne → `navigate('/agents/{matricule}')` vers le détail

**Hook utilisé** : `useAgents(search)` → `GET /agents/?search={search}`

---

## 3.3 Détail Agent (`AgentDetail.jsx`) — Profil Enrichi

**Rôle** : Fiche complète d'un agent avec 5 onglets.

**Onglets** :

### Onglet "Profil"
Affiche les informations personnelles (nom, matricule, date de naissance) et professionnelles (emploi, classement, GSP, date de recrutement).

### Onglet "Formations"
Timeline chronologique des formations suivies. Données depuis `useAgentFormations(matricule)` → `GET /agents/{matricule}/formations`.

### Onglet "Évaluations"
Liste des évaluations de l'agent avec statut (Brouillon/Confirmé), date, nombre de compétences notées et d'écarts calculés.

### Onglet "Compétences" — Radar Chart
**Visualisation clé du système** : Graphique Radar (araignée) superposant le profil acquis (bleu, plein) au profil requis (rouge, pointillé).

```
RadarChart :
- Axe : Compétence (libellé)
- Série 1 (Acquis) : niveau_obtenu de la dernière évaluation
- Série 2 (Requis) : niveau_requis du poste actuel
```

Inclut le bouton **"Calculer les écarts"** qui déclenche `POST /evaluations/{eval_id}/calculer-ecarts`.

### Onglet "Recommandations"
Affiche les suggestions de formation générées par le moteur de recommandation intelligent. Chaque carte montre :
- La compétence déficitaire
- L'écart normalisé en pourcentage
- Les thèmes de formation suggérés (badges)

---

## 3.4 Référentiel des Compétences (`Competences.jsx`)

**Rôle** : CRUD complet du catalogue de compétences avec catégorisation.

**Fonctionnalités** :
- Création/Modification/Suppression de compétences (code, libellé, catégorie)
- Gestion des catégories (CRUD séparé)
- Association des compétences aux catégories fonctionnelles

**Endpoints** : `GET/POST/PUT/DELETE /competences/` et `/competences/categories/`

---

## 3.5 Compétences par Poste (`PosteDetail.jsx` / `Postes.jsx`)

**Rôle** : Définir la matrice **Poste × Compétence** — les niveaux requis pour chaque emploi.

**Fonctionnalités** :
- Sélection d'un emploi depuis le référentiel NOVA-RH
- Grille interactive de notation (1 à 4) pour chaque compétence
- **Sauvegarde Bulk** (`POST /postes/{code}/competences/bulk`) — synchronisation complète en une seule requête
- Affichage du nombre de compétences configurées par poste

**Méthode de synchronisation** (`bulk_upsert_competences_requises`) :
1. Récupère les compétences existantes pour le poste
2. **DELETE** : Supprime celles qui ne sont plus dans la liste ou dont le niveau ≤ 1
3. **UPDATE** : Met à jour le niveau des existantes
4. **INSERT** : Crée les nouvelles entrées

---

## 3.6 Conditions de Poste (`ConditionsPoste.jsx`)

**Rôle** : Configurer les **critères d'éligibilité RH** pour accéder à un poste (Phase 1 du matching).

**Formulaire de saisie** :
- **Code poste** : Sélection depuis le référentiel NOVA-RH (validé côté backend)
- **Ancienneté minimale** : En années
- **Âge maximum** : En années
- **Temps de stationnement** : Années minimum au poste actuel
- **Diplômes requis** : Multi-sélection (tags)
- **Événements bloquants (Sanctions)** : Sélection dynamique des événements de type X/Y depuis NOVA-RH avec durée d'expiration
- **Flag « Poste Critique »** : Toggle → active la visibilité dans le plan de succession

---

## 3.7 Module d'Évaluation (`Evaluations.jsx`) — Workflow en 3 Étapes

**Rôle** : Évaluer les compétences d'un collaborateur via un workflow guidé (Stepper UI).

### Étape 1 — Sélection de l'Agent
- Recherche dynamique avec dropdown auto-complete
- Sélection directe depuis une liste déroulante
- Aperçu de la fiche agent sélectionné (avatar, emploi, matricule)

### Étape 2 — Grille de Notation
- Les compétences affichées sont **dynamiquement chargées** depuis les compétences requises du poste de l'agent (`useJobRequirements(emploi)`)
- Notation sur une échelle de 1 à 4 (boutons circulaires) :
  - 1 = Absente (gris)
  - 2 = À développer (orange)
  - 3 = À parfaire (bleu)
  - 4 = Acquise (vert)
- Champ "Nom de l'évaluateur"

### Étape 3 — Analyse et Résultats
- **Calcul automatique des écarts** via `POST /evaluations/{id}/calculer-ecarts`
- Affichage de chaque écart avec code couleur (vert = conforme, rouge = déficit)
- **Profil Radar** (araignée) acquis vs requis
- Bouton **"Confirmer l'Analyse"** → `PUT /evaluations/{id}` avec `statut: "Confirmé"`

**Historique** : Tableau listant toutes les évaluations avec actions (Détails, Supprimer).

**Processus technique complet** :
```
1. POST /evaluations/       → Crée GpecEvaluation + GpecEvaluationDetail (flush/commit atomique)
2. POST /evaluations/{id}/calculer-ecarts → Calcule GpecEcart + score_couverture
3. PUT /evaluations/{id}    → Statut "Brouillon" → "Confirmé"
```

---

## 3.8 Analyse des Écarts (`Ecarts.jsx`) — Tableau Synthétique

**Rôle** : Vue consolidée des déficits de compétences de tous les agents évalués.

**Structure** : Tableau maître-détail (expandable rows)

**Ligne maître** (par agent) :
- Matricule
- Score de Couverture global (%)
- Distribution visuelle : 🔴 Critiques | 🟡 Modérés | 🟢 Conformes
- Statut décisionnel : "Action requise" ou "Profil Stable"

**Ligne détail** (par compétence, expand au clic) :
- Nom de la compétence + catégorie
- Niveaux requis et acquis (dots visuels 1-4)
- Écart normalisé en % avec badge coloré

**Filtres** :
- Recherche par matricule ou compétence
- Filtre par sévérité : Tous / Conforme (≥0%) / Modéré (0 à -49%) / Critique (≤-50%)

**Export CSV** : Bouton "Exporter Synthèse" → génère un fichier CSV avec les données filtrées.

---

## 3.9 Matching Intelligent (`Matching.jsx`)

**Rôle** : Identifier les agents les plus éligibles pour un poste cible.

**Interface** :
1. **Sélection du poste** : Recherche dynamique + liste déroulante
2. **Bouton "Lancer le matching"** → `GET /matching/{code_poste}`
3. **Tableau des résultats** classé par score global décroissant :
   - Avatar + nom de l'agent
   - Matricule
   - Classement
   - **Score Global** (Cosine Similarity) affiché dans un SVG circulaire animé
   - Badge "✓ Éligible" + motifs de rejet éventuels

**SVG circulaire** :
```jsx
<circle strokeDasharray={`${(score / 100) * 138} 138`} />
```
→ Arc de cercle proportionnel au score, coloré selon le seuil (vert ≥75%, ambre ≥50%, rouge <50%).

---

## 3.10 Plan de Succession (`Succession.jsx`)

**Rôle** : Gestion des postes critiques et identification des successeurs potentiels.

**Architecture Lazy Loading** :
1. `GET /matching/succession/plan` → Récupère la liste des postes marqués `is_critique = true` (rapide, sans calcul)
2. `GET /matching/succession/plan/{code_poste}` → Calcule les successeurs à la volée uniquement pour le poste sélectionné

**Interface** :
- **Panneau gauche** : Liste des postes critiques (cartes cliquables avec badge "Critique")
- **Panneau droit** : Détail des successeurs avec :
  - Nom, score (%), indicateur de niveau de préparation
  - Barre de progression verticale colorée

**Classification des successeurs** :
| Score | Niveau | Couleur |
|:---|:---|:---|
| ≥ 75% | 🟢 Prêt maintenant | Vert |
| 50-74% | 🟡 Dans 1 an | Ambre |
| < 50% | 🔵 Dans 3 ans | Indigo |

---

## 3.11 Autres Interfaces

### Mobilité (`Mobilite.jsx`)
Gestion des postes vacants : publication, recherche, changement de statut (OUVERT → EN_COURS → POURVU → CLOTURÉ).

### Plans de Développement (`Plans.jsx`)
CRUD des plans de formation individuels : planification, suivi du statut, lien avec les écarts source.

### Rapports (`Rapports.jsx`)
Fonctionnalités d'export et de reporting.

---

# 4. Modules Backend (API FastAPI)

## 4.1 Point d'Entrée (`main.py`)

```python
app = FastAPI(
    title="SIRH GPEC Sonelgaz",
    description="Module de Gestion Prévisionnelle des Emplois et des Compétences"
)
```

**6 Routers** enregistrés avec préfixes REST :

| Router | Préfixe | Tag Swagger |
|:---|:---|:---|
| `agents.router` | `/agents` | Agents |
| `competences.router` | `/competences` | Compétences |
| `evaluation.router` | `/evaluations` | Évaluations |
| `postes.router` | `/postes` | Postes |
| `matching.router` | `/matching` | Matching |
| `plans.router` | `/plans` | Plans de Développement |

**Événement Startup** : Création automatique des tables via `metadata.create_all()` pour les deux bases.

## 4.2 Module Agents (`agents.py` + `crud.py`)

### `get_agents(db, search)`
- **Requête** : `SELECT * FROM ga_agent` avec filtre `ilike` multi-champs
- **Limite** : 20 000 agents maximum
- **Filtre** : Nom, prénom, matricule, libellé emploi

### `get_agent_by_matricule(db, matricule)`
- Requête simple par clé primaire

### `get_formations_by_agent(db, matricule)`
- Récupère l'historique des formations suivies depuis NOVA-RH

## 4.3 Module Compétences (`competences.py` + `crud.py`)

CRUD complet implémenté avec le pattern :
```
create_competence()  → INSERT + commit + refresh
get_competences()    → SELECT + joinedload(categorie)
update_competence()  → dict(exclude_unset=True) + setattr dynamique
delete_competence()  → DELETE + commit avec rollback on error
```

Même pattern pour les catégories (`create_categorie`, `get_categories`, `update_categorie`, `delete_categorie`).

## 4.4 Module Évaluations (`evaluation.py` + `crud.py`)

### `create_evaluation(db_gpec, db_nova, eval_data)`
**Transaction atomique cross-database** :
```python
# 1. Valider l'agent dans NOVA-RH
agent = get_agent_by_matricule(db_nova, eval_data.matricule)
if not agent:
    raise ValueError("Agent introuvable dans NOVA-RH")

# 2. Créer l'évaluation dans GPEC
db_eval = GpecEvaluation(...)
db_gpec.add(db_eval)
db_gpec.flush()  # ← Important : obtenir l'ID sans commit

# 3. Créer les détails (batchés)
details = [GpecEvaluationDetail(evaluation_id=db_eval.id, ...) for d in data]
db_gpec.add_all(details)
db_gpec.commit()  # ← Tout ou rien
```

**Point technique** : Le `flush()` avant le `commit()` permet d'obtenir l'`id` auto-généré de l'évaluation pour l'associer aux détails, tout en gardant la transaction atomique.

### `calculate_skill_gap(db_gpec, db_nova, eval_id)` ⭐
**Méthode critique** — Cœur du système d'analyse des écarts.

**Algorithme détaillé** :

```
ENTRÉE : eval_id (identifiant de l'évaluation)
SORTIE : Liste des écarts calculés + score de couverture

1. Récupérer l'évaluation → matricule
2. Récupérer l'agent depuis NOVA-RH → code emploi actuel
3. Récupérer les compétences requises du poste (gpec_competence_requise)
4. Récupérer les notes de l'évaluation (gpec_evaluation_detail)
5. PURGER les anciens écarts (DELETE WHERE evaluation_id = ?)
6. POUR CHAQUE compétence requise :
     a. niveau_actuel = notes[competence_id] ou 0
     b. ecart = niveau_actuel - niveau_requis
     c. ecart_normalise = ecart / niveau_requis (arrondi à 2 décimales)
     d. INSÉRER dans gpec_ecart
     e. Accumuler somme_obtenus et somme_requis
7. score_couverture = (somme_obtenus / somme_requis) × 100
8. Mettre à jour evaluation.score_couverture
9. COMMIT
```

**Formules mathématiques** :

$$\text{Écart Simple} = N_{\text{obtenu}} - N_{\text{requis}}$$

$$\text{Écart Normalisé} = \frac{N_{\text{obtenu}} - N_{\text{requis}}}{N_{\text{requis}}}$$

$$\text{Score de Couverture} = \frac{\sum N_{\text{obtenu}}}{\sum N_{\text{requis}}} \times 100$$

## 4.5 Module Postes (`postes.py` + `crud.py`)

### `list_emplois(q, db_nova, db_gpec)`
Enrichissement cross-database : récupère les emplois depuis NOVA-RH puis compte les compétences associées dans GPEC via une requête d'agrégation `func.count()`.

### `bulk_save_job_skills(codeemplois, data)`
**Synchronisation Full-Sync** des compétences requises en une seule transaction :
```python
# 1. Charger l'existant → dict {competence_id: db_object}
# 2. Identifier les entrées valides (niveau > 1)
# 3. DELETE : supprimer les entrées absentes du payload
# 4. UPDATE : modifier le niveau des entrées existantes
# 5. INSERT : ajouter les nouvelles entrées
# 6. COMMIT (atomique)
```

### `create_condition_poste(db, db_nova, condition)`
Création multi-tables en cascade :
1. Validation du code poste dans NOVA-RH
2. Insertion `GpecConditionPoste` + `flush()`
3. Insertion des classements autorisés
4. Insertion des diplômes (avec UPSERT sur `GpecDiplome`)
5. Insertion des sanctions bloquantes (validation contre le référentiel NOVA-RH famille X/Y)
6. `commit()` atomique

### `list_vacant_posts(db, db_nova)`
Enrichissement multi-sources : pour chaque poste vacant, on récupère le libellé depuis NOVA-RH, les conditions depuis GPEC, et le nombre de compétences requises.

## 4.6 Module Matching (`matching.py` + `crud.py`) ⭐⭐

### Architecture du Matching — Deux endpoints distincts

**1. Matching générique** : `GET /matching/{code_poste}`
→ Retourne les agents éligibles avec score pour n'importe quel poste.

**2. Succession Planning** : `GET /matching/succession/plan/{code_poste}`
→ Même algorithme + classification en niveaux de préparation.

**3. Diagnostic** : `GET /matching/{code_poste}/debug`
→ Retourne TOUS les agents avec la raison précise de leur exclusion (outil d'investigation).

### `get_eligible_agents(db_gpec, db_nova, code_poste, limit)` ⭐⭐⭐
**Méthode la plus complexe du système** — Moteur de matching hybride.

Voir section 5 pour l'analyse algorithmique détaillée.

## 4.7 Module Plans de Développement (`plans.py` + `crud.py`)

CRUD standard pour les plans de développement individuels.

### `get_plans_developpement(db_gpec, db_nova)`
**Pattern d'enrichissement cross-database** :
```python
plans = db_gpec.query(GpecPlanDeveloppement).all()
for plan in plans:
    agent = get_agent_by_matricule(db_nova, plan.matricule)
    if agent:
        plan.agent_name = f"{agent.prenom} {agent.nom}"
return plans
```

## 4.8 Service de Recommandation (`recommendation_service.py`) ⭐

### `get_recommendations_for_agent(db, matricule)`
**Moteur intelligent de recommandation de formations.**

Voir section 5.3 pour l'analyse algorithmique détaillée.

---

# 5. Algorithmes et Méthodes Métier

## 5.1 Algorithme de Skill Gap Analysis (Analyse des Écarts)

### Objectif
Comparer le profil réel d'un agent (résultats d'évaluation) aux exigences de son poste (compétences requises) pour identifier les déficits.

### Formules

**1. Écart Simple** :
```
Écart = Niveau_Obtenu − Niveau_Requis
```
- `> 0` : L'agent dépasse les attentes
- `= 0` : Niveau conforme
- `< 0` : Déficit de compétence

**2. Écart Normalisé** :
```
Eₙ = (Niveau_Obtenu − Niveau_Requis) / Niveau_Requis
```
- Permet de comparer la gravité relative entre compétences de niveaux requis différents
- Exemple : un écart de -1 sur un requis de 2 (Eₙ = -0.50 = -50%) est plus grave qu'un écart de -1 sur un requis de 4 (Eₙ = -0.25 = -25%)

**3. Score de Couverture Global** :
```
SC = (∑ Niveau_Obtenu / ∑ Niveau_Requis) × 100
```

### Classification des sévérités (Frontend)
| Seuil | Niveau | Signification |
|:---|:---|:---|
| Eₙ ≥ 0% | 🟢 Conforme | Compétence satisfaisante |
| -50% < Eₙ < 0% | 🟡 Modéré | Besoin de formation légère |
| Eₙ ≤ -50% | 🔴 Critique | Action de développement urgente |

---

## 5.2 Algorithme de Matching Hybride (Moteur de Succession)

### Vue d'ensemble

Le matching s'effectue en **2 phases séquentielles** pour garantir à la fois la conformité RH et l'adéquation technique.

```
                    ┌─────────────────────┐
                    │  TOUS LES AGENTS    │
                    │  (Base NOVA-RH)     │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │  PHASE 1            │
                    │  Filtrage RH        │
                    │  (Éligibilité)      │
                    │  Booléen: OUI/NON   │
                    └──────────┬──────────┘
                               │ Agents éligibles
                    ┌──────────▼──────────┐
                    │  PHASE 2.1          │
                    │  Weighted Score     │
                    │  ≥ 60% requis       │
                    └──────────┬──────────┘
                               │ Agents qualifiés
                    ┌──────────▼──────────┐
                    │  PHASE 2.2          │
                    │  Cosine Similarity  │
                    │  Classement final   │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │  RÉSULTATS TRIÉS    │
                    │  (Score décroissant) │
                    └─────────────────────┘
```

### Phase 1 : Filtrage d'Éligibilité RH (`is_agent_eligible`)

Chaque agent doit passer **TOUS** les filtres booléens suivants :

#### 1. Filtre Âge
```python
if agent.age > condition.age_max:
    return False, "age"
```

#### 2. Filtre Ancienneté
```python
years_since_recruitment = today.year - agent.date_recrutement.year
if years_since_recruitment < condition.anciennete:
    return False, "anciennete"
```

#### 3. Filtre Temps de Stationnement
```python
if years_since_recruitment < condition.temp_ST_Poste:
    return False, "stationnement"
```

#### 4. Filtre Diplôme (Matching Textuel)
```python
agent_diplomes = [f.libellediplome.lower() for f in agent.formations_initiales]
required_diplomes = [d.diplome.libelle.lower() for d in condition.diplomes]

# Matching par inclusion partielle (substring)
if required_diplomes and not any(
    any(req in ag for ag in agent_diplomes)
    for req in required_diplomes
):
    return False, "diplome"
```
→ Utilise un matching par inclusion textuelle (ex: "ingénieur" matchera "diplôme d'ingénieur d'état").

#### 5. Filtre Sanctions Actives (avec durée d'expiration)
```python
for ev in agent.events_carriere:
    if ev.code_event in blocked_dict:
        duree_str = blocked_dict[ev.code_event]
        years = int(re.search(r'(\d+)', duree_str).group(1))
        
        end_date = ev.date_event + relativedelta(years=years)
        if end_date > today:
            return False, "sanction_active"
```
→ Une sanction expire après `date_evenement + durée_configurée`. Si elle est encore active, l'agent est exclu.

### Optimisation SQL Push-Down

Avant le filtrage en mémoire, le système pré-filtre en SQL :
```python
# Filtre Âge au niveau SQL
min_birth_date = date(today.year - condition.age_max, today.month, today.day)
agents_query = agents_query.filter(GaAgent.date_naissance >= min_birth_date)

# Filtre Ancienneté au niveau SQL
max_recrutement_date = date(today.year - condition.anciennete, ...)
agents_query = agents_query.filter(GaAgent.date_recrutement <= max_recrutement_date)
```
→ Réduit le nombre d'agents chargés en mémoire avant le filtrage Python fin (diplômes, sanctions).

### Protection contre les dates invalides

```python
# with_loader_criteria filtre les relations avec dates > 9999 
# avant que Python ne tente de les convertir
with_loader_criteria(
    GaFormationInitiale,
    lambda cls: (cls.dateobtention == None) | (cls.dateobtention <= date(9999,12,31))
)
```
→ Protège contre les données corrompues du SIRH legacy.

### Phase 2.1 : Weighted Score (Couverture des Prérequis)

**Formule** :

$$S_w = \frac{\sum \min(A_i, P_i)}{\sum P_i} \times 100$$

Où :
- $A_i$ = Niveau obtenu par l'agent pour la compétence $i$
- $P_i$ = Niveau requis pour la compétence $i$
- $\min(A_i, P_i)$ = Le surplus de compétence n'est pas comptabilisé

**Implémentation** :
```python
sum_pi = sum(req_vector)        # Somme des niveaux requis
sum_min = sum(min(a, p) for a, p in zip(ag_vector, req_vector))
score_weighted = round(sum_min / sum_pi * 100, 2)
```

**Seuil d'exclusion** : `SEUIL_WEIGHTED = 60.0`
→ Un agent dont le Weighted Score < 60% est exclu silencieusement.

**Justification du `min(A, P)`** : Un agent noté 4/4 dans une compétence requise à 2/4 n'apporte que 2 points, pas 4. Cela empêche un "spécialiste mono-compétence" de passer le seuil grâce à un seul score élevé.

### Phase 2.2 : Cosine Similarity (Alignement du Profil)

**Formule** :

$$\text{Score} = \frac{\vec{A} \cdot \vec{P}}{||\vec{A}|| \times ||\vec{P}||} \times 100$$

Où :
- $\vec{A}$ = Vecteur des niveaux obtenus par l'agent
- $\vec{P}$ = Vecteur des niveaux requis par le poste
- $\vec{A} \cdot \vec{P}$ = Produit scalaire
- $||\vec{A}||$ = Norme euclidienne du vecteur agent

**Implémentation** :
```python
dot_product = sum(a * b for a, b in zip(req_vector, ag_vector))
normA = math.sqrt(sum(a * a for a in req_vector))
normB = math.sqrt(sum(b * b for b in ag_vector))

if normA > 0 and normB > 0:
    sim = dot_product / (normA * normB)
    score_global = int(sim * 100)
```

**Interprétation** :
- Mesure l'**angle** entre le profil de l'agent et le profil idéal
- Un score de 100% = profil parfaitement aligné en termes de priorités
- Insensible à la magnitude (un agent uniformément plus faible mais bien réparti peut scorer haut)

### Récupération des évaluations — Stratégie Bulk

```python
# Récupération en masse de TOUTES les évaluations confirmées des agents éligibles
all_evals = db_gpec.query(GpecEvaluation).filter(
    GpecEvaluation.matricule.in_(matricules),
    GpecEvaluation.statut == "Confirmé"
).all()

# Conservation de la DERNIÈRE évaluation par agent
latest_evals_map = {}
for ev in all_evals:
    existing = latest_evals_map.get(ev.matricule)
    if not existing or ev.date_eval > existing.date_eval:
        latest_evals_map[ev.matricule] = ev
```
→ Évite N requêtes individuelles (1 requête bulk pour tous les agents).

### Classement Final et Classification

```python
# Tri par Cosine Similarity décroissante
results.sort(key=lambda x: x["score_global"], reverse=True)

# Classification pour le plan de succession
if score >= 75:  niveau = "Prêt maintenant"
elif score >= 50: niveau = "Dans 1 an"
else:             niveau = "Dans 3 ans"
```

---

## 5.3 Algorithme de Recommandation de Formations

### Architecture du Service

Le service `recommendation_service.py` implémente un **moteur hybride** combinant :
1. **Classification par mots-clés** (règles expertes)
2. **Matching textuel flou** (RapidFuzz)

### Source de Données
- Fichier CSV nettoyé : `themes_final_canonique.csv` (thèmes de formation canoniques)
- Table `gpec_ecart` : Écarts des agents

### Dictionnaire de Familles Thématiques (Knowledge Base)

```python
THEME_FAMILIES = {
    "SECURITE":    ["SECURITE", "SECOUR", "HSE", "RISQUE", "INCENDIE"],
    "ELECTRICITE": ["ELECTRIC", "ELEC", "BT", "HT", "TENSION", "TRANSFORMATEUR"],
    "INFORMATIQUE":["INFORMATIQUE", "IT", "SQL", "PYTHON", "JAVA", "ORACLE"],
    "MANAGEMENT":  ["MANAGEMENT", "PROJECT", "PMBOK"],
    "BUREAUTIQUE":["EXCEL", "WORD", "ACCESS", "POWERPOINT"],
    ...
}
```

### Algorithme Détaillé

```
ENTRÉE : matricule d'un agent
SORTIE : Liste de recommandations {compétence, écart, thèmes}

1. Récupérer les écarts CRITIQUES (ecart_normalise ≤ -0.50)
   → Seuil strict : seuls les déficits de 50%+ sont traités

2. Charger les thèmes de formation disponibles (CSV)

3. POUR CHAQUE écart critique :
   a. Extraire le libellé de la compétence (UPPERCASE)
   
   b. Stratégie A — Classification par mots-clés :
      POUR CHAQUE famille dans THEME_FAMILIES :
        SI un mot-clé de la famille est contenu dans le libellé :
          target_family = cette famille
          BREAK
   
   c. Stratégie B — Matching textuel flou (RapidFuzz) :
      matches = process.extract(
          libellé_compétence,
          available_themes,
          scorer=fuzz.WRatio,  ← Weighted Ratio
          limit=3               ← Top 3 matches
      )
      Filtrer : score > 50 (seuil de pertinence)
   
   d. Stratégie C — Fallback familial :
      SI aucun match textuel ET famille identifiée :
        Proposer les thèmes de cette famille
   
   e. Retourner la recommandation formatée

SORTIE :
{
    "competence_libelle": "Maintenance Électrique",
    "ecart_normalise": -0.75,
    "famille_detectee": "ELECTRICITE",
    "themes_suggeres": ["Électricité BT", "Maintenance préventive"]
}
```

### Librairie RapidFuzz — WRatio
`fuzz.WRatio` (Weighted Ratio) combine plusieurs algorithmes de similarité textuelle :
- Simple Ratio
- Partial Ratio
- Token Sort Ratio
- Token Set Ratio

Et retourne le meilleur score pondéré. C'est l'algorithme le plus robuste pour la correspondance de chaînes avec variations orthographiques.

---

# 6. Synthèse des Endpoints REST

## Agents
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/agents/` | Liste des agents (avec recherche) |
| GET | `/agents/{matricule}` | Détail d'un agent |
| GET | `/agents/{matricule}/formations` | Formations suivies |

## Compétences
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/competences/` | Catalogue complet |
| POST | `/competences/` | Créer une compétence |
| PUT | `/competences/{code}` | Modifier |
| DELETE | `/competences/{code}` | Supprimer |
| GET/POST/PUT/DELETE | `/competences/categories/...` | CRUD catégories |

## Évaluations
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/evaluations/` | Toutes les évaluations |
| GET | `/evaluations/{id}` | Détail |
| GET | `/evaluations/agent/{matricule}` | Par agent |
| POST | `/evaluations/` | Créer + notations |
| POST | `/evaluations/{id}/calculer-ecarts` | **Calcul Skill Gap** |
| GET | `/evaluations/{id}/ecarts` | Écarts calculés |
| PUT | `/evaluations/{id}` | Mise à jour (statut) |
| DELETE | `/evaluations/{id}` | Suppression cascade |

## Postes & Conditions
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/postes/` | Référentiel NOVA-RH avec enrichissement |
| GET | `/postes/{code}/competences` | Compétences requises |
| POST | `/postes/{code}/competences/bulk` | **Sync Full** compétences |
| GET/POST/PUT/DELETE | `/postes/conditions/...` | CRUD conditions d'éligibilité |
| GET/POST/PATCH | `/postes/vacants/...` | Gestion postes vacants |
| GET | `/postes/diplomes/all` | Référentiel diplômes |
| GET | `/postes/sanctions/ref` | Événements sanctions (NOVA-RH) |

## Matching & Succession
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/matching/{code_poste}` | **Matching hybride** |
| GET | `/matching/{code_poste}/debug` | Diagnostic complet |
| GET | `/matching/succession/plan` | Liste postes critiques |
| GET | `/matching/succession/plan/{code}` | **Successeurs calculés à la volée** |

## Plans & Recommandations
| Méthode | Route | Description |
|:---|:---|:---|
| GET | `/plans/` | Tous les plans |
| POST | `/plans/` | Créer un plan |
| PUT | `/plans/{id}` | Modifier |
| DELETE | `/plans/{id}` | Supprimer |
| GET | `/plans/recommend/{matricule}` | **Recommandations IA** |

---

# 7. Évaluation Critique du Système

## 7.1 Points Forts

| Critère | Évaluation |
|:---|:---|
| **Architecture** | ✅ Séparation claire Frontend/Backend/BDD. Double base de données bien justifiée. |
| **Algorithmes** | ✅ Matching hybride (Weighted + Cosine) rigoureux. Gap Analysis avec normalisation. |
| **Performance** | ✅ Optimisation SQL Push-Down, Bulk queries, Lazy Loading de la succession. |
| **Robustesse** | ✅ Protection dates invalides (`with_loader_criteria`), transactions atomiques (`flush/commit`). |
| **UX/UI** | ✅ Design premium, animations Framer Motion, Stepper workflow, Radar Charts. |
| **Extensibilité** | ✅ Service de recommandation découplé, architecture modulaire. |
| **Données réelles** | ✅ Système alimenté à 100% par des données réelles NOVA-RH. |

## 7.2 Observations Techniques

| Aspect | Observation |
|:---|:---|
| **Recommandation** | Le moteur utilise RapidFuzz (NLP léger) plutôt qu'un modèle ML lourd — choix pragmatique et explicable pour un contexte RH. |
| **Cosine Similarity** | Mesure l'angle et non la distance — un agent uniformément faible mais équilibré pourrait scorer haut. Le Weighted Score corrige ce biais en imposant un seuil de 60% de couverture minimale. |
| **Seuil min(A,P)** | Le plafonnement `min(A_i, P_i)` dans le Weighted Score est un choix métier pertinent : l'excédent de compétence ne compense pas les lacunes. |
| **Lazy Loading** | Le plan de succession ne calcule les successeurs qu'au clic — essentiel pour la scalabilité avec des milliers d'agents. |

## 7.3 Statistiques du Code

| Composant | Fichiers | Lignes de Code |
|:---|:---|:---|
| **crud.py** (Logique métier) | 1 | ~1 066 lignes |
| **models.py** (Modèle données) | 1 | ~448 lignes |
| **schemas.py** (Validation) | 1 | ~351 lignes |
| **API Endpoints** | 6 | ~450 lignes |
| **Frontend Pages** | 15 | ~3 000+ lignes |
| **Service Recommandation** | 1 | ~91 lignes |
| **Total estimé** | ~25 fichiers | **~5 400+ lignes** |

---

> **Conclusion d'expertise** : Ce système GPEC constitue un outil de décision stratégique complet, articulant données RH réelles, algorithmes de matching vectoriel et recommandations semi-intelligentes. L'architecture hybride à double BDD témoigne d'une compréhension fine des contraintes d'intégration avec un SIRH existant. Le pipeline Évaluation → Gap Analysis → Matching → Recommandation → Plan de Développement forme une chaîne de valeur cohérente pour la gestion prévisionnelle des talents.
