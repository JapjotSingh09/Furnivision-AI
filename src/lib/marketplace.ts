import type { Product } from '../types';

export type SortOption = 'relevant' | 'price-low' | 'price-high' | 'newest';
export type MarketplaceSort = SortOption | 'featured';
export type AvailabilityFilter = 'all' | 'in_stock' | 'made_to_order' | 'out_of_stock';

export interface MarketplaceFilters {
  search?: string;
  category?: string;
  categoryId?: string;
  manufacturerId?: string;
  manufacturer?: string;
  material?: string;
  city?: string;
  minPrice?: number;
  maxPrice?: number;
  availability?: AvailabilityFilter;
  sortBy?: MarketplaceSort;
}

export interface MarketplaceOption {
  value: string;
  label: string;
  id?: string;
  count: number;
}

export interface MarketplaceOptions {
  categories: MarketplaceOption[];
  materials: string[];
  manufacturers: MarketplaceOption[];
  cities: string[];
  availability: MarketplaceOption[];
  priceRange: { min: number; max: number } | null;
}

export const SORT_OPTIONS: ReadonlyArray<{ value: SortOption; label: string }> = [
  { value: 'relevant', label: 'Relevant / Default' },
  { value: 'price-low', label: 'Price: Low to High' },
  { value: 'price-high', label: 'Price: High to Low' },
  { value: 'newest', label: 'Newest first' },
];

export const AVAILABILITY_OPTIONS: ReadonlyArray<{ value: AvailabilityFilter; label: string }> = [
  { value: 'all', label: 'All availability' },
  { value: 'in_stock', label: 'In stock' },
  { value: 'made_to_order', label: 'Made to order' },
  { value: 'out_of_stock', label: 'Out of stock' },
];

const MATERIAL_FACETS: ReadonlyArray<{ label: string; keywords: string[] }> = [
  { label: 'Boucl\u00e9', keywords: ['boucle'] },
  { label: 'Sheesham', keywords: ['sheesham'] },
  { label: 'Teak', keywords: ['teak'] },
  { label: 'Oak', keywords: ['oak'] },
  { label: 'Rosewood', keywords: ['rosewood'] },
  { label: 'Mango Wood', keywords: ['mango'] },
  { label: 'Sal Wood', keywords: ['sal wood'] },
  { label: 'Pine', keywords: ['pine'] },
  { label: 'Birch Plywood', keywords: ['birch', 'plywood'] },
  { label: 'Velvet', keywords: ['velvet'] },
  { label: 'Linen', keywords: ['linen'] },
  { label: 'Chenille', keywords: ['chenille'] },
  { label: 'Latex', keywords: ['latex'] },
  { label: 'Rattan / Cane', keywords: ['rattan', 'cane'] },
  { label: 'Brass', keywords: ['brass'] },
  { label: 'Cotton', keywords: ['cotton'] },
];

/** Builds filters from URL search params, ignoring invalid or unsafe values. */
export function parseMarketplaceUrlFilters(params: URLSearchParams): MarketplaceFilters {
  const sortParam = params.get('sort');
  const availabilityParam = params.get('availability');

  const parsePrice = (value: string | null): number | undefined => {
    if (value === null || value.trim() === '') return undefined;
    const parsed = Number(value);
    return Number.isFinite(parsed) && parsed >= 0 ? parsed : undefined;
  };

  return {
    search: params.get('search') || '',
    category: params.get('category') || '',
    categoryId: params.get('categoryId') || '',
    manufacturerId: params.get('manufacturerId') || '',
    manufacturer: params.get('manufacturer') || '',
    material: params.get('material') || '',
    city: params.get('city') || '',
    minPrice: parsePrice(params.get('minPrice')),
    maxPrice: parsePrice(params.get('maxPrice')),
    availability:
      availabilityParam === 'in_stock' ||
      availabilityParam === 'made_to_order' ||
      availabilityParam === 'out_of_stock'
        ? availabilityParam
        : 'all',
    sortBy:
      sortParam === 'price-low' || sortParam === 'price-high' || sortParam === 'newest'
        ? sortParam
        : 'relevant',
  };
}

