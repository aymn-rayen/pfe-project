"""
================================================================================
  MOTEUR DE MATCHING GPEC — COMPARAISON & SÉLECTION ALGORITHMIQUE
  Projet : Matching Profil/Agent | 45 compétences | Niveaux 0-4
================================================================================
"""

import numpy as np
import pandas as pd
from scipy.spatial import distance

np.random.seed(42)

# ================================================================================
# SECTION 1 — PARAMÈTRES CONFIGURABLES
# ================================================================================

N_COMPETENCES = 45          # Nombre de compétences évaluées
NIVEAU_MIN_POSTE = 2        # Niveau minimum requis par le poste
NIVEAU_MAX_POSTE = 4        # Niveau maximum requis par le poste
NIVEAU_MAX_ECHELLE = 4      # Niveau maximum de l'échelle de notation

ALPHA_HYBRID = 0.7          # Poids Weighted dans le score Hybride (0.7 = 70%)
BETA_HYBRID  = 0.3          # Poids Cosine dans le score Hybride  (0.3 = 30%)
SEUIL_DIVERGENCE = 15.0     # Écart (%) à partir duquel deux métriques "désaccordent"
SEUIL_RECRUTEMENT = 60.0    # Score minimum pour être considéré recrutabledistance

# ================================================================================
# SECTION 2 — IMPLÉMENTATION DES 6 ALGORITHMES
# ================================================================================

def weighted_score(a: np.ndarray, p: np.ndarray) -> float:
    """
    WEIGHTED SCORE — Couverture quantitative
    Formule : sum(min(Ai, Pi)) / sum(Pi) * 100
    Logique  : Mesure dans quelle proportion l'agent couvre les niveaux exigés.
               Si l'agent dépasse le niveau requis, l'excédent n'est PAS compté.
    Force    : Pénalise les compétences manquantes ou insuffisantes.
    Limite   : Un profil uniforme/bas peut obtenir un score correct.
    """
    if p.sum() == 0:
        return 0.0
    return float(np.minimum(a, p).sum() / p.sum() * 100)


def cosine_similarity(a: np.ndarray, p: np.ndarray) -> float:
    """
    COSINE SIMILARITY — Alignement qualitatif
    Formule : (A · P) / (||A|| * ||P||) * 100
    Logique  : Mesure si la "forme" du profil agent ressemble à celle du poste,
               indépendamment des amplitudes absolues.
    Force    : Bon pour détecter le potentiel d'évolution.
    Limite   : Peut sur-scorer un agent faible mais "proportionnellement aligné".
    """
    norm_a = np.linalg.norm(a)
    norm_p = np.linalg.norm(p)
    if norm_a == 0 or norm_p == 0:
        return 0.0
    return float((1 - distance.cosine(a, p)) * 100)


def euclidean_score(a: np.ndarray, p: np.ndarray) -> float:
    """
    EUCLIDEAN SCORE — Proximité spatiale (normalisée)
    Formule : (1 - dist(A,P) / dist_max_theorique) * 100
    Logique  : Mesure la distance géométrique entre l'agent et le profil poste.
               Normalisé sur la distance maximale théorique possible.
    Force    : Sensible aux écarts sur toutes les dimensions.
    Limite   : Peut sur-pénaliser un expert qui excède largement le niveau requis.
    """
    dist = np.linalg.norm(a - p)
    max_dist = np.linalg.norm(np.full(len(p), float(NIVEAU_MAX_ECHELLE)))
    return float(max(0.0, (1 - dist / max_dist) * 100))


def manhattan_score(a: np.ndarray, p: np.ndarray) -> float:
    """
    MANHATTAN SCORE — Proximité absolue (normalisée)
    Formule : (1 - sum(|Ai - Pi|) / dist_max_theorique) * 100
    Logique  : Somme des écarts absolus sur chaque compétence.
               Plus lisible et interprétable que l'Euclidien en RH.
    Force    : Chaque compétence contribue de façon égale et transparente.
    Limite   : Pénalise aussi les sur-qualifications (Ai > Pi).
    """
    dist = np.abs(a - p).sum()
    max_dist = float(NIVEAU_MAX_ECHELLE * N_COMPETENCES)
    return float(max(0.0, (1 - dist / max_dist) * 100))


