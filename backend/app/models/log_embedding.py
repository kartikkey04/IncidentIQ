from sqlalchemy import Text, ForeignKey
from sqlalchemy.orm import Mapped, mapped_column
from pgvector.sqlalchemy import Vector

from app.db.base import Base


class LogEmbedding(Base):
    __tablename__ = "log_embeddings"

    id: Mapped[int] = mapped_column(
        primary_key=True,
        index=True
    )

    incident_id: Mapped[int] = mapped_column(
        ForeignKey("incidents.id"),
        index=True
    )

    # The original log chunk that was embedded
    chunk_text: Mapped[str] = mapped_column(Text)

    # 384 dimensions — all-MiniLM-L6-v2 output size
    embedding = mapped_column(Vector(384))
