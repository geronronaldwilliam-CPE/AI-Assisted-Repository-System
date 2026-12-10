# Architecture Audit

## 1. Audit Scope

This audit covers the complete workspace as currently implemented:

- Next.js frontend under `frontend/app`
- FastAPI backend in `backend/main.py`
- PostgreSQL access through SQLAlchemy
- Gitea repository integration
- Arduino CLI hardware integration
- Local launcher and environment configuration

No source code was changed during this audit.

## 2. Executive Summary

The project is a compact monorepo-style full-stack prototype with a clear three-tier structure:

1. Next.js client UI
2. FastAPI application/API
3. PostgreSQL, Gitea, and local Arduino CLI integrations

The core workflows are present and internally consistent: login, repository enrollment, project update/delete, faculty review, activity tracking, Gitea synchronization, and hardware compile/upload. The principal risks are architectural rather than missing functionality:

- Authentication is UI-enforced and not enforced by the API.
- Every data and hardware operation is unauthenticated.
- Frontend state is the source of truth for navigation and role-based behavior.
- Backend configuration and integration logic are concentrated in one large module.
- Database operations, external integrations, and HTTP behavior are tightly coupled.
- The frontend is a 1660-line client component with many responsibilities.
- The project has no visible automated test suite or API contract schema layer.

## 3. Current Runtime Architecture

```text
Browser
  -> Next.js 16 / React 19 client application
  -> HTTP JSON requests
FastAPI
  -> SQLAlchemy
  -> PostgreSQL
  -> Gitea REST API
  -> Arduino CLI subprocess
Local Windows environment
  -> Gitea server on port 3001
  -> FastAPI server on port 8000
  -> Next.js server on port 3000
```

The `start-cpehub.bat` launcher starts Gitea, FastAPI, and Next.js, then opens both web applications in the default browser.

## 4. Frontend Architecture

### Entry points

- `frontend/app/layout.tsx`: global document layout, Geist fonts, and metadata
- `frontend/app/page.tsx`: complete application shell and feature implementation
- `frontend/app/globals.css`: Tailwind import and base theme variables

### State management

The frontend uses local React `useState` only. State domains include:

- Authentication and user role
- Repository list and activity
- Search and platform filtering
- Navigation and repository selection
- Enrollment wizard
- Edit/delete/review forms
- Hardware ports and deployment status
- Simulated AI chat

There is no router, context provider, query/cache library, server state model, or persisted session.

### Data flow

Mutations and reads call FastAPI directly using the hardcoded `http://127.0.0.1:8000` base URL. A successful login:

1. Calls `/api/login`
2. Stores only the returned user object in React memory
3. Refreshes projects and activity

Refreshing or reopening the browser resets all application state and returns the user to the login view. There are no cookies, tokens, server sessions, or refresh mechanisms.

### User-flow structure

The application implements one top-level client component with conditional rendering for:

- Sign-in
- Dashboard
- Enrollment wizard
- Repository detail
- Source code
- Commit history
- Hardware deployment
- Student edit/delete
- Faculty evaluation

## 5. Backend Architecture

`backend/main.py` contains all server-side concerns:

- Environment loading
- SQLAlchemy engine and models
- Database initialization and seed data
- Gitea API client
- Arduino CLI detection and execution
- FastAPI application setup
- CORS configuration
- Pydantic request schemas
- HTTP route handlers
- Serialization
- Activity tracking

This is a reasonable prototype boundary but is not yet separated for maintainable growth.

## 6. Data Model

### Projects

Stores project metadata, source code, owner identity, review state, and the latest update date.

Relationships:

- One project has many commit log rows
- Commit rows are cascade deleted with a project

### Commit logs

Stores version tags, commit messages, and dates associated with projects.

### Activity logs

Stores one count row per email and date. It supports the contribution heatmap and aggregate push activity.

The database schema is created through SQLAlchemy `create_all`, and seed data is inserted at application startup. There are no migrations or migration history.

## 7. API Flow

### Existing endpoints

| Method | Endpoint | Responsibility |
|---|---|---|
| POST | `/api/login` | Credential check |
| GET | `/api/projects` | List projects |
| POST | `/api/projects` | Create project and sync Gitea |
| PUT | `/api/projects/{project_id}` | Update project and sync Gitea |
| PUT | `/api/projects/{project_id}/review` | Submit faculty review |
| DELETE | `/api/projects/{project_id}` | Delete project and Gitea repository |
| GET | `/api/activity/{email}` | Read activity for an email |
| GET | `/api/hardware/ports` | Detect Arduino CLI and serial ports |
| POST | `/api/hardware/compile` | Compile an uploaded sketch |
| POST | `/api/hardware/upload` | Compile and flash a board |

All endpoint names and payload fields are functional contract points and must remain compatible during refactoring.

## 8. Authentication and Authorization Audit

### Current behavior

