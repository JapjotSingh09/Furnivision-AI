import { supabase, isSupabaseConfigured } from '../lib/supabase';
import type { ProductRecord, CategoryRecord } from '../types/database';
import type { Product, Category, ReviewSummary } from '../types';
import { mapProductRecordToUI, mapCategoryRecordToUI } from '../types';
import { products as fallbackProducts } from '../data/products';
import { categories as fallbackCategories } from '../data/categories';
import { filterMarketplaceProducts } from '../lib/marketplace';
import type { AvailabilityFilter, SortOption } from '../lib/marketplace';

export interface ProductFilters {
  category?: string;
  categoryId?: string;
  minPrice?: number;
  maxPrice?: number;
  material?: string;
  city?: string;
  search?: string;
  manufacturerId?: string;
  manufacturer?: string;
  availability?: AvailabilityFilter;
  sortBy?: SortOption | 'featured';
}

const errorMessage = (err: unknown, fallback: string): string =>
  err instanceof Error && err.message ? err.message : fallback;

/** Public-safe manufacturer fields; private contact/address fields are not grantable. */
const SAFE_MANUFACTURER_COLUMNS =
  'id,business_name,city,specialization,description,logo_url,is_verified,created_at';

const UUID_PATTERN =
  /^[0-9a-f]{8}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{4}-[0-9a-f]{12}$/i;

const isUuid = (value: string): boolean => UUID_PATTERN.test(value);

/**
 * Loads real review aggregates. Missing review permissions must never break the
 * catalog, so failures degrade to "no reviews" rather than inventing a rating.
 */
async function fetchReviewSummaries(productIds?: string[]): Promise<Map<string, ReviewSummary>> {
  const summaries = new Map<string, ReviewSummary>();

  try {
    let query = supabase.from('reviews').select('product_id,rating');
    if (productIds && productIds.length > 0) {
      query = query.in('product_id', productIds);
    }

    const { data, error } = await query;
    if (error) {
      console.warn('Review summaries unavailable:', error.message);
      return summaries;
    }

    const totals = new Map<string, { sum: number; count: number }>();
    ((data || []) as Array<{ product_id: string; rating: number }>).forEach((row) => {
      const current = totals.get(row.product_id) || { sum: 0, count: 0 };
      current.sum += row.rating;
      current.count += 1;
      totals.set(row.product_id, current);
    });

    totals.forEach(({ sum, count }, productId) => {
      summaries.set(productId, {
        rating: Math.round((sum / count) * 10) / 10,
        reviewCount: count,
      });
    });
  } catch (err) {
    console.warn('Review summaries unavailable:', err);
  }

  return summaries;
}

