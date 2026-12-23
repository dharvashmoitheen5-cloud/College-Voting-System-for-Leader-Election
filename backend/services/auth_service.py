"""
Authentication, user management, lockout protection, and audit logging service.
"""
from datetime import timedelta
from pymongo.errors import DuplicateKeyError
from werkzeug.security import generate_password_hash, check_password_hash
from config import Config
from database.db import get_collections
from utils.decorators import now_ist, to_ist, serialize_dt, parse_object_id


def serialize_user(user_doc):
    """Serialize a user document safely, never exposing password_hash or secrets."""
    if not user_doc:
        return None
    return {
        "id": str(user_doc["_id"]),
        "roll_no": user_doc.get("roll_no", ""),
        "name": user_doc.get("name", ""),
        "email": user_doc.get("email", ""),
        "department": user_doc.get("department", ""),
        "year": user_doc.get("year", ""),
        "shift": user_doc.get("shift", 1),
        "role": user_doc.get("role", "student"),
        "is_active": user_doc.get("is_active", True),
        "must_change_password": user_doc.get("must_change_password", False),
        "created_at": serialize_dt(user_doc.get("created_at")),
    }


def log_audit(actor_id, actor_role, action, target_type, target_id=None):
    """
    Record an action in the audit_logs collection.
    Never log passwords or sensitive secrets.
    """
    cols = get_collections()
    cols["audit_logs"].insert_one(
        {
            "actor_id": parse_object_id(actor_id) if actor_id else None,
            "actor_role": actor_role,
            "action": action,
            "target_type": target_type,
            "target_id": str(target_id) if target_id else None,
            "created_at": now_ist(),
        }
    )


