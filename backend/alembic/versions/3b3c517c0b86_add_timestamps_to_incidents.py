"""add_timestamps_to_incidents

Revision ID: 3b3c517c0b86
Revises: 63c0136944d1
Create Date: 2026-06-06 01:45:07.516427

"""
from typing import Sequence, Union

from alembic import op
import sqlalchemy as sa
from pgvector.sqlalchemy import Vector


# revision identifiers, used by Alembic.
revision: str = '3b3c517c0b86'
down_revision: Union[str, Sequence[str], None] = '63c0136944d1'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    """Upgrade schema."""
    # Add timestamps to incidents
    op.add_column('incidents', sa.Column('created_at', sa.DateTime(timezone=True), server_default=sa.text('now()'), nullable=False))
    op.add_column('incidents', sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True))

    # HNSW index on log_embeddings.embedding
    # ----------------------------------------------------------
    # Why HNSW over IVFFlat?
    #   - No need to pre-train (IVFFlat requires a training pass)
    #   - Better recall at high query loads
    #   - Recommended by pgvector for most use cases
    #
    # m=16       → max connections per node (higher = better recall, more memory)
    # ef_construction=64 → build-time search width (higher = better index, slower build)
    # vector_cosine_ops → matches our cosine_distance() query operator
    #
    # CONCURRENTLY requires running outside a transaction block
    # ----------------------------------------------------------
    with op.get_context().autocommit_block():
        op.execute("""
            CREATE INDEX CONCURRENTLY IF NOT EXISTS
                hnsw_log_embeddings_embedding
            ON log_embeddings
            USING hnsw (embedding vector_cosine_ops)
            WITH (m = 16, ef_construction = 64)
        """)


def downgrade() -> None:
    """Downgrade schema."""
    op.execute("DROP INDEX IF EXISTS hnsw_log_embeddings_embedding")
    op.drop_column('incidents', 'resolved_at')
    op.drop_column('incidents', 'created_at')
