-- ==============================================================================
-- FurniVision AI — Priority 4: Manufacturer verification security
-- Run AFTER security_phase2.sql / repair / security_phase3_profile_privacy.sql.
--
-- Scope (Priority 4 only):
--   * Defence in depth: block client-driven self-verification and ownership
--     transfer on public.manufacturers at trigger level, independently of the
--     column-level GRANTs.
--   * Enquiry access reserved for VERIFIED workshops (customer's own enquiries
--     are unaffected).
--   * Re-assert the manufacturer column privileges so this migration is safe
--     even if an older grants.sql was applied by mistake.
--
-- NOT in this migration: protected routes (P5), storage (P6), password reset (P7).
--
-- Idempotent. Non-destructive. No RLS is disabled and no broad grant is added.
-- Admin approval continues to be performed in the Supabase SQL Editor:
--   UPDATE public.manufacturers SET is_verified = true WHERE user_id = '<uuid>';
-- (Direct SQL Editor sessions have no JWT role claim, so the guard does not
-- interfere with authorized administrator action.)
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 1. Re-assert hardened manufacturer privileges (safe to repeat).
-- ------------------------------------------------------------------------------
REVOKE ALL ON public.manufacturers FROM anon, authenticated;
GRANT SELECT (id, business_name, city, specialization, description, logo_url, is_verified, created_at)
    ON public.manufacturers TO anon, authenticated;
GRANT INSERT ON public.manufacturers TO authenticated;
-- Deliberately excludes user_id and is_verified.
GRANT UPDATE (business_name, owner_name, email, phone, city, address, description, specialization, logo_url)
    ON public.manufacturers TO authenticated;

-- ------------------------------------------------------------------------------
-- 2. Guard trigger: clients can never verify themselves or transfer ownership.
--    PostgREST sets request.jwt.claim.role for real client requests; SQL Editor
--    and other trusted server-side sessions do not, so administrative approval
--    and seeding keep working. JWT claims cannot be forged by an API client
--    (Supabase's own auth.uid()/auth.role() rely on the same mechanism).
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.enforce_manufacturer_verification()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
DECLARE
    v_client boolean := current_setting('request.jwt.claim.role', true) IN ('authenticated', 'anon');
BEGIN
    IF TG_OP = 'INSERT' THEN
        IF v_client AND NEW.is_verified THEN
            RAISE EXCEPTION 'A workshop cannot verify itself'
                USING ERRCODE = '42501';
        END IF;
        RETURN NEW;
    END IF;

    -- Ownership is immutable for client-originated writes.
    IF v_client AND NEW.user_id IS DISTINCT FROM OLD.user_id THEN
        RAISE EXCEPTION 'Workshop ownership cannot be changed'
            USING ERRCODE = '42501';
    END IF;

    -- Verification status is exclusively administrator/server controlled.
    IF v_client AND NEW.is_verified IS DISTINCT FROM OLD.is_verified THEN
        RAISE EXCEPTION 'Workshop verification status cannot be modified by the client'
            USING ERRCODE = '42501';
    END IF;

    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_enforce_manufacturer_verification ON public.manufacturers;
CREATE TRIGGER trg_enforce_manufacturer_verification
    BEFORE INSERT OR UPDATE ON public.manufacturers
    FOR EACH ROW EXECUTE FUNCTION public.enforce_manufacturer_verification();

-- ------------------------------------------------------------------------------
-- 3. Customer enquiries: only VERIFIED workshops may read/act on them.
--    A customer can always read their own enquiries via the first OR branch.
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Manufacturers can view received enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can view received enquiries"
    ON public.enquiries FOR SELECT
    USING (
        auth.uid() = customer_id
        OR public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid())
    );

DROP POLICY IF EXISTS "Manufacturers can update only the status of their enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can update only the status of their enquiries"
    ON public.enquiries FOR UPDATE
    USING (public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid()))
    WITH CHECK (public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid()));

-- ------------------------------------------------------------------------------
-- 4. Verification notes / post-migration checks (read-only)
-- ------------------------------------------------------------------------------
-- SELECT m.id, m.is_verified, p.role
--   FROM public.manufacturers m JOIN public.profiles p ON p.id = m.user_id
--  ORDER BY m.created_at DESC;
--
-- Expected after admin verification (SQL Editor):
--   is_verified = true, p.role = 'manufacturer' (derived by sync_manufacturer_role).
--
-- REST checks with an authenticated manufacturer token:
--   PATCH /rest/v1/manufacturers?id=eq.<own> {"is_verified":true}   -> 401/403
--   PATCH /rest/v1/manufacturers?id=eq.<own> {"user_id":"<other>"}  -> 401/403
--   GET   /rest/v1/enquiries?manufacturer_id=eq.<unverified>       -> [] (no rows)
