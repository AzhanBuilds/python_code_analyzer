# Python Code Analyzer — Production Deployment Guide

This document provides a provider-independent deployment guide and architectural reference for the Python Code Analyzer application.

---

## 1. Hosting Architecture Comparison

### Option A: Same-Origin Deployment via Reverse Proxy (Recommended for Single Host / VPS)
In this architecture, a reverse proxy (such as **Caddy** or **Nginx**) runs on a single server, serving compiled static frontend files and routing `/api/*` traffic to the backend WSGI server.

```
                    Internet (HTTPS :443)
                             │
                             ▼
                 ┌───────────────────────┐
                 │ Reverse Proxy (Caddy) │
                 │ Auto-TLS / SSL        │
                 └───────────┬───────────┘
                             │
              ┌──────────────┴──────────────┐
              │                             │
              ▼                             ▼
       /api/* requests             Static Web Assets
              │                    (/* -> /index.html)
              ▼                             │
    ┌───────────────────┐                   ▼
    │ Flask WSGI Server │          ┌─────────────────┐
    │ (Gunicorn/Waitress│          │  frontend/dist  │
    │  on 127.0.0.1:5000│          └─────────────────┘
    └─────────┬─────────┘
              │
              ▼
    ┌───────────────────┐
    │ PostgreSQL DB     │
    │ (pg8000 driver)   │
    └───────────────────┘
```

- **Pros:**
  - **No Cross-Origin Cookie Complexities:** Both frontend and backend share the exact same domain (e.g. `codeanalyzer.yourdomain.com`). Cookies use standard `SameSite=Lax` without needing cross-site permissions or being blocked by Safari/iOS Intelligent Tracking Prevention (ITP).
  - **Simple CORS:** No CORS configuration required because the frontend talks to `/api` on its own origin.
  - **Single Host / Low Cost:** Can be hosted on a single inexpensive VPS ($4–$5/month on Hetzner, DigitalOcean, or Linode) or a student GitHub Student Developer Pack credit.
- **Cons:**
  - Requires managing a virtual server or container environment.

---

### Option B: Split Frontend / Backend Cloud PaaS (Recommended for Student Free/Low-Tier)
In this architecture, the frontend is deployed on an edge CDN static host, the backend runs on a managed container/PaaS, and the database is hosted on a serverless/managed PostgreSQL provider.

- **Frontend:** Netlify, Vercel, or Cloudflare Pages (Free tiers with global CDN & automated Git deployments).
- **Backend API:** Render, Railway, or Fly.io (Web Service running Gunicorn).
- **Database:** Neon, Supabase, or Railway (PostgreSQL with `pg8000` compatibility).
- **Email:** Gmail SMTP with 16-character App Password, or Brevo / SendGrid (Free tier 100–300 emails/day).

```
  [User Browser]
    │          │
    │ HTTPS    │ HTTPS (CORS + Credentials)
    ▼          ▼
┌─────────┐  ┌──────────────────┐      ┌─────────────┐
│ Netlify │  │ Render / Railway │ ──── │ Neon / PG   │
│ Vercel  │  │ Flask (Gunicorn) │      │ PostgreSQL  │
└─────────┘  └──────────────────┘      └─────────────┘
```

- **Pros:**
  - **Zero Server Management:** Automated builds on git push, zero OS maintenance.
  - **Generous Free Tiers:** Suitable for student portfolio projects without upfront credit card requirements.
- **Key Caveats & Limitations to Verify:**
  1. **Cross-Site Cookies:** Requires `SESSION_COOKIE_SAMESITE=None` and `SESSION_COOKIE_SECURE=true` because frontend (`app.vercel.app`) and backend (`api.onrender.com`) have distinct domains.
  2. **Browser Cookie Blocking:** Some privacy-focused browsers block third-party cookies by default unless both services share a custom root domain (e.g. `app.yourdomain.com` and `api.yourdomain.com`).
  3. **Cold Starts:** Free tiers on Render/Koyeb spin down after 15 minutes of inactivity, resulting in a 30–50 second delay on initial request wake-up.

---

## 2. Environment Variables Specification

### 2.1 Backend Environment Variables (`backend/.env`)

