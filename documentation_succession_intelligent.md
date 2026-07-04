# Documentation Technique : Module de Succession Intelligent GPEC

Cette documentation détaille l'implémentation du module de succession, conçu pour identifier automatiquement les futurs leaders et sécuriser les postes critiques de l'organisation.

## 1. Vision Générale
Le module de succession n'est pas une base de données statique. C'est un **système expert** qui utilise le moteur de matching hybride pour transformer les profils de compétences en décisions stratégiques.

---

## 2. Architecture des Données
Pour supporter ce module, une modification de la structure de données a été effectuée :

### Fichier Impacté : `BACK-END/app/models.py`
- **Ajout du champ `is_critique` (Boolean)** dans la table `gpec_condition_poste`.
- **Rôle** : Permet aux RH de marquer manuellement un poste comme "stratégique" ou "critique" pour l'entreprise.

---

## 3. Logique Métier (Le Moteur Hybride)
Le plan de succession repose sur un processus intelligent en 3 étapes.

### Étape 1 : Filtrage de Masse (Phase 1)
Le système scanne tout le personnel et élimine ceux ne respectant pas les critères administratifs (Âge, Ancienneté, Diplômes, Sanctions en cours, Stationnement).

### Étape 2 : Filtrage par Compétences (Weighted Score)
On applique un seuil de **60%** de couverture des prérequis. Cela garantit que le successeur possède au moins les bases techniques indispensables.

### Étape 3 : Classement par Similarité (Similarité Cosinus)
Les candidats restants sont classés selon l'alignement global de leur profil avec le poste. Seuls les **Top 3** sont retenus pour le plan de succession.

---

## 4. Classification de Préparation
Les successeurs sont classés automatiquement selon leur score final :

| Score | Niveau de Préparation | Badge Couleur |
| :--- | :--- | :--- |
| **≥ 75%** | **Prêt maintenant** | 🟢 Vert |
| **50% - 74%** | **À préparer (1 an)** | 🟡 Ambre |
| **< 50%** | **À préparer (3 ans)** | 🔴 Rouge |

---

## 5. Fichiers Utilisés dans le Module

### BACK-END (Logique & API)
1.  `app/models.py` : Déclaration de l'attribut `is_critique`.
2.  `app/schemas.py` : Schémas Pydantic pour l'échange de données.
3.  `app/crud.py` : Contient la logique `get_eligible_agents` (Calculs mathématiques).
4.  `app/api/endpoints/matching.py` : Nouveau point d'entrée `/succession/plan`.

### FRONT-END (Interface & Hooks)
1.  `src/api/postesApi.js` : Fonction de communication avec l'API.
2.  `src/hooks/usePostes.js` : Hook `useSuccessionPlan` pour la gestion d'état (React Query).
3.  `src/pages/ConditionsPoste.jsx` : Formulaire de paramétrage (Checkbox poste critique).
4.  `src/pages/Succession.jsx` : Interface finale du tableau de bord de succession.

---

## 6. Flux de Fonctionnement (Workflow)
1.  **Saisie** : La RH active l'option **"Poste Critique"** sur un poste (ex: GC31).
2.  **Appel API** : Le frontend appelle `/matching/succession/plan`.
3.  **Calcul** : Le backend exécute le matching hybride pour chaque poste marqué.
4.  **Affichage** : Les résultats sont injectés dans l'interface avec les indicateurs de statut visuels.

---
> [!NOTE]
> Ce module est 100% dynamique. Toute nouvelle évaluation "Confirmée" dans le système mettra à jour instantanément le plan de succession.
