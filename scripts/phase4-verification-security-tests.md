# Priority 4 — manufacturer verification tests

Anonymous checks need no accounts. Authenticated checks read credentials from
environment variables only. See the Priority 2 harness for creating auto-confirmed
test users and workshops without sending emails.

## 1. Apply the migration

Run `supabase/security_phase4_manufacturer_verification.sql` in the SQL Editor.
It is idempotent and does not modify any table or user data.

## 2. Run

```powershell
node scripts/phase4-verification-security-tests.mjs
```

Then, with auto-confirmed test users/workshops (customer, unverified workshop,
verified workshop):

```powershell
$env:P4_CUSTOMER_EMAIL='p2-customer@example.test'; $env:P4_CUSTOMER_PASSWORD='...'
$env:P4_UNVERIFIED_EMAIL='p2-unverified@example.test'; $env:P4_UNVERIFIED_PASSWORD='...'
$env:P4_UNVERIFIED_MFR_ID='<workshop-uuid>'
$env:P4_VERIFIED_EMAIL='p2-verified@example.test'; $env:P4_VERIFIED_PASSWORD='...'
$env:P4_VERIFIED_MFR_ID='<workshop-uuid>'
$env:P4_CATEGORY_ID='<category-uuid>'
node scripts/phase4-verification-security-tests.mjs
```

`P4_UNVERIFIED_ENQUIRY_ID` is optional: set it to an enquiry whose
`manufacturer_id` points at the unverified workshop to test enquiry gating.

## 3. Authorized verification workflow

Administrator authority in Supabase is the SQL Editor, not a frontend account:

```sql
UPDATE public.manufacturers
   SET is_verified = true
 WHERE user_id = '<user-uuid>';
```

The existing `sync_manufacturer_role()` trigger then derives
`profiles.role = 'manufacturer'`. Rejection means leaving `is_verified = false`
(pending) — no client-callable approval/rejection path exists.

> After applying the Phase 4 guard trigger, SQL Editor sessions remain exempt
> because they carry no PostgREST JWT role claim. Client requests always carry
> `authenticated`/`anon` and are blocked from changing verification state.

## 4. What is verified

| Area | Check |
| --- | --- |
| Registration | new workshops start `is_verified = false`; only own record via RPC |
| Self-verification | owner cannot PATCH `is_verified` (any direction) |
| Ownership | owner cannot PATCH `user_id` |
| Customer approval | customer cannot approve any workshop |
| Publication | unverified workshop cannot set `is_active = true` |
| Enquiry privacy | unverified workshop cannot read customer enquiries |
| Verified access | verified workshop keeps edit/publish/enquiry rights |
| Public listing | only verified workshops appear in public list |

## 5. Residual notes

- Enquiry INSERT validates the caller's `customer_id` but does not validate that
  the supplied `product_id` belongs to the supplied `manufacturer_id`. This is a
  data-integrity gap (spam/misdirected enquiries), not a privilege escalation;
  it is recorded in the final report as a recommendation.
- `BLOCKED` lines are never counted as PASS.
