"""
Election, post, candidate, rechecking, archiving, and result tallying service.
"""
import os
from datetime import datetime, timedelta
from database.db import get_collections
from services.auth_service import log_audit
from utils.decorators import IST, now_ist, to_ist, serialize_dt, round_to_minute, parse_object_id

# Standard 8 posts seeded for both Shift 1 and Shift 2 elections
DEFAULT_POSTS = [
    "President",
    "Vice President",
    "Chairman",
    "Vice Chairman",
    "General Secretary",
    "Sports Secretary",
    "Cultural Secretary",
    "Department Secretary",
]

ALLOWED_STATUSES = ("draft", "open", "closed", "rechecking", "published")
ALLOWED_SHIFT_ASSIGNMENTS = ("shift_1", "shift_2", "both")
SHIFT_LABELS = {
    "shift_1": "Shift 1 Only",
    "shift_2": "Shift 2 Only",
    "both": "Both Shifts",
}

# Enforced lifecycle transitions (with direct publish allowed from open if end_time passed)
VALID_TRANSITIONS = {
    "draft": ("open",),
    "open": ("closed",),
    "closed": ("rechecking", "published"),
    "rechecking": ("published",),
    "published": ("rechecking",),
}


def is_post_eligible_for_shift(post, student_shift):
    """Return True if a position is active and assigned to the student's shift."""
    if not post or not post.get("is_active", True):
        return False
    assignment = post.get("shift_assignment", "both")
    if assignment == "both":
        return True
    if assignment == "shift_1" and int(student_shift or 1) == 1:
        return True
    if assignment == "shift_2" and int(student_shift or 1) == 2:
        return True
    return False


def parse_ist_datetime(dt_string):
    """Parse an HTML datetime-local or ISO-8601 string into Asia/Kolkata datetime."""
    if not dt_string:
        return None
    raw = str(dt_string).strip()
    for fmt in ("%Y-%m-%dT%H:%M", "%Y-%m-%dT%H:%M:%S", "%Y-%m-%d %H:%M", "%Y-%m-%d %H:%M:%S"):
        try:
            naive = datetime.strptime(raw, fmt)
            return naive.replace(tzinfo=IST)
        except ValueError:
            continue
    try:
        parsed = datetime.fromisoformat(raw.replace("Z", "+00:00"))
        if parsed.tzinfo is None:
            return parsed.replace(tzinfo=IST)
        return parsed.astimezone(IST)
    except ValueError:
        return None


def serialize_election(election_doc):
    """Serialize an election document into JSON-friendly dictionary."""
    if not election_doc:
        return None
    current_time = now_ist()
    start_ist = to_ist(election_doc.get("start_time"))
    end_ist = to_ist(election_doc.get("end_time"))
    return {
        "id": str(election_doc["_id"]),
        "title": election_doc.get("title", ""),
        "description": election_doc.get("description", ""),
        "shift": election_doc.get("shift", 1),
        "status": election_doc.get("status", "draft"),
        "voting_round": election_doc.get("voting_round", 1),
        "start_time": serialize_dt(start_ist),
        "end_time": serialize_dt(end_ist),
        "start_time_local": start_ist.strftime("%Y-%m-%dT%H:%M") if start_ist else "",
        "end_time_local": end_ist.strftime("%Y-%m-%dT%H:%M") if end_ist else "",
        "is_open_now": is_election_open_now(election_doc),
        "voting_ended": end_ist is not None and current_time > end_ist,
        "created_at": serialize_dt(election_doc.get("created_at")),
    }


def create_election(title, description, shift, start_dt, end_dt, actor_id):
    """
    Validate and insert a new election in 'draft' status.
    Returns (election_id_or_None, error_message_or_None).
    """
    cols = get_collections()
    clean_title = (title or "").strip()
    clean_desc = (description or "").strip()

    if not clean_title or len(clean_title) < 3:
        return None, "Election title must be at least 3 characters."

    if shift not in (1, 2):
        return None, "Shift must be 1 or 2."

    if not start_dt or not end_dt:
        return None, "Valid start and end date-times are required."

    if start_dt >= end_dt:
        return None, "Start time must be earlier than end time."

    result = cols["elections"].insert_one(
        {
            "title": clean_title,
            "description": clean_desc,
            "shift": shift,
            "start_time": start_dt,
            "end_time": end_dt,
            "status": "draft",
            "voting_round": 1,
            "created_at": now_ist(),
        }
    )
    log_audit(actor_id, "admin", "create_election", "election", result.inserted_id)
    return result.inserted_id, None


