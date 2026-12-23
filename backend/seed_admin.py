"""
Seed the very first administrator account from environment variables.
Never hard-code admin passwords in source code.
"""
import os
import sys
from dotenv import load_dotenv
from database.db import create_indexes
from services.auth_service import create_user


def seed_first_admin():
    """Read admin credentials from .env and create the initial admin if absent."""
    load_dotenv()
    create_indexes()

    roll_no = os.getenv("ADMIN_ROLL_NO", "").strip()
    name = os.getenv("ADMIN_NAME", "").strip()
    email = os.getenv("ADMIN_EMAIL", "").strip()
    password = os.getenv("ADMIN_PASSWORD", "").strip()

    if not roll_no or not name or not password:
        print("Error: Set ADMIN_ROLL_NO, ADMIN_NAME, and ADMIN_PASSWORD in your .env file.")
        sys.exit(1)

    user_id, err = create_user(
        roll_no=roll_no,
        name=name,
        email=email,
        department="Administration",
        year="Staff",
        password=password,
        role="admin",
        must_change_password=True,
        actor_role="seed_script",
    )
    if err:
        print(f"Seed admin notice: {err}")
    else:
        print(f"First admin '{roll_no}' created successfully (ID: {user_id}).")


if __name__ == "__main__":
    seed_first_admin()
