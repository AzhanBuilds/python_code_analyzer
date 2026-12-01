from flask import Blueprint, request, jsonify, current_app, g
from sqlalchemy import func
from backend.database import db
from backend.models.analysis_history import AnalysisHistory
from backend.routes.auth import login_required

history_bp = Blueprint("history", __name__)

@history_bp.route("/history", methods=["POST"], strict_slashes=False)
@login_required
def save_history():
    """
    POST /api/history
    Save a successful analysis record for the authenticated user.
    """
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Request body must be valid JSON with Content-Type application/json."
        }), 400

    data = request.get_json(silent=True)
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Request body must be a valid JSON object."
        }), 400

    code = data.get("code")
    raw_filename = data.get("filename")
    clean_filename = "untitled.py"
    if raw_filename is not None:
        if not isinstance(raw_filename, str):
            return jsonify({
                "status": "error",
                "error": "The 'filename' field must be a string."
            }), 400
        stripped = raw_filename.strip()
        if stripped and not stripped.lower().endswith(".py"):
            return jsonify({
                "status": "error",
                "error": "Only Python files with a .py extension are supported."
            }), 400
        import os
        import re
        base = os.path.basename(stripped)
        clean_filename = re.sub(r'[^a-zA-Z0-9_.-]', '_', base)
        if not clean_filename.lower().endswith(".py"):
            clean_filename += ".py"
        clean_filename = clean_filename[:255] or "untitled.py"
    filename = clean_filename

    result = data.get("result")

    # If result is not supplied, run static analysis on the provided code
    if result is None:
        if not code or not isinstance(code, str):
            return jsonify({
                "status": "error",
                "error": "Either 'result' or string 'code' is required to save an analysis record."
            }), 400

        max_length = current_app.config.get("MAX_SOURCE_LENGTH", 100_000)
        if len(code) > max_length:
            return jsonify({
                "status": "error",
                "error": f"Submitted code exceeds maximum size limit of {max_length} characters."
            }), 413

        try:
            service = current_app.analyzer_service
            result = service.analyze_code(code)
        except Exception as exc:
            current_app.logger.error("Error during static analysis for history: %s", exc)
            return jsonify({
                "status": "error",
                "error": "Static analysis failed."
            }), 500

    if not isinstance(result, dict):
        return jsonify({
            "status": "error",
            "error": "Analysis 'result' must be an object."
        }), 400

    # Ensure only valid, successful analyses are saved per PRD rules
    if result.get("status") == "syntax_error" or not result.get("valid", False):
        return jsonify({
            "status": "error",
            "error": "Syntax-invalid or failed analyses cannot be saved to history."
        }), 400

    store_code = current_app.config.get("STORE_SOURCE_CODE", True)
    stored_code = (code if isinstance(code, str) else None) if store_code else None

    try:
        record = AnalysisHistory(
            user_id=g.current_user.id,
            filename=filename,
            quality_score=result.get("quality_score"),
            quality_rating=result.get("quality_rating"),
            status=result.get("status", "success"),
            metrics=result.get("metrics"),
            findings={
                "warnings": result.get("warnings", []),
                "suggestions": result.get("suggestions", []),
                "todos": result.get("todos", []),
                "fixmes": result.get("fixmes", [])
            },
            summary=result.get("summary"),
            source_code=stored_code
        )
        db.session.add(record)
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Analysis record saved successfully.",
            "record": record.to_dict()
        }), 201
    except Exception as exc:
        db.session.rollback()
        current_app.logger.error("Failed to persist analysis history: %s", exc)
        return jsonify({
            "status": "error",
            "error": "Failed to save analysis history record due to a database error."
        }), 500