- Login compares user-supplied credentials with fixed environment variables.
- The backend returns a user object containing the role.
- The frontend stores that object in memory.
- The frontend hides student/admin actions based on role.
- The API does not verify identity or role on subsequent requests.

### Findings

1. **CRITICAL:** `/api/projects`, `/api/projects/{id}`, `/api/activity/{email}`, `/api/hardware/*`, and review/delete routes are unauthenticated.
2. **CRITICAL:** Anyone able to reach FastAPI can perform create, update, review, delete, compile, or upload operations.
3. **CRITICAL:** A direct caller can claim another user's owner identity in `ProjectCreate`, without the backend deriving ownership.
4. **HIGH:** The login response is a security assertion used only by client-side state, not a cryptographic or server-validated session.
5. **HIGH:** Refreshing or closing the browser ends the login state unexpectedly.
6. **MEDIUM:** Credentials are not password-hashed or managed through a user table.
7. **MEDIUM:** The login endpoint has no lockout, brute-force protection, MFA, audit trail, or session rotation.
8. **MEDIUM:** Role checks are absent from API authorization dependencies.

### Registration assessment

There is no registration flow in the current application. It is not currently required to preserve or demonstrate login. The fixed credential model supports only one configured student and one configured administrator.

If the system is expected to support more than two thesis/demo users, a managed account-registration flow is appropriate. It should:

- Require institutional email verification or controlled provisioning
- Assign roles by administrator policy, never by user input
- Hash passwords using a maintained password hashing library
- Prevent public self-service escalation to administrator role
- Preserve the existing login endpoint contract during migration

For a small classroom/deployment pilot, administrator-provisioned accounts may be safer than public registration.

## 9. External Integrations

### Gitea

- Uses the Gitea owner and token from environment variables.
- Creates missing repositories.
- Creates or updates a file in the repository.
- Logs Gitea commit SHAs into project commit versions.
- Deletes repositories when projects are deleted.

**Risks**

- Gitea operations are coupled to database mutation routes.
- Gitea failure does not consistently prevent or roll back database changes.
- The repository name is renamed to a slug, while project names remain independent.
- Renaming a project updates Gitea content under a new repository name but may leave the old repository behind.
- Gitea URLs assume owner and server configuration.
- External HTTP failures are mostly converted to `None` and printed, without structured logging.

### Arduino CLI

- Detects the CLI binary from an environment override or `PATH`.
- Resolves board FQBN from device text.
- Creates a temporary sketch folder.
- Runs compile/upload subprocesses with fixed timeout values.
- Detects serial ports through `arduino-cli board list --format json`.

**Risks**

- Hardware endpoints can execute local processes in the server account context.
- Port and board operations need server-side authorization.
- Subprocess output is not normalized or structured.
- Broad exception handling can hide operational root causes.
- Temporary directory cleanup is handled by Python, but not instrumented or monitored.

## 10. Data Integrity and Consistency

- Most project writes are database commits.
- Gitea is updated before the database write, so partial external success is possible.
- Delete removes Gitea first and database second, again with possible partial completion.
- Update renaming can create a second Gitea repository identity without deleting the old one.
- Status/review updates have no transition validation.
- Pydantic models perform limited validation and do not normalize repository names, filenames, or status values.
- File paths in Gitea and Arduino operations may be unsafe if not constrained.

## 11. Configuration Audit

The backend reads secrets and service configuration from `backend/.env`, including:

- Student and administrator credentials
- PostgreSQL database URL
- Gitea URL, owner, and token

Environment and secret files are ignored by Git. This is good, but deployment needs a configuration strategy that validates required variables at startup and avoids plaintext demo credentials.

The Arduino CLI path is configured through code default plus optional environment override. A startup configuration report would help diagnose installation issues.

## 12. Scalability and Maintainability

### Strengths

- Clear main API modules
- SQLAlchemy ORM
- Typed Pydantic request bodies
- Separation of UI and backend directories
- Direct REST integration keeps the thesis deployment understandable

### Weaknesses

- No service/repository/controller layers
- No migration system
- No dependency injection beyond the database session
- No test suite
- No API versioning
- No structured logging or health/readiness endpoints
- No request tracing or metrics
- No centralized frontend API client
- No shared component library
- No background job system for slow Gitea or Arduino operations

## 13. Findings Summary

| Priority | Findings |
|---|---|
| CRITICAL | All mutation endpoints are unauthenticated and role-unprotected |
| CRITICAL | Frontend role state is not a security boundary |
| CRITICAL | Owner identity is accepted from the client |
| HIGH | No persistent session or secure auth token |
| HIGH | No database migrations |
| HIGH | Gitea and database operations lack transactions/compensation |
| HIGH | Single oversized frontend and backend modules |
| MEDIUM | Limited validation and weak error contracts |
| MEDIUM | No tests or observability |
| LOW | Generic starter metadata and README remain |
