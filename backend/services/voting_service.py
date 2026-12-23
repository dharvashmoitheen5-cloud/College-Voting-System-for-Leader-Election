"""
Secret-ballot voting service.

SECRET-BALLOT ARCHITECTURE:
1. `voter_status` records WHO has voted in an election (user_id + election_id unique index).
2. `votes` records WHAT candidate was chosen (post_id + candidate_id, NO user_id).
3. Both `voted_at` and `cast_at` are rounded to the minute (`second=0, microsecond=0`)
   so that exact timestamps cannot be used to correlate a vote back to a voter.
"""
from pymongo.errors import DuplicateKeyError
from database.db import get_collections
from services.election_service import is_election_open_now, is_post_eligible_for_shift
from utils.decorators import now_ist, round_to_minute, parse_object_id


def cast_vote(user_id, post_id, candidate_id):
    """
    Cast a single secret-ballot vote for one candidate in an election on behalf
    of the logged-in student. Each student can vote only once per election, and
    only for positions eligible for their registered shift.
    Returns (success_bool, message).
    """
    cols = get_collections()

    user_oid = parse_object_id(user_id)
    post_oid = parse_object_id(post_id)
    candidate_oid = parse_object_id(candidate_id)

    if not user_oid or not post_oid or not candidate_oid:
        return False, "Invalid vote submission."

    # 0. Verify student exists, is active, and read their registered shift
    user = cols["users"].find_one({"_id": user_oid, "role": "student"})
    if not user or not user.get("is_active", True):
        return False, "Active student account required to vote."
    student_shift = user.get("shift", 1)

    # 1. Verify post exists, is enabled, and matches the student's shift
    post = cols["posts"].find_one({"_id": post_oid})
    if not post:
        return False, "Post not found."
    if not post.get("is_active", True):
        return False, "This position is currently disabled."
    if not is_post_eligible_for_shift(post, student_shift):
        return False, "You are not eligible to vote for this position based on your shift."

    # 2. Verify parent election is open AND current IST time is within [start_time, end_time]
    election = cols["elections"].find_one({"_id": post["election_id"]})
    if not is_election_open_now(election):
        return False, "This election is not currently open for voting."

    # 3. Enforce one vote per student per election before inserting
    if cols["voter_status"].find_one(
        {"user_id": user_oid, "election_id": election["_id"]}
    ):
        return False, "You have already cast your vote in this election."

    # 4. Verify candidate is active and belongs to THIS post and election
    candidate = cols["candidates"].find_one(
        {
            "_id": candidate_oid,
            "post_id": post_oid,
            "election_id": election["_id"],
            "is_active": True,
        }
    )
    if not candidate:
        return False, "Invalid candidate."

    # Round timestamp to the minute so voter_status and votes cannot be linked by exact time
    rounded_time = round_to_minute(now_ist())

    # 5. Insert into voter_status FIRST; DuplicateKeyError blocks double voting
    try:
        cols["voter_status"].insert_one(
            {
                "user_id": user_oid,
                "election_id": election["_id"],
                "post_id": post_oid,
                "voted_at": rounded_time,
            }
        )
    except DuplicateKeyError:
        return False, "You have already cast your vote in this election."

    # 6. Insert anonymous ballot into votes ONLY after voter_status succeeds
    cols["votes"].insert_one(
        {
            "post_id": post_oid,
            "candidate_id": candidate_oid,
            "cast_at": rounded_time,
        }
    )

    return True, "Your vote has been recorded."
