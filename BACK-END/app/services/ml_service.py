# app/services/ml_service.py
# ─────────────────────────────────────────────────────────────────────────────
# Service ML — Chargement du modèle XGBoost Calibré (v3_90_64) et prédiction
# S'intègre dans l'architecture FastAPI existante (GPEC)
# ─────────────────────────────────────────────────────────────────────────────

import joblib
import json
import numpy as np
import pandas as pd
try:
    import shap
except ImportError:
    shap = None
from pathlib import Path
from typing import Optional

# ── Monkeypatch sklearn pour compatibilité (v1.3.x -> v1.5+) ──────────────────
import sklearn.compose._column_transformer
if not hasattr(sklearn.compose._column_transformer, '_RemainderColsList'):
    class _RemainderColsList(list): pass
    sklearn.compose._column_transformer._RemainderColsList = _RemainderColsList

# ── Chemin vers les artefacts ML ──────────────────────────────────────────────
ML_DIR = Path(__file__).parent.parent.parent.parent / "ml_models"

# Nouveau modèle v3_90_64 (90% Recall, 64% Precision)
MODEL_XGB_PATH  = ML_DIR / "gpec_calibrated_xgb_v3.joblib"
METADATA_PATH   = ML_DIR / "gpec_model_metadata_v3.json"


# ─────────────────────────────────────────────────────────────────────────────
# Singleton — chargé une seule fois au démarrage de l'API
# ─────────────────────────────────────────────────────────────────────────────

class MLPredictionService:
    """
    Service singleton pour le modèle de prédiction de départ (XGBoost Calibré).
    Chargé une seule fois en mémoire au démarrage du serveur FastAPI.
    Utilise SHAP pour l'explicabilité des prédictions.
    """

    def __init__(self):
        self._model_xgb  = None
        self._metadata   = None
        self._explainer  = None
        self._prep_step  = None
        self._loaded     = False

    def load(self):
        """Charge le modèle joblib, les métadonnées et l'explainer SHAP."""
        if self._loaded:
            return

        print("⏳ Chargement du modèle ML...")
        try:
            if not MODEL_XGB_PATH.exists() or not METADATA_PATH.exists():
                print(f"⚠️ Modèles ML introuvables dans {ML_DIR}")
                return

            self._model_xgb  = joblib.load(MODEL_XGB_PATH)

            # Initialisation SHAP (TreeExplainer sur le booster XGBoost du Pipeline)
            if shap:
                try:
                    # Structure : CalibratedClassifierCV -> Pipeline -> [prep, clf]
                    base_pipeline = self._model_xgb.estimator
                    self._prep_step = base_pipeline.named_steps['prep']
                    xgb_clf = base_pipeline.named_steps['clf']
                    self._explainer = shap.TreeExplainer(xgb_clf)
                except Exception as e:
                    print(f"⚠️ Erreur initialisation SHAP Explainer : {e}")
                    self._explainer = None

            with open(METADATA_PATH, "r", encoding="utf-8") as f:
                self._metadata = json.load(f)

            self._loaded = True
            print(f"✅ Modèle ML chargé : {self._metadata.get('version', 'unknown')} (SHAP actif: {self._explainer is not None})")
        except Exception as e:
            print(f"❌ Erreur critique lors du chargement du modèle ML : {e}")
            self._model_xgb = None
            self._loaded = False

    @property
    def model_xgb(self):
        if not self._loaded:
            self.load()
        return self._model_xgb

    @property
    def explainer(self):
        if not self._loaded:
            self.load()
        return self._explainer

    @property
    def prep_step(self):
        if not self._loaded:
            self.load()
        return self._prep_step

    @property
    def metadata(self):
        if not self._loaded:
            self.load()
        return self._metadata

    @property
    def threshold(self) -> float:
        return float(self.metadata.get("best_threshold", 0.5))


# Instance globale — importée dans main.py et les routers
ml_service = MLPredictionService()


# ─────────────────────────────────────────────────────────────────────────────
# Feature Engineering — DOIT correspondre à GPEC_Prediction_Depart_v3_90_64.ipynb
# ─────────────────────────────────────────────────────────────────────────────

