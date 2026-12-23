"""
System audit logs API route (/api/audit).
"""
from flask import Blueprint, request, jsonify
from database.db import get_collections
from utils.decorators import role_required, serialize_dt

audit_api_bp = Blueprint("audit_api", __name__, url_prefix="/api/audit")


@audit_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_audit_logs():
    """Return up to 200 recent audit log entries with optional search/filter."""
    cols = get_collections()
    role_filter = (request.args.get("role") or "").strip().lower()
    target_filter = (request.args.get("target_type") or "").strip().lower()
    search = (request.args.get("search") or "").strip().lower()

    raw_logs = list(cols["audit_logs"].find().sort("created_at", -1).limit(200))
    logs = []
    for entry in raw_logs:
        actor_role = entry.get("actor_role", "")
        target_type = entry.get("target_type", "")
        action = entry.get("action", "")
        actor_id = str(entry["actor_id"]) if entry.get("actor_id") else "System"
        target_id = entry.get("target_id", "") or ""

        if role_filter and actor_role.lower() != role_filter:
            continue
        if target_filter and target_type.lower() != target_filter:
            continue
        if search:
            haystack = f"{actor_role} {actor_id} {action} {target_type} {target_id}".lower()
            if search not in haystack:
                continue

        logs.append(
            {
                "id": str(entry["_id"]),
                "actor_id": actor_id,
                "actor_role": actor_role,
                "action": action,
                "target_type": target_type,
                "target_id": target_id,
                "created_at": serialize_dt(entry.get("created_at")),
            }
        )

    return jsonify({"logs": logs, "total_fetched": len(raw_logs)}), 200