def update_election(election_id, title, description, shift, start_dt, end_dt, actor_id):
    """Update an existing election's details and schedule."""
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    if not election_oid:
        return False, "Invalid election ID."

    election = cols["elections"].find_one({"_id": election_oid})
    if not election:
        return False, "Election not found."

    clean_title = (title or "").strip()
    if not clean_title or len(clean_title) < 3:
        return False, "Election title must be at least 3 characters."

    if shift not in (1, 2):
        return False, "Shift must be 1 or 2."

    if not start_dt or not end_dt or start_dt >= end_dt:
        return False, "Valid start and end date-times are required (start must be before end)."

    cols["elections"].update_one(
        {"_id": election_oid},
        {
            "$set": {
                "title": clean_title,
                "description": (description or "").strip(),
                "shift": shift,
                "start_time": start_dt,
                "end_time": end_dt,
            }
        },
    )
    log_audit(actor_id, "admin", "edit_election", "election", election_oid)
    return True, "Election updated successfully."


def delete_draft_election(election_id, actor_id):
    """Delete an election ONLY if it is still in 'draft' status."""
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    election = cols["elections"].find_one({"_id": election_oid}) if election_oid else None
    if not election or election.get("status") != "draft":
        return False, "Only draft elections can be deleted."

    cols["posts"].delete_many({"election_id": election_oid})
    cols["candidates"].delete_many({"election_id": election_oid})
    cols["elections"].delete_one({"_id": election_oid})
    log_audit(actor_id, "admin", "delete_draft_election", "election", election_oid)
    return True, "Draft election deleted."


def create_post(election_id, title, shift_assignment="both", actor_id=None):
    """Create a dynamic voting position with shift eligibility."""
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    clean_title = (title or "").strip()
    if not election_oid or not cols["elections"].find_one({"_id": election_oid}):
        return None, "Invalid election selected."
    if not clean_title:
        return None, "Position title is required."
    if shift_assignment not in ALLOWED_SHIFT_ASSIGNMENTS:
        return None, "Invalid shift assignment."

    res = cols["posts"].insert_one(
        {
            "election_id": election_oid,
            "title": clean_title,
            "shift_assignment": shift_assignment,
            "is_active": True,
        }
    )
    if actor_id:
        log_audit(actor_id, "admin", "create_post", "post", res.inserted_id)
    return res.inserted_id, None


def update_post(post_id, title, shift_assignment, actor_id=None):
    """Update an existing voting position's title and shift assignment."""
    cols = get_collections()
    post_oid = parse_object_id(post_id)
    clean_title = (title or "").strip()
    if not post_oid or not cols["posts"].find_one({"_id": post_oid}):
        return False, "Position not found."
    if not clean_title:
        return False, "Position title is required."
    if shift_assignment not in ALLOWED_SHIFT_ASSIGNMENTS:
        return False, "Invalid shift assignment."

    cols["posts"].update_one(
        {"_id": post_oid},
        {"$set": {"title": clean_title, "shift_assignment": shift_assignment}},
    )
    if actor_id:
        log_audit(actor_id, "admin", "edit_post", "post", post_oid)
    return True, f"Position '{clean_title}' updated."


def toggle_post_active(post_id, actor_id=None):
    """Enable or disable a voting position."""
    cols = get_collections()
    post_oid = parse_object_id(post_id)
    post = cols["posts"].find_one({"_id": post_oid}) if post_oid else None
    if not post:
        return False, "Position not found."

    new_state = not post.get("is_active", True)
    cols["posts"].update_one({"_id": post_oid}, {"$set": {"is_active": new_state}})
    if actor_id:
        log_audit(
            actor_id,
            "admin",
            "enable_post" if new_state else "disable_post",
            "post",
            post_oid,
        )
    return True, f"Position {'enabled' if new_state else 'disabled'}."


