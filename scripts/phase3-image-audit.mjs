/**
 * FurniVision AI — image availability audit.
 *
 * Collects every remote image URL used by the application (source files +
 * live Supabase catalogue) and checks each one. Read-only; no SQL is executed.
 *
 * Run with: node scripts/phase3-image-audit.mjs
 */
import { readFileSync, existsSync } from 'node:fs';
import { createClient } from '@supabase/supabase-js';
import { resolveProductImage } from '../src/lib/productImage.ts';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    })
);

const found = new Map();

const register = (url, source) => {
  if (!url || !/^https?:\/\//.test(url)) return;
  if (!found.has(url)) found.set(url, new Set());
  found.get(url).add(source);
};

const sourceFiles = [
  'src/data/products.ts',
  'src/data/categories.ts',
  'src/data/manufacturers.ts',
  'src/types/index.ts',
  'src/components/Hero.tsx',
  'src/pages/Home.tsx',
  'src/services/manufacturerService.ts',
  'supabase/seed.sql',
];

for (const file of sourceFiles) {
  const text = readFileSync(new URL(`../${file}`, import.meta.url), 'utf8');
  for (const match of text.matchAll(/https?:\/\/images\.unsplash\.com\/[^\s'"`,)]+/g)) {
    register(match[0], file);
  }
}

const url = env.VITE_SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const supabase = createClient(url, env.VITE_SUPABASE_ANON_KEY);
const [products, categories, manufacturers] = await Promise.all([
  supabase.from('products').select('id,name,image_url'),
  supabase.from('categories').select('id,name,image_url'),
  supabase
    .from('manufacturers')
    .select('id,business_name,logo_url')
    .eq('is_verified', true),
]);

for (const [label, result, field, nameField] of [
  ['live products', products, 'image_url', 'name'],
  ['live categories', categories, 'image_url', 'name'],
  ['live manufacturers', manufacturers, 'logo_url', 'business_name'],
]) {
  if (result.error) {
    console.log(`WARN  ${label} query failed: ${result.error.message}`);
    continue;
  }
  for (const row of result.data || []) {
    const stored = row[field];
    const effective = resolveProductImage(stored);
    if (effective && effective !== stored) {
      console.log(`FIXED  ${label}: ${row[nameField]} (${row.id}) => ${effective}`);
    }
    register(effective, `${label}: ${row[nameField]} (${row.id})`);
  }
}

for (const asset of [
  'public/favicon.svg',
  'public/icons.svg',
  'public/images/wardrobe-fallback.jpg',
  'src/assets/hero.png',
]) {
  const path = new URL(`../${asset}`, import.meta.url);
  console.log(`${existsSync(path) ? 'PASS' : 'FAIL'}  local asset ${asset}`);
}

const check = async (imageUrl) => {
  try {
    let response = await fetch(imageUrl, {
      method: 'HEAD',
      signal: AbortSignal.timeout(12000),
    });
    if (response.status === 403 || response.status === 405) {
      response = await fetch(imageUrl, {
        headers: { Range: 'bytes=0-0' },
        signal: AbortSignal.timeout(12000),
      });
    }
    return { status: response.status, ok: response.ok };
  } catch (error) {
    return { status: 'NETWORK', ok: false, detail: error.message };
  }
};

const urls = [...found.keys()];
const results = [];
for (let i = 0; i < urls.length; i += 6) {
  const batch = urls.slice(i, i + 6);
  results.push(...(await Promise.all(batch.map(async (u) => [u, await check(u)]))));
}

let broken = 0;
for (const [imageUrl, result] of results) {
  if (!result.ok) broken += 1;
  const label = result.ok ? 'PASS' : 'FAIL';
  const sources = [...found.get(imageUrl)].join(' | ');
  console.log(`${label}  ${result.status}  ${imageUrl}\n        used by: ${sources}`);
}

console.log(`\nSummary: ${results.length - broken}/${results.length} remote images reachable, ${broken} broken.`);
if (broken > 0) process.exitCode = 1;
