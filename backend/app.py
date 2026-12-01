import os
import sys

# Ensure project root is in sys.path so backend is always importable
CURRENT_DIR = os.path.dirname(os.path.abspath(__file__))
PROJECT_ROOT = os.path.dirname(CURRENT_DIR)
if PROJECT_ROOT not in sys.path:
    sys.path.insert(0, PROJECT_ROOT)

from flask import Flask, jsonify
from flask_cors import CORS
from werkzeug.middleware.proxy_fix import ProxyFix

if __package__ is None or __package__ == "":
    from backend.config import Config
    from backend.database import db, migrate
    from backend.models import User, AnalysisHistory, UserPreference, PasswordResetToken
    from backend.routes.health import health_bp
    from backend.routes.analysis import analysis_bp
    from backend.routes.auth import auth_bp
    from backend.routes.history import history_bp
    from backend.routes.dashboard import dashboard_bp
    from backend.routes.settings import settings_bp
    from backend.analyzer.analyzer_service import AnalyzerService
else:
    from .config import Config
    from .database import db, migrate
    from .models import User, AnalysisHistory, UserPreference, PasswordResetToken
    from .routes.health import health_bp
    from .routes.analysis import analysis_bp
    from .routes.auth import auth_bp
    from .routes.history import history_bp
    from .routes.dashboard import dashboard_bp
    from .routes.settings import settings_bp
    from .analyzer.analyzer_service import AnalyzerService

