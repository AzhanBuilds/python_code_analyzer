from datetime import datetime, timedelta, timezone
import hashlib
import secrets
from backend.database import db


class PasswordResetToken(db.Model):
    """Single-use, time-limited password reset token stored as a SHA-256 hash."""
    __tablename__ = "password_reset_tokens"

    id = db.Column(db.Integer, primary_key=True)
    user_id = db.Column(
        db.Integer,
        db.ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )
    token_hash = db.Column(db.String(64), unique=True, nullable=False, index=True)
    expires_at = db.Column(db.DateTime(timezone=True), nullable=False)
    used_at = db.Column(db.DateTime(timezone=True), nullable=True)
    created_at = db.Column(
        db.DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
    )

    user = db.relationship(
        "User",
        backref=db.backref("password_reset_tokens", lazy="dynamic", cascade="all, delete-orphan"),
    )

    @staticmethod
    def hash_token(raw_token: str) -> str:
        """Compute deterministic SHA-256 hex digest for a raw reset token."""
        return hashlib.sha256(raw_token.encode("utf-8")).hexdigest()

    @classmethod
    def create_for_user(cls, user_id: int, expiry_minutes: int = 15) -> tuple["PasswordResetToken", str]:
        """Invalidate prior unused tokens for the user and issue a new single-use token."""
        now = datetime.now(timezone.utc)

        # Invalidate any existing unused tokens for this user
        cls.query.filter(
            cls.user_id == user_id,
            cls.used_at.is_(None),
        ).update({"used_at": now}, synchronize_session=False)

        raw_token = secrets.token_urlsafe(32)
        token_record = cls(
            user_id=user_id,
            token_hash=cls.hash_token(raw_token),
            expires_at=now + timedelta(minutes=expiry_minutes),
        )
        db.session.add(token_record)
        return token_record, raw_token

    def is_valid(self, now: datetime | None = None) -> bool:
        """Return True only if the token has not been used and has not expired."""
        if self.used_at is not None:
            return False
        current_time = now or datetime.now(timezone.utc)
        expires_at = self.expires_at
        # Normalize naive datetimes (e.g., SQLite in tests) to UTC for safe comparison
        if expires_at.tzinfo is None:
            expires_at = expires_at.replace(tzinfo=timezone.utc)
        if current_time.tzinfo is None:
            current_time = current_time.replace(tzinfo=timezone.utc)
        return expires_at > current_time

    def mark_used(self) -> None:
        """Mark the token as consumed so it cannot be reused."""
        self.used_at = datetime.now(timezone.utc)

    def __repr__(self):
        return f"<PasswordResetToken id={self.id} user_id={self.user_id} used={self.used_at is not None}>"

