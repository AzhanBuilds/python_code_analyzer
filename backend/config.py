import os
from datetime import timedelta
from dotenv import load_dotenv

# Load backend/.env if present
env_path = os.path.join(os.path.dirname(os.path.abspath(__file__)), ".env")
load_dotenv(env_path)

# Set of known insecure placeholder keys that must never be used in production
INSECURE_DEFAULT_SECRET_KEYS = {
    "dev-secret-key-python-analyzer-change-in-production",
    "change_this_to_a_secure_random_key_in_production",
    "your_secure_random_secret_key_generate_with_secrets_token_hex",
    "secret",
    "secret_key",
    "changeme",
}

class Config:
    """Application configuration for Python Code Analyzer."""
    # Server settings
    HOST = os.getenv("FLASK_HOST", "127.0.0.1")
    PORT = int(os.getenv("FLASK_PORT", 5000))
    DEBUG = os.getenv("FLASK_DEBUG", "false").lower() in ("true", "1", "yes")

    # Security & secrets
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-key-python-analyzer-change-in-production")
    FRONTEND_URL = os.getenv("FRONTEND_URL", "http://localhost:5173").rstrip("/")
    MAX_SOURCE_LENGTH = int(os.getenv("MAX_SOURCE_LENGTH", 100_000))  # 100k chars max

    # Password reset & email delivery configuration (configured via environment variables)
    # EMAIL_PROVIDER: 'smtp' (local dev default), 'brevo' (HTTPS API for Render Free), or 'auto'
    EMAIL_PROVIDER = os.getenv("EMAIL_PROVIDER", "smtp").strip().lower()
    BREVO_API_KEY = os.getenv("BREVO_API_KEY", "").strip()
    BREVO_SENDER_EMAIL = os.getenv(
        "BREVO_SENDER_EMAIL",
        os.getenv("SMTP_FROM_EMAIL", os.getenv("MAIL_FROM", "")),
    ).strip()
    BREVO_SENDER_NAME = os.getenv("BREVO_SENDER_NAME", "Python Code Analyzer").strip()
    BREVO_API_URL = os.getenv("BREVO_API_URL", "https://api.brevo.com/v3/smtp/email").strip()

    # Conservative reverse-proxy hop count for Werkzeug ProxyFix (Render = 1)
    TRUSTED_PROXY_COUNT = max(0, int(os.getenv("TRUSTED_PROXY_COUNT", 1)))

    PASSWORD_RESET_TOKEN_EXPIRY_MINUTES = int(os.getenv("PASSWORD_RESET_TOKEN_EXPIRY_MINUTES", 15))
    PASSWORD_RESET_RATE_LIMIT_MAX_REQUESTS = int(os.getenv("PASSWORD_RESET_RATE_LIMIT_MAX_REQUESTS", 5))
    PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS = int(os.getenv("PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS", 900))
    SMTP_HOST = os.getenv("SMTP_HOST", "")
    SMTP_PORT = int(os.getenv("SMTP_PORT", 587))
    SMTP_USERNAME = os.getenv("SMTP_USERNAME", "")
    SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
    SMTP_USE_TLS = os.getenv("SMTP_USE_TLS", "true").lower() in ("true", "1", "yes")
    SMTP_USE_SSL = os.getenv("SMTP_USE_SSL", "false").lower() in ("true", "1", "yes")
    SMTP_FROM_EMAIL = os.getenv("SMTP_FROM_EMAIL", os.getenv("MAIL_FROM", ""))
    MAIL_FROM = os.getenv("MAIL_FROM", os.getenv("SMTP_FROM_EMAIL", ""))
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000"
        ).split(",")
        if origin.strip()
    ]

    # Database configuration (PostgreSQL)
    # Configure through DATABASE_URL or component variables
    PG_USER = os.getenv("POSTGRES_USER", "postgres")
    PG_PASSWORD = os.getenv("POSTGRES_PASSWORD", "postgres")
    PG_HOST = os.getenv("POSTGRES_HOST", "localhost")
    PG_PORT = os.getenv("POSTGRES_PORT", "5432")
    PG_DB = os.getenv("POSTGRES_DB", "python_code_analyzer_db")

    @staticmethod
    def _parse_db_config():
        """
        Build SQLAlchemy database URI and engine options for pg8000.
        Strips libpq-only query parameters (e.g. sslmode, channel_binding from Neon URLs)
        and translates them into pg8000-compatible ssl_context connect_args.
        """
        import ssl
        from urllib.parse import quote_plus, unquote, urlparse, parse_qs, urlencode, urlunparse

        raw_url = os.getenv("DATABASE_URL")
        use_ssl = os.getenv("DB_SSL_MODE", "").lower() in ("require", "verify-ca", "verify-full", "true", "1")

        if raw_url:
            # Handle special characters like '@' in database password
            if "://" in raw_url and "@" in raw_url:
                prefix, _, rest = raw_url.partition("://")
                auth_part, _, host_part = rest.rpartition("@")
                if ":" in auth_part:
                    user, _, pwd = auth_part.partition(":")
                    formatted = f"{prefix}://{user}:{quote_plus(unquote(pwd))}@{host_part}"
                else:
                    formatted = raw_url
            else:
                formatted = raw_url

            # Standardize on pure-Python pg8000 driver for full Windows Smart App Control compatibility
            if formatted.startswith("postgresql://"):
                formatted = formatted.replace("postgresql://", "postgresql+pg8000://", 1)
            elif formatted.startswith("postgres://"):
                formatted = formatted.replace("postgres://", "postgresql+pg8000://", 1)

            parsed = urlparse(formatted)
            query_params = parse_qs(parsed.query, keep_blank_values=True)

            sslmode_vals = [v.lower() for v in query_params.pop("sslmode", [])]
            query_params.pop("channel_binding", None)

            if any(mode in ("require", "verify-ca", "verify-full", "prefer") for mode in sslmode_vals):
                use_ssl = True

            clean_query = urlencode(query_params, doseq=True)
            db_uri = urlunparse(parsed._replace(query=clean_query))
        else:
            user = quote_plus(os.getenv("POSTGRES_USER", "postgres"))
            pwd = quote_plus(os.getenv("POSTGRES_PASSWORD", "postgres"))
            host = os.getenv("POSTGRES_HOST", "localhost")
            port = os.getenv("POSTGRES_PORT", "5432")
            dbname = os.getenv("POSTGRES_DB", "python_code_analyzer_db")
            db_uri = f"postgresql+pg8000://{user}:{pwd}@{host}:{port}/{dbname}"

        engine_options = {}
        if db_uri.startswith("postgresql"):
            engine_options = {
                "pool_pre_ping": True,
                "pool_recycle": 300,
            }
            if use_ssl:
                engine_options["connect_args"] = {
                    "ssl_context": ssl.create_default_context()
                }

        return db_uri, engine_options

    SQLALCHEMY_DATABASE_URI, SQLALCHEMY_ENGINE_OPTIONS = _parse_db_config()
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # Session cookie security settings
    SESSION_COOKIE_NAME = "py_analyzer_session"
    SESSION_COOKIE_HTTPONLY = True

    # SameSite policy: 'Lax' (default, same-site) or 'None' (cross-site).
    # If SameSite is 'None', modern browsers strictly require Secure=True.
    _raw_samesite = os.getenv("SESSION_COOKIE_SAMESITE", "Lax")
    SESSION_COOKIE_SAMESITE = _raw_samesite if _raw_samesite in ("Lax", "Strict", "None") else "Lax"

    _raw_secure = os.getenv("SESSION_COOKIE_SECURE", "false").lower() in ("true", "1", "yes")
    SESSION_COOKIE_SECURE = True if SESSION_COOKIE_SAMESITE == "None" else _raw_secure

    # Optional domain for cookie sharing across subdomains
    SESSION_COOKIE_DOMAIN = os.getenv("SESSION_COOKIE_DOMAIN") or None
    PERMANENT_SESSION_LIFETIME = timedelta(days=int(os.getenv("SESSION_LIFETIME_DAYS", 7)))

    @classmethod
    def is_production(cls):
        """Check if application environment is configured for production."""
        return (
            os.getenv("FLASK_ENV", "").lower() == "production"
            or os.getenv("ENVIRONMENT", "").lower() == "production"
            or os.getenv("PRODUCTION", "").lower() in ("true", "1", "yes")
        )

    @classmethod
    def validate_production_security(cls):
        """
        Validate critical security constraints when running in production mode.
        Raises ValueError if insecure default keys or debug mode are detected.
        """
        if cls.is_production():
            if cls.DEBUG:
                raise ValueError(
                    "Production Security Error: DEBUG mode must be disabled in production."
                )
            secret = (cls.SECRET_KEY or "").strip()
            if not secret or secret in INSECURE_DEFAULT_SECRET_KEYS or len(secret) < 16:
                raise ValueError(
                    "Production Security Error: A strong, unique SECRET_KEY (minimum 16 characters) "
                    "must be provided via environment variables in production mode. "
                    "Default or placeholder secrets are strictly prohibited."
                )

    # Source code retention policy
    STORE_SOURCE_CODE = os.getenv("STORE_SOURCE_CODE", "true").lower() in ("true", "1", "yes")

    # Static analysis thresholds
    MAX_LINE_LENGTH = int(os.getenv("MAX_LINE_LENGTH", 100))
    MAX_FUNCTION_LINES = int(os.getenv("MAX_FUNCTION_LINES", 50))
    MAX_COMPLEXITY_THRESHOLD = int(os.getenv("MAX_COMPLEXITY_THRESHOLD", 10))

    # Quality scoring deductions by severity
    PENALTIES = {
        "critical": 20,
        "high": 10,
        "medium": 5,
        "low": 2,
        "info": 0
    }

class TestingConfig(Config):
    """Configuration for automated test execution."""
    TESTING = True
    SQLALCHEMY_DATABASE_URI = os.getenv("TEST_DATABASE_URL", "sqlite:///:memory:")
    SQLALCHEMY_ENGINE_OPTIONS = {}
    SECRET_KEY = "test-secret-key"
    SESSION_COOKIE_SECURE = False
    WTF_CSRF_ENABLED = False
