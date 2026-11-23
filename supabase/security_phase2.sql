-- ==============================================================================
-- FurniVision AI — Phase 2 security hardening (server-side RBAC & PII)
-- Run AFTER schema.sql, rls.sql, seed.sql and grants.sql.
-- This file SUPERSEDES the conflicting parts of rls.sql / grants.sql.
--
-- IMPORTANT: No service_role key is used anywhere in the frontend. All elevated
-- operations below happen in SECURITY DEFINER functions/triggers owned by
-- postgres, with a pinned search_path.
--
-- Product policy = Option B (draft approach):
--   * unverified workshop owners may INSERT/UPDATE only is_active = false drafts
--   * only verified owners may publish (is_active = true), update live products
--     or delete products
-- ==============================================================================

-- Pre-flight: review the live policies before applying.
-- SELECT tablename, policyname, cmd, qual, with_check
-- FROM pg_policies WHERE schemaname = 'public' ORDER BY tablename, policyname;

-- ------------------------------------------------------------------------------
-- 1. Trigger: never trust a client-supplied role
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS trigger
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public, pg_temp
AS $$
BEGIN
    INSERT INTO public.profiles (id, email, full_name, role)
    VALUES (
        NEW.id,
        NEW.email,
        COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
        'customer'::public.user_role
    )
    ON CONFLICT (id) DO NOTHING;
    RETURN NEW;
END $$;

-- ------------------------------------------------------------------------------
-- 2. Verification default + derived role
--    Existing rows are deliberately left untouched (grandfathered) so the live
--    marketplace keeps working. Only NEW workshops are unverified.
-- ------------------------------------------------------------------------------
ALTER TABLE public.manufacturers
    ALTER COLUMN is_verified SET DEFAULT false;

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
            UPDATE public.profiles SET role = 'customer' WHERE id = OLD.user_id;
        END IF;
        RETURN OLD;
    END IF;

    IF NEW.is_verified THEN
        UPDATE public.profiles SET role = 'manufacturer' WHERE id = NEW.user_id;
    ELSIF NOT EXISTS (
        SELECT 1 FROM public.manufacturers
        WHERE user_id = NEW.user_id AND is_verified = true
    ) THEN
        UPDATE public.profiles SET role = 'customer' WHERE id = NEW.user_id;
    END IF;
    RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS trg_sync_manufacturer_role ON public.manufacturers;
CREATE TRIGGER trg_sync_manufacturer_role
    AFTER INSERT OR UPDATE OF is_verified ON public.manufacturers
    FOR EACH ROW EXECUTE FUNCTION public.sync_manufacturer_role();

DROP TRIGGER IF EXISTS trg_clear_manufacturer_role ON public.manufacturers;
CREATE TRIGGER trg_clear_manufacturer_role
    AFTER DELETE ON public.manufacturers
    FOR EACH ROW EXECUTE FUNCTION public.sync_manufacturer_role();

-- ------------------------------------------------------------------------------
-- 3. Narrow RPCs so users can read their own full row without exposing those
--    columns on the public table grants.
-- ------------------------------------------------------------------------------
CREATE OR REPLACE FUNCTION public.get_my_profile()
RETURNS public.profiles
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$ SELECT * FROM public.profiles WHERE id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.get_my_manufacturer()
RETURNS public.manufacturers
LANGUAGE sql SECURITY DEFINER STABLE
SET search_path = public, pg_temp
AS $$ SELECT * FROM public.manufacturers WHERE user_id = auth.uid() LIMIT 1 $$;

REVOKE ALL ON FUNCTION public.get_my_profile() FROM PUBLIC;
REVOKE ALL ON FUNCTION public.get_my_manufacturer() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.get_my_profile() TO authenticated;
GRANT EXECUTE ON FUNCTION public.get_my_manufacturer() TO authenticated;

-- RLS policy expressions are evaluated with the caller's privileges. Because
-- public.manufacturers no longer has a table-level SELECT grant (only safe
-- columns), direct subqueries in policies fail with "permission denied for
-- table manufacturers". These SECURITY DEFINER helpers let policies evaluate
-- ownership/verification without granting table-level SELECT back to clients.
-- p_user_id is always checked against auth.uid() so callers cannot probe
-- another user's ownership.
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

-- ------------------------------------------------------------------------------
-- 4. PROFILES — public names only; role/email/phone readable only via RPC
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public safe profile fields are viewable"
    ON public.profiles FOR SELECT USING (true);

DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
-- No INSERT policy: profiles are created exclusively by handle_new_user().

DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own safe profile fields"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id)
    WITH CHECK (auth.uid() = id);

REVOKE SELECT, INSERT, UPDATE ON public.profiles FROM anon, authenticated;
GRANT SELECT (id, full_name, created_at) ON public.profiles TO anon, authenticated;
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;

