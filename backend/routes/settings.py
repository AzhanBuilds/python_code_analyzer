from flask import Blueprint, request, jsonify, session, g
from sqlalchemy.exc import OperationalError, IntegrityError, SQLAlchemyError
from backend.database import db
from backend.models.user import User
from backend.models.user_preference import UserPreference
from backend.routes.auth import login_required

settings_bp = Blueprint("settings", __name__)

def _get_or_create_user_preferences(user_id: int) -> UserPreference:
    """Retrieve existing user preferences or create and persist default record."""
    pref = UserPreference.query.filter_by(user_id=user_id).first()
    if not pref:
        pref = UserPreference(user_id=user_id)
        db.session.add(pref)
        db.session.commit()
    return pref

# ==================== Profile & Combined Settings ====================

@settings_bp.route("/settings", methods=["GET"], strict_slashes=False)
@login_required
def get_settings():
    """
    GET /api/settings
    Retrieve authenticated user profile and preference settings.
    """
    try:
        user = g.current_user
        pref = _get_or_create_user_preferences(user.id)

        return jsonify({
            "status": "success",
            "user": user.to_dict(),
            "preferences": pref.to_dict()
        }), 200
    except OperationalError:
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except Exception as e:
        return jsonify({
            "status": "error",
            "error": "Failed to retrieve user settings."
        }), 500

@settings_bp.route("/settings/profile", methods=["PUT"], strict_slashes=False)
@login_required
def update_profile():
    """
    PUT /api/settings/profile
    Update display name of the authenticated user.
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

    display_name = data.get("display_name")
    if display_name is None:
        return jsonify({
            "status": "error",
            "error": "Display name is required."
        }), 400

    is_valid, error_msg = User.validate_display_name(display_name)
    if not is_valid:
        return jsonify({
            "status": "error",
            "error": error_msg
        }), 400

    user = g.current_user
    user.display_name = display_name.strip()

    try:
        db.session.commit()
        return jsonify({
            "status": "success",
            "message": "Profile updated successfully.",
            "user": user.to_dict()
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except Exception as e:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to update profile information."
        }), 500

# ==================== Security & Password ====================

@settings_bp.route("/settings/password", methods=["PUT"], strict_slashes=False)
@login_required
def change_password():
    """
    PUT /api/settings/password
    Change authenticated user password with current password verification.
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

    current_password = data.get("current_password")
    new_password = data.get("new_password")
    confirm_password = data.get("confirm_password")

    # Validate presence of required fields
    if not current_password:
        return jsonify({
            "status": "error",
            "error": "Current password is required."
        }), 400

    if not new_password:
        return jsonify({
            "status": "error",
            "error": "New password is required."
        }), 400

    if not confirm_password:
        return jsonify({
            "status": "error",
            "error": "Password confirmation is required."
        }), 400

    user = g.current_user

    # Verify current password
    if not user.check_password(current_password):
        return jsonify({
            "status": "error",
            "error": "Incorrect current password. Please verify and try again."
        }), 400

    # Ensure new password matches confirmation
    if new_password != confirm_password:
        return jsonify({
            "status": "error",
            "error": "New password and confirmation do not match."
        }), 400

    # Ensure new password is not identical to current password
    if current_password == new_password:
        return jsonify({
            "status": "error",
            "error": "New password cannot be the same as your current password."
        }), 400

    # Validate new password strength
    is_valid, error_msg = User.validate_password(new_password)
    if not is_valid:
        return jsonify({
            "status": "error",
            "error": error_msg
        }), 400

    try:
        user.set_password(new_password)
        db.session.commit()
        return jsonify({
            "status": "success",
            "message": "Password changed successfully."
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except Exception as e:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to update password."
        }), 500

# ==================== User Preferences ====================

@settings_bp.route("/settings/preferences", methods=["GET"], strict_slashes=False)
@login_required
def get_preferences():
    """
    GET /api/settings/preferences
    Retrieve theme, Monaco editor, and analysis preferences for authenticated user.
    """
    try:
        pref = _get_or_create_user_preferences(g.current_user.id)
        return jsonify({
            "status": "success",
            "preferences": pref.to_dict()
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database error occurred while retrieving user preferences."
        }), 500
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to retrieve user preferences."
        }), 500

@settings_bp.route("/settings/preferences", methods=["PUT"], strict_slashes=False)
@login_required
def update_preferences():
    """
    PUT /api/settings/preferences
    Update theme, Monaco editor, and analysis preferences for authenticated user.
    """
    if not request.is_json:
        return jsonify({
            "status": "error",
            "error": "Invalid request. Content-Type must be application/json."
        }), 400

    data = request.get_json(silent=True)
    is_valid, error_msg, cleaned = UserPreference.validate_preferences(data)
    if not is_valid:
        return jsonify({
            "status": "error",
            "error": error_msg
        }), 400

    try:
        pref = _get_or_create_user_preferences(g.current_user.id)

        # Apply cleaned preference values
        for key, value in cleaned.items():
            setattr(pref, key, value)

        db.session.commit()

        return jsonify({
            "status": "success",
            "message": "Preferences saved successfully.",
            "preferences": pref.to_dict()
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except SQLAlchemyError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database error occurred while updating preferences."
        }), 500
    except Exception:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to update preferences."
        }), 500

# ==================== Account Management ====================

@settings_bp.route("/settings/account", methods=["DELETE"], strict_slashes=False)
@login_required
def delete_account():
    """
    DELETE /api/settings/account
    Delete authenticated user account and all associated data with password confirmation.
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

    password = data.get("password")
    if not password:
        return jsonify({
            "status": "error",
            "error": "Password confirmation is required to delete your account."
        }), 400

    user = g.current_user

    # Verify password before destructive operation
    if not user.check_password(password):
        return jsonify({
            "status": "error",
            "error": "Incorrect password. Please try again."
        }), 400

    try:
        user_id = user.id
        db.session.delete(user)
        db.session.commit()
        session.clear()

        return jsonify({
            "status": "success",
            "message": f"Account {user_id} and all associated data deleted successfully."
        }), 200
    except OperationalError:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Database service is temporarily unavailable. Please try again shortly."
        }), 503
    except Exception as e:
        db.session.rollback()
        return jsonify({
            "status": "error",
            "error": "Failed to delete account."
        }), 500

