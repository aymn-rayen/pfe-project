import pandas as pd
import numpy as np
import os
import re
import torch
import unicodedata
import logging
from sqlalchemy.orm import Session
from app.models import GpecEcart
from typing import List, Dict, Optional
from sentence_transformers import SentenceTransformer, util
from rank_bm25 import BM25Okapi
from pathlib import Path

# ─────────────────────────────────────────────────────────────────────────────
# Configuration des chemins V15
# ─────────────────────────────────────────────────────────────────────────────
BASE_DIR = Path(__file__).parent.parent.parent.parent
CSV_PATH = BASE_DIR / "modeleNLP" / "catalogue_formations_v17 (1).csv"
# Fallback si le CSV n'existe pas
if not CSV_PATH.exists():
    CSV_PATH = BASE_DIR / "modeleNLP" / "themes_final_avec_COMP.csv"
if not CSV_PATH.exists():
    CSV_PATH = BASE_DIR / "nettoyage_TableFormation" / "table_formationtheme" / "themes_final_canonique.csv"

MODEL_PATH = BASE_DIR / "ml_models" / "nlp_model_v15"
MODEL_NAME = 'intfloat/multilingual-e5-base'

# Configuration du logging
logging.basicConfig(level=logging.INFO)
logger = logging.getLogger("nlp_service_v15")

# ─────────────────────────────────────────────────────────────────────────────
# Dictionnaire d'abréviations (V15)
# ─────────────────────────────────────────────────────────────────────────────
ABBR = {
    r'\bHTA\b'       : 'haute tension a',
    r'\bHTB\b'       : 'haute tension b',
    r'\bHT\b'        : 'haute tension',
    r'\bBT\b'        : 'basse tension',
    r'\bMT\b'        : 'moyenne tension',
    r'\bTHT\b'       : 'très haute tension',
    r'\bHSE\b'       : 'hygiène sécurité environnement',
    r'\bH\s+S\s+E\b' : 'hygiène sécurité environnement',
    r'\bGMAO\b'      : 'gestion maintenance assistée ordinateur',
    r'\bRH\b'        : 'ressources humaines',
    r'\bkV\b'        : 'kilovolt',
    r'\bMW\b'        : 'mégawatt',
    r'\bLST\b'       : 'ligne sous tension',
    r'\bBP\b'        : 'basse pression',
    r'\bHP\b'        : 'haute pression',
    r'\bGRTE\b'      : 'gestionnaire réseau transport électricité',
    r'\bGRTG\b'      : 'gestionnaire réseau transport gaz',
    r'\bCPHS\b'      : 'comité paritaire hygiène sécurité',
    r'\bSCF\b'       : 'système comptable financier',
    r'\bPGI\b'       : 'progiciel gestion intégré',
    r'\bERP\b'       : 'enterprise resource planning',
    r'\bQSE\b'       : 'qualité sécurité environnement',
    r'\bNTIC\b'      : 'nouvelles technologies information communication',
    r'\bGPC\b'       : 'gestion prévision compétences',
    r'\bCRR\b'       : 'centre régional réseau',
}

def fix_encoding(text: str) -> str:
    if not isinstance(text, str): return ''
    artefacts = ['Ã©','Ã¨','Ã ','Ã§','Ã®','Ã´','Ã»','Ã¹','Ã¢']
    if any(a in text for a in artefacts):
        try: return text.encode('latin-1').decode('utf-8')
        except: pass
    return text

def clean_query(text: str) -> str:
    """Nettoyage requêtes lacunes + expansion abréviations (V15)."""
    text = fix_encoding(text)
    if not text.strip(): return ''
    text = unicodedata.normalize('NFC', text).strip()
    for pat, rep in ABBR.items():
        text = re.sub(pat, rep, text, flags=re.IGNORECASE|re.UNICODE)
    # Suppression préfixes lacunes / niveaux
    text = re.sub(
        r'^(lacune|écart|déficit|niveau insuffisant|écart constaté)'
        r'(\s*(identifi[eé][e]?\s*)?:)?\s*'
        r'(niveau\s+\d+[\s/]+\d+\s*:?\s*)?',
        '', text, flags=re.IGNORECASE|re.UNICODE
    )
    text = re.sub(r'[^\w\s\-\']', ' ', text, flags=re.UNICODE)
    return re.sub(r'\s+', ' ', text).strip().lower()

