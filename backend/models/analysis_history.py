from datetime import datetime, timezone
from sqlalchemy.dialects.postgresql import JSONB
from backend.database import db

# Use PostgreSQL JSONB when on Postgres, fallback to db.JSON for SQLite testing
JsonType = JSONB().with_variant(db.JSON(), "sqlite")

class AnalysisHistory(db.Model):
    """Analysis history record stored per user."""
    __tablename__ = "analysis_history"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True
    )
    filename = db.Column(db.String(255), nullable=True, default="untitled.py")
    quality_score = db.Column(db.Integer, nullable=True)
    quality_rating = db.Column(db.String(50), nullable=True)
    status = db.Column(db.String(50), nullable=False, default="success")
    metrics = db.Column(JsonType, nullable=True)
    findings = db.Column(JsonType, nullable=True)
    summary = db.Column(JsonType, nullable=True)
    source_code = db.Column(db.Text, nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        index=True
    )

    def to_dict(self, include_source: bool = True, include_findings: bool = True) -> dict:
        """Serialize history record for API response."""
        data = {
            "id": self.id,
            "user_id": self.user_id,
            "filename": self.filename or "untitled.py",
            "quality_score": self.quality_score,
            "quality_rating": self.quality_rating,
            "status": self.status,
            "metrics": self.metrics,
            "summary": self.summary,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }
        if include_findings:
            data["findings"] = self.findings
        if include_source:
            data["source_code"] = self.source_code
        return data

    def __repr__(self):
        return f"<AnalysisHistory id={self.id} user_id={self.user_id} score={self.quality_score}>"
