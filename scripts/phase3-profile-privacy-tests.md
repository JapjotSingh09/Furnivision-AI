# Priority 3 — profile privacy tests

`phase3-profile-privacy-tests.mjs` uses the project's public anon/publishable key.
Anonymous checks need no accounts. Authenticated checks read credentials from
environment variables only — no credential is written to disk or logged.

## 1. Apply the migration

Run `supabase/security_phase3_profile_privacy.sql` in the Supabase SQL Editor,
then re-run `supabase/grants.sql` (now safe to apply at any time) if desired.

## 2. Run anonymous checks (no setup required)

```powershell
node scripts/phase3-profile-privacy-tests.mjs
```

Expected: 8 anonymous PASS lines. Authenticated lines report `BLOCKED` until
step 3 is completed.

## 3. Create test users (Dashboard → Authentication → Users → Add user)

Use **Auto Confirm User** and leave "Send email invite" unchecked to avoid the
Auth email rate limit:

- `p3-customer-a@example.test`
- `p3-customer-b@example.test`
- `p3-manufacturer@example.test` (optionally backed by a manufacturer record)

## 4. Run all checks

```powershell
$env:P3_CUSTOMER_A_EMAIL='p3-customer-a@example.test'; $env:P3_CUSTOMER_A_PASSWORD='...'
$env:P3_CUSTOMER_B_EMAIL='p3-customer-b@example.test'; $env:P3_CUSTOMER_B_PASSWORD='...'
$env:P3_MANUFACTURER_EMAIL='p3-manufacturer@example.test'; $env:P3_MANUFACTURER_PASSWORD='...'
node scripts/phase3-profile-privacy-tests.mjs
```

Expected: all executed tests PASS; no FAIL. `BLOCKED` is never counted as PASS.

## 5. What is verified

| Area | Check |
| --- | --- |
| Anonymous | no `SELECT *`, no email/phone/role, no private workshop fields, no RPC access, no writes |
| Ownership | owner updates only own profile; cross-customer update returns no rows/forbidden |
| Protected fields | role / email / id / created_at changes rejected by column grants + guard trigger |
| Metadata | editing `user_metadata` cannot grant an effective manufacturer/admin role |
| Manufacturer | cannot read a customer's email/phone |

## 6. Cleanup

No rows are created by this harness except a display-name update on the test
customer A profile. Test users may be removed from the Dashboard when done.
