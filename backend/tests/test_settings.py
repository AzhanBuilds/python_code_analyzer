import pytest
from unittest.mock import patch
from sqlalchemy.exc import OperationalError, SQLAlchemyError
from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User, AnalysisHistory, UserPreference, PasswordResetToken

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()

        # Create Alice
        alice = User(email="alice@example.com", display_name="Alice Dev")
        alice.set_password("AliceSecure123!")
        db.session.add(alice)

        # Create Bob
        bob = User(email="bob@example.com", display_name="Bob Tester")
        bob.set_password("BobSecure123!")
        db.session.add(bob)

        db.session.commit()
        yield app
        db.session.remove()
        db.drop_all()

@pytest.fixture
def client(app):
    return app.test_client()

@pytest.fixture
def alice_client(app, client):
    with app.app_context():
        user = User.query.filter_by(email="alice@example.com").first()
        user_id = user.id
    with client.session_transaction() as sess:
        sess["user_id"] = user_id
    return client

@pytest.fixture
def bob_client(app):
    with app.app_context():
        user = User.query.filter_by(email="bob@example.com").first()
        user_id = user.id
    b_client = app.test_client()
    with b_client.session_transaction() as sess:
        sess["user_id"] = user_id
    return b_client

# ==================== Unauthenticated Access ====================

def test_settings_unauthenticated_access(client):
    """Ensure all settings routes reject unauthenticated requests with 401."""
    endpoints = [
        ("GET", "/api/settings"),
        ("PUT", "/api/settings/profile"),
        ("PUT", "/api/settings/password"),
        ("GET", "/api/settings/preferences"),
        ("PUT", "/api/settings/preferences"),
        ("DELETE", "/api/settings/account"),
    ]

    for method, endpoint in endpoints:
        if method == "GET":
            res = client.get(endpoint)
        elif method == "PUT":
            res = client.put(endpoint, json={})
        elif method == "DELETE":
            res = client.delete(endpoint, json={})
        assert res.status_code == 401
        assert "authentication required" in res.get_json()["error"].lower()

# ==================== Profile Retrieval & Updates ====================

def test_get_settings_creates_defaults(alice_client):
    """Ensure GET /api/settings returns user profile and generates default preferences."""
    res = alice_client.get("/api/settings")
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    assert data["user"]["email"] == "alice@example.com"
    assert data["user"]["display_name"] == "Alice Dev"
    assert "password_hash" not in data["user"]

    # Verify default preferences
    pref = data["preferences"]
    assert pref["theme"] == "dark"
    assert pref["editor"]["fontSize"] == 13
    assert pref["editor"]["tabSize"] == 4
    assert pref["editor"]["wordWrap"] == "on"
    assert pref["editor"]["lineNumbers"] == "on"
    assert pref["editor"]["minimap"] is False
    assert pref["editor"]["automaticLayout"] is True
    assert pref["analysis"]["autoSaveHistory"] is True
    assert pref["analysis"]["showCodeQualitySuggestions"] is True
    assert pref["analysis"]["showWarningDetails"] is True
    assert pref["analysis"]["displayComplexityMetrics"] is True
    assert pref["analysis"]["defaultPythonFilename"] == "main.py"

def test_update_profile_valid(alice_client, app):
    """Ensure updating display name succeeds and persists to database."""
    res = alice_client.put("/api/settings/profile", json={"display_name": "Alice Senior Architect"})
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    assert data["user"]["display_name"] == "Alice Senior Architect"

    with app.app_context():
        user = User.query.filter_by(email="alice@example.com").first()
        assert user.display_name == "Alice Senior Architect"

def test_update_profile_validation_errors(alice_client):
    """Ensure invalid display names are rejected with descriptive 400 errors."""
    # Missing display_name
    res = alice_client.put("/api/settings/profile", json={})
    assert res.status_code == 400
    assert "required" in res.get_json()["error"].lower()

    # Too short (< 2 chars)
    res = alice_client.put("/api/settings/profile", json={"display_name": "A"})
    assert res.status_code == 400
    assert "at least 2 characters" in res.get_json()["error"]

    # Too long (> 100 chars)
    res = alice_client.put("/api/settings/profile", json={"display_name": "X" * 105})
    assert res.status_code == 400
    assert "cannot exceed 100 characters" in res.get_json()["error"]

    # Non-JSON
    res = alice_client.put("/api/settings/profile", data="not json", content_type="text/plain")
    assert res.status_code == 400

# ==================== Password Security ====================

