"""
Student dashboard, student profile, and admin student management API routes (/api/students).
"""
import csv
import io
from flask import Blueprint, request, session, jsonify
from database.db import get_collections
from services.auth_service import (
    create_user,
    serialize_user,
    toggle_user_active,
    update_student,
)
from services.election_service import (
    is_election_open_now,
    is_post_eligible_for_shift,
    serialize_election,
)
from utils.decorators import role_required, parse_object_id, serialize_dt

students_api_bp = Blueprint("students_api", __name__, url_prefix="/api/students")


@students_api_bp.route("/dashboard", methods=["GET"])
@role_required("student")
def student_dashboard():
    """Return student info, eligible elections, shift posts, and voting status."""
    if session.get("must_change_password"):
        return jsonify({"error": "Password change required.", "code": "MUST_CHANGE_PASSWORD"}), 403

    cols = get_collections()
    user_oid = parse_object_id(session["user_id"])
    student_doc = cols["users"].find_one({"_id": user_oid})
    if not student_doc or not student_doc.get("is_active", True):
        return jsonify({"error": "Active student account required."}), 403

    student_shift = student_doc.get("shift", 1)

    visible_elections = list(
        cols["elections"].find({"status": {"$in": ["open", "closed", "rechecking", "published"]}})
    )

    voter_docs = list(
        cols["voter_status"].find(
            {"user_id": user_oid},
            {"post_id": 1, "election_id": 1, "voted_at": 1},
        )
    )
    voted_post_ids = {doc["post_id"] for doc in voter_docs if doc.get("post_id")}
    voted_election_ids = {doc.get("election_id") for doc in voter_docs if doc.get("election_id")}

    election_cards = []
    for election in visible_elections:
        all_posts = list(cols["posts"].find({"election_id": election["_id"]}))
        eligible_posts = [p for p in all_posts if is_post_eligible_for_shift(p, student_shift)]
        post_items = [
            {
                "id": str(p["_id"]),
                "title": p["title"],
                "shift_assignment": p.get("shift_assignment", "both"),
                "voted": p["_id"] in voted_post_ids,
            }
            for p in eligible_posts
        ]
        has_voted = (
            election["_id"] in voted_election_ids
            or any(p["voted"] for p in post_items)
            or any(p["_id"] in voted_post_ids for p in all_posts)
        )
        serialized = serialize_election(election)
        serialized["has_voted"] = has_voted
        serialized["posts"] = post_items
        election_cards.append(serialized)

    return jsonify(
        {
            "student": serialize_user(student_doc),
            "elections": election_cards,
        }
    ), 200


@students_api_bp.route("/profile", methods=["GET"])
@role_required("student")
def student_profile():
    """Return student profile and high-level participation history (never candidate choices)."""
    cols = get_collections()
    user_oid = parse_object_id(session["user_id"])
    student_doc = cols["users"].find_one({"_id": user_oid})
    if not student_doc:
        return jsonify({"error": "Student not found."}), 404

    voter_docs = list(cols["voter_status"].find({"user_id": user_oid}))
    participations = []
    for doc in voter_docs:
        election = cols["elections"].find_one({"_id": doc.get("election_id")})
        post = cols["posts"].find_one({"_id": doc.get("post_id")})
        participations.append(
            {
                "election_id": str(doc["election_id"]) if doc.get("election_id") else None,
                "election_title": election["title"] if election else "Election",
                "post_title": post["title"] if post else "Position",
                "voted_at": serialize_dt(doc.get("voted_at")),
            }
        )

    return jsonify(
        {
            "student": serialize_user(student_doc),
            "participations": participations,
        }
    ), 200


@students_api_bp.route("", methods=["GET"])
@role_required("admin")
def list_students():
    """List students with optional search and filter parameters."""
    cols = get_collections()
    search = (request.args.get("search") or "").strip().lower()
    department = (request.args.get("department") or "").strip().lower()
    shift_param = (request.args.get("shift") or "").strip()
    status_param = (request.args.get("status") or "").strip().lower()

    all_students = list(cols["users"].find({"role": "student"}))
    departments = sorted(
        {s.get("department", "").strip() for s in all_students if s.get("department", "").strip()}
    )

    filtered = []
    for s in all_students:
        if search:
            haystack = f"{s.get('roll_no', '')} {s.get('name', '')} {s.get('email', '')} {s.get('department', '')}".lower()
            if search not in haystack:
                continue
        if department and s.get("department", "").strip().lower() != department:
            continue
        if shift_param in ("1", "2") and int(s.get("shift", 1)) != int(shift_param):
            continue
        if status_param == "active" and not s.get("is_active", True):
            continue
        if status_param == "inactive" and s.get("is_active", True):
            continue
        filtered.append(serialize_user(s))

    filtered.sort(key=lambda item: item["roll_no"])
    return jsonify(
        {
            "students": filtered,
            "total": len(all_students),
            "departments": departments,
        }
    ), 200


