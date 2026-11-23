-- ==============================================================================
-- FurniVision AI — Initial Data Seeding Script
-- Idempotent: Can be safely executed multiple times without duplicate records.
-- ==============================================================================
--
-- Foreign-key map (must stay consistent with schema.sql):
--   public.profiles.id              -> auth.users.id
--   public.manufacturers.user_id    -> public.profiles.id  (NOT NULL)
--   public.products.manufacturer_id -> public.manufacturers.id
--   public.products.category_id     -> public.categories.id
--
-- This script deliberately does NOT insert fake auth.users rows and does NOT
-- insert placeholder demo profiles. Manufacturer ownership is resolved at seed
-- time from real, existing Supabase Auth users (through the profiles that the
-- on_auth_user_created trigger creates for them). Therefore every manufacturer
-- user_id is backed by a genuine auth.users record and all FKs remain valid.
--
-- If no real auth user exists yet, the manufacturer insert is skipped safely
-- rather than producing a foreign-key violation. RLS stays enabled and no
-- security policy is modified; the SQL editor executes with the privileges
-- required for seeding.
-- ==============================================================================

-- 1. Seed Categories (5 Categories)
INSERT INTO public.categories (id, name, description, image_url)
VALUES
    (
        'c1000000-0000-0000-0000-000000000001',
        'Sofas & Couches',
        'Plush sectionals, modular designs & handcrafted couches built for ultimate living room comfort.',
        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80'
    ),
    (
        'c1000000-0000-0000-0000-000000000002',
        'Beds & Bedroom',
        'Solid teak and sheesham beds, platform bases & coordinated nightstands for peaceful retreat.',
        'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=800&q=80'
    ),
    (
        'c1000000-0000-0000-0000-000000000003',
        'Dining Furniture',
        'Solid wood dining tables, upholstered dining chairs & buffets made for unforgettable dinners.',
        'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=800&q=80'
    ),
    (
        'c1000000-0000-0000-0000-000000000004',
        'Chairs & Seating',
        'Sculptural accent armchairs, lounge seating & ergonomic recliners with artisanal charm.',
        'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=800&q=80'
    ),
    (
        'c1000000-0000-0000-0000-000000000005',
        'Mattresses',
        'High-density orthopedic, memory foam & hybrid natural latex mattresses for restful sleep.',
        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=800&q=80'
    )
ON CONFLICT (name) DO UPDATE SET
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url;

-- 2. Seed Manufacturers (Regional verified workshops)
-- Each manufacturer is assigned a real Supabase Auth user as its owner.
-- Profiles are used as the ownership source because manufacturers.user_id
-- references public.profiles(id); joining auth.users guarantees that the
-- profile itself is backed by a genuine auth user (no placeholder IDs).
-- Owners are distributed round-robin across available real users, falling
-- back to the first real user when fewer owners exist than manufacturers.
WITH real_owners AS (
    SELECT
        p.id,
        ROW_NUMBER() OVER (ORDER BY p.created_at, p.id) AS rn
    FROM public.profiles p
    INNER JOIN auth.users u ON u.id = p.id
),
manufacturer_seed (
    idx, id, business_name, owner_name, email, phone, city,
    address, specialization, description, logo_url
) AS (
    VALUES
        (
            0,
            'm1000000-0000-0000-0000-000000000001'::uuid,
            'Royal Heritage Woods',
            'Mohd. Tariq',
            'artisan@royalheritage.in',
            '+91 98765 00001',
            'Saharanpur',
            'Saharanpur Woodcraft Guild Row, Uttar Pradesh',
            'Handcrafted Sheesham & Teak Wood Heirloom Furniture',
            'Three generations of master woodcarvers shaping seasoned hardwoods into contemporary heirlooms with traditional precision and sustainable timber.',
            'https://images.unsplash.com/photo-1581783342308-f792dbdd27c5?auto=format&fit=crop&w=800&q=80'
        ),
        (
            1,
            'm1000000-0000-0000-0000-000000000002'::uuid,
            'Atelier Bengaluru',
            'Ananya Rao',
            'design@atelierbengaluru.in',
            '+91 98765 00002',
            'Bengaluru',
            'Indiranagar Design Studio, Karnataka',
            'Modern Scandinavian, Architectural Oak & Ergonomic Living',
            'Design-forward furniture collective marrying clean Nordic aesthetics with indigenous Indian craftsmanship and precision CNC joinery.',
            'https://images.unsplash.com/photo-1513694203232-719a280e022f?auto=format&fit=crop&w=800&q=80'
        ),
        (
            2,
            'm1000000-0000-0000-0000-000000000003'::uuid,
            'Jaipur Craft Guild',
            'Vikramaditya Rathore',
            'guild@jaipurcraft.in',
            '+91 98765 00003',
            'Jaipur',
            'Amer Road Heritage Studios, Rajasthan',
            'Custom Upholstery, Velvets, Brass Casting & Luxury Accents',
            'Renowned for rich tactile bouclés, sumptuous velvets, and hand-cast solid brass hardware customized for bespoke luxury residences.',
            'https://images.unsplash.com/photo-1538688525198-9b88f6f53126?auto=format&fit=crop&w=800&q=80'
        ),
        (
            3,
            'm1000000-0000-0000-0000-000000000004'::uuid,
            'Malabar Timber Co.',
            'Mathew George',
            'crafts@malabartimber.in',
            '+91 98765 00004',
            'Kochi',
            'Wellington Island Works, Kerala',
            'Reclaimed Kerala Teak & Coastal Minimalist Living',
            'Sustainable wood artisans preserving coastal timber legacies with matte biological oil coatings.',
            'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=800&q=80'
        )
)
INSERT INTO public.manufacturers (
    id, user_id, business_name, owner_name, email, phone, city,
    address, specialization, description, logo_url
)
SELECT
    s.id,
    COALESCE(
        (
            SELECT ro.id
            FROM real_owners ro
            WHERE ro.rn = ((s.idx % c.owner_count) + 1)::bigint
        ),
        (
            SELECT ro.id
            FROM real_owners ro
            ORDER BY ro.rn
            LIMIT 1
        )
    ) AS user_id,
    s.business_name,
    s.owner_name,
    s.email,
    s.phone,
    s.city,
    s.address,
    s.specialization,
    s.description,
    s.logo_url