def test_change_password_success(alice_client, app):
    """Ensure password can be changed when current password is verified."""
    payload = {
        "current_password": "AliceSecure123!",
        "new_password": "NewStrongPass456#",
        "confirm_password": "NewStrongPass456#"
    }
    res = alice_client.put("/api/settings/password", json=payload)
    assert res.status_code == 200
    assert res.get_json()["message"] == "Password changed successfully."

    with app.app_context():
        user = User.query.filter_by(email="alice@example.com").first()
        assert user.check_password("NewStrongPass456#")
        assert not user.check_password("AliceSecure123!")

def test_change_password_wrong_current(alice_client):
    """Ensure incorrect current password fails."""
    payload = {
        "current_password": "WrongPassword999!",
        "new_password": "NewStrongPass456#",
        "confirm_password": "NewStrongPass456#"
    }
    res = alice_client.put("/api/settings/password", json=payload)
    assert res.status_code == 400
    assert "incorrect current password" in res.get_json()["error"].lower()

def test_change_password_mismatch(alice_client):
    """Ensure mismatched new password and confirmation fails."""
    payload = {
        "current_password": "AliceSecure123!",
        "new_password": "NewStrongPass456#",
        "confirm_password": "DifferentPass456#"
    }
    res = alice_client.put("/api/settings/password", json=payload)
    assert res.status_code == 400
    assert "do not match" in res.get_json()["error"].lower()

def test_change_password_same_as_current(alice_client):
    """Ensure new password cannot be the same as current password."""
    payload = {
        "current_password": "AliceSecure123!",
        "new_password": "AliceSecure123!",
        "confirm_password": "AliceSecure123!"
    }
    res = alice_client.put("/api/settings/password", json=payload)
    assert res.status_code == 400
    assert "cannot be the same" in res.get_json()["error"].lower()

def test_change_password_weak_rules(alice_client):
    """Ensure new password failing security complexity rules is rejected."""
    # Too short
    res = alice_client.put("/api/settings/password", json={
        "current_password": "AliceSecure123!",
        "new_password": "Short1!",
        "confirm_password": "Short1!"
    })
    assert res.status_code == 400
    assert "at least 8 characters" in res.get_json()["error"]

    # No uppercase
    res = alice_client.put("/api/settings/password", json={
        "current_password": "AliceSecure123!",
        "new_password": "lowercase123!",
        "confirm_password": "lowercase123!"
    })
    assert res.status_code == 400
    assert "uppercase" in res.get_json()["error"]

# ==================== User Preferences ====================

def test_get_and_update_preferences(alice_client, app):
    """Ensure preferences can be retrieved, updated, and persisted."""
    # Update preferences
    payload = {
        "theme": "light",
        "editor": {
            "fontSize": 16,
            "tabSize": 2,
            "wordWrap": "off",
            "lineNumbers": "off",
            "minimap": True,
            "automaticLayout": False
        }
    }
    res = alice_client.put("/api/settings/preferences", json=payload)
    assert res.status_code == 200
    data = res.get_json()

    assert data["status"] == "success"
    pref = data["preferences"]
    assert pref["theme"] == "light"
    assert pref["editor"]["fontSize"] == 16
    assert pref["editor"]["tabSize"] == 2
    assert pref["editor"]["wordWrap"] == "off"
    assert pref["editor"]["lineNumbers"] == "off"
    assert pref["editor"]["minimap"] is True
    assert pref["editor"]["automaticLayout"] is False

    # Verify retrieval
    res_get = alice_client.get("/api/settings/preferences")
    assert res_get.status_code == 200
    assert res_get.get_json()["preferences"]["editor"]["fontSize"] == 16

def test_update_preferences_validation(alice_client):
    """Ensure invalid preference values are rejected."""
    # Invalid theme
    res = alice_client.put("/api/settings/preferences", json={"theme": "neon-glow"})
    assert res.status_code == 400
    assert "invalid theme" in res.get_json()["error"].lower()

    # Invalid font size (< 12 or > 20)
    res = alice_client.put("/api/settings/preferences", json={"editor": {"fontSize": 25}})
    assert res.status_code == 400
    assert "between 12 and 20" in res.get_json()["error"].lower()

    # Invalid tab size (not 2 or 4)
    res = alice_client.put("/api/settings/preferences", json={"editor": {"tabSize": 8}})
    assert res.status_code == 400
    assert "2 or 4" in res.get_json()["error"].lower()

# ==================== User Data Isolation ====================

def test_user_data_isolation(alice_client, bob_client, app):
    """Ensure Alice's updates do not leak or affect Bob's profile or preferences."""
    # Alice sets her theme to light, font size 18
    alice_client.put("/api/settings/preferences", json={
        "theme": "light",
        "editor": {"fontSize": 18}
    })

    # Bob sets his theme to system, font size 14
    bob_client.put("/api/settings/preferences", json={
        "theme": "system",
        "editor": {"fontSize": 14}
    })

    # Verify Alice's preferences
    res_alice = alice_client.get("/api/settings/preferences")
    assert res_alice.get_json()["preferences"]["theme"] == "light"
    assert res_alice.get_json()["preferences"]["editor"]["fontSize"] == 18

    # Verify Bob's preferences
    res_bob = bob_client.get("/api/settings/preferences")
    assert res_bob.get_json()["preferences"]["theme"] == "system"
    assert res_bob.get_json()["preferences"]["editor"]["fontSize"] == 14

