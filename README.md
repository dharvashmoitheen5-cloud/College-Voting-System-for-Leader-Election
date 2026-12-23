# College Voting System for Leader Election

**Student:** DHARVESH MOITHEEN H  
**Register Number:** 2413181033005  
**Class:** 3BCA-A  
**Institution:** The New College (Autonomous), Chennai – 600 014, Department of Computer Applications, affiliated to the University of Madras  
**Academic Year:** 2026–2027  

> Academic demonstration prototype, not a certified system for legally binding elections.

## Architecture Overview

- **Frontend (`frontend/`)**: React 18, Vite, React Router v7, Axios, Chart.js, Lucide Icons, HTML5, and modern CSS3 glassmorphism UI.
- **Backend (`backend/`)**: Python 3, Flask REST API, Flask-Cors, Flask-WTF (`CSRFProtect`), Werkzeug password hashing & secure filenames, `python-dotenv`, `Asia/Kolkata` timezone scheduling.
- **Database**: MongoDB (`college_voting_system`) via PyMongo with secret-ballot collection separation (`voter_status` vs. anonymous `votes`), minute-rounded timestamps, and historical `election_archives`.

## Project Structure

```text
college-voting-system/
├── backend/
│   ├── app.py
│   ├── config.py
│   ├── database/
│   ├── routes/
│   ├── services/
│   ├── utils/
│   ├── tests/
│   ├── sample_data/
│   ├── static/uploads/
│   ├── requirements.txt
│   ├── .env.example
│   └── README.md
├── frontend/
│   ├── public/
│   ├── src/
│   │   ├── assets/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── layouts/
│   │   ├── pages/
│   │   ├── routes/
│   │   ├── services/
│   │   ├── styles/
│   │   ├── utils/
│   │   ├── App.jsx
│   │   └── main.jsx
│   ├── index.html
│   ├── package.json
│   └── vite.config.js
└── README.md
```

## Setup & Running (Windows PowerShell)

### 1. Backend Setup (Flask + MongoDB)
```powershell
cd backend
python -m venv venv
.\venv\Scripts\Activate.ps1
pip install -r requirements.txt
Copy-Item .env.example .env
# Edit .env with your SECRET_KEY, MONGO_URI, and initial admin credentials
flask --app app.py init-db
python seed_admin.py
python seed_demo_data.py
python app.py
```
The Flask API runs at `http://127.0.0.1:5000`.

### 2. Frontend Setup (React + Vite)
Open a second terminal:
```powershell
cd frontend
npm install
npm run dev
```
The React app runs at `http://localhost:5173` and proxies `/api` and `/uploads` requests to Flask.

## Running Automated Backend Tests
```powershell
cd backend
python -m pytest -v
```
1. backend
cd c:\cc\college-voting-system\backend
pip install -r requirements.txt
Copy-Item .env.example .env
flask --app app.py init-db
python seed_admin.py
python seed_demo_data.py
python app.py

2. frontend
cd c:\cc\college-voting-system\frontend
npm install
npm run dev