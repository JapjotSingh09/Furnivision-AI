-- ==============================================================================
-- FurniVision AI — Phase 2 repair
-- Apply to a database where security_phase2.sql was already executed.
--
-- Problem: the column-level SELECT grants on public.manufacturers removed the
-- table-level SELECT privilege. RLS policy expressions are evaluated with the
-- caller's privileges, so the direct subqueries on manufacturers inside the
-- products / enquiries / storage policies failed with:
--   42501 "permission denied for table manufacturers"
-- This made anon product reads return HTTP 401.
--
-- Fix: move those ownership/verification checks into SECURITY DEFINER helper
-- functions (pinned search_path, userId bound to auth.uid()) and use them in
-- the policies. No table-level SELECT on manufacturers is restored, so private
-- business data stays hidden. No RLS guarantee is weakened.
--
-- This file is idempotent: every CREATE is preceded by DROP IF EXISTS and
-- functions use CREATE OR REPLACE. No tables or user data are touched.
-- ==============================================================================

-- 1. Trusted helpers for policy evaluation -------------------------------------
CREATE OR REPLACE FUNCTION public.manufacturer_is_verified(p_manufacturer_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.manufacturers m
    WHERE m.id = p_manufacturer_id AND m.is_verified = true
  )
$$;

CREATE OR REPLACE FUNCTION public.manufacturer_is_owned(p_manufacturer_id uuid, p_user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.manufacturers m
    WHERE m.id = p_manufacturer_id AND m.user_id = p_user_id AND p_user_id = auth.uid()
  )
$$;

CREATE OR REPLACE FUNCTION public.manufacturer_is_owned_and_verified(p_manufacturer_id uuid, p_user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.manufacturers m
    WHERE m.id = p_manufacturer_id AND m.user_id = p_user_id
      AND m.is_verified = true AND p_user_id = auth.uid()
  )
$$;

CREATE OR REPLACE FUNCTION public.manufacturer_folder_is_owned(p_folder text, p_user_id uuid)
RETURNS boolean LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.manufacturers m
    WHERE m.id::text = p_folder AND m.user_id = p_user_id AND p_user_id = auth.uid()
  )
$$;

REVOKE ALL ON FUNCTION public.manufacturer_is_verified(uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manufacturer_is_owned(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manufacturer_is_owned_and_verified(uuid, uuid) FROM PUBLIC;
REVOKE ALL ON FUNCTION public.manufacturer_folder_is_owned(text, uuid) FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.manufacturer_is_verified(uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manufacturer_is_owned(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manufacturer_is_owned_and_verified(uuid, uuid) TO anon, authenticated;
GRANT EXECUTE ON FUNCTION public.manufacturer_folder_is_owned(text, uuid) TO anon, authenticated;

-- 2. PRODUCTS — Option B, helper-based -----------------------------------------
DROP POLICY IF EXISTS "Public can view active products from verified workshops" ON public.products;
CREATE POLICY "Public can view active products from verified workshops"
    ON public.products FOR SELECT
    USING (
        (is_active = true AND public.manufacturer_is_verified(manufacturer_id))
        OR public.manufacturer_is_owned(manufacturer_id, auth.uid())
    );

DROP POLICY IF EXISTS "Owners can insert own products (drafts until verified)" ON public.products;
CREATE POLICY "Owners can insert own products (drafts until verified)"
    ON public.products FOR INSERT
    WITH CHECK (
        public.manufacturer_is_owned(manufacturer_id, auth.uid())
        AND (
            is_active = false
            OR public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid())
        )
    );

DROP POLICY IF EXISTS "Owners can update own products (publish only when verified)" ON public.products;
CREATE POLICY "Owners can update own products (publish only when verified)"
    ON public.products FOR UPDATE
    USING (public.manufacturer_is_owned(manufacturer_id, auth.uid()))
    WITH CHECK (
        public.manufacturer_is_owned(manufacturer_id, auth.uid())
        AND (
            is_active = false
            OR public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid())
        )
    );

DROP POLICY IF EXISTS "Verified owners can delete own products" ON public.products;
CREATE POLICY "Verified owners can delete own products"
    ON public.products FOR DELETE
    USING (public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid()));

-- 3. ENQUIRIES — helper-based ---------------------------------------------------
DROP POLICY IF EXISTS "Manufacturers can view received enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can view received enquiries"
    ON public.enquiries FOR SELECT
    USING (
        auth.uid() = customer_id
        OR public.manufacturer_is_owned(manufacturer_id, auth.uid())
    );

DROP POLICY IF EXISTS "Manufacturers can update only the status of their enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can update only the status of their enquiries"
    ON public.enquiries FOR UPDATE
    USING (public.manufacturer_is_owned(manufacturer_id, auth.uid()))
    WITH CHECK (public.manufacturer_is_owned(manufacturer_id, auth.uid()));

-- 4. STORAGE — helper-based -----------------------------------------------------
DROP POLICY IF EXISTS "Owners can upload their own product images" ON storage.objects;
CREATE POLICY "Owners can upload their own product images"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'product-images'
        AND auth.role() = 'authenticated'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can update their own product images" ON storage.objects;
CREATE POLICY "Owners can update their own product images"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'product-images'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can delete their own product images" ON storage.objects;
CREATE POLICY "Owners can delete their own product images"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'product-images'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can upload their own manufacturer assets" ON storage.objects;
CREATE POLICY "Owners can upload their own manufacturer assets"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'manufacturer-assets'
        AND auth.role() = 'authenticated'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can update their own manufacturer assets" ON storage.objects;
CREATE POLICY "Owners can update their own manufacturer assets"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'manufacturer-assets'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

-- 5. Post-repair checks ---------------------------------------------------------
-- SELECT tablename, policyname, cmd FROM pg_policies
-- WHERE schemaname IN ('public','storage') ORDER BY tablename, policyname;
--
-- Anon REST checks after applying:
--   GET /rest/v1/products?select=id&limit=1            -> 200 with rows
--   GET /rest/v1/profiles?select=*&limit=1             -> 401
--   GET /rest/v1/manufacturers?select=email&limit=1    -> 401
