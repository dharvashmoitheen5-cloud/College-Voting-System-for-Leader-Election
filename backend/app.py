"""
Main Flask REST API application factory and CLI commands for the College Voting System.
"""
import os
import click
from flask import Flask, jsonify, request, make_response, send_from_directory
from flask_wtf.csrf import CSRFProtect, CSRFError
from werkzeug.utils import secure_filename
from config import Config
from database.db import create_indexes, ensure_indexes_safe
from routes.auth_api import auth_api_bp
from routes.students_api import students_api_bp
from routes.admins_api import admins_api_bp
from routes.elections_api import elections_api_bp
from routes.posts_api import posts_api_bp
from routes.candidates_api import candidates_api_bp
from routes.voting_api import voting_api_bp
from routes.results_api import results_api_bp
from routes.audit_api import audit_api_bp

try:
    from flask_cors import CORS
except ImportError:  # pragma: no cover - fallback when Flask-Cors is not yet installed
    CORS = None

csrf = CSRFProtect()


def _configure_cors(app):
    """Configure CORS via Flask-Cors (with header-based fallback if package unavailable)."""
    allowed_origins = app.config.get("CORS_ORIGINS", Config.CORS_ORIGINS)
    if CORS is not None:
        CORS(
            app,
            resources={r"/api/*": {"origins": allowed_origins}},
            supports_credentials=True,
        )
        return

    @app.before_request
    def handle_preflight():
        if request.method == "OPTIONS" and request.path.startswith("/api/"):
            origin = request.headers.get("Origin")
            resp = make_response("", 204)
            if origin and origin in allowed_origins:
                resp.headers["Access-Control-Allow-Origin"] = origin
                resp.headers["Access-Control-Allow-Credentials"] = "true"
                resp.headers["Access-Control-Allow-Headers"] = "Content-Type, X-CSRFToken"
                resp.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
                resp.headers["Vary"] = "Origin"
            return resp
        return None

    @app.after_request
    def add_cors_headers(response):
        origin = request.headers.get("Origin")
        if origin and origin in allowed_origins and request.path.startswith("/api/"):
            response.headers["Access-Control-Allow-Origin"] = origin
            response.headers["Access-Control-Allow-Credentials"] = "true"
            response.headers["Access-Control-Allow-Headers"] = "Content-Type, X-CSRFToken"
            response.headers["Access-Control-Allow-Methods"] = "GET, POST, PUT, PATCH, DELETE, OPTIONS"
            response.headers["Vary"] = "Origin"
        return response


def create_app(test_config=None):
    """Create and configure the Flask REST API application instance."""
    app = Flask(__name__, static_folder=None)
    app.config.from_object(Config)

    if test_config:
        app.config.update(test_config)

    _configure_cors(app)

    # Enable CSRF protection on state-changing API requests
    csrf.init_app(app)

    # Register REST API blueprints
    app.register_blueprint(auth_api_bp)
    app.register_blueprint(students_api_bp)
    app.register_blueprint(admins_api_bp)
    app.register_blueprint(elections_api_bp)
    app.register_blueprint(posts_api_bp)
    app.register_blueprint(candidates_api_bp)
    app.register_blueprint(voting_api_bp)
    app.register_blueprint(results_api_bp)
    app.register_blueprint(audit_api_bp)

    # Safely create MongoDB indexes on first run (skip during unit tests with custom DB)
    if not app.config.get("TESTING"):
        ensure_indexes_safe()

    # Serve uploaded candidate photographs securely
    @app.route("/uploads/<path:filename>")
    @app.route("/static/uploads/<path:filename>")
    def serve_upload(filename):
        """Serve validated candidate photographs safely."""
        safe = secure_filename(os.path.basename(filename))
        if not safe:
            return jsonify({"error": "File not found."}), 404
        return send_from_directory(app.config["UPLOAD_FOLDER"], safe)

    @app.route("/api/health")
    def health():
        """Health check endpoint."""
        return jsonify({"status": "ok", "service": "college-voting-system-api"}), 200

    # JSON error handlers (never expose internal stack traces)
    @app.errorhandler(CSRFError)
    def handle_csrf_error(_error):
        return jsonify({"error": "Security token expired or invalid. Please refresh and retry.", "code": "CSRF_ERROR"}), 400

    @app.errorhandler(403)
    def forbidden(_error):
        return jsonify({"error": "You do not have permission to perform this action.", "code": "FORBIDDEN"}), 403

    @app.errorhandler(404)
    def not_found(_error):
        return jsonify({"error": "Requested resource was not found.", "code": "NOT_FOUND"}), 404

    @app.errorhandler(413)
    def payload_too_large(_error):
        return jsonify({"error": "Uploaded file exceeds the 2 MB size limit.", "code": "PAYLOAD_TOO_LARGE"}), 413

    @app.errorhandler(500)
    def server_error(_error):
        return jsonify({"error": "An internal server error occurred.", "code": "SERVER_ERROR"}), 500

    @app.cli.command("init-db")
    def init_db_command():
        """Create all MongoDB collections and indexes."""
        create_indexes()
        click.echo("MongoDB indexes created successfully for 'college_voting_system'.")

    return app


app = create_app()

if __name__ == "__main__":
    app.run(debug=False, host="127.0.0.1", port=5000)
