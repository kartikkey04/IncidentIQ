from sqlalchemy.orm import Session
from sqlalchemy import select

from app.models.log_embedding import LogEmbedding


class EmbeddingRepository:

    def create(
        self,
        db: Session,
        embedding: LogEmbedding,
    ) -> LogEmbedding:
        db.add(embedding)
        db.commit()
        db.refresh(embedding)
        return embedding

    def search_similar(
        self,
        db: Session,
        query_vector: list[float],
        limit: int = 5,
        incident_id: int | None = None,
    ) -> list[dict]:
        """
        Find the most semantically similar log chunks using cosine distance.

        ORDER BY embedding <=> query_vector (pgvector cosine distance operator).
        Optionally scope to a single incident.
        """
        stmt = (
            select(
                LogEmbedding.incident_id,
                LogEmbedding.chunk_text,
                LogEmbedding.embedding.cosine_distance(query_vector).label("distance"),
            )
        )

        if incident_id is not None:
            stmt = stmt.where(LogEmbedding.incident_id == incident_id)

        stmt = stmt.order_by("distance").limit(limit)

        rows = db.execute(stmt).all()

        return [
            {
                "incident_id": row.incident_id,
                "chunk_text":  row.chunk_text,
                "distance":    float(row.distance),
            }
            for row in rows
        ]
