"""
Administrator dashboard stats and admin account management API routes (/api/admins).
"""
from flask import Blueprint, request, session, jsonify
from database.db import get_collections
from services.auth_service import create_user, serialize_user, toggle_user_active
from services.election_service import (
    SHIFT_LABELS,
    is_election_open_now,
    serialize_election,
)
from utils.decorators import role_required, serialize_dt

admins_api_bp = Blueprint("admins_api", __name__, url_prefix="/api/admins")


@admins_api_bp.route("/dashboard", methods=["GET"])
@role_required("admin")
def admin_dashboard():
    """Return full admin dashboard summary statistics, shift stats, elections, positions, and recent logs."""
    cols = get_collections()
    total_students = cols["users"].count_documents({"role": "student", "is_active": True})
    all_students_count = cols["users"].count_documents({"role": "student"})
    total_admins = cols["users"].count_documents({"role": "admin", "is_active": True})
    total_candidates = cols["candidates"].count_documents({})
    active_candidates = cols["candidates"].count_documents({"is_active": True})
    total_votes = cols["votes"].count_documents({})
    total_voter_posts = cols["voter_status"].count_documents({})
    unique_voter_ids = cols["voter_status"].distinct("user_id")
    unique_voters = len(unique_voter_ids)
    turnout_pct = round((unique_voters / total_students) * 100, 1) if total_students > 0 else 0.0

    # Shift 1 & Shift 2 statistics
    shift_stats = {}
    for shift_num in (1, 2):
        s_students = cols["users"].count_documents(
            {"role": "student", "is_active": True, "shift": shift_num}
        )
        s_voted = (
            cols["users"].count_documents(
                {"_id": {"$in": unique_voter_ids}, "role": "student", "shift": shift_num}
            )
            if unique_voter_ids
            else 0
        )
        s_elections = cols["elections"].count_documents({"shift": shift_num})
        s_open = sum(
            1
            for e in cols["elections"].find({"shift": shift_num, "status": "open"})
            if is_election_open_now(e)
        )
        shift_stats[f"shift_{shift_num}"] = {
            "students": s_students,
            "voted": s_voted,
            "turnout_pct": round((s_voted / s_students) * 100, 1) if s_students > 0 else 0.0,
            "elections": s_elections,
            "open_elections": s_open,
        }

    elections = []
    election_map = {}
    open_count = 0
    status_counts = {"draft": 0, "open": 0, "closed": 0, "rechecking": 0, "published": 0}
    for e in cols["elections"].find():
        election_map[e["_id"]] = e
        st = e.get("status", "draft")
        if st in status_counts:
            status_counts[st] += 1
        if is_election_open_now(e):
            open_count += 1
        archives_count = cols["election_archives"].count_documents({"election_id": e["_id"]})
        serialized = serialize_election(e)
        serialized["archives_count"] = archives_count
        serialized["vote_count"] = 0
        elections.append(serialized)

    active_status = f"{open_count} Open" if open_count > 0 else "No Open Election"

    positions = []
    election_vote_totals = {}
    for p in cols["posts"].find():
        e = election_map.get(p["election_id"])
        sa = p.get("shift_assignment", "both")
        v_count = cols["votes"].count_documents({"post_id": p["_id"]})
        c_count = cols["candidates"].count_documents({"post_id": p["_id"]})
        eid_str = str(p["election_id"])
        election_vote_totals[eid_str] = election_vote_totals.get(eid_str, 0) + v_count
        positions.append(
            {
                "id": str(p["_id"]),
                "title": p["title"],
                "election_id": eid_str,
                "election_title": e["title"] if e else "Unknown",
                "shift_assignment": sa,
                "shift_label": SHIFT_LABELS.get(sa, "Both Shifts"),
                "is_active": p.get("is_active", True),
                "vote_count": v_count,
                "candidate_count": c_count,
            }
        )

    for e_item in elections:
        e_item["vote_count"] = election_vote_totals.get(e_item["id"], 0)

    recent_logs = []
    for entry in cols["audit_logs"].find().sort("created_at", -1).limit(8):
        recent_logs.append(
            {
                "id": str(entry["_id"]),
                "actor_id": str(entry["actor_id"]) if entry.get("actor_id") else "System",
                "actor_role": entry.get("actor_role", ""),
                "action": entry.get("action", ""),
                "target_type": entry.get("target_type", ""),
                "target_id": entry.get("target_id", ""),
                "created_at": serialize_dt(entry.get("created_at")),
            }
        )

    return jsonify(
        {
            "stats": {
                "total_students": total_students,
                "all_students": all_students_count,
                "total_admins": total_admins,
                "active_elections": open_count,
                "total_elections": len(elections),
                "total_candidates": total_candidates,
                "active_candidates": active_candidates,
                "total_votes": total_votes,
                "total_voter_posts": total_voter_posts,
                "unique_voters": unique_voters,
                "turnout_pct": turnout_pct,
                "active_status": active_status,
                "status_counts": status_counts,
            },
            "shift_stats": shift_stats,
            "elections": elections,
            "positions": positions,
            "recent_logs": recent_logs,
        }
    ), 200


@admins_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_admins():
    """List all administrator accounts (without password hashes)."""
    cols = get_collections()
    admins = [serialize_user(a) for a in cols["users"].find({"role": "admin"})]
    return jsonify({"admins": admins}), 200


@admins_api_bp.route("", methods=["POST"])
@role_required("admin")
def create_admin():
    """Allow an existing administrator to create a new administrator account."""
    data = request.get_json(silent=True) or request.form
    admin_id, err = create_user(
        roll_no=data.get("roll_no"),
        name=data.get("name"),
        email=data.get("email"),
        department=data.get("department", "Administration"),
        year=data.get("year", "Staff"),
        password=data.get("password"),
        role="admin",
        must_change_password=True,
        actor_id=session["user_id"],
        actor_role="admin",
    )
    if err:
        status_code = 409 if "already exists" in err else 400
        return jsonify({"error": err}), status_code

    created = get_collections()["users"].find_one({"_id": admin_id})
    return jsonify(
        {
            "message": "New admin account created.",
            "admin": serialize_user(created),
        }
    ), 201


@admins_api_bp.route("/<admin_id>/toggle", methods=["PATCH", "POST"])
@role_required("admin")
def toggle_admin(admin_id):
    """Activate or deactivate an administrator account (prevents self-deactivation)."""
    ok, new_state, msg = toggle_user_active(admin_id, "admin", session["user_id"])
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg, "is_active": new_state}), 200
