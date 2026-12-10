# Refactor Plan

## Implementation Status — 2026-12-02

- **Critical C-1 through C-5:** Implemented, including authentication/authorization, provisioned accounts, and route-backed frontend views with extracted feature components.
- **High H-1 through H-7:** Implemented. H-3 now compensates Gitea changes when database writes fail and reports when reconciliation is required.
- **Medium M-1 through M-8:** Implemented in the previous batch.
- **Low L-1 through L-5:** Implemented, including project-specific setup documentation, development-only demo quick fill, shared icon/badge primitives, responsive navigation, and accessible heatmap labeling.

Gitea and PostgreSQL cannot participate in one atomic transaction without a distributed transaction/outbox design. Current compensation restores project content and makes partial failures explicit; restoring a deleted Gitea repository cannot recover its previous remote commit history. Real Gitea and Arduino CLI deployments still require environment-specific verification.

## 1. Planning Principles

This plan orders changes by security, failure risk, and maintainability impact. No implementation step should begin before documenting its reason, impact, and verification plan.

Existing endpoint names and user-visible workflows must remain compatible unless a migration is explicitly staged.

## CRITICAL

### C-1. Add Server-Side Authentication

- **Description:** Replace unauthenticated route access and client-only role state with a real session or token system.
- **Impact:** Prevents unauthorized project access and mutations. Enables secure user identity across browser refreshes.
- **Risk:** Breaking login if sessions/tokens are not propagated, or disrupting local Gitea/hardware workflows.
- **Recommended Solution:** Introduce secure server-side sessions or short-lived signed tokens with HTTP-only secure cookies, centralized auth dependencies, and compatibility wrappers for the existing `/api/login` response. Start with a small identity abstraction and database-backed or configurable demo accounts.
- **Estimated Effort:** 3-5 implementation days, plus migration/test work.

### C-2. Add API Authorization and Ownership Rules

- **Description:** Protect every project/activity/hardware route and derive role and ownership on the backend.
- **Impact:** Students can only access or modify their own resources; administrators can review all approved scopes.
- **Risk:** Incorrect role derivation could expose or hide repositories.
- **Recommended Solution:** Add authenticated principal dependencies, ownership checks on project CRUD, admin checks on review, and rate limits on login/hardware endpoints. Remove owner identity fields from student-created request payloads or derive them only from the principal.
- **Estimated Effort:** 2-4 implementation days.

### C-3. Protect Hardware and Gitea Operations

- **Description:** Prevent anonymous users or unauthorized roles from invoking local subprocesses or external repository deletion.
- **Impact:** Reduces remote-code/process risk and protects Gitea repositories.
- **Risk:** Local/LAN deployment may depend on broad access; restrictions must retain legitimate instructor/student flows.
- **Recommended Solution:** Require authentication for ports/compile/upload; allow upload/review operations only for authorized project ownership; validate board, port, filename, and code input; move long-running operations to controlled services/jobs.
- **Estimated Effort:** 3-5 implementation days.

### C-4. Decide the Account and Registration Model

- **Description:** Replace fixed demo credential environment variables or establish a controlled account provisioning process.
- **Impact:** Determines whether one student and one instructor can scale to an actual class.
- **Risk:** Public registration could enable admin escalation or abuse.
- **Recommended Solution:** Preferred first stage: administrator-provisioned institutional accounts with hashed passwords and role assignment. Add public registration only if institutional verification or explicit approval is available. Preserve login payload compatibility.
- **Estimated Effort:** 3-6 implementation days for account data and migration.

### C-5. Refactor the Frontend View Into a Route-Level Structure

- **Description:** Split `frontend/app/page.tsx` into routes and feature components before further feature work.
- **Impact:** Enables maintainable UI implementation, testability, deep linking, and independent loading/error states.
- **Risk:** State/view transitions can break existing workflows.
- **Recommended Solution:** Introduce route folders for sign-in, dashboard, enrollment, and repository detail. Extract repository, enrollment, AI, deployment, and review features. Preserve local state and API contracts in one staged migration.
- **Estimated Effort:** 5-8 implementation days.

## HIGH

### H-1. Split the FastAPI Module

- **Description:** Separate environment/configuration, database models, schemas, Gitea integration, Arduino integration, and route handlers.
- **Impact:** Improves testability and maintainability while reducing accidental cross-concern changes.
- **Risk:** Circular imports or changed startup behavior.
- **Recommended Solution:** Use an application factory and packages such as `app/core`, `app/models`, `app/schemas`, `app/services`, `app/api/routes`, and `app/db`. Mount existing route paths unchanged.
- **Estimated Effort:** 4-6 implementation days.

### H-2. Establish a Centralized Database Migration System

