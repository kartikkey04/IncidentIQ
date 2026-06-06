from app.models.incident import Incident
from app.repositories.incident_repository import (
    IncidentRepository,
    VALID_STATUSES,
)


class IncidentService:

    def __init__(self):
        self.repo = IncidentRepository()

    def create_incident(self, db, data) -> Incident:
        incident = Incident(
            title=data.title,
            description=data.description,
            severity=data.severity,
        )
        return self.repo.create(db, incident)

    def get_incidents(self, db) -> list[Incident]:
        return self.repo.get_all(db)

    def get_incident(self, db, incident_id: int) -> Incident | None:
        return self.repo.get_by_id(db, incident_id)

    def update_status(
        self,
        db,
        incident_id: int,
        new_status: str,
    ) -> Incident | None:
        """
        Transition an incident through its lifecycle:
            OPEN → INVESTIGATING → RESOLVED

        Auto-stamps resolved_at when status becomes RESOLVED.
        Returns None if incident not found or status is invalid.
        """
        if new_status not in VALID_STATUSES:
            return None

        incident = self.repo.get_by_id(db, incident_id)
        if not incident:
            return None

        return self.repo.update_status(db, incident, new_status)