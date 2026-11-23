-- ==============================================================================
-- FurniVision AI — Supabase Storage Configuration
-- Run this in the Supabase SQL Editor.
-- ==============================================================================
--
-- HARDENED / IDEMPOTENT (Priority 6).
-- This file is safe to re-run at any point in the migration order. It no longer
-- creates broad "any authenticated user can upload anywhere" policies: writes
-- are restricted to the caller's own workshop folder using the trusted
-- SECURITY DEFINER helper from security_phase2.sql.
--
-- security_phase6_storage.sql re-asserts the same model and adds the private
-- verification-documents bucket; keep the two files in sync.
-- ==============================================================================

-- 1. Buckets: public marketplace images + private verification documents.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES
    ('product-images', 'product-images', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']),
    ('manufacturer-assets', 'manufacturer-assets', true, 5242880,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'])
ON CONFLICT (id) DO UPDATE SET
    public = true,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES ('verification-documents', 'verification-documents', false, 10485760,
        ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'])
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 10485760,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'application/pdf'];

-- 2. Legacy broad policies are removed if present.
DROP POLICY IF EXISTS "Authenticated users can upload product images" ON storage.objects;
DROP POLICY IF EXISTS "Users can update their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Users can delete their own product images" ON storage.objects;
DROP POLICY IF EXISTS "Authenticated users can upload manufacturer assets" ON storage.objects;

-- 3. Public READ for marketplace images.
DROP POLICY IF EXISTS "Public can view product images" ON storage.objects;
CREATE POLICY "Public can view product images"
    ON storage.objects FOR SELECT USING (bucket_id = 'product-images');

DROP POLICY IF EXISTS "Public can view manufacturer assets" ON storage.objects;
CREATE POLICY "Public can view manufacturer assets"
    ON storage.objects FOR SELECT USING (bucket_id = 'manufacturer-assets');

-- 4. Owner-only writes for public image buckets.
DROP POLICY IF EXISTS "Owners can upload their own product images" ON storage.objects;
CREATE POLICY "Owners can upload their own product images"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'product-images' AND auth.role() = 'authenticated'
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
        bucket_id = 'manufacturer-assets' AND auth.role() = 'authenticated'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can update their own manufacturer assets" ON storage.objects;
CREATE POLICY "Owners can update their own manufacturer assets"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'manufacturer-assets'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

DROP POLICY IF EXISTS "Owners can delete their own manufacturer assets" ON storage.objects;
CREATE POLICY "Owners can delete their own manufacturer assets"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'manufacturer-assets'
        AND public.manufacturer_folder_is_owned((storage.foldername(name))[1], auth.uid())
    );

-- 5. Private verification documents: no public SELECT policy.
DROP POLICY IF EXISTS "Owners can read own verification documents" ON storage.objects;
CREATE POLICY "Owners can read own verification documents"
    ON storage.objects FOR SELECT
    USING (bucket_id = 'verification-documents' AND auth.role() = 'authenticated'
           AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Owners can upload own verification documents" ON storage.objects;
CREATE POLICY "Owners can upload own verification documents"
    ON storage.objects FOR INSERT
    WITH CHECK (bucket_id = 'verification-documents' AND auth.role() = 'authenticated'
                AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Owners can update own verification documents" ON storage.objects;
CREATE POLICY "Owners can update own verification documents"
    ON storage.objects FOR UPDATE
    USING (bucket_id = 'verification-documents' AND auth.role() = 'authenticated'
           AND (storage.foldername(name))[1] = auth.uid()::text);

DROP POLICY IF EXISTS "Owners can delete own verification documents" ON storage.objects;
CREATE POLICY "Owners can delete own verification documents"
    ON storage.objects FOR DELETE
    USING (bucket_id = 'verification-documents' AND auth.role() = 'authenticated'
           AND (storage.foldername(name))[1] = auth.uid()::text);
