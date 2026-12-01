from datetime import datetime, timezone
from functools import wraps
import logging
from flask import Blueprint, request, jsonify, session, g, current_app
from sqlalchemy.exc import OperationalError
from backend.database import db
from backend.models.user import User
from backend.models.password_reset_token import PasswordResetToken
from backend.services.email_service import send_password_reset_email
from backend.services.rate_limiter import password_reset_rate_limiter, auth_rate_limiter

logger = logging.getLogger(__name__)

auth_bp = Blueprint("auth", __name__)

def login_required(f):
    """Decorator to enforce session authentication on protected endpoints."""
    @wraps(f)
    def decorated_function(*args, **kwargs):
        user_id = session.get("user_id")
        if not user_id:
            return jsonify({
                "status": "error",
                "error": "Authentication required. Please log in."
            }), 401

        user = db.session.get(User, user_id)
        if not user:
            session.clear()
            return jsonify({
                "status": "error",
                "error": "Session invalid or expired. Please log in again."
            }), 401

        g.current_user = user
        return f(*args, **kwargs)
    return decorated_function

@auth_bp.route("/auth/register", methods=["POST"], strict_slashes=False)
def register():
    """Register a new user account with validated credentials."""
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Invalid request. Content-Type must be application/json."
        }), 400

    # Rate limit registration attempts per IP
    client_ip = _get_client_ip()
    max_reg = int(current_app.config.get("AUTH_REGISTER_RATE_LIMIT_MAX", 10))
    window_reg = int(current_app.config.get("AUTH_REGISTER_RATE_LIMIT_WINDOW", 300))
    allowed, retry_after = auth_rate_limiter.is_allowed(
        f"register:ip:{client_ip}",
        max_reg,
        window_reg,
    )
    if not allowed:
        response = jsonify({
            "status": "error",
            "error": "Too many registration attempts. Please try again later."
        })
        response.status_code = 429
        response.headers["Retry-After"] = str(retry_after)
        return response

    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Request body must be a valid JSON object."
        }), 400

    email = data.get("email")
    display_name = data.get("display_name")
    password = data.get("password")

    # Check for missing required fields
    missing_fields = []
    if not email:
        missing_fields.append("email")
    if not display_name:
        missing_fields.append("display_name")
    if not password:
        missing_fields.append("password")

    if missing_fields:
        return jsonify({
            "status": "error",
            "error": f"Missing required fields: {', '.join(missing_fields)}."
        }), 400

    # Validate fields format and constraints
    is_valid_email, email_err = User.validate_email(email)
    if not is_valid_email:
        return jsonify({"status": "error", "error": email_err}), 400

    is_valid_name, name_err = User.validate_display_name(display_name)
    if not is_valid_name:
        return jsonify({"status": "error", "error": name_err}), 400

    is_valid_pwd, pwd_err = User.validate_password(password)
    if not is_valid_pwd:
        return jsonify({"status": "error", "error": pwd_err}), 400

    clean_email = email.strip().lower()

    try:
        # Check for duplicate email
        existing_user = User.query.filter_by(email=clean_email).first()
        if existing_user:
            return jsonify({
                "status": "error",
                "error": "An account with this email address already exists."
            }), 409

        user = User(
            email=clean_email,
            display_name=display_name.strip()
        )
        user.set_password(password)
        db.session.add(user)
        db.session.commit()

        # Automatically log in the user upon successful registration
        session.clear()
        session["user_id"] = user.id
        session.permanent = True

        return jsonify({
            "status": "success",
            "message": "User registered successfully.",
            "user": user.to_dict()
        }), 201
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database connection failed. PostgreSQL is not running or unreachable on port 5432. Please start PostgreSQL or configure DATABASE_URL."
        }), 503
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to create user account due to a database error."
        }), 500

@auth_bp.route("/auth/login", methods=["POST"], strict_slashes=False)
def login():
    """Authenticate existing user credentials and establish session."""
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Invalid request. Content-Type must be application/json."
        }), 400

    # Rate limit login attempts per IP
    client_ip = _get_client_ip()
    max_login = int(current_app.config.get("AUTH_LOGIN_RATE_LIMIT_MAX", 10))
    window_login = int(current_app.config.get("AUTH_LOGIN_RATE_LIMIT_WINDOW", 60))
    allowed, retry_after = auth_rate_limiter.is_allowed(
        f"login:ip:{client_ip}",
        max_login,
        window_login,
    )
    if not allowed:
        response = jsonify({
            "status": "error",
            "error": "Too many login attempts. Please try again later."
        })
        response.status_code = 429
        response.headers["Retry-After"] = str(retry_after)
        return response

    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Request body must be a valid JSON object."
        }), 400

    email = data.get("email")
    password = data.get("password")

    if not email or not password:
        return jsonify({
            "status": "error",
            "error": "Email and password are both required."
        }), 400

    try:
        clean_email = str(email).strip().lower()
        user = User.query.filter_by(email=clean_email).first()

        if not user or not user.check_password(str(password)):
            # Safe generic error message to prevent account enumeration
            return jsonify({
                "status": "error",
                "error": "Invalid email or password."
            }), 401

        session.clear()
        session["user_id"] = user.id
        session.permanent = True

        return jsonify({
            "status": "success",
            "message": "Logged in successfully.",
            "user": user.to_dict()
        }), 200
    except OperationalError:
        return jsonify({
            "status": "error",
            "error": "Database connection failed. PostgreSQL is not running or unreachable on port 5432."
        }), 503

