import os
import subprocess
from unittest.mock import patch
import pytest
from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User

@pytest.fixture
def client():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        user = User(email="security_tester@example.com", display_name="Security Tester")
        user.set_password("SecurePass123!")
        db.session.add(user)
        db.session.commit()
        user_id = user.id

    with app.test_client() as client:
        with client.session_transaction() as sess:
            sess["user_id"] = user_id
        yield client

    with app.app_context():
        db.session.remove()
        db.drop_all()

def test_mandatory_security_no_code_execution(client):
    """
    PRD Section 19.4 Mandatory Security Test:
    Verify that user submitted code is NEVER executed, evaluated, or passed to subprocess/system calls.
    """
    malicious_code = """
import os
import subprocess
os.system("echo SHOULD_NOT_RUN")
subprocess.run(["echo", "SHOULD_NOT_RUN"])
"""
    # Mock os.system, subprocess.run, subprocess.Popen, os.popen
    with patch("os.system") as mock_os_system, \
         patch("subprocess.run") as mock_sub_run, \
         patch("subprocess.Popen") as mock_sub_popen, \
         patch("os.popen") as mock_os_popen:

        res = client.post("/api/analyze", json={"code": malicious_code})

        # Ensure response is valid HTTP 200
        assert res.status_code == 200
        data = res.get_json()
        assert data["status"] == "success"
        assert data["valid"] is True

        # Verify absolutely NO execution occurred
        mock_os_system.assert_not_called()
        mock_sub_run.assert_not_called()
        mock_sub_popen.assert_not_called()
        mock_os_popen.assert_not_called()

def test_eval_exec_not_called(client):
    """Verify code containing eval or exec syntax is parsed purely as AST."""
    code = "eval('1 + 1')\nexec('a = 5')\n"
    res = client.post("/api/analyze", json={"code": code})
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    # Variables a=5 should not exist in python globals or locals
    assert "a" not in globals()


def test_csrf_origin_rejection(client):
    """Verify that requests with untrusted Origin header are rejected with 403."""
    res = client.post(
        "/api/analyze",
        json={"code": "x = 1\n"},
        headers={"Origin": "https://evil-attacker-site.com"}
    )
    assert res.status_code == 403
    data = res.get_json()
    assert "blocked by security policy" in data.get("error", "")


def test_csrf_origin_null_rejection(client):
    """Verify that requests with Origin: null (sandboxed iframe / privacy proxy) are rejected with 403."""
    res = client.post(
        "/api/analyze",
        json={"code": "x = 1\n"},
        headers={"Origin": "null"}
    )
    assert res.status_code == 403


def test_csrf_referer_rejection(client):
    """Verify that requests without Origin but with an untrusted Referer header are rejected with 403."""
    res = client.post(
        "/api/analyze",
        json={"code": "x = 1\n"},
        headers={"Referer": "https://evil-attacker-site.com/exploit.html"}
    )
    assert res.status_code == 403


def test_security_headers_present(client):
    """Verify that standard security headers are injected into HTTP responses."""
    res = client.get("/api/health")
    assert res.status_code == 200
    assert res.headers.get("X-Content-Type-Options") == "nosniff"
    assert res.headers.get("X-Frame-Options") == "DENY"
    assert res.headers.get("Referrer-Policy") == "strict-origin-when-cross-origin"
    assert "geolocation=()" in res.headers.get("Permissions-Policy", "")
    assert "no-store" in res.headers.get("Cache-Control", "")


def test_login_rate_limiting(client):
    """Verify that excessive login attempts trigger 429 Too Many Requests."""
    from backend.services.rate_limiter import auth_rate_limiter
    auth_rate_limiter.reset()

    # Issue 10 attempts
    for _ in range(10):
        client.post(
            "/api/auth/login",
            json={"email": "wrong@example.com", "password": "WrongPassword123!"}
        )

    # 11th attempt must be blocked by rate limiter
    res = client.post(
        "/api/auth/login",
        json={"email": "wrong@example.com", "password": "WrongPassword123!"}
    )
    assert res.status_code == 429
    assert "Too many login attempts" in res.get_json().get("error", "")
    assert "Retry-After" in res.headers

    auth_rate_limiter.reset()


def test_registration_rate_limiting(client):
    """Verify that excessive registration attempts trigger 429 Too Many Requests."""
    from backend.services.rate_limiter import auth_rate_limiter
    auth_rate_limiter.reset()

    # Issue 10 attempts
    for i in range(10):
        client.post(
            "/api/auth/register",
            json={
                "email": f"user{i}@example.com",
                "display_name": f"User {i}",
                "password": "Password123!"
            }
        )

    # 11th attempt must be blocked
    res = client.post(
        "/api/auth/register",
        json={
            "email": "user11@example.com",
            "display_name": "User 11",
            "password": "Password123!"
        }
    )
    assert res.status_code == 429
    assert "Too many registration attempts" in res.get_json().get("error", "")
    assert "Retry-After" in res.headers

    auth_rate_limiter.reset()


def test_production_security_validation():
    """Verify that Config.validate_production_security rejects weak secrets or debug mode in production."""
    from backend.config import Config

    with patch.dict(os.environ, {"FLASK_ENV": "production", "FLASK_DEBUG": "true"}):
        with patch.object(Config, "DEBUG", True):
            with pytest.raises(ValueError, match="DEBUG mode must be disabled in production"):
                Config.validate_production_security()

    with patch.dict(os.environ, {"FLASK_ENV": "production", "FLASK_DEBUG": "false"}):
        with patch.object(Config, "DEBUG", False):
            with patch.object(Config, "SECRET_KEY", "dev-secret-key-python-analyzer-change-in-production"):
                with pytest.raises(ValueError, match="Production Security Error"):
                    Config.validate_production_security()

