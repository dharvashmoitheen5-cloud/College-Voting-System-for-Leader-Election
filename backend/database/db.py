"""
Database connection and index management for MongoDB using PyMongo.
"""
from pymongo import MongoClient, ASCENDING, DESCENDING
from pymongo.errors import PyMongoError
from config import Config

_client = None
_db = None


def get_db():
    """Return the active MongoDB database instance, initializing it if needed."""
    global _client, _db
    if _db is None:
        # tz_aware=True ensures MongoDB datetimes are returned as timezone-aware UTC objects
        _client = MongoClient(Config.MONGO_URI, tz_aware=True)
        _db = _client[Config.MONGO_DB_NAME]
    return _db


def set_db(custom_db):
    """Override the database instance (used by automated tests)."""
    global _db
    _db = custom_db


def get_collections():
    """Return a dictionary of all MongoDB collections used by the application."""
    db = get_db()
    return {
        "users": db["users"],
        "elections": db["elections"],
        "posts": db["posts"],
        "candidates": db["candidates"],
        "voter_status": db["voter_status"],
        "votes": db["votes"],
        "audit_logs": db["audit_logs"],
        "election_archives": db["election_archives"],
    }


def create_indexes():
    """
    Create all required MongoDB indexes safely (idempotent).
    Called by `flask init-db` and safely on first application run.
    """
    cols = get_collections()

    # Users: unique roll_no for fast login and duplicate prevention
    cols["users"].create_index([("roll_no", ASCENDING)], unique=True)
    cols["users"].create_index([("role", ASCENDING)])

    # Elections: filter by status and shift
    cols["elections"].create_index([("status", ASCENDING), ("shift", ASCENDING)])

    # Posts: lookup posts belonging to an election
    cols["posts"].create_index([("election_id", ASCENDING)])

    # Candidates: lookup active candidates for a post or election
    cols["candidates"].create_index(
        [("election_id", ASCENDING), ("post_id", ASCENDING), ("is_active", ASCENDING)]
    )

    # Secret ballot enforcement: one vote per student per election
    if hasattr(cols["voter_status"], "drop_index"):
        try:
            cols["voter_status"].drop_index("user_id_1_post_id_1")
        except PyMongoError:
            pass

    cols["voter_status"].create_index(
        [("user_id", ASCENDING), ("election_id", ASCENDING)], unique=True
    )

    # Votes: fast aggregation by post and candidate (no user_id stored here)
    cols["votes"].create_index([("post_id", ASCENDING), ("candidate_id", ASCENDING)])

    # Audit logs: newest entries first
    cols["audit_logs"].create_index([("created_at", DESCENDING)])

    # Election archives: lookup historical snapshots by election_id
    cols["election_archives"].create_index([("election_id", ASCENDING), ("archived_at", DESCENDING)])


def ensure_indexes_safe():
    """Attempt to create indexes on startup without crashing if DB is temporarily unreachable."""
    try:
        create_indexes()
    except PyMongoError:
        pass
