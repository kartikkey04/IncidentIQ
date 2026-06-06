from sentence_transformers import SentenceTransformer

# Loaded once at module level — singleton, no per-request overhead
_model = SentenceTransformer("all-MiniLM-L6-v2")


def generate_embedding(text: str) -> list[float]:
    """
    Convert a text string into a 384-dimensional embedding vector.

    Uses sentence-transformers/all-MiniLM-L6-v2:
    - Free, offline, no API key needed
    - 384 dimensions — matches pgvector column size
    - Fast enough for real-time ingest

    Example:
        generate_embedding("database connection timeout")
        → [0.123, -0.234, ... ]  # 384 floats
    """
    return _model.encode(text).tolist()