@students_api_bp.route("", methods=["POST"])
@role_required("admin")
def create_student():
    """Create a single student account."""
    data = request.get_json(silent=True) or request.form
    student_id, err = create_user(
        roll_no=data.get("roll_no"),
        name=data.get("name"),
        email=data.get("email"),
        department=data.get("department"),
        year=data.get("year"),
        password=data.get("password"),
        role="student",
        must_change_password=True,
        actor_id=session["user_id"],
        actor_role="admin",
        shift=data.get("shift", 1),
    )
    if err:
        status_code = 409 if "already exists" in err else 400
        return jsonify({"error": err}), status_code

    created = get_collections()["users"].find_one({"_id": student_id})
    return jsonify(
        {
            "message": "Student created successfully.",
            "student": serialize_user(created),
        }
    ), 201


@students_api_bp.route("/<student_id>", methods=["PUT"])
@role_required("admin")
def edit_student(student_id):
    """Update a student's editable details."""
    data = request.get_json(silent=True) or request.form
    ok, msg = update_student(
        student_id=student_id,
        name=data.get("name"),
        email=data.get("email"),
        department=data.get("department"),
        year=data.get("year"),
        shift=data.get("shift", 1),
        actor_id=session["user_id"],
    )
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code

    updated = get_collections()["users"].find_one({"_id": parse_object_id(student_id)})
    return jsonify({"message": msg, "student": serialize_user(updated)}), 200


@students_api_bp.route("/<student_id>/toggle", methods=["PATCH", "POST"])
@role_required("admin")
def toggle_student(student_id):
    """Activate or deactivate a student account."""
    ok, new_state, msg = toggle_user_active(student_id, "student", session["user_id"])
    if not ok:
        status_code = 404 if "not found" in msg.lower() else 400
        return jsonify({"error": msg}), status_code
    return jsonify({"message": msg, "is_active": new_state}), 200


@students_api_bp.route("/upload-csv", methods=["POST"])
@role_required("admin")
def upload_students_csv():
    """Bulk import students from a CSV file (roll_no, name, email, department, year, password[, shift])."""
    csv_file = request.files.get("csv_file")
    if not csv_file or not csv_file.filename.lower().endswith(".csv"):
        return jsonify({"error": "Please upload a valid .csv file."}), 400

    try:
        raw_text = csv_file.stream.read().decode("utf-8-sig")
    except UnicodeDecodeError:
        return jsonify({"error": "CSV file must be UTF-8 encoded."}), 400

    text_stream = io.StringIO(raw_text, newline=None)
    reader = csv.DictReader(text_stream)
    required_cols = {"roll_no", "name", "email", "department", "year", "password"}
    if not reader.fieldnames or not required_cols.issubset({c.strip() for c in reader.fieldnames}):
        return jsonify(
            {"error": "CSV must include columns: roll_no, name, email, department, year, password."}
        ), 400

    created = 0
    skipped = 0
    errors = []

    for row_num, row in enumerate(reader, start=2):
        # Strip header keys safely
        clean_row = {(k.strip() if k else k): v for k, v in row.items()}
        _, err = create_user(
            roll_no=clean_row.get("roll_no", ""),
            name=clean_row.get("name", ""),
            email=clean_row.get("email", ""),
            department=clean_row.get("department", ""),
            year=clean_row.get("year", ""),
            password=clean_row.get("password", ""),
            role="student",
            must_change_password=True,
            actor_id=session["user_id"],
            actor_role="admin",
            shift=clean_row.get("shift", 1),
        )
        if err is None:
            created += 1
        elif "already exists" in err:
            skipped += 1
        else:
            errors.append(f"Row {row_num}: {err}")

    return jsonify(
        {
            "message": f"CSV processed: {created} created, {skipped} skipped.",
            "summary": {
                "created": created,
                "skipped": skipped,
                "errors": errors,
            },
        }
    ), 200
