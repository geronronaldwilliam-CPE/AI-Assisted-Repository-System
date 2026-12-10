# CPE-Hub

CPE-Hub is a repository and evaluation workspace for computer engineering projects. Students can enroll and update repositories, instructors can review submissions, and authenticated users can inspect source history and use Arduino CLI hardware tools.

## Architecture

- `frontend/` — Next.js App Router application with separate login, dashboard, enrollment, repository detail, and assistant components.
- `backend/` — FastAPI application, authentication, API routes, PostgreSQL models, Gitea integration, and Arduino CLI integration.
- `backend/alembic/` — database schema migrations. Apply migrations before starting the API.

The existing `/api/*` endpoints and PostgreSQL schema are retained. User accounts are provisioned from backend environment variables; public self-registration is not enabled.

## Requirements

- Python 3.10 or later
- Node.js 20.9 or later and npm
- PostgreSQL
- Gitea and Arduino CLI for repository synchronization and hardware operations (optional for running the application without those integrations)

## Local setup

### Backend

Create a PostgreSQL database, then configure the backend environment:

```powershell
Copy-Item backend\.env.example backend\.env
```

Edit `backend\.env` with the database URL, a unique `SESSION_SECRET` of at least 32 characters, and the student/instructor account values. Configure `GITEA_URL`, `GITEA_OWNER`, and `GITEA_TOKEN` to enable Gitea synchronization. `ARDUINO_CLI_PATH` can point to the local Arduino CLI executable.

Install dependencies, migrate the database, and start the API:

```powershell
Set-Location backend
python -m venv .venv
.\.venv\Scripts\Activate.ps1
python -m pip install -r requirements.txt
python -m alembic -c alembic.ini upgrade head
python -m uvicorn main:app --reload
```

The API is available at `http://localhost:8000`. Health checks are available at `/health/live` and `/health/ready`.

### Frontend

In another terminal:

```powershell
Set-Location frontend
Copy-Item .env.example .env.local
npm install
npm run dev
```

Open `http://localhost:3000`. The frontend defaults to the local API at `http://localhost:8000`; set `NEXT_PUBLIC_API_BASE_URL` in `frontend\.env.local` when using a different API URL.

Demo quick-fill controls are disabled by default and never appear in production builds. To enable them for local development only, set `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` in `frontend\.env.local`. The demo account values must still match accounts provisioned in the backend.

## Accounts and security

Set `STUDENT_EMAIL`, `STUDENT_NAME`, `STUDENT_ID`, and `STUDENT_PASSWORD`, plus `ADMIN_EMAIL`, `ADMIN_NAME`, and `ADMIN_PASSWORD`, in the backend environment. The API provisions or updates these accounts at startup and stores password hashes in PostgreSQL. Do not commit `.env` files or use demo credentials in production. Public registration is intentionally disabled.

## Integrations

- **Gitea:** Configure the instance URL, owner, and access token in the backend. Create, update, and delete operations report integration errors; when a database failure follows a remote change, the API attempts compensation. Gitea and PostgreSQL do not share an atomic transaction, so an unsuccessful compensation requires administrator reconciliation. Restoring a deleted repository recreates its current source file but cannot restore its previous remote Git history.
- **Arduino CLI:** Set `ARDUINO_CLI_PATH` to the executable on the backend host. The hardware endpoints compile and upload using serial ports available to that host.

## Validation

```powershell
Set-Location frontend
npm run lint
npm run build

Set-Location ..\backend
python -m pytest -q
```
