-- ==============================================================================
-- FurniVision AI — Client Role Privileges (required for the frontend)
-- Run this in the Supabase SQL Editor after schema.sql / rls.sql / seed.sql.
-- ==============================================================================
--
-- IMPORTANT: This script does NOT disable Row Level Security and does NOT
-- create, alter or drop any RLS policy. It only grants the privileges that
-- PostgREST needs; without them every request fails with 42501.
--
-- All data visibility is still enforced by RLS. In addition, sensitive columns
-- are protected by COLUMN-LEVEL grants (Phase 2/3). This file is deliberately
-- written to be safe to re-run at ANY point in the migration order: it must
-- never re-expose profile PII or re-enable privileged field writes after
-- security_phase2.sql / security_phase3_profile_privacy.sql have been applied.
-- Never grant service_role here.
-- ==============================================================================

GRANT USAGE ON SCHEMA public TO anon, authenticated;

-- PROFILES: public display fields only. email / phone / role are intentionally
-- NOT grantable; own full row is read through get_my_profile().
GRANT SELECT (id, full_name, created_at) ON public.profiles TO anon, authenticated;
-- Clients may only change their own name and phone (see WITH CHECK in RLS).
GRANT UPDATE (full_name, phone) ON public.profiles TO authenticated;
-- No INSERT grant: profiles are created exclusively by handle_new_user().

-- MANUFACTURERS: business listing fields only. user_id / owner_name / email /
-- phone / address stay private (own row via get_my_manufacturer()).
GRANT SELECT (id, business_name, city, specialization, description, logo_url, is_verified, created_at)
    ON public.manufacturers TO anon, authenticated;
GRANT INSERT ON public.manufacturers TO authenticated;
GRANT UPDATE (business_name, owner_name, email, phone, city, address, description, specialization, logo_url)
    ON public.manufacturers TO authenticated;

-- Other tables: row visibility is governed by RLS; products have no PII and
-- their UPDATE grant excludes manufacturer_id to prevent reassignment.
GRANT SELECT ON public.categories TO anon, authenticated;
GRANT SELECT ON public.products TO anon, authenticated;
GRANT SELECT ON public.enquiries TO anon, authenticated;
GRANT SELECT ON public.wishlists TO anon, authenticated;
GRANT SELECT ON public.reviews TO anon, authenticated;

GRANT INSERT, DELETE ON public.products TO authenticated;
GRANT UPDATE (name, description, price, material, width, height, depth, image_url, city, stock_status, is_active)
    ON public.products TO authenticated;
-- Enquiry UPDATE is intentionally restricted to status only.
GRANT INSERT ON public.enquiries TO authenticated;
GRANT UPDATE (status) ON public.enquiries TO authenticated;
GRANT INSERT, DELETE ON public.wishlists TO authenticated;
GRANT INSERT, UPDATE, DELETE ON public.reviews TO authenticated;
