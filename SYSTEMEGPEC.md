# Architecture et Fonctionnement du Système GPEC ✨

Ce document détaille l'architecture technique, les modules fonctionnels, les algorithmes et les formules mathématiques utilisés dans le système de Gestion Prévisionnelle des Emplois et des Compétences (GPEC).

---

## 🏗️ 1. Architecture Technique

Le système repose sur une architecture moderne de type **SPA (Single Page Application)** couplée à une **API REST**.

-   **Frontend** : React.js (Vite) avec Vanilla CSS pour le design premium, Lucide pour les icônes et Recharts pour les visualisations (Radar charts).
-   **Backend** : FastAPI (Python 3.10+) pour des performances optimales et une documentation automatique (Swagger).
-   **Base de Données** : Système hybride PostgreSQL.
    -   **NOVA-RH** : Lecture seule des données administratives (Agents, Formations, Événements carrière).
    -   **GPEC-Local** : Lecture/Écriture des données métier (Compétences, Évaluations, Successions, Configuration).

---

## 🛠️ 2. Modules Core & Dynamisme

| Module | Statut | Type | Description |
| :--- | :--- | :--- | :--- |
| **Gestion des Agents** | ✅ Opérationnel | Dynamique | Synchronisation en temps réel avec NOVA-RH. Recherche par Nom, Matricule et Libellé Emploi. |
| **Détail Agent** | ✅ Opérationnel | Dynamique | Profil complet, historique des formations et visualisation Radar des compétences. |
| **Référentiel Compétences** | ✅ Opérationnel | Dynamique | CRUD complet des compétences et catégories. Association aux types d'emplois. |
| **Évaluations** | ✅ Opérationnel | Dynamique | Saisie des notations, validation en deux étapes (Brouillon/Confirmé). |
| **Gap Analysis** | ✅ Opérationnel | Dynamique | Calcul automatique des écarts entre profil actuel et exigences du poste. |
| **Succession Planning** | ⚡ Optimisé | Dynamique | Identification des postes critiques et auto-matching des successeurs (Lazy Loading). |
| **Matching Engine** | 🧠 Avancé | Dynamique | Algorithme hybride pour trouver les meilleurs candidats pour un poste. |

---

## 📊 3. Formules et Logique Métier

### A. Analyse des Écarts (Skill Gap Analysis)
Lorsqu'une évaluation est clôturée, le système compare les scores obtenus ($A_i$) aux niveaux requis ($P_i$) définis pour le poste.

1.  **Écart Simple** :
    $$Ecart = Niveau\_Obtenu - Niveau\_Requis$$
2.  **Écart Normalisé** (pour identifier le déficit critique) :
    $$E_n = \frac{Niveau\_Obtenu - Niveau\_Requis}{Niveau\_Requis}$$
    *Note : L'écart normalisé permet d'identifier la gravité réelle d'une lacune par rapport aux exigences du poste.*
3.  **Score de Couverture Global** :
    $$SC = \left( \frac{\sum Niveau\_Obtenu}{\sum Niveau\_Requis} \right) \times 100$$

### B. Moteur de Matching (Succession & Recrutement)
Le matching s'effectue en deux phases pour garantir à la fois l'éligibilité RH et l'adéquation technique.

#### Phase 1 : Filtres RH (Éligibilité)
L'agent doit satisfaire TOUTES ces conditions :
-   **Âge** $\le$ Âge Max configuré.
-   **Ancienneté** $\ge$ Ancienneté Min configurée.
-   **Diplôme** : Possession d'au moins un diplôme requis.
-   **Sanctions** : Aucune sanction active (calculée selon la durée d'expiration configurée : Date Événement + Durée $\le$ Aujourd'hui).

#### Phase 2 : Scoring Compétences (Performance)
1.  **Weighted Score (Filtre de Prérequis)** :
    $$S_w = \frac{\sum \min(A_i, P_i)}{\sum P_i} \times 100$$
    *Ce score plafonne le niveau de l'agent au niveau requis. L'excédent de compétence n'aide pas à passer le seuil minimal de 60%.*

2.  **Cosine Similarity (Alignement du Profil)** :
    $$Score = \frac{A \cdot P}{\|A\| \times \|P\|} \times 100$$
    *Mesure l'angle entre le profil de l'agent et le profil idéal. Un score de 100% indique un profil parfaitement aligné en termes de priorités de compétences.*

---

## 📈 4. Classification des Successeurs (Pool de Talents)

Basé sur le **Score Global** calculé en Phase 2 :

-   **Score $\ge$ 75%** : 🟢 **Prêt maintenant** (Haut Potentiel)
-   **Score $\in$ [50% - 75%]** : 🟡 **Dans 1 an** (Besoin de formation légère/coaching)
-   **Score $<$ 50%** : 🔴 **Dans 3 ans** (Parcours de développement long)

---

## 💾 5. Gestion des Données (Clean-up & Intégrité)

-   **Intégrité Inter-Schémas** : Le système gère les "clés douces" (matricule, codeemplois) via un service d'intégrité (`IntegrityService`). Ce service détecte les agents sortis de NOVA-RH ou les modifications de référentiels emplois, permettant de maintenir une cohérence globale sans contraintes FK natives.
-   **Atomicité** : Les évaluations et leurs détails sont enregistrés via des transactions SQL `flush/commit` pour garantir qu'aucune donnée orpheline n'est créée en cas d'erreur réseau.
-   **Lazy Loading** : Le plan de succession ne calcule les successeurs que pour le poste sélectionné, garantissant une interface fluide même avec des milliers d'agents.

---

> [!IMPORTANT]
> **Observation sur le dynamisme** : Le système est alimenté à 100% par des données réelles issues de NOVA-RH et des évaluations GPEC, garantissant une transparence totale et une aide à la décision objective pour le responsable RH.
