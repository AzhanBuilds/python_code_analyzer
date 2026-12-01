from datetime import datetime, timedelta, timezone
from unittest.mock import MagicMock, patch
import pytest

from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User, PasswordResetToken
from backend.services.rate_limiter import password_reset_rate_limiter


@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        password_reset_rate_limiter.reset()
        yield app
        password_reset_rate_limiter.reset()
        db.session.remove()
        db.drop_all()


@pytest.fixture
def client(app):
    return app.test_client()


@pytest.fixture
def registered_user(app):
    user = User(email="alice@example.com", display_name="Alice Dev")
    user.set_password("OldPassword123!")
    db.session.add(user)
    db.session.commit()
    return user


def test_forgot_password_generic_response_for_unregistered_email(client):
    """Unregistered email returns generic 200 success without leaking account existence."""
    res = client.post("/api/auth/forgot-password", json={"email": "unknown@example.com"})
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert "If an account with that email exists" in data["message"]
    assert PasswordResetToken.query.count() == 0


def test_forgot_password_stores_hashed_token_and_sends_link(app, client, registered_user):
    """Registered email stores only SHA-256 token hash, expires in 15 min, and sends reset link."""
    captured_links = []

    def fake_send_email(recipient_email, reset_link, expiry_minutes=15, display_name=None):
        captured_links.append((recipient_email, reset_link, expiry_minutes))
        return True

    with patch("backend.routes.auth.send_password_reset_email", side_effect=fake_send_email):
        res = client.post("/api/auth/forgot-password", json={"email": registered_user.email})

    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert "If an account with that email exists" in data["message"]

    assert len(captured_links) == 1
    recipient, reset_link, expiry = captured_links[0]
    assert recipient == registered_user.email
    assert expiry == 15
    assert "/reset-password?token=" in reset_link

    raw_token = reset_link.split("token=")[1]
    assert len(raw_token) >= 32

    record = PasswordResetToken.query.filter_by(user_id=registered_user.id).first()
    assert record is not None
    # Raw token must NEVER be stored in plain text in database
    assert record.token_hash != raw_token
    assert record.token_hash == PasswordResetToken.hash_token(raw_token)
    assert record.used_at is None
    assert record.is_valid()


def test_reset_password_success_single_use_and_login_with_new_password(app, client, registered_user):
    """Successful reset updates password, invalidates token (single-use), and allows login."""
    _, raw_token = PasswordResetToken.create_for_user(registered_user.id, expiry_minutes=15)
    db.session.commit()

    res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "NewStrongPassword1!",
            "confirm_password": "NewStrongPassword1!",
        },
    )
    assert res.status_code == 200
    assert res.get_json()["status"] == "success"

    # Token must now be marked used and rejected on reuse
    reuse_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "AnotherPassword2!",
            "confirm_password": "AnotherPassword2!",
        },
    )
    assert reuse_res.status_code == 400

    # Old password fails, new password succeeds
    old_login = client.post(
        "/api/auth/login",
        json={"email": registered_user.email, "password": "OldPassword123!"},
    )
    assert old_login.status_code == 401

    new_login = client.post(
        "/api/auth/login",
        json={"email": registered_user.email, "password": "NewStrongPassword1!"},
    )
    assert new_login.status_code == 200


def test_reset_password_rejects_expired_token(app, client, registered_user):
    """Expired token (older than 15 minutes) is rejected."""
    record, raw_token = PasswordResetToken.create_for_user(registered_user.id, expiry_minutes=15)
    record.expires_at = datetime.now(timezone.utc) - timedelta(minutes=1)
    db.session.commit()

    res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "NewStrongPassword1!",
            "confirm_password": "NewStrongPassword1!",
        },
    )
    assert res.status_code == 400
    assert "invalid or has expired" in res.get_json()["error"]


def test_reset_password_validates_strength_and_matching_passwords(app, client, registered_user):
    """Weak or mismatched passwords are rejected without consuming the token."""
    _, raw_token = PasswordResetToken.create_for_user(registered_user.id, expiry_minutes=15)
    db.session.commit()

    mismatch_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "NewStrongPassword1!",
            "confirm_password": "DifferentPassword1!",
        },
    )
    assert mismatch_res.status_code == 400
    assert "do not match" in mismatch_res.get_json()["error"]

    weak_res = client.post(
        "/api/auth/reset-password",
        json={
            "token": raw_token,
            "new_password": "weak",
            "confirm_password": "weak",
        },
    )
    assert weak_res.status_code == 400

    # Token remains valid because reset did not succeed
    record = PasswordResetToken.query.filter_by(user_id=registered_user.id).first()
    assert record.is_valid()


