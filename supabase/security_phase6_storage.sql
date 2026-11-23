-- ==============================================================================
-- FurniVision AI — Priority 6: Supabase Storage security
-- Run AFTER security_phase2.sql / repair / phase3 / phase4.
--
-- Scope:
--   * Re-assert owner-folder storage policies for the two public image buckets
--     (product-images, manufacturer-assets) and remove any legacy broad
--     policies that could have been recreated by an older storage.sql.
--   * Add owner DELETE for manufacturer-assets.
--   * Add a PRIVATE verification-documents bucket with per-user folder policies
--     (no public SELECT; access via RLS + signed URLs).
--
-- Public image display and existing upload paths are unchanged.
-- Idempotent. No object data is touched. No service_role key is used.
-- ==============================================================================

-- ------------------------------------------------------------------------------
-- 0. Remove legacy broad policies (safe if absent).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Authenticated users can upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload manufacturer assets" ON storage.objects;
DROP POLICY IF EXISTS "Public can view manufacturer assets" ON storage.objects; -- re-created below
DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;      -- re-created below

-- ------------------------------------------------------------------------------
-- 1. Public READ for marketplace images (genuinely required by the app).
-- ------------------------------------------------------------------------------
DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
CREATE POLICY "Public can view product images"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Public can view manufacturer assets" ON storage.objects;
CREATE POLICY "Public can view manufacturer assets"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'manufacturer-assets');

-- ------------------------------------------------------------------------------
-- 2. Owner-folder writes for public image buckets (helper from Phase 2).
-- ------------------------------------------------------------------------------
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

-- NEW: owners may delete their own workshop logo/asset.
DROP POLICY IF EXISTS "Owners can delete their own manufacturer assets" ON storage.objects;
CREATE POLICY "Owners can delete their own manufacturer assets"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'manufacturer-assets'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

-- ------------------------------------------------------------------------------
-- 3. Private bucket for confidential verification documents.
--    public = false, typed size limit, image + PDF documents only.
--    Objects are stored under <auth.uid()>/... (user folder), not a workshop id,
--    so applicants can upload before a manufacturer record exists.
-- ------------------------------------------------------------------------------
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'verification-documents',
    'verification-documents',
    false,
    10485760, -- 10 MB
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf']
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- Note: there is deliberately NO public SELECT policy for this bucket.
DROP POLICY IF EXISTS "Owners can read own verification documents" ON storage.objects;
CREATE POLICY "Owners can read own verification documents"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'verification-documents'
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Owners can upload own verification documents" ON storage.objects;
CREATE POLICY "Owners can upload own verification documents"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'verification-documents'
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Owners can update own verification documents" ON storage.objects;
CREATE POLICY "Owners can update own verification documents"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'verification-documents'
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Owners can delete own verification documents" ON storage.objects;
CREATE POLICY "Owners can delete own verification documents"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'verification-documents'
        AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- ------------------------------------------------------------------------------
-- 4. Verification queries (read-only)
-- ------------------------------------------------------------------------------
-- SELECT id, name, public, file_size_limit, allowed_mime_types
--   FROM storage.buckets ORDER BY name;
--
-- SELECT policyname, cmd, qual, with_check FROM pg_policies
--  WHERE schemaname='storage' ORDER BY tablename, policyname;
--
-- Expected REST behaviour:
--   anonymous GET /storage/v1/object/verification-documents/... -> 401/403/404
--   owner    GET (with JWT) -> 200; other user -> 401/403/404
--   any user POST to another user's folder -> 401/403
