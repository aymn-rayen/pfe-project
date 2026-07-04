# 📘 Documentation Système GPEC : Architecture, Fonctionnement & Métiers

Ce document constitue la référence officielle du système **GPEC (Gestion Prévisionnelle des Emplois et des Compétences)**. Il détaille l'architecture hybride, les algorithmes de décision et les processus métiers par rôle.

---

## 🏗️ 1. Architecture du Système

Le système repose sur une architecture **découplée** et **hybride**, permettant de moderniser la gestion RH sans altérer le système de paie existant.

### 💾 Architecture des Données (Dual-Database)
L'intelligence du système réside dans sa capacité à fusionner deux sources de données en temps réel :
*   **NOVA-RH (Source Legacy)** : Base de données de référence (PostgreSQL). Elle est traitée en **lecture seule** pour garantir l'intégrité de la paie et des dossiers administratifs (73 000+ agents).
*   **GPEC_DB (Source Stratégique)** : Base de données dédiée (PostgreSQL) gérée en **lecture/écriture**. Elle stocke l'intelligence métier : référentiels de compétences, évaluations, voeux de mobilité et conditions d'accès aux postes.

### ⚙️ Stack Technique
*   **Backend** : FastAPI (Python 3.10+) - Haute performance, asynchronisme et documentation OpenAPI automatique.
*   **Frontend** : React.js + Vite - Interface SPA fluide, animations Framer Motion et graphiques de données (Recharts).
*   **Moteur de calcul** : SQLAlchemy (ORM) avec traitement hybride (SQL + calcul vectoriel en mémoire).

---

## 👥 2. Acteurs & Rôles

Le système est structuré autour de trois profils types, chacun ayant des privilèges et des outils spécifiques.

### 🔑 Administrateur RH (Full Control)
*   **Garant du Référentiel** : Configure les postes types, les compétences associées et les conditions d'éligibilité (âge, ancienneté, diplômes).
*   **Pilote de la Mobilité** : Valide ou refuse les voeux de mobilité. Il a le pouvoir d'effectuer des "Affectations Directes".
*   **Analyste Stratégique** : Accède au Dashboard global pour identifier les zones de risque (pénurie de compétences, pyramide des âges).

### 👨‍💼 Manager / Évaluateur
*   **Évaluation des Talents** : Saisit les notes de compétences pour ses collaborateurs.
*   **Détection des Écarts** : Visualise via les *Radar Charts* les besoins de formation de son équipe.
*   **Proposition de Mobilité** : Initie des demandes de mobilité pour ses agents performants.

### 👤 Agent (Consultation)
*   **Profil GPEC** : Consulte son "Passeport de Compétences".
*   **Projection de Carrière** : Utilise le matching pour voir à quels postes il pourrait prétendre et quels sont ses axes d'amélioration.

---

## 🚀 3. Fonctionnalités Majeures

### 🔎 A. Annuaire & Profils Multi-Source
Le système agrège les données de NOVA-RH (Coordonnées, Grade, Carrière) et de GPEC_DB (Scores de compétences, Écarts) pour offrir une vue à 360° de chaque agent.
*   **Moteur de recherche** : Optimisé pour filtrer instantanément parmi des dizaines de milliers d'agents via SQL indexé.

### 🧠 B. Moteur de Matching Intelligent
C'est le cœur algorithmique du système. Il compare un agent à un poste en deux phases :
1.  **Phase 1 — Filtrage Administratif (Filtre Dur)** :
    *   Vérification de l'éligibilité : Ancienneté minimale, Âge maximal, Diplômes requis et Absence de sanctions actives.
2.  **Phase 2 — Scoring de Compétences (Filtre Mou)** :
    *   **Score Pondéré ($S_w$)** : Moyenne pondérée du taux de couverture par catégorie (Savoir-faire: 50%, Savoir-être: 30%, Savoir: 20%).
    *   **Similarité Cosinus** : Calcul vectoriel mesurant l'adéquation parfaite entre le profil réel et le profil cible.

### 🔄 C. Système de Mobilité Interne
Un workflow collaboratif gère les mouvements au sein de l'entreprise :
*   **Simulation** : Test de compatibilité avant toute action.
*   **Voeux** : Enregistrement d'une intention de mobilité (Statut : *En attente*).
*   **Validation** : L'Admin RH valide le voeu, ce qui archive automatiquement l'ancienne position et crée un nouvel historique de carrière dans GPEC_DB.

---

## 📊 4. Pilotage & Décision (Dashboard)

Le Dashboard offre une aide à la décision via des indicateurs clés (KPI) :
*   **Répartition des Agents** : Par catégorie socio-professionnelle et par âge.
*   **Couverture des Compétences** : Identification des compétences les plus critiques ou les moins maîtrisées au sein de l'organisation.
*   **Flux de Mobilité** : Suivi des validations et des taux de rotation par département.

---

## 🛠️ 5. Détails Techniques des Fonctions Clés

### Algorithme de Calcul des Écarts (Gap Analysis)
La fonction `calculate_skill_gap` dans `crud.py` compare les deux vecteurs :
$$Ecart = Note_{Obtenue} - Note_{Requise}$$
*   Si $Ecart < 0$ : Le système génère une notification visuelle et l'intègre dans le plan de développement.
*   Le score global de couverture est borné pour ne pas qu'une sur-compétence dans un domaine compense une lacune grave dans un autre.

### Sécurisation des Flux
*   **CORS Middleware** : Restreint l'accès aux seules origines autorisées (Frontend).
*   **SQLAlchemy Indexing** : Les colonnes `matricule` et `codeposte` sont indexées pour garantir des temps de réponse < 100ms même avec 70 000 agents.

---

## 📖 6. Guide de Maintenance

### Ajouter une nouvelle famille de postes
1.  Définir les familles dans `gpec_condition_poste`.
2.  Associer les codes emplois NOVA-RH via le champ `code_poste`.
3.  Injecter les compétences requises via `gpec_competence_requise`.

### Mettre à jour les conditions globales
Le système permet de modifier dynamiquement (via l'interface ou script SQL) les critères d'éligibilité (ex: passer l'ancienneté de 5 à 10 ans), ce qui impacte instantanément les résultats du matching.

---
*Dernière mise à jour : Mai 2026*
