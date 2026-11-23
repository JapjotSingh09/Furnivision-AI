# Priority 7 — password reset & account security tests

Anonymous checks need no accounts. Destructive password changes are opt-in and
require explicit environment flags. Credentials are read from environment
variables only and never logged.

## 1. Apply the migration

Run `supabase/security_phase7_account_security.sql` in the SQL Editor. It adds
an `auth.users.email` → `profiles.email` sync trigger so confirmed email changes
do not leave a stale profile copy. It does not alter RLS policies.

## 2. Run the harness

```powershell
node scripts/phase7-account-security-tests.mjs
```

With a test account:

```powershell
$env:P7_USER_EMAIL='...'; $env:P7_USER_PASSWORD='...'
$env:P7_OTHER_EMAIL='...'; $env:P7_OTHER_PASSWORD='...'
node scripts/phase7-account-security-tests.mjs
```

Password change (mutates the test account — opt-in only):

```powershell
$env:P7_ALLOW_PASSWORD_CHANGE='1'; $env:P7_NEW_PASSWORD='a-strong-new-password'
node scripts/phase7-account-security-tests.mjs
```

## 3. Manual browser checks (mailbox required)

| Flow | Steps | Expected |
| --- | --- | --- |
| Forgot password | Navbar → Login → "Forgot your password?" | Opens `/reset-password` request form |
| Reset request | Submit a registered address | Generic success message; no enumeration |
| Reset request (unknown) | Submit an unregistered address | Same generic success message |
| Valid recovery link | Open emailed link | "Set a new password" form; session recovered |
| Expired/invalid link | Open an old or altered link | Clear invalid/expired message + request new link |
| Password update | Submit new password + confirmation | Password updated; can sign in with new password |
| Authenticated change | `/account` → Change password | Updated without signing out |
| Profile edit | `/account` → edit name/phone → Save | Saved; role/verification remain read-only |
| Email change | `/account` → request new email | Confirmation link; profile updates after confirmation |
| Role escalation | DevTools PATCH `profiles.role` | Rejected by column grants + guard trigger |
| `/account` anonymous | Sign out; visit `/account` | Redirected to `/`; auth modal opens |
| Session persistence | Sign in; refresh | Still signed in |
| Logout | Sign out; visit `/account` | Redirected; no cached data |

## 4. What is verified by the harness

- Recover endpoint does not disclose registration status.
- Anonymous cannot edit profiles or call `get_my_profile`.
- Authenticated user can edit only safe fields; role/email/id patches rejected.
- Session refresh and logout invalidation.
- Cross-user profile edits rejected.
- Password update (when explicitly enabled).

## 5. Notes

- No password, recovery token, or sensitive auth value is logged or stored in
  localStorage by the app or the harness.
- `BLOCKED` lines are never counted as PASS. Email confirmation and recovery-link
  expiry cannot be verified without mailbox access and are marked BLOCKED.
