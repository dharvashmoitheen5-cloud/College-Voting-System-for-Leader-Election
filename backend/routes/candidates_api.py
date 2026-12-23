"""
Candidate management and secure photo upload API routes (/api/candidates).
"""
import os
import uuid
from flask import Blueprint, request, session, jsonify
from werkzeug.utils import secure_filename
from config import Config
from database.db import get_collections
from services.auth_service import log_audit
from services.election_service import delete_candidate
from utils.decorators import role_required, parse_object_id, is_valid_image_upload

candidates_api_bp = Blueprint("candidates_api", __name__, url_prefix="/api/candidates")


def _serialize_candidate(cand, post=None, election=None, vote_count=0):
    return {
        "id": str(cand["_id"]),
        "election_id": str(cand["election_id"]),
        "post_id": str(cand["post_id"]),
        "name": cand.get("name", ""),
        "department": cand.get("department", ""),
        "year": cand.get("year", ""),
        "manifesto": cand.get("manifesto", ""),
        "photo": cand.get("photo", ""),
        "is_active": cand.get("is_active", True),
        "post_title": post["title"] if post else "Unknown",
        "election_title": election["title"] if election else "Unknown",
        "election_shift": election.get("shift", 1) if election else 1,
        "vote_count": vote_count,
    }


@candidates_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_candidates():
    """List candidates with optional filters (election_id, post_id, search, status)."""
    cols = get_collections()
    election_id_param = request.args.get("election_id", "").strip()
    post_id_param = request.args.get("post_id", "").strip()
    search = (request.args.get("search") or "").strip().lower()
    status = (request.args.get("status") or "").strip().lower()

    elections = list(cols["elections"].find())
    election_map = {e["_id"]: e for e in elections}
    posts = list(cols["posts"].find())
    post_map = {p["_id"]: p for p in posts}

    posts_list = []
    for p in posts:
        e = election_map.get(p["election_id"])
        posts_list.append(
            {
                "id": str(p["_id"]),
                "election_id": str(p["election_id"]),
                "title": p["title"],
                "election_title": f"{e['title']} (Shift {e.get('shift', 1)})" if e else "Unknown",
                "shift_assignment": p.get("shift_assignment", "both"),
            }
        )

    candidates = []
    for c in cols["candidates"].find():
        if election_id_param and str(c.get("election_id")) != election_id_param:
            continue
        if post_id_param and str(c.get("post_id")) != post_id_param:
            continue
        if status == "active" and not c.get("is_active", True):
            continue
        if status == "inactive" and c.get("is_active", True):
            continue

        p = post_map.get(c["post_id"])
        e = election_map.get(c["election_id"])
        if search:
            haystack = f"{c.get('name', '')} {c.get('department', '')} {c.get('year', '')} {p['title'] if p else ''} {e['title'] if e else ''}".lower()
            if search not in haystack:
                continue

        v_count = cols["votes"].count_documents({"candidate_id": c["_id"]})
        candidates.append(_serialize_candidate(c, p, e, v_count))

    return jsonify({"candidates": candidates, "posts": posts_list}), 200