def create_app(config_class=Config):
    """Application factory for Python Code Analyzer Flask service."""
    app = Flask(__name__)
    app.config.from_object(config_class)

    # Trust reverse-proxy headers conservatively (default 1 hop for Render/Nginx/Caddy).
    # Never trust arbitrary client-supplied forwarded headers beyond TRUSTED_PROXY_COUNT.
    proxy_hops = int(app.config.get("TRUSTED_PROXY_COUNT", 1))
    if proxy_hops > 0:
        app.wsgi_app = ProxyFix(app.wsgi_app, x_for=proxy_hops, x_proto=proxy_hops, x_host=proxy_hops)

    # Initialize Database and Migrations
    db.init_app(app)
    migrate.init_app(app, db)

    # Enforce production security constraints
    if not app.config.get("TESTING", False) and not app.config.get("DEBUG", False):
        if hasattr(config_class, "validate_production_security"):
            config_class.validate_production_security()

    # Initialize CORS with credentials support for session cookies
    cors_origins = app.config.get("CORS_ORIGINS", ["http://localhost:5173", "http://127.0.0.1:5173"])
    CORS(app, resources={r"/api/*": {"origins": cors_origins}}, supports_credentials=True)

    @app.before_request
    def check_csrf_origin():
        """
        Verify Origin and Referer headers for state-changing endpoints (CSRF defense-in-depth).
        Rejects requests originating from untrusted third-party domains.
        """
        from flask import request
        if request.method in ("POST", "PUT", "PATCH", "DELETE"):
            origin = request.headers.get("Origin")
            allowed_origins = set(app.config.get("CORS_ORIGINS", []))
            allowed_clean = {o.rstrip("/") for o in allowed_origins if o}
            is_prod = (
                app.config.get("ENV") == "production"
                or os.getenv("FLASK_ENV", "").lower() == "production"
                or os.getenv("ENVIRONMENT", "").lower() == "production"
                or os.getenv("PRODUCTION", "").lower() in ("true", "1", "yes")
            )

            if is_prod and request.headers.get("Sec-Fetch-Site") == "cross-site":
                origin_clean = (origin or "").rstrip("/")
                if origin_clean not in allowed_clean:
                    return jsonify({
                        "status": "error",
                        "error": "Cross-site request blocked by security policy."
                    }), 403

            if origin:
                if origin == "null":
                    return jsonify({
                        "status": "error",
                        "error": "Cross-origin request blocked by security policy."
                    }), 403
                origin_clean = origin.rstrip("/")
                if origin_clean not in allowed_clean:
                    if not is_prod and origin_clean.startswith(("http://localhost", "http://127.0.0.1")):
                        pass
                    else:
                        return jsonify({
                            "status": "error",
                            "error": "Cross-origin request blocked by security policy."
                        }), 403
            else:
                referer = request.headers.get("Referer")
                if referer:
                    from urllib.parse import urlparse
                    ref_parsed = urlparse(referer)
                    ref_origin = f"{ref_parsed.scheme}://{ref_parsed.netloc}".rstrip("/")
                    if ref_origin not in allowed_clean:
                        if not is_prod and ref_origin.startswith(("http://localhost", "http://127.0.0.1")):
                            pass
                        else:
                            return jsonify({
                                "status": "error",
                                "error": "Cross-origin request blocked by security policy."
                            }), 403
                elif is_prod and not app.config.get("TESTING", False):
                    # In production, reject state-changing requests missing both Origin and Referer.
                    # Never treat X-Requested-With alone as proof of authorization.
                    return jsonify({
                        "status": "error",
                        "error": "Cross-origin request blocked: missing Origin/Referer headers."
                    }), 403

    @app.after_request
    def set_security_headers(response):
        """Inject baseline production security headers on all HTTP responses."""
        response.headers["X-Content-Type-Options"] = "nosniff"
        response.headers["X-Frame-Options"] = "DENY"
        response.headers["Referrer-Policy"] = "strict-origin-when-cross-origin"
        response.headers["Permissions-Policy"] = "geolocation=(), microphone=(), camera=()"

        # Prevent caching of sensitive JSON API responses
        from flask import request
        if request.path.startswith("/api/"):
            response.headers["Cache-Control"] = "no-store, no-cache, must-revalidate, max-age=0"
            response.headers["Pragma"] = "no-cache"

        return response

    # Attach analyzer service to app
    app.analyzer_service = AnalyzerService(config=config_class())

    # Register blueprints under /api and /api/v1
    app.register_blueprint(health_bp, url_prefix="/api")
    app.register_blueprint(analysis_bp, url_prefix="/api")
    app.register_blueprint(auth_bp, url_prefix="/api")
    app.register_blueprint(history_bp, url_prefix="/api")
    app.register_blueprint(dashboard_bp, url_prefix="/api")
    app.register_blueprint(settings_bp, url_prefix="/api")

    app.register_blueprint(health_bp, url_prefix="/api/v1", name="health_v1")
    app.register_blueprint(analysis_bp, url_prefix="/api/v1", name="analysis_v1")
    app.register_blueprint(auth_bp, url_prefix="/api/v1", name="auth_v1")
    app.register_blueprint(history_bp, url_prefix="/api/v1", name="history_v1")
    app.register_blueprint(dashboard_bp, url_prefix="/api/v1", name="dashboard_v1")
    app.register_blueprint(settings_bp, url_prefix="/api/v1", name="settings_v1")

    # Friendly root and /api status endpoints
    @app.route("/", methods=["GET"])
    def root_index():
        frontend_url = app.config.get("FRONTEND_URL", "http://localhost:5173")
        return jsonify({
            "status": "ok",
            "service": "python-code-analyzer-api",
            "message": f"Python Code Analyzer backend is running. Open {frontend_url} for the web application.",
            "frontend_url": frontend_url,
            "endpoints": {
                "health": "/api/health",
                "analyze": "/api/analyze",
                "auth": {
                    "register": "/api/auth/register",
                    "login": "/api/auth/login",
                    "logout": "/api/auth/logout",
                    "me": "/api/auth/me"
                },
                "history": {
                    "save": "/api/history (POST)",
                    "list": "/api/history (GET)",
                    "detail": "/api/history/<id> (GET)",
                    "delete": "/api/history/<id> (DELETE)"
                },
                "dashboard": "/api/dashboard (GET)"
            }
        }), 200

    @app.route("/api", methods=["GET"])
    @app.route("/api/", methods=["GET"])
    def api_index():
        return jsonify({
            "status": "ok",
            "service": "python-code-analyzer-api",
            "version": "1.0"
        }), 200

    # In development or testing, ensure tables exist automatically for frictionless local workflow.
    # In production, automatic DDL is disabled: schema migrations must be executed via `flask db upgrade`
    # prior to starting production application workers to avoid table lock contention and race conditions.
    is_prod = hasattr(config_class, "is_production") and config_class.is_production()
    auto_create_allowed = not is_prod or os.getenv("AUTO_CREATE_TABLES", "false").lower() in ("true", "1", "yes")

    if auto_create_allowed and not app.config.get("TESTING", False):
        with app.app_context():
            try:
                db.create_all()
                from sqlalchemy import inspect as sa_inspect, text as sa_text
                inspector = sa_inspect(db.engine)
                if "user_preferences" in inspector.get_table_names():
                    existing_cols = {col["name"] for col in inspector.get_columns("user_preferences")}
                    missing_col_ddls = [
                        ("auto_save_history", "BOOLEAN NOT NULL DEFAULT TRUE"),
                        ("show_code_quality_suggestions", "BOOLEAN NOT NULL DEFAULT TRUE"),
                        ("show_warning_details", "BOOLEAN NOT NULL DEFAULT TRUE"),
                        ("display_complexity_metrics", "BOOLEAN NOT NULL DEFAULT TRUE"),
                        ("default_python_filename", "VARCHAR(255) NOT NULL DEFAULT 'main.py'"),
                    ]
                    cols_to_add = [
                        (name, ddl) for name, ddl in missing_col_ddls if name not in existing_cols
                    ]
                    if cols_to_add:
                        with db.engine.begin() as conn:
                            for name, ddl in cols_to_add:
                                conn.execute(
                                    sa_text(f"ALTER TABLE user_preferences ADD COLUMN {name} {ddl}")
                                )
            except Exception as e:
                app.logger.warning("Database schema auto-creation skipped or pending: %s", e)

    # Global error handlers
    @app.errorhandler(404)
    def handle_not_found(err):
        return jsonify({
            "status": "error",
            "error": "The requested resource was not found."
        }), 404

    @app.errorhandler(405)
    def handle_method_not_allowed(err):
        return jsonify({
            "status": "error",
            "error": "HTTP method not allowed for this endpoint."
        }), 405

    from sqlalchemy.exc import OperationalError

    @app.errorhandler(OperationalError)
    def handle_db_operational_error(err):
        return jsonify({
            "status": "error",
            "error": "Database connection failed. PostgreSQL is not running or unreachable on localhost:5432. Please start PostgreSQL or configure DATABASE_URL in backend/.env."
        }), 503

    @app.errorhandler(500)
    def handle_server_error(err):
        return jsonify({
            "status": "error",
            "error": "Internal server error."
        }), 500

    return app

if __name__ == "__main__":
    app = create_app()
    host = app.config.get("HOST", "127.0.0.1")
    port = app.config.get("PORT", 5000)
    debug = app.config.get("DEBUG", False)
    print(f"Starting Python Code Analyzer Backend at http://{host}:{port}")
    app.run(host=host, port=port, debug=debug)
