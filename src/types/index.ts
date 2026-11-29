import type { ProductRecord, CategoryRecord, ManufacturerRecord } from './database';
import { resolveProductImage } from '../lib/productImage.ts';

export interface Category {
  id: string;
  name: string;
  slug: string;
  description: string;
  image: string;
  itemCount: number;
}

export interface ReviewSummary {
  rating: number;
  reviewCount: number;
}

export interface Product {
  id: string;
  name: string;
  category: string;
  categorySlug: string;
  price: number;
  originalPrice?: number;
  manufacturer: string;
  manufacturerCity: string;
  manufacturer_id?: string;
  category_id?: string;
  rating: number;
  reviewCount: number;
  image: string;
  secondaryImages?: string[];
  dimensions?: string;
  width?: number;
  height?: number;
  depth?: number;
  length?: number;
  dimensions_unit?: string;
  material?: string;
  style?: string;
  color?: string;
  room_suitability?: string[];
  product_tags?: string[];
  weight?: number;
  inStock: boolean;
  stock_status?: 'in_stock' | 'made_to_order' | 'out_of_stock';
  isTrending?: boolean;
  description: string;
  tags?: string[];
  /** Present only for records loaded from Supabase; powers "Newest" sorting. */
  createdAt?: string;
  manufacturerDescription?: string;
  manufacturerSpecialization?: string;
  manufacturerVerified?: boolean;
}

export interface Manufacturer {
  id: string;
  name: string;
  city: string;
  state: string;
  specialization: string;
  image: string;
  rating?: number;
  productsCount: number;
  experienceYears?: number;
  description: string;
  isVerified?: boolean;
  user_id?: string;
  phone?: string | null;
  email?: string | null;
}

/**
 * Maps a Supabase ProductRecord to the UI Product model.
 * Ratings are only populated when a real review summary is supplied; review
 * data is never invented when the reviews table has no rows for a product.
 */
export function mapProductRecordToUI(record: ProductRecord, summary?: ReviewSummary): Product {
  const width = record.width || 0;
  const height = record.height || 0;
  const depth = record.depth || 0;
  const dimensionString = width && height && depth 
    ? `${width} cm (W) x ${depth} cm (D) x ${height} cm (H)` 
    : undefined;

  return {
    id: record.id,
    name: record.name,
    category: record.category?.name || 'General Furniture',
    categorySlug: record.category?.name ? record.category.name.toLowerCase().replace(/[^a-z0-9]+/g, '-') : 'general',
    price: record.price,
    manufacturer: record.manufacturer?.business_name || 'Independent Guild Artisan',
    manufacturerCity: record.city || record.manufacturer?.city || 'India',
    manufacturer_id: record.manufacturer_id,
    category_id: record.category_id,
    rating: summary?.rating ?? 0,
    reviewCount: summary?.reviewCount ?? 0,
    image: resolveProductImage(record.image_url) || '',
    dimensions: dimensionString,
    width: record.width || undefined,
    height: record.height || undefined,
    depth: record.depth || undefined,
    length: record.length || undefined,
    dimensions_unit: record.dimensions_unit || 'cm',
    material: record.material || undefined,
    style: record.style || undefined,
    color: record.color || undefined,
    room_suitability: record.room_suitability || undefined,
    product_tags: record.product_tags || undefined,
    weight: record.weight || undefined,
    inStock: record.stock_status !== 'out_of_stock',
    stock_status: record.stock_status,
    description: record.description || 'No description has been provided for this piece yet.',
    tags: record.product_tags && record.product_tags.length > 0 
      ? record.product_tags 
      : record.category?.name ? [record.category.name] : [],
    createdAt: record.created_at,
    manufacturerDescription: record.manufacturer?.description || undefined,
    manufacturerSpecialization: record.manufacturer?.specialization || undefined,
    manufacturerVerified: record.manufacturer?.is_verified,
  };
}

/**
 * Maps a Supabase CategoryRecord to UI Category model
 */
export function mapCategoryRecordToUI(record: CategoryRecord, itemCount = 0): Category {
  return {
    id: record.id,
    name: record.name,
    slug: record.name.toLowerCase().replace(/[^a-z0-9]+/g, '-'),
    description: record.description || 'Artisanal collection crafted by verified workshops.',
    image: record.image_url || 'https://images.unsplash.com/photo-1555041469-a586c61ea9bc?auto=format&fit=crop&w=800&q=80',
    itemCount,
  };
}

/**
 * Maps a Supabase ManufacturerRecord to UI Manufacturer model
 */
export function mapManufacturerRecordToUI(record: ManufacturerRecord, productsCount = 0): Manufacturer {
  return {
    id: record.id,
    name: record.business_name,
    city: record.city,
    // The schema stores a full address; the last comma-separated part is the state.
    state: record.address?.split(',').map((part) => part.trim()).filter(Boolean).pop() || 'India',
    specialization: record.specialization || 'Bespoke Handcrafted Furniture',
    image: record.logo_url || '',
    productsCount,
    description: record.description || 'Master craftsmen dedicated to enduring heirloom furniture.',
    isVerified: record.is_verified,
    user_id: record.user_id,
    phone: record.phone,
    email: record.email,
  };
}
