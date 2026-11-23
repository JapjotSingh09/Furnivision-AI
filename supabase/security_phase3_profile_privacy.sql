-- ==============================================================================
-- FurniVision AI — Priority 3: Profile privacy & personal data protection
-- Run AFTER security_phase2.sql and security_phase2_repair.sql.
--
-- Scope (Priority 3 only):
--   * Make the table/column privilege model safe to re-apply at any time.
--   * Add trigger-level protection for immutable profile fields (id, created_at)
--     and for privileged fields (email, role) as defence in depth on top of the
--     existing column-level GRANTs.
--   * Keep role derivation from verified manufacturers working unchanged.
--
-- NOT in this migration (handled in later priorities):
--   * manufacturer verification gates  -> Priority 4
--   * protected routes                 -> Priority 5
--   * storage buckets / signed URLs    -> Priority 6
--   * password reset / email sync      -> Priority 7
--
-- Idempotent: every policy/function/trigger is dropped or CREATE OR REPLACE'd.
-- No tables, rows, or existing policies are dropped destructively.
-- No service_role key is used; all elevated code runs in SECURITY DEFINER
-- functions owned by the migration role (postgres) with a pinned search_path.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Re-assert the hardened privilege model.
--    security_phase2.sql already applies these; re-stating them here makes this
--    migration safe even if grants.sql was (re)applied afterwards.
-- ------------------------------------------------------------------------------
REVOKE ALL ON public.profiles FROM anon, authenticated;
REVOKE ALL ON public.manufacturers FROM anon, authenticated;
REVOKE ALL ON public.products FROM anon, authenticated;

-- Public profile data: identity + display name + creation timestamp only.
-- email, phone, role are deliberately NOT granted.
GRANT SELECT (id, full_name, created_at) ON public.profiles TO anon, authenticated;
-- Clients may only change their own display name and phone number.
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;
-- No INSERT grant: profiles are created exclusively by handle_new_user().

-- Public workshop data: business listing fields only.
-- user_id, email, phone, address, owner_name are deliberately NOT granted.
GRANT SELECT (id, business_name, city, specialization, description, logo_url, is_verified, created_at)
    ON public.manufacturers TO anon, authenticated;
GRANT INSERT ON public.manufacturers TO authenticated;
GRANT UPDATE (business_name, owner_name, email, phone, city, address, description, specialization, logo_url)
    ON public.manufacturers TO authenticated;

-- Products: public reads; column-scoped writes (no reassignment to another workshop).
GRANT SELECT ON public.products TO anon, authenticated;
GRANT INSERT, DELETE ON public.products TO authenticated;
GRANT UPDATE (name, description, price, material, width, height, depth, image_url, city, stock_status, is_active)
    ON public.products TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Trusted internal context marker.
--    Only postgres-owned SECURITY DEFINER code can call this (no role is granted
--    EXECUTE). PostgREST clients cannot set arbitrary GUCs, so this cannot be
--    forged through the REST API. It lets the legitimate role-derivation trigger
--    (and, later, the email-sync trigger) update privileged profile columns
--    while blocking every client-driven attempt.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.mark_internal_profile_update()
RETURNS void
LANGUAGE sql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$ SELECT set_config('furnivision.trusted_profile_update', '1', true) $$;

REVOKE ALL ON FUNCTION public.mark_internal_profile_update() FROM PUBLIC;

-- ------------------------------------------------------------------------------
-- 3. Guard trigger: privileged / immutable profile fields.
--    id and created_at are always immutable (even for trusted internal code).
--    email and role may change only through trusted internal SECURITY DEFINER
--    functions that first call mark_internal_profile_update().
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_profile_protected_fields()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_trusted boolean := coalesce(current_setting('furnivision.trusted_profile_update', true), '') = '1';
BEGIN
    IF NEW.id IS DISTINCT FROM OLD.id OR NEW.created_at IS DISTINCT FROM OLD.created_at THEN
        RAISE EXCEPTION 'Profile identity fields are immutable'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.email IS DISTINCT FROM OLD.email AND NOT v_trusted THEN
        RAISE EXCEPTION 'Profile email cannot be modified by the client'
            USING ERRCODE = '42501';
    END IF;

    IF NEW.role IS DISTINCT FROM OLD.role AND NOT v_trusted THEN
        RAISE EXCEPTION 'Profile role cannot be modified by the client'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_profile_protected_fields ON public.profiles;