def delete_post(post_id, actor_id=None):
    """Delete a voting position only if no votes have been recorded for it."""
    cols = get_collections()
    post_oid = parse_object_id(post_id)
    post = cols["posts"].find_one({"_id": post_oid}) if post_oid else None
    if not post:
        return False, "Position not found."

    vote_count = cols["votes"].count_documents({"post_id": post_oid})
    voter_count = cols["voter_status"].count_documents({"post_id": post_oid})
    if vote_count > 0 or voter_count > 0:
        return False, "Cannot delete position because votes have already been recorded for it."

    cols["candidates"].delete_many({"post_id": post_oid})
    cols["posts"].delete_one({"_id": post_oid})
    if actor_id:
        log_audit(actor_id, "admin", "delete_post", "post", post_oid)
    return True, f"Position '{post['title']}' deleted."


def delete_candidate(candidate_id, actor_id=None, upload_folder=None):
    """Delete a candidate only if no votes have been cast for them."""
    cols = get_collections()
    cand_oid = parse_object_id(candidate_id)
    cand = cols["candidates"].find_one({"_id": cand_oid}) if cand_oid else None
    if not cand:
        return False, "Candidate not found."

    vote_count = cols["votes"].count_documents({"candidate_id": cand_oid})
    if vote_count > 0:
        return False, "Cannot delete candidate because votes have already been recorded for them. Deactivate instead."

    old_photo = cand.get("photo", "")
    if old_photo and upload_folder:
        old_path = os.path.join(upload_folder, old_photo)
        if os.path.isfile(old_path):
            os.remove(old_path)

    cols["candidates"].delete_one({"_id": cand_oid})
    if actor_id:
        log_audit(actor_id, "admin", "delete_candidate", "candidate", cand_oid)
    return True, f"Candidate '{cand['name']}' deleted."


def seed_default_posts(election_id, actor_id=None):
    """
    Add the standard 8 leader election posts to the given election if missing.
    Returns the number of newly created posts.
    """
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    if not election_oid:
        return 0

    election = cols["elections"].find_one({"_id": election_oid})
    default_shift = f"shift_{election.get('shift', 1)}" if election else "both"

    existing_titles = {
        p["title"].lower()
        for p in cols["posts"].find({"election_id": election_oid})
    }
    added = 0
    for title in DEFAULT_POSTS:
        if title.lower() not in existing_titles:
            res = cols["posts"].insert_one(
                {
                    "election_id": election_oid,
                    "title": title,
                    "shift_assignment": default_shift,
                    "is_active": True,
                }
            )
            if actor_id:
                log_audit(actor_id, "admin", "create_post", "post", res.inserted_id)
            added += 1
    return added


def transition_election_status(election_id, next_status, actor_id):
    """
    Advance an election through draft -> open -> closed -> rechecking -> published.
    Also allows publishing directly from 'open' once the voting end_time has passed.
    Returns (success_bool, message).
    """
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    if not election_oid:
        return False, "Invalid election ID."

    if next_status not in ALLOWED_STATUSES:
        return False, "Invalid status requested."

    election = cols["elections"].find_one({"_id": election_oid})
    if not election:
        return False, "Election not found."

    current_status = election["status"]
    allowed_next = VALID_TRANSITIONS.get(current_status, ())
    end_time = to_ist(election.get("end_time"))
    voting_ended = end_time is not None and now_ist() > end_time

    if next_status not in allowed_next:
        if not (current_status == "open" and next_status == "published" and voting_ended):
            return (
                False,
                f"Cannot change status from '{current_status}' to '{next_status}'.",
            )

    cols["elections"].update_one(
        {"_id": election_oid}, {"$set": {"status": next_status}}
    )
    log_audit(
        actor_id,
        "admin",
        f"election_status_{next_status}",
        "election",
        election_oid,
    )
    return True, f"Election status updated to '{next_status}'."


