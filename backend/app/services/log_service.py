from sqlalchemy.orm import Session

from app.models.incident_log import IncidentLog
from app.models.log_embedding import LogEmbedding
from app.repositories.log_repository import LogRepository
from app.repositories.embedding_repository import EmbeddingRepository
from app.ai.embedding_service import generate_embedding

# Minimum line length to bother embedding — filters out blank/noise lines
MIN_LINE_LENGTH = 10


class LogService:
    """
    Orchestrates the full log ingest pipeline:

        1. Save raw log to incident_logs
        2. Generate embedding via sentence-transformers
        3. Save embedding to log_embeddings (pgvector)

    Phase 3.5 flow:
        Log → Embedding → Store in pgvector
    """

    def __init__(self):
        self.log_repo = LogRepository()
        self.embedding_repo = EmbeddingRepository()

    # ──────────────────────────────────────────────────────────────
    # Single log ingest
    # ──────────────────────────────────────────────────────────────

    def ingest_log(
        self,
        db: Session,
        incident_id: int,
        source: str,
        log_content: str,
    ) -> IncidentLog:
        """Save one log line and embed it immediately."""
        log = IncidentLog(
            incident_id=incident_id,
            source=source,
            log_content=log_content,
        )
        saved_log = self.log_repo.create(db, log)

        vector = generate_embedding(log_content)
        self.embedding_repo.create(
            db,
            LogEmbedding(
                incident_id=incident_id,
                chunk_text=log_content,
                embedding=vector,
            ),
        )

        return saved_log

    # ──────────────────────────────────────────────────────────────
    # Bulk log ingest
    # ──────────────────────────────────────────────────────────────

    def ingest_bulk(
        self,
        db: Session,
        incident_id: int,
        source: str,
        raw_logs: str,
    ) -> dict:
        """
        Phase 3 — Bulk Log Upload

        Accepts a raw multiline log string, splits into lines,
        filters noise, embeds each line, and stores in pgvector.

        Flow:
            raw_logs (multiline string)
                ↓
            Split by newline → individual lines
                ↓
            Filter blank / too-short lines
                ↓
            For each line: save log + generate embedding + store vector
                ↓
            Return stats: ingested, embedded, skipped
        """
        lines = raw_logs.strip().splitlines()

        ingested = 0
        embedded = 0
        skipped = 0

        for line in lines:
            line = line.strip()

            if len(line) < MIN_LINE_LENGTH:
                skipped += 1
                continue

            # Persist raw log
            log = IncidentLog(
                incident_id=incident_id,
                source=source,
                log_content=line,
            )
            self.log_repo.create(db, log)
            ingested += 1

            # Generate and store embedding
            vector = generate_embedding(line)
            self.embedding_repo.create(
                db,
                LogEmbedding(
                    incident_id=incident_id,
                    chunk_text=line,
                    embedding=vector,
                ),
            )
            embedded += 1

        return {
            "ingested": ingested,
            "embedded": embedded,
            "skipped": skipped,
        }

    # ──────────────────────────────────────────────────────────────
    # Fetch
    # ──────────────────────────────────────────────────────────────

    def get_logs(
        self,
        db: Session,
        incident_id: int,
    ) -> list[IncidentLog]:
        return self.log_repo.get_by_incident(db, incident_id)

    # ──────────────────────────────────────────────────────────────
    # Phase 3.6 — Semantic Search
    # ──────────────────────────────────────────────────────────────

    def semantic_search(
        self,
        db: Session,
        query: str,
        incident_id: int | None = None,
        limit: int = 5,
    ) -> list[dict]:
        """
        Convert query to embedding, find closest log chunks via cosine distance.

        Example:
            query: "database timeout"
            matches: "database connection timeout", "DB pool exhausted"

        Keyword search cannot do this — vector search can.
        """
        query_vec = generate_embedding(query)
        return self.embedding_repo.search_similar(
            db,
            query_vector=query_vec,
            limit=limit,
            incident_id=incident_id,
        )

    # ──────────────────────────────────────────────────────────────
    # Phase 3.7 — Historical Incident Search
    # ──────────────────────────────────────────────────────────────

    def find_similar_incidents(
        self,
        db: Session,
        query: str,
        exclude_incident_id: int | None = None,
        limit: int = 3,
    ) -> list[dict]:
        """
        Find past incidents with similar log patterns.
        Answers: "Has this happened before?"
        """
        query_vec = generate_embedding(query)
        results = self.embedding_repo.search_similar(
            db,
            query_vector=query_vec,
            limit=limit + 10,
        )

        seen: set[int] = set()
        filtered: list[dict] = []

        for r in results:
            iid = r["incident_id"]
            if iid == exclude_incident_id:
                continue
            if iid not in seen:
                seen.add(iid)
                filtered.append(r)
            if len(filtered) >= limit:
                break

        return filtered
