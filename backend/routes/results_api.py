"""
Election results, rechecking, archives, and CSV export API routes (/api/results).
"""
import csv
import io
from flask import Blueprint, request, session, jsonify, Response
from database.db import get_collections
from services.auth_service import log_audit
from services.election_service import adjust_candidate_votes, get_election_results
from utils.decorators import role_required, parse_object_id, serialize_dt

results_api_bp = Blueprint("results_api", __name__, url_prefix="/api/results")


def _clean_result_payload(data):
    return {
        "election": data["election"],
        "total_students": data["total_students"],
        "unique_voters": data["unique_voters"],
        "total_votes_cast": data["total_votes_cast"],
        "turnout_pct": data["turnout_pct"],
        "shift_stats": data["shift_stats"],
        "posts": data["posts"],
    }


@results_api_bp.route("/student/<election_id>", methods=["GET"])
@role_required("student")
def student_results(election_id):
    """Return election results to students ONLY after status is 'published'."""
    if session.get("must_change_password"):
        return jsonify({"error": "Password change required.", "code": "MUST_CHANGE_PASSWORD"}), 403

    election_oid = parse_object_id(election_id)
    if not election_oid:
        return jsonify({"error": "Election not found."}), 404

    cols = get_collections()
    election = cols["elections"].find_one({"_id": election_oid})
    if not election:
        return jsonify({"error": "Election not found."}), 404

    if election.get("status") != "published":
        return jsonify({"error": "Results are not published yet."}), 403

    result_data = get_election_results(election_id)
    return jsonify(_clean_result_payload(result_data)), 200


@results_api_bp.route("/admin/<election_id>", methods=["GET"])
@role_required("admin")
def admin_results(election_id):
    """Return live or final election results, shift analytics, and historical archives."""
    data = get_election_results(election_id)
    if not data:
        return jsonify({"error": "Election not found."}), 404

    cols = get_collections()
    archives_cursor = (
        cols["election_archives"]
        .find({"election_id": data["raw_election"]["_id"]})
        .sort("archived_at", -1)
    )
    archives = []
    for arc in archives_cursor:
        archives.append(
            {
                "id": str(arc["_id"]),
                "election_id": str(arc["election_id"]),
                "voting_round": arc.get("voting_round", 1),
                "previous_status": arc.get("previous_status", ""),
                "archived_votes_count": arc.get("archived_votes_count", 0),
                "archived_voters_count": arc.get("archived_voters_count", 0),
                "posts_snapshot": arc.get("posts_snapshot", []),
                "archived_at": serialize_dt(arc.get("archived_at")),
            }
        )

    payload = _clean_result_payload(data)
    payload["archives"] = archives
    return jsonify(payload), 200


@results_api_bp.route("/admin/<election_id>/adjust", methods=["POST"])
@role_required("admin")
def recheck_adjust(election_id):
    """Adjust/correct a candidate's vote count during closed or rechecking status."""
    data = request.get_json(silent=True) or request.form
    post_id = data.get("post_id", "")
    candidate_id = data.get("candidate_id", "")
    reason = data.get("reason", "")

    try:
        new_count = int(data.get("new_count", -1))
    except (TypeError, ValueError):
        return jsonify({"error": "Vote count must be a valid integer."}), 400

    ok, msg = adjust_candidate_votes(
        election_id, post_id, candidate_id, new_count, reason, session["user_id"]
    )
    if not ok:
        return jsonify({"error": msg}), 400
    return jsonify({"message": msg}), 200


@results_api_bp.route("/admin/<election_id>/csv", methods=["GET"])
@role_required("admin")
def export_results_csv(election_id):
    """Download election results as a CSV file."""
    data = get_election_results(election_id)
    if not data:
        return jsonify({"error": "Election not found."}), 404

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Post", "Candidate", "Department", "Year", "Votes", "Percentage", "Status"])

    for post in data["posts"]:
        for c in post["candidates"]:
            status_label = (
                "Tie"
                if (c["is_winner"] and post["is_tie"])
                else ("Winner" if c["is_winner"] else "")
            )
            writer.writerow(
                [
                    post["post_title"],
                    c["name"],
                    c["department"],
                    c["year"],
                    c["votes"],
                    f"{c['percentage']}%",
                    status_label,
                ]
            )

    log_audit(session["user_id"], "admin", "export_results_csv", "election", election_id)
    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename=results_{election_id}.csv"},
    )


@results_api_bp.route("/student/<election_id>/csv", methods=["GET"])
@role_required("student")
def export_student_results_csv(election_id):
    """Allow students to download CSV of published election results."""
    data = get_election_results(election_id)
    if not data:
        return jsonify({"error": "Election not found."}), 404
    if data["election"]["status"] != "published":
        return jsonify({"error": "Results are not published yet."}), 403

    output = io.StringIO()
    writer = csv.writer(output)
    writer.writerow(["Post", "Candidate", "Department", "Year", "Votes", "Percentage", "Status"])

    for post in data["posts"]:
        for c in post["candidates"]:
            status_label = (
                "Tie"
                if (c["is_winner"] and post["is_tie"])
                else ("Winner" if c["is_winner"] else "")
            )
            writer.writerow(
                [
                    post["post_title"],
                    c["name"],
                    c["department"],
                    c["year"],
                    c["votes"],
                    f"{c['percentage']}%",
                    status_label,
                ]
            )

    return Response(
        output.getvalue(),
        mimetype="text/csv",
        headers={"Content-Disposition": f"attachment; filename=published_results_{election_id}.csv"},
    )