def reopen_and_clear_election(election_id, actor_id, new_end_dt=None):
    """
    Archive the current results snapshot into `election_archives`, clear active
    session votes/voter_status for this election, increment voting_round, and
    reopen voting so students can participate again without losing historical data.
    """
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    if not election_oid:
        return False, "Invalid election ID."

    election = cols["elections"].find_one({"_id": election_oid})
    if not election:
        return False, "Election not found."

    if election.get("status") not in ("closed", "rechecking", "published"):
        return False, "Only closed, under-rechecking, or published elections can be reopened and cleared."

    posts = list(cols["posts"].find({"election_id": election_oid}))
    post_ids = [p["_id"] for p in posts]

    # Archive current results before clearing active session votes
    snapshot = get_election_results(election_id)
    archived_votes = cols["votes"].count_documents({"post_id": {"$in": post_ids}}) if post_ids else 0
    archived_voters = cols["voter_status"].count_documents({"election_id": election_oid})
    current_round = election.get("voting_round", 1)

    cols["election_archives"].insert_one(
        {
            "election_id": election_oid,
            "voting_round": current_round,
            "previous_status": election.get("status"),
            "archived_votes_count": archived_votes,
            "archived_voters_count": archived_voters,
            "posts_snapshot": snapshot["posts"] if snapshot else [],
            "archived_by": parse_object_id(actor_id),
            "archived_at": now_ist(),
        }
    )

    # Clear active session ballots and voter_status for this election only
    if post_ids:
        cols["votes"].delete_many({"post_id": {"$in": post_ids}})
        cols["voter_status"].delete_many({"post_id": {"$in": post_ids}})
    cols["voter_status"].delete_many({"election_id": election_oid})

    current_time = now_ist()
    end_time = new_end_dt or to_ist(election.get("end_time"))
    if not end_time or end_time <= current_time:
        end_time = current_time + timedelta(hours=24)

    cols["elections"].update_one(
        {"_id": election_oid},
        {
            "$set": {
                "status": "open",
                "end_time": end_time,
                "voting_round": current_round + 1,
            }
        },
    )
    log_audit(actor_id, "admin", "reopen_clear_results", "election", election_oid)
    return True, f"Previous results archived (Round {current_round}) and voting reopened for Round {current_round + 1}."


def adjust_candidate_votes(election_id, post_id, candidate_id, new_count, reason, actor_id):
    """
    Allow admin to verify/correct a candidate's vote count while an election is
    closed or under rechecking. Logs the exact adjustment in audit_logs.
    """
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    post_oid = parse_object_id(post_id)
    cand_oid = parse_object_id(candidate_id)

    if not election_oid or not post_oid or not cand_oid:
        return False, "Invalid ID provided."

    election = cols["elections"].find_one({"_id": election_oid})
    if not election or election.get("status") not in ("closed", "rechecking"):
        return False, "Results can only be adjusted when election is closed or under rechecking."

    candidate = cols["candidates"].find_one(
        {"_id": cand_oid, "post_id": post_oid, "election_id": election_oid}
    )
    if not candidate:
        return False, "Candidate not found for this post."

    if new_count < 0:
        return False, "Vote count cannot be negative."

    current_count = cols["votes"].count_documents(
        {"post_id": post_oid, "candidate_id": cand_oid}
    )
    diff = new_count - current_count
    if diff > 0:
        rounded = round_to_minute(now_ist())
        cols["votes"].insert_many(
            [
                {
                    "post_id": post_oid,
                    "candidate_id": cand_oid,
                    "cast_at": rounded,
                    "recheck_adjusted": True,
                }
                for _ in range(diff)
            ]
        )
    elif diff < 0:
        to_remove = list(cols["votes"].find({"post_id": post_oid, "candidate_id": cand_oid}))[: abs(diff)]
        for doc in to_remove:
            cols["votes"].delete_one({"_id": doc["_id"]})

    clean_reason = (reason or "Admin recheck verification").strip()
    log_audit(
        actor_id,
        "admin",
        f"recheck_adjust_votes:{current_count}->{new_count}",
        "candidate",
        f"{cand_oid} ({clean_reason})",
    )
    return True, f"Updated '{candidate['name']}' votes from {current_count} to {new_count}."


def is_election_open_now(election):
    """Return True if election status is 'open' and server IST time is within [start, end]."""
    if not election or election.get("status") != "open":
        return False
    current = now_ist()
    start = to_ist(election.get("start_time"))
    end = to_ist(election.get("end_time"))
    if not start or not end:
        return False
    return start <= current <= end


