-- ==============================================================================
-- FurniVision AI — restrict enquiry UPDATE to the status column only
--
-- Current state: grants.sql gives `authenticated` table-wide UPDATE on
-- public.enquiries. The Phase 2 RLS policy already scopes updates to enquiries
-- belonging to the caller's workshop, but it cannot restrict *which columns*
-- change. A workshop owner could therefore overwrite `message`, `customer_id`,
-- `product_id` or `manufacturer_id` on their own enquiries.
--
-- This migration keeps all SELECT/INSERT/DELETE grants and every RLS policy
-- untouched. It only narrows the UPDATE column privilege to `status`.
--
-- Safe and repeatable: REVOKE then GRANT. No tables, policies, functions or
-- user data are changed. No service_role key is involved.
--
-- Run in the Supabase SQL Editor only after authorization.
-- ==============================================================================

REVOKE UPDATE ON public.enquiries FROM authenticated;
GRANT UPDATE (status) ON public.enquiries TO authenticated;

-- Verification (read-only, run after applying):
-- SELECT column_name, privilege_type FROM information_schema.column_privileges
-- WHERE table_schema='public' AND table_name='enquiries'
--   AND grantee='authenticated' AND privilege_type='UPDATE';
-- Expected: exactly one row, column_name = status.
--
-- Expected REST behaviour with an authenticated manufacturer token:
--   PATCH /rest/v1/enquiries?id=eq.<own-id> {"status":"in_progress"} -> 200
--   PATCH /rest/v1/enquiries?id=eq.<own-id> {"message":"tamper"}     -> 401/42501