| Variable | Required in Prod | Example / Default | Description |
|---|:---:|---|---|
| `FLASK_ENV` | **Yes** | `production` | Enforces production security checks |
| `FLASK_DEBUG` | **Yes** | `false` | Must be false in production |
| `SECRET_KEY` | **Yes** | `[32-byte hex]` | Session signing secret; minimum 16 chars; dev keys rejected |
| `DATABASE_URL` | **Yes** | `postgresql+pg8000://user:pass@host:5432/db` | Database connection URI standardized on pure-Python `pg8000` |
| `FRONTEND_URL` | **Yes** | `https://your-domain.com` | Base frontend URL for reset links and CORS |
| `CORS_ORIGINS` | **Yes** | `https://your-domain.com` | Comma-separated list of allowed origins |
| `SESSION_COOKIE_SECURE` | **Yes** | `true` | Requires HTTPS transmission for session cookies |
| `SESSION_COOKIE_SAMESITE`| **Yes** | `Lax` (same-origin) or `None` (split) | SameSite cookie policy |
| `SESSION_COOKIE_DOMAIN` | No | `.yourdomain.com` | Optional shared domain for subdomains |
| `SMTP_HOST` | Conditional | `smtp.gmail.com` | Outbound mail server for password reset |
| `SMTP_PORT` | Conditional | `587` | Outbound mail port (587 STARTTLS) |
| `SMTP_USERNAME` | Conditional | `your-email@gmail.com` | SMTP authentication username |
| `SMTP_PASSWORD` | Conditional | `[16-char app password]` | SMTP authentication app password |
| `SMTP_USE_TLS` | Conditional | `true` | Enable STARTTLS |
| `SMTP_FROM_EMAIL` | Conditional | `your-email@gmail.com` | Sender address |
| `AUTO_CREATE_TABLES` | No | `false` | Must remain `false` in production (migrations used instead) |
| `AUTH_LOGIN_RATE_LIMIT_MAX` | No | `10` | Max login attempts per window |
| `AUTH_LOGIN_RATE_LIMIT_WINDOW` | No | `60` | Login window in seconds |

### 2.2 Frontend Environment Variables (`frontend/.env.production`)

| Variable | Required in Prod | Example | Description |
|---|:---:|---|---|
| `VITE_API_BASE_URL` | **Yes** | `/api` (same-origin) or `https://api.domain.com` | Target API base URL |

---

## 3. Database Migration Lifecycle

### 3.1 Migration Scripts
The project uses Flask-Migrate (Alembic) with 5 sequential revisions in `backend/migrations/versions/`:
1. `001_create_users_table.py` — Users table with PBKDF2 password hashing
2. `002_create_analysis_history.py` — Analysis history records and relationship
3. `003_create_user_preferences.py` — User appearance and editor preferences
4. `004_add_analysis_preferences.py` — Extended analysis configuration columns
5. `005_create_password_reset_tokens.py` — SHA-256 hashed single-use reset tokens

### 3.2 Pre-Deploy Migration Execution
In production, database migrations **must execute as a pre-deploy step** before application workers start. Automatic schema modification during app startup is disabled in production to prevent worker race conditions.

**Command to run migrations:**
```bash
# Set environment
export FLASK_APP=wsgi.py
export FLASK_ENV=production

# Apply all pending migrations to HEAD
flask db upgrade
```

### 3.3 Backup & Rollback Procedures

#### Database Backup (Before Upgrades)
```bash
# Dump complete PostgreSQL database to compressed archive
pg_dump -h <host> -U <user> -d <dbname> -F c -b -v -f "backup_$(date +%Y%m%d_%H%M%S).dump"
```

#### Migration Rollback (If needed)
```bash
# Downgrade by one revision
flask db downgrade

# Or downgrade to a specific revision ID (e.g. 004_add_analysis_preferences)
flask db downgrade 004_add_analysis_preferences
```

#### Database Restore (Catastrophic Recovery)
```bash
# Restore schema and data from dump archive
pg_restore -h <host> -U <user> -d <dbname> -v -c "backup_20261123.dump"
```

---

## 4. Production Build & Server Execution

### 4.1 Frontend Build
```bash
cd frontend
npm ci
npm run build
```
- Output folder: `frontend/dist`
- SPA Route Fallback: `frontend/public/_redirects` ensures all non-asset routes route to `/index.html` with HTTP 200.

### 4.2 Backend Execution

#### Linux / Container (Gunicorn)
```bash
# Recommended production command: 2-4 workers, gthread or sync worker
gunicorn --bind 0.0.0.0:5000 wsgi:app \
  --workers 2 \
  --threads 4 \
  --timeout 60 \
  --access-logfile - \
  --error-logfile -
```

#### Windows / Cross-Platform (Waitress)
```bash
# Executes WSGI entrypoint with Waitress
python wsgi.py
```

---

## 5. Security & Rate Limiting in Production

1. **Secret Key:** Must be generated randomly using `secrets.token_hex(32)`. The app refuses to start in production if the default development key is detected.
2. **Rate Limiting:** The backend includes thread-safe sliding window rate limiters for authentication (`auth_rate_limiter`) and password resets (`password_reset_rate_limiter`).
   - *Single-process / Waitress / Single Gunicorn worker:* Works out-of-the-box in memory.
   - *Multi-worker / Multiple Horizontally Scaled Replicas:* In-memory rate limits apply per-worker. For distributed environments with high horizontal scale, rate limiting can be backed by Redis.
3. **CSRF & Security Headers:**
   - Origin and Referer headers verified on all state-changing endpoints (`POST`, `PUT`, `PATCH`, `DELETE`).
   - Responses include `X-Content-Type-Options: nosniff`, `X-Frame-Options: DENY`, `Referrer-Policy: strict-origin-when-cross-origin`, and `Cache-Control: no-store` on all `/api/*` endpoints.

---

## 6. Pre-Flight & Post-Deployment Smoke Testing Checklist