# ==================== Account Deletion ====================

def test_account_deletion_wrong_password(alice_client):
    """Ensure account deletion fails if password is wrong or missing."""
    res = alice_client.delete("/api/settings/account", json={"password": "WrongPassword!"})
    assert res.status_code == 400
    assert "incorrect password" in res.get_json()["error"].lower()

def test_account_deletion_success(alice_client, app):
    """Ensure account deletion succeeds, cascades, and clears session."""
    with app.app_context():
        alice = User.query.filter_by(email="alice@example.com").first()
        alice_id = alice.id
        # Add a history item for Alice
        history = AnalysisHistory(
            user_id=alice_id,
            filename="alice_test.py",
            quality_score=90,
            status="success"
        )
        db.session.add(history)
        # Add a password reset token for Alice
        PasswordResetToken.create_for_user(alice_id)
        db.session.commit()

    res = alice_client.delete("/api/settings/account", json={"password": "AliceSecure123!"})
    assert res.status_code == 200
    assert "deleted successfully" in res.get_json()["message"]

    with app.app_context():
        # User deleted
        assert User.query.filter_by(email="alice@example.com").first() is None
        # Preferences deleted via cascade
        assert UserPreference.query.filter_by(user_id=alice_id).first() is None
        # History deleted via cascade
        assert AnalysisHistory.query.filter_by(user_id=alice_id).count() == 0
        # Password reset tokens deleted via cascade
        assert PasswordResetToken.query.filter_by(user_id=alice_id).count() == 0

    # Next request with same client is now unauthenticated
    res_after = alice_client.get("/api/settings")
    assert res_after.status_code == 401

# ==================== Database Error Handling ====================

def test_database_operational_error_handling(alice_client):
    """Ensure database OperationalError is handled gracefully with 503."""
    with patch("backend.routes.settings.db.session.commit", side_effect=OperationalError("db down", {}, None)):
        res = alice_client.put("/api/settings/profile", json={"display_name": "New Valid Name"})
        assert res.status_code == 503
        assert "temporarily unavailable" in res.get_json()["error"]


def test_preferences_database_error_handling(alice_client):
    """Ensure preferences endpoints handle OperationalError (503) and SQLAlchemyError (500)."""
    with patch("backend.routes.settings.db.session.commit", side_effect=OperationalError("db down", {}, None)):
        res_put = alice_client.put(
            "/api/settings/preferences",
            json={"analysis": {"autoSaveHistory": False}},
        )
        assert res_put.status_code == 503
        assert "temporarily unavailable" in res_put.get_json()["error"].lower()

    with patch("backend.routes.settings.db.session.commit", side_effect=SQLAlchemyError("db error")):
        res_err = alice_client.put(
            "/api/settings/preferences",
            json={"analysis": {"autoSaveHistory": False}},
        )
        assert res_err.status_code == 500
        assert "database error" in res_err.get_json()["error"].lower()

    with patch("backend.routes.settings._get_or_create_user_preferences", side_effect=OperationalError("db down", {}, None)):
        res_get = alice_client.get("/api/settings/preferences")
        assert res_get.status_code == 503


# ==================== Analysis Preferences ====================

def test_analysis_preferences_get_and_update(alice_client, app):
    """Ensure analysis preferences can be updated, fetched, and persisted."""
    payload = {
        "analysis": {
            "autoSaveHistory": False,
            "showCodeQualitySuggestions": False,
            "showWarningDetails": False,
            "displayComplexityMetrics": False,
            "defaultPythonFilename": "analyzer_task.py",
        }
    }
    res = alice_client.put("/api/settings/preferences", json=payload)
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    analysis = data["preferences"]["analysis"]
    assert analysis["autoSaveHistory"] is False
    assert analysis["showCodeQualitySuggestions"] is False
    assert analysis["showWarningDetails"] is False
    assert analysis["displayComplexityMetrics"] is False
    assert analysis["defaultPythonFilename"] == "analyzer_task.py"

    # Fetch via GET and verify persistence
    res_get = alice_client.get("/api/settings/preferences")
    assert res_get.status_code == 200
    fetched = res_get.get_json()["preferences"]["analysis"]
    assert fetched == analysis


