import test from 'node:test';
import assert from 'node:assert/strict';
import {
  countActiveMarketplaceFilters,
  filterMarketplaceProducts,
  getAvailabilityLabel,
  getMarketplaceOptions,
  getMaterialFacets,
  hasActiveMarketplaceFilters,
  matchesSearch,
  normalizeText,
  parseMarketplaceUrlFilters,
  slugify,
  sortProducts,
  type MarketplaceFilters,
} from '../src/lib/marketplace.ts';
import { mapProductRecordToUI } from '../src/types/index.ts';
import type { Product } from '../src/types/index.ts';
import type { ProductRecord } from '../src/types/database.ts';

const product = (overrides: Partial<Product> = {}): Product => ({
  id: 'p1',
  name: 'Kyoto Solid Sheesham King Bed',
  category: 'Beds',
  categorySlug: 'beds',
  price: 54000,
  manufacturer: 'Jaipur Heritage Woodworks',
  manufacturerCity: 'Jaipur',
  manufacturer_id: 'm1',
  category_id: 'c1',
  rating: 0,
  reviewCount: 0,
  image: 'https://example.com/bed.jpg',
  material: 'Solid Sheesham with natural oil finish',
  inStock: true,
  stock_status: 'in_stock',
  createdAt: '2026-01-10T00:00:00.000Z',
  description: 'Hand-carved king bed from seasoned sheesham.',
  ...overrides,
});

const catalog: Product[] = [
  product(),
  product({
    id: 'p2',
    name: 'Kanso Teakwood Coffee Table',
    category: 'Tables',
    categorySlug: 'tables',
    price: 18500,
    manufacturer: 'Saharanpur Woodcraft',
    manufacturerCity: 'Saharanpur',
    manufacturer_id: 'm2',
    category_id: 'c2',
    material: 'Teakwood',
    stock_status: 'made_to_order',
    createdAt: '2026-02-01T00:00:00.000Z',
  }),
  product({
    id: 'p3',
    name: 'Valencia Velvet Accent Armchair',
    category: 'Chairs',
    categorySlug: 'chairs',
    price: 79000,
    manufacturer: 'Jaipur Heritage Woodworks',
    manufacturerCity: 'Jaipur',
    manufacturer_id: 'm1',
    category_id: 'c3',
    material: 'Velvet upholstery on sal wood frame',
    stock_status: 'out_of_stock',
    inStock: false,
    createdAt: '2026-03-01T00:00:00.000Z',
  }),
];

const filters = (overrides: Partial<MarketplaceFilters> = {}): MarketplaceFilters => ({
  sortBy: 'relevant',
  ...overrides,
});

test('normalizeText and slugify tolerate accents, case and spacing', () => {
  assert.equal(normalizeText('  Bouclé   Sofa '), 'boucle sofa');
  assert.equal(slugify('Dining & Kitchen Sets'), 'dining-kitchen-sets');
});

test('search matches name, material and workshop across every token', () => {
  assert.equal(matchesSearch(catalog[0], 'sheesham'), true);
  assert.equal(matchesSearch(catalog[0], 'kyoto jaipur'), true);
  assert.equal(matchesSearch(catalog[1], 'teakwood'), true);
  assert.equal(matchesSearch(catalog[2], 'velvet'), true);
  assert.equal(matchesSearch(catalog[0], 'teakwood'), false);
});

test('filters combine category, manufacturer, material, availability and price', () => {
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ category: 'Beds' })).map((p) => p.id),
    ['p1']
  );
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ manufacturer: 'Jaipur Heritage Woodworks' }))
      .map((p) => p.id)
      .sort(),
    ['p1', 'p3']
  );
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ material: 'Teak' })).map((p) => p.id),
    ['p2']
  );
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ availability: 'made_to_order' })).map((p) => p.id),
    ['p2']
  );
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ minPrice: 20000, maxPrice: 60000 })).map((p) => p.id),
    ['p1']
  );
});

test('search and filters are applied together', () => {
  assert.deepEqual(
    filterMarketplaceProducts(catalog, filters({ search: 'jaipur velvet', availability: 'out_of_stock' }))
      .map((p) => p.id),
    ['p3']
  );
  assert.equal(
    filterMarketplaceProducts(catalog, filters({ search: 'teakwood', category: 'Beds' })).length,
    0
  );
});

test('sorting supports price and newest, and relevance ranks exact name matches first', () => {
  assert.deepEqual(
    sortProducts(catalog, 'price-low').map((p) => p.id),
    ['p2', 'p1', 'p3']
  );
  assert.deepEqual(
    sortProducts(catalog, 'price-high').map((p) => p.id),
    ['p3', 'p1', 'p2']
  );
  assert.deepEqual(
    sortProducts(catalog, 'newest').map((p) => p.id),
    ['p3', 'p2', 'p1']
  );
  assert.deepEqual(
    sortProducts(catalog, 'relevant', 'kanso').map((p) => p.id),
    ['p2', 'p1', 'p3']
  );
});

