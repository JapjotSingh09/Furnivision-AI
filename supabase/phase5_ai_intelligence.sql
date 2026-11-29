-- ==============================================================================
-- FurniVision AI — Phase 5: AI Intelligence & Catalogue Data Quality Migration
-- ==============================================================================
--
-- This migration enhances the catalogue with rich attributes for AI intent matching:
--  - style (e.g. Modern, Minimalist, Scandinavian, Royal Heritage, Contemporary, Traditional)
--  - color (e.g. Ivory, Natural Teak, Forest Green, Sand, Dark Rosewood)
--  - length (numeric dimension in cm, complementing width and height)
--  - dimensions_unit (standard measurement unit, defaults to 'cm')
--  - room_suitability (array of room types: living_room, bedroom, dining_room, home_office, etc.)
--  - product_tags (array of searchable keywords for hybrid matching)
--  - weight (numeric weight in kg)
--
-- In addition, an isolated user_ai_interactions table is introduced for optional
-- preference awareness while strictly respecting user privacy and RLS.
--
-- INVARIANTS:
--  - Strictly additive changes: no existing column is dropped or renamed.
--  - Preserves all existing records, relationships, and constraints.
--  - No destructive SQL.
--  - Explicit grants maintain PostgREST privileges without elevating service roles.
-- ==============================================================================

-- 1. Additive columns to products table
ALTER TABLE public.products
    ADD COLUMN IF NOT EXISTS style TEXT,
    ADD COLUMN IF NOT EXISTS color TEXT,
    ADD COLUMN IF NOT EXISTS length NUMERIC(8, 2),
    ADD COLUMN IF NOT EXISTS dimensions_unit VARCHAR(10) NOT NULL DEFAULT 'cm',
    ADD COLUMN IF NOT EXISTS room_suitability TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS product_tags TEXT[] NOT NULL DEFAULT '{}',
    ADD COLUMN IF NOT EXISTS weight NUMERIC(8, 2);

-- 2. Add performance indexes for AI filtering & search
CREATE INDEX IF NOT EXISTS idx_products_style ON public.products(style);
CREATE INDEX IF NOT EXISTS idx_products_color ON public.products(color);
CREATE INDEX IF NOT EXISTS idx_products_room_suitability ON public.products USING GIN (room_suitability);
CREATE INDEX IF NOT EXISTS idx_products_product_tags ON public.products USING GIN (product_tags);

-- 3. Column-level permissions: Allow authenticated users (makers) to edit new attributes
GRANT UPDATE (style, color, length, dimensions_unit, room_suitability, product_tags, weight)
    ON public.products TO authenticated;

-- 4. User AI interaction & preference history (Authenticated User Isolated)
CREATE TABLE IF NOT EXISTS public.user_ai_interactions (
    id UUID PRIMARY KEY DEFAULT gen_random_uuid(),
    user_id UUID NOT NULL REFERENCES public.profiles(id) ON DELETE CASCADE,
    prompt TEXT NOT NULL,
    extracted_intent JSONB,
    recommended_product_ids UUID[] DEFAULT '{}',
    created_at TIMESTAMPTZ NOT NULL DEFAULT timezone('utc'::text, now())
);

CREATE INDEX IF NOT EXISTS idx_user_ai_interactions_user_id ON public.user_ai_interactions(user_id);
CREATE INDEX IF NOT EXISTS idx_user_ai_interactions_created_at ON public.user_ai_interactions(created_at DESC);

-- Enable RLS on user_ai_interactions
ALTER TABLE public.user_ai_interactions ENABLE ROW LEVEL SECURITY;