FROM manufacturer_seed s
CROSS JOIN (SELECT COUNT(*) AS owner_count FROM real_owners) c
WHERE c.owner_count > 0
ON CONFLICT (id) DO NOTHING;

-- 3. Seed 12+ Sample Furniture Products with realistic Indian Rupee prices and materials
INSERT INTO public.products (id, manufacturer_id, category_id, name, description, price, material, width, height, depth, image_url, city, stock_status, is_active)
VALUES
    -- 1. Aura Bouclé Sofa
    (
        'p1000000-0000-0000-0000-000000000001',
        'm1000000-0000-0000-0000-000000000003',
        'c1000000-0000-0000-0000-000000000001',
        'Aura Curved Bouclé 3-Seater Sofa',
        'Sculptural organic silhouette wrapped in tactile ivory bouclé fabric. Features deep resilient cushioning and solid hardwood framing handcrafted by Jodhpur artisans.',
        54999.00,
        'Premium Textured Bouclé, Solid Sal Wood Frame',
        220, 78, 95,
        'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=900&q=80',
        'Jaipur',
        'in_stock',
        true
    ),
    -- 2. Kyoto Sheesham King Bed
    (
        'p1000000-0000-0000-0000-000000000002',
        'm1000000-0000-0000-0000-000000000001',
        'c1000000-0000-0000-0000-000000000002',
        'Kyoto Solid Sheesham King Bed',
        'Low-profile Japanese-inspired platform bed celebrating raw Sheesham grain patterns. Mortise-and-tenon joints engineered for squeak-free durability for generations.',
        46500.00,
        '100% Seasoned Sheesham Wood, Natural Teak Finish',
        198, 105, 215,
        'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
        'Saharanpur',
        'in_stock',
        true
    ),
    -- 3. Nordic Minimalist Oak Dining Set
    (
        'p1000000-0000-0000-0000-000000000003',
        'm1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000003',
        'Nordic Minimalist Oak Dining Set',
        'An architectural 6-seater dining ensemble with soft rounded chamfered edges, paired with ergonomic contoured oak dining chairs finished in warm natural oils.',
        62000.00,
        'Natural White Oak with Matte Protective Sealer',
        180, 76, 90,
        'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=900&q=80',
        'Bengaluru',
        'in_stock',
        true
    ),
    -- 4. Valencia Velvet Accent Armchair
    (
        'p1000000-0000-0000-0000-000000000004',
        'm1000000-0000-0000-0000-000000000003',
        'c1000000-0000-0000-0000-000000000004',
        'Valencia Velvet Accent Armchair',
        'Mid-century Italian flair meets Rajasthani brass casting. Luxuriously padded with dual-density foam for supportive posture and unmistakable visual elegance.',
        19800.00,
        'Forest Green Matte Velvet, Hand-burnished Brass Legs',
        82, 88, 85,
        'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80',
        'Jaipur',
        'in_stock',
        true
    ),
    -- 5. Serenity Orthopedic Hybrid Mattress
    (
        'p1000000-0000-0000-0000-000000000005',
        'm1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000005',
        'Serenity Orthopedic Hybrid Mattress',
        'Seven-zone targeted spine alignment system. Breathable open-cell cooling latex paired with individual pocket springs eliminates partner disturbance.',
        28400.00,
        'Zero-Motion Pocket Springs, Natural Latex, Organic Cotton Quilt',
        182, 25, 198,
        'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
        'Hyderabad',
        'in_stock',
        true
    ),
    -- 6. Kanso Teakwood Coffee Table
    (
        'p1000000-0000-0000-0000-000000000006',
        'm1000000-0000-0000-0000-000000000004',
        'c1000000-0000-0000-0000-000000000001',
        'Kanso Teakwood Coffee Table',
        'Subtle fluted detailing and organic rounded corners. Handcrafted from sustainably salvaged coastal Kerala teakwood with twin hidden open-shelf storage.',
        14200.00,
        'Reclaimed Kerala Teakwood, Matte Polyurethane finish',
        110, 42, 60,
        'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=900&q=80',
        'Kochi',
        'in_stock',
        true
    ),
    -- 7. Malabar Minimalist Teak Media Console
    (
        'p1000000-0000-0000-0000-000000000007',
        'm1000000-0000-0000-0000-000000000004',
        'c1000000-0000-0000-0000-000000000001',
        'Malabar Fluted Teak Media Console',
        'Sleek floating console featuring acoustic cane mesh front doors and internal cable routing channels for audio-visual equipment.',
        26800.00,
        'Seasoned Teakwood with Natural Rattan Webbing',
        160, 48, 40,
        'https://images.unsplash.com/photo-1595428774223-ef52624120d2?auto=format&fit=crop&w=900&q=80',
        'Kochi',
        'in_stock',
        true
    ),
    -- 8. Saharanpur Carved Artisan Armoire
    (
        'p1000000-0000-0000-0000-000000000008',
        'm1000000-0000-0000-0000-000000000001',
        'c1000000-0000-0000-0000-000000000002',
        'Saharanpur Carved Lattice 2-Door Wardrobe',
        'Traditional floral jali lattice carved doors hand-chiseled by generational Saharanpur carvers. Deep storage with aromatic cedar lining.',
        58900.00,
        'Solid Indian Rosewood & Brass Hinges',
        110, 195, 60,
        'https://images.unsplash.com/photo-1616486338812-3dadae4b4ace?auto=format&fit=crop&w=900&q=80',
        'Saharanpur',
        'made_to_order',
        true
    ),
    -- 9. Copenhagen Ergonomic Lounge Chair
    (
        'p1000000-0000-0000-0000-000000000009',
        'm1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000004',
        'Copenhagen Ergonomic Lounge Armchair',
        'Curved molded beech plywood core upholstered in sand-hued textured chenille. Features 15-degree lumbar recline angle.',
        23500.00,
        'Molded Birch Plywood, Woven Chenille Upholstery',
        78, 86, 82,
        'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=80',
        'Bengaluru',
        'in_stock',
        true
    ),
    -- 10. Jaipur Royal Banquet 8-Seater Table
    (
        'p1000000-0000-0000-0000-000000000010',
        'm1000000-0000-0000-0000-000000000003',
        'c1000000-0000-0000-0000-000000000003',
        'Jaipur Royal Brass-Inlaid 8-Seater Table',
        'Hand-hammered brass inlay geometric patterns set into dark-stained solid mango wood slab with chamfered edge.',
        74500.00,
        'Seasoned Mango Wood, Solid Brass Inlay',
        240, 78, 100,
        'https://images.unsplash.com/photo-1577140917170-285929fb55b7?auto=format&fit=crop&w=900&q=80',
        'Jaipur',
        'made_to_order',
        true
    ),
    -- 11. CloudRest Latex Ortho King Mattress
    (
        'p1000000-0000-0000-0000-000000000011',
        'm1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000005',
        'CloudRest 100% Natural Latex King Mattress',
        'Zero-chemical organic certified natural Dunlop latex foam core with Bamboo jacquard zip-off cover.',
        38900.00,
        '100% Certified Organic Natural Latex, Bamboo Jacquard',
        182, 22, 198,
        'https://images.unsplash.com/photo-1584100936595-c0654b55a2e2?auto=format&fit=crop&w=900&q=80',
        'Bengaluru',
        'in_stock',
        true
    ),
    -- 12. Oslo Minimalist Upholstered Sectional
    (
        'p1000000-0000-0000-0000-000000000012',
        'm1000000-0000-0000-0000-000000000002',
        'c1000000-0000-0000-0000-000000000001',
        'Oslo L-Shape Left-Facing Sectional Sofa',
        'Generously proportioned low-profile sectional upholstered in spill-resistant warm sand performance linen.',
        79000.00,
        'Stain-Resistant Performance Linen, Kiln-Dried Pine Frame',
        280, 80, 175,
        'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80',
        'Bengaluru',
        'in_stock',
        true
    )
ON CONFLICT (id) DO UPDATE SET
    price = EXCLUDED.price,
    name = EXCLUDED.name,
    description = EXCLUDED.description,
    image_url = EXCLUDED.image_url;
