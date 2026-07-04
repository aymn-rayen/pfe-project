import numpy as np
from scipy import spatial

np.random.seed(42)  # FIX 1 : reproductibilité garantie

# =========================
# 1. FONCTIONS
# =========================

def calculate_weighted_score(agent_vector, job_vector):
    """Mesure quantitative : taux de couverture des exigences du poste."""
    agent = np.array(agent_vector, dtype=float)
    job = np.array(job_vector, dtype=float)
    if np.sum(job) == 0:
        return 0
    intersection = np.minimum(agent, job)
    return round((np.sum(intersection) / np.sum(job)) * 100, 2)


def calculate_cosine_similarity(agent_vector, job_vector):
    """Mesure qualitative : alignement directionnel du profil."""
    agent = np.array(agent_vector, dtype=float)
    job = np.array(job_vector, dtype=float)
    if np.linalg.norm(agent) == 0 or np.linalg.norm(job) == 0:
        return 0
    return round((1 - spatial.distance.cosine(agent, job)) * 100, 2)


def get_interpretation(w_score, c_score):
    """FIX 2 : interprétation combinée des deux métriques."""
    if w_score >= 80 and c_score >= 80:
        return "✅ Excellent match"
    elif w_score >= 60 and c_score >= 60:
        return "🟡 Bon candidat"
    elif w_score >= 80 and c_score < 60:
        return "⚠️  Couvre le poste mais profil mal aligné"
    elif w_score < 60 and c_score >= 80:
        return "⚠️  Profil aligné mais compétences insuffisantes"
    else:
        return "❌ Faible compatibilité"


# =========================
# 2. PROFIL POSTE (45 compétences, niveaux 2-4)
# =========================

job_profile = np.random.randint(2, 5, size=45)

agents = [
    {
        "name": "Agent Bon",
        # Légèrement sous le profil poste → fort sur les deux métriques
        "vector": np.clip(job_profile - np.random.randint(0, 2, 45), 1, 4)
    },
    {
        "name": "Agent Moyen",
        # Profil aléatoire modéré
        "vector": np.random.randint(1, 4, size=45)
    },
    {
        "name": "Agent Faible",
        # Compétences globalement basses
        "vector": np.random.randint(1, 3, size=45)
    },
    {
        "name": "Agent Desequilibre",
        # FIX 3 : Expert sur 10 compétences, absent sur 35
        # → Cosine élevé (direction similaire sur les 10) mais Weighted faible
        "vector": np.concatenate([
            np.random.randint(3, 5, 10),
            np.zeros(35, dtype=int)   # forcer à 0, pas randint(0,2)
        ])
    },
    {
        "name": "Agent Incomplet",
        # Présent sur ~50% des compétences, absent sur le reste
        "vector": np.where(
            np.random.rand(45) > 0.5,
            np.random.randint(2, 5, 45),
            0
        )
    }
]

# =========================
# 3. CALCUL
# =========================

results = []

for agent in agents:
    w_score = calculate_weighted_score(agent["vector"], job_profile)
    c_score = calculate_cosine_similarity(agent["vector"], job_profile)
    delta = round(abs(w_score - c_score), 2)  # FIX 4 : mesure du désaccord

    results.append({
        "Name": agent["name"],
        "Weighted %": w_score,
        "Cosine %": c_score,
        "Delta": delta,
        "Interpretation": get_interpretation(w_score, c_score)
    })

# =========================
# 4. TRI & AFFICHAGE
# =========================

results.sort(key=lambda x: x["Cosine %"], reverse=True)

print("\n" + "=" * 100)
print("COMPARAISON : WEIGHTED SCORE vs COSINE SIMILARITY — Justification du choix algorithmique")
print(f"Profil poste cible : 45 compétences | Niveaux requis : 2 à 4")
print("=" * 100 + "\n")

header = f"{'Nom Agent':<22} | {'Weighted %':<12} | {'Cosine %':<10} | {'|Delta|':<8} | Interprétation"
print(header)
print("-" * len(header))

for r in results:
    row = (f"{r['Name']:<22} | {r['Weighted %']:<12} | {r['Cosine %']:<10} | "
           f"{r['Delta']:<8} | {r['Interpretation']}")
    print(row)

# =========================
# 5. ANALYSE DES DIVERGENCES (FIX 5 : cœur de la justification)
# =========================

print("\n" + "=" * 100)
print("ANALYSE DES DIVERGENCES — Quand les deux métriques désaccordent")
print("=" * 100)

divergent = [r for r in results if r["Delta"] > 15]
if divergent:
    for r in divergent:
        print(f"\n→ {r['Name']} : Weighted={r['Weighted %']}% | Cosine={r['Cosine %']}% | Δ={r['Delta']}%")
        if r["Weighted %"] > r["Cosine %"]:
            print("   ⚠ Couvre les niveaux requis mais le profil global n'est pas aligné.")
            print("   → Le Cosine détecte un profil 'gonflé' : compétences présentes mais mal orientées.")
        else:
            print("   ⚠ Profil bien orienté mais ne couvre pas tous les niveaux requis.")
            print("   → Le Weighted Score révèle des lacunes que le Cosine masque.")
else:
    print("Aucune divergence significative (Δ > 15%) détectée.")

# =========================
# 6. CONCLUSION JUSTIFIÉE
# =========================

print("\n" + "=" * 100)
print("CONCLUSION : Quel algorithme choisir et pourquoi ?")
print("=" * 100)
print("""
┌─────────────────────┬──────────────────────────────────────────┬───────────────────────────────────────────┐
│ Critère             │ Weighted Score                           │ Cosine Similarity                         │
├─────────────────────┼──────────────────────────────────────────┼───────────────────────────────────────────┤
│ Ce qu'il mesure     │ Taux de couverture des niveaux requis    │ Alignement directionnel du profil         │
│ Sensible aux 0      │ OUI → pénalise les compétences absentes  │ NON → ignore les dimensions nulles        │
│ Sensible aux niveaux│ OUI → mesure l'écart exact de niveau     │ Partiel → normalise les amplitudes        │
│ Cas d'usage idéal   │ Vérification des prérequis stricts       │ Recommandation de profils similaires      │
│ Risque principal    │ Favorise les profils "complets mais bas" │ Favorise les profils "orientés mais creux"│
└─────────────────────┴──────────────────────────────────────────┴───────────────────────────────────────────┘

RECOMMANDATION :
  → Utiliser le Weighted Score comme filtre de seuil (gate : ex. ≥ 60%)
  → Utiliser le Cosine Similarity comme score de classement final
  → L'Agent Desequilibre illustre parfaitement pourquoi l'un seul est insuffisant.
""")