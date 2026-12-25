# PURPLE Super Admin — API Integration Matrix

Base URL configured via `VITE_API_BASE_URL` (never hardcoded in components):
- Local: `http://127.0.0.1:54321/functions/v1/admin`
- Production: `https://<PROJECT_REF>.supabase.co/functions/v1/admin`

All requests include `Authorization: Bearer <SUPABASE_ACCESS_TOKEN>` automatically via [client.ts](file:///Users/jijin/Projects/purple-super-admin/src/services/api/client.ts).

## Live Integrated Endpoints

| Method | Endpoint | Permission | Frontend Module | Status |
|---|---|---|---|---|
| `GET` | `/me` | Active admin session | `AuthProvider`, `ProfilePage`, `SystemHealthPage` | Integrated |
| `GET` | `/analytics/summary` | `analytics:read` | `DashboardPage`, `AnalyticsPage`, `AppLayout` badges | Integrated |
| `GET` | `/users` | `users:read` | `UsersPage` | Integrated |
| `GET` | `/users/:id` | `users:read` | `UserDetailPage` | Integrated |
| `PATCH` | `/users/:id/status` | `users:ban` | `UserDetailPage` | Integrated |
| `POST` | `/users/:id/ban` | `users:ban` | `UserDetailPage` | Integrated |
| `POST` | `/users/:id/unban` | `users:unban` | `UserDetailPage` | Integrated |
| `GET` | `/reports` | `reports:read` | `ReportsPage` | Integrated |
| `GET` | `/reports/:id` | `reports:read` | `ReportsPage` (300s signed URLs) | Integrated |
| `POST` | `/reports/:id/review` | `reports:review` | `ReportsPage` (auto-ban trigger) | Integrated |
| `GET` | `/appeals` | `reports:read` | `AppealsPage` | Integrated |
| `POST` | `/appeals/:id/review` | `users:unban` | `AppealsPage` | Integrated |
| `GET` | `/verifications` | `verification:read` | `VerificationPage` | Integrated |
| `GET` | `/verifications/:id` | `verification:read` | `VerificationPage` (180s signed URL) | Integrated |
| `POST` | `/verifications/:id/review` | `verification:review` | `VerificationPage` | Integrated |
| `GET` | `/payments` | `payments:read` | `PaymentsPage` | Integrated |
| `POST` | `/payments/:id/refund` | `subscriptions:manage` | `PaymentsPage` | Integrated |
| `GET` | `/refunds` | `payments:read` | `PaymentsPage` | Integrated |
| `GET` | `/subscriptions` | `payments:read` | `SubscriptionsPage` | Integrated |
| `POST` | `/subscriptions/:id/override` | `subscriptions:manage` | `SubscriptionsPage` | Integrated |
| `GET` | `/moderation-actions` | `reports:read` | `ModerationPage`, `DashboardPage` | Integrated |
| `GET` | `/audit-logs` | `analytics:read` | `AuditLogsPage`, `DashboardPage`, `SecurityPage` | Integrated |
| `GET` | `/roles` | `super_admin` | `RolesPage` | Integrated |
| `GET` | `/staff` | `super_admin` | `StaffPage` | Integrated |
| `POST` | `/staff` | `super_admin` | `StaffPage` | Integrated |
| `PATCH` | `/staff/:userId` | `super_admin` | `StaffPage` | Integrated |
| `GET` | `/settings` | `settings:write` | `SettingsPage`, `DiscoveryPage` | Integrated |
| `PUT` | `/settings/:key` | `settings:write` | `SettingsPage` | Integrated |
| `GET` | `/feature-flags` | `settings:write` | `SettingsPage` | Integrated |
| `PUT` | `/feature-flags/:key` | `settings:write` | `SettingsPage` | Integrated |
| `GET` | `/plans` | `settings:write` / `payments:read` | `PlansPage`, `MatchingPage`, `MessagingPage` | Integrated |
| `PUT` | `/plans/:id/entitlements` | `super_admin` | `PlansPage` | Integrated |

## Documented Backend Gaps (No Mock Data Used)

These extended capabilities are requested in the master brief but not yet exposed by the existing Edge Function:

| Proposed Endpoint | Purpose |
|---|---|
| `GET /analytics/timeseries` | DAU/WAU/MAU, registrations, matches, and messages over time |
| `GET /analytics/revenue` | Daily/monthly revenue, MRR, ARPPU, refund rate |
| `GET /analytics/demographics` | Age and geographic distribution |
| `GET /analytics/retention` | Cohort retention and churn |
| `GET /analytics/export` | Server-side CSV/PDF export for large datasets |
| `GET /matching/stats` | Daily likes, unmatches, pool exhaustion |
| `GET /discovery/stats` | Discovery radius and regional activity telemetry |
| `GET /messaging/stats` | Message volume and delivery failure telemetry |
| `GET/POST /notifications/*` | Firebase Cloud Messaging broadcasts, templates, delivery reports |
| `GET /system-health` | Latency percentiles, webhook failures, Storage/Razorpay/LiveKit status |
