-- ==============================================================================
-- FurniVision AI — Priority 7: Account security (profile email consistency)
-- Run AFTER security_phase3_profile_privacy.sql (and ideally phase4/6).
--
-- Problem addressed: Supabase Auth stores the authoritative email in auth.users.
-- public.profiles.email is a copy used by the app. When a user confirms an email
-- change, auth.users.email changes but the profile copy became stale.
--
-- Fix: an AFTER UPDATE OF email trigger on auth.users syncs the profile copy.
-- It runs in a SECURITY DEFINER function with a pinned search_path and uses the
-- same trusted internal marker as the Priority 3 guard trigger, so the sync is
-- allowed while direct client updates of profiles.email stay forbidden.
--
-- Idempotent. No table, column, row, RLS policy or grant is dropped or weakened.
-- No service_role key is used in frontend code.
-- ==============================================================================

-- Re-declare the trusted marker so this migration is self-contained.
CREATE OR REPLACE FUNCTION public.mark_internal_profile_update()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT set_config('furnivision.trusted_profile_update', '1', true) $$;

REVOKE ALL ON FUNCTION public.mark_internal_profile_update() FROM PUBLIC;

CREATE OR REPLACE FUNCTION public.sync_profile_email_from_auth()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF NEW.email IS DISTINCT FROM OLD.email THEN
        PERFORM public.mark_internal_profile_update();
        UPDATE public.profiles
           SET email = NEW.email
         WHERE id = NEW.id;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_profile_email_from_auth ON auth.users;
CREATE TRIGGER trg_sync_profile_email_from_auth
    AFTER UPDATE OF email ON auth.users
    FOR EACH ROW EXECUTE FUNCTION public.sync_profile_email_from_auth();

-- Re-assert that email/role are never client-updatable on profiles.
REVOKE UPDATE ON public.profiles FROM anon, authenticated;
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;

-- ------------------------------------------------------------------------------
-- Verification (read-only, run in SQL Editor)
-- ------------------------------------------------------------------------------
-- SELECT u.email AS auth_email, p.email AS profile_email
--   FROM auth.users u JOIN public.profiles p ON p.id = u.id
--  WHERE u.email IS DISTINCT FROM p.email;
-- Expected: zero rows after an email change is confirmed.
--
-- Client REST check:
--   PATCH /rest/v1/profiles?id=eq.<own> {"email":"other@example.test"} -> 401/403
