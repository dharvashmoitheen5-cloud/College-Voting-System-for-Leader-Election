"""
Automated authentication, lockout, forced password change, and access-control tests,
plus shared in-memory MongoDB mock.
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from bson import ObjectId
from pymongo.errors import DuplicateKeyError
import pytest
from app import create_app
from database.db import set_db
from services.auth_service import create_user


class _InsertResult:
    def __init__(self, inserted_id):
        self.inserted_id = inserted_id


class _FakeCursor:
    def __init__(self, docs):
        self._docs = list(docs)

    def sort(self, field, direction=1):
        reverse = direction == -1
        self._docs.sort(key=lambda d: d.get(field) or "", reverse=reverse)
        return self

    def limit(self, count):
        self._docs = self._docs[:count]
        return self

    def __iter__(self):
        return iter(self._docs)


class FakeCollection:
    """Minimal in-memory PyMongo collection replacement for unit/integration tests."""

    def __init__(self):
        self.docs = []
        self.unique_indexes = []

    def create_index(self, keys, unique=False):
        if unique:
            self.unique_indexes.append([k[0] for k in keys])

    def drop_index(self, _name):
        """No-op index drop for in-memory test collection."""
        return None

    def _matches(self, doc, query):
        for key, val in query.items():
            doc_val = doc.get(key)
            if isinstance(val, dict) and "$in" in val:
                if doc_val not in val["$in"]:
                    return False
            elif doc_val != val:
                return False
        return True

    def insert_one(self, doc):
        new_doc = dict(doc)
        new_doc.setdefault("_id", ObjectId())
        for idx_fields in self.unique_indexes:
            for existing in self.docs:
                if all(existing.get(f) == new_doc.get(f) for f in idx_fields):
                    raise DuplicateKeyError("Duplicate key error")
        self.docs.append(new_doc)
        return _InsertResult(new_doc["_id"])

    def insert_many(self, docs):
        for d in docs:
            self.insert_one(d)

    def find_one(self, query=None, _projection=None):
        query = query or {}
        for d in self.docs:
            if self._matches(d, query):
                return dict(d)
        return None

    def find(self, query=None, _projection=None):
        query = query or {}
        return _FakeCursor([dict(d) for d in self.docs if self._matches(d, query)])

    def update_one(self, query, update):
        for d in self.docs:
            if self._matches(d, query):
                if "$set" in update:
                    d.update(update["$set"])
                return

    def delete_one(self, query):
        for i, d in enumerate(self.docs):
            if self._matches(d, query):
                self.docs.pop(i)
                return

    def delete_many(self, query):
        self.docs = [d for d in self.docs if not self._matches(d, query)]

    def count_documents(self, query=None):
        query = query or {}
        return sum(1 for d in self.docs if self._matches(d, query))

    def distinct(self, field, query=None):
        query = query or {}
        seen = []
        for d in self.docs:
            if self._matches(d, query) and field in d and d[field] not in seen:
                seen.append(d[field])
        return seen


class FakeDatabase:
    """In-memory MongoDB database replacement."""

    def __init__(self):
        self._cols = {}

    def __getitem__(self, name):
        if name not in self._cols:
            self._cols[name] = FakeCollection()
        return self._cols[name]


def build_test_app(csrf_enabled=False):
    """Create a Flask test app backed by a fresh FakeDatabase with required indexes."""
    fake_db = FakeDatabase()
    set_db(fake_db)
    from database.db import create_indexes

    create_indexes()
    app = create_app({"TESTING": True, "WTF_CSRF_ENABLED": csrf_enabled})
    return app, fake_db


@pytest.fixture
def client():
    """Provide a Flask test client with a seeded student and admin."""
    app, _db = build_test_app()
    create_user("STU001", "Test Student", "s1@college.edu", "BCA", "III BCA", "Pass@123", role="student", must_change_password=False)
    create_user("ADM001", "Test Admin", "a1@college.edu", "Admin", "Staff", "Admin@123", role="admin", must_change_password=False)
    with app.test_client() as test_client:
        yield test_client


def test_valid_student_login_reaches_dashboard(client):
    """Valid student login authenticates and can fetch student dashboard data without exposing password_hash."""
    resp = client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
    assert resp.status_code == 200
    data = resp.get_json()
    assert data["user"]["roll_no"] == "STU001"
    assert data["user"]["role"] == "student"
    assert "password_hash" not in data["user"]

    dash = client.get("/api/students/dashboard")
    assert dash.status_code == 200
    assert dash.get_json()["student"]["roll_no"] == "STU001"


def test_wrong_password_shows_error_and_lockout_after_five_attempts(client):
    """Wrong password returns 401 and 5 failed attempts lock the account for 10 minutes."""
    for i in range(4):
        resp = client.post("/api/auth/login", json={"roll_no": "STU001", "password": "WrongPassword"})
        assert resp.status_code == 401
        assert "Invalid roll number or password" in resp.get_json()["error"]

    fifth = client.post("/api/auth/login", json={"roll_no": "STU001", "password": "WrongPassword"})
    assert fifth.status_code == 423
    assert "locked" in fifth.get_json()["error"].lower()

    # Even correct password is rejected during lockout
    blocked = client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
    assert blocked.status_code == 423


def test_student_opening_admin_is_forbidden(client):
    """A logged-in student trying to access admin APIs receives 403 Forbidden."""
    client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
    resp = client.get("/api/admins/dashboard")
    assert resp.status_code == 403
    assert resp.get_json()["code"] == "FORBIDDEN"


def test_unauthenticated_request_returns_401(client):
    """Unauthenticated requests to protected routes return 401 Unauthorized."""
    resp = client.get("/api/students/dashboard")
    assert resp.status_code == 401


def test_forced_password_change_blocks_dashboard_until_updated():
    """New users with must_change_password=True cannot access dashboard until password is changed."""
    app, _db = build_test_app()
    create_user("STU999", "Fresh Student", "f@c.edu", "BCA", "I BCA", "Init@123", role="student", must_change_password=True)
    with app.test_client() as test_client:
        login = test_client.post("/api/auth/login", json={"roll_no": "STU999", "password": "Init@123"})
        assert login.status_code == 200
        assert login.get_json()["must_change_password"] is True

        blocked = test_client.get("/api/students/dashboard")
        assert blocked.status_code == 403
        assert blocked.get_json()["code"] == "MUST_CHANGE_PASSWORD"

        changed = test_client.post(
            "/api/auth/change-password",
            json={
                "current_password": "Init@123",
                "new_password": "NewStrong@123",
                "confirm_password": "NewStrong@123",
            },
        )
        assert changed.status_code == 200
        assert changed.get_json()["user"]["must_change_password"] is False

        allowed = test_client.get("/api/students/dashboard")
        assert allowed.status_code == 200


def test_csrf_protection_enforced_when_enabled():
    """State-changing POST requests without a valid CSRF token are rejected when CSRF is enabled."""
    app, _db = build_test_app(csrf_enabled=True)
    create_user("STU001", "Test Student", "s1@college.edu", "BCA", "III BCA", "Pass@123", role="student", must_change_password=False)
    with app.test_client() as test_client:
        no_csrf = test_client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        assert no_csrf.status_code == 400

        token_resp = test_client.get("/api/auth/csrf-token")
        token = token_resp.get_json()["csrf_token"]
        with_csrf = test_client.post(
            "/api/auth/login",
            json={"roll_no": "STU001", "password": "Pass@123"},
            headers={"X-CSRFToken": token},
        )
        assert with_csrf.status_code == 200
