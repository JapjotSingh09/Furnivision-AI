import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync } from 'node:fs';
import { resolveProductImage, PRODUCT_IMAGE_PLACEHOLDER } from '../src/lib/productImage.ts';
import { mapProductRecordToUI } from '../src/types/index.ts';

const DEAD_WARDROBE_URL =
  'https://images.unsplash.com/photo-1595428774632-47517c5b6b1f?auto=format&fit=crop&w=900&q=80';

test('dead wardrobe URL resolves to the verified local asset', () => {
  const resolved = resolveProductImage(DEAD_WARDROBE_URL);
  assert.equal(resolved, '/images/wardrobe-fallback.jpg');
  assert.ok(
    existsSync(new URL('../public/images/wardrobe-fallback.jpg', import.meta.url)),
    'local wardrobe asset is missing'
  );
});

test('healthy URLs and empty values are left alone', () => {
  const healthy = 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?w=900';
  assert.equal(resolveProductImage(healthy), healthy);
  assert.equal(resolveProductImage(''), null);
  assert.equal(resolveProductImage(undefined), null);
});

test('mapper applies the replacement to live ProductRecord rows', () => {
  const record = {
    id: 'e1000000-0000-0000-0000-000000000008',
    manufacturer_id: 'd1000000-0000-0000-0000-000000000001',
    category_id: 'c1000000-0000-0000-0000-000000000002',
    name: 'Saharanpur Carved Lattice Wardrobe',
    price: 58900,
    image_url: DEAD_WARDROBE_URL,
    city: 'Saharanpur',
    stock_status: 'made_to_order',
    is_active: true,
    created_at: '2026-11-22T15:43:00.612Z',
  };
  const mapped = mapProductRecordToUI(record as never);
  assert.equal(mapped.image, '/images/wardrobe-fallback.jpg');
});

test('placeholder is a self-contained data URI (no network request)', () => {
  assert.match(PRODUCT_IMAGE_PLACEHOLDER, /^data:image\/svg\+xml/);
});