@history_bp.route("/history", methods=["GET"], strict_slashes=False)
@login_required
def list_history():
    """
    GET /api/history
    List paginated analysis records for the authenticated user.
    """
    try:
        page = int(request.args.get("page", 1))
        if page < 1:
            page = 1
    except (ValueError, TypeError):
        page = 1

    try:
        per_page = int(request.args.get("per_page", 10))
        if per_page < 1:
            per_page = 10
        elif per_page > 100:
            per_page = 100
    except (ValueError, TypeError):
        per_page = 10

    try:
        query = AnalysisHistory.query.filter_by(user_id=g.current_user.id)

        # Optional filename search (case-insensitive partial match)
        search_term = request.args.get("search", "").strip()
        if search_term:
            query = query.filter(AnalysisHistory.filename.ilike(f"%{search_term}%"))

        # Optional quality category filtering
        category = request.args.get("category", "").strip().lower()
        if category == "excellent":
            query = query.filter(
                (AnalysisHistory.quality_score >= 90) | (func.lower(AnalysisHistory.quality_rating) == "excellent")
            )
        elif category == "good":
            query = query.filter(
                ((AnalysisHistory.quality_score >= 75) & (AnalysisHistory.quality_score < 90)) | (func.lower(AnalysisHistory.quality_rating) == "good")
            )
        elif category in ("needs_improvement", "needs_work", "poor"):
            query = query.filter(
                ((AnalysisHistory.quality_score < 75) & AnalysisHistory.quality_score.isnot(None)) | func.lower(AnalysisHistory.quality_rating).like("%need%") | (func.lower(AnalysisHistory.quality_rating) == "poor")
            )
        elif category in ("syntax_error", "syntax_errors"):
            query = query.filter(
                (AnalysisHistory.status == "syntax_error") | AnalysisHistory.quality_score.is_(None)
            )

        # Optional sorting: newest (default), oldest, score_desc, score_asc, filename_asc, filename_desc
        sort_by = request.args.get("sort", "newest").strip().lower()
        if sort_by == "oldest":
            query = query.order_by(AnalysisHistory.created_at.asc())
        elif sort_by == "score_desc":
            query = query.order_by(AnalysisHistory.quality_score.desc().nullslast(), AnalysisHistory.created_at.desc())
        elif sort_by == "score_asc":
            query = query.order_by(AnalysisHistory.quality_score.asc().nullslast(), AnalysisHistory.created_at.desc())
        elif sort_by == "filename_asc":
            query = query.order_by(AnalysisHistory.filename.asc())
        elif sort_by == "filename_desc":
            query = query.order_by(AnalysisHistory.filename.desc())
        else:
            query = query.order_by(AnalysisHistory.created_at.desc())

        pagination = query.paginate(page=page, per_page=per_page, error_out=False)
        items = [item.to_dict(include_source=False, include_findings=False) for item in pagination.items]

        return jsonify({
            "status": "success",
            "history": items,
            "pagination": {
                "page": pagination.page,
                "per_page": pagination.per_page,
                "total_records": pagination.total,
                "total_pages": pagination.pages,
                "has_next": pagination.has_next,
                "has_prev": pagination.has_prev
            }
        }), 200
    except Exception as exc:
        current_app.logger.error("Failed to query analysis history: %s", exc)
        return jsonify({
            "status": "error",
            "error": "Failed to retrieve analysis history."
        }), 500

@history_bp.route("/history/<int:history_id>", methods=["GET"], strict_slashes=False)
@login_required
def get_history_detail(history_id: int):
    """
    GET /api/history/<id>
    Retrieve a specific analysis record with ownership enforcement.
    """
    if history_id <= 0:
        return jsonify({
            "status": "error",
            "error": "Invalid history record ID."
        }), 400

    try:
        # Enforce user ownership
        record = AnalysisHistory.query.filter_by(
            id=history_id,
            user_id=g.current_user.id
        ).first()

        if not record:
            return jsonify({
                "status": "error",
                "error": "Analysis record not found."
            }), 404

        return jsonify({
            "status": "success",
            "record": record.to_dict(include_source=True, include_findings=True)
        }), 200
    except Exception as exc:
        current_app.logger.error("Error retrieving history item %s: %s", history_id, exc)
        return jsonify({
            "status": "error",
            "error": "Failed to retrieve analysis record."
        }), 500

@history_bp.route("/history/<int:history_id>", methods=["DELETE"], strict_slashes=False)
@login_required
def delete_history_item(history_id: int):
    """
    DELETE /api/history/<id>
    Delete a specific analysis record with ownership enforcement.
    """
    if history_id <= 0:
        return jsonify({
            "status": "error",
            "error": "Invalid history record ID."
        }), 400

    try:
        # Enforce user ownership
        record = AnalysisHistory.query.filter_by(
            id=history_id,
            user_id=g.current_user.id
        ).first()

        if not record:
            return jsonify({
                "status": "error",
                "error": "Analysis record not found."
            }), 404

        db.session.delete(record)
        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Analysis record deleted successfully."
        }), 200
    except Exception as exc:
        db.session.rollback()
        current_app.logger.error("Error deleting history item %s: %s", history_id, exc)
        return jsonify({
            "status": "error",
            "error": "Failed to delete analysis record."
        }), 500
