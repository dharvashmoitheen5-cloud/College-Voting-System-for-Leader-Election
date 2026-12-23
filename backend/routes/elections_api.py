"""
Admin election management API routes (/api/elections).
"""
from flask import Blueprint, request, session, jsonify
from database.db import get_collections
from services.election_service import (
    SHIFT_LABELS,
    create_election,
    delete_draft_election,
    parse_ist_datetime,
    reopen_and_clear_election,
    seed_default_posts,
    serialize_election,
    transition_election_status,
    update_election,
)
from utils.decorators import role_required

elections_api_bp = Blueprint("elections_api", __name__, url_prefix="/api/elections")


@elections_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_elections():
    """List all elections with their posts, candidate counts, and archive counts."""
    cols = get_collections()
    elections = []
    for e in cols["elections"].find():
        posts = list(cols["posts"].find({"election_id": e["_id"]}))
        serialized_posts = []
        for p in posts:
            sa = p.get("shift_assignment", "both")
            serialized_posts.append(
                {
                    "id": str(p["_id"]),
                    "election_id": str(p["election_id"]),
                    "title": p["title"],
                    "shift_assignment": sa,
                    "shift_label": SHIFT_LABELS.get(sa, "Both Shifts"),
                    "is_active": p.get("is_active", True),
                    "vote_count": cols["votes"].count_documents({"post_id": p["_id"]}),
                    "candidate_count": cols["candidates"].count_documents({"post_id": p["_id"]}),
                }
            )
        item = serialize_election(e)
        item["posts"] = serialized_posts
        item["archives_count"] = cols["election_archives"].count_documents({"election_id": e["_id"]})
        elections.append(item)

    return jsonify({"elections": elections}), 200


@elections_api_bp.route("", methods=["POST"])
@role_required("admin")
def create_election_route():
    """Create a new election in draft status and optionally seed the 8 standard posts."""
    data = request.get_json(silent=True) or request.form
    try:
        shift_val = int(data.get("shift", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Shift must be 1 or 2."}), 400

    start_dt = parse_ist_datetime(data.get("start_time"))
    end_dt = parse_ist_datetime(data.get("end_time"))
    election_id, err = create_election(
        data.get("title"),
        data.get("description"),
        shift_val,
        start_dt,
        end_dt,
        session["user_id"],
    )
    if err:
        return jsonify({"error": err}), 400

    seed_posts_flag = data.get("seed_posts")
    if seed_posts_flag in (True, "1", "true", 1):
        seed_default_posts(election_id, session["user_id"])

    created = get_collections()["elections"].find_one({"_id": election_id})
    return jsonify(
        {
            "message": "Election created in draft status.",
            "election": serialize_election(created),
        }
    ), 201


@elections_api_bp.route("/<election_id>", methods=["PUT"])
@role_required("admin")
def edit_election_route(election_id):
    """Edit an election's title, description, shift, and schedule."""
    data = request.get_json(silent=True) or request.form
    try:
        shift_val = int(data.get("shift", 1))
    except (TypeError, ValueError):
        return jsonify({"error": "Shift must be 1 or 2."}), 400

    start_dt = parse_ist_datetime(data.get("start_time"))
    end_dt = parse_ist_datetime(data.get("end_time"))
    ok, msg = update_election(
        election_id,
        data.get("title"),
        data.get("description"),
        shift_val,
        start_dt,
        end_dt,
        session["user_id"],
    )
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code

    return jsonify({"message": msg}), 200


@elections_api_bp.route("/<election_id>", methods=["DELETE"])
@role_required("admin")
def delete_election_route(election_id):
    """Delete a draft election and its posts/candidates."""
    ok, msg = delete_draft_election(election_id, session["user_id"])
    if not ok:
        return jsonify({"error": msg}), 400
    return jsonify({"message": msg}), 200


@elections_api_bp.route("/<election_id>/status", methods=["POST", "PATCH"])
@role_required("admin")
def change_status_route(election_id):
    """Advance an election through draft -> open -> closed -> rechecking -> published."""
    data = request.get_json(silent=True) or request.form
    next_status = data.get("status", "")
    ok, msg = transition_election_status(election_id, next_status, session["user_id"])
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg, "status": next_status}), 200


@elections_api_bp.route("/<election_id>/reopen", methods=["POST"])
@role_required("admin")
def reopen_election_route(election_id):
    """Archive current results, clear active session votes, and reopen voting for a new round."""
    data = request.get_json(silent=True) or request.form
    new_end_dt = parse_ist_datetime(data.get("end_time"))
    ok, msg = reopen_and_clear_election(election_id, session["user_id"], new_end_dt)
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg}), 200
