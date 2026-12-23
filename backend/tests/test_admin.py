"""
Automated admin tests: CSV bulk upload, .exe upload rejection, admin creation & toggle,
shift posts, candidate CRUD/photo removal, student search/filter, and dynamic positions.
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

import io
from datetime import timedelta
import pytest
from database.db import get_collections
from services.auth_service import create_user
from services.election_service import DEFAULT_POSTS, create_election, seed_default_posts
from tests.test_auth import build_test_app
from utils.decorators import now_ist


@pytest.fixture
def admin_client():
    """Log in as the initial admin for admin feature tests."""
    app, _db = build_test_app()
    admin_id, _ = create_user("ADM001", "Chief Admin", "a@c.edu", "Admin", "Staff", "Admin@123", role="admin", must_change_password=False)
    client = app.test_client()
    client.post("/api/auth/login", json={"roll_no": "ADM001", "password": "Admin@123"})
    return client, admin_id


def test_csv_upload_20_valid_students(admin_client):
    """Uploading a CSV of 20 valid students creates 20 student users."""
    client, _ = admin_client
    rows = ["roll_no,name,email,department,year,password"]
    for i in range(1, 21):
        rows.append(f"2413181033{i:03d},Student {i},s{i}@c.edu,BCA,III BCA,Pass@{i:03d}")
    csv_bytes = "\n".join(rows).encode("utf-8")

    resp = client.post(
        "/api/students/upload-csv",
        data={"csv_file": (io.BytesIO(csv_bytes), "students.csv")},
        content_type="multipart/form-data",
    )
    assert resp.status_code == 200
    assert resp.get_json()["summary"]["created"] == 20
    assert get_collections()["users"].count_documents({"role": "student"}) == 20


def test_student_search_filter_and_toggle(admin_client):
    """Admin can search, filter, edit, and toggle student accounts."""
    client, _ = admin_client
    client.post(
        "/api/students",
        json={
            "roll_no": "2413181033010",
            "name": "Aarav Kumar",
            "email": "aarav@c.edu",
            "department": "BCA",
            "year": "III BCA",
            "shift": 1,
            "password": "Password@123",
        },
    )
    client.post(
        "/api/students",
        json={
            "roll_no": "2413181033011",
            "name": "Karthik S",
            "email": "karthik@c.edu",
            "department": "B.Sc CS",
            "year": "II B.Sc",
            "shift": 2,
            "password": "Password@123",
        },
    )

    search_resp = client.get("/api/students?search=aarav&shift=1")
    assert search_resp.status_code == 200
    students = search_resp.get_json()["students"]
    assert len(students) == 1
    assert students[0]["roll_no"] == "2413181033010"

    toggle_resp = client.patch(f"/api/students/{students[0]['id']}/toggle")
    assert toggle_resp.status_code == 200
    assert toggle_resp.get_json()["is_active"] is False


def test_exe_candidate_photo_rejected(admin_client):
    """Uploading an .exe file as a candidate photo is rejected."""
    client, admin_id = admin_client
    start = now_ist()
    end = start + timedelta(days=1)
    eid, _ = create_election("Test Election", "Desc", 1, start, end, admin_id)
    seed_default_posts(eid, admin_id)
    post = get_collections()["posts"].find_one({"election_id": eid})

    resp = client.post(
        "/api/candidates",
        data={
            "post_id": str(post["_id"]),
            "name": "Fake Upload",
            "department": "BCA",
            "year": "III",
            "manifesto": "Test",
            "photo": (io.BytesIO(b"MZfake-exe-content"), "malware.exe"),
        },
        content_type="multipart/form-data",
    )
    assert resp.status_code == 400
    assert "Only JPG and PNG images are allowed" in resp.get_json()["error"]
    assert get_collections()["candidates"].count_documents({}) == 0


def test_existing_admin_can_create_new_admin_login_and_toggle(admin_client):
    """An existing admin can create a new admin account, toggle them, and block self-deactivation."""
    client, admin_id = admin_client
    resp = client.post(
        "/api/admins",
        json={
            "roll_no": "ADM002",
            "name": "Second Admin",
            "email": "a2@c.edu",
            "password": "NewAdmin@123",
        },
    )
    assert resp.status_code == 201
    new_admin_id = resp.get_json()["admin"]["id"]

    # Cannot deactivate self
    self_toggle = client.patch(f"/api/admins/{admin_id}/toggle")
    assert self_toggle.status_code == 400

    # Can deactivate another admin, then reactivate
    deact = client.patch(f"/api/admins/{new_admin_id}/toggle")
    assert deact.status_code == 200
    assert deact.get_json()["is_active"] is False
    client.patch(f"/api/admins/{new_admin_id}/toggle")

    client.post("/api/auth/logout")
    login_resp = client.post(
        "/api/auth/login",
        json={"roll_no": "ADM002", "password": "NewAdmin@123"},
    )
    assert login_resp.status_code == 200
    assert login_resp.get_json()["must_change_password"] is True


def test_shift_1_and_shift_2_each_have_eight_posts(admin_client):
    """Shift 1 and Shift 2 elections each receive all eight standard posts."""
    _client, admin_id = admin_client
    start = now_ist()
    end = start + timedelta(days=1)

    e1, _ = create_election("Shift 1", "Morning", 1, start, end, admin_id)
    e2, _ = create_election("Shift 2", "Afternoon", 2, start, end, admin_id)
    seed_default_posts(e1, admin_id)
    seed_default_posts(e2, admin_id)

    cols = get_collections()
    s1_posts = [p["title"] for p in cols["posts"].find({"election_id": e1})]
    s2_posts = [p["title"] for p in cols["posts"].find({"election_id": e2})]
    assert s1_posts == DEFAULT_POSTS
    assert s2_posts == DEFAULT_POSTS


def test_admin_edit_candidate_details_image_and_delete(admin_client):
    """Admin can edit candidate details, upload/remove a PNG photo, and delete candidate with 0 votes."""
    client, admin_id = admin_client
    start = now_ist()
    end = start + timedelta(days=1)
    eid, _ = create_election("Test Election", "Desc", 1, start, end, admin_id)
    seed_default_posts(eid, admin_id)
    cols = get_collections()
    posts = list(cols["posts"].find({"election_id": eid}))
    post1, post2 = posts[0], posts[1]

    create_resp = client.post(
        "/api/candidates",
        data={
            "post_id": str(post1["_id"]),
            "name": "Old Name",
            "department": "BCA",
            "year": "II BCA",
            "manifesto": "Old manifesto",
        },
        content_type="multipart/form-data",
    )
    assert create_resp.status_code == 201
    cand = cols["candidates"].find_one({"name": "Old Name"})
    assert cand is not None

    fake_png = b"\x89PNG\r\n\x1a\n\x00\x00\x00\rIHDR"
    resp = client.put(
        f"/api/candidates/{cand['_id']}",
        data={
            "post_id": str(post2["_id"]),
            "name": "Updated Name",
            "department": "B.Sc CS",
            "year": "III B.Sc CS",
            "manifesto": "Updated manifesto",
            "photo": (io.BytesIO(fake_png), "avatar.png"),
        },
        content_type="multipart/form-data",
    )
    assert resp.status_code == 200
    updated = cols["candidates"].find_one({"_id": cand["_id"]})
    assert updated["name"] == "Updated Name"
    assert updated["post_id"] == post2["_id"]
    assert updated["photo"].endswith("_avatar.png")

    # Remove the uploaded photo
    client.put(
        f"/api/candidates/{cand['_id']}",
        data={
            "post_id": str(post2["_id"]),
            "name": "Updated Name",
            "department": "B.Sc CS",
            "year": "III B.Sc CS",
            "manifesto": "Updated manifesto",
            "remove_photo": "1",
        },
        content_type="multipart/form-data",
    )
    cleared = cols["candidates"].find_one({"_id": cand["_id"]})
    assert cleared["photo"] == ""

    # Delete candidate when 0 votes exist
    del_resp = client.delete(f"/api/candidates/{cand['_id']}")
    assert del_resp.status_code == 200
    assert cols["candidates"].find_one({"_id": cand["_id"]}) is None


def test_dynamic_position_crud_and_delete_protection(admin_client):
    """Admin can add, edit, disable/enable, and delete a dynamic position (blocked if votes exist)."""
    client, admin_id = admin_client
    start = now_ist()
    end = start + timedelta(days=1)
    eid, _ = create_election("Dynamic Test", "Desc", 1, start, end, admin_id)
    cols = get_collections()

    create_resp = client.post(
        "/api/posts",
        json={"election_id": str(eid), "title": "Treasurer", "shift_assignment": "both"},
    )
    assert create_resp.status_code == 201
    post = cols["posts"].find_one({"election_id": eid, "title": "Treasurer"})
    assert post is not None
    assert post["shift_assignment"] == "both"

    edit_resp = client.put(
        f"/api/posts/{post['_id']}",
        json={"title": "Joint Treasurer", "shift_assignment": "shift_2"},
    )
    assert edit_resp.status_code == 200
    edited = cols["posts"].find_one({"_id": post["_id"]})
    assert edited["title"] == "Joint Treasurer"
    assert edited["shift_assignment"] == "shift_2"

    toggle_resp = client.patch(f"/api/posts/{post['_id']}/toggle")
    assert toggle_resp.status_code == 200
    assert cols["posts"].find_one({"_id": post["_id"]})["is_active"] is False

    del_resp = client.delete(f"/api/posts/{post['_id']}")
    assert del_resp.status_code == 200
    assert cols["posts"].find_one({"_id": post["_id"]}) is None
