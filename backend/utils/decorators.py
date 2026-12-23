"""
Authentication, role-based access control, timezone, upload, and validation helpers.
"""
import os
from datetime import datetime, timedelta, timezone
from functools import wraps
from zoneinfo import ZoneInfo, ZoneInfoNotFoundError
from bson import ObjectId
from flask import session, jsonify
from config import Config

# Load Asia/Kolkata timezone with safe fallback if tzdata is missing
try:
    IST = ZoneInfo(Config.TIMEZONE)
except ZoneInfoNotFoundError:
    IST = timezone(timedelta(hours=5, minutes=30))


def now_ist():
    """Return the current server time in Asia/Kolkata timezone."""
    return datetime.now(IST)


def to_ist(dt):
    """Convert a datetime (naive or aware) to Asia/Kolkata timezone."""
    if dt is None:
        return None
    if dt.tzinfo is None:
        dt = dt.replace(tzinfo=timezone.utc)
    return dt.astimezone(IST)


def serialize_dt(dt):
    """Convert a datetime to an IST ISO-8601 string for JSON responses."""
    ist_dt = to_ist(dt)
    return ist_dt.isoformat() if ist_dt else None


def round_to_minute(dt):
    """
    Round a datetime down to the nearest minute (second=0, microsecond=0).
    Used for voter_status.voted_at and votes.cast_at so exact timestamps
    cannot be used to match a voter to their secret ballot.
    """
    return dt.replace(second=0, microsecond=0)


def parse_object_id(value):
    """Safely parse a string into a BSON ObjectId, returning None if invalid."""
    if not value or not ObjectId.is_valid(str(value)):
        return None
    return ObjectId(str(value))


def is_valid_image_upload(file_storage):
    """Validate candidate photo extension (.jpg/.jpeg/.png), magic bytes, and 2 MB size limit."""
    if not file_storage or not file_storage.filename:
        return False, "No file selected."

    filename = file_storage.filename.lower()
    if "." not in filename:
        return False, "File must have an image extension (.jpg or .png)."

    ext = filename.rsplit(".", 1)[1]
    if ext not in Config.ALLOWED_EXTENSIONS:
        return False, "Only JPG and PNG images are allowed."

    header = file_storage.stream.read(16)
    file_storage.stream.seek(0, os.SEEK_END)
    size = file_storage.stream.tell()
    file_storage.stream.seek(0)

    if size > Config.MAX_CONTENT_LENGTH:
        return False, "Image exceeds the 2 MB size limit."

    is_png = header.startswith(b"\x89PNG\r\n\x1a\n")
    is_jpeg = header.startswith(b"\xff\xd8\xff")
    if not (is_png or is_jpeg):
        return False, "Invalid image content. Upload a valid JPG or PNG file."

    return True, None


def login_required(view_func):
    """Ensure a user is logged in before accessing a protected API route."""
    @wraps(view_func)
    def wrapped(*args, **kwargs):
        if "user_id" not in session:
            return jsonify({"error": "Authentication required.", "code": "UNAUTHORIZED"}), 401
        return view_func(*args, **kwargs)

    return wrapped


def role_required(required_role):
    """
    Ensure the logged-in user has the required role ('student' or 'admin').
    Returns 401 if unauthenticated or 403 if lacking required role.
    """
    def decorator(view_func):
        @wraps(view_func)
        def wrapped(*args, **kwargs):
            if "user_id" not in session:
                return jsonify({"error": "Authentication required.", "code": "UNAUTHORIZED"}), 401
            if session.get("role") != required_role:
                msg = (
                    "Administrator access is required."
                    if required_role == "admin"
                    else "Student access is required."
                )
                return jsonify({"error": msg, "code": "FORBIDDEN"}), 403
            return view_func(*args, **kwargs)

        return wrapped

    return decorator
