from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

from app.api.v1.health import router as health_router
from app.api.v1.incidents import router as incident_router

from app.db.base import Base
from app.db.database import engine

# Import all models so SQLAlchemy registers them with Base.metadata
from app.models.incident import Incident           # noqa: F401
from app.models.incident_log import IncidentLog    # noqa: F401
from app.models.log_embedding import LogEmbedding  # noqa: F401

app = FastAPI(
    title="IncidentIQ",
    description="AI-powered Incident Response & Root Cause Analysis",
    version="0.3.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:5173", 
        "http://127.0.0.1:5173", 
        "http://localhost:3000", 
        "http://127.0.0.1:3000"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

Base.metadata.create_all(bind=engine)

app.include_router(health_router)
app.include_router(incident_router)


@app.get("/", tags=["Root"])
def root():
    return {"message": "IncidentIQ Running", "version": "0.3.0"}