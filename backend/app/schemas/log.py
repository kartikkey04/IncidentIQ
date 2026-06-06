from pydantic import BaseModel


class LogCreate(BaseModel):
    source: str
    log_content: str


class BulkLogUpload(BaseModel):
    source: str
    raw_logs: str   # Full multiline log text — will be chunked line-by-line


class LogResponse(BaseModel):
    id: int
    incident_id: int
    source: str
    log_content: str

    model_config = {"from_attributes": True}


class BulkLogResponse(BaseModel):
    ingested: int
    embedded: int
    skipped: int    # blank/noise lines


class SearchRequest(BaseModel):
    query: str


class SearchResult(BaseModel):
    incident_id: int
    chunk_text: str
    distance: float


class ChatRequest(BaseModel):
    question: str


class ChatResponse(BaseModel):
    question: str
    answer: str
    sources: list[str]   # the log chunks used to answer
