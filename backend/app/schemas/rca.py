from datetime import datetime
from pydantic import BaseModel


class RCAResponse(BaseModel):
    root_cause: str
    impact: str
    resolution: str
    preventive_actions: list[str]


class PostmortemResponse(BaseModel):
    incident_id: int
    title: str
    severity: str
    created_at: datetime
    resolved_at: datetime | None

    # AI-generated sections
    summary: str
    timeline: list[str]
    root_cause: str
    impact: str
    resolution: str
    preventive_actions: list[str]
    lessons_learned: str

    # Source context used
    log_count: int
    similar_incidents_found: int
