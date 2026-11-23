-- ==============================================================================
-- FurniVision AI — Phase 4: private room-photograph storage
-- Run this in the Supabase SQL Editor. Safe to re-run (idempotent).
-- ==============================================================================
--
-- This migration is ADDITIVE ONLY. It creates one new private bucket and four
-- owner-scoped policies. It does not alter, drop or weaken any existing table,
-- grant, RLS policy, role or storage bucket from previous phases.
--
-- Objects are stored as `{auth.uid()}/{timestamp}-{random}.{ext}`. The folder
-- name is the trusted user id, so RLS can guarantee that a customer can only
-- read or change their own photographs. There is deliberately NO public SELECT
-- policy and no public URL is ever generated for this bucket.
-- ==============================================================================

-- 1. Private bucket. Marketplace image buckets remain public and unchanged.
INSERT INTO storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
VALUES (
    'room-images',
    'room-images',
    false,
    5242880,
    ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif']
)
ON CONFLICT (id) DO UPDATE SET
    public = false,
    file_size_limit = 5242880,
    allowed_mime_types = ARRAY['image/jpeg', 'image/png', 'image/webp', 'image/avif'];

-- 2. Owner-only READ. No anon / public policy is created for this bucket.
DROP POLICY IF EXISTS "Owners can read own room images" ON storage.objects;
CREATE POLICY "Owners can read own room images"
    ON storage.objects FOR SELECT
    USING (
        bucket_id = 'room-images' AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- 3. Owner-only INSERT into their own folder.
DROP POLICY IF EXISTS "Owners can upload own room images" ON storage.objects;
CREATE POLICY "Owners can upload own room images"
    ON storage.objects FOR INSERT
    WITH CHECK (
        bucket_id = 'room-images' AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

-- 4. Owner-only UPDATE and DELETE.
DROP POLICY IF EXISTS "Owners can update own room images" ON storage.objects;
CREATE POLICY "Owners can update own room images"
    ON storage.objects FOR UPDATE
    USING (
        bucket_id = 'room-images' AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );

DROP POLICY IF EXISTS "Owners can delete own room images" ON storage.objects;
CREATE POLICY "Owners can delete own room images"
    ON storage.objects FOR DELETE
    USING (
        bucket_id = 'room-images' AND auth.role() = 'authenticated'
        AND (storage.foldername(name))[1] = auth.uid()::text
    );
