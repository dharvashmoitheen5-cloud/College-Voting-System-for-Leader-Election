"""
Seed demonstration data: sample students, Shift 1 & Shift 2 elections,
all 8 standard posts per shift, and sample candidates.
"""
from datetime import timedelta
from database.db import create_indexes, get_collections
from services.auth_service import create_user
from services.election_service import DEFAULT_POSTS, seed_default_posts
from utils.decorators import now_ist


def seed_demo():
    """Populate MongoDB with realistic demo students, elections, posts, and candidates."""
    create_indexes()
    cols = get_collections()

    # 1. Seed sample students (must_change_password=False for quick demo login)
    demo_students = [
        ("2413181033001", "Aarav Kumar", "aarav@thenewcollege.edu.in", "BCA", "III BCA", "Student@123", 1),
        ("2413181033002", "Mohamed Irfan", "irfan@thenewcollege.edu.in", "BCA", "III BCA", "Student@123", 1),
        ("2413181033003", "Karthik S", "karthik@thenewcollege.edu.in", "B.Sc CS", "III B.Sc CS", "Student@123", 2),
        ("2413181033004", "Syed Ameen", "ameen@thenewcollege.edu.in", "B.Com", "II B.Com", "Student@123", 2),
    ]
    created_students = 0
    for roll_no, name, email, dept, year, pw, shift in demo_students:
        uid, _ = create_user(
            roll_no=roll_no,
            name=name,
            email=email,
            department=dept,
            year=year,
            password=pw,
            role="student",
            must_change_password=False,
            actor_role="seed_demo",
            shift=shift,
        )
        if uid:
            created_students += 1

    # 2. Seed Shift 1 and Shift 2 elections with all 8 standard posts
    start = now_ist() - timedelta(hours=1)
    end = now_ist() + timedelta(days=2)

    shifts = [
        (1, "Student Leader Election 2026 - Shift 1", "Morning Shift Student Council Election"),
        (2, "Student Leader Election 2026 - Shift 2", "Afternoon Shift Student Council Election"),
    ]

    for shift_num, title, desc in shifts:
        existing = cols["elections"].find_one({"title": title, "shift": shift_num})
        if existing:
            election_id = existing["_id"]
        else:
            res = cols["elections"].insert_one(
                {
                    "title": title,
                    "description": desc,
                    "shift": shift_num,
                    "start_time": start,
                    "end_time": end,
                    "status": "open",
                    "voting_round": 1,
                    "created_at": now_ist(),
                }
            )
            election_id = res.inserted_id

        seed_default_posts(election_id)

        # Add 2 sample candidates for each of the 8 posts if none exist yet
        posts = list(cols["posts"].find({"election_id": election_id}))
        for post in posts:
            if cols["candidates"].count_documents({"post_id": post["_id"]}) == 0:
                cols["candidates"].insert_many(
                    [
                        {
                            "election_id": election_id,
                            "post_id": post["_id"],
                            "name": f"Arjun R ({post['title']} S{shift_num})",
                            "department": "BCA",
                            "year": "III BCA",
                            "manifesto": f"Transparent leadership and student welfare for {post['title']}.",
                            "photo": "",
                            "is_active": True,
                        },
                        {
                            "election_id": election_id,
                            "post_id": post["_id"],
                            "name": f"Imran K ({post['title']} S{shift_num})",
                            "department": "B.Sc CS",
                            "year": "III B.Sc CS",
                            "manifesto": f"Better campus facilities and active student representation for {post['title']}.",
                            "photo": "",
                            "is_active": True,
                        },
                    ]
                )

    print(
        f"Demo data seeded: {created_students} new student(s), "
        f"Shift 1 & Shift 2 elections with {len(DEFAULT_POSTS)} posts each."
    )


if __name__ == "__main__":
    seed_demo()