def authenticate_user(roll_no, password):
    """
    Verify roll_no and password with 5-attempt / 10-minute account lockout.
    Returns (user_doc, error_message).
    """
    cols = get_collections()
    clean_roll = (roll_no or "").strip().upper()
    if not clean_roll or not password:
        return None, "Roll number and password are required."

    user = cols["users"].find_one({"roll_no": clean_roll})
    if not user:
        return None, "Invalid roll number or password."

    if not user.get("is_active", True):
        return None, "This account has been deactivated. Contact the election officer."

    current_time = now_ist()
    locked_until = to_ist(user.get("locked_until"))
    if locked_until and locked_until > current_time:
        remaining = int((locked_until - current_time).total_seconds() // 60) + 1
        return None, f"Account locked due to too many failed attempts. Try again in {remaining} minute(s)."

    if not check_password_hash(user["password_hash"], password):
        attempts = user.get("failed_attempts", 0) + 1
        update_fields = {"failed_attempts": attempts}
        if attempts >= Config.MAX_LOGIN_ATTEMPTS:
            update_fields["locked_until"] = current_time + timedelta(
                minutes=Config.LOCKOUT_MINUTES
            )
            cols["users"].update_one({"_id": user["_id"]}, {"$set": update_fields})
            log_audit(user["_id"], user["role"], "account_locked", "user", user["_id"])
            return None, f"Too many failed attempts. Account locked for {Config.LOCKOUT_MINUTES} minutes."

        cols["users"].update_one({"_id": user["_id"]}, {"$set": update_fields})
        return None, "Invalid roll number or password."

    # Successful login: reset lockout counters
    cols["users"].update_one(
        {"_id": user["_id"]},
        {"$set": {"failed_attempts": 0, "locked_until": None}},
    )
    log_audit(user["_id"], user["role"], "login_success", "user", user["_id"])
    return user, None


def change_user_password(user_id, current_password, new_password, confirm_password):
    """
    Update a user's password after verifying their current password.
    Returns (success_bool, message).
    """
    cols = get_collections()
    user_oid = parse_object_id(user_id)
    if not user_oid:
        return False, "Invalid user session."

    user = cols["users"].find_one({"_id": user_oid})
    if not user:
        return False, "User account not found."

    if not check_password_hash(user["password_hash"], current_password or ""):
        return False, "Current password is incorrect."

    if not new_password or len(new_password) < 8:
        return False, "New password must be at least 8 characters long."

    if new_password != confirm_password:
        return False, "New password and confirmation do not match."

    if new_password == current_password:
        return False, "New password must be different from the current password."

    cols["users"].update_one(
        {"_id": user_oid},
        {
            "$set": {
                "password_hash": generate_password_hash(new_password),
                "must_change_password": False,
            }
        },
    )
    log_audit(user_oid, user["role"], "password_changed", "user", user_oid)
    return True, "Password updated successfully."


def create_user(
    roll_no,
    name,
    email,
    department,
    year,
    password,
    role="student",
    must_change_password=True,
    actor_id=None,
    actor_role="system",
    shift=1,
):
    """
    Create a new student or admin user with a Werkzeug-hashed password.
    Returns (user_id_or_None, error_message_or_None).
    """
    cols = get_collections()
    clean_roll = (roll_no or "").strip().upper()
    clean_name = (name or "").strip()
    clean_email = (email or "").strip().lower()
    clean_dept = (department or "").strip()
    clean_year = (year or "").strip()
    try:
        clean_shift = int(shift)
    except (TypeError, ValueError):
        clean_shift = 1
    if clean_shift not in (1, 2):
        clean_shift = 1

    if not clean_roll or not clean_name or not password:
        return None, "Roll number, name, and password are required."
    if len(password) < 6:
        return None, "Password must be at least 6 characters."
    if role not in ("student", "admin"):
        return None, "Invalid user role."

    doc = {
        "roll_no": clean_roll,
        "name": clean_name,
        "email": clean_email,
        "department": clean_dept,
        "year": clean_year,
        "shift": clean_shift,
        "password_hash": generate_password_hash(password),
        "role": role,
        "is_active": True,
        "must_change_password": must_change_password,
        "failed_attempts": 0,
        "locked_until": None,
        "created_at": now_ist(),
    }

    try:
        result = cols["users"].insert_one(doc)
        log_audit(actor_id, actor_role, f"create_{role}", "user", result.inserted_id)
        return result.inserted_id, None
    except DuplicateKeyError:
        return None, f"Roll number '{clean_roll}' already exists."


def update_student(student_id, name, email, department, year, shift, actor_id):
    """Update editable fields of a student account."""
    cols = get_collections()
    student_oid = parse_object_id(student_id)
    if not student_oid:
        return False, "Invalid student ID."

    student = cols["users"].find_one({"_id": student_oid, "role": "student"})
    if not student:
        return False, "Student not found."

    clean_name = (name or "").strip()
    if not clean_name:
        return False, "Student name is required."

    try:
        shift_val = int(shift)
    except (TypeError, ValueError):
        shift_val = 1
    if shift_val not in (1, 2):
        shift_val = 1

    cols["users"].update_one(
        {"_id": student_oid, "role": "student"},
        {
            "$set": {
                "name": clean_name,
                "email": (email or "").strip().lower(),
                "department": (department or "").strip(),
                "year": (year or "").strip(),
                "shift": shift_val,
            }
        },
    )
    log_audit(actor_id, "admin", "edit_student", "user", student_oid)
    return True, "Student details updated."


def toggle_user_active(target_user_id, target_role, actor_id):
    """Activate or deactivate a student or admin account (prevents self-deactivation)."""
    cols = get_collections()
    target_oid = parse_object_id(target_user_id)
    if not target_oid:
        return False, None, f"Invalid {target_role} ID."

    if target_role == "admin" and str(target_oid) == str(actor_id):
        return False, None, "You cannot deactivate your own administrator account."

    user = cols["users"].find_one({"_id": target_oid, "role": target_role})
    if not user:
        return False, None, f"{target_role.capitalize()} not found."

    new_state = not user.get("is_active", True)
    cols["users"].update_one({"_id": target_oid}, {"$set": {"is_active": new_state}})
    action_name = f"{'activate' if new_state else 'deactivate'}_{target_role}"
    log_audit(actor_id, "admin", action_name, "user", target_oid)
    return True, new_state, f"{target_role.capitalize()} {'activated' if new_state else 'deactivated'}."
