import pytest
from unittest.mock import patch
from backend.app import create_app
from backend.config import TestingConfig
from backend.database import db
from backend.models import User, AnalysisHistory

@pytest.fixture
def app():
    app = create_app(TestingConfig)
    with app.app_context():
        db.create_all()
        # Create user 1 (Alice)
        u1 = User(email="alice@example.com", display_name="Alice Dev")
        u1.set_password("AlicePassword123!")
        db.session.add(u1)

        # Create user 2 (Bob)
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

# ==================== Authentication Tests ====================

def test_history_unauthenticated_access(client):
    """Ensure all history endpoints reject unauthenticated access with 401."""
    res_list = client.get("/api/history")
    assert res_list.status_code == 401
    assert "authentication required" in res_list.get_json()["error"].lower()

    res_post = client.post("/api/history", json={"code": "x = 1"})
    assert res_post.status_code == 401

    res_get = client.get("/api/history/1")
    assert res_get.status_code == 401

    res_delete = client.delete("/api/history/1")
    assert res_delete.status_code == 401

# ==================== Save History Tests ====================

def test_save_history_with_code(alice_client):
    """Test saving a history record by providing Python code."""
    payload = {
        "code": "def greet(name):\n    '''Greet a user.'''\n    return f'Hello, {name}'\n",
        "filename": "greet.py"
    }
    res = alice_client.post("/api/history", json=payload)
    assert res.status_code == 201
    data = res.get_json()
    assert data["status"] == "success"
    assert "record" in data
    record = data["record"]
    assert record["filename"] == "greet.py"
    assert record["quality_score"] is not None
    assert record["metrics"]["functions"] == 1
    assert record["source_code"] == payload["code"]

def test_save_history_with_precalculated_result(alice_client):
    """Test saving a history record with pre-computed result and custom filename."""
    code = "import math\n\ndef calc(r):\n    '''Calculate area.'''\n    return math.pi * r * r\n"
    # Pre-analyze
    analyze_res = alice_client.post("/api/analyze", json={"code": code})
    assert analyze_res.status_code == 200
    analysis_result = analyze_res.get_json()

    save_payload = {
        "code": code,
        "filename": "circle_calc.py",
        "result": analysis_result
    }
    res = alice_client.post("/api/history", json=save_payload)
    assert res.status_code == 201
    data = res.get_json()
    assert data["record"]["filename"] == "circle_calc.py"
    assert data["record"]["quality_score"] == analysis_result["quality_score"]

def test_save_history_rejects_syntax_errors(alice_client):
    """PRD requirement: do not save failed requests or syntax-invalid submissions."""
    payload = {
        "code": "def broken(:\n    pass\n",
        "filename": "broken.py"
    }
    res = alice_client.post("/api/history", json=payload)
    assert res.status_code == 400
    data = res.get_json()
    assert data["status"] == "error"
    assert "syntax" in data["error"].lower()

def test_save_history_missing_payload(alice_client):
    """Test validation when required fields are missing."""
    res1 = alice_client.post("/api/history", json={})
    assert res1.status_code == 400
    assert "required" in res1.get_json()["error"].lower()

    res2 = alice_client.post("/api/history", data="not json", content_type="text/plain")
    assert res2.status_code == 400

def test_save_history_code_too_large(alice_client, app):
    """Ensure code length limit is enforced when saving."""
    with app.app_context():
        app.config["MAX_SOURCE_LENGTH"] = 50
    huge_code = "x = 1\n" * 20
    res = alice_client.post("/api/history", json={"code": huge_code})
    assert res.status_code == 413

# ==================== Listing & Pagination Tests ====================

def test_list_history_pagination(alice_client):
    """Test pagination when listing history records."""
    # Insert 15 records for Alice
    for i in range(15):
        alice_client.post("/api/history", json={
            "code": f"def func_{i}():\n    '''Docstring'''\n    return {i}\n",
            "filename": f"script_{i}.py"
        })

    # Page 1 with per_page=10
    res_p1 = alice_client.get("/api/history?page=1&per_page=10")
    assert res_p1.status_code == 200
    data_p1 = res_p1.get_json()
    assert len(data_p1["history"]) == 10
    assert data_p1["pagination"]["page"] == 1
    assert data_p1["pagination"]["total_records"] == 15
    assert data_p1["pagination"]["total_pages"] == 2
    assert data_p1["pagination"]["has_next"] is True
    assert data_p1["pagination"]["has_prev"] is False

    # Page 2
    res_p2 = alice_client.get("/api/history?page=2&per_page=10")
    assert res_p2.status_code == 200
    data_p2 = res_p2.get_json()
    assert len(data_p2["history"]) == 5
    assert data_p2["pagination"]["page"] == 2
    assert data_p2["pagination"]["has_next"] is False
    assert data_p2["pagination"]["has_prev"] is True