- **Description:** Replace `create_all` and startup seeding as the sole schema lifecycle.
- **Impact:** Makes schema changes reproducible and safe for PostgreSQL deployments.
- **Risk:** Migration may fail if environments already contain seeded or manually modified tables.
- **Recommended Solution:** Introduce Alembic, create the initial schema migration from current models, move seed data to an explicit command, and document upgrade/rollback.
- **Estimated Effort:** 2-3 implementation days.

### H-3. Add Transactional Integration Boundaries

- **Description:** Coordinate Gitea and database writes without silent partial success.
- **Impact:** Prevents projects existing with missing repositories or repositories existing with missing database records.
- **Risk:** Distributed consistency cannot be fully automatic.
- **Recommended Solution:** Define compensating actions and explicit states for pending/synced/failed external operations. For create/update/delete, persist an operation record or return clear partial-failure errors. Avoid claiming success for Gitea if synchronization fails.
- **Estimated Effort:** 3-5 implementation days.

### H-4. Centralize Frontend API/Data Access

- **Description:** Replace repeated `fetch` calls with one API client and typed endpoint functions.
- **Impact:** Standardizes auth headers/cookies, HTTP errors, loading behavior, and API base configuration.
- **Risk:** Broad change could alter all mutation responses.
- **Recommended Solution:** Add an API client module with typed request/response helpers and one error shape. Adopt it screen-by-screen, keeping endpoints unchanged.
- **Estimated Effort:** 2-3 implementation days.

### H-5. Fix the Baseline Lint Defect

- **Description:** Move `StatusBadge` outside the component render scope.
- **Impact:** Removes the current ESLint error and prevents component state identity churn.
- **Risk:** Low.
- **Recommended Solution:** Convert `StatusBadge` into a module-level or shared design-system component.
- **Estimated Effort:** 1-2 hours.

### H-6. Add API and Integration Tests

- **Description:** Add test coverage for authentication boundaries, ownership, CRUD, Gitea mocking, and Arduino service behavior.
- **Impact:** Provides confidence that security fixes and refactoring preserve existing workflows.
- **Risk:** Low, but test infrastructure may take time.
- **Recommended Solution:** Use FastAPI TestClient and dependency overrides; mock Gitea HTTP and subprocess calls. Add frontend tests for login and repository interactions after components are split.
- **Estimated Effort:** 4-7 implementation days.

### H-7. Introduce Configuration Validation

- **Description:** Validate required database, Gitea, and auth configuration at startup.
- **Impact:** Produces clear deployment failures instead of runtime `None` handling.
- **Risk:** Startup may become more restrictive in partially configured demo environments.
- **Recommended Solution:** Centralize typed settings and use startup health checks. Keep Arduino CLI optional and report availability explicitly.
- **Estimated Effort:** 1-2 implementation days.

## MEDIUM

### M-1. Establish the Design System

- **Description:** Add semantic CSS tokens and shared UI primitives.
- **Impact:** Eliminates inconsistent spacing, sizes, states, and color values.
- **Risk:** Broad visual change may be viewed as breaking UX if done all at once.
- **Recommended Solution:** Implement tokens first, then replace login and dashboard components incrementally. Preserve labels and layouts.
- **Estimated Effort:** 4-6 implementation days.

### M-2. Improve Navigation and Routing

- **Description:** Use Next.js routes instead of conditional view state.
- **Impact:** Adds browser history, refresh persistence, deep links, and route-level loading/error boundaries.
- **Risk:** Authentication and state synchronization must be handled carefully.
- **Recommended Solution:** Create route groups for login and authenticated workspace; use route params for repository detail and tab state.
- **Estimated Effort:** 3-5 implementation days.

### M-3. Standardize Mutation Feedback

- **Description:** Add loading, success, error, and duplicate-submit behavior to project CRUD and review actions.
- **Impact:** Prevents users from believing failed operations succeeded.
- **Risk:** Low.
- **Recommended Solution:** Use typed API errors and a shared toast/live region. Disable submit actions while requests are in flight and retain entered values on failure.
- **Estimated Effort:** 2-3 implementation days.

### M-4. Add Skeleton, Empty, and Retry States

- **Description:** Replace implicit blank states and generic no-match messages.
- **Impact:** Improves perceived responsiveness and recoverability.
- **Risk:** Low.
- **Recommended Solution:** Add initial data skeletons, project-specific empty states, retry controls, and context-sensitive commit/activity states.
- **Estimated Effort:** 2-3 implementation days.

### M-5. Improve Repository and Tab Semantics

- **Description:** Replace clickable cards with semantic list items/links and tabbed UI with accessible role/keyboard behavior.
- **Impact:** Improves screen-reader and keyboard usability.
- **Risk:** Low to medium.
- **Recommended Solution:** Implement shared `RepositoryCard`, tab components, and active-tab state. Ensure no nested interactive controls.
- **Estimated Effort:** 2-3 implementation days.