def hybrid_score(a: np.ndarray, p: np.ndarray) -> float:
    """
    HYBRID SCORE — Équilibre quantitatif / qualitatif
    Formule : ALPHA * Weighted + BETA * Cosine
    Logique  : Combine la couverture réelle (Weighted) avec l'adéquation de
               profil (Cosine). Les poids sont configurables (ALPHA/BETA).
    Force    : Le meilleur compromis pour un système RH général.
    Limite   : Hérite des limites des deux métriques sous-jacentes.
    """
    return float(ALPHA_HYBRID * weighted_score(a, p) + BETA_HYBRID * cosine_similarity(a, p))


def penalty_score(a: np.ndarray, p: np.ndarray) -> float:
    """
    PENALTY SCORE — Sensibilité stricte aux lacunes
    Formule : 100 - (sum(max(0, Pi - Ai)) / sum(Pi)) * 100
    Logique  : Ne pénalise QUE les déficits (quand l'agent est EN DESSOUS du requis).
               Un agent sur-qualifié n'est PAS pénalisé.
    Force    : Le plus proche de la logique métier RH (les GAPs sont critiques).
    Limite   : Similaire au Weighted ; moins sensible à la structure globale.
    """
    deficit = np.maximum(0, p - a).sum()
    if p.sum() == 0:
        return 100.0
    return float(max(0.0, 100 - (deficit / p.sum() * 100)))


# ================================================================================
# SECTION 3 — PROFILS DE TEST (5 AGENTS REPRÉSENTATIFS)
# ================================================================================

poste = np.random.randint(NIVEAU_MIN_POSTE, NIVEAU_MAX_POSTE + 1, size=N_COMPETENCES)

agents = {

    # Profil idéal : légèrement en dessous ou au niveau du poste sur tout
    "Agent Bon": np.clip(
        poste + np.random.randint(-1, 2, N_COMPETENCES), 0, NIVEAU_MAX_ECHELLE
    ),

    # Profil moyen : aléatoire, réaliste
    "Agent Moyen": np.random.randint(1, NIVEAU_MAX_POSTE, size=N_COMPETENCES),

    # Profil faible : globalement sous les exigences
    "Agent Faible": np.random.randint(0, NIVEAU_MIN_POSTE, size=N_COMPETENCES),

    # CAS CLÉ : Expert niche — fort sur 15, absent sur 30
    # → Cosine élevé (forte direction sur sa niche) mais Penalty très bas
    # → Démontre pourquoi le Cosine seul est insuffisant pour la polyvalence
    "Agent Déséquilibré": np.array(
        [NIVEAU_MAX_ECHELLE if i < 15 else 0 for i in range(N_COMPETENCES)]
    ),

    # CAS CLÉ : Incomplet — niveau exact requis sur 60%, absent sur 40%
    # → Weighted et Penalty pénalisent les zéros, Cosine les ignore partiellement
    "Agent Incomplet": np.where(
        np.random.rand(N_COMPETENCES) > 0.4, poste, 0
    ),
}

# ================================================================================
# SECTION 4 — CALCUL DES SCORES
# ================================================================================

METHODES = {
    "Weighted":  weighted_score,
    "Cosine":    cosine_similarity,
    "Euclidean": euclidean_score,
    "Manhattan": manhattan_score,
    "Hybrid":    hybrid_score,
    "Penalty":   penalty_score,
}

rows = []
for name, vector in agents.items():
    a = vector.astype(float)
    p = poste.astype(float)
    row = {"Agent": name}
    for label, func in METHODES.items():
        row[label] = round(func(a, p), 2)
    rows.append(row)

df = pd.DataFrame(rows)

# ================================================================================
# SECTION 5 — AFFICHAGE DU TABLEAU COMPARATIF
# ================================================================================

SEP = "=" * 112
SEP2 = "-" * 112

print(f"\n{SEP}")
print("  COMPARATIF DES 6 MÉTHODES DE MATCHING — GPEC (45 Compétences, Niveaux 0-4)")
print(f"  Profil Poste : niveaux requis entre {NIVEAU_MIN_POSTE} et {NIVEAU_MAX_POSTE}")
print(SEP)

cols = ["Agent", "Weighted", "Cosine", "Euclidean", "Manhattan", "Hybrid", "Penalty"]
header = f"{'Agent':<22}" + "".join(f"  {c:<11}" for c in cols[1:])
print(header)
print(SEP2)

