# Priority 2 — authenticated security tests (local procedure)

`phase2-security-tests.mjs` uses the public anon key for the Supabase URL/key and
reads **all account credentials from environment variables only**. It never writes
credentials to disk, prints them, or sends them anywhere except your project.

> Admin authority in Supabase is **SQL Editor / service-role access**, not a
> special frontend account. There is deliberately no admin login path in the app.

## 1. Create test users without sending verification emails

Supabase Dashboard → **Authentication → Users → Add user** → **Create new user**:

1. Email: `p2-customer@example.test`, password: a strong local password.
2. Tick **Auto Confirm User**. Leave "Send email invite" **unchecked**.
3. Repeat for `p2-unverified@example.test` and `p2-verified@example.test`.

This avoids the Auth email rate limit entirely — no confirmation emails are sent.
Record each user's UUID from the Users table.

## 2. Create the two test workshops (SQL Editor)

```sql
INSERT INTO public.manufacturers
    (user_id, business_name, city, specialization, is_verified)
VALUES
    ('<unverified-user-uuid>', 'P2 Unverified Workshop', 'Saharanpur', 'Testing', false),
    ('<verified-user-uuid>',   'P2 Verified Workshop',   'Saharanpur', 'Testing', true);
```
The `sync_manufacturer_role` trigger derives `profiles.role = 'manufacturer'` for
the verified user only. The unverified user stays `customer` until step 4.

Get the helper IDs:

```sql
SELECT id FROM public.categories LIMIT 1;
SELECT m.id AS manufacturer_id, p.id AS user_id
FROM public.manufacturers m JOIN public.profiles p ON p.id = m.user_id
WHERE m.business_name LIKE 'P2 %';
SELECT id FROM public.products WHERE manufacturer_id = '<verified-workshop-uuid>' LIMIT 1;
SELECT id FROM public.enquiries WHERE manufacturer_id = '<verified-workshop-uuid>' LIMIT 1;
```

If no enquiry exists for that workshop, create one as the customer user using the
app's normal "Request a quote" flow, then re-run the SELECT above. The enquiry ID
is only needed for the column-restriction test.

## 3. Phase "before" — unverified must not publish

Set credentials locally (example for PowerShell; do not persist them in `.env`):

```powershell
$env:P2_CUSTOMER_EMAIL='p2-customer@example.test'; $env:P2_CUSTOMER_PASSWORD='...'
$env:P2_UNVERIFIED_EMAIL='p2-unverified@example.test'; $env:P2_UNVERIFIED_PASSWORD='...'
$env:P2_UNVERIFIED_MFR_ID='<unverified-workshop-uuid>'
$env:P2_VERIFIED_EMAIL='p2-verified@example.test'; $env:P2_VERIFIED_PASSWORD='...'
$env:P2_VERIFIED_MFR_ID='<verified-workshop-uuid>'
$env:P2_CATEGORY_ID='<category-uuid>'
$env:P2_OTHER_PRODUCT_ID='<product-uuid-owned-by-verified-workshop>'
$env:P2_ENQUIRY_ID='<enquiry-uuid-for-verified-workshop>'
$env:P2_PHASE='before'
node scripts/phase2-security-tests.mjs
```

Expected: unverified draft creation PASS, unverified publish FAIL (rejected),
cross-user edit rejected, role escalation rejected, storage ownership enforced.

## 4. Admin verification, then phase "after"

Minimal administrator action (SQL Editor — never place this in frontend code):

```sql
UPDATE public.manufacturers SET is_verified = true
WHERE user_id = '<unverified-user-uuid>';
```

Then re-run with `$env:P2_PHASE='after'`. The `after` phase checks that **the
unverified-test account** (the one just verified) now has `is_verified = true`,
a derived `manufacturer` role, and can publish. Expected: all PASS.

The separate pre-verified account is checked in both phases and must always be
able to publish its own products.

## 4a. Apply the enquiry UPDATE restriction before running the harness

The enquiry column test requires `supabase/enquiry_status_privileges.sql` to be
applied in the SQL Editor (only `status` remains UPDATE-able). Without it, the
`manufacturer cannot change enquiry message` test will correctly FAIL.

## 5. Cleanup (optional)

Test products created by the harness are named `P2 automated ...`. Delete only
those rows and the two `P2 ...` workshops via SQL Editor if desired. Do not delete
seeded data or real user accounts.

## Notes

- `BLOCKED` lines mean missing credentials/IDs — they are never counted as PASS.
- The harness exits non-zero if any executed test FAILs.
- Credentials are printed nowhere; only HTTP status codes and derived role values
  appear in output.
- Cleanup: the harness deletes **only** its own `product-images/<id>/p2-test.png`
  upload. Test products named `P2 automated ...` and test workshops are left for
  optional manual cleanup in step 5.
- Both storage buckets are public by design for marketplace images; the harness
  verifies write/delete ownership, not public download (a known residual risk).
