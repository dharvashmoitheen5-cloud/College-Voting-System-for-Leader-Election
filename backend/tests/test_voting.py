"""
Automated secret-ballot voting, time-window, tampering, results, rechecking, and audit tests.
"""
import os
import sys

sys.path.insert(0, os.path.abspath(os.path.join(os.path.dirname(__file__), "..")))

from datetime import timedelta
import pytest
from database.db import get_collections
from services.auth_service import create_user
from services.election_service import DEFAULT_POSTS, create_election, seed_default_posts, transition_election_status
from tests.test_auth import build_test_app
from utils.decorators import now_ist


@pytest.fixture
def voting_env():
    """Set up an open election with 8 posts, candidates, and 5 test students."""
    app, _db = build_test_app()
    admin_id, _ = create_user("ADM001", "Admin", "a@c.edu", "Admin", "Staff", "Admin@123", role="admin", must_change_password=False)

    students = []
    for i in range(1, 6):
        uid, _ = create_user(f"STU00{i}", f"Student {i}", f"s{i}@c.edu", "BCA", "III", "Pass@123", role="student", must_change_password=False)
        students.append((f"STU00{i}", uid))

    start = now_ist() - timedelta(hours=1)
    end = now_ist() + timedelta(hours=2)
    election_id, _ = create_election("Shift 1 Election", "Test", 1, start, end, admin_id)
    seed_default_posts(election_id, admin_id)
    transition_election_status(str(election_id), "open", admin_id)

    cols = get_collections()
    posts = list(cols["posts"].find({"election_id": election_id}))
    post1 = posts[0]
    post2 = posts[1]

    c1_id = cols["candidates"].insert_one(
        {"election_id": election_id, "post_id": post1["_id"], "name": "Alice", "department": "BCA", "year": "III", "manifesto": "Vote Alice", "photo": "", "is_active": True}
    ).inserted_id
    c2_id = cols["candidates"].insert_one(
        {"election_id": election_id, "post_id": post1["_id"], "name": "Bob", "department": "BCA", "year": "III", "manifesto": "Vote Bob", "photo": "", "is_active": True}
    ).inserted_id
    other_post_cand_id = cols["candidates"].insert_one(
        {"election_id": election_id, "post_id": post2["_id"], "name": "Charlie", "department": "BCA", "year": "III", "manifesto": "Other Post", "photo": "", "is_active": True}
    ).inserted_id

    return {
        "app": app,
        "admin_id": admin_id,
        "election_id": election_id,
        "post1_id": post1["_id"],
        "post2_id": post2["_id"],
        "c1_id": c1_id,
        "c2_id": c2_id,
        "other_post_cand_id": other_post_cand_id,
        "students": students,
    }


def test_vote_once_and_block_duplicate(voting_env):
    """A student can vote for only one candidate per election; any second vote is rejected."""
    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})

        resp1 = client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c1_id"])})
        assert resp1.status_code == 201
        assert "Your vote has been recorded" in resp1.get_json()["message"]
        assert get_collections()["votes"].count_documents({}) == 1

        resp2 = client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c2_id"])})
        assert resp2.status_code == 409
        assert "You have already cast your vote in this election" in resp2.get_json()["error"]
        assert get_collections()["votes"].count_documents({}) == 1

        resp3 = client.post(f"/api/voting/vote/{voting_env['post2_id']}", json={"candidate_id": str(voting_env["other_post_cand_id"])})
        assert resp3.status_code == 409
        assert "You have already cast your vote in this election" in resp3.get_json()["error"]
        assert get_collections()["votes"].count_documents({}) == 1


def test_votes_collection_has_no_user_info(voting_env):
    """Secret ballot check: votes collection documents contain no user_id or roll_no."""
    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c1_id"])})

    vote_doc = get_collections()["votes"].find_one({})
    assert vote_doc is not None
    assert "user_id" not in vote_doc
    assert "roll_no" not in vote_doc


def test_tampered_candidate_from_another_post_rejected(voting_env):
    """Submitting a candidate_id belonging to a different post is rejected."""
    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        resp = client.post(
            f"/api/voting/vote/{voting_env['post1_id']}",
            json={"candidate_id": str(voting_env["other_post_cand_id"])},
        )
        assert resp.status_code == 400
        assert "Invalid candidate" in resp.get_json()["error"]
        assert get_collections()["votes"].count_documents({}) == 0


def test_vote_when_closed_or_outside_window_rejected(voting_env):
    """Voting in a closed election is rejected."""
    transition_election_status(str(voting_env["election_id"]), "closed", voting_env["admin_id"])
    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        resp = client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c1_id"])})
        assert resp.status_code == 403
        assert "not currently open" in resp.get_json()["error"]
        assert get_collections()["votes"].count_documents({}) == 0