for _, row in df.iterrows():
    line = f"{row['Agent']:<22}"
    for c in cols[1:]:
        val = f"{row[c]:.2f}%"
        line += f"  {val:<11}"
    print(line)

# ================================================================================
# SECTION 6 — CLASSEMENTS PAR MÉTHODE
# ================================================================================

print(f"\n{SEP}")
print("  CLASSEMENT DES AGENTS PAR MÉTHODE")
print(SEP)

rank_header = f"{'Rang':<6}" + "".join(f"  {m:<14}" for m in METHODES.keys())
print(rank_header)
print(SEP2)

rankings = {m: df.sort_values(by=m, ascending=False)["Agent"].tolist() for m in METHODES}

for i in range(len(agents)):
    line = f"#{i+1:<5}"
    for m in METHODES:
        line += f"  {rankings[m][i]:<14}"
    print(line)

# ================================================================================
# SECTION 7 — ANALYSE DES DIVERGENCES (CŒUR DE LA JUSTIFICATION)
# ================================================================================

print(f"\n{SEP}")
print(f"  DIVERGENCES ENTRE MÉTRIQUES (seuil = {SEUIL_DIVERGENCE}%)")
print(SEP)

for _, row in df.iterrows():
    divergences = []
    scores = {m: row[m] for m in METHODES}
    pairs = [
        ("Weighted", "Cosine",  "Couverture vs Alignement"),
        ("Weighted", "Penalty", "Couverture vs Lacunes"),
        ("Cosine",   "Hybrid",  "Qualitatif vs Hybride"),
    ]
    for m1, m2, label in pairs:
        delta = abs(scores[m1] - scores[m2])
        if delta >= SEUIL_DIVERGENCE:
            divergences.append((m1, m2, label, scores[m1], scores[m2], delta))

    if divergences:
        print(f"\n→ {row['Agent']} :")
        for m1, m2, label, s1, s2, d in divergences:
            print(f"   [{label}]  {m1}={s1:.2f}%  |  {m2}={s2:.2f}%  |  Δ={d:.2f}%")
            if s1 > s2:
                print(f"   ⚠  {m1} sur-évalue : le profil couvre les niveaux mais l'alignement global est faible.")
            else:
                print(f"   ⚠  {m2} sur-évalue : le profil est bien orienté mais ne couvre pas les exigences réelles.")

# ================================================================================
# SECTION 8 — ZOOM SUR LES CAS CRITIQUES
# ================================================================================

print(f"\n{SEP}")
print("  ZOOM SUR LES CAS CRITIQUES")
print(SEP)

for case_name, analysis in [
    ("Agent Déséquilibré",
     "Expert sur 15 compétences (niveau 4), absent sur 30.\n"
     "   → Cosine élevé = trompeur : il voit une forte direction sur la niche.\n"
     "   → Penalty bas = correct : 30 lacunes totales sont rédhibitoires pour un poste polyvalent.\n"
     "   → VERDICT : Le Cosine seul recruterait cet agent à tort. Le Penalty ou Hybrid est requis."),
    ("Agent Incomplet",
     "Niveau exact requis sur ~60% des compétences, zéro sur 40%.\n"
     "   → Weighted et Penalty pénalisent les zéros correctement.\n"
     "   → Cosine atténue la pénalité car les dimensions présentes sont bien alignées.\n"
     "   → VERDICT : Candidat à potentiel — plan de formation sur les 40% manquants."),
    ("Agent Faible",
     "Niveaux 0-1 sur tout le spectre.\n"
     "   -> Cosine peut rester moyen si la structure est proportionnelle au poste.\n"
     "   -> Weighted, Penalty et Hybrid revelement la realite : insuffisant.\n"
     "   -> VERDICT : Le Cosine seul masque la faiblesse reelle. Confirme le besoin du Weighted."),
]:
    case_row = df[df["Agent"] == case_name]
    if not case_row.empty:
        r = case_row.iloc[0]
        scores_str = " | ".join(f"{m}: {r[m]:.2f}%" for m in METHODES)
        print(f"\n▶ {case_name}")
        print(f"   Scores : {scores_str}")
        print(f"   {analysis}")

# ================================================================================
# SECTION 9 — SYNTHÈSE COMPARATIVE DES ALGORITHMES
# ================================================================================

print(f"\n{SEP}")
print("  SYNTHÈSE COMPARATIVE — PROPRIÉTÉS DES 6 ALGORITHMES")
print(SEP)

