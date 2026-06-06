from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.orm import Session

from app.db.dependencies import get_db

from app.schemas.incident import (
    IncidentCreate,
    IncidentResponse,
    IncidentStatusUpdate,
)
from app.schemas.log import (
    LogCreate,
    LogResponse,
    BulkLogUpload,
    BulkLogResponse,
    SearchRequest,
    SearchResult,
    ChatRequest,
    ChatResponse,
)
from app.schemas.rca import RCAResponse, PostmortemResponse

from app.services.incident_service import IncidentService
from app.services.log_service import LogService
from app.ai.rag_service import build_rag_context
from app.ai.llm_service import generate_rca, generate_postmortem, answer_question

router = APIRouter(
    prefix="/incidents",
    tags=["Incidents"],
)

incident_service = IncidentService()
log_service = LogService()

VALID_STATUSES = {"OPEN", "INVESTIGATING", "RESOLVED"}


# ─────────────────────────────────────────────────────────────────────────────
# Helpers
# ─────────────────────────────────────────────────────────────────────────────

def _get_incident_or_404(incident_id: int, db: Session):
    incident = incident_service.get_incident(db, incident_id)
    if not incident:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Incident {incident_id} not found",
        )
    return incident


def _llm_error(e: Exception):
    raise HTTPException(
        status_code=status.HTTP_503_SERVICE_UNAVAILABLE,
        detail=f"LLM unavailable: {str(e)}. Is Ollama running? (ollama serve)",
    )


# ─────────────────────────────────────────────────────────────────────────────
# Incident CRUD
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "",
    response_model=IncidentResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new incident",
)
def create_incident(
    incident: IncidentCreate,
    db: Session = Depends(get_db),
):
    return incident_service.create_incident(db, incident)


@router.get(
    "",
    response_model=list[IncidentResponse],
    summary="List all incidents (newest first)",
)
def get_incidents(db: Session = Depends(get_db)):
    return incident_service.get_incidents(db)


@router.get(
    "/{incident_id}",
    response_model=IncidentResponse,
    summary="Get a single incident",
)
def get_incident(
    incident_id: int,
    db: Session = Depends(get_db),
):
    return _get_incident_or_404(incident_id, db)


@router.patch(
    "/{incident_id}/status",
    response_model=IncidentResponse,
    summary="Update incident status (OPEN | INVESTIGATING | RESOLVED)",
)
def update_status(
    incident_id: int,
    body: IncidentStatusUpdate,
    db: Session = Depends(get_db),
):
    """
    Incident lifecycle management:
        OPEN → INVESTIGATING → RESOLVED

    When status is set to RESOLVED, resolved_at is automatically stamped.
    Re-opening a RESOLVED incident clears resolved_at.
    """
    if body.status not in VALID_STATUSES:
        raise HTTPException(
            status_code=status.HTTP_422_UNPROCESSABLE_ENTITY,
            detail=f"Invalid status '{body.status}'. Must be one of: {sorted(VALID_STATUSES)}",
        )

    incident = _get_incident_or_404(incident_id, db)
    return incident_service.update_status(db, incident_id, body.status)


# ─────────────────────────────────────────────────────────────────────────────
# Phase 3.1 — Log Ingestion (single)
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/{incident_id}/logs",
    response_model=LogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest a single log line (auto-embeds to pgvector)",
)
def ingest_log(
    incident_id: int,
    body: LogCreate,
    db: Session = Depends(get_db),
):
    _get_incident_or_404(incident_id, db)
    return log_service.ingest_log(
        db,
        incident_id=incident_id,
        source=body.source,
        log_content=body.log_content,
    )


@router.post(
    "/{incident_id}/logs/bulk",
    response_model=BulkLogResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Bulk upload a raw log file (auto-chunks + embeds each line)",
)
def ingest_bulk_logs(
    incident_id: int,
    body: BulkLogUpload,
    db: Session = Depends(get_db),
):
    """
    Upload a full multiline log string. Each line is:
        1. Filtered (blank / short lines are skipped)
        2. Saved to incident_logs
        3. Embedded via sentence-transformers
        4. Stored in log_embeddings (pgvector)

    Returns a summary: { ingested, embedded, skipped }

    Example body:
        {
          "source": "payment-service",
          "raw_logs": "2026-06-06 11:05:12 ERROR db timeout\\n2026-06-06 11:05:13 ERROR db timeout"
        }
    """
    _get_incident_or_404(incident_id, db)
    return log_service.ingest_bulk(
        db,
        incident_id=incident_id,
        source=body.source,
        raw_logs=body.raw_logs,
    )