def test_list_history_invalid_query_params(alice_client):
    """Verify tolerance and clamping on invalid pagination params."""
    res = alice_client.get("/api/history?page=-5&per_page=999")
    assert res.status_code == 200
    pag = res.get_json()["pagination"]
    assert pag["page"] == 1
    assert pag["per_page"] == 100

# ==================== Detail & Ownership Isolation ====================

def test_get_history_detail_success(alice_client):
    """Retrieve full detail for a valid user record."""
    create_res = alice_client.post("/api/history", json={
        "code": "def sample():\n    '''Sample'''\n    pass\n",
        "filename": "sample.py"
    })
    rec_id = create_res.get_json()["record"]["id"]

    res = alice_client.get(f"/api/history/{rec_id}")
    assert res.status_code == 200
    data = res.get_json()
    assert data["status"] == "success"
    assert data["record"]["id"] == rec_id
    assert "metrics" in data["record"]
    assert "findings" in data["record"]
    assert "source_code" in data["record"]

def test_get_history_not_found(alice_client):
    """404 when record does not exist."""
    res = alice_client.get("/api/history/999999")
    assert res.status_code == 404
    assert "not found" in res.get_json()["error"].lower()

def test_get_history_invalid_id(alice_client):
    """400 when history ID is <= 0."""
    res = alice_client.get("/api/history/0")
    assert res.status_code == 400

def test_ownership_isolation_get(alice_client, bob_client):
    """Security check: Bob cannot access Alice's history record."""
    create_res = alice_client.post("/api/history", json={
        "code": "SECRET = 'alice_secret'\n",
        "filename": "alice_secret.py"
    })
    alice_rec_id = create_res.get_json()["record"]["id"]

    # Bob attempts to get Alice's record
    bob_res = bob_client.get(f"/api/history/{alice_rec_id}")
    assert bob_res.status_code == 404
    assert "not found" in bob_res.get_json()["error"].lower()

    # Bob's history list should NOT include Alice's record
    bob_list = bob_client.get("/api/history")
    assert bob_list.status_code == 200
    assert len(bob_list.get_json()["history"]) == 0

# ==================== Deletion & Ownership Isolation ====================

def test_delete_history_success(alice_client):
    """Test deleting an existing record."""
    create_res = alice_client.post("/api/history", json={
        "code": "x = 10\n",
        "filename": "to_delete.py"
    })
    rec_id = create_res.get_json()["record"]["id"]

    del_res = alice_client.delete(f"/api/history/{rec_id}")
    assert del_res.status_code == 200
    assert del_res.get_json()["status"] == "success"

    # Confirm it no longer exists
    get_res = alice_client.get(f"/api/history/{rec_id}")
    assert get_res.status_code == 404

def test_delete_history_not_found(alice_client):
    """404 when deleting a nonexistent record."""
    res = alice_client.delete("/api/history/999999")
    assert res.status_code == 404

def test_ownership_isolation_delete(alice_client, bob_client):
    """Security check: Bob cannot delete Alice's history record."""
    create_res = alice_client.post("/api/history", json={
        "code": "ALICE_PERSISTENT = True\n",
        "filename": "persist.py"
    })
    alice_rec_id = create_res.get_json()["record"]["id"]

    # Bob attempts to delete Alice's record
    del_res = bob_client.delete(f"/api/history/{alice_rec_id}")
    assert del_res.status_code == 404

    # Alice's record must still be intact
    verify_res = alice_client.get(f"/api/history/{alice_rec_id}")
    assert verify_res.status_code == 200

# ==================== Database Failure Handling ====================

def test_save_history_database_error_rollback(alice_client):
    """Test graceful 500 and transaction rollback on db.session.commit error."""
    with patch("backend.database.db.session.commit", side_effect=Exception("Database connection severed")):
        res = alice_client.post("/api/history", json={
            "code": "def test(): pass\n",
            "filename": "fail.py"
        })
        assert res.status_code == 500
        assert "database error" in res.get_json()["error"].lower()
