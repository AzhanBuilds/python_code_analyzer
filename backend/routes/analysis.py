from flask import Blueprint, request, jsonify, current_app, g
from ..analyzer.analyzer_service import AnalyzerService
from .auth import login_required

analysis_bp = Blueprint("analysis", __name__)

@analysis_bp.route("/analyze", methods=["POST"], strict_slashes=False)
@login_required
def analyze_endpoint():
    """
    POST /api/analyze
    Analyzes Python source code statically without execution.
    """
    # 1. Validate JSON payload
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Request body must be valid JSON with Content-Type application/json."
        }), 400

    data = request.get_json(silent=True)
    if data is None:
        return jsonify({
            "status": "error",
            "error": "Invalid or malformed JSON in request body."
        }), 400

    # 2. Validate 'code' field
    if "code" not in data:
        return jsonify({
            "status": "error",
            "error": "Missing required field 'code' in request body."
        }), 400

    code = data.get("code")
    if not isinstance(code, str):
        return jsonify({
            "status": "error",
            "error": "The 'code' field must be a string."
        }), 400

    # 3. Validate size limits
    max_length = current_app.config.get("MAX_SOURCE_LENGTH", 100_000)
    if len(code) > max_length:
        return jsonify({
            "status": "error",
            "error": f"Submitted code exceeds maximum size limit of {max_length} characters ({len(code)} characters received)."
        }), 413

    # Load authenticated user's preferences safely (controls auto-save & default filename fallback)
    user_pref = None
    if hasattr(g, "current_user") and g.current_user:
        try:
            from backend.models.user_preference import UserPreference
            user_pref = UserPreference.query.filter_by(user_id=g.current_user.id).first()
        except Exception as pref_err:
            current_app.logger.warning("Failed to load user preferences during analysis: %s", str(pref_err))

    default_filename = (
        user_pref.default_python_filename
        if user_pref and user_pref.default_python_filename
        else "main.py"
    )

    # Validate and sanitize filename if provided
    raw_filename = data.get("filename")
    clean_filename = default_filename
    if raw_filename is not None:
        if not isinstance(raw_filename, str):
            return jsonify({
                "status": "error",
                "error": "The 'filename' field must be a string."
            }), 400
        stripped = raw_filename.strip()
        if stripped:
            if not stripped.lower().endswith(".py"):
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
            clean_filename = clean_filename[:255] or default_filename

    # 4. Perform static analysis
    try:
        service = current_app.analyzer_service
        result = service.analyze_code(code)

        # 5. Persist valid analysis to history when auto-save preference is enabled
        auto_save_history = user_pref.auto_save_history if user_pref is not None else True
        if (
            result.get("status") == "success"
            and hasattr(g, "current_user")
            and g.current_user
            and auto_save_history
        ):
            try:
                from backend.database import db
                from backend.models.analysis_history import AnalysisHistory

                store_code = current_app.config.get("STORE_SOURCE_CODE", True)

                record = AnalysisHistory(
                    user_id=g.current_user.id,
                    filename=clean_filename,
                    quality_score=result.get("quality_score"),
                    quality_rating=result.get("quality_rating"),
                    status="success",
                    metrics=result.get("metrics"),
                    findings={
                        "warnings": result.get("warnings", []),
                        "suggestions": result.get("suggestions", []),
                        "todos": result.get("todos", []),
                        "fixmes": result.get("fixmes", [])
                    },
                    summary=result.get("summary"),
                    source_code=code if store_code else None
                )
                db.session.add(record)
                db.session.commit()
                result["history_id"] = record.id
            except Exception as save_err:
                from backend.database import db
                db.session.rollback()
                current_app.logger.warning("Failed to auto-persist analysis record: %s", str(save_err))

        return jsonify(result), 200
    except Exception as exc:
        current_app.logger.error("Unexpected error during analysis: %s", str(exc))
        return jsonify({
            "status": "error",
            "error": "An internal server error occurred during static analysis."
        }), 500
