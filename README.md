# PURPLE — Enterprise Super Admin Panel

Production-grade React + TypeScript + Vite administration console integrated directly with the existing PURPLE Supabase Auth & Edge Function backend (`/functions/v1/admin`).

## Quick Start

```bash
cp .env.example .env
# Populate VITE_SUPABASE_URL, VITE_SUPABASE_ANON_KEY, and VITE_API_BASE_URL
npm install
npm run dev
```

## Scripts

- `npm run dev` — Start local Vite dev server on port `5173`
- `npm run typecheck` — Run strict TypeScript check (`tsc --noEmit`)
- `npm run test` — Run Vitest unit tests
- `npm run build` — Production build to `dist/`
- `npm run preview` — Preview production build locally

## Security Rules

- Never put `SUPABASE_SERVICE_ROLE_KEY`, Razorpay secrets, or FCM private keys in frontend `.env` files.
- All privileged mutations and RBAC checks are enforced server-side by the Supabase Edge Function.
- Verification media (180s) and report evidence (300s) use short-lived private signed URLs fetched fresh on open.

## API Integration

See [docs/API_INTEGRATION.md](docs/API_INTEGRATION.md) for the full endpoint matrix and documented backend gaps.
# purple-super-admin
