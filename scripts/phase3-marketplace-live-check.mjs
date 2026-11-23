/**
 * FurniVision AI — Phase 3 marketplace live read-only verification.
 *
 * Uses only the public anon key from .env and performs SELECTs that RLS already
 * allows. It verifies search/filter/sort behaviour and review honesty against the
 * real project data; it never writes or changes schema.
 *
 * Run with: node scripts/phase3-marketplace-live-check.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import assert from 'node:assert/strict';
import { createClient } from '@supabase/supabase-js';
import {
  filterMarketplaceProducts,
  getMaterialFacets,
  getMarketplaceOptions,
  sortProducts,
} from '../src/lib/marketplace.ts';
import { mapProductRecordToUI } from '../src/types/index.ts';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    })
);

const url = env.VITE_SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabase = createClient(url, env.VITE_SUPABASE_ANON_KEY);

const SAFE_MANUFACTURER_COLUMNS =
  'id,business_name,city,specialization,description,logo_url,is_verified,created_at';

const [productsResult, categoriesResult, manufacturersResult, reviewsResult] =
  await Promise.all([
    supabase
      .from('products')
      .select(
        `*, manufacturer:manufacturers(${SAFE_MANUFACTURER_COLUMNS}), category:categories(*)`
      )
      .eq('is_active', true)
      .order('created_at', { ascending: false }),
    supabase.from('categories').select('*').order('name'),
    supabase.from('manufacturers').select(SAFE_MANUFACTURER_COLUMNS),
    supabase.from('reviews').select('product_id,rating'),
  ]);

for (const [name, result] of [
  ['products', productsResult],
  ['categories', categoriesResult],
  ['manufacturers', manufacturersResult],
  ['reviews', reviewsResult],
]) {
  assert.equal(result.error, null, `${name} query failed: ${result.error?.message}`);
}

const summaries = new Map();
const totals = new Map();
for (const row of reviewsResult.data || []) {
  const current = totals.get(row.product_id) || { sum: 0, count: 0 };
  current.sum += row.rating;
  current.count += 1;
  totals.set(row.product_id, current);
}
for (const [productId, { sum, count }] of totals) {
  summaries.set(productId, { rating: Math.round((sum / count) * 10) / 10, reviewCount: count });
}

const products = (productsResult.data || []).map((record) =>
  mapProductRecordToUI(record, summaries.get(record.id))
);

const categories = categoriesResult.data || [];
const manufacturers = manufacturersResult.data || [];
const reviews = reviewsResult.data || [];

assert.ok(products.length > 0, 'expected at least one active product');
assert.equal(products.length, productsResult.data.length);

// Review honesty: with an empty reviews table every card must show "no reviews".
if (reviews.length === 0) {
  assert.ok(
    products.every((product) => product.rating === 0 && product.reviewCount === 0),
    'ratings were invented despite an empty reviews table'
  );
}

// Every mapped product must reference a real category/manufacturer record.
const manufacturerIds = new Set(manufacturers.map((row) => row.id));
const categoryIds = new Set(categories.map((row) => row.id));
for (const product of products) {
  assert.ok(product.category_id && categoryIds.has(product.category_id), `orphan category on ${product.id}`);
  assert.ok(
    product.manufacturer_id && manufacturerIds.has(product.manufacturer_id),
    `orphan manufacturer on ${product.id}`
  );
  assert.ok(product.createdAt, `missing created_at on ${product.id}`);
}

// Search checks against live text.
const teakMatches = filterMarketplaceProducts(products, { search: 'teak' });
assert.ok(teakMatches.length > 0, 'search "teak" returned no live products');
assert.ok(
  teakMatches.every((product) =>
    `${product.name} ${product.material} ${product.description} ${product.category} ${product.manufacturer}`
      .toLowerCase()
      .includes('teak')
  ),
  'search returned a product without the token in any searchable field'
);
assert.equal(filterMarketplaceProducts(products, { search: 'zzzz-no-match' }).length, 0);

// Category, price and availability filters.
const firstCategory = categories[0];
const categoryProducts = filterMarketplaceProducts(products, { category: firstCategory.name });
assert.ok(categoryProducts.length > 0, `category filter ${firstCategory.name} returned nothing`);
assert.ok(categoryProducts.every((product) => product.category === firstCategory.name));

const maxPrice = 30000;
const affordable = filterMarketplaceProducts(products, { maxPrice });
assert.ok(affordable.every((product) => product.price <= maxPrice));

const madeToOrder = filterMarketplaceProducts(products, { availability: 'made_to_order' });
assert.ok(madeToOrder.every((product) => product.stock_status === 'made_to_order'));

// Sorting.
const newestFirst = sortProducts(products, 'newest');
for (let i = 1; i < newestFirst.length; i += 1) {
  assert.ok(
    Date.parse(newestFirst[i - 1].createdAt) >= Date.parse(newestFirst[i].createdAt),
    'newest sort is not descending'
  );
}
const cheapestFirst = sortProducts(products, 'price-low');
for (let i = 1; i < cheapestFirst.length; i += 1) {
  assert.ok(cheapestFirst[i - 1].price <= cheapestFirst[i].price, 'price-low sort is not ascending');
}

// Facets and option counts must derive from live rows.
const materialFacets = getMaterialFacets(products);
const options = getMarketplaceOptions(products);
assert.equal(
  options.categories.reduce((sum, option) => sum + option.count, 0),
  products.length
);
assert.equal(
  options.availability.reduce(
    (sum, option) => (option.value === 'all' ? sum : sum + option.count),
    0
  ),
  products.length
);

// Media check: every image the UI will actually request must be reachable.
// Dead seeded URLs are corrected by resolveProductImage() in the mapper.
const brokenImages = [];
for (const product of products) {
  if (product.image.startsWith('/')) {
    if (!existsSync(new URL(`../public${product.image}`, import.meta.url))) {
      brokenImages.push({ id: product.id, name: product.name, status: 'missing-local-asset' });
    }
    continue;
  }
  try {
    const response = await fetch(product.image, { method: 'HEAD' });
    if (response.status !== 200) {
      brokenImages.push({ id: product.id, name: product.name, status: response.status });
    }
  } catch {
    brokenImages.push({ id: product.id, name: product.name, status: 'network-error' });
  }
}
assert.deepEqual(brokenImages, [], 'one or more mapped product images are unreachable');

console.log(
  JSON.stringify(
    {
      liveReadOnly: true,
      counts: {
        activeProducts: products.length,
        categories: categories.length,
        manufacturers: manufacturers.length,
        reviews: reviews.length,
        withSecondaryImages: products.filter((product) => (product.secondaryImages || []).length > 0)
          .length,
      },
      priceRange: options.priceRange,
      materialFacets,
      searchTeakCount: teakMatches.length,
      categoryFilter: { name: firstCategory.name, count: categoryProducts.length },
      maxPriceCount: affordable.length,
      madeToOrderCount: madeToOrder.length,
      reviewsHonest: reviews.length === 0 ? products.every((p) => p.rating === 0) : 'n/a',
      brokenImages,
      imageRule:
        'dead seeded URLs are remapped to a verified local asset; other failures render the "Image unavailable" placeholder',
    },
    null,
    2
  )
);