export const productService = {
  /**
   * Fetches products with optional category, price, search, and manufacturer filters.
   * When Supabase is configured, query errors are thrown so the UI can render an
   * error state; demo fallback data is used only when credentials are absent.
   */
  async getProducts(filters: ProductFilters = {}): Promise<Product[]> {
    // "All" is a UI sentinel, not a database value.
    const active: ProductFilters = {
      ...filters,
      category: filters.category === 'All' ? undefined : filters.category,
      city: filters.city === 'All' ? undefined : filters.city,
      material: filters.material === 'All' ? undefined : filters.material,
      manufacturer:
        filters.manufacturer === 'All' ? undefined : filters.manufacturer,
      sortBy: filters.sortBy === 'featured' ? 'relevant' : filters.sortBy,
    };

    if (!isSupabaseConfigured()) {
      return filterMarketplaceProducts(fallbackProducts, active);
    }

    try {
      let query = supabase
        .from('products')
        .select(`
          *,
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}),
          category:categories(*)
        `)
        .eq('is_active', true);

      // Push the filters the database can enforce down into the SQL query.
      // Search/category-name matching is applied by the shared pure helper
      // below, which avoids leaking raw user input into a PostgREST filter.
      if (active.manufacturerId) {
        query = query.eq('manufacturer_id', active.manufacturerId);
      }
      if (active.categoryId) {
        query = query.eq('category_id', active.categoryId);
      }
      if (active.minPrice !== undefined) {
        query = query.gte('price', active.minPrice);
      }
      if (active.maxPrice !== undefined) {
        query = query.lte('price', active.maxPrice);
      }
      if (active.city) {
        query = query.ilike('city', `%${active.city}%`);
      }
      if (active.material) {
        query = query.ilike('material', `%${active.material}%`);
      }
      if (active.availability && active.availability !== 'all') {
        query = query.eq('stock_status', active.availability);
      }
      query = query.order('created_at', { ascending: false });

      const [{ data, error }, summaries] = await Promise.all([
        query,
        fetchReviewSummaries(),
      ]);
      if (error) throw error;

      const mapped = ((data || []) as unknown as ProductRecord[]).map((record) =>
        mapProductRecordToUI(record, summaries.get(record.id))
      );
      return filterMarketplaceProducts(mapped, active);
    } catch (err) {
      console.error('Failed to get products from Supabase:', err);
      throw new Error(errorMessage(err, 'Unable to load furniture products.'));
    }
  },

  /**
   * Fetches a single product with its manufacturer and category.
   */
  async getProductById(id: string): Promise<Product | null> {
    if (!isSupabaseConfigured()) {
      return fallbackProducts.find((p) => p.id === id) || null;
    }

    // Reject malformed IDs before hitting PostgREST; RLS remains authoritative
    // for whether the product is visible to this caller.
    if (!isUuid(id)) return null;

    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}),
          category:categories(*)
        `)
        .eq('id', id)
        .maybeSingle();

      if (error) throw error;
      if (!data) return null;

      const summaries = await fetchReviewSummaries([id]);
      return mapProductRecordToUI(
        data as unknown as ProductRecord,
        summaries.get(id)
      );
    } catch (err) {
      console.error('Failed to fetch product by id:', err);
      throw new Error(errorMessage(err, 'Unable to load this furniture piece.'));
    }
  },

  /**
   * Fetches products by ID, preserving the caller's order (used by wishlist).
   */
  async getProductsByIds(ids: string[]): Promise<Product[]> {
    const uniqueIds = Array.from(new Set(ids.filter((id) => isUuid(id))));
    if (uniqueIds.length === 0) return [];

    if (!isSupabaseConfigured()) {
      return uniqueIds
        .map((id) => fallbackProducts.find((product) => product.id === id))
        .filter((product): product is Product => Boolean(product));
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}),
          category:categories(*)
        `)
        .in('id', uniqueIds);

      if (error) throw error;

      const summaries = await fetchReviewSummaries(uniqueIds);
      const mapped = ((data || []) as unknown as ProductRecord[]).map((record) =>
        mapProductRecordToUI(record, summaries.get(record.id))
      );

      const order = new Map(uniqueIds.map((id, index) => [id, index]));
      return mapped.sort(
        (a, b) => (order.get(a.id) ?? Number.MAX_SAFE_INTEGER) - (order.get(b.id) ?? Number.MAX_SAFE_INTEGER)
      );
    } catch (err) {
      console.error('Failed to fetch wishlist products:', err);
      throw new Error(errorMessage(err, 'Unable to load your saved pieces.'));
    }
  },

  /**
   * Fetches all categories together with their live product counts.
   */
  async getCategories(): Promise<Category[]> {
    if (!isSupabaseConfigured()) {
      return fallbackCategories;
    }

    try {
      const [categoriesResult, productsResult] = await Promise.all([
        supabase.from('categories').select('*').order('name'),
        supabase.from('products').select('category_id').eq('is_active', true),
      ]);

      if (categoriesResult.error) throw categoriesResult.error;
      if (productsResult.error) throw productsResult.error;

      const counts = new Map<string, number>();
      ((productsResult.data || []) as Array<{ category_id: string }>).forEach((row) => {
        counts.set(row.category_id, (counts.get(row.category_id) || 0) + 1);
      });

      return ((categoriesResult.data || []) as CategoryRecord[]).map((category) =>
        mapCategoryRecordToUI(category, counts.get(category.id) || 0)
      );
    } catch (err) {
      console.error('Failed to fetch categories from Supabase:', err);
      throw new Error(errorMessage(err, 'Unable to load furniture categories.'));
    }
  },

  /**
   * Fetches trending products for the homepage.
   */
  async getTrendingProducts(limit = 6): Promise<Product[]> {
    const all = await this.getProducts();
    return all.slice(0, limit);
  },

  /**
   * Fetches products created by a specific manufacturer.
   */
  async getProductsByManufacturer(manufacturerId: string): Promise<Product[]> {
    if (!isSupabaseConfigured()) {
      return fallbackProducts.filter(
        (p) => p.manufacturer_id === manufacturerId
      );
    }

    try {
      const { data, error } = await supabase
        .from('products')
        .select(`
          *,
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}),
          category:categories(*)
        `)
        .eq('manufacturer_id', manufacturerId)
        .order('created_at', { ascending: false });

      if (error) throw error;

      const records = (data || []) as unknown as ProductRecord[];
      const summaries = await fetchReviewSummaries(records.map((record) => record.id));
      return records.map((record) =>
        mapProductRecordToUI(record, summaries.get(record.id))
      );
    } catch (err) {
      console.error('Error fetching manufacturer products:', err);
      throw new Error(errorMessage(err, 'Unable to load this workshop’s products.'));
    }
  },

  /**
   * Creates a new product (restricted by RLS to authenticated manufacturers).
   */
  async createProduct(product: {
    manufacturer_id: string;
    category_id: string;
    name: string;
    description: string;
    price: number;
    material?: string;
    width?: number;
    height?: number;
    depth?: number;
    image_url: string;
    city: string;
    stock_status?: 'in_stock' | 'made_to_order' | 'out_of_stock';
    /** Unverified workshops may only save drafts; default is safe (inactive). */
    is_active?: boolean;
  }) {
    if (!isSupabaseConfigured()) {
      const newProduct: Product = {
        id: 'demo-prod-' + Date.now(),
        name: product.name,
        category: 'Custom Creation',
        categorySlug: 'custom',
        price: product.price,
        manufacturer: 'Your Workshop',
        manufacturerCity: product.city,
        rating: 0,
        reviewCount: 0,
        image: product.image_url,
        inStock: true,
        description: product.description,
        material: product.material,
        dimensions: product.width ? `${product.width} x ${product.depth} x ${product.height} cm` : undefined,
      };
      return { data: newProduct, error: null };
    }

    try {
      const { data, error } = await (supabase as any)
        .from('products')
        .insert({
          manufacturer_id: product.manufacturer_id,
          category_id: product.category_id,
          name: product.name,
          description: product.description,
          price: product.price,
          material: product.material || null,
          width: product.width || null,
          height: product.height || null,
          depth: product.depth || null,
          image_url: product.image_url,
          city: product.city,
          stock_status: product.stock_status || 'in_stock',
          is_active: product.is_active ?? false,
        })
        .select(`
          *,
          manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}),
          category:categories(*)
        `)
        .single();

      if (error) throw error;
      return { data: mapProductRecordToUI(data as ProductRecord), error: null };
    } catch (err: any) {
      console.error('Failed to create product:', err);
      return { data: null, error: err.message || 'Product creation failed' };
    }
  },

  /**
   * Updates an existing product.
   */
  async updateProduct(id: string, updates: Partial<ProductRecord>) {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { data, error } = await (supabase as any)
        .from('products')
        .update({
          ...updates,
          updated_at: new Date().toISOString(),
        })
        .eq('id', id)
        .select()
        .single();

      if (error) throw error;
      return { data, error: null };
    } catch (err: any) {
      console.error('Failed to update product:', err);
      return { data: null, error: err.message };
    }
  },

  /**
   * Deletes a product (protected by RLS).
   */
  async deleteProduct(id: string) {
    if (!isSupabaseConfigured()) {
      return { error: null };
    }

    try {
      const { error } = await supabase.from('products').delete().eq('id', id);
      if (error) throw error;
      return { error: null };
    } catch (err: any) {
      console.error('Failed to delete product:', err);
      return { error: err.message };
    }
  },
};