-- ------------------------------------------------------------------------------
-- 5. MANUFACTURERS — verified listings public, private fields never grantable
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view manufacturers" ON public.manufacturers;
CREATE POLICY "Verified workshops are publicly visible"
    ON public.manufacturers FOR SELECT
    USING (is_verified = true OR auth.uid() = user_id);

DROP POLICY IF EXISTS "Authenticated users can create a manufacturer record" ON public.manufacturers;
CREATE POLICY "Users can register only their own unverified workshop"
    ON public.manufacturers FOR INSERT
    WITH CHECK (auth.uid() = user_id AND is_verified = false);

DROP POLICY IF EXISTS "Manufacturers can update own record" ON public.manufacturers;
CREATE POLICY "Owners can update their own workshop"
    ON public.manufacturers FOR UPDATE
    USING (auth.uid() = user_id)
    WITH CHECK (auth.uid() = user_id);

REVOKE SELECT, INSERT, UPDATE ON public.manufacturers FROM anon, authenticated;
GRANT SELECT (id, business_name, city, specialization, description, logo_url, is_verified, created_at)
    ON public.manufacturers TO anon, authenticated;
GRANT INSERT ON public.manufacturers TO authenticated;  -- constrained by WITH CHECK
GRANT UPDATE (business_name, owner_name, email, phone, city, address, description, specialization, logo_url)
    ON public.manufacturers TO authenticated;           -- no user_id / is_verified

-- ------------------------------------------------------------------------------
-- 6. PRODUCTS — Option B: unverified owners may save drafts only
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Anyone can view active products" ON public.products;
DROP POLICY IF EXISTS "Public can view active products from verified workshops" ON public.products;
CREATE POLICY "Public can view active products from verified workshops"
    ON public.products FOR SELECT
    USING (
        (is_active = true AND public.manufacturer_is_verified(manufacturer_id))
        OR public.manufacturer_is_owned(manufacturer_id, auth.uid())
    );

DROP POLICY IF EXISTS "Manufacturers can insert own products" ON public.products;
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

DROP POLICY IF EXISTS "Manufacturers can update own products" ON public.products;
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

DROP POLICY IF EXISTS "Manufacturers can delete own products" ON public.products;
DROP POLICY IF EXISTS "Verified owners can delete own products" ON public.products;
CREATE POLICY "Verified owners can delete own products"
    ON public.products FOR DELETE
    USING (public.manufacturer_is_owned_and_verified(manufacturer_id, auth.uid()));

REVOKE UPDATE ON public.products FROM authenticated;
GRANT UPDATE (name, description, price, material, width, height, depth, image_url, city, stock_status, is_active)
    ON public.products TO authenticated;   -- no manufacturer_id reassignment

-- ------------------------------------------------------------------------------
-- 7. ENQUIRIES — status updates must stay status-only in practice
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Manufacturers can update enquiry status" ON public.enquiries;
DROP POLICY IF EXISTS "Manufacturers can update only the status of their enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can update only the status of their enquiries"
    ON public.enquiries FOR UPDATE
    USING (public.manufacturer_is_owned(manufacturer_id, auth.uid()))
    WITH CHECK (public.manufacturer_is_owned(manufacturer_id, auth.uid()));

-- The SELECT policy for received enquiries also used a direct subquery.
DROP POLICY IF EXISTS "Manufacturers can view received enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can view received enquiries"
    ON public.enquiries FOR SELECT
    USING (
        auth.uid() = customer_id
        OR public.manufacturer_is_owned(manufacturer_id, auth.uid())
    );

-- ------------------------------------------------------------------------------
-- 8. STORAGE — ownership-based paths (uploads are foldered by manufacturer.id)
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Owners can upload their own product images" ON storage.objects;
CREATE POLICY "Owners can upload their own product images"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'product-images'
        AND auth.role() = 'authenticated'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Users can update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Owners can update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Owners can delete their own product images" ON storage.objects;
CREATE POLICY "Owners can update their own product images"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'product-images'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );
CREATE POLICY "Owners can delete their own product images"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'product-images'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Authenticated users can upload manufacturer assets" ON storage.objects;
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

-- ------------------------------------------------------------------------------
-- 9. Post-migration verification queries (read-only)
-- ------------------------------------------------------------------------------
-- SELECT tablename, policyname, cmd, qual, with_check FROM pg_policies
-- WHERE schemaname='public' ORDER BY tablename, policyname;
--
-- SELECT table_name, column_name, privilege_type
-- FROM information_schema.column_privileges
-- WHERE table_schema='public' AND table_name IN ('profiles','manufacturers','products')
-- ORDER BY table_name, column_name;
--
-- Anon-key REST smoke tests expected after migration:
--   GET /rest/v1/profiles?select=*                 -> 400/403 (email not grantable)
--   GET /rest/v1/profiles?select=id,full_name      -> 200
--   GET /rest/v1/manufacturers?select=email        -> 400/403
--   GET /rest/v1/products?select=*                 -> active products of verified workshops only
--   PATCH /rest/v1/profiles?... role=manufacturer  -> 400/403 (role not grantable)
