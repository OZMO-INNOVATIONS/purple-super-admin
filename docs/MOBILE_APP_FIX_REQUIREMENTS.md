# PURPLE Dating App — Critical Bug Fix Requirements

> **Scope:** Flutter mobile app + Supabase backend.
> This document captures the confirmed root causes and prioritized implementation requirements so fixes can be executed directly inside the Flutter & Supabase repositories.

## Confirmed Root Cause (From Runtime Logs)

```text
[AUTH] bootstrapSession started | {"supabase_user_id":null,"cached_logged_in":true,"cached_user_id":"test-user","cached_onboarding_done":true,"last_phone":"+919895650938"}
[AUTH] status -> authenticated (local) | {"user_id":"test-user"}
[ROUTER] redirect /splash -> /discover (authenticated)
```

- When `supabase_user_id` is `null`, the app falls back to cached local flags (`cached_logged_in: true`, `cached_user_id: "test-user"`) and routes directly to `/discover` without a valid Supabase session.
- **Required fix:** Remove the local fallback and `"test-user"` identity completely. If `supabase.auth.currentSession` is `null`, clear all local auth/cache flags, reset all BLoCs, cancel Realtime subscriptions, and route to `/login`.

## Priority Requirements Checklist

### P1 — Authentication & Session Isolation
- Require a live `Supabase.instance.client.auth.currentSession` on startup (`bootstrapSession`).
- Listen to `onAuthStateChange` (login, logout, token refresh, session expiry).
- On logout or user switch: cancel Realtime subscriptions, cancel pending requests, clear all user-scoped repositories/caches/BLoCs, reset navigation stack to `/login`.
- Never allow hardcoded fallback users (`test-user`) or silent local authentication when login fails.

### P2 — Existing User Login & Duplicate Profile Prevention
- Identify profiles strictly by `auth.uid()`, never solely by phone string.
- Normalize phone numbers consistently (E.164 with country code).
- Existing complete profile → Home/Discover; incomplete onboarding → resume exact incomplete step; missing profile → start creation.
- Enforce unique constraints and idempotent, transactional profile creation in Supabase.

### P3 — Image Replacement & Cache Invalidation
- Local preview immediately on selection → validate → compress → upload to unique versioned storage path → confirm upload → update DB record → refresh profile state → evict old image cache (`CachedNetworkImage.evictFromCache` / signed URL refresh) → delete old object only after DB update succeeds.
- Enforce storage RLS ownership policies.

### P4 — Edit Profile
- Pre-populate all current saved values from Supabase.
- Support add, replace, reorder, and delete photos with loading/error states and duplicate-submit protection.
- Refresh Discover & Matches profile state after confirmed save.

### P5 — 4:5 Portrait Image Upload UI
- Standardized 4:5 crop/adjust frame with zoom & reposition, upload progress, retry state, primary photo badge, and drag-and-drop reordering where supported.

### P6 & P7 — Logout Modal & Fast Logout UX
- Redesign confirmation dialog (`Log out?`, `Log Out`, `Cancel`, light/dark theme support).
- Disable button immediately with `"Signing out..."` loader, clear local state immediately, run safe server cleanup without blocking unnecessarily, and navigate only after `signOut` succeeds.

### P8–P11 — State Audit, Supabase Audit, Error Handling & QA
- Audit BLoC lifecycles, controllers, streams, and Realtime listeners for leaks/duplicates.
- Audit RLS policies on `profiles`, `matches`, `conversations`, `messages`, and Storage buckets (`messages` SELECT RLS must match `send` Edge Function participant rules).
- Ensure loading/empty/error/retry states across all critical flows and cover User A → Logout → User B → Logout → User A regression tests.
- Run `flutter analyze` and relevant unit/widget/integration tests after fixes.