- [ ] **Health Check:** `curl -i https://<api-domain>/api/health` returns `{"service":"python-code-analyzer","status":"ok"}` with HTTP 200.
- [ ] **SPA Route Refresh:** Direct navigation to `https://<domain>/dashboard` and `https://<domain>/analyzer` reloads properly without 404.
- [ ] **User Registration:** Register a new user account with display name and strong password. Verify password hash is not exposed.
- [ ] **User Authentication & Session:** Log in, refresh browser, and verify session persistence via cookie.
- [ ] **Code Analysis:** Submit sample Python code; verify AST static analysis metrics, suggestions, and score.
- [ ] **Analysis History:** Save analysis, verify it appears in History and Dashboard KPI widgets, and verify deletion.
- [ ] **Theme Persistence:** Toggle between Graphite Mist + Teal light theme and dark theme; verify theme persists across reload.
- [ ] **Password Reset:** Submit forgot password request; verify receipt of email (if SMTP enabled) and single-use token redemption.

---

## 7. Cloud Deployment Walkthrough (Netlify + Render + Neon)

If deploying to **Netlify (Frontend) + Render (Backend) + Neon (PostgreSQL)**:

### 7.1 Neon PostgreSQL Setup
1. Create a free Neon project and database (PostgreSQL 16).
2. Copy the connection string (`postgresql://<user>:<password>@<ep-host>.neon.tech/<dbname>?sslmode=require`).
3. `backend/config.py` automatically converts `postgresql://` to `postgresql+pg8000://`, strips `sslmode` / `channel_binding` query parameters, and configures `ssl_context` + `pool_pre_ping=True` for Neon auto-suspend compatibility.
4. **Local Database Preservation:** Never copy local development user rows into production.

### 7.2 Render Free Backend Web Service Setup
- **Root Directory:** `.` (repository root)
- **Runtime:** Python 3 (set `PYTHON_VERSION=3.12.8` in Render Environment Variables)
- **Build Command:** `pip install -r backend/requirements.txt`
- **Start Command (1 worker, 2 threads for process-local rate limiting):**
  ```bash
  gunicorn --bind 0.0.0.0:$PORT wsgi:app --workers 1 --threads 2 --timeout 120 --access-logfile - --error-logfile -
  ```
  > **Scaling Note:** Because `auth_rate_limiter` and `password_reset_rate_limiter` use process-local in-memory storage, keep `--workers 1`. Configure shared rate-limit storage (e.g., Redis) before adding multiple Gunicorn workers or replicas.
- **Health Check Path:** `/api/health`
- **Email Delivery on Render Free:** Render Free blocks outbound SMTP ports (25, 465, 587). Set `EMAIL_PROVIDER=brevo`, `BREVO_API_KEY`, and `BREVO_SENDER_EMAIL` to send password-reset emails over HTTPS (port 443).
- **Reverse Proxy Trust:** `TRUSTED_PROXY_COUNT=1` (default) trusts only Render's edge proxy hop and prevents client-supplied `X-Forwarded-For` spoofing.

### 7.3 Running Neon Migrations Safely (No Render Free Shell)
Render Free does not include interactive Shell access or one-off jobs. Run production migrations explicitly from a controlled local or CI environment targeting **only** Neon (never overwriting your local `backend/.env` database):
```powershell
# PowerShell (temporary session env vars only — preserves local backend/.env)
$env:FLASK_APP = "wsgi.py"
$env:FLASK_ENV = "production"
$env:SECRET_KEY = "<your-production-secret-key>"
$env:DATABASE_URL = "postgresql://<neon-user>:<neon-password>@<ep-host>.neon.tech/<dbname>?sslmode=require"

# Verify target database before migrating, then upgrade
python -m flask db current
python -m flask db upgrade
```

### 7.4 Netlify Free Frontend Setup & Same-Origin API Proxy
- **Base directory:** `frontend`
- **Build command:** `npm ci && npm run build`
- **Publish directory:** `frontend/dist`
- **Same-Origin API Proxy (`frontend/public/_redirects`):**
  Place the API proxy rule **above** the React Router fallback once your Render URL is live:
  ```text
  /api/*  https://<YOUR-RENDER-SERVICE>.onrender.com/api/:splat  200
  /*      /index.html                                           200
  ```
  - Set `VITE_API_BASE_URL=/api` on Netlify (no `/api/api` duplication).
  - Set `SESSION_COOKIE_SAMESITE=Lax`, `SESSION_COOKIE_SECURE=true`, and leave `SESSION_COOKIE_DOMAIN` unset on Render.
  - Set `CORS_ORIGINS=https://<YOUR-NETLIFY-SITE>.netlify.app` and `FRONTEND_URL=https://<YOUR-NETLIFY-SITE>.netlify.app` on Render.
- **Alternative (Direct Split-Origin without Proxy):**
  - Set `VITE_API_BASE_URL=https://<YOUR-RENDER-SERVICE>.onrender.com` on Netlify.
  - Set `SESSION_COOKIE_SAMESITE=None`, `SESSION_COOKIE_SECURE=true`, and `CORS_ORIGINS=https://<YOUR-NETLIFY-SITE>.netlify.app` on Render.
