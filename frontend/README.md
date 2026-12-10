# CPE-Hub frontend

The Next.js App Router frontend for CPE-Hub. The root route hosts the workspace; dashboard, enrollment, and repository screens are composed from feature components under `app/components/`. Shared API types and cookie-aware requests are in `app/api.ts`.

## Development

```powershell
Copy-Item .env.example .env.local
npm install
npm run dev
```

By default, the app calls `http://localhost:8000`. Configure another backend with `NEXT_PUBLIC_API_BASE_URL` in `.env.local`.

Demo account quick-fill buttons are disabled by default and are omitted from production builds. To show them in local development, set `NEXT_PUBLIC_ENABLE_DEMO_LOGIN=true` in `.env.local`. This flag is only for the UI; accounts must be provisioned by the backend.

See the [project README](../README.md) for backend setup, database migrations, account provisioning, and integration configuration.