### M-6. Improve Form Validation

- **Description:** Validate repository names, descriptions, filenames, status values, and commit messages consistently.
- **Impact:** Prevents malformed Gitea paths and clearer validation feedback.
- **Risk:** Restricting names beyond the current behavior could break existing repositories.
- **Recommended Solution:** Preserve current values where valid; provide migration-safe slug validation and explicit backend constraints. Return field-level errors.
- **Estimated Effort:** 2-3 implementation days.

### M-7. Improve Hardware Output and Operations

- **Description:** Normalize serial port and Arduino CLI output.
- **Impact:** Reduces ambiguous console states and makes operations easier to diagnose.
- **Risk:** Low.
- **Recommended Solution:** Return structured status, port, FQBN, logs, duration, and error code. Keep the current `logs` and `success` fields for compatibility.
- **Estimated Effort:** 2-3 implementation days.

### M-8. Add Structured Logging and Health Endpoints

- **Description:** Introduce request and operation logging plus `/health/live` and `/health/ready` endpoints.
- **Impact:** Improves thesis deployment diagnostics and production readiness.
- **Risk:** Low.
- **Recommended Solution:** Log correlation IDs and sanitized integration errors, and mark database/Gitea/Arduino readiness separately.
- **Estimated Effort:** 1-2 implementation days.

## LOW

### L-1. Update Starter Metadata and Documentation

- **Description:** Replace generic Next.js README/title/description with CPE-Hub-specific documentation.
- **Impact:** Improves thesis and handoff quality.
- **Risk:** Very low.
- **Recommended Solution:** Update layout metadata and root/frontend README with architecture, setup, credentials policy, Gitea, PostgreSQL, and Arduino requirements.
- **Estimated Effort:** 2-4 hours.

### L-2. Remove or Gate Demo Account Controls

- **Description:** Present demo quick-fill controls only in a clearly marked development/demo environment.
- **Impact:** Avoids accidental production account hints.
- **Risk:** Very low.
- **Recommended Solution:** Use a public environment flag or remove controls in production builds.
- **Estimated Effort:** 1-2 hours.

### L-3. Standardize Icon and Badge Usage

- **Description:** Replace inline icon sizing and repeated badge markup with shared components.
- **Impact:** Improves visual consistency.
- **Risk:** Very low.
- **Recommended Solution:** Add a shared icon wrapper and status badge component after extracting the frontend.
- **Estimated Effort:** 1-2 implementation days.

### L-4. Improve Responsive Header and Toolbar

- **Description:** Add a compact mobile header and responsive control layout.
- **Impact:** Improves use on tablets and phones.
- **Risk:** Low.
- **Recommended Solution:** Collapse secondary navigation and hide nonessential labels below breakpoints; preserve action access in a menu.
- **Estimated Effort:** 2-3 implementation days.

### L-5. Add Heatmap Accessibility

- **Description:** Complement hover titles with an accessible activity summary or table alternative.
- **Impact:** Makes contribution data usable for keyboard and screen-reader users.
- **Risk:** Very low.
- **Recommended Solution:** Add a visible activity total and date/count summary in a details panel or screen-reader-only description.
- **Estimated Effort:** 1 implementation day.

## 2. Recommended Implementation Sequence

### Phase A: Stabilize and secure

1. C-1 Add server-side authentication
2. C-2 Add API ownership and role authorization
3. C-3 Protect Gitea/hardware operations
4. C-4 Decide and implement account provisioning
5. H-5 Fix baseline lint defect
6. H-7 Add startup configuration validation

### Phase B: Establish maintainable foundations

1. H-4 Central API client
2. H-1 Split backend module
3. H-2 Add database migrations
4. H-6 Add focused tests
5. C-5 Split frontend routes/features

### Phase C: Improve UI systematically

1. M-1 Implement design tokens and primitives
2. M-2 Add route navigation
3. M-3 Mutation feedback
4. M-5 Accessibility semantics
5. M-4 Loading/empty states
6. L-4 Responsive header and toolbar

### Phase D: Integration and production quality

1. H-3 Transactional integration boundaries
2. M-7 Hardware output structure
3. M-8 Logging and health checks
4. M-6 Validation
5. L-1-L-5 documentation and polish

## 3. Non-Breaking Delivery Rules

Before each implementation change:

1. Explain the reason for the change.
2. Explain its impact on the existing workflow.
3. Explain implementation and rollback risks.
4. Present the implementation plan.
5. Preserve endpoints and payload fields unless a compatibility migration is included.
6. Add or update focused tests.
7. Verify student and administrator workflows.
8. Verify Gitea synchronization and Arduino CLI behavior with mocks and/or real local services.
