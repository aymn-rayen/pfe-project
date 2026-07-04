 # Documentation : Système de Recommandation de Formations (GPEC)

Ce document présente l'analyse, la justification et la méthode retenue pour la recommandation automatique de formations au sein du système GPEC Sonelgaz.

## 1. Problématique : Combler le "SKILL GAP"
L'objectif premier est d'identifier les compétences critiques où un agent présente un déficit majeur par rapport aux exigences de son poste.

### L'Indicateur : Écart Normalisé ($E_n$)
Nous utilisons la formule de l'Écart Normalisé pour prioriser les actions :
$$E_n = \frac{Niveau_{Acquis} - Niveau_{Requis}}{Niveau_{Requis}}$$

*   **$E_n \ge 0$** : Conforme (Aucune action requise).
*   **$-0.5 < E_n < 0$** : Écart modéré (Développement progressif).
*   **$E_n \le -0.5$** : **Écart Critique** (Recommandation de formation immédiate).

---

## 2. Justification des Méthodes (Benchmark)

Un benchmark a été réalisé sur un échantillon de 10 compétences pour comparer deux approches de recommandation vers le référentiel `themes_final_canonique`.

| Méthode | Précision | Temps / Complexité | Résultat du Benchmark |
| :--- | :--- | :--- | :--- |
| **A. Mots-clés (Heuristique)** | **Très Haute** | Faible | Identifie parfaitement les thèmes techniques (SQL, Réseaux, Management). |
| **B. Similarité Floue (Fuzzy)**| Moyenne | Moyenne | Donne des résultats "AUTRE" sur des phrases complexes car le score est dilué. |

### Choix Final : Approche Hybride
Le système utilise une **similarité sémantique pondérée (Fuzzy Matching)** en priorité. S'il n'y a aucune correspondance forte, il se rabat sur une **Heuristique de mots-clés** pour identifier au moins la grande famille de formation (ex: INFORMATIQUE). Si cette étape échoue également, le système indique "AUTRE".

---

## 3. Architecture du Moteur de Recommandation

Le module `recommendation_service.py` suit ce flux logique :

1.  **Récupération des Écarts** : Interrogation de la table `GpecEcart` pour le matricule spécifié.
2.  **Filtrage des Lacunes** : Sélection automatique des compétences critiques où $E_n \le -0.5$ (soit un déficit de -50% ou pire).
3.  **Similarité Sémantique (Fuzzy)** : Comparaison floue avec la liste des thèmes canoniques.
4.  **Analyse de Famille (Fallback)** : Si le score Fuzzy est trop bas (< 50), le système scanne le libellé pour trouver des correspondances parmi 15 grandes familles (INFORMATIQUE, ELECTRICITE, etc.).
5.  **Ranking (TOP 3)** : Le système retourne les 3 thèmes de formation les plus pertinents.
6.  **Persistance** : L'utilisateur peut d'un clic transformer une recommandation en un `GpecPlanDeveloppement`.

---

## 4. Conclusion et Résultats Attendus
En automatisant la suggestion, le système réduit le temps de décision de l'évaluateur et garantit que les formations choisies sont directement alignées sur les besoins réels du poste, optimisant ainsi le budget formation de l'entreprise.