/** Lower-case text, remove accents/punctuation and collapse whitespace for forgiving search. */
export function normalizeText(value: string | null | undefined): string {
  return (value || '')
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

export function slugify(value: string): string {
  return normalizeText(value)
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
}

const isBlank = (value: string | undefined): boolean =>
  !value || value === 'All' || value === 'all';

export function getStockStatus(product: Product): 'in_stock' | 'made_to_order' | 'out_of_stock' {
  if (product.stock_status) return product.stock_status;
  return product.inStock ? 'in_stock' : 'out_of_stock';
}

export function getAvailabilityLabel(status: string): string {
  if (status === 'in_stock') return 'In stock';
  if (status === 'made_to_order') return 'Made to order';
  if (status === 'out_of_stock') return 'Out of stock';
  return 'All availability';
}

/** Splits normalized text into searchable tokens. */
export function tokenize(value: string | null | undefined): string[] {
  return normalizeText(value).split(' ').filter(Boolean);
}

/** Every real, user-visible product attribute that participates in search. */
export function getSearchHaystack(product: Product): string {
  return normalizeText(
    [
      product.name,
      product.category,
      product.manufacturer,
      product.manufacturerCity,
      product.material,
      product.description,
      ...(product.tags || []),
    ].join(' ')
  );
}

/** Every search token must appear somewhere relevant on the product. */
export function matchesProductSearch(product: Product, search: string): boolean {
  const tokens = tokenize(search);
  if (tokens.length === 0) return true;
  const haystack = getSearchHaystack(product);
  return tokens.every((token) => haystack.includes(token));
}

/** Backwards-compatible name used by the Explore page tests. */
export const matchesSearch = matchesProductSearch;

function matchesCategory(product: Product, category: string): boolean {
  const target = normalizeText(category);
  return (
    normalizeText(product.category) === target ||
    slugify(product.category) === slugify(category)
  );
}

function matchesMaterial(product: Product, material: string): boolean {
  return normalizeText(product.material).includes(normalizeText(material));
}

function relevanceScore(product: Product, search: string): number {
  const query = normalizeText(search);
  if (!query) return 0;

  const name = normalizeText(product.name);
  const category = normalizeText(product.category);
  const manufacturer = normalizeText(product.manufacturer);
  const material = normalizeText(product.material);
  const description = normalizeText(product.description);
  const city = normalizeText(product.manufacturerCity);

  let score = 0;
  if (name === query) score += 120;
  else if (name.startsWith(query)) score += 90;
  else if (name.includes(query)) score += 70;

  if (category.includes(query)) score += 45;
  if (manufacturer.includes(query)) score += 40;
  if (material.includes(query)) score += 35;
  if (city.includes(query)) score += 20;
  if (description.includes(query)) score += 15;

  return score;
}

export function sortProducts(
  products: Product[],
  sort: MarketplaceSort | undefined,
  search = ''
): Product[] {
  const result = [...products];
  const sortBy: SortOption = sort === 'featured' || !sort ? 'relevant' : sort;

  if (sortBy === 'price-low') {
    result.sort((a, b) => a.price - b.price);
  } else if (sortBy === 'price-high') {
    result.sort((a, b) => b.price - a.price);
  } else if (sortBy === 'newest') {
    result.sort((a, b) => {
      const aTime = a.createdAt ? Date.parse(a.createdAt) : 0;
      const bTime = b.createdAt ? Date.parse(b.createdAt) : 0;
      return bTime - aTime;
    });
  } else if (normalizeText(search)) {
    result.sort((a, b) => {
      const diff = relevanceScore(b, search) - relevanceScore(a, search);
      return diff !== 0 ? diff : a.name.localeCompare(b.name);
    });
  }

  return result;
}

export function filterMarketplaceProducts(
  products: Product[],
  filters: MarketplaceFilters
): Product[] {
  const search = filters.search || '';
  const category = filters.category || '';
  const city = filters.city || '';
  const material = filters.material || '';
  const availability = filters.availability || 'all';

  const filtered = products.filter((product) => {
    if (!matchesSearch(product, search)) return false;

    if (filters.categoryId && product.category_id !== filters.categoryId) return false;
    if (!isBlank(category) && !matchesCategory(product, category)) return false;

    if (filters.manufacturerId && product.manufacturer_id !== filters.manufacturerId) return false;
    if (
      !isBlank(filters.manufacturer) &&
      normalizeText(product.manufacturer) !== normalizeText(filters.manufacturer)
    ) {
      return false;
    }

    if (!isBlank(city) && !normalizeText(product.manufacturerCity).includes(normalizeText(city))) {
      return false;
    }
    if (!isBlank(material) && !matchesMaterial(product, material)) return false;
    if (availability !== 'all' && getStockStatus(product) !== availability) return false;

    if (filters.minPrice !== undefined && product.price < filters.minPrice) return false;
    if (filters.maxPrice !== undefined && product.price > filters.maxPrice) return false;
    return true;
  });

  return sortProducts(filtered, filters.sortBy, search);
}

/** Only facets that actually occur in the live product material text. */
export function getMaterialFacets(products: Product[]): string[] {
  const materialText = normalizeText(products.map((product) => product.material).join(' '));
  return MATERIAL_FACETS.filter((facet) =>
    facet.keywords.some((keyword) => materialText.includes(keyword))
  ).map((facet) => facet.label);
}

export function getPriceBounds(products: Product[]): { min: number; max: number } | null {
  if (products.length === 0) return null;
  const prices = products.map((product) => product.price).filter((price) => Number.isFinite(price));
  if (prices.length === 0) return null;
  return { min: Math.min(...prices), max: Math.max(...prices) };
}

export function getMarketplaceOptions(products: Product[]): MarketplaceOptions {
  const categoryMap = new Map<string, MarketplaceOption>();
  const manufacturerMap = new Map<string, MarketplaceOption>();
  const statusCounts: Record<string, number> = {
    in_stock: 0,
    made_to_order: 0,
    out_of_stock: 0,
  };
  const cities = new Set<string>();

  products.forEach((product) => {
    const categoryKey = slugify(product.category);
    const existingCategory = categoryMap.get(categoryKey);
    if (existingCategory) {
      existingCategory.count += 1;
    } else {
      categoryMap.set(categoryKey, {
        value: product.category,
        label: product.category,
        id: product.category_id,
        count: 1,
      });
    }

    const existingManufacturer = manufacturerMap.get(product.manufacturer);
    if (existingManufacturer) {
      existingManufacturer.count += 1;
    } else {
      manufacturerMap.set(product.manufacturer, {
        value: product.manufacturer,
        label: product.manufacturer,
        id: product.manufacturer_id,
        count: 1,
      });
    }

    statusCounts[getStockStatus(product)] += 1;
    if (product.manufacturerCity) cities.add(product.manufacturerCity);
  });

  return {
    categories: Array.from(categoryMap.values()).sort((a, b) => a.label.localeCompare(b.label)),
    materials: getMaterialFacets(products),
    manufacturers: Array.from(manufacturerMap.values()).sort((a, b) =>
      a.label.localeCompare(b.label)
    ),
    cities: Array.from(cities).sort((a, b) => a.localeCompare(b)),
    availability: AVAILABILITY_OPTIONS.map((option) => ({
      value: option.value,
      label: option.label,
      count: option.value === 'all' ? products.length : statusCounts[option.value] || 0,
    })),
    priceRange: getPriceBounds(products),
  };
}

export function hasActiveMarketplaceFilters(filters: MarketplaceFilters): boolean {
  return (
    Boolean(filters.search?.trim()) ||
    !isBlank(filters.category) ||
    Boolean(filters.categoryId) ||
    !isBlank(filters.material) ||
    (filters.availability !== undefined && filters.availability !== 'all') ||
    !isBlank(filters.manufacturer) ||
    Boolean(filters.manufacturerId) ||
    !isBlank(filters.city) ||
    filters.minPrice !== undefined ||
    filters.maxPrice !== undefined
  );
}

export function countActiveMarketplaceFilters(filters: MarketplaceFilters): number {
  let count = 0;
  if (filters.search?.trim()) count += 1;
  if (!isBlank(filters.category) || filters.categoryId) count += 1;
  if (!isBlank(filters.material)) count += 1;
  if (filters.availability !== undefined && filters.availability !== 'all') count += 1;
  if (!isBlank(filters.manufacturer) || filters.manufacturerId) count += 1;
  if (!isBlank(filters.city)) count += 1;
  if (filters.minPrice !== undefined || filters.maxPrice !== undefined) count += 1;
  return count;
}
