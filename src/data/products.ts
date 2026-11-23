import type { Product } from '../types';

export const products: Product[] = [
  {
    id: 'prod-1',
    name: 'Aura Curved Bouclé 3-Seater Sofa',
    category: 'Sofas & Couches',
    categorySlug: 'sofas-couches',
    price: 54999,
    originalPrice: 64999,
    manufacturer: 'Woodcraft Studio',
    manufacturerCity: 'Jodhpur',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=900&q=80',
      'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: '220 cm (W) x 95 cm (D) x 78 cm (H)',
    material: 'Premium Textured Bouclé, Solid Sal Wood Frame',
    inStock: true,
    isTrending: true,
    description: 'Sculptural organic silhouette wrapped in tactile ivory bouclé fabric. Features deep resilient cushioning and solid hardwood framing handcrafted by Jodhpur artisans.',
    tags: ['Bouclé', 'Curved', 'Scandinavian', 'Living Room']
  },
  {
    id: 'prod-2',
    name: 'Kyoto Solid Sheesham King Bed',
    category: 'Beds & Bedroom',
    categorySlug: 'beds-bedroom',
    price: 46500,
    originalPrice: 52000,
    manufacturer: 'Royal Heritage Woods',
    manufacturerCity: 'Saharanpur',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1540518614846-7eded433c457?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: '198 cm (W) x 215 cm (L) x 105 cm (H)',
    material: '100% Seasoned Sheesham Wood, Natural Teak Finish',
    inStock: true,
    isTrending: true,
    description: 'Low-profile Japanese-inspired platform bed celebrating raw Sheesham grain patterns. Mortise-and-tenon joints engineered for squeak-free durability for generations.',
    tags: ['Platform Bed', 'Sheesham Wood', 'Minimalist', 'King Size']
  },
  {
    id: 'prod-3',
    name: 'Nordic Minimalist Oak Dining Set',
    category: 'Dining Furniture',
    categorySlug: 'dining-furniture',
    price: 62000,
    originalPrice: 72000,
    manufacturer: 'Atelier Bengaluru',
    manufacturerCity: 'Bengaluru',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1617806118233-18e1de247200?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: 'Table: 180 cm (L) x 90 cm (W) x 76 cm (H) with 6 Chairs',
    material: 'Natural White Oak with Matte Protective Sealer',
    inStock: true,
    isTrending: true,
    description: 'An architectural 6-seater dining ensemble with soft rounded chamfered edges, paired with ergonomic contoured oak dining chairs finished in warm natural oils.',
    tags: ['Oak', 'Dining Set', '6 Seater', 'Modern Nordic']
  },
  {
    id: 'prod-4',
    name: 'Valencia Velvet Accent Armchair',
    category: 'Chairs & Seating',
    categorySlug: 'chairs-seating',
    price: 19800,
    originalPrice: 24500,
    manufacturer: 'Jaipur Craft Guild',
    manufacturerCity: 'Jaipur',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1586023492125-27b2c045efd7?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1567538096630-e0c55bd6374c?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: '82 cm (W) x 85 cm (D) x 88 cm (H)',
    material: 'Forest Green Matte Velvet, Hand-burnished Brass Legs',
    inStock: true,
    isTrending: true,
    description: 'Mid-century Italian flair meets Rajasthani brass casting. Luxuriously padded with dual-density foam for supportive posture and unmistakable visual elegance.',
    tags: ['Velvet', 'Accent Chair', 'Brass Details', 'Forest Green']
  },
  {
    id: 'prod-5',
    name: 'Serenity Orthopedic Hybrid Mattress',
    category: 'Mattresses',
    categorySlug: 'mattresses',
    price: 28400,
    originalPrice: 34000,
    manufacturer: 'ComfortCore Labs',
    manufacturerCity: 'Hyderabad',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1631049307264-da0ec9d70304?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1505693416388-ac5ce068fe85?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: '78 in x 72 in x 10 in (King Size)',
    material: 'Zero-Motion Pocket Springs, Natural Latex, Organic Cotton Quilt',
    inStock: true,
    isTrending: true,
    description: 'Seven-zone targeted spine alignment system. Breathable open-cell cooling latex paired with individual pocket springs eliminates partner disturbance.',
    tags: ['Orthopedic', 'Hybrid', 'Latex', 'Cooling']
  },
  {
    id: 'prod-6',
    name: 'Kanso Teakwood Coffee Table',
    category: 'Living Room',
    categorySlug: 'sofas-couches',
    price: 14200,
    originalPrice: 17500,
    manufacturer: 'Malabar Timber Co.',
    manufacturerCity: 'Kochi',
    rating: 0,
    reviewCount: 0,
    image: 'https://images.unsplash.com/photo-1533090161767-e6ffed986c88?auto=format&fit=crop&w=900&q=80',
    secondaryImages: [
      'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?auto=format&fit=crop&w=900&q=80'
    ],
    dimensions: '110 cm (L) x 60 cm (W) x 42 cm (H)',
    material: 'Reclaimed Kerala Teakwood, Matte Polyurethane finish',
    inStock: true,
    isTrending: true,
    description: 'Subtle fluted detailing and organic rounded corners. Handcrafted from sustainably salvaged coastal Kerala teakwood with twin hidden open-shelf storage.',
    tags: ['Teakwood', 'Coffee Table', 'Artisanal', 'Storage']
  }
];