def clean_theme(text: str) -> str:
    """Nettoyage thèmes catalogue (V15)."""
    text = fix_encoding(text)
    if not text.strip(): return ''
    text = unicodedata.normalize('NFC', text).strip()
    for pat in [r'\bH\s+S\s+E\b', r'\bHSE\b', r'\bGMAO\b', r'\bHTA\b',
                r'\bHTB\b', r'\bBT\b', r'\bMT\b', r'\bHT\b']:
        rep = ABBR.get(pat, '')
        if rep:
            text = re.sub(pat, rep, text, flags=re.IGNORECASE|re.UNICODE)
    text = re.sub(r'[^\w\s\-\']', ' ', text, flags=re.UNICODE)
    return re.sub(r'\s+', ' ', text).strip()

# ─────────────────────────────────────────────────────────────────────────────
# Moteur NLP V15.1 (Modele 2) — Dense Retrieval UNIQUEMENT
# ─────────────────────────────────────────────────────────────────────────────

class NLPRecommendationEngineV15:
    """
    Moteur de recommandation V15.1 :
    - Embeddings Multilingual-E5-Base
    - Indexation par Compétences (Anchors) si disponible
    - Seuils de confiance recalibrés (V12.1)
    """

    def __init__(self):
        self.model = None
        self.catalog_df = None
        self.indexing_targets = []  # Peut être des anchors ou des thèmes
        self.catalog_embeddings = None
        self.mapping = {}           # {anchor: [theme1, theme2, ...]}
        self.is_loaded = False
        self.is_mapping_mode = False
        
        # Seuils calibrés V12.1 (Calibrés sur corpus v17)
        self.thr_haute = 0.9284
        self.thr_moyenne = 0.8828
        self.thr_minimum = 0.7751

    def load(self):
        if self.is_loaded:
            return

        logger.info(f"⏳ Initialisation du moteur NLP V15.1 (Modèle: {MODEL_NAME})...")
        
        # 1. Chargement du modèle
        self.model = SentenceTransformer(MODEL_NAME)
        
        # 2. Chargement du catalogue
        if not CSV_PATH.exists():
            logger.error(f"❌ Catalogue introuvable : {CSV_PATH}")
            return

        df = pd.read_csv(CSV_PATH)
        
        # Mode Mapping (v17+) : anchor -> positive
        if 'anchor' in df.columns and 'positive' in df.columns:
            self.is_mapping_mode = True
            logger.info("  Mode Mapping détecté (Anchor -> Positive)")
            
            # Construire le mapping
            temp_mapping = df.groupby('anchor')['positive'].apply(list).to_dict()
            self.mapping = {clean_theme(k): v for k, v in temp_mapping.items()}
            self.indexing_targets = list(self.mapping.keys())
            
            # Stocker l'original pour le retour
            self.anchor_originals = {clean_theme(k): k for k in temp_mapping.keys()}
        else:
            # Mode Classique : theme_canonique
            self.is_mapping_mode = False
            if 'positive' in df.columns:
                df['theme_canonique'] = df['positive']
            elif 'theme_canonique' not in df.columns:
                col = [c for c in df.columns if 'theme' in c.lower()][0]
                df['theme_canonique'] = df[col]
            
            self.catalog_df = df[['theme_canonique']].drop_duplicates().reset_index(drop=True)
            self.catalog_df['theme_clean'] = self.catalog_df['theme_canonique'].apply(clean_theme)
            self.indexing_targets = self.catalog_df['theme_clean'].tolist()

        # 3. Pré-calcul des embeddings
        logger.info(f"  Encodage de {len(self.indexing_targets)} cibles d'indexation...")
        prefixed_targets = [f"passage: {t}" for t in self.indexing_targets]
        self.catalog_embeddings = self.model.encode(
            prefixed_targets, 
            convert_to_tensor=True,
            show_progress_bar=False,
            normalize_embeddings=True
        )
        
        self.is_loaded = True
        logger.info("✅ Moteur NLP V15.1 prêt")

    def find_matches(self, query: str, top_k: int = 3) -> List[Dict]:
        if not self.is_loaded:
            self.load()

        query_clean = clean_query(query)
        if not query_clean:
            return []

        # Score Dense sur les cibles (Anchors ou Thèmes)
        query_emb = self.model.encode(
            f"query: {query_clean}", 
            convert_to_tensor=True,
            normalize_embeddings=True
        )
        dense_scores = util.cos_sim(query_emb, self.catalog_embeddings)[0].cpu().numpy()
        
        # Trouver les meilleures cibles
        # On prend un peu plus que top_k pour les anchors car un anchor peut donner plusieurs thèmes
        search_top_k = top_k if not self.is_mapping_mode else 3  
        top_idx = np.argsort(-dense_scores)[:search_top_k]
        
        matches = []
        seen_themes = set()

        for idx in top_idx:
            score = float(dense_scores[idx])
            if score < self.thr_minimum:
                continue
            
            target_clean = self.indexing_targets[idx]
            
            if self.is_mapping_mode:
                # Récupérer les thèmes associés à l'anchor
                associated_themes = self.mapping.get(target_clean, [])
                anchor_name = self.anchor_originals.get(target_clean, target_clean)
                
                for theme in associated_themes:
                    if theme in seen_themes: continue
                    seen_themes.add(theme)
                    
                    # Attribution du score de l'anchor au thème
                    conf_data = self._get_confidence(score)
                    matches.append({
                        "theme": theme,
                        "score": score,
                        "anchor": anchor_name, # Info source
                        "confiance": conf_data["label"],
                        "explication": conf_data["expl"]
                    })
            else:
                # Mode classique
                theme_orig = self.catalog_df.iloc[idx]['theme_canonique']
                if theme_orig in seen_themes: continue
                seen_themes.add(theme_orig)
                
                conf_data = self._get_confidence(score)
                matches.append({
                    "theme": theme_orig,
                    "score": score,
                    "confiance": conf_data["label"],
                    "explication": conf_data["expl"]
                })
            
            if len(matches) >= top_k:
                break
                
        return matches

    def _get_confidence(self, score: float) -> Dict:
        if score >= self.thr_haute:
            return {"label": "🟢 Haute", "expl": f"Très fiable ({score:.0%})"}
        elif score >= self.thr_moyenne:
            return {"label": "🟡 Moyenne", "expl": f"Valide ({score:.0%})"}
        else:
            return {"label": "🔴 Faible", "expl": f"Incertain ({score:.0%})"}

