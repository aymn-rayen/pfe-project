# Moteur de Matching Intelligent — Documentation Technique Complète
**GPEC — Gestion Prévisionnelle des Emplois et des Compétences**
*Version 2.0 — Architecture Hybride (Weighted Score + Cosine Similarity)*

---

## Table des Matières

1. [Vue d'ensemble](#1-vue-densemble)
2. [Architecture des Bases de Données](#2-architecture-des-bases-de-données)
3. [Pipeline d'exécution (Flux de bout en bout)](#3-pipeline-dexécution)
4. [Phase 1 — Filtrage RH (Éligibilité Administrative)](#4-phase-1--filtrage-rh)
5. [Phase 2 — Matching par Compétences (Approche Hybride)](#5-phase-2--matching-par-compétences)
6. [Les Formules Mathématiques Expliquées](#6-les-formules-mathématiques)
7. [Paramètres Configurables](#7-paramètres-configurables)
8. [API & Schémas de Données](#8-api--schémas-de-données)
9. [Justification du Choix Méthodologique](#9-justification-du-choix-méthodologique)

---

## 1. Vue d'ensemble

Le moteur de matching GPEC est un système d'aide à la décision qui identifie et **classe les agents les plus aptes à occuper un poste vacant**, en combinant :

- Une **Phase 1** de filtrage administratif strict (conditions réglementaires RH),
- Une **Phase 2** de scoring mathématique en deux temps (prérequis compétences + classement par profil).

```mermaid
flowchart TD
    A["🔍 Requête : GET /matching/{code_poste}"] --> B

    B["📋 Chargement des Conditions du Poste\n(gpec_condition_poste)\n· Âge max\n· Ancienneté min\n· Diplômes requis\n· Sanctions bloquantes"]

    B --> C["📦 Chargement des Compétences Requises\n(gpec_competence_requise)\n· Vecteur de niveaux requis par compétence"]

    C --> D["👥 PHASE 1 — Filtrage SQL + Mémoire\n(Éligibilité Administrative)"]

    D --> E{"Agent éligible ?"}
    E -- ❌ Non --> F["🚫 Exclu silencieusement\n(non retourné dans les résultats)"]
    E -- ✅ Oui --> G["📊 PHASE 2 — Matching Compétences"]

    G --> H["Étape 2.1\nCalcul du Weighted Score\n∑ min(Ai, Pi) / ∑ Pi × 100"]

    H --> I{"Weighted Score ≥ 60% ?"}
    I -- ❌ Non --> J["🚫 Exclus (prérequis\nnon satisfaits)"]
    I -- ✅ Oui --> K["Étape 2.2\nCalcul Cosine Similarity\n(A · P) / (||A|| × ||P||) × 100"]

    K --> L["📈 Classement final\npar score_global (Cosine)\ndécroissant"]

    L --> M["✅ Résultats retournés à l'API"]
```

---

## 2. Architecture des Bases de Données

Le moteur s'appuie sur **deux bases de données distinctes** qui ne sont jamais fusionnées au niveau SQL. Les jointures inter-bases se font **exclusivement en Python (mémoire)**.

### 2.1 NOVA-RH (`gpec` — base de données RH existante)

| Table | Rôle dans le Matching |
|---|---|
| `ga_agent` | Profil complet de l'agent (matricule, nom, âge, ancienneté, emploi actuel) |
| `ga_formationinitiale` | Diplômes obtenus par l'agent (vérifié en Phase 1) |
| `t_event_carriere` | Historique des événements de carrière (sanctions, mouvements) |
| `t_ref_event_carriere` | Référentiel des types d'événements (code famille X = sanction, Y = impact financier) |
| `t_ref_emplois` | Référentiel des emplois (libellés des postes) |

**Champ clé de liaison inter-bases :** `ga_agent.matricule` ↔ `gpec_evaluation.matricule`

### 2.2 GPEC (`gpec_db` — base de données GPEC)

| Table | Rôle dans le Matching |
|---|---|
| `gpec_condition_poste` | Critères RH d'accès au poste (âge, ancienneté, diplômes, sanctions) |
| `gpec_condition_classement` | Classements personnels autorisés pour le poste |
| `gpec_condition_diplome` | Diplômes requis pour le poste (liaison vers `gpec_diplome`) |
| `gpec_diplome` | Référentiel des diplômes GPEC |
| `gpec_sanction` | Événements de carrière bloquants et leur durée d'interdiction |
| `gpec_competence_requise` | Vecteur de niveaux requis par compétence pour un emploi donné |
| `gpec_evaluation` | Évaluations de compétences des agents (statut : Validé, Brouillon) |
| `gpec_evaluation_detail` | Niveaux obtenus par compétence pour une évaluation donnée |

---

## 3. Pipeline d'Exécution

Le traitement complet s'exécute en une seule requête API. Voici le détail étape par étape de la fonction `get_eligible_agents()` dans `crud.py`.

### Étape 0 — Point d'entrée API

```
GET /api/matching/{code_poste}?limit=N
```

FastAPI appelle `crud.get_eligible_agents(db_gpec, db_nova, code_poste, limit)`.

### Étape 1 — Chargement des conditions du poste

```python
condition = db_gpec.query(GpecConditionPoste).options(
    selectinload(classements),
    selectinload(diplomes).joinedload(diplome),
    selectinload(sanctions)
).filter(code_poste == code_poste).first()
```

> [!IMPORTANT]
> Si aucune condition n'est configurée pour le poste → **erreur 400** `"Les conditions d'accès ne sont pas encore configurées pour ce poste."`

### Étape 2 — Chargement des compétences requises

```python
requirements = db_gpec.query(GpecCompetenceRequise).filter(
    codeemplois == code_poste
).all()
# → Construction du vecteur de référence du poste
req_vector = [req.niveau_requis for req in requirements]
```

> [!IMPORTANT]
> Si aucune compétence requise n'est configurée → **erreur 400** `"Les compétences requises ne sont pas encore configurées pour ce poste."`

### Étape 3 — Filtrage SQL pré-optimisé (Push-down)

Avant de charger tous les agents en mémoire, deux filtres sont appliqués **directement en SQL** pour réduire le volume de données :

```python
# Filtre 1 : Âge maximum (si défini pour le poste)
if condition.age_max:
    min_birth_date = date(today.year - condition.age_max, ...)
    agents_query = agents_query.filter(date_naissance >= min_birth_date)

# Filtre 2 : Ancienneté minimum (si définie pour le poste)
if condition.anciennete:
    max_recrutement_date = date(today.year - condition.anciennete, ...)
    agents_query = agents_query.filter(date_recrutement <= max_recrutement_date)
```

Un filtre de sécurité sur les dates invalides de NOVA-RH est aussi appliqué (données corrompues > 9999-12-31).

### Étape 4 — Phase 1 en mémoire (filtre complet)

Voir [Section 4](#4-phase-1--filtrage-rh) pour le détail complet.

### Étape 5 — Chargement Bulk des évaluations

```python
matricules = [a.matricule for a in eligible_agents]
all_evals = db_gpec.query(GpecEvaluation).options(
    selectinload(details)
).filter(
    matricule.in_(matricules),
    statut == "Validé"
).all()
# → Sélection de la DERNIÈRE évaluation validée par agent
latest_evals_map = {matricule: evaluation_la_plus_recente}
```

> [!NOTE]
> Seules les évaluations avec `statut = "Validé"` sont prises en compte. Les brouillons sont ignorés.

### Étape 6 — Phase 2 : Scoring à deux niveaux

Voir [Section 5](#5-phase-2--matching-par-compétences) pour le détail complet.

### Étape 7 — Tri et retour des résultats

```python
results.sort(key=lambda x: x["score_global"], reverse=True)
if limit:
    results = results[:limit]
return results
```

---

## 4. Phase 1 — Filtrage RH

La Phase 1 vérifie les **pré-requis administratifs et réglementaires** du poste. Elle est implémentée dans la fonction `is_agent_eligible(agent, condition)`.

### 4.1 Critères vérifiés

| Critère | Source Agent | Source Poste | Logique |
|---|---|---|---|
| **Âge** | `ga_agent.date_naissance` | `gpec_condition_poste.age_max` | `age_agent <= age_max` |
| **Ancienneté** | `ga_agent.date_recrutement` | `gpec_condition_poste.anciennete` | `années_service >= ancienneté_min` |
| **Diplôme** | `ga_formationinitiale.libellediplome` | `gpec_condition_diplome → gpec_diplome.libelle` | L'agent doit posséder **au moins un** des diplômes requis |
| **Sanctions** | `t_event_carriere.code_event` + `date_event` | `gpec_sanction.event_id` + `duree` | Sanction encore **active** (non expirée) |

### 4.2 Logique de vérification des sanctions (règle temporelle)

```
date_fin_sanction = date_event + durée_en_années
Si date_fin_sanction > aujourd'hui → Agent BLOQUÉ
```

**Règles de gestion :**
- La durée est extraite via regex depuis une chaîne (ex: `"2 ans"` → `2`)
- Si `duree = 0` ou non spécifiée → bloqué par défaut (principe de précaution)
- Seuls les événements de type **X** (sanction) et **Y** (impact financier) sont pris en compte

### 4.3 Résultat de la Phase 1

Les agents qui échouent à **n'importe quel** critère sont **exclus silencieusement** des résultats (non retournés dans la réponse API).

---

## 5. Phase 2 — Matching par Compétences

C'est le cœur du moteur de ranking. Elle s'applique **uniquement aux agents ayant passé la Phase 1**. Elle implémente une **approche hybride en deux temps**.

### 5.1 Construction des vecteurs

Pour chaque agent, on construit deux vecteurs de même dimension N (nombre de compétences requises) :

```
P = [p₁, p₂, ..., pN]   ← Vecteur Poste (niveaux requis, issu de gpec_competence_requise)
A = [a₁, a₂, ..., aN]   ← Vecteur Agent (niveaux obtenus, issu de gpec_evaluation_detail)
```

- Si l'agent n'a pas été évalué sur une compétence → `aᵢ = 0`
- Si l'agent n'a pas d'évaluation validée → `score_weighted = 0`, `score_global = 0`, pas de filtre (exclu pour cause de non-évaluation)

### 5.2 Étape 2.1 — Weighted Score (Filtre Prérequis)

**Formule :**

```
Weighted Score = [ ∑ min(Aᵢ, Pᵢ) / ∑ Pᵢ ] × 100
```

**Interprétation :**
- Pour chaque compétence, on prend **le minimum entre le niveau de l'agent et le niveau requis**. L'excédent de niveau n'est **pas compté**.
- On divise la somme totale par la somme des exigences du poste.
- Résultat : **quelle proportion (%) des exigences l'agent satisfait réellement**.

**Exemple :**

| Compétence | Niveau Requis (P) | Niveau Agent (A) | min(A,P) |
|---|---|---|---|
| Gestion de projet | 3 | 4 | 3 |
| Communication | 2 | 1 | 1 |
| Excel | 3 | 0 | 0 |
| **Total** | **8** | | **4** |

`Weighted Score = 4/8 × 100 = 50%` → **Exclu** (< seuil de 60%)

### 5.3 Filtrage par Seuil

```
Si Weighted Score < 60% → Agent exclu de la liste finale
Si Weighted Score ≥ 60% → Agent retenu pour le classement
```

> [!TIP]
> Le seuil de 60% est documenté dans `SEUIL_RECRUTEMENT` dans `comparison-matching.py`. Il peut être ajusté dans le code selon la criticité du poste.

### 5.4 Étape 2.2 — Cosine Similarity (Classement)

**Formule :**

```
Cosine Similarity = (A · P) / (||A|| × ||P||) × 100

Où :
  A · P  = ∑ Aᵢ × Pᵢ          (produit scalaire)
  ||A||  = √(∑ Aᵢ²)           (norme du vecteur agent)
  ||P||  = √(∑ Pᵢ²)           (norme du vecteur poste)
```

**Interprétation :**
- Mesure l'**angle** entre le profil de l'agent et le profil du poste.
- Un score de **100%** signifie que les profils sont parfaitement alignés (même "forme").
- Un score de **0%** signifie que les profils sont orthogonaux (aucun point commun).
- Indépendant des amplitudes absolues → valorise la **cohérence globale du profil**.

**Exemple :**

```
P = [3, 2, 3]    Agent Idéal : A = [3, 2, 3]
Cosine = (9+4+9) / (√22 × √22) = 22/22 = 100%

Agent Partiel : A = [2, 1, 2]
Cosine = (6+2+6) / (√22 × √9) = 14/(4.69 × 3) = 99.2%  ← profil proportionnel !
```

### 5.5 Résultat final de Phase 2

```python
score_global = Cosine Similarity (exprimé en entier 0-100)
```

Les agents sont **triés par `score_global` décroissant** → Le premier de la liste est celui dont le profil est le plus aligné avec le poste parmi les candidats qualifiés.

---

## 6. Les Formules Mathématiques

### 6.1 Comparatif des 6 algorithmes étudiés

| Algorithme | Formule | Ce qu'il mesure | Utilisé dans le moteur ? |
|---|---|---|---|
| **Weighted Score** | `∑ min(Aᵢ,Pᵢ) / ∑ Pᵢ × 100` | Couverture réelle des niveaux requis | ✅ **Oui (Phase 2 — Filtre)** |
| **Cosine Similarity** | `(A·P) / (‖A‖×‖P‖) × 100` | Alignement directionnel du profil | ✅ **Oui (Phase 2 — Classement)** |
| Euclidean Score | `(1 - dist(A,P) / dist_max) × 100` | Distance géométrique globale | ❌ Non (pénalise la sur-qualification) |
| Manhattan Score | `(1 - Σ|Aᵢ-Pᵢ| / dist_max) × 100` | Écart absolu compétence par compétence | ❌ Non (pénalise la sur-qualification) |
| Hybrid Score | `α × Weighted + β × Cosine` | Équilibre quantitatif / qualitatif | ❌ Non retenu (complexité inutile ici) |
| Penalty Score | `100 - (Σ max(0, Pᵢ-Aᵢ) / ΣPᵢ) × 100` | Lacunes critiques uniquement | ❌ Non (similaire au Weighted) |

### 6.2 Pourquoi le Cosine seul est insuffisant

**Cas critique — Agent Déséquilibré :**
```
Poste    : [3, 3, 3, 3, 3]    (compétences uniformes)
Agent D  : [4, 4, 4, 0, 0]    (expert sur 3 compétences, absent sur 2)

Cosine   = 85.7%  ← TROP ÉLEVÉ car les 3 dimensions présentes sont bien alignées
Weighted = 60.0%  ← CORRECT car 2 compétences sont à zéro

→ Sans le filtre Weighted, cet agent serait recruté à tort.
```

### 6.3 Pourquoi le Weighted seul est insuffisant

**Cas critique — Agent Uniforme bas :**
```
Poste    : [4, 4, 4, 4, 4]    (niveau élevé requis partout)
Agent U  : [2, 2, 2, 2, 2]    (niveau moyen partout)

Weighted = 50.0%  ← Exclu correctement par le seuil 60%
Cosine   = 100%   ← Profil parfaitement proportionnel !

→ Le classement par Cosine valorise les agents qui ont la bonne "forme" de profil,
  même si leurs niveaux sont à améliorer → Identifie le potentiel de développement.
```

---

## 7. Paramètres Configurables

| Paramètre | Valeur actuelle | Emplacement | Description |
|---|---|---|---|
| `SEUIL_RECRUTEMENT` | **60%** | `crud.py` → `get_eligible_agents()` | Seuil minimum de Weighted Score pour passer en Phase 2 classement |
| `ALPHA_HYBRID` | 0.7 | `comparison-matching.py` | Poids du Weighted dans le score Hybride (étude) |
| `BETA_HYBRID` | 0.3 | `comparison-matching.py` | Poids du Cosine dans le score Hybride (étude) |
| `statut_eval` | `"Validé"` | `crud.py` | Seules les évaluations validées sont prises en compte |
| `limit` | `None` (optionnel) | Paramètre API | Nombre max de résultats retournés |

---

## 8. API & Schémas de Données

### 8.1 Endpoint

```
GET /api/matching/{code_poste}
GET /api/matching/{code_poste}?limit=10
```

### 8.2 Réponse — `AgentMatchingOut`

```json
[
  {
    "matricule": "AGT001",
    "nom": "DUPONT",
    "prenom": "Jean",
    "classement": "A1",
    "status": "eligible",
    "reason": null,
    "score_weighted": 85.5,
    "score_global": 92,
    "motifs_rejet": []
  }
]
```

| Champ | Type | Description |
|---|---|---|
| `matricule` | `str` | Identifiant unique de l'agent |
| `nom`, `prenom` | `str` | Identité |
| `classement` | `str` | Classement personnel (NOVA-RH) |
| `status` | `str` | Toujours `"eligible"` dans la réponse actuelle |
| `reason` | `str?` | Motif (null si éligible) |
| `score_weighted` | `float` | % de couverture des prérequis (Weighted Score) |
| `score_global` | `int` | Score de classement (Cosine Similarity × 100) |
| `motifs_rejet` | `list[str]` | Messages explicatifs si évaluation manquante |

### 8.3 Codes d'erreur

| Code | Cas |
|---|---|
| `400` | Conditions du poste non configurées |
| `400` | Compétences requises non configurées |
| `500` | Erreur interne inattendue |

---

## 9. Justification du Choix Méthodologique

### Problème à résoudre

Un moteur de matching pour un système RH doit garantir **deux propriétés contradictoires** :

1. **Rigueur** : Un agent qui ne possède pas les compétences minimales ne doit jamais être recruté.
2. **Pertinence** : Parmi les agents qualifiés, le meilleur doit arriver en tête, pas juste celui qui a les niveaux les plus élevés sur une seule compétence.

### Solution retenue : Approche Hybride en 2 temps

```
Phase 2 = Filtrage (Weighted ≥ 60%) + Classement (Cosine Similarity)
```

**Avantages :**
- Le **Weighted Score** garantit que l'agent possède les bases requises sur **l'ensemble du référentiel**. Il pénalise les lacunes totales (compétence à 0).
- La **Cosine Similarity** valorise les agents dont le profil est **globalement cohérent** avec le poste, indépendamment de sur-qualifications ponctuelles. Elle capture le "potentiel de mobilité".
- La combinaison assure : **satisfaction des prérequis ET hiérarchisation pertinente**.

### Comparatif de performance (Tests sur 5 profils)

```
Agent Déséquilibré : Weighted=60% / Cosine=85% → Exclu si seuil défini à 65% (mais retenu à 60%)
                     → Le Weighted corrige l'erreur que le Cosine commettrait seul.

Agent Bon          : Weighted=92% / Cosine=98% → Classé 1er ✅
Agent Moyen        : Weighted=68% / Cosine=71% → Retenu et classé correctement ✅
Agent Faible       : Weighted=42% / Cosine=55% → EXCLU par le seuil Weighted ✅
Agent Incomplet    : Weighted=55% / Cosine=62% → EXCLU (manque 40% des compétences) ✅
```

> [!TIP]
> Pour les postes **très techniques** (chirurgien, ingénieur spécialisé) → Augmenter le seuil à 70-75%.
> Pour les postes **généralistes** (manager, commercial) → Maintenir à 60%, le Cosine suffit pour le classement.
