import pytest
from unittest.mock import patch
from datetime import datetime, timezone, timedelta
from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User, AnalysisHistory

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        # Alice
        u1 = User(email="alice@example.com", display_name="Alice Dev")
        u1.set_password("AlicePassword123!")
        db.session.add(u1)

        # Bob
        u2 = User(email="bob@example.com", display_name="Bob Tester")
        u2.set_password("BobPassword123!")
        db.session.add(u2)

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

def test_dashboard_unauthenticated_access(client):
    """Ensure unauthenticated requests are rejected with 401 across all route variants."""
    res = client.get("/api/dashboard")
    assert res.status_code == 401
    assert "authentication required" in res.get_json()["error"].lower()

    res_stats = client.get("/api/dashboard/stats")
    assert res_stats.status_code == 401

    res_v1 = client.get("/api/v1/dashboard")
    assert res_v1.status_code == 401

# ==================== Empty History Handling ====================

def test_dashboard_empty_history(alice_client):
    """Ensure user with zero records receives 200 with zeroed stats and empty list."""
    res = alice_client.get("/api/dashboard")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    stats = data["stats"]
    assert stats["total_analyses"] == 0
    assert stats["average_score"] is None
    assert stats["valid_analyses"] == 0
    assert stats["syntax_errors"] == 0
    assert stats["rating_distribution"]["excellent"] == 0
    assert data["recent_activity"] == []
    assert data["quality_trend"] == []

# ==================== Statistics Calculation ====================

def test_dashboard_stats_calculation(alice_client, app):
    """Verify correct calculation of total, average, status, distribution and recent activity."""
    with app.app_context():
        user = User.query.filter_by(email="alice@example.com").first()
        now = datetime.now(timezone.utc)

        # Record 1: 95 Excellent
        r1 = AnalysisHistory(
            user_id=user.id,
            filename="perfect.py",
            quality_score=95,
            quality_rating="Excellent",
            status="success",
            metrics={"total_lines": 30, "functions": 2},
            summary={"warning_count": 0, "suggestion_count": 0},
            created_at=now - timedelta(hours=3)
        )
        # Record 2: 85 Good
        r2 = AnalysisHistory(
            user_id=user.id,
            filename="good.py",
            quality_score=85,
            quality_rating="Good",
            status="success",
            metrics={"total_lines": 50, "functions": 4},
            summary={"warning_count": 2, "suggestion_count": 1},
            created_at=now - timedelta(hours=2)
        )
        # Record 3: 60 Needs Improvement
        r3 = AnalysisHistory(
            user_id=user.id,
            filename="messy.py",
            quality_score=60,
            quality_rating="Needs Improvement",
            status="success",
            metrics={"total_lines": 100, "functions": 8},
            summary={"warning_count": 6, "suggestion_count": 4},
            created_at=now - timedelta(hours=1)
        )
        # Record 4: Syntax error (quality_score None)
        r4 = AnalysisHistory(
            user_id=user.id,
            filename="broken.py",
            quality_score=None,
            quality_rating="Unavailable",
            status="syntax_error",
            metrics=None,
            summary=None,
            created_at=now
        )
        db.session.add_all([r1, r2, r3, r4])
        db.session.commit()

    res = alice_client.get("/api/dashboard")
    assert res.status_code == 200
    data = res.get_json()
    stats = data["stats"]

    assert stats["total_analyses"] == 4
    # (95 + 85 + 60) / 3 = 240 / 3 = 80.0
    assert stats["average_score"] == 80.0
    assert stats["valid_analyses"] == 3
    assert stats["syntax_errors"] == 1
    assert stats["rating_distribution"]["excellent"] == 1
    assert stats["rating_distribution"]["good"] == 1
    assert stats["rating_distribution"]["needs_improvement"] == 1

    # Recent activity should be ordered newest first (broken.py is newest)
    recent = data["recent_activity"]
    assert len(recent) == 4
    assert recent[0]["filename"] == "broken.py"
    assert recent[1]["filename"] == "messy.py"
    assert recent[2]["filename"] == "good.py"
    assert recent[3]["filename"] == "perfect.py"
    # Ensure source code is not exposed in dashboard summary
    assert "source_code" not in recent[0]

    # Quality trend should contain the 3 valid scored items in chronological order
    trend = data["quality_trend"]
    assert len(trend) == 3
    assert trend[0]["filename"] == "perfect.py"
    assert trend[0]["score"] == 95
    assert trend[1]["filename"] == "good.py"
    assert trend[1]["score"] == 85
    assert trend[2]["filename"] == "messy.py"
    assert trend[2]["score"] == 60

# ==================== User Data Isolation ====================

def test_dashboard_user_isolation(alice_client, bob_client, app):
    """Ensure user A only sees their own statistics and recent activity."""
    with app.app_context():
        alice = User.query.filter_by(email="alice@example.com").first()
        bob = User.query.filter_by(email="bob@example.com").first()

        # Alice record
        db.session.add(AnalysisHistory(
            user_id=alice.id,
            filename="alice_secret.py",
            quality_score=100,
            quality_rating="Excellent",
            status="success"
        ))
        # Bob record
        db.session.add(AnalysisHistory(
            user_id=bob.id,
            filename="bob_script.py",
            quality_score=50,
            quality_rating="Poor",
            status="success"
        ))
        db.session.commit()

    # Alice dashboard
    res_alice = alice_client.get("/api/dashboard")
    assert res_alice.status_code == 200
    data_alice = res_alice.get_json()
    assert data_alice["stats"]["total_analyses"] == 1
    assert data_alice["stats"]["average_score"] == 100.0
    assert data_alice["recent_activity"][0]["filename"] == "alice_secret.py"

    # Bob dashboard
    res_bob = bob_client.get("/api/dashboard")
    assert res_bob.status_code == 200
    data_bob = res_bob.get_json()
    assert data_bob["stats"]["total_analyses"] == 1
    assert data_bob["stats"]["average_score"] == 50.0
    assert data_bob["recent_activity"][0]["filename"] == "bob_script.py"

# ==================== Database Error Handling ====================

def test_dashboard_database_error_handling(alice_client):
    """Verify graceful HTTP 500 when database connectivity fails."""
    with patch("backend.models.analysis_history.AnalysisHistory.query") as mock_query:
        mock_query.filter_by.side_effect = Exception("DB connection drop")
        res = alice_client.get("/api/dashboard")
        assert res.status_code == 500
        assert "failed to load dashboard" in res.get_json()["error"].lower()

def test_dashboard_versioned_aliases(alice_client):
    """Verify /api/v1/dashboard and /api/dashboard/stats return identical successful summaries."""
    res_api = alice_client.get("/api/dashboard")
    res_stats = alice_client.get("/api/dashboard/stats")
    res_v1 = alice_client.get("/api/v1/dashboard")

    assert res_api.status_code == 200
    assert res_stats.status_code == 200
    assert res_v1.status_code == 200

    data_api = res_api.get_json()
    data_stats = res_stats.get_json()
    data_v1 = res_v1.get_json()

    assert data_api["status"] == "success"
    assert data_stats["status"] == "success"
    assert data_v1["status"] == "success"
    assert data_api["stats"] == data_v1["stats"]
