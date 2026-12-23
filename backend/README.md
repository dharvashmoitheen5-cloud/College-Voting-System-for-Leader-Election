# Backend — College Voting System REST API

Python 3 + Flask REST API backed by MongoDB (`college_voting_system`) via PyMongo.

## API Blueprints
- `/api/auth` — CSRF token, public overview, login (5-attempt / 10-min lockout), logout, session check, password change
- `/api/students` — Student dashboard & profile; Admin student CRUD, search/filter, activate/deactivate, bulk CSV import
- `/api/admins` — Admin dashboard stats & Shift 1/2 analytics, admin account creation & activate/deactivate
- `/api/elections` — Election CRUD, draft deletion, status transitions (`draft -> open -> closed -> rechecking -> published`), round archiving & reopening
- `/api/posts` — Dynamic voting position CRUD, shift eligibility (`shift_1`, `shift_2`, `both`), seeding 8 standard posts
- `/api/candidates` — Candidate CRUD, JPG/PNG upload validation (magic bytes + 2 MB limit), photo replacement/removal, delete protection
- `/api/voting` — Secret-ballot ballot retrieval and vote submission (`voter_status` vs. `votes`)
- `/api/results` — Student published results, admin live/recheck results, vote adjustment, archived rounds, CSV export
- `/api/audit` — 200-entry system audit log viewer with search & filters

## Running Tests
```powershell
python -m pytest -v
```