def get_election_results(election_id):
    """
    Compute per-post vote counts, percentages, winner/tie status, and overall turnout.
    Reads only from 'votes' (no user reference) for counts, and 'voter_status' for turnout.
    """
    cols = get_collections()
    election_oid = parse_object_id(election_id)
    if not election_oid:
        return None

    election = cols["elections"].find_one({"_id": election_oid})
    if not election:
        return None

    posts = list(cols["posts"].find({"election_id": election_oid}))
    post_ids = [p["_id"] for p in posts]

    # Count unique voters who cast at least one ballot in this election
    total_students = cols["users"].count_documents({"role": "student", "is_active": True})
    if post_ids:
        voter_user_ids = cols["voter_status"].distinct("user_id", {"post_id": {"$in": post_ids}})
        unique_voters = len(voter_user_ids)
    else:
        voter_user_ids = []
        unique_voters = 0

    turnout_pct = round((unique_voters / total_students) * 100, 1) if total_students > 0 else 0.0

    # Shift-wise turnout breakdown (computed anonymously in aggregate)
    shift_stats = {}
    for shift_num in (1, 2):
        shift_total = cols["users"].count_documents(
            {"role": "student", "is_active": True, "shift": shift_num}
        )
        if voter_user_ids:
            shift_voted = cols["users"].count_documents(
                {"_id": {"$in": voter_user_ids}, "role": "student", "shift": shift_num}
            )
        else:
            shift_voted = 0
        shift_stats[f"shift_{shift_num}"] = {
            "total_students": shift_total,
            "voted_students": shift_voted,
            "turnout_pct": round((shift_voted / shift_total) * 100, 1) if shift_total > 0 else 0.0,
        }

    post_results = []
    total_votes_cast = 0
    for post in posts:
        candidates = list(
            cols["candidates"].find({"election_id": election_oid, "post_id": post["_id"]})
        )
        # Tally votes from the anonymous votes collection
        tally = []
        total_post_votes = 0
        for cand in candidates:
            count = cols["votes"].count_documents(
                {"post_id": post["_id"], "candidate_id": cand["_id"]}
            )
            total_post_votes += count
            tally.append(
                {
                    "candidate_id": str(cand["_id"]),
                    "name": cand["name"],
                    "department": cand.get("department", ""),
                    "year": cand.get("year", ""),
                    "photo": cand.get("photo", ""),
                    "is_active": cand.get("is_active", True),
                    "votes": count,
                    "percentage": 0.0,
                    "is_winner": False,
                }
            )

        total_votes_cast += total_post_votes

        # Compute percentages and determine winner or tie
        max_votes = max((c["votes"] for c in tally), default=0)
        winners = [c for c in tally if c["votes"] == max_votes and max_votes > 0]
        is_tie = len(winners) > 1

        for c in tally:
            if total_post_votes > 0:
                c["percentage"] = round((c["votes"] / total_post_votes) * 100, 1)
            if c["votes"] == max_votes and max_votes > 0:
                c["is_winner"] = True

        # Sort highest votes first for clear presentation
        tally.sort(key=lambda item: item["votes"], reverse=True)

        if max_votes == 0:
            outcome = "No votes cast"
        elif is_tie:
            names = ", ".join(w["name"] for w in winners)
            outcome = f"Tie ({names})"
        else:
            outcome = f"Winner: {winners[0]['name']}"

        post_results.append(
            {
                "post_id": str(post["_id"]),
                "post_title": post["title"],
                "shift_assignment": post.get("shift_assignment", "both"),
                "is_active": post.get("is_active", True),
                "total_votes": total_post_votes,
                "is_tie": is_tie,
                "outcome": outcome,
                "candidates": tally,
            }
        )

    return {
        "election": serialize_election(election),
        "raw_election": election,
        "total_students": total_students,
        "unique_voters": unique_voters,
        "total_votes_cast": total_votes_cast,
        "turnout_pct": turnout_pct,
        "shift_stats": shift_stats,
        "posts": post_results,
    }