CREATE TRIGGER trg_enforce_profile_protected_fields
    BEFORE UPDATE ON public.profiles
    FOR EACH ROW EXECUTE FUNCTION public.enforce_profile_protected_fields();

-- ------------------------------------------------------------------------------
-- 4. Keep the existing derived-role workflow working with the new guard.
--    This is a faithful copy of the Phase 2 function with one added line that
--    marks each privileged profile update as trusted. No behaviour change:
--    verified workshop -> manufacturer, otherwise -> customer.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.sync_manufacturer_role()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    IF TG_OP = 'DELETE' THEN
        IF NOT EXISTS (
            SELECT 1 FROM public.manufacturers
            WHERE user_id = OLD.user_id AND is_verified = true
        ) THEN
            PERFORM public.mark_internal_profile_update();
            UPDATE public.profiles SET role = 'customer' WHERE id = OLD.user_id;
        END IF;
        RETURN OLD;
    END IF;

    IF NEW.is_verified THEN
        PERFORM public.mark_internal_profile_update();
        UPDATE public.profiles SET role = 'manufacturer' WHERE id = NEW.user_id;
    ELSIF NOT EXISTS (
        SELECT 1 FROM public.manufacturers
        WHERE user_id = NEW.user_id AND is_verified = true
    ) THEN
        PERFORM public.mark_internal_profile_update();
        UPDATE public.profiles SET role = 'customer' WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
END $$;

-- The triggers that invoke sync_manufacturer_role() are unchanged from Phase 2.
-- They are re-declared here so this migration is self-contained and idempotent.
DROP TRIGGER IF EXISTS trg_sync_manufacturer_role ON public.manufacturers;
CREATE TRIGGER trg_sync_manufacturer_role
    AFTER INSERT OR UPDATE OF is_verified ON public.manufacturers
    FOR EACH ROW EXECUTE FUNCTION public.sync_manufacturer_role();

DROP TRIGGER IF EXISTS trg_clear_manufacturer_role ON public.manufacturers;
CREATE TRIGGER trg_clear_manufacturer_role
    AFTER DELETE ON public.manufacturers
    FOR EACH ROW EXECUTE FUNCTION public.sync_manufacturer_role();

-- ------------------------------------------------------------------------------
-- 5. Make the original grants.sql safe to re-run in the future.
--    (Kept in sync with the model above; see the updated supabase/grants.sql.)
-- ------------------------------------------------------------------------------

-- ------------------------------------------------------------------------------
-- 6. Post-migration verification (read-only, run manually)
-- ------------------------------------------------------------------------------
-- SELECT tablename, policyname, cmd FROM pg_policies
--  WHERE schemaname='public' ORDER BY tablename, policyname;
--
-- SELECT table_name, column_name, privilege_type
--  FROM information_schema.column_privileges
--  WHERE table_schema='public' AND table_name IN ('profiles','manufacturers','products')
--  ORDER BY table_name, column_name;
--
-- SELECT tgname FROM pg_trigger
--  WHERE tgrelid='public.profiles'::regclass AND NOT tgisinternal;
--
-- REST smoke tests (anon key):
--   GET /rest/v1/profiles?select=*                     -> 401
--   GET /rest/v1/profiles?select=id,full_name          -> 200
--   GET /rest/v1/manufacturers?select=email            -> 401
--   PATCH /rest/v1/profiles?... {"role":"manufacturer"}-> 401/403 (client)
--   PATCH /rest/v1/profiles?... {"email":"x@y.z"}      -> 401/403 (client)
