/**
 * FurniVision AI — Phase 3 wishlist ownership check (public anon key only).
 *
 * Verifies that the marketplace's wishlist rows are owned by a signed-in user:
 * anonymous reads return no rows and an anonymous write is rejected. The write
 * uses two random UUIDs that do not exist, so even a misconfigured database
 * cannot attach a row to a real product or profile.
 *
 * Run with: node scripts/phase3-wishlist-rls-check.mjs
 */
import { readFileSync } from 'node:fs';
import assert from 'node:assert/strict';
import { randomUUID } from 'node:crypto';
import { createClient } from '@supabase/supabase-js';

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

const read = await supabase.from('wishlists').select('id,user_id,product_id').limit(10);
assert.equal(read.error, null, `anonymous wishlist SELECT failed: ${read.error?.message}`);
assert.equal(read.data.length, 0, 'anonymous wishlist SELECT exposed rows');
console.log('PASS  anonymous wishlist SELECT returns no rows (RLS ownership)');

const write = await supabase
  .from('wishlists')
  .insert({ user_id: randomUUID(), product_id: randomUUID() });
assert.ok(write.error, 'anonymous wishlist INSERT was accepted');
console.log(
  `PASS  anonymous wishlist INSERT rejected (HTTP ${write.status}, code ${write.error.code ?? 'n/a'})`
);

const publicCatalogue = await supabase.from('products').select('id').eq('is_active', true);
assert.equal(publicCatalogue.error, null, 'public catalogue SELECT failed');
assert.ok(publicCatalogue.data.length > 0, 'public catalogue is unexpectedly empty');
console.log(`PASS  public catalogue still readable (${publicCatalogue.data.length} active products)`);