synthese = [
    ("Weighted",   "Couverture réelle des niveaux",      "Pré-requis stricts",         "Profil bas mais complet peut passer",    "★★★★☆"),
    ("Cosine",     "Alignement directionnel du profil",  "Potentiel / mobilité",       "Sur-score les profils incomplets",       "★★★☆☆"),
    ("Euclidean",  "Distance géométrique globale",       "Analyse fine des écarts",    "Pénalise aussi les sur-qualifications",  "★★★☆☆"),
    ("Manhattan",  "Écart absolu compétence par comp.",  "Transparence / auditabilité","Pénalise aussi les sur-qualifications",  "★★★☆☆"),
    ("Hybrid",     "Équilibre quantitatif/qualitatif",   "Système RH généraliste",     "Paramétrage ALPHA/BETA à calibrer",      "★★★★★"),
    ("Penalty",    "Lacunes critiques uniquement",       "Postes à responsabilité",    "Ne valorise pas les points forts",       "★★★★☆"),
]

print(f"{'Méthode':<12} {'Ce qu il mesure':<38} {'Cas d usage idéal':<30} {'Risque principal':<42} {'Note'}")
print(SEP2)
for row in synthese:
    print(f"{row[0]:<12} {row[1]:<38} {row[2]:<30} {row[3]:<42} {row[4]}")

# ================================================================================
# SECTION 10 — RECOMMANDATION FINALE POUR LE MOTEUR DE MATCHING
# ================================================================================

print(f"\n{SEP}")
print("  RECOMMANDATION FINALE — ARCHITECTURE DU MOTEUR DE MATCHING")
print(SEP)

# Identifier le meilleur agent selon chaque méthode
best_per_method = {m: df.loc[df[m].idxmax(), "Agent"] for m in METHODES}
# Meilleur score hybride global
best_overall = df.loc[df["Hybrid"].idxmax(), "Agent"]
best_hybrid_score = df["Hybrid"].max()

print(f"""
┌─────────────────────────────────────────────────────────────────────────────────────┐
│  PIPELINE RECOMMANDÉ EN 3 ÉTAPES POUR VOTRE MOTEUR                                 │
├────────┬────────────────┬──────────────────────────────────────────────────────────┤
│ Étape  │ Algorithme     │ Rôle                                                     │
├────────┼────────────────┼──────────────────────────────────────────────────────────┤
│   1    │ Penalty Score  │ FILTRE ÉLIMINATOIRE — Seuil ≥ {SEUIL_RECRUTEMENT:.0f}%                      │
│        │                │ Élimine tout candidat avec des lacunes rédhibitoires.    │
├────────┼────────────────┼──────────────────────────────────────────────────────────┤
│   2    │ Hybrid Score   │ CLASSEMENT PRINCIPAL — Tri des candidats qualifiés        │
│        │                │ Weighted ({ALPHA_HYBRID*100:.0f}%) + Cosine ({BETA_HYBRID*100:.0f}%) = équilibre couverture/profil.│
├────────┼────────────────┼──────────────────────────────────────────────────────────┤
│   3    │ Weighted Score │ VÉRIFICATION FINALE — Contrôle des prérequis              │
│        │                │ Confirme que le candidat retenu couvre bien les niveaux. │
└────────┴────────────────┴──────────────────────────────────────────────────────────┘

  MEILLEUR CANDIDAT SIMULÉ : {best_overall} (Hybrid Score = {best_hybrid_score:.2f}%)

  RÉSUMÉ DE LA LOGIQUE :
  - NE PAS utiliser le Cosine seul  → Sur-score les experts niche (Agent Déséquilibré)
  - NE PAS utiliser le Weighted seul → Ne valorise pas la cohérence du profil
  - NE PAS utiliser Euclidean/Manhattan → Pénalisent les sur-qualifications (injuste en RH)
  - UTILISER Penalty en gate + Hybrid en classement = approche la plus robuste

  PARAMÈTRE CLEF À CALIBRER :
  - ALPHA_HYBRID (actuellement {ALPHA_HYBRID}) : augmenter si le poste est très technique (prérequis stricts)
  - BETA_HYBRID  (actuellement {BETA_HYBRID}) : augmenter si le poste requiert adaptation/polyvalence
  - SEUIL_RECRUTEMENT (actuellement {SEUIL_RECRUTEMENT}%) : ajuster selon la criticité du poste
""")
print(SEP + "\n")