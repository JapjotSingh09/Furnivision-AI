# Priority 6 — Supabase storage security tests

Anonymous checks need no accounts. Ownership checks read credentials from
environment variables only. See the Priority 2 harness for creating
auto-confirmed test users/workshops without sending emails.

## 1. Apply

Run `supabase/security_phase6_storage.sql` in the SQL Editor. The updated
`supabase/storage.sql` is now safe to re-run and matches the same policy model.

## 2. Run anonymous checks

```powershell
node scripts/phase6-storage-security-tests.mjs
```

## 3. Run ownership checks

```powershell
$env:P6_MFR_A_EMAIL='...'; $env:P6_MFR_A_PASSWORD='...'
$env:P6_MFR_A_ID='<manufacturer-uuid>'; $env:P6_MFR_A_USER_ID='<auth-user-uuid>'
$env:P6_MFR_B_EMAIL='...'; $env:P6_MFR_B_PASSWORD='...'
$env:P6_MFR_B_ID='<manufacturer-uuid>'; $env:P6_MFR_B_USER_ID='<auth-user-uuid>'
node scripts/phase6-storage-security-tests.mjs
```

`P6_MFR_*_USER_ID` is the auth user id owning each workshop (from
`public.profiles`). The harness deletes only its own uploaded test objects.

## 4. What is verified

| Area | Check |
| --- | --- |
| Anonymous | cannot upload/list/delete in any bucket |
| Public images | public product-image display still works |
| Ownership | uploads only to own workshop folder |
| Cross-workshop | cannot upload into or delete from another workshop's folder |
| Private docs | no public read; per-user folder; signed URLs only |
| Signed URLs | short-lived (60s in the test), owner-only creation |

## 5. Notes

- `product-images` and `manufacturer-assets` remain **public** because product
  photos and workshop logos must render for anonymous marketplace visitors.
- `verification-documents` is **private** (`public = false`) with no public
  SELECT policy. Admin review uses signed URLs or SQL Editor/service-role access.
- The frontend derives file extensions from validated MIME types, not from
  user-supplied filenames, preventing path/extension manipulation.
- Live bucket metadata could not be read with the anon key, so the private-bucket
  configuration check is a manual SQL Editor step (queries in the migration).
- `BLOCKED` lines are never counted as PASS.