def add_features(df: pd.DataFrame) -> pd.DataFrame:
    """
    Feature engineering RH v2 — 24 variables dérivées organisées en 3 groupes.
    Réplique exacte du feature engineering du notebook v3_90_64.
    """
    df = df.copy()

    # ── GROUPE 1 : Features de base (v1) ──────────────────────────
    df['perf_x_satisfaction'] = df['perf_mean'] * df['satisfaction']
    df['promotion_rate']       = df['historique_promotions'] / (df['anciennete'] + 1)
    df['stagnation_index']     = df['duree_poste'] / (df['anciennete'] + 1)
    df['sanction_rate']        = df['nb_sanctions'] / (df['anciennete'] + 1)
    df['is_young']             = (df['age'] < 33).astype(int)
    df['is_junior']            = (df['anciennete'] < 3).astype(int)

    # ── GROUPE 2 : Signaux de désengagement ───────────────────────
    df['risque_cumule']        = df['nb_sanctions'] * df['stagnation_index']
    df['desengagement']        = (
        (df['satisfaction'] < 2.5) & (df['duree_poste'] > 5)
    ).astype(int)
    df['sous_valorise']        = df['perf_mean'] / (df['historique_promotions'] + 1)
    df['formation_sans_promo'] = df['nb_formations'] / (df['historique_promotions'] + 1)

    # ── GROUPE 3 : Signaux quiet quitters (cible FN) ──────────────
    # Satisfaction 'acceptable' mais stagnation élevée
    df['stag_sat_mask'] = (
        (df['satisfaction'] >= 2.5) &
        (df['satisfaction'] <= 3.5) &
        (df['stagnation_index'] > 0.5)
    ).astype(int)

    # Ancienneté élevée + quasi-aucune promotion
    df['senior_sans_promo'] = (
        (df['anciennete'] > 8) &
        (df['promotion_rate'] < 0.05)
    ).astype(int)

    # Durée dans le poste longue / performance correcte (plateau invisible)
    df['plateau_perf'] = (
        df['duree_poste'] / (df['perf_mean'] - 10 + 1).clip(lower=0.1)
    )

    # Nombreuses formations sans évolution de carrière (frustration latente)
    df['frustration_formation'] = (
        (df['nb_formations'] > 3) &
        (df['historique_promotions'] == 0) &
        (df['duree_poste'] > 4)
    ).astype(int)

    return df


# ─────────────────────────────────────────────────────────────────────────────
# Validation des données d'entrée
# ─────────────────────────────────────────────────────────────────────────────

def validate_agent_data(df: pd.DataFrame) -> list[str]:
    """
    Valide les données avant prédiction.
    Retourne la liste des erreurs (vide si tout est OK).
    """
    errors = []

    required = [
        "age", "anciennete", "perf_mean", "nb_sanctions", "nb_formations",
        "sexe", "duree_poste", "satisfaction",
        "historique_changements", "historique_promotions"
    ]
    missing = [c for c in required if c not in df.columns]
    if missing:
        errors.append(f"Colonnes manquantes : {missing}")
        return errors  # stop early

    checks = [
        ("age",                    18, 70),
        ("anciennete",              0, 45),
        ("perf_mean",              10, 20),
        ("satisfaction",            1,  5),
        ("nb_sanctions",            0,  3),
        ("nb_formations",           0, 50),
        ("duree_poste",             0, 45),
        ("historique_promotions",   0, 20),
        ("historique_changements",  0, 20),
    ]
    for col, lo, hi in checks:
        if not df[col].between(lo, hi).all():
            bad = df[~df[col].between(lo, hi)][col].tolist()
            errors.append(f"{col} hors plage [{lo}, {hi}] — valeurs : {bad}")

    if not df["sexe"].isin(["M", "F"]).all():
        errors.append("sexe doit être 'M' ou 'F'")

    if (df["anciennete"] > df["age"] - 18).any():
        errors.append("anciennete ne peut pas dépasser (age - 18)")

    if (df["duree_poste"] > df["anciennete"]).any():
        errors.append("duree_poste ne peut pas dépasser anciennete")

    return errors


# ─────────────────────────────────────────────────────────────────────────────
# Fonction principale de prédiction
# ─────────────────────────────────────────────────────────────────────────────

def risk_label(p: float) -> str:
    if p < 0.20: return "Low"
    if p < 0.45: return "Medium"
    if p < 0.70: return "High"
    return "Very High"

def risk_color(p: float) -> str:
    if p < 0.20: return "#4CAF50"
    if p < 0.45: return "#FFC107"
    if p < 0.70: return "#FF5722"
    return "#B71C1C"


