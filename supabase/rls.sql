-- ==============================================================================
-- FurniVision AI — Row Level Security (RLS) Policies
-- Run this in the Supabase SQL Editor
-- ==============================================================================

-- 1. Enable RLS on all tables
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.manufacturers ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.products ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.enquiries ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.wishlists ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.reviews ENABLE ROW LEVEL SECURITY;

-- ==============================================================================
-- 2. PROFILES POLICIES
-- ==============================================================================
-- Anyone authenticated or public can read basic profile info for reviews/makers
DROP POLICY IF EXISTS "Public profiles are viewable by everyone" ON public.profiles;
CREATE POLICY "Public profiles are viewable by everyone"
    ON public.profiles FOR SELECT
    USING (true);

-- Users can insert their own profile
DROP POLICY IF EXISTS "Users can insert their own profile" ON public.profiles;
CREATE POLICY "Users can insert their own profile"
    ON public.profiles FOR INSERT
    WITH CHECK (auth.uid() = id);

-- Users can update only their own profile
DROP POLICY IF EXISTS "Users can update own profile" ON public.profiles;
CREATE POLICY "Users can update own profile"
    ON public.profiles FOR UPDATE
    USING (auth.uid() = id);

-- ==============================================================================
-- 3. MANUFACTURERS POLICIES
-- ==============================================================================
-- Anyone can view active manufacturer listings
DROP POLICY IF EXISTS "Public can view manufacturers" ON public.manufacturers;
CREATE POLICY "Public can view manufacturers"
    ON public.manufacturers FOR SELECT
    USING (true);

-- Authenticated users can register their manufacturer business
DROP POLICY IF EXISTS "Authenticated users can create a manufacturer record" ON public.manufacturers;
CREATE POLICY "Authenticated users can create a manufacturer record"
    ON public.manufacturers FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Manufacturers can update only their own business record
DROP POLICY IF EXISTS "Manufacturers can update own record" ON public.manufacturers;
CREATE POLICY "Manufacturers can update own record"
    ON public.manufacturers FOR UPDATE
    USING (auth.uid() = user_id);

-- ==============================================================================
-- 4. CATEGORIES POLICIES
-- ==============================================================================
-- Public can read all categories
DROP POLICY IF EXISTS "Categories are publicly readable" ON public.categories;
CREATE POLICY "Categories are publicly readable"
    ON public.categories FOR SELECT
    USING (true);

-- ==============================================================================
-- 5. PRODUCTS POLICIES
-- ==============================================================================
-- Public can read active products. Manufacturers can also view their inactive drafts.
DROP POLICY IF EXISTS "Anyone can view active products" ON public.products;
CREATE POLICY "Anyone can view active products"
    ON public.products FOR SELECT
    USING (
        is_active = true OR
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = products.manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- Only authenticated manufacturers can insert products under their own manufacturer account
DROP POLICY IF EXISTS "Manufacturers can insert own products" ON public.products;
CREATE POLICY "Manufacturers can insert own products"
    ON public.products FOR INSERT
    WITH CHECK (
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- Manufacturers can update only their own products
DROP POLICY IF EXISTS "Manufacturers can update own products" ON public.products;
CREATE POLICY "Manufacturers can update own products"
    ON public.products FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = products.manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- Manufacturers can delete only their own products
DROP POLICY IF EXISTS "Manufacturers can delete own products" ON public.products;
CREATE POLICY "Manufacturers can delete own products"
    ON public.products FOR DELETE
    USING (
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = products.manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- ==============================================================================
-- 6. ENQUIRIES POLICIES
-- ==============================================================================
-- Customers can insert enquiries for themselves
DROP POLICY IF EXISTS "Customers can create enquiries" ON public.enquiries;
CREATE POLICY "Customers can create enquiries"
    ON public.enquiries FOR INSERT
    WITH CHECK (auth.uid() = customer_id);

-- Customers can view their own sent enquiries
DROP POLICY IF EXISTS "Customers can view own enquiries" ON public.enquiries;
CREATE POLICY "Customers can view own enquiries"
    ON public.enquiries FOR SELECT
    USING (auth.uid() = customer_id);

-- Manufacturers can view enquiries sent to their business
DROP POLICY IF EXISTS "Manufacturers can view received enquiries" ON public.enquiries;
CREATE POLICY "Manufacturers can view received enquiries"
    ON public.enquiries FOR SELECT
    USING (
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = enquiries.manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- Manufacturers can update the status of their received enquiries
DROP POLICY IF EXISTS "Manufacturers can update enquiry status" ON public.enquiries;
CREATE POLICY "Manufacturers can update enquiry status"
    ON public.enquiries FOR UPDATE
    USING (
        EXISTS (
            SELECT 1 FROM public.manufacturers m
            WHERE m.id = enquiries.manufacturer_id AND m.user_id = auth.uid()
        )
    );

-- ==============================================================================
-- 7. WISHLISTS POLICIES
-- ==============================================================================
-- Users can only view their own wishlist items
DROP POLICY IF EXISTS "Users can view own wishlist" ON public.wishlists;
CREATE POLICY "Users can view own wishlist"
    ON public.wishlists FOR SELECT
    USING (auth.uid() = user_id);

-- Users can add to their own wishlist
DROP POLICY IF EXISTS "Users can insert into own wishlist" ON public.wishlists;
CREATE POLICY "Users can insert into own wishlist"
    ON public.wishlists FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can remove items from their own wishlist
DROP POLICY IF EXISTS "Users can delete from own wishlist" ON public.wishlists;
CREATE POLICY "Users can delete from own wishlist"
    ON public.wishlists FOR DELETE
    USING (auth.uid() = user_id);

-- ==============================================================================
-- 8. REVIEWS POLICIES
-- ==============================================================================
-- Anyone can read reviews
DROP POLICY IF EXISTS "Public can view reviews" ON public.reviews;
CREATE POLICY "Public can view reviews"
    ON public.reviews FOR SELECT
    USING (true);

-- Authenticated users can create reviews under their own account
DROP POLICY IF EXISTS "Authenticated users can create reviews" ON public.reviews;
CREATE POLICY "Authenticated users can create reviews"
    ON public.reviews FOR INSERT
    WITH CHECK (auth.uid() = user_id);

-- Users can update their own reviews
DROP POLICY IF EXISTS "Users can update own reviews" ON public.reviews;
CREATE POLICY "Users can update own reviews"
    ON public.reviews FOR UPDATE
    USING (auth.uid() = user_id);

-- Users can delete their own reviews
DROP POLICY IF EXISTS "Users can delete own reviews" ON public.reviews;
CREATE POLICY "Users can delete own reviews"
    ON public.reviews FOR DELETE
    USING (auth.uid() = user_id);