def test_forgot_password_rate_limiting(app, client):
    """Excessive forgot-password requests are throttled with HTTP 429."""
    app.config["PASSWORD_RESET_RATE_LIMIT_MAX_REQUESTS"] = 2
    app.config["PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS"] = 60

    for _ in range(2):
        res = client.post("/api/auth/forgot-password", json={"email": "rate@example.com"})
        assert res.status_code == 200

    limited = client.post("/api/auth/forgot-password", json={"email": "rate@example.com"})
    assert limited.status_code == 429
    assert "Too many password reset requests" in limited.get_json()["error"]
    assert "Retry-After" in limited.headers


def test_email_service_uses_env_config_without_plaintext_passwords(app):
    """SMTP email helper uses configured host/credentials and sends only the reset link."""
    from backend.services.email_service import send_password_reset_email

    app.config["TESTING"] = False
    app.config["SMTP_HOST"] = "smtp.example.com"
    app.config["SMTP_PORT"] = 587
    app.config["SMTP_USERNAME"] = "noreply@example.com"
    app.config["SMTP_PASSWORD"] = "smtp-secret-from-env"
    app.config["MAIL_FROM"] = "noreply@example.com"
    app.config["SMTP_USE_TLS"] = True
    app.config["SMTP_USE_SSL"] = False

    mock_smtp_instance = MagicMock()
    mock_smtp_ctx = MagicMock()
    mock_smtp_ctx.__enter__.return_value = mock_smtp_instance

    with patch("backend.services.email_service.smtplib.SMTP", return_value=mock_smtp_ctx) as smtp_cls:
        sent = send_password_reset_email(
            recipient_email="alice@example.com",
            reset_link="http://localhost:5173/reset-password?token=abc123",
            expiry_minutes=15,
            display_name="Alice",
        )

    assert sent is True
    smtp_cls.assert_called_once_with("smtp.example.com", 587, timeout=10)
    mock_smtp_instance.starttls.assert_called_once()
    mock_smtp_instance.login.assert_called_once_with("noreply@example.com", "smtp-secret-from-env")
    mock_smtp_instance.send_message.assert_called_once()


def test_gmail_smtp_starttls_service_with_app_password(app):
    """Gmail SMTP uses port 587, STARTTLS, normalizes App Password spaces, and sends reset email."""
    from backend.services.email_service import send_password_reset_email

    app.config["TESTING"] = False
    app.config["SMTP_HOST"] = "smtp.gmail.com"
    app.config["SMTP_PORT"] = 587
    app.config["SMTP_USERNAME"] = "mohammedazhan630@gmail.com"
    app.config["SMTP_PASSWORD"] = "uihl ybdc bbbl hmin"
    app.config["SMTP_FROM_EMAIL"] = "mohammedazhan630@gmail.com"
    app.config["SMTP_USE_TLS"] = True
    app.config["SMTP_USE_SSL"] = False

    mock_smtp_instance = MagicMock()
    mock_smtp_ctx = MagicMock()
    mock_smtp_ctx.__enter__.return_value = mock_smtp_instance

    with patch("backend.services.email_service.smtplib.SMTP", return_value=mock_smtp_ctx) as smtp_cls:
        sent = send_password_reset_email(
            recipient_email="registered.dev@example.com",
            reset_link="http://localhost:5173/reset-password?token=securetoken12345",
            expiry_minutes=15,
            display_name="Dev User",
        )

    assert sent is True
    smtp_cls.assert_called_once_with("smtp.gmail.com", 587, timeout=10)
    mock_smtp_instance.starttls.assert_called_once()
    # Spaces removed from 16-character Gmail app password
    mock_smtp_instance.login.assert_called_once_with("mohammedazhan630@gmail.com", "uihlybdcbbblhmin")
    mock_smtp_instance.send_message.assert_called_once()

    msg = mock_smtp_instance.send_message.call_args[0][0]
    assert msg["From"] == "mohammedazhan630@gmail.com"
    assert msg["To"] == "registered.dev@example.com"
    assert msg["Subject"] == "Reset your Python Code Analyzer password"
    plain_text = msg.get_body(preferencelist=("plain",)).get_content()
    html_text = msg.get_body(preferencelist=("html",)).get_content()
    assert "http://localhost:5173/reset-password?token=securetoken12345" in plain_text
    assert "http://localhost:5173/reset-password?token=securetoken12345" in html_text
    assert "For your security, this password reset link is valid for a limited time and can only be used once." in plain_text
    assert "For your security, this password reset link is valid for a limited time and can only be used once." in html_text
    assert "This is an automated email from Python Code Analyzer. Please do not reply." in plain_text
    assert "This is an automated email from Python Code Analyzer. Please do not reply." in html_text