def test_analysis_preferences_invalid_filename_validation(alice_client):
    """Ensure empty or invalid default Python filenames are rejected with 400."""
    invalid_filenames = [
        "",
        "   ",
        "script.txt",
        "main",
        ".py",
        "dir/main.py",
        "dir\\main.py",
        "../main.py",
        "bad name.py",
        123,
    ]
    for bad_name in invalid_filenames:
        res = alice_client.put(
            "/api/settings/preferences",
            json={"analysis": {"defaultPythonFilename": bad_name}},
        )
        assert res.status_code == 400, f"Expected 400 for {bad_name!r}"
        assert res.get_json()["status"] == "error"


def test_analysis_preferences_invalid_boolean_validation(alice_client):
    """Ensure non-boolean toggle values are rejected with 400."""
    res = alice_client.put(
        "/api/settings/preferences",
        json={"analysis": {"autoSaveHistory": "maybe"}},
    )
    assert res.status_code == 400
    assert "boolean" in res.get_json()["error"].lower()


def test_analysis_preferences_user_isolation(alice_client, bob_client):
    """Ensure analysis preference updates by Alice do not affect Bob."""
    alice_client.put(
        "/api/settings/preferences",
        json={
            "analysis": {
                "autoSaveHistory": False,
                "defaultPythonFilename": "alice_app.py",
            }
        },
    )

    bob_res = bob_client.get("/api/settings/preferences")
    assert bob_res.status_code == 200
    bob_analysis = bob_res.get_json()["preferences"]["analysis"]
    assert bob_analysis["autoSaveHistory"] is True
    assert bob_analysis["defaultPythonFilename"] == "main.py"


def test_reset_analysis_preferences_only(alice_client):
    """Ensure resetting analysis preferences restores only analysis defaults and keeps editor/theme."""
    # Set custom theme, editor, and analysis preferences
    alice_client.put(
        "/api/settings/preferences",
        json={
            "theme": "light",
            "editor": {"fontSize": 18, "tabSize": 2},
            "analysis": {
                "autoSaveHistory": False,
                "showCodeQualitySuggestions": False,
                "showWarningDetails": False,
                "displayComplexityMetrics": False,
                "defaultPythonFilename": "custom_entry.py",
            },
        },
    )

    # Reset only analysis preferences
    reset_res = alice_client.put("/api/settings/preferences", json={"resetAnalysis": True})
    assert reset_res.status_code == 200
    prefs = reset_res.get_json()["preferences"]

    # Analysis preferences restored to defaults
    assert prefs["analysis"] == {
        "autoSaveHistory": True,
        "showCodeQualitySuggestions": True,
        "showWarningDetails": True,
        "displayComplexityMetrics": True,
        "defaultPythonFilename": "main.py",
    }

    # Theme & editor preferences remain preserved
    assert prefs["theme"] == "light"
    assert prefs["editor"]["fontSize"] == 18
    assert prefs["editor"]["tabSize"] == 2


def test_analyze_respects_auto_save_history_and_default_filename(alice_client, app):
    """Ensure /api/analyze respects auto_save_history without affecting analysis results or existing history."""
    code = "def greet(name):\n    print(name)\n    return name\n"

    # First run with default (autoSaveHistory=True) and omitted filename -> saves using default filename
    alice_client.put(
        "/api/settings/preferences",
        json={"analysis": {"defaultPythonFilename": "custom_main.py", "autoSaveHistory": True}},
    )
    res_on = alice_client.post("/api/analyze", json={"code": code})
    assert res_on.status_code == 200
    data_on = res_on.get_json()
    assert data_on["status"] == "success"
    assert "history_id" in data_on

    with app.app_context():
        alice = User.query.filter_by(email="alice@example.com").first()
        records = AnalysisHistory.query.filter_by(user_id=alice.id).all()
        assert len(records) == 1
        assert records[0].filename == "custom_main.py"

    # Disable autoSaveHistory and hide display toggles -> analysis engine still runs fully, no new history saved
    alice_client.put(
        "/api/settings/preferences",
        json={
            "analysis": {
                "autoSaveHistory": False,
                "showCodeQualitySuggestions": False,
                "showWarningDetails": False,
                "displayComplexityMetrics": False,
            }
        },
    )
    res_off = alice_client.post("/api/analyze", json={"code": code})
    assert res_off.status_code == 200
    data_off = res_off.get_json()
    assert data_off["status"] == "success"
    assert "history_id" not in data_off
    assert data_off["quality_score"] is not None
    assert "cyclomatic_complexity" in data_off["metrics"]
    assert len(data_off["warnings"]) > 0

    with app.app_context():
        alice = User.query.filter_by(email="alice@example.com").first()
        # Existing history preserved, no new entry added
        assert AnalysisHistory.query.filter_by(user_id=alice.id).count() == 1


