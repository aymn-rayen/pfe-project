# GPEC Application - Main Entry Point
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from app.database import engine_nova, engine_gpec
from app import models
from app.api.endpoints import agents, competences, evaluation, postes, matching, plans, mobilites
from app.api import prediction
from app.services.ml_service import ml_service
from app.services.recommendation_service import nlp_engine


app = FastAPI(
    title="SIRH GPEC Sonelgaz",
    description="Module de Gestion Prévisionnelle des Emplois et des Compétences"
)

# CONFIGURATION CORS
app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", 
        "http://127.0.0.1:5173",
        "http://localhost:8000",
        "http://127.0.0.1:8000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# INITIALISATION : CRÉATION DES TABLES
@app.on_event("startup")
def startup_event():
    # Crée les tables dans NOVA-RH (gpec) si elles manquent
    models.BaseNova.metadata.create_all(bind=engine_nova)
    # Crée les tables dans ton module (gpec_db)
    models.BaseGpec.metadata.create_all(bind=engine_gpec)
    # Initialisation des modélés IA
    ml_service.load()
    nlp_engine.load()
    
    print("--- Bases de données et Moteurs IA prêts ---")


# INCLUSION DES ROUTERS
app.include_router(agents.router, prefix="/agents", tags=["Agents"])
app.include_router(competences.router, prefix="/competences", tags=["Compétences"])
app.include_router(evaluation.router, prefix="/evaluations", tags=["Évaluations"])
app.include_router(postes.router, prefix="/postes", tags=["Postes"])
app.include_router(matching.router, prefix="/matching", tags=["Matching"])
app.include_router(plans.router, prefix="/plans", tags=["Plans de Développement"])
app.include_router(mobilites.router, prefix="/mobilites", tags=["Mobilité"])
app.include_router(prediction.router)

