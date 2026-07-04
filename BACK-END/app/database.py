from sqlalchemy import create_engine
from sqlalchemy.ext.declarative import declarative_base
from sqlalchemy.orm import sessionmaker

# Connexion à la BDD existante (NOVA-RH)
URL_NOVA = "postgresql://postgres:1234@127.0.0.1/gpec"
engine_nova = create_engine(URL_NOVA)
SessionNova = sessionmaker(autocommit=False, autoflush=False, bind=engine_nova)

# Connexion à ta nouvelle BDD (GPEC_DB)
URL_GPEC = "postgresql://postgres:1234@127.0.0.1/gpec_db"
engine_gpec = create_engine(URL_GPEC)
SessionGpec = sessionmaker(autocommit=False, autoflush=False, bind=engine_gpec)

BaseNova = declarative_base()
BaseGpec = declarative_base()

# Fonctions pour récupérer les sessions dans FastAPI
def get_db_nova():
    db = SessionNova()
    try:
        yield db
    finally:
        db.close()

def get_db_gpec():
    db = SessionGpec()
    try:
        yield db
    finally:
        db.close()