@auth_bp.route("/auth/logout", methods=["POST"], strict_slashes=False)
def logout():
    """Clear session and log out the user."""
    session.clear()
    return jsonify({
        "status": "success",
        "message": "Logged out successfully."
    }), 200

@auth_bp.route("/auth/me", methods=["GET"], strict_slashes=False)
@login_required
def get_current_user():
    """Retrieve details of the currently authenticated user."""
    return jsonify({
        "status": "success",
        "user": g.current_user.to_dict()
    }), 200


def _get_client_ip() -> str:
    """
    Return the verified client IP address.
    Relies on Werkzeug ProxyFix (configured conservatively via TRUSTED_PROXY_COUNT)
    rather than trusting raw client-supplied X-Forwarded-For headers.
    """
    return request.remote_addr or "unknown"


@auth_bp.route("/auth/forgot-password", methods=["POST"], strict_slashes=False)
def forgot_password():
    """
    Request a password reset email.

    Always returns a generic success response for valid email inputs so account
    existence is never disclosed. Rate limited per IP and email address.
    """
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Invalid request. Content-Type must be application/json."
        }), 400

    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Request body must be a valid JSON object."
        }), 400

    email = data.get("email")
    is_valid_email, email_err = User.validate_email(email)
    if not is_valid_email:
        return jsonify({"status": "error", "error": email_err}), 400

    clean_email = email.strip().lower()
    client_ip = _get_client_ip()

    max_requests = int(current_app.config.get("PASSWORD_RESET_RATE_LIMIT_MAX_REQUESTS", 5))
    window_seconds = int(current_app.config.get("PASSWORD_RESET_RATE_LIMIT_WINDOW_SECONDS", 900))

    ip_allowed, ip_retry = password_reset_rate_limiter.is_allowed(
        f"forgot_password:ip:{client_ip}",
        max_requests,
        window_seconds,
    )
    email_allowed, email_retry = password_reset_rate_limiter.is_allowed(
        f"forgot_password:email:{clean_email}",
        max_requests,
        window_seconds,
    )

    if not ip_allowed or not email_allowed:
        retry_after = max(ip_retry, email_retry)
        response = jsonify({
            "status": "error",
            "error": "Too many password reset requests. Please try again later."
        })
        response.status_code = 429
        response.headers["Retry-After"] = str(retry_after)
        return response

    expiry_minutes = int(current_app.config.get("PASSWORD_RESET_TOKEN_EXPIRY_MINUTES", 15))
    generic_message = (
        f"If an account with that email exists, a password reset link has been sent. "
        f"The link will expire in {expiry_minutes} minutes."
    )

    try:
        user = User.query.filter_by(email=clean_email).first()
        if user:
            _, raw_token = PasswordResetToken.create_for_user(
                user.id,
                expiry_minutes=expiry_minutes,
            )
            db.session.commit()

            frontend_url = current_app.config.get("FRONTEND_URL", "http://localhost:5173").rstrip("/")
            reset_link = f"{frontend_url}/reset-password?token={raw_token}"
            try:
                send_password_reset_email(
                    recipient_email=user.email,
                    reset_link=reset_link,
                    expiry_minutes=expiry_minutes,
                    display_name=user.display_name,
                )
            except Exception as mail_err:
                logger.warning("Failed to dispatch password reset email: %s", mail_err)

        return jsonify({
            "status": "success",
            "message": generic_message,
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database connection failed. Please try again later."
        }), 503
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Unable to process password reset request right now."
        }), 500


@auth_bp.route("/auth/reset-password", methods=["POST"], strict_slashes=False)
def reset_password():
    """Validate a single-use reset token and update the user's password."""
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Invalid request. Content-Type must be application/json."
        }), 400

    data = request.get_json()
    if not isinstance(data, dict):
        return jsonify({
            "status": "error",
            "error": "Request body must be a valid JSON object."
        }), 400

    token = data.get("token")
    new_password = data.get("new_password")
    confirm_password = data.get("confirm_password")

    if not token or not isinstance(token, str) or not token.strip():
        return jsonify({
            "status": "error",
            "error": "Reset token is required."
        }), 400

    if not new_password or not confirm_password:
        return jsonify({
            "status": "error",
            "error": "New password and confirmation password are both required."
        }), 400

    if new_password != confirm_password:
        return jsonify({
            "status": "error",
            "error": "Passwords do not match."
        }), 400

    is_valid_pwd, pwd_err = User.validate_password(new_password)
    if not is_valid_pwd:
        return jsonify({"status": "error", "error": pwd_err}), 400

    try:
        token_hash = PasswordResetToken.hash_token(token.strip())
        reset_token = PasswordResetToken.query.filter_by(token_hash=token_hash).first()

        if not reset_token or not reset_token.is_valid():
            return jsonify({
                "status": "error",
                "error": "This password reset link is invalid or has expired. Please request a new one."
            }), 400

        user = db.session.get(User, reset_token.user_id)
        if not user:
            return jsonify({
                "status": "error",
                "error": "This password reset link is invalid or has expired. Please request a new one."
            }), 400

        now = datetime.now(timezone.utc)
        user.set_password(new_password)
        reset_token.mark_used()

        # Invalidate any other unused reset tokens for this user
        PasswordResetToken.query.filter(
            PasswordResetToken.user_id == user.id,
            PasswordResetToken.used_at.is_(None),
        ).update({"used_at": now}, synchronize_session=False)

        db.session.commit()
        session.clear()

        return jsonify({
            "status": "success",
            "message": "Your password has been reset successfully. You can now sign in with your new password."
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database connection failed. Please try again later."
        }), 503
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to reset password due to a database error."
        }), 500