@candidates_api_bp.route("", methods=["POST"])
@role_required("admin")
def create_candidate():
    """Add a new candidate with optional JPG/PNG photo upload."""
    cols = get_collections()
    form = request.form if request.form else (request.get_json(silent=True) or {})

    post_oid = parse_object_id(form.get("post_id"))
    post = cols["posts"].find_one({"_id": post_oid}) if post_oid else None
    if not post:
        return jsonify({"error": "Please select a valid post."}), 400

    name = (form.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Candidate name is required."}), 400

    photo_filename = ""
    photo_file = request.files.get("photo")
    if photo_file and photo_file.filename:
        valid, err = is_valid_image_upload(photo_file)
        if not valid:
            return jsonify({"error": err}), 400

        os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
        safe_name = secure_filename(photo_file.filename)
        photo_filename = f"{uuid.uuid4().hex[:12]}_{safe_name}"
        photo_file.save(os.path.join(Config.UPLOAD_FOLDER, photo_filename))

    res = cols["candidates"].insert_one(
        {
            "election_id": post["election_id"],
            "post_id": post["_id"],
            "name": name,
            "department": (form.get("department") or "").strip(),
            "year": (form.get("year") or "").strip(),
            "manifesto": (form.get("manifesto") or "").strip(),
            "photo": photo_filename,
            "is_active": True,
        }
    )
    log_audit(session["user_id"], "admin", "create_candidate", "candidate", res.inserted_id)

    created = cols["candidates"].find_one({"_id": res.inserted_id})
    election = cols["elections"].find_one({"_id": post["election_id"]})
    return jsonify(
        {
            "message": "Candidate added.",
            "candidate": _serialize_candidate(created, post, election, 0),
        }
    ), 201


@candidates_api_bp.route("/<candidate_id>", methods=["PUT", "POST"])
@role_required("admin")
def edit_candidate(candidate_id):
    """Edit candidate details, position, and upload/replace/remove photo."""
    cols = get_collections()
    cand_oid = parse_object_id(candidate_id)
    cand = cols["candidates"].find_one({"_id": cand_oid}) if cand_oid else None
    if not cand:
        return jsonify({"error": "Candidate not found."}), 404

    form = request.form if request.form else (request.get_json(silent=True) or {})
    name = (form.get("name") or "").strip()
    if not name:
        return jsonify({"error": "Candidate name is required."}), 400

    post_oid = parse_object_id(form.get("post_id"))
    post = cols["posts"].find_one({"_id": post_oid}) if post_oid else None
    if form.get("post_id") and not post:
        return jsonify({"error": "Selected post not found."}), 400

    photo_filename = None
    photo_file = request.files.get("photo")
    if photo_file and photo_file.filename:
        valid, err = is_valid_image_upload(photo_file)
        if not valid:
            return jsonify({"error": err}), 400

        os.makedirs(Config.UPLOAD_FOLDER, exist_ok=True)
        safe_name = secure_filename(photo_file.filename)
        photo_filename = f"{uuid.uuid4().hex[:12]}_{safe_name}"
        photo_file.save(os.path.join(Config.UPLOAD_FOLDER, photo_filename))

    updates = {
        "name": name,
        "department": (form.get("department") or "").strip(),
        "year": (form.get("year") or "").strip(),
        "manifesto": (form.get("manifesto") or "").strip(),
    }
    if post:
        updates["post_id"] = post["_id"]
        updates["election_id"] = post["election_id"]

    old_photo = cand.get("photo", "")
    remove_photo_flag = str(form.get("remove_photo", "")).lower() in ("1", "true", "yes")
    if remove_photo_flag and not photo_filename:
        updates["photo"] = ""
        if old_photo:
            old_path = os.path.join(Config.UPLOAD_FOLDER, old_photo)
            if os.path.isfile(old_path):
                os.remove(old_path)
    elif photo_filename:
        updates["photo"] = photo_filename
        if old_photo:
            old_path = os.path.join(Config.UPLOAD_FOLDER, old_photo)
            if os.path.isfile(old_path):
                os.remove(old_path)

    cols["candidates"].update_one({"_id": cand_oid}, {"$set": updates})
    log_audit(session["user_id"], "admin", "edit_candidate", "candidate", cand_oid)

    updated = cols["candidates"].find_one({"_id": cand_oid})
    post_doc = cols["posts"].find_one({"_id": updated["post_id"]})
    election_doc = cols["elections"].find_one({"_id": updated["election_id"]})
    return jsonify(
        {
            "message": "Candidate updated.",
            "candidate": _serialize_candidate(updated, post_doc, election_doc),
        }
    ), 200


@candidates_api_bp.route("/<candidate_id>/toggle", methods=["PATCH", "POST"])
@role_required("admin")
def toggle_candidate(candidate_id):
    """Activate or deactivate a candidate."""
    cols = get_collections()
    cand_oid = parse_object_id(candidate_id)
    cand = cols["candidates"].find_one({"_id": cand_oid}) if cand_oid else None
    if not cand:
        return jsonify({"error": "Candidate not found."}), 404

    new_state = not cand.get("is_active", True)
    cols["candidates"].update_one({"_id": cand_oid}, {"$set": {"is_active": new_state}})
    log_audit(session["user_id"], "admin", "toggle_candidate", "candidate", cand_oid)
    return jsonify(
        {
            "message": f"Candidate {'activated' if new_state else 'deactivated'}.",
            "is_active": new_state,
        }
    ), 200


@candidates_api_bp.route("/<candidate_id>", methods=["DELETE"])
@role_required("admin")
def delete_candidate_route(candidate_id):
    """Delete a candidate only if no votes have been recorded for them."""
    ok, msg = delete_candidate(candidate_id, session["user_id"], Config.UPLOAD_FOLDER)
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg}), 200
