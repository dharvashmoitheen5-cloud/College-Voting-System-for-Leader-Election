"""
Secret-ballot student voting API routes (/api/voting).
"""
from flask import Blueprint, request, session, jsonify
from database.db import get_collections
from services.election_service import (
    is_election_open_now,
    is_post_eligible_for_shift,
    serialize_election,
)
from services.voting_service import cast_vote
from utils.decorators import role_required, parse_object_id

voting_api_bp = Blueprint("voting_api", __name__, url_prefix="/api/voting")


@voting_api_bp.route("/elections/<election_id>", methods=["GET"])
@role_required("student")
def get_ballot(election_id):
    """Return eligible posts and active candidates for an open election."""
    if session.get("must_change_password"):
        return jsonify({"error": "Password change required.", "code": "MUST_CHANGE_PASSWORD"}), 403

    election_oid = parse_object_id(election_id)
    if not election_oid:
        return jsonify({"error": "Election not found."}), 404

    cols = get_collections()
    election = cols["elections"].find_one({"_id": election_oid})
    if not election or election.get("status") == "draft":
        return jsonify({"error": "Election not found."}), 404

    if not is_election_open_now(election):
        return jsonify({"error": "Voting is currently closed for this election."}), 403

    user_oid = parse_object_id(session["user_id"])
    student_doc = cols["users"].find_one({"_id": user_oid})
    if not student_doc or not student_doc.get("is_active", True):
        return jsonify({"error": "Active student account required."}), 403
    student_shift = student_doc.get("shift", 1)

    voter_docs = list(
        cols["voter_status"].find({"user_id": user_oid}, {"post_id": 1, "election_id": 1})
    )
    voted_post_ids = {doc["post_id"] for doc in voter_docs if doc.get("post_id")}

    all_posts = list(cols["posts"].find({"election_id": election_oid}))
    posts = [p for p in all_posts if is_post_eligible_for_shift(p, student_shift)]
    has_voted_in_election = any(
        doc.get("election_id") == election_oid for doc in voter_docs
    ) or any(p["_id"] in voted_post_ids for p in all_posts)

    post_sections = []
    for post in posts:
        candidates = list(
            cols["candidates"].find(
                {
                    "election_id": election_oid,
                    "post_id": post["_id"],
                    "is_active": True,
                }
            )
        )
        post_sections.append(
            {
                "id": str(post["_id"]),
                "title": post["title"],
                "shift_assignment": post.get("shift_assignment", "both"),
                "already_voted": post["_id"] in voted_post_ids,
                "candidates": [
                    {
                        "id": str(c["_id"]),
                        "name": c["name"],
                        "department": c.get("department", ""),
                        "year": c.get("year", ""),
                        "manifesto": c.get("manifesto", ""),
                        "photo": c.get("photo", ""),
                    }
                    for c in candidates
                ],
            }
        )

    return jsonify(
        {
            "election": serialize_election(election),
            "student_shift": student_shift,
            "has_voted_in_election": has_voted_in_election,
            "posts": post_sections,
        }
    ), 200


@voting_api_bp.route("/vote/<post_id>", methods=["POST"])
@role_required("student")
def submit_vote(post_id):
    """Submit a single secret-ballot vote for a post using session student identity."""
    if session.get("must_change_password"):
        return jsonify({"error": "Password change required.", "code": "MUST_CHANGE_PASSWORD"}), 403

    data = request.get_json(silent=True) or request.form
    candidate_id = data.get("candidate_id", "")

    # Student identity ALWAYS comes from server-side session
    ok, msg = cast_vote(session["user_id"], post_id, candidate_id)
    if not ok:
        status_code = 409 if "already cast" in msg.lower() else 400
        if "not eligible" in msg.lower() or "not currently open" in msg.lower():
            status_code = 403
        return jsonify({"error": msg}), status_code

    return jsonify({"message": msg, "success": True}), 201