@router.get(
    "/{incident_id}/logs",
    response_model=list[LogResponse],
    summary="Get all logs for an incident",
)
def get_logs(
    incident_id: int,
    db: Session = Depends(get_db),
):
    _get_incident_or_404(incident_id, db)
    return log_service.get_logs(db, incident_id)


# ─────────────────────────────────────────────────────────────────────────────
# Phase 3.6 — Semantic Search
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/{incident_id}/search",
    response_model=list[SearchResult],
    summary="Semantic search over logs (pgvector cosine distance)",
)
def semantic_search(
    incident_id: int,
    body: SearchRequest,
    db: Session = Depends(get_db),
):
    """
    Convert a natural-language query into a vector and find the most
    semantically similar log chunks stored in pgvector.

    Keyword search cannot find "DB unavailable" when you search "database error".
    Vector search can — because meaning is encoded, not just tokens.
    """
    _get_incident_or_404(incident_id, db)
    return log_service.semantic_search(
        db,
        query=body.query,
        incident_id=incident_id,
    )


# ─────────────────────────────────────────────────────────────────────────────
# Phase 3.10 — RCA Generation
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/{incident_id}/analyze",
    response_model=RCAResponse,
    summary="Generate AI Root Cause Analysis (RAG + Ollama)",
)
def analyze_incident(
    incident_id: int,
    db: Session = Depends(get_db),
):
    """
    Full RAG → LLM pipeline:

        Fetch logs
            ↓
        Semantic search (most relevant chunks)
            ↓
        Historical similarity search
            ↓
        Build prompt context
            ↓
        Ollama LLM (qwen3:8b)
            ↓
        Structured JSON: root_cause, impact, resolution, preventive_actions
    """
    incident = _get_incident_or_404(incident_id, db)
    context = build_rag_context(db, incident_id=incident_id, query=incident.description)

    try:
        return generate_rca(
            current_logs=context["current_logs"],
            relevant_chunks=context["relevant_chunks"],
            similar_incidents=context["similar_incidents"],
        )
    except Exception as e:
        _llm_error(e)


# ─────────────────────────────────────────────────────────────────────────────
# Postmortem Generation
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/{incident_id}/postmortem",
    response_model=PostmortemResponse,
    summary="Generate a full postmortem report (RAG + Ollama)",
)
def generate_postmortem_report(
    incident_id: int,
    db: Session = Depends(get_db),
):
    """
    Generates a comprehensive postmortem document including:
        - Executive summary
        - Incident timeline (inferred from logs)
        - Root cause
        - Impact assessment
        - Resolution steps
        - Preventive actions
        - Lessons learned

    More detailed than /analyze — intended for post-incident review.
    """
    incident = _get_incident_or_404(incident_id, db)
    context = build_rag_context(db, incident_id=incident_id, query=incident.description)

    try:
        result = generate_postmortem(
            incident_title=incident.title,
            incident_description=incident.description,
            current_logs=context["current_logs"],
            relevant_chunks=context["relevant_chunks"],
            similar_incidents=context["similar_incidents"],
        )
    except Exception as e:
        _llm_error(e)

    return {
        **result,
        "incident_id":              incident.id,
        "title":                    incident.title,
        "severity":                 incident.severity,
        "created_at":               incident.created_at,
        "resolved_at":              incident.resolved_at,
        "log_count":                len(context["current_logs"]),
        "similar_incidents_found":  len(context["similar_incidents"]),
    }


# ─────────────────────────────────────────────────────────────────────────────
# Chat with Incidents
# ─────────────────────────────────────────────────────────────────────────────

@router.post(
    "/{incident_id}/chat",
    response_model=ChatResponse,
    summary="Ask a question about this incident (RAG Q&A)",
)
def chat_with_incident(
    incident_id: int,
    body: ChatRequest,
    db: Session = Depends(get_db),
):
    """
    Natural language Q&A grounded in the incident's logs.

    Flow:
        question → embedding → semantic search → relevant chunks → LLM → answer

    Examples:
        "When did the database start failing?"
        "How many connection errors occurred?"
        "What was the first sign of trouble?"

    The answer is grounded in actual logs — not hallucinated.
    The 'sources' field returns the exact log lines used.
    """
    _get_incident_or_404(incident_id, db)

    # Find relevant log chunks for this specific question
    relevant = log_service.semantic_search(
        db,
        query=body.question,
        incident_id=incident_id,
        limit=5,
    )
    chunks = [r["chunk_text"] for r in relevant]

    try:
        result = answer_question(
            question=body.question,
            relevant_chunks=chunks,
        )
    except Exception as e:
        _llm_error(e)

    return ChatResponse(
        question=body.question,
        answer=result.get("answer", ""),
        sources=result.get("sources", chunks),
    )