-- ==============================================================================
-- FurniVision AI — Phase 3 proposed hardening (NOT applied during Phase 3)
-- ==============================================================================
-- Status: proposed migration. It was NOT executed against the live project:
-- Phase 3 had access only to the public anon key, which cannot run DDL.
-- Run it in the Supabase SQL Editor if you want database-level enforcement of
-- the product <-> workshop relationship used by product enquiries.
--
-- Why: enquiries already has separate FKs to products and manufacturers and
-- RLS enforces auth.uid() = customer_id, but nothing stops a direct REST client
-- from pairing a real product_id with an unrelated manufacturer_id. This
-- trigger closes that gap without changing or weakening any existing policy.
--
-- Safe to re-run. SECURITY INVOKER is deliberate: product visibility continues
-- to be governed by the existing products SELECT policy.
--
-- Optional live-data fix (the seeded wardrobe image returns HTTP 404). The app
-- already maps that exact dead URL to the verified local asset
-- /images/wardrobe-fallback.jpg at mapping time, so no SQL is needed. To repair
-- the stored row itself, uncomment after verifying the replacement URL:
--   UPDATE public.products
--      SET image_url = 'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=900&q=80'
--    WHERE id = 'e1000000-0000-0000-0000-000000000008';
-- supabase/seed.sql has already been updated for future seeds.
-- ==============================================================================

CREATE OR REPLACE FUNCTION public.enforce_enquiry_product_workshop()
RETURNS trigger
LANGUAGE plpgsql
SET search_path = public, pg_temp
AS $$
DECLARE
    v_product_manufacturer uuid;
BEGIN
    SELECT manufacturer_id
      INTO v_product_manufacturer
      FROM public.products
     WHERE id = NEW.product_id;

    IF NOT FOUND THEN
        RAISE EXCEPTION 'Unknown or unavailable product'
            USING ERRCODE = '23503';
    END IF;

    IF v_product_manufacturer IS DISTINCT FROM NEW.manufacturer_id THEN
        RAISE EXCEPTION 'Enquiry workshop must match the product workshop'
            USING ERRCODE = '23514';
    END IF;

    RETURN NEW;
END;
$$;

REVOKE ALL ON FUNCTION public.enforce_enquiry_product_workshop() FROM PUBLIC;

DROP TRIGGER IF EXISTS trg_enquiry_product_workshop ON public.enquiries;
CREATE TRIGGER trg_enquiry_product_workshop
    BEFORE INSERT OR UPDATE OF product_id, manufacturer_id
    ON public.enquiries
    FOR EACH ROW
    EXECUTE FUNCTION public.enforce_enquiry_product_workshop();
