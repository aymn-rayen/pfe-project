# Documentation Technique : Mobilité Interne & Job Matching

Ce document détaille le fonctionnement algorithmique et logique de la fonctionnalité de mobilité interne et de matching de postes au sein du système GPEC.

## 1. Vue d'Ensemble
L'objectif du moteur de matching est d'évaluer la compatibilité entre un **Agent** et un **Poste Vacant** (ou une fiche emploi). Le processus se déroule en deux phases majeures :
1.  **Phase 1 (Filtrage) :** Éligibilité administrative et réglementaire.
2.  **Phase 2 (Scoring) :** Matching hybride des compétences (Couverture + Alignement).

---

## 2. Phase 1 : Éligibilité Administrative
Avant l'analyse des compétences, le système interroge la base **NOVA-RH** pour vérifier les prérequis de carrière.

### Critères de filtrage :
*   **Âge :** `Âge Agent <= Âge Maximum du Poste`
*   **Ancienneté :** `Années depuis recrutement >= Ancienneté Requise`
*   **Temps de Stationnement :** `Années dans le poste actuel >= Durée minimale`
*   **Diplômes :** Vérification par correspondance de chaînes de caractères entre les diplômes de l'agent (`GaFormationInitiale`) et les diplômes exigés par le poste.
*   **Sanctions (Vérification d'expiration) :** 
    Le système récupère les événements de carrière de type sanction (Codes X/Y). Une sanction est bloquante si :
    `Date de l'événement + Durée de validité (en années) > Date du jour`

---

## 3. Phase 2 : Scoring des Compétences
Si l'agent est éligible, le système récupère sa dernière **Évaluation Validée** et compare ses niveaux obtenus aux niveaux requis pour le poste cible.

### A. Score de Couverture Pondéré (Weighted Coverage)
Ce score mesure la capacité de l'agent à répondre aux exigences minimales, en donnant plus d'importance aux compétences techniques.

**Formule de pondération par catégorie :**
| Catégorie | Poids ($W_i$) |
| :--- | :--- |
| **Savoir-faire** (Technique) | 0.50 |
| **Savoir-être** (Comportemental) | 0.30 |
| **Savoir** (Connaissances) | 0.20 |

**Calcul du score :**
1. Pour chaque catégorie $C$, on calcule le ratio de couverture :
   $$Ratio_C = \frac{\sum \min(Niveau_{Obtenu}, Niveau_{Requis})}{\sum Niveau_{Requis}}$$
2. Le score final est la moyenne pondérée de ces ratios :
   $$Score_{Weighted} = \frac{\sum (Ratio_C \times W_C)}{\sum W_{disponibles}} \times 100$$

> [!IMPORTANT]
> Le système applique des seuils d'éligibilité technique asymétriques adaptés aux cas d'usage :
> * **Matching Direct (Recrutement)** : Un agent doit avoir un score de couverture technique **>= 60%** pour être retenu dans les résultats finaux, garantissant une forte adéquation.
> * **Matching Inverse (Mobilité Proactive)** : Le seuil est assoupli à **>= 40%** pour encourager l'évolution professionnelle et la détection d'opportunités de formation (Reskilling).

### B. Cosine Similarity (Alignement Global)
C'est le score de "compatibilité" principal. Il utilise l'algèbre vectorielle pour mesurer si le profil de l'agent est "taillé" pour le poste.

**Formule :**
Soit $A$ le vecteur des niveaux de l'agent et $P$ le vecteur des niveaux requis pour le poste.
$$Simitilarité = \cos(\theta) = \frac{A \cdot P}{\|A\| \|P\|} = \frac{\sum_{i=1}^{n} A_i P_i}{\sqrt{\sum_{i=1}^{n} A_i^2} \sqrt{\sum_{i=1}^{n} P_i^2}}$$

*   **100% :** Profil parfaitement aligné avec les exigences.
*   **Proche de 0% :** Profil totalement déphasé par rapport aux besoins du poste.

---

## 4. Analyse des Écarts (Gap Analysis)
Le système génère automatiquement la liste des écarts pour chaque compétence requise :
$$\text{Écart} = Niveau_{Agent} - Niveau_{Requis}$$

*   **Écart < 0 :** Déficit de compétence (flagged pour le plan de formation).
*   **Écart >= 0 :** Compétence acquise ou maîtrisée.

---

## 5. Flux de Données
1.  **Entrée :** `Code Poste` et/ou `Matricule Agent`.
2.  **Traitement :**
    *   Appel `crud.get_eligible_agents` dans le backend.
    *   Jointure entre la table des agents (NOVA-RH) et les évaluations (GPEC DB).
3.  **Sortie :** Liste d'objets `AgentMatchingOut` contenant les scores et les motifs d'éligibilité.

---

---

## 6. Mobilité Individualisée (Matching Inverse)
Contrairement au matching classique (Poste -> Agents), cette fonctionnalité permet d'évaluer les opportunités pour un agent spécifique :
1.  **Entrée :** `Matricule Agent`.
2.  **Calcul :** Le système parcourt l'ensemble des postes ayant des conditions définies et simule un matching pour chacun.
3.  **Résultat :** Liste des postes où l'agent est éligible, triés par score global.

## 7. Flux de Décision Collaboratif (Workflow Mobilité)
Le processus de recrutement interne est divisé selon les rôles (RBAC) pour garantir l'intégrité des décisions :

1. **Initiation (Managers / Chefs de Département) :**
   - Un manager utilise l'outil d'Aide au Matching pour simuler une mobilité.
   - S'il trouve un candidat pertinent, il clique sur "Proposer à l'Admin RH".
   - Le système stocke le voeu dans `gpec_voeu_mobilite` avec le statut `En attente` et l'initiateur dynamique (`Manager` si soumis par un chef de département, ou `Admin` si affecté directement par la DRH).

2. **Validation Centrale (Admin RH / DRH) :**
   - La DRH accède à l'onglet "Validation DRH" et visualise toutes les propositions en attente.
   - Elle peut **Approuver** ou **Rejeter** la demande après vérification finale.
   - **En cas de refus :** Le voeu est supprimé et le processus s'arrête (fermeture du workflow).
   - **En cas de validation :** Le voeu est supprimé de la file d'attente, et un enregistrement permanent est créé dans la table d'historique `mobilites_validees`.
   - *Règle Métier :* Le système GPEC ne modifie jamais directement la base de production RH (`NOVA-RH`). Il conserve la décision pour archivage et génération de rapports.

---

## 8. Historique et Traçabilité
Toute mobilité confirmée est consultable directement dans le référentiel des emplois (Profil du Poste > Onglet Historique Mobilité).
*   **Export PDF :** Le système permet l'export au format PDF de cet historique pour les présentations de jury ou réunions CODIR.
*   **Nettoyage :** La suppression d'une entrée historique est restreinte au profil `Admin RH`.

---

## 9. Maintenance de l'algorithme
Le code source de cette logique se trouve dans :
*   **Logique métier (Matching) :** `BACK-END/app/crud.py` (Fonctions `is_agent_eligible`, `get_eligible_agents` et `get_eligible_postes`)
*   **Logique métier (Workflow) :** `BACK-END/app/crud.py` (Fonctions `valider_mobilite`, `refuser_mobilite`)
*   **Endpoint API :** `BACK-END/app/api/endpoints/matching.py` et `mobilites.py`