test('material facets only include materials present in live product text', () => {
  const facets = getMaterialFacets(catalog);
  assert.deepEqual(facets.sort(), ['Sal Wood', 'Sheesham', 'Teak', 'Velvet'].sort());
  assert.equal(facets.includes('Linen'), false);
  assert.equal(facets.includes('Rattan / Cane'), false);
});

test('marketplace options report real counts and price bounds', () => {
  const options = getMarketplaceOptions(catalog);
  assert.deepEqual(options.priceRange, { min: 18500, max: 79000 });
  assert.deepEqual(options.cities, ['Jaipur', 'Saharanpur']);
  assert.equal(options.availability.find((option) => option.value === 'in_stock')?.count, 1);
  assert.equal(options.availability.find((option) => option.value === 'made_to_order')?.count, 1);
  assert.equal(options.availability.find((option) => option.value === 'out_of_stock')?.count, 1);
  assert.equal(options.categories.find((category) => category.value === 'Beds')?.count, 1);
});

test('active filter detection counts each filter family once', () => {
  assert.equal(hasActiveMarketplaceFilters(filters()), false);
  assert.equal(hasActiveMarketplaceFilters(filters({ search: 'bed' })), true);
  assert.equal(
    countActiveMarketplaceFilters(
      filters({ search: 'bed', category: 'Beds', availability: 'in_stock', minPrice: 1000, maxPrice: 9000 })
    ),
    4
  );
});

test('availability labels cover every schema status', () => {
  assert.equal(getAvailabilityLabel('in_stock'), 'In stock');
  assert.equal(getAvailabilityLabel('made_to_order'), 'Made to order');
  assert.equal(getAvailabilityLabel('out_of_stock'), 'Out of stock');
});

test('URL filters parse valid values and ignore invalid or negative ones', () => {
  const valid = parseMarketplaceUrlFilters(
    new URLSearchParams({
      search: ' teak ',
      category: 'Beds',
      material: 'Sheesham',
      availability: 'made_to_order',
      manufacturer: 'Royal Heritage Woods',
      city: 'Jaipur',
      minPrice: '10000',
      maxPrice: '50000',
      sort: 'price-high',
    })
  );
  assert.equal(valid.search, ' teak ');
  assert.equal(valid.minPrice, 10000);
  assert.equal(valid.maxPrice, 50000);
  assert.equal(valid.availability, 'made_to_order');
  assert.equal(valid.sortBy, 'price-high');

  const invalid = parseMarketplaceUrlFilters(
    new URLSearchParams({
      minPrice: '-5',
      maxPrice: 'not-a-number',
      availability: 'exploded',
      sort: 'random',
    })
  );
  assert.equal(invalid.minPrice, undefined);
  assert.equal(invalid.maxPrice, undefined);
  assert.equal(invalid.availability, 'all');
  assert.equal(invalid.sortBy, 'relevant');
});

test('product mapping never invents ratings, material or descriptions', () => {
  const record = {
    id: 'e1000000-0000-0000-0000-000000000001',
    manufacturer_id: 'd1000000-0000-0000-0000-000000000001',
    category_id: 'c1000000-0000-0000-0000-000000000001',
    name: 'Aura Curved Bouclé 3-Seater Sofa',
    description: null,
    price: 68900,
    material: null,
    width: null,
    height: null,
    depth: null,
    image_url: 'https://example.com/sofa.jpg',
    city: 'Jaipur',
    stock_status: 'in_stock',
    is_active: true,
    created_at: '2026-01-01T00:00:00.000Z',
    updated_at: '2026-01-01T00:00:00.000Z',
    category: { id: 'c1', name: 'Sofas', description: null, image_url: null, created_at: '' },
    manufacturer: {
      id: 'm1',
      business_name: 'Jaipur Heritage Woodworks',
      city: 'Jaipur',
      specialization: 'Sheesham carving',
      description: 'Family workshop.',
      logo_url: null,
      is_verified: true,
      created_at: '',
    },
  } as unknown as ProductRecord;

  const mapped = mapProductRecordToUI(record);
  assert.equal(mapped.rating, 0);
  assert.equal(mapped.reviewCount, 0);
  assert.equal(mapped.material, undefined);
  assert.match(mapped.description, /No description/i);
  assert.equal(mapped.manufacturerVerified, true);
  assert.equal(mapped.createdAt, '2026-01-01T00:00:00.000Z');

  const reviewed = mapProductRecordToUI(record, { rating: 4.6, reviewCount: 12 });
  assert.equal(reviewed.rating, 4.6);
  assert.equal(reviewed.reviewCount, 12);
});