def test_smtp_failure_handled_safely_without_crashing(app):
    """SMTP authentication or network errors are caught and logged safely without leaking secrets."""
    import smtplib
    from backend.services.email_service import send_password_reset_email

    app.config["TESTING"] = False
    app.config["SMTP_HOST"] = "smtp.gmail.com"
    app.config["SMTP_PORT"] = 587
    app.config["SMTP_USERNAME"] = "mohammedazhan630@gmail.com"
    app.config["SMTP_PASSWORD"] = "secret"
    app.config["SMTP_FROM_EMAIL"] = "mohammedazhan630@gmail.com"

    # Test SMTPAuthenticationError
    with patch("backend.services.email_service.smtplib.SMTP", side_effect=smtplib.SMTPAuthenticationError(535, b"Auth failed")):
        sent = send_password_reset_email("user@example.com", "http://localhost:5173/reset-password?token=t")
        assert sent is False

    # Test network OSError
    with patch("backend.services.email_service.smtplib.SMTP", side_effect=OSError("Network unreachable")):
        sent = send_password_reset_email("user@example.com", "http://localhost:5173/reset-password?token=t")
        assert sent is False


def test_forgot_password_handles_smtp_dispatch_error_gracefully(client, registered_user):
    """When SMTP delivery fails, the endpoint returns the standard generic message without crashing."""
    with patch("backend.routes.auth.send_password_reset_email", side_effect=Exception("Simulated SMTP timeout")):
        res = client.post("/api/auth/forgot-password", json={"email": registered_user.email})

    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert "If an account with that email exists" in data["message"]


def test_brevo_email_delivery_success(app, caplog):
    """Brevo HTTPS provider sends transactional email with approved sender and never logs secrets."""
    import json
    import logging
    from backend.services.email_service import send_password_reset_email

    app.config["TESTING"] = False
    app.config["EMAIL_PROVIDER"] = "brevo"
    app.config["BREVO_API_KEY"] = "xkeysib-super-secret-test-key-12345"
    app.config["BREVO_SENDER_EMAIL"] = "noreply@example.com"
    app.config["BREVO_SENDER_NAME"] = "Python Code Analyzer"

    captured_requests = []

    class FakeResponse:
        status = 201
        def __enter__(self):
            return self
        def __exit__(self, *args):
            return False

    def fake_urlopen(req, timeout=10, context=None):
        captured_requests.append((req, timeout, context))
        return FakeResponse()

    reset_link = "https://analyzer.netlify.app/reset-password?token=secret-reset-token-999"
    with caplog.at_level(logging.INFO):
        with patch("backend.services.email_service.urllib.request.urlopen", side_effect=fake_urlopen):
            sent = send_password_reset_email(
                recipient_email="user@example.com",
                reset_link=reset_link,
                display_name="Test User",
            )

    assert sent is True
    assert len(captured_requests) == 1
    req, timeout, context = captured_requests[0]
    assert req.full_url == "https://api.brevo.com/v3/smtp/email"
    assert req.get_header("Api-key") == "xkeysib-super-secret-test-key-12345"
    assert timeout == 10
    assert context is not None

    body = json.loads(req.data.decode("utf-8"))
    assert body["sender"]["email"] == "noreply@example.com"
    assert body["to"][0]["email"] == "user@example.com"
    assert reset_link in body["htmlContent"]
    assert reset_link in body["textContent"]
    assert "#059669" in body["htmlContent"]

    # Ensure API key and reset token are never logged
    assert "xkeysib-super-secret-test-key-12345" not in caplog.text
    assert "secret-reset-token-999" not in caplog.text


def test_brevo_email_delivery_failures_and_timeouts(app, caplog):
    """Brevo HTTP errors, URLErrors, and timeouts return False cleanly without leaking API keys."""
    import io
    import logging
    import urllib.error
    from backend.services.email_service import send_password_reset_email

    app.config["TESTING"] = False
    app.config["EMAIL_PROVIDER"] = "brevo"
    app.config["BREVO_API_KEY"] = "xkeysib-super-secret-test-key-12345"
    app.config["BREVO_SENDER_EMAIL"] = "noreply@example.com"

    with caplog.at_level(logging.WARNING):
        http_err = urllib.error.HTTPError(
            url="https://api.brevo.com/v3/smtp/email",
            code=401,
            msg="Unauthorized",
            hdrs=None,
            fp=io.BytesIO(b'{"message":"Invalid api-key"}'),
        )
        with patch("backend.services.email_service.urllib.request.urlopen", side_effect=http_err):
            assert send_password_reset_email("user@example.com", "https://app.example.com/reset?token=abc") is False

        with patch("backend.services.email_service.urllib.request.urlopen", side_effect=TimeoutError("timed out")):
            assert send_password_reset_email("user@example.com", "https://app.example.com/reset?token=abc") is False

        with patch("backend.services.email_service.urllib.request.urlopen", side_effect=urllib.error.URLError("DNS error")):
            assert send_password_reset_email("user@example.com", "https://app.example.com/reset?token=abc") is False

    assert "xkeysib-super-secret-test-key-12345" not in caplog.text
    assert "token=abc" not in caplog.text



