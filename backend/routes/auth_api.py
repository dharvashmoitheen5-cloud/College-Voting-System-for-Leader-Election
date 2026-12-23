"""
Authentication and public overview REST API routes (/api/auth).
"""
from flask import Blueprint, request, session, jsonify
from flask_wtf.csrf import generate_csrf
from database.db import get_collections
from services.auth_service import (
    authenticate_user,
    change_user_password,
    log_audit,
    serialize_user,
)
from services.election_service import is_election_open_now, serialize_election
from utils.decorators import login_required, parse_object_id

auth_api_bp = Blueprint("auth_api", __name__, url_prefix="/api/auth")


@auth_api_bp.route("/csrf-token", methods=["GET"])
def get_csrf_token():
    """Return a CSRF token bound to the current session."""
    return jsonify({"csrf_token": generate_csrf()}), 200


@auth_api_bp.route("/public-overview", methods=["GET"])
def public_overview():
    """Return public active and published election summaries for the Home page."""
    cols = get_collections()
    open_elections = list(cols["elections"].find({"status": "open"}))
    active_elections = [
        serialize_election(e) for e in open_elections if is_election_open_now(e)
    ]
    published_elections = [
        serialize_election(e) for e in cols["elections"].find({"status": "published"})
    ]
    return jsonify(
        {
            "active_elections": active_elections,
            "published_elections": published_elections,
        }
    ), 200


@auth_api_bp.route("/login", methods=["POST"])
def login():
    """Authenticate a student or admin and issue a secure server-signed session."""
    data = request.get_json(silent=True)
    if data is None:
        data = request.form

    roll_no = data.get("roll_no", "")
    password = data.get("password", "")
    user, error = authenticate_user(roll_no, password)
    if error:
        status_code = 423 if "locked" in error.lower() else (403 if "deactivated" in error.lower() else 401)
        return jsonify({"error": error}), status_code

    session.clear()
    session.permanent = True
    session["user_id"] = str(user["_id"])
    session["roll_no"] = user["roll_no"]
    session["name"] = user["name"]
    session["role"] = user["role"]
    session["shift"] = user.get("shift", 1)
    session["must_change_password"] = user.get("must_change_password", False)

    return jsonify(
        {
            "message": f"Welcome, {user['name']}.",
            "user": serialize_user(user),
            "must_change_password": session["must_change_password"],
            "csrf_token": generate_csrf(),
        }
    ), 200


@auth_api_bp.route("/logout", methods=["POST"])
def logout():
    """Clear the user session and return a fresh CSRF token."""
    if "user_id" in session:
        log_audit(
            session.get("user_id"),
            session.get("role", "unknown"),
            "logout",
            "user",
            session.get("user_id"),
        )
    session.clear()
    return jsonify(
        {
            "message": "You have been logged out.",
            "csrf_token": generate_csrf(),
        }
    ), 200


@auth_api_bp.route("/me", methods=["GET"])
def me():
    """Return the currently authenticated user profile or null."""
    if "user_id" not in session:
        return jsonify({"authenticated": False, "user": None, "csrf_token": generate_csrf()}), 200

    cols = get_collections()
    user_oid = parse_object_id(session.get("user_id"))
    user = cols["users"].find_one({"_id": user_oid}) if user_oid else None
    if not user or not user.get("is_active", True):
        session.clear()
        return jsonify({"authenticated": False, "user": None, "csrf_token": generate_csrf()}), 200

    # Keep session in sync with DB state
    session["role"] = user["role"]
    session["shift"] = user.get("shift", 1)
    session["must_change_password"] = user.get("must_change_password", False)
    session["name"] = user.get("name", "")
    session["roll_no"] = user.get("roll_no", "")

    return jsonify(
        {
            "authenticated": True,
            "user": serialize_user(user),
            "csrf_token": generate_csrf(),
        }
    ), 200


@auth_api_bp.route("/change-password", methods=["POST"])
@login_required
def change_password():
    """Update the authenticated user's password (required on first login)."""
    data = request.get_json(silent=True)
    if data is None:
        data = request.form

    current_pw = data.get("current_password", "")
    new_pw = data.get("new_password", "")
    confirm_pw = data.get("confirm_password", "")

    ok, msg = change_user_password(session["user_id"], current_pw, new_pw, confirm_pw)
    if not ok:
        return jsonify({"error": msg}), 400

    session["must_change_password"] = False
    cols = get_collections()
    user_oid = parse_object_id(session["user_id"])
    user = cols["users"].find_one({"_id": user_oid})

    return jsonify(
        {
            "message": msg,
            "user": serialize_user(user),
        }
    ), 200
