# Priority 5 — protected routes & authorization (manual browser checks)

No browser test runner is configured in this project, so these are reproducible
manual checks. Run them against `npm run dev` with Supabase configured.

## What changed

- New reusable `src/components/ProtectedRoute.tsx` guard (loading state, session
  checks, server-derived role checks, no redirect loops).
- New protected route `/studio` → workshop console; `/seller` stays public.
- `AuthProvider` now exposes `sessionNotice` for expired/invalidated sessions;
  `Navbar` shows a dismissible banner and opens the sign-in modal when a guarded
  route requests authentication.
- All role decisions use the trusted profile RPC (`get_my_profile`), never
  `user_metadata`. The database remains authoritative.

## Test matrix

| # | Scenario | Steps | Expected |
| --- | --- | --- | --- |
| 1 | Anonymous direct URL | Sign out; visit `/studio` | Redirected to `/` (no loop), sign-in modal opens |
| 2 | Refresh protected route | Sign in as manufacturer; visit `/studio`; refresh | Console renders; no flicker to Home |
| 3 | Customer → manufacturer route | Sign in as customer; visit `/studio` | Redirected to `/seller`, no console data |
| 4 | Manufacturer navigation | Maker dropdown → "Manufacturer Studio" | Opens `/studio` with own workshop data |
| 5 | Unverified workshop | Sign in as unverified owner; visit `/studio` | Console renders with "Pending Verification"; drafts only |
| 6 | Logout then protected URL | Sign out; visit `/studio` | Redirected to `/`, no cached data shown |
| 7 | Session expiration | In Supabase Dashboard, revoke the user's refresh token/ session; navigate | Notice banner shown; state cleared; redirected when guarded |
| 8 | Public pages | Visit `/`, `/explore`, `/seller`, `/product/:id` while signed out | All render normally |
| 9 | Direct API bypass | With a customer token, PATCH `/rest/v1/products` of another workshop | Rejected by RLS (400/401/403 or 0 rows) |
| 10 | No admin route | Visit `/admin` | Falls back to Home; no admin UI exists |

## Notes

- `/seller` is intentionally public (marketing + registration). Its dashboard
  section is gated in-component by `isManufacturer`, and `/studio` adds a
  route-level guard for the same content.
- `BLOCKED` / not-verified items: no browser automation is installed, so rows
  1–8 require a human tester; row 9 is covered by the Phase 2 harness; row 10 is
  a static code fact.
- Admin-only routes: none implemented, so there is nothing to over-permit. Do
  not add an admin frontend route without a real server-side admin role.
