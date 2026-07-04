# Documentation Technique et Fonctionnelle : Module de Mobilité Interne Intelligente

## 1. Objectif du Module
Le module de **Mobilité Interne Intelligente** a pour mission d'automatiser et d'optimiser le rapprochement entre le capital humain (collaborateurs) et les besoins de l'organisation (postes vacants). Il permet d'identifier les meilleurs candidats pour une évolution de carrière ou un remplacement stratégique en s'appuyant sur des données factuelles et algorithmiques.

---

## 2. Logique Métier : Le Processus de Matching
Le système évalue la correspondance selon un paradigme à **double entonnoir** :

### Phase 1 : Filtrage d'Éligibilité Administrative (Binaire)
Avant toute analyse de performance, le système valide les prérequis réglementaires issus de **NOVA-RH** :
*   **Ancienneté et Carrière :** Vérification du temps passé dans l'entreprise et sur le poste actuel (Stationnement).
*   **Conformité Administrative :** Vérification de l'âge limite et de la validité des diplômes requis.
*   **Intégrité Professionnelle :** Absence de sanctions disciplinaires en cours de validité (Codes X/Y).

### Phase 2 : Analyse de Compatibilité Hybride
Si l'agent est éligible, le système croise son profil avec les exigences du poste via deux axes :
1.  **L'Écart de Compétences (Gap Analysis) :** Mesure quantitative des manques.
2.  **L'Alignement de Profil (Cosine Similarity) :** Mesure qualitative de la "forme" du profil par rapport au poste.

---

## 3. Formulation Mathématique des Scores

### A. Score de Compétences (Hard Skills vs Soft Skills)
Le système applique une **Moyenne Pondérée Arithmétique** sur les catégories de compétences définies dans le référentiel GPEC.

**Pondérations standards utilisées :**
*   **Hard Skills (Savoir-faire) :** 50% du score technique.
*   **Soft Skills (Savoir-être) :** 30% du score technique.
*   **Knowledge (Savoir) :** 20% du score technique.

**Formule :**
$$Score_{Tech} = \frac{(Ratio_{SF} \times 0.5) + (Ratio_{SE} \times 0.3) + (Ratio_{S} \times 0.2)}{\sum Poids_{Disponibles}} \times 100$$
*Où $Ratio_C$ est le taux de couverture des prérequis pour la catégorie $C$.*

### B. Indice d'Adaptabilité (Cosine Similarity)
Plutôt qu'une simple moyenne, cet indice traite le collaborateur et le poste comme deux vecteurs dans un espace multidimensionnel. Il mesure l'**alignement stratégique** du profil.

**Algorithme :**
$$Score_{Global} = \frac{\vec{A} \cdot \vec{P}}{\|\vec{A}\| \|\vec{P}\|} \times 100$$
*   $\vec{A}$ : Vecteur des niveaux de l'agent.
*   $\vec{P}$ : Vecteur des niveaux requis du poste.
*   **Verdict et Rendu Graphique (KPIs) :**
    *   **Vert (Excellent) :** Score >= 80% (Adaptabilité immédiate, conforme au KPI circular ring)
    *   **Orange (Moyen) :** Score >= 60% (Adaptabilité avec accompagnement / formation)
    *   **Rouge (Écart critique) :** Score < 60% (Besoins majeurs de montée en compétences)

### C. Score de Performance et Sous-indicateurs
Le module décompose l'analyse en 4 piliers affichés à l'utilisateur :
1.  **Score Admin (100%) :** Moyenne de passage des critères Âge/Ancienneté.
2.  **Score Diplôme (100%) :** Taux de possession des certifications exigées.
3.  **Score Experience (100%) :** Ratio entre l'ancienneté réelle sur poste et celle requise.
4.  **Score de Performance :** Tiré de la dernière évaluation **Confirmée** (Statut : "Validé" ou "Confirmé").

---

## 4. Schéma de Données (Modélisation)

Le module s'appuie sur une architecture hybride entre le référentiel RH et les données GPEC :

### Entités Clés :
*   **GpecConditionPoste :** Centralise les seuils (âge, ancienneté, criticité).
*   **GpecCompetenceRequise :** Définit le "Profil Cible" (Poste -> Compétences -> Niveaux).
*   **GpecEvaluation / Detail :** Stocke le "Profil Réel" (Agent -> Compétences -> Niveaux Obtenus).
*   **GpecVoeuMobilite :** Matérialise la proposition de mouvement (En attente de validation).
*   **GpecHistoriqueMobilite (`mobilites_validees`) :** Registre définitif des mutations approuvées par la DRH.

### Algorithmes Implémentés :
1.  **Vectorisation :** Transformation des grilles d'évaluation en tableaux numériques exploitables.
2.  **Similitude Cosinus :** Calcul de proximité géométrique entre profils.
3.  **Filtrage par Masquage :** Exclusion dynamique des postes obsolètes (ex: codes 10/11) sans perte d'intégrité de la base.

---

## 5. Circuit de Validation (Workflow)
Le module implémente une ségrégation des tâches stricte (RBAC) :
1. **Managers :** Recherchent des profils, lancent le matching et soumettent des propositions de mobilité (`GpecVoeuMobilite`).
2. **Administration RH :** Analyse les écarts, puis **Valide** ou **Refuse** la demande.
3. **Historisation :** Une fois validée, la mobilité est inscrite dans `mobilites_validees` (traçabilité avec export PDF) et supprimée de la file d'attente (Fermeture du Workflow).

---
*Documentation générée pour le système GPEC Core - Sonelgaz RH Platform.*
