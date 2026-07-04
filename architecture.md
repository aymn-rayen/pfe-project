# 5. Architecture du Système

Cette partie expose les choix techniques permettant de concilier performance, modularité et interopérabilité avec l’existant.

## 5.1 Architecture Globale : Le modèle découplé

Nous avons opté pour une architecture n-tiers totalement découplée. Le frontend (React) communique exclusivement avec le backend (FastAPI) via des échanges asynchrones. Ce découplage permet au frontend de gérer l'expérience utilisateur de manière fluide et réactive, sans impacter les temps de calcul intensifs du moteur de Machine Learning situé en backend.

Cette séparation des préoccupations garantit que chaque composant peut évoluer indépendamment, facilitant ainsi la maintenance et le déploiement de nouvelles fonctionnalités sans risque de régression sur l'ensemble du système.

### Schéma de l'Architecture
```mermaid
graph LR
    A[Client React] -- "Requêtes Asynchrones (HTTPS/JSON)" --> B[API Gateway FastAPI]
    B -- "Logique Métier / Moteur ML" --> C[Services Applicatifs]
    C -- "Données GPEC" --> D[(PostgreSQL)]
    C -- "Flux RH (Read-Only)" --> E[(ERP NOVA-RH)]
```

---

## 5.2 Architecture de l'API (FastAPI) : L'orchestration

FastAPI n'est pas utilisé comme un simple serveur web, mais comme un véritable moteur de services orchestrant les flux de données et les modèles prédictifs. Nous avons structuré le backend selon le pattern **Service-Repository** afin de garantir une séparation stricte entre la couche d'accès aux données et la logique métier.

Les routes ne contiennent aucune logique métier ; elles se contentent de valider les schémas de données entrants et sortants via **Pydantic** et d'appeler les Services correspondants. Cette organisation garantit une codebase propre, testable unitairement et hautement évolutive.

**Points clés de l'implémentation :**
*   **Injection de dépendances :** Utilisée systématiquement pour la gestion des sessions de base de données et des services, assurant un couplage faible.
*   **Validation rigoureuse :** Utilisation de Pydantic pour garantir l'intégrité des types de données à chaque point d'entrée et de sortie.
*   **Gestion asynchrone :** Support natif de l'asynchronisme permettant de traiter plusieurs requêtes de matching et de calcul de gaps simultanément sans bloquer le système.

---

## 5.3 Stratégie d'Intégration : La communication inter-systèmes

L'intégration avec l'ERP **NOVA-RH** est un aspect critique du projet pour Sonelgaz Services. Notre approche repose sur le respect strict de l'infrastructure existante tout en garantissant la fluidité des données.

L'intégration est réalisée via une **couche d'abstraction adaptative**. Nous n'intervenons pas directement sur la base de données de l'ERP pour préserver son intégrité. Nous utilisons une API REST sécurisée qui transforme les flux de données hétérogènes de l'entreprise en objets JSON normalisés, directement consommables par notre moteur GPEC.

**Principes directeurs :**
*   **API-first :** Toute communication passe par des interfaces programmatiques définies.
*   **Non-intrusif :** Le système GPEC fonctionne en complément de l'ERP sans modifier ses processus internes.
*   **Sécurité par l'isolation :** Les environnements de données sont cloisonnés, assurant que seule la donnée nécessaire au pilotage GPEC est extraite.
*   **JSON comme contrat d'interface :** Utilisation d'un format universel pour assurer l'interopérabilité totale entre les systèmes.

---

## 5.4 Architecture du Moteur Prédictif (IA) : Analyse d'Attrition

Le module de prédiction des départs (attrition) est l'un des piliers technologiques du système. Il repose sur un pipeline de données rigoureux et un modèle de pointe optimisé pour la détection précoce des signaux de départ.

### Pipeline de Traitement (Flux A à Z)

Le traitement d'une demande de prédiction suit un flux vertical sécurisé :

