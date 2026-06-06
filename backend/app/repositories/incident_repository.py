from datetime import datetime, timezone
from sqlalchemy.orm import Session

from app.models.incident import Incident

VALID_STATUSES = {"OPEN", "INVESTIGATING", "RESOLVED"}


class IncidentRepository:

    def create(
        self,
        db: Session,
        incident: Incident,
    ) -> Incident:
        db.add(incident)
        db.commit()
        db.refresh(incident)
        return incident

    def get_all(self, db: Session) -> list[Incident]:
        return db.query(Incident).order_by(Incident.created_at.desc()).all()

    def get_by_id(self, db: Session, incident_id: int) -> Incident | None:
        return (
            db.query(Incident)
            .filter(Incident.id == incident_id)
            .first()
        )

    def update_status(
        self,
        db: Session,
        incident: Incident,
        new_status: str,
    ) -> Incident:
        incident.status = new_status

        # Auto-stamp resolved_at when transitioning to RESOLVED
        if new_status == "RESOLVED":
            incident.resolved_at = datetime.now(timezone.utc)
        elif incident.resolved_at is not None:
            # Re-opening a resolved incident clears the timestamp
            incident.resolved_at = None

        db.commit()
        db.refresh(incident)
        return incident