DROP POLICY IF EXISTS "Users can read own AI interactions" ON public.user_ai_interactions;
CREATE POLICY "Users can read own AI interactions"
    ON public.user_ai_interactions FOR SELECT
    TO authenticated
    USING (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can create own AI interactions" ON public.user_ai_interactions;
CREATE POLICY "Users can create own AI interactions"
    ON public.user_ai_interactions FOR INSERT
    TO authenticated
    WITH CHECK (auth.uid() = user_id);

DROP POLICY IF EXISTS "Users can delete own AI interactions" ON public.user_ai_interactions;
CREATE POLICY "Users can delete own AI interactions"
    ON public.user_ai_interactions FOR DELETE
    TO authenticated
    USING (auth.uid() = user_id);

GRANT SELECT, INSERT, DELETE ON public.user_ai_interactions TO authenticated;

-- 5. Backfill existing catalogue with verified, authentic attributes
UPDATE public.products SET
    style = 'Modern',
    color = 'Ivory',
    length = 220,
    room_suitability = ARRAY['living_room'],
    product_tags = ARRAY['sofa', 'bouclé', 'curved', 'modern', 'living room', '3-seater', 'sal wood'],
    weight = 58.00
WHERE id = 'p1000000-0000-0000-0000-000000000001';

UPDATE public.products SET
    style = 'Minimalist',
    color = 'Natural Teak',
    length = 215,
    room_suitability = ARRAY['bedroom'],
    product_tags = ARRAY['bed', 'king bed', 'sheesham', 'minimalist', 'bedroom', 'platform bed', 'solid wood'],
    weight = 85.00
WHERE id = 'p1000000-0000-0000-0000-000000000002';

UPDATE public.products SET
    style = 'Scandinavian',
    color = 'Natural White Oak',
    length = 180,
    room_suitability = ARRAY['dining_room'],
    product_tags = ARRAY['dining set', 'dining table', 'oak', 'scandinavian', 'minimalist', '6-seater', 'solid wood'],
    weight = 72.00
WHERE id = 'p1000000-0000-0000-0000-000000000003';

UPDATE public.products SET
    style = 'Contemporary',
    color = 'Forest Green',
    length = 85,
    room_suitability = ARRAY['living_room', 'home_office', 'bedroom'],
    product_tags = ARRAY['armchair', 'velvet', 'brass', 'accent chair', 'contemporary', 'lounge'],
    weight = 22.00
WHERE id = 'p1000000-0000-0000-0000-000000000004';

UPDATE public.products SET
    style = 'Modern',
    color = 'White',
    length = 198,
    room_suitability = ARRAY['bedroom', 'guest_room'],
    product_tags = ARRAY['mattress', 'orthopedic', 'latex', 'hybrid', 'pocket spring', 'king'],
    weight = 42.00
WHERE id = 'p1000000-0000-0000-0000-000000000005';

UPDATE public.products SET
    style = 'Minimalist',
    color = 'Honey Teak',
    length = 110,
    room_suitability = ARRAY['living_room'],
    product_tags = ARRAY['coffee table', 'teak', 'wooden', 'minimalist', 'storage', 'living room'],
    weight = 18.00
WHERE id = 'p1000000-0000-0000-0000-000000000006';

UPDATE public.products SET
    style = 'Scandinavian',
    color = 'Natural Teak',
    length = 160,
    room_suitability = ARRAY['living_room'],
    product_tags = ARRAY['media console', 'tv unit', 'teak', 'cane', 'fluted', 'storage', 'living room'],
    weight = 34.00
WHERE id = 'p1000000-0000-0000-0000-000000000007';

UPDATE public.products SET
    style = 'Royal Heritage',
    color = 'Dark Rosewood',
    length = 110,
    room_suitability = ARRAY['bedroom'],
    product_tags = ARRAY['wardrobe', 'armoire', 'rosewood', 'carved', 'heritage', 'traditional', 'bedroom'],
    weight = 110.00
WHERE id = 'p1000000-0000-0000-0000-000000000008';

UPDATE public.products SET
    style = 'Scandinavian',
    color = 'Sand',
    length = 82,
    room_suitability = ARRAY['living_room', 'home_office'],
    product_tags = ARRAY['lounge chair', 'armchair', 'ergonomic', 'chenille', 'scandinavian', 'beech'],
    weight = 19.00
WHERE id = 'p1000000-0000-0000-0000-000000000009';

UPDATE public.products SET
    style = 'Royal Heritage',
    color = 'Dark Walnut',
    length = 240,
    room_suitability = ARRAY['dining_room'],
    product_tags = ARRAY['dining table', 'brass inlay', 'mango wood', 'heritage', '8-seater', 'solid wood'],
    weight = 95.00
WHERE id = 'p1000000-0000-0000-0000-000000000010';

UPDATE public.products SET
    style = 'Modern',
    color = 'Natural Bamboo',
    length = 198,
    room_suitability = ARRAY['bedroom'],
    product_tags = ARRAY['mattress', 'latex', 'organic', 'king', 'bamboo', 'natural'],
    weight = 48.00
WHERE id = 'p1000000-0000-0000-0000-000000000011';

UPDATE public.products SET
    style = 'Scandinavian',
    color = 'Warm Sand',
    length = 280,
    room_suitability = ARRAY['living_room'],
    product_tags = ARRAY['sofa', 'sectional', 'l-shape', 'linen', 'scandinavian', 'living room'],
    weight = 92.00
WHERE id = 'p1000000-0000-0000-0000-000000000012';
