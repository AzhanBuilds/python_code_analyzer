from datetime import datetime, timezone, timedelta
from flask import Blueprint, request, jsonify, current_app, g
from sqlalchemy import func
from backend.database import db
from backend.models.analysis_history import AnalysisHistory
from backend.routes.auth import login_required

dashboard_bp = Blueprint("dashboard", __name__)

@dashboard_bp.route("/dashboard", methods=["GET"], strict_slashes=False)
@dashboard_bp.route("/dashboard/stats", methods=["GET"], strict_slashes=False)
@login_required
def get_dashboard_summary():
    """
    GET /api/dashboard or /api/dashboard/stats
    Returns aggregated statistics and recent activity for the authenticated user.
    """
    try:
        user_id = g.current_user.id

        # 1. Total analyses count
        total_analyses = AnalysisHistory.query.filter_by(user_id=user_id).count()

        if total_analyses == 0:
            return jsonify({
                "status": "success",
                "stats": {
                    "total_analyses": 0,
                    "average_score": None,
                    "valid_analyses": 0,
                    "syntax_errors": 0,
                    "rating_distribution": {
                        "excellent": 0,
                        "good": 0,
                        "needs_improvement": 0,
                        "poor": 0,
                    },
                },
                "recent_activity": [],
                "quality_trend": []
            }), 200

        # 2. Average quality score
        avg_score_raw = db.session.query(
            func.avg(AnalysisHistory.quality_score)
        ).filter(
            AnalysisHistory.user_id == user_id,
            AnalysisHistory.quality_score.isnot(None)
        ).scalar()

        avg_score = round(float(avg_score_raw), 1) if avg_score_raw is not None else None

        # 3. Status breakdown
        valid_count = AnalysisHistory.query.filter(
            AnalysisHistory.user_id == user_id,
            AnalysisHistory.status == "success"
        ).count()

        syntax_error_count = AnalysisHistory.query.filter(
            AnalysisHistory.user_id == user_id,
            AnalysisHistory.status == "syntax_error"
        ).count()

        # 4. Rating distribution
        rating_rows = db.session.query(
            AnalysisHistory.quality_rating,
            func.count(AnalysisHistory.id)
        ).filter(
            AnalysisHistory.user_id == user_id
        ).group_by(AnalysisHistory.quality_rating).all()

        rating_dist = {
            "excellent": 0,
            "good": 0,
            "needs_improvement": 0,
            "poor": 0,
        }
        for r_name, r_count in rating_rows:
            if not r_name:
                continue
            key = r_name.strip().lower().replace(" ", "_")
            if key == "needs_work":
                key = "needs_improvement"
            if key in rating_dist:
                rating_dist[key] += r_count
            else:
                rating_dist[key] = r_count

        # 5. Recent activity (source_code excluded for privacy/efficiency)
        # Allows optional limit parameter, defaulting to 25 to support pagination on dashboard
        recent_limit = 25
        try:
            if request.args.get("limit"):
                recent_limit = max(1, min(100, int(request.args.get("limit"))))
        except (ValueError, TypeError):
            recent_limit = 25

        recent_records = AnalysisHistory.query.filter_by(
            user_id=user_id
        ).order_by(AnalysisHistory.created_at.desc()).limit(recent_limit).all()

        recent_activity = [
            r.to_dict(include_source=False, include_findings=False)
            for r in recent_records
        ]

        # 6. Quality trend data (chronological sequence of scored analyses for trend chart)
        # Supports 7d, 30d, or all-time range filtering
        trend_query = AnalysisHistory.query.filter(
            AnalysisHistory.user_id == user_id,
            AnalysisHistory.quality_score.isnot(None)
        )

        time_range = request.args.get("range", "").strip().lower()
        now = datetime.now(timezone.utc)
        if time_range == "7d":
            trend_query = trend_query.filter(AnalysisHistory.created_at >= (now - timedelta(days=7)))
        elif time_range == "30d":
            trend_query = trend_query.filter(AnalysisHistory.created_at >= (now - timedelta(days=30)))

        trend_limit = 50 if time_range in ("7d", "30d") else 50
        trend_records = trend_query.order_by(AnalysisHistory.created_at.desc()).limit(trend_limit).all()

        # Reverse to chronological order (oldest to newest)
        trend_records.reverse()

        quality_trend = [
            {
                "id": r.id,
                "score": r.quality_score,
                "created_at": r.created_at.isoformat() if r.created_at else None,
                "filename": r.filename or "untitled.py",
                "quality_rating": r.quality_rating
            }
            for r in trend_records
        ]

        return jsonify({
            "status": "success",
            "stats": {
                "total_analyses": total_analyses,
                "average_score": avg_score,
                "valid_analyses": valid_count,
                "syntax_errors": syntax_error_count,
                "rating_distribution": rating_dist,
            },
            "recent_activity": recent_activity,
            "quality_trend": quality_trend
        }), 200

    except Exception as exc:
        current_app.logger.error("Failed to generate dashboard statistics: %s", exc)
        return jsonify({
            "status": "error",
            "error": "Failed to load dashboard statistics."
        }), 500
