"""
Voting position management API routes (/api/posts).
"""
from flask import Blueprint, request, session, jsonify
from database.db import get_collections
from services.election_service import (
    DEFAULT_POSTS,
    SHIFT_LABELS,
    create_post,
    delete_post,
    seed_default_posts,
    toggle_post_active,
    update_post,
)
from utils.decorators import role_required, parse_object_id

posts_api_bp = Blueprint("posts_api", __name__, url_prefix="/api/posts")


@posts_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_posts():
    """List voting positions dynamically from MongoDB (optionally filtered by election_id)."""
    cols = get_collections()
    election_id_filter = request.args.get("election_id")
    query = {}
    if election_id_filter:
        e_oid = parse_object_id(election_id_filter)
        if not e_oid:
            return jsonify({"error": "Invalid election_id."}), 400
        query["election_id"] = e_oid

    election_map = {e["_id"]: e for e in cols["elections"].find()}
    posts = []
    for p in cols["posts"].find(query):
        e = election_map.get(p["election_id"])
        sa = p.get("shift_assignment", "both")
        posts.append(
            {
                "id": str(p["_id"]),
                "election_id": str(p["election_id"]),
                "election_title": e["title"] if e else "Unknown",
                "election_shift": e.get("shift", 1) if e else 1,
                "title": p["title"],
                "shift_assignment": sa,
                "shift_label": SHIFT_LABELS.get(sa, "Both Shifts"),
                "is_active": p.get("is_active", True),
                "vote_count": cols["votes"].count_documents({"post_id": p["_id"]}),
                "candidate_count": cols["candidates"].count_documents({"post_id": p["_id"]}),
            }
        )

    return jsonify({"posts": posts, "default_posts": DEFAULT_POSTS}), 200


@posts_api_bp.route("", methods=["POST"])
@role_required("admin")
def create_post_route():
    """Create a dynamic voting position with shift assignment."""
    data = request.get_json(silent=True) or request.form
    post_id, err = create_post(
        data.get("election_id"),
        data.get("title"),
        data.get("shift_assignment", "both"),
        session["user_id"],
    )
    if err:
        return jsonify({"error": err}), 400
    return jsonify({"message": "Position added successfully.", "id": str(post_id)}), 201


@posts_api_bp.route("/seed", methods=["POST"])
@role_required("admin")
def seed_posts_route():
    """Seed the 8 standard voting positions for an election if missing."""
    data = request.get_json(silent=True) or request.form
    election_oid = parse_object_id(data.get("election_id"))
    if not election_oid or not get_collections()["elections"].find_one({"_id": election_oid}):
        return jsonify({"error": "Please select a valid election."}), 400

    added = seed_default_posts(election_oid, session["user_id"])
    return jsonify(
        {
            "message": f"Added {added} standard post(s) to the election.",
            "added": added,
        }
    ), 200


@posts_api_bp.route("/<post_id>", methods=["PUT"])
@role_required("admin")
def edit_post_route(post_id):
    """Update a voting position's title and shift assignment."""
    data = request.get_json(silent=True) or request.form
    ok, msg = update_post(
        post_id,
        data.get("title"),
        data.get("shift_assignment", "both"),
        session["user_id"],
    )
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg}), 200


@posts_api_bp.route("/<post_id>/toggle", methods=["PATCH", "POST"])
@role_required("admin")
def toggle_post_route(post_id):
    """Enable or disable a voting position."""
    ok, msg = toggle_post_active(post_id, session["user_id"])
    if not ok:
        return jsonify({"error": msg}), 404
    return jsonify({"message": msg}), 200


@posts_api_bp.route("/<post_id>", methods=["DELETE"])
@role_required("admin")
def delete_post_route(post_id):
    """Delete a voting position only if no votes have been recorded for it."""
    ok, msg = delete_post(post_id, session["user_id"])
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg}), 200
