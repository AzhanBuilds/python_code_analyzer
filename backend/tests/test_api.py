import pytest
from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User

class CustomTestConfig(TestingConfig):
    MAX_SOURCE_LENGTH = 1000

@pytest.fixture
def client():
    app = create_app(CustomTestConfig)
    with app.app_context():
        db.create_all()
        user = User(email="api_test@example.com", display_name="API Tester")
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

def test_health_endpoint(client):
    res = client.get("/api/health")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "ok"
    assert data["service"] == "python-code-analyzer"

def test_analyze_successful(client):
    payload = {"code": "def hello():\n    return 'world'\n"}
    res = client.post("/api/analyze", json=payload)
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert data["valid"] is True
    assert data["metrics"]["functions"] == 1
    assert "quality_score" in data
    assert "summary" in data

def test_analyze_missing_code_field(client):
    res = client.post("/api/analyze", json={})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"

def test_analyze_code_not_a_string(client):
    res = client.post("/api/analyze", json={"code": 12345})
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"

def test_analyze_non_json(client):
    res = client.post("/api/analyze", data="plain text", content_type="text/plain")
    assert res.status_code == 400

def test_analyze_syntax_error(client):
    res = client.post("/api/analyze", json={"code": "def bad_syntax(:"})
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "syntax_error"
    assert data["valid"] is False
    assert data["quality_score"] is None
    assert data["syntax_error"] is not None
    assert "line" in data["syntax_error"]

def test_analyze_payload_too_large(client):
    huge_code = "a = 1\n" * 500  # > 1000 chars
    res = client.post("/api/analyze", json={"code": huge_code})
    assert res.status_code == 413
    data = res.get_json()
    assert data["status"] == "error"

def test_trailing_slashes_tolerance(client):
    res_health = client.get("/api/health/")
    assert res_health.status_code == 200

    res_analyze = client.post("/api/analyze/", json={"code": "x = 1\n"})
    assert res_analyze.status_code == 200
    assert res_analyze.get_json()["status"] == "success"

def test_analyze_with_valid_py_filename(client):
    payload = {
        "code": "def calculate(a, b):\n    return a + b\n",
        "filename": "my_calculator.py"
    }
    res = client.post("/api/analyze", json=payload)
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"

def test_analyze_reject_non_py_filename(client):
    payload = {
        "code": "def run():\n    pass\n",
        "filename": "malicious_script.sh"
    }
    res = client.post("/api/analyze", json=payload)
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "Only Python files with a .py extension" in data["error"]

def test_wsgi_entrypoints():
    """Verify that WSGI entrypoints expose valid Flask application instances."""
    import wsgi
    import backend.wsgi

    assert wsgi.app is not None
    assert hasattr(wsgi.app, "wsgi_app")
    assert backend.wsgi.app is not None
    assert hasattr(backend.wsgi.app, "wsgi_app")

def test_production_secret_key_enforcement(monkeypatch):
    """Ensure insecure secret keys are strictly rejected in production mode."""
    from backend.config import Config

    # In production with default secret -> raises ValueError
    monkeypatch.setenv("FLASK_ENV", "production")
    monkeypatch.setattr(Config, "DEBUG", False)
    monkeypatch.setattr(Config, "SECRET_KEY", "dev-secret-key-python-analyzer-change-in-production")
    with pytest.raises(ValueError, match="Production Security Error"):
        Config.validate_production_security()

    # In production with short secret -> raises ValueError
    monkeypatch.setattr(Config, "SECRET_KEY", "short123")
    with pytest.raises(ValueError, match="Production Security Error"):
        Config.validate_production_security()

    # In production with strong secret (>= 16 chars) -> succeeds
    monkeypatch.setattr(Config, "SECRET_KEY", "a_very_strong_production_secret_key_12345!")
    Config.validate_production_security()

def test_csrf_origin_check(client):
    """Ensure state-changing requests verify Origin header to prevent cross-site forgery."""
    payload = {"code": "x = 42\n"}

    # Allowed local origin succeeds
    res_valid = client.post(
        "/api/analyze",
        json=payload,
        headers={"Origin": "http://localhost:5173"}
    )
    assert res_valid.status_code == 200

    # Malicious untrusted origin is rejected with 403
    res_blocked = client.post(
        "/api/analyze",
        json=payload,
        headers={"Origin": "https://malicious-tracker.com"}
    )
    assert res_blocked.status_code == 403
    assert "Cross-origin request blocked" in res_blocked.get_json()["error"]