# Instance unique du moteur V15
nlp_engine = NLPRecommendationEngineV15()

# ─────────────────────────────────────────────────────────────────────────────
# Service de Recommandation métier
# ─────────────────────────────────────────────────────────────────────────────

def get_recommendations_for_agent(db: Session, matricule: str) -> List[Dict]:
    """
    Analyse les écarts d'un agent et recommande des thèmes via le moteur V15.
    """
    ecarts = db.query(GpecEcart).join(GpecEcart.evaluation).filter(
        GpecEcart.evaluation.has(matricule=matricule),
        GpecEcart.ecart_normalise <= -0.5
    ).all()
    
    if not ecarts:
        return []

    recommendations = []
    
    for ecart in ecarts:
        comp_libelle = ecart.competence.libelle
        
        # Mapping Sémantique V15
        matches = nlp_engine.find_matches(comp_libelle)
        
        suggested_themes = [m['theme'] for m in matches]
        max_score = matches[0]['score'] if matches else 0
        confiance = matches[0]['confiance'] if matches else "N/A"
        
        recommendations.append({
            "competence_id": ecart.competence_id,
            "competence_libelle": comp_libelle,
            "ecart_normalise": float(ecart.ecart_normalise),
            "confidence_score": round(max_score, 4),
            "confiance_label": confiance,
            "themes_suggeres": suggested_themes,
            "details_matches": matches
        })
        
    return recommendations