def predict_agents(raw_df: pd.DataFrame) -> list[dict]:
    """
    Prédit le risque de départ pour une liste d'agents en utilisant 
    le modèle XGBoost Calibré v3_90_64 et explique par SHAP.
    """
    # Validation
    errors = validate_agent_data(raw_df)
    if errors:
        raise ValueError(f"Données invalides : {'; '.join(errors)}")

    # Feature engineering
    df_feat = add_features(raw_df)

    # Colonnes features pour le modèle (sans 'matricule' ou 'depart')
    drop_cols = [c for c in ['depart', 'matricule'] if c in df_feat.columns]
    X_input = df_feat.drop(columns=drop_cols)

    # Inférence sur le modèle XGBoost Calibré
    # CalibratedClassifierCV.predict_proba renvoie [P(0), P(1)]
    probas  = ml_service.model_xgb.predict_proba(X_input)[:, 1]
    threshold = ml_service.threshold

    # ── CALCUL DES EXPLICATIONS SHAP ──────────────────────────────────────────
    shap_contributions = []
    if ml_service.explainer:
        try:
            # Transformation via le preprocessing du pipeline (encodage, etc.)
            X_transformed = ml_service.prep_step.transform(X_input)
            
            # Calcul des SHAP values sur le booster
            # shap_vals[i] est la contribution de chaque feature à la "logit" (avant calibration)
            s_vals = ml_service.explainer.shap_values(X_transformed)
            
            # Gestion du format de sortie SHAP 
            # (XGB Classifier peut renvoyer un array ou une liste de 2 arrays)
            if isinstance(s_vals, list):
                s_vals = s_vals[1] # Classe 1 (Départ)

            # Récupération des noms de colonnes en sortie du prep
            try:
                feature_names = ml_service.prep_step.get_feature_names_out()
                # Nettoyage des préfixes sklearn (ex: 'num__anciennete' -> 'anciennete')
                feature_names = [f.split("__")[-1] for f in feature_names]
            except:
                feature_names = [f"f{i}" for i in range(X_transformed.shape[1])]

            for i in range(len(raw_df)):
                # Mapper les contributions {nom: score}
                agent_impacts = {name: float(val) for name, val in zip(feature_names, s_vals[i])}
                # Trier par impact absolu (les facteurs qui font le plus bouger le score)
                top_factors = dict(sorted(agent_impacts.items(), key=lambda x: abs(x[1]), reverse=True)[:6])
                shap_contributions.append(top_factors)
        except Exception as e:
            print(f"⚠️ Erreur SHAP : {e}")
            shap_contributions = [{} for _ in range(len(raw_df))]
    else:
        shap_contributions = [{} for _ in range(len(raw_df))]

    results = []
    for i, (_, row) in enumerate(raw_df.iterrows()):
        p = float(probas[i])
        
        # Pour compatibilité UI existante, on garde les features de base
        # Mais on privilégie SHAP pour l'analyse fine
        features_used = {
            "anciennete": int(row.get("anciennete", 0)),
            "nb_formations": int(row.get("nb_formations", 0)),
            "historique_promotions": int(row.get("historique_promotions", 0)),
            "nb_sanctions": int(row.get("nb_sanctions", 0)),
            "satisfaction": float(row.get("satisfaction", 3.0))
        }
        
        results.append({
            "matricule":       str(row.get("matricule", f"agent_{i}")),
            "departure_proba": round(p, 4),
            "departure_risk":  risk_label(p),
            "departure_flag":  1 if p >= threshold else 0,
            "risk_color":      risk_color(p),
            "threshold_used":  threshold,
            "features":        features_used,
            "shap_explanation": shap_contributions[i] if i < len(shap_contributions) else {}
        })

    return sorted(results, key=lambda x: x["departure_proba"], reverse=True)


def predict_single(agent_data: dict) -> dict:
    """Prédit pour un seul agent (depuis le profil GPEC)."""
    df = pd.DataFrame([agent_data])
    results = predict_agents(df)
    return results[0]


def get_model_info() -> dict:
    """Retourne les métadonnées du modèle pour l'affichage dans l'UI."""
    try:
        meta = ml_service.metadata
        return {
            "model_name":    "XGBoost Calibrated " + meta.get("version", "v3"),
            "test_pr_auc":   meta.get("test_pr_auc"),
            "test_roc_auc":  meta.get("test_roc_auc"),
            "threshold":     meta.get("best_threshold"),
            "train_date":    meta.get("train_date"),
            "dataset_size":  meta.get("dataset_size"),
            "departure_rate": meta.get("departure_rate"),
            "weights":       meta.get("ensemble_weights"), # Garde la clé pour compatibilité UI même si singleton
        }
    except Exception:
        # Fallback si le modèle n'est pas encore généré
        return {
            "model_name": "Modèle ML (Non Chargé)",
            "test_pr_auc": 0, "test_roc_auc": 0, "threshold": 0.5,
            "train_date": "N/A", "dataset_size": 0, "departure_rate": 0
        }

