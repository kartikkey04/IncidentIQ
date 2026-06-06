from sqlalchemy.orm import Session

from app.services.log_service import LogService

_log_service = LogService()


def build_rag_context(
    db: Session,
    incident_id: int,
    query: str = "root cause analysis",
) -> dict:
    """
    Phase 3.8 — RAG Context Builder

    Assembles the three context blocks passed to the LLM:

        1. current_logs     — raw log lines for this incident
        2. relevant_chunks  — semantically closest log chunks (same incident)
        3. similar_incidents — top matching chunks from historical incidents

    The LLM uses this grounded context to produce a factual RCA
    rather than hallucinating from general training data.

    Prompt template:
        You are an SRE expert.
        Current Logs: {current_logs}
        Historical Incidents: {similar_incidents}
        → Generate Root Cause, Impact, Resolution, Preventive Actions
    """
    # 1. All raw logs for this incident
    raw_logs = _log_service.get_logs(db, incident_id)
    current_logs = [log.log_content for log in raw_logs]

    # 2. Semantic search within this incident's embeddings
    relevant_chunks = _log_service.semantic_search(
        db,
        query=query,
        incident_id=incident_id,
        limit=5,
    )

    # 3. Similar historical incidents (across all other incidents)
    similar_incidents = _log_service.find_similar_incidents(
        db,
        query=query,
        exclude_incident_id=incident_id,
        limit=3,
    )

    return {
        "current_logs":      current_logs,
        "relevant_chunks":   [r["chunk_text"] for r in relevant_chunks],
        "similar_incidents": similar_incidents,
    }
