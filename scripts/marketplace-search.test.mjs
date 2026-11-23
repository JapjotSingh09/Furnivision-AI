/**
 * FurniVision AI — Phase 3, Priority 2 regression tests: product search.
 * Run with: node --test scripts/marketplace-search.test.mjs
 *
 * The fixtures mirror the shape of real Supabase product records (no invented
 * attributes such as ratings or tags unless the demo catalogue actually has them).
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  normalizeText,
  tokenize,
  getSearchHaystack,
  matchesProductSearch,
  filterMarketplaceProducts,
} from '../src/lib/marketplace.ts';

const fixture = [
  {
    id: 'e1000000-0000-0000-0000-000000000001',
    name: 'Aura Curved Bouclé 3-Seater Sofa',
    description: 'Sculptural ivory bouclé sofa with deep cushioning and solid hardwood framing.',
    category: 'Sofas & Couches',
    categorySlug: 'sofas-couches',
    price: 54999,
    manufacturer: 'Jaipur Craft Guild',
    manufacturerCity: 'Jaipur',
    manufacturer_id: 'd1000000-0000-0000-0000-000000000003',
    material: 'Premium Bouclé, Solid Sal Wood Frame',
    image: 'https://example.invalid/sofa.jpg',
    inStock: true,
    stock_status: 'in_stock',
    createdAt: '2026-11-22T15:43:00.612Z',
  },
  {
    id: 'e1000000-0000-0000-0000-000000000006',
    name: 'Kanso Teakwood Coffee Table',
    description: 'Handcrafted teak coffee table with rounded corners and storage shelves.',
    category: 'Sofas & Couches',
    categorySlug: 'sofas-couches',
    price: 14200,
    manufacturer: 'Malabar Timber Co.',
    manufacturerCity: 'Kochi',
    manufacturer_id: 'd1000000-0000-0000-0000-000000000004',
    material: 'Reclaimed Kerala Teakwood',
    image: 'https://example.invalid/table.jpg',
    inStock: true,
    stock_status: 'in_stock',
    createdAt: '2026-11-21T15:43:00.612Z',
  },
  {
    id: 'e1000000-0000-0000-0000-000000000008',
    name: 'Saharanpur Carved Lattice Wardrobe',
    description: 'Traditional floral carved wardrobe with spacious storage.',
    category: 'Beds & Bedroom',
    categorySlug: 'beds-bedroom',
    price: 58900,
    manufacturer: 'Royal Heritage Woods',
    manufacturerCity: 'Saharanpur',
    manufacturer_id: 'd1000000-0000-0000-0000-000000000001',
    material: 'Indian Rosewood and Brass',
    image: 'https://example.invalid/wardrobe.jpg',
    inStock: false,
    stock_status: 'made_to_order',
    createdAt: '2026-11-20T15:43:00.612Z',
  },
];

test('normalizeText folds accents and case', () => {
  assert.equal(normalizeText('  Bouclé '), 'boucle');
  assert.deepEqual(tokenize('Oak Dining Table'), ['oak', 'dining', 'table']);
});

test('search haystack uses only real product attributes', () => {
  const haystack = getSearchHaystack(fixture[0]);
  assert.match(haystack, /boucle/);
  assert.match(haystack, /jaipur craft guild/);
  assert.match(haystack, /sofas couches/);
  assert.doesNotMatch(haystack, /4\.8|38 reviews|10-14/);
});

test('search matches product name case-insensitively', () => {
  const hit = filterMarketplaceProducts(fixture, { search: 'KANSO teakwood' });
  assert.deepEqual(hit.map((p) => p.id), [fixture[1].id]);
});

test('search matches material, category and workshop keyword', () => {
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'Bouclé' }).map((p) => p.id), [fixture[0].id]);
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'sofas' }).map((p) => p.id), [
    fixture[0].id,
    fixture[1].id,
  ]);
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'malabar' }).map((p) => p.id), [fixture[1].id]);
});

test('search matches description keyword and city', () => {
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'brass' }).map((p) => p.id), [fixture[2].id]);
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'Kochi' }).map((p) => p.id), [fixture[1].id]);
});

test('multi-token search requires every token (AND semantics)', () => {
  assert.deepEqual(filterMarketplaceProducts(fixture, { search: 'teak coffee' }).map((p) => p.id), [
    fixture[1].id,
  ]);
  assert.equal(filterMarketplaceProducts(fixture, { search: 'teak wardrobe' }).length, 0);
});

test('empty / whitespace search returns the whole catalogue', () => {
  assert.equal(filterMarketplaceProducts(fixture, { search: '' }).length, fixture.length);
  assert.equal(filterMarketplaceProducts(fixture, { search: '   ' }).length, fixture.length);
  assert.equal(matchesProductSearch(fixture[0], 'nonexistent-cabinet'), false);
});

test('search matches on the raw ProductRecord material strings seen in the live DB', () => {
  const liveLike = {
    ...fixture[0],
    material: 'Pocket Springs, Natural Latex, Cotton',
    name: 'Serenity Orthopedic Hybrid Mattress',
    description: 'Seven-zone support mattress with pocket springs and breathable latex.',
  };
  assert.equal(matchesProductSearch(liveLike, 'latex'), true);
  assert.equal(matchesProductSearch(liveLike, 'orthopedic mattress'), true);
});
