# Récapitulatif du Schéma de Base de Données (GPEC-Project)

Ce document liste toutes les tables et colonnes définies dans le fichier `models.py`.

---

## 1. Base NOVA-RH (Base name : 'gpec')
*Données RH existantes utilisées comme source.*

### Table : `ga_agent`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **matricule** | PK (String) | Identifiant unique de l'agent |
| **nom** | String | Nom de famille |
| **prenom** | String | Prénom |
| **datenaissance** | Date | Pour calcul de l'âge |
| **daterecrutement** | Date | Pour calcul de l'ancienneté |
| **emploi** | String | Code du poste actuel |
| **libelleemploi** | String | Nom du poste actuel |
| **sexe** | String (1) | M ou F |
| **statut** | String | Actif / Inactif |
| **classementpersonnel**| String | Classement de l'agent |

### Table : `ga_languemaitrisee`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **idlanguemaitrisee** | PK (Int) | Auto-incrément |
| **agent_id** | FK (String) | Lien vers `ga_agent.matricule` |
| **langue** | String | Nom de la langue |
| **niveauecrit** | String | Niveau écrit |
| **niveaulu** | String | Niveau lu |
| **niveauparle** | String | Niveau parlé |

### Table : `t_event_carriere`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **matricule** | PK (String) | Lien vers l'agent |
| **codeeventpre** | PK (String) | Code de l'événement |
| **intituleevent** | String | Libellé |
| **famevent** | String | Famille |
| **libelleposte** | String | Poste |
| **codeposte** | String | Code Poste |
| **classpers** | String | Classement |

### Table : `t_ref_event_carriere`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **codeeventpre** | PK (String) | Référence code |
| **libelle_event** | String | Libellé |
| **codefameventcar** | String | Famille événement |

### Table : `prom_av_note_annuel`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **matricule** | String | Lien vers l'agent |
| **annee** | Int | Année de la note |
| **note** | Numeric | Valeur de la note |
| **societe** | String | Société concernée |

### Table : `ga_formationsuivie`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **agent_id** | FK (String) | Lien vers `ga_agent.matricule` |
| **theme** | String | Titre de la formation |
| **datedebut** | Date | Date de début |
| **datefin** | Date | Date de fin |

---

## 2. Base GPEC (Base 'gpec_db')
*Nouveau module de gestion prévisionnelle.*

### Table : `gpec_categorie`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **libelle** | String | Nom de la catégorie |

### Table : `gpec_competence`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **code** | String | Code compétence unique |
| **libelle** | String | Libellé de la compétence |
| **categorie_id** | FK (Int) | Catégorie associée dans `gpec_categorie` |

### Table : `gpec_competence_requise`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **codeemplois** | String | Code de l'emploi concerné |
| **competence_id** | FK (Int) | Compétence requise dans `gpec_competence` |
| **niveau_requis** | Int | Niveau requis (1 à 4) |

### Table : `gpec_condition_poste`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **libelle** | String | Nom du poste de destination |
| **codeposte** | String | Code unique du poste |
| **temp_ST_Poste** | Int | Temps de stationnement requis (années) |
| **anciennete** | Int | Ancienneté minimale requise |
| **age_max** | Int | Âge maximum autorisé |
| **ecartClassement** | Int | Écart de classement toléré |
| **Exercice** | String | Expérience/Exercice de responsabilité |

### Table : `gpec_condition_classement`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **condition_poste_id**| FK (Int) | Lien vers `gpec_condition_poste` |
| **classement** | String | Classement autorisé (ex: '13', '14') |

### Table : `gpec_diplome`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **libelle** | String | Nom du diplôme |

### Table : `gpec_condition_diplome`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **condition_poste_id**| FK (Int) | Lien vers `gpec_condition_poste` |
| **diplome_id** | FK (Int) | Lien vers `gpec_diplome` |

### Table : `gpec_evaluation`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **matricule** | String | Matricule de l'agent évalué |
| **annee** | Int | Année d'évaluation |
| **date_eval** | Date | Date effective de l'évaluation |
| **evaluateur** | String | Nom du responsable évaluateur |
| **statut** | String | Statut (Brouillon / Confirmé) |
| **score_couverture** | Numeric | Score global de couverture des compétences |

### Table : `gpec_evaluation_detail`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **evaluation_id** | FK (Int) | Lien vers `gpec_evaluation` |
| **competence_id** | FK (Int) | Lien vers `gpec_competence` |
| **niveau_obtenu** | Int | Niveau obtenu par l'agent (1 à 4) |

### Table : `gpec_ecart`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **evaluation_id** | FK (Int) | Lien vers `gpec_evaluation` |
| **competence_id** | FK (Int) | Lien vers `gpec_competence` |
| **niveau_requis** | Int | Niveau requis pour l'emploi |
| **niveau_actuel** | Int | Niveau évalué de l'agent |
| **ecart** | Int | Différence (actuel - requis) |
| **ecart_normalise** | Numeric | Écart normalisé pour analyses |

### Table : `gpec_plan_developpement`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **matricule** | String | Matricule de l'agent |
| **formation** | String | Action de formation recommandée |
| **date_prevue** | Date | Date prévisionnelle |
| **responsable** | String | Responsable ou organisme de formation |
| **statut** | String | Statut (planifié, réalisé, etc.) |
| **priorite** | Int | Niveau de priorité |
| **created_at** | Date | Date de création de la ligne |
| **evaluation_detail_id**| FK (Int) | Lien vers le détail `gpec_evaluation_detail` |

### Table : `gpec_sanction`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **condition_poste_id** | FK (Int) | Lien vers `gpec_condition_poste` |
| **type_sanction** | String | Type (sanction / impact_fin) |
| **duree** | String | Durée (en mois ou années) |
| **event_id** | String | Code de l'événement associé (ex: 'X01') |

---

## 3. Tables de Mobilité Interne & Bourse de l'Emploi

### Table : `gpec_voeu_mobilite`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **matricule** | String | Lien vers l'agent |
| **code_poste** | String | Code du poste ciblé |
| **date_voeu** | Date | Date de la demande |
| **commentaire** | String | Remarques ou souhaits formulés |
| **priorite** | Int | Niveau de priorité (1: Normal, 2: Élevé, 3: Urgent) |
| **statut** | String | Statut (En attente, Validé, Refusé) |
| **initiateur** | String | Demandeur (Agent ou Manager) |

### Table : `mobilites_validees`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **matricule** | String | Identifiant de l'agent |
| **agent_nom** | String | Nom complet de l'agent |
| **ancien_poste** | String | Poste occupé avant la mutation |
| **nouveau_poste** | String | Poste ciblé (libellé du poste) |
| **classement** | String | Classement de l'agent |
| **date_validation** | Date | Date d'approbation de la mobilité |
| **statut** | String | Toujours 'Validée' |

### Table : `gpec_poste_vacant`
| Colonne | Type | Description |
| :--- | :--- | :--- |
| **id** | PK (Int) | Auto-incrément |
| **codeemplois** | String | Code du poste publié |
| **condition_id** | FK (Int) | Lien vers `gpec_condition_poste` |
| **date_publication** | Date | Date d'ouverture de l'offre |
| **est_actif** | Boolean | Statut de l'offre (Ouvert/Fermé) |
| **statut** | String | Étape (OUVERT, EN_EVALUATION, POURVU) |
