<div align="center">

<img src="frontend/public/logo.png" alt="Python Code Analyzer logo" width="100" />

# Python Code Analyzer

**Analyze Python code, understand its quality, and track your progress — without running the code.**

[**Live Demo**](https://python-code-analyzer.netlify.app/) · [**Source Code**](https://github.com/AzhanBuilds/python_code_analyzer) · [**Deployment Guide**](DEPLOYMENT.md)

</div>

![Python Code Analyzer social preview](frontend/public/og-preview.png)

## About the Project

Python Code Analyzer is a full-stack web application that helps developers find issues in Python code and improve code quality. Paste or upload Python code, click **Analyze Code**, and see a quality score, code metrics, warnings, and suggestions.

It uses Python's `ast` and `tokenize` modules to inspect code. **Your Python code is not executed during analysis.**

Users can create an account, save previous analyses, view dashboard statistics, and change application settings.

## Features

- **Code editor:** Write, paste, or upload `.py` files using the Monaco Editor.
- **Static analysis:** Check Python syntax and inspect code without executing it.
- **Quality score:** Get a score from 0 to 100.
- **Code metrics:** View total lines, imports, loops, conditions, comments, and cyclomatic complexity.
- **Warnings and suggestions:** Find possible issues and ways to improve the code.
- **TODO/FIXME:** Detect TODO and FIXME comments.
- **Accounts:** Register, sign in, sign out, and reset a forgotten password.
- **History:** Save, view, reload, and delete past analyses.
- **Dashboard:** Track analysis totals, average quality, syntax health, and quality trends.
- **Settings:** Manage your profile, security, appearance, editor, and analysis preferences.
- **Responsive design:** Use the application on desktop and mobile screens.

## Technology Stack

| Area | Technologies |
| --- | --- |
| Frontend | React 18, JavaScript, Vite, Tailwind CSS |
| Editor and UI | Monaco Editor, Lucide React |
| Navigation and API | React Router, Axios |
| Backend | Python, Flask, Flask-CORS, Werkzeug |
| Code analysis | Python `ast`, `tokenize`, custom rules engine |
| Database | PostgreSQL, SQLAlchemy, Flask-SQLAlchemy, pg8000 |
| Database migrations | Flask-Migrate, Alembic |
| Testing | Pytest, Vitest, React Testing Library |
| Production server | Gunicorn (Render) |
| Hosting | Netlify (frontend), Render (backend), Neon (database) |
| Email | Brevo API (production password resets) |

## Project Structure

```text
python-code-analyzer/
├── backend/
│   ├── analyzer/        # Python code analysis
│   ├── migrations/      # Database changes
│   ├── models/          # Database models
│   ├── routes/          # API endpoints
│   ├── services/        # Backend services
│   ├── tests/           # Backend tests
│   ├── app.py           # Flask application
│   ├── config.py        # Backend configuration
│   ├── database.py      # Database setup
│   └── requirements.txt
├── frontend/
│   ├── public/          # Logo, preview image, redirects
│   ├── src/
│   │   ├── components/
│   │   ├── context/
│   │   ├── hooks/
│   │   ├── services/
│   │   ├── styles/
│   │   └── utils/
│   ├── index.html
│   └── package.json
├── DEPLOYMENT.md
├── README.md
├── run_all.bat          # Optional Windows startup shortcut
├── run_backend.bat      # Optional Windows backend shortcut
├── run_frontend.bat     # Optional Windows frontend shortcut
└── wsgi.py              # Production backend entry point
```

Generated folders such as `venv/`, `node_modules/`, `dist/`, and `__pycache__/` are not shown.

## Run Locally (Windows)

### 1. Requirements

Install **Python**, **Node.js and npm**, **PostgreSQL**, and **Git**.

### 2. Download the Project

```powershell
git clone https://github.com/AzhanBuilds/python_code_analyzer.git
cd python_code_analyzer
```

### 3. Set Up the Backend

Create a Python virtual environment and install the required packages:

```powershell
python -m venv venv
.\venv\Scripts\python.exe -m pip install -r backend\requirements.txt
```

Configure `backend/.env` using `backend/.env.example` as a guide. Set a local PostgreSQL database connection and a development `SECRET_KEY`. **Never upload your real `.env` file or passwords to GitHub.**

Apply the database migrations:

```powershell
cd backend
..\venv\Scripts\python.exe -m flask --app "app:create_app()" db upgrade
cd ..
```

### 4. Start the Backend

Open a terminal and run the following commands from the project folder:

```powershell
cd backend
python app.py
```

This is the usual way to start the backend if your terminal already uses the project's virtual environment. If not, run `..\venv\Scripts\python.exe app.py` instead.

Backend address: **http://127.0.0.1:5000**

### 5. Start the Frontend

Open a **second terminal** in the project folder:

```powershell
cd frontend
npm.cmd install
npm.cmd run dev
```

Frontend address: **http://localhost:5173**

Keep both terminals running while using the application locally. The Vite development server forwards API requests to the local Flask backend.

> **Windows tip:** `run_backend.bat`, `run_frontend.bat`, and `run_all.bat` are optional shortcuts. You can run the commands manually as shown above.

## Run Tests

**Backend tests** (from the project root):

```powershell
.\venv\Scripts\python.exe -m pytest backend/tests -v
```

**Frontend tests** (from `frontend/`):

```powershell
npm.cmd run test
```

**Frontend production build** (from `frontend/`):

```powershell
npm.cmd run build
```

### Latest Reported Test Results

| Test suite | Result |
| --- | --- |
| Backend (Pytest) | 124 passed |
| Frontend (Vitest) | 118 passed |
| **Total** | **242 passed** |
| Frontend production build | Passed |

These results come from the project's reported verification run; run the tests again after making changes.

## Live Deployment

The application is deployed using these services:

- **Netlify:** Hosts the React frontend and forwards `/api/*` requests to Render.
- **Render:** Runs the Flask API using Gunicorn.
- **Neon:** Stores accounts, analysis history, and user preferences in PostgreSQL.
- **Brevo:** Sends password-reset emails using its HTTPS API.

Visit the app: **https://python-code-analyzer.netlify.app/**

For setup and environment configuration, see [`DEPLOYMENT.md`](DEPLOYMENT.md).

## Security

- Analyzes Python source as data; it does **not** execute submitted code.
- Uses password hashing and authenticated sessions.
- Restricts users to their own saved history and settings.
- Uses HTTPS and secure cookies in production.
- Keeps database and email API credentials in server-side environment variables.

## Author

Developed by **[AzhanBuilds](https://github.com/AzhanBuilds)**.

---

**Python Code Analyzer — Static Analysis • No Code Execution**