def test_five_votes_results_visibility_counts_and_csv(voting_env):
    """Five votes produce exact counts; results hidden until published, then visible + CSV export."""
    for idx, (roll_no, _uid) in enumerate(voting_env["students"]):
        cand = voting_env["c1_id"] if idx < 3 else voting_env["c2_id"]
        with voting_env["app"].test_client() as client:
            client.post("/api/auth/login", json={"roll_no": roll_no, "password": "Pass@123"})
            client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(cand)})

    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        hidden = client.get(f"/api/results/student/{voting_env['election_id']}")
        assert hidden.status_code == 403
        assert "Results are not published yet" in hidden.get_json()["error"]

    with voting_env["app"].test_client() as admin_client:
        admin_client.post("/api/auth/login", json={"roll_no": "ADM001", "password": "Admin@123"})
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "closed"})
        pub_resp = admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "published"})
        assert pub_resp.status_code == 200

        csv_resp = admin_client.get(f"/api/results/admin/{voting_env['election_id']}/csv")
        assert csv_resp.status_code == 200
        assert b"Alice" in csv_resp.data

        audit_resp = admin_client.get("/api/audit")
        assert audit_resp.status_code == 200
        assert len(audit_resp.get_json()["logs"]) > 0

    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        visible = client.get(f"/api/results/student/{voting_env['election_id']}")
        assert visible.status_code == 200
        payload = visible.get_json()
        assert payload["posts"][0]["outcome"] == "Winner: Alice"
        assert payload["posts"][0]["candidates"][0]["percentage"] == 60.0
        assert len(DEFAULT_POSTS) == 8


def test_reopen_clear_results_and_recheck_workflow(voting_env):
    """Admin can reopen/clear published results (preserving archive), recheck, adjust, and republish."""
    cols = get_collections()
    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c1_id"])})

    with voting_env["app"].test_client() as admin_client:
        admin_client.post("/api/auth/login", json={"roll_no": "ADM001", "password": "Admin@123"})
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "closed"})
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "published"})

        reopen_resp = admin_client.post(f"/api/elections/{voting_env['election_id']}/reopen", json={})
        assert reopen_resp.status_code == 200
        assert "Previous results archived" in reopen_resp.get_json()["message"]
        assert cols["election_archives"].count_documents({"election_id": voting_env["election_id"]}) == 1
        assert cols["votes"].count_documents({}) == 0

    with voting_env["app"].test_client() as client:
        client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        revote = client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c2_id"])})
        assert revote.status_code == 201

    with voting_env["app"].test_client() as admin_client:
        admin_client.post("/api/auth/login", json={"roll_no": "ADM001", "password": "Admin@123"})
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "closed"})
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "rechecking"})

        with voting_env["app"].test_client() as stu_client:
            stu_client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
            hidden = stu_client.get(f"/api/results/student/{voting_env['election_id']}")
            assert hidden.status_code == 403

        adj_resp = admin_client.post(
            f"/api/results/admin/{voting_env['election_id']}/adjust",
            json={
                "post_id": str(voting_env["post1_id"]),
                "candidate_id": str(voting_env["c2_id"]),
                "new_count": 4,
                "reason": "Verified ballot box",
            },
        )
        assert adj_resp.status_code == 200
        admin_client.post(f"/api/elections/{voting_env['election_id']}/status", json={"status": "published"})

    with voting_env["app"].test_client() as stu_client:
        stu_client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        res = stu_client.get(f"/api/results/student/{voting_env['election_id']}")
        assert res.status_code == 200
        assert res.get_json()["posts"][0]["outcome"] == "Winner: Bob"


def test_shift_based_position_eligibility(voting_env):
    """Shift 1 and Shift 2 students can only vote for positions assigned to their shift or Both Shifts."""
    from services.election_service import create_post
    cols = get_collections()

    create_user("STU_S2", "Shift 2 Student", "s2@c.edu", "BCA", "III", "Pass@123", role="student", must_change_password=False, shift=2)

    p_s2_id, _ = create_post(voting_env["election_id"], "Shift 2 Secretary", "shift_2", voting_env["admin_id"])
    p_both_id, _ = create_post(voting_env["election_id"], "Treasurer", "both", voting_env["admin_id"])

    c_s2 = cols["candidates"].insert_one(
        {"election_id": voting_env["election_id"], "post_id": p_s2_id, "name": "S2 Cand", "department": "BCA", "year": "III", "manifesto": "M", "photo": "", "is_active": True}
    ).inserted_id
    c_both = cols["candidates"].insert_one(
        {"election_id": voting_env["election_id"], "post_id": p_both_id, "name": "Both Cand", "department": "BCA", "year": "III", "manifesto": "M", "photo": "", "is_active": True}
    ).inserted_id

    with voting_env["app"].test_client() as s1_client:
        s1_client.post("/api/auth/login", json={"roll_no": "STU001", "password": "Pass@123"})
        blocked = s1_client.post(f"/api/voting/vote/{p_s2_id}", json={"candidate_id": str(c_s2)})
        assert blocked.status_code == 403
        assert "not eligible to vote for this position based on your shift" in blocked.get_json()["error"]

    with voting_env["app"].test_client() as s2_client:
        s2_client.post("/api/auth/login", json={"roll_no": "STU_S2", "password": "Pass@123"})
        blocked = s2_client.post(f"/api/voting/vote/{voting_env['post1_id']}", json={"candidate_id": str(voting_env["c1_id"])})
        assert blocked.status_code == 403

        allowed = s2_client.post(f"/api/voting/vote/{p_both_id}", json={"candidate_id": str(c_both)})
        assert allowed.status_code == 201
