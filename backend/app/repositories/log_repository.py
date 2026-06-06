from sqlalchemy.orm import Session

from app.models.incident_log import IncidentLog


class LogRepository:

    def create(
        self,
        db: Session,
        log: IncidentLog,
    ) -> IncidentLog:
        db.add(log)
        db.commit()
        db.refresh(log)
        return log

    def get_by_incident(
        self,
        db: Session,
        incident_id: int,
    ) -> list[IncidentLog]:
        return (
            db.query(IncidentLog)
            .filter(IncidentLog.incident_id == incident_id)
            .all()
        )