1.  **Interface de Diagnostic (Front-end)** : L'utilisateur (Admin RH) déclenche une analyse depuis le profil agent (`AgentDetail.jsx`). Une requête `GET /prediction/agent/{matricule}` est envoyée au backend.
2.  **Validation & Garde-fous** : Le backend effectue un contrôle immédiat sur la cohérence des données (ex: âge entre 18 et 70 ans, ancienneté cohérente avec l'âge). Toute donnée aberrante entraîne un rejet explicite pour protéger l'intégrité de l'IA.
3.  **Récupération GPEC-DB** : Le service extrait 10 variables pivots (ancienneté, formations suivies, historique des sanctions, performance moyenne, satisfaction déclarée, etc.).
4.  **Feature Engineering (10 → 24 variables)** : La fonction `add_features()` transforme les données brutes en indicateurs métier complexes (ex: `stagnation_index`, `frustration_formation`, `perf_x_satisfaction`) pour capturer les dimensions psychologiques du départ (Quiet Quitting).
5.  **Inférence XGBoost v3** : Le cœur du moteur utilise un modèle **XGBoost Calibré** (v3) optimisé pour un **Recall de 90%** (priorité à la détection du risque) avec une **précision de 64%**.
6.  **Calibration & Explicabilité SHAP** : 
    *   La sortie est calibrée pour fournir une probabilité réelle $P \in [0, 1]$. 
    *   Le moteur calcule simultanément les **valeurs SHAP** (SHapley Additive exPlanations) pour identifier les facteurs précis (top features) ayant influencé le score.
7.  **Réponse JSON Enrichie** : Le backend renvoie un objet complet incluant le score, le niveau de risque coloré, et les explications SHAP dynamiques.

### Niveaux de Risque & Visualisation

Le système normalise la probabilité en quatre niveaux de risque distincts pour faciliter la prise de décision :

| Niveau | Probabilité | Couleur | Signification RH |
| :--- | :--- | :--- | :--- |
| **Low** | < 20% | 🟩 | Profil stable, engagement maintenu. |
| **Medium** | 20 - 45% | 🟨 | Signaux faibles, vigilance recommandée. |
| **High** | 45 - 70% | 🟧 | Risque avéré, entretien professionnel prioritaire. |
| **Very High** | > 70% | 🟥 | Risque critique, plan de fidélisation urgent requis. |

---

# 3. Architecture du Modèle Sémantique (NLP)

## 3.5.1 Architecture du Modèle d'Analyse Sémantique et Recommandation 

Le moteur de recommandation de formations de la plateforme GPEC repose sur une architecture de traitement du langage naturel (NLP) hybride. Contrairement aux approches classiques par mots-clés (lexicales), ce modèle comprend le contexte sémantique des compétences pour proposer des formations pertinentes, même si les termes utilisés diffèrent.

### 3.5.1.1 Pipeline de Prétraitement textuel

Le prétraitement est une étape cruciale pour garantir la qualité de la vectorisation. Il s'applique de manière symétrique sur les écarts de compétences détectés et sur le catalogue de formations (NOVA-RH).

*   **Normalisation (Case Folding)** : Conversion systématique du texte en minuscules pour assurer l'uniformité (ex: "SQL" = "sql").
*   **Nettoyage de caractères (Cleaning)** : Suppression des caractères speciaux et de la ponctuation non-informative. Les apostrophes et les tirets sont conservés car ils portent une valeur sémantique forte en français (ex: "Savoir-être").
*   **Tokenisation & Normalisation des espaces** : Réduction des espaces multiples et suppression des espaces de début/fin de chaîne pour obtenir des séquences textuelles épurées.

### 3.5.1.2 Vectorisation Sémantique (Pipeline V14)

Le texte est transformé en vecteurs denses via le modèle **intfloat/multilingual-e5-small**, sélectionné après benchmarck pour sa précision supérieure sur les terminologies techniques.

*   **Approche Bi-Encoder & Préfixes** : Le modèle utilise des préfixes spécifiques (`query: ` pour les compétences et `passage: ` pour le catalogue) optimisant la séparation sémantique.
*   **Apprentissage par Hard Negative Mining** : Le modèle a été affiné (fine-tuning) en utilisant une stratégie itérative d'exemples négatifs complexes, augmentant la précision de matching de **+20%** par rapport aux modèles standards.
*   **Calcul de Similarité** : Une mesure de **Similarité Cosinus** est appliquée entre les vecteurs, avec un seuil de confiance de **0.45** pour déclencher une recommandation.


### 3.5.1.3 Moteur de Recommandation (Inférence)

La recommandation finale est calculée en mesurant la **similarité cosinus** entre le vecteur de la lacune ($\vec{v}_q$) et l'ensemble des vecteurs du catalogue de formations ($\vec{v}_f$).

*   **Filtrage par Seuil (Thresholding)** : Un seuil de confiance minimal (calibré à 0.45) est appliqué pour rejeter les recommandations non pertinentes.
*   **Logique de Fallback** : Si aucun match sémantique direct n'est trouvé, le système bascule sur une recherche par **Familles de Métiers** (Logique Hybride), garantissant qu'une suggestion est toujours proposée à l'agent pour son plan de développement.
