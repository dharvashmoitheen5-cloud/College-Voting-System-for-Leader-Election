"""
Application configuration loaded from environment variables.
"""
import os
from datetime import timedelta
from dotenv import load_dotenv

# Load variables from .env file if present
load_dotenv()


class Config:
    """Central Flask configuration class."""

    # Security: read secret key from environment; fallback only for local dev/testing
    SECRET_KEY = os.getenv("SECRET_KEY", "dev-only-change-me-in-env")

    # MongoDB connection settings
    MONGO_URI = os.getenv("MONGO_URI", "mongodb://localhost:27017/")
    MONGO_DB_NAME = os.getenv("MONGO_DB_NAME", "college_voting_system")

    # CORS origins for React frontend (comma-separated)
    CORS_ORIGINS = [
        origin.strip()
        for origin in os.getenv(
            "CORS_ORIGINS",
            "http://localhost:5173,http://127.0.0.1:5173,http://localhost:3000,http://127.0.0.1:3000",
        ).split(",")
        if origin.strip()
    ]

    # Session security settings (30-minute timeout, HttpOnly, SameSite=Lax)
    PERMANENT_SESSION_LIFETIME = timedelta(minutes=30)
    SESSION_COOKIE_HTTPONLY = True
    SESSION_COOKIE_SAMESITE = "Lax"
    SESSION_COOKIE_SECURE = os.getenv("SESSION_COOKIE_SECURE", "False").lower() == "true"

    # File upload settings (candidate photos: jpg/png only, max 2 MB)
    UPLOAD_FOLDER = os.path.join(
        os.path.dirname(os.path.abspath(__file__)), "static", "uploads"
    )
    MAX_CONTENT_LENGTH = 2 * 1024 * 1024  # 2 MB
    ALLOWED_EXTENSIONS = {"jpg", "jpeg", "png"}

    # Login brute-force protection
    MAX_LOGIN_ATTEMPTS = 5
    LOCKOUT_MINUTES = 10

    # Consistent application timezone
    TIMEZONE = "Asia/Kolkata"
