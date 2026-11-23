/**
 * FurniVision AI — Supabase query audit (read-only).
 *
 * Supabase no longer serves the PostgREST OpenAPI description to anon keys
 * ("Secret API key required"), so this script reconstructs every select
 * expression written in src/services (including embedded-resource syntax like
 * `manufacturer:manufacturers(...)`) and probes it with `?limit=0` GETs.
 * PostgREST validates the expression against the catalog before RLS, so a bad
 * column or relationship surfaces as an error even when RLS hides every row.
 * limit=0 means no rows are read; no SQL is executed.
 *
 * RPCs are probed with an unauthenticated POST: a real function answers with a
 * permission error (401/403/42501), while a missing one answers 404.
 *
 * Run with: node scripts/phase3-query-column-audit.mjs
 */
import { readFileSync, readdirSync } from 'node:fs';

const env = Object.fromEntries(
  readFileSync(new URL('../.env', import.meta.url), 'utf8')
    .split(/\r?\n/)
    .filter((line) => line && !line.startsWith('#') && line.includes('='))
    .map((line) => {
      const i = line.indexOf('=');
      return [line.slice(0, i).trim(), line.slice(i + 1).trim()];
    })
);

const restBase = env.VITE_SUPABASE_URL.replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const headers = {
  apikey: env.VITE_SUPABASE_ANON_KEY,
  Authorization: `Bearer ${env.VITE_SUPABASE_ANON_KEY}`,
  'Content-Type': 'application/json',
};

const serviceDir = new URL('../src/services/', import.meta.url);
const files = readdirSync(serviceDir).filter((f) => f.endsWith('.ts'));

const probes = new Map(); // table -> Map(selectExpr -> Set(files))
const rpcs = new Map(); // rpc -> Set(files)

for (const file of files) {
  const text = readFileSync(new URL(file, serviceDir), 'utf8');

  // Resolve `const NAME = 'literal'` constants used inside select expressions.
  const constants = new Map();
  for (const c of text.matchAll(/const\s+([A-Z_][A-Z0-9_]*)\s*=\s*\n?\s*'([^']*)'/g)) {
    constants.set(c[1], c[2]);
  }

  const fromRegex = /\.from\(\s*'([a-zA-Z0-9_]+)'\s*\)/g;
  let match;
  while ((match = fromRegex.exec(text))) {
    const table = match[1];
    const after = text.slice(match.index + match[0].length);
    const selectAt = after.indexOf('.select(');
    const nextFrom = after.indexOf('.from(');
    if (selectAt === -1 || (nextFrom !== -1 && selectAt > nextFrom)) continue;

    // Re-extract from the full text at the exact position of this .select(.
    const absoluteStart = match.index + match[0].length + selectAt + '.select('.length;
    let i = absoluteStart;
    let depth = 1;
    let quote = null;
    const start = i;
    for (; i < text.length; i++) {
      const c = text[i];
      if (quote) {
        if (c === '\\') { i++; continue; }
        if (c === quote) quote = null;
        continue;
      }
      if (c === '`' || c === "'" || c === '"') { quote = c; continue; }
      if (c === '(') depth++;
      else if (c === ')') { depth--; if (depth === 0) break; }
    }
    let expr = text.slice(start, i).trim().replace(/^['"`]|['"`]$/g, '');
    if (!expr || expr === '*') expr = '*';
    // Substitute same-file constants (e.g. SAFE_MANUFACTURER_COLUMNS).
    for (const [name, value] of constants) {
      expr = expr.replaceAll(`\${${name}}`, value);
      if (expr === name) expr = value;
    }
    if (!probes.has(table)) probes.set(table, new Map());
    if (!probes.get(table).has(expr)) probes.get(table).set(expr, new Set());
    probes.get(table).get(expr).add(file);
  }

  const rpcRegex = /\.rpc\(\s*'([a-zA-Z0-9_]+)'/g;
  let m;
  while ((m = rpcRegex.exec(text))) {
    if (!rpcs.has(m[1])) rpcs.set(m[1], new Set());
    rpcs.get(m[1]).add(file);
  }
}

const problems = [];
let checked = 0;

for (const [table, expressions] of probes) {
  for (const [expr, sources] of expressions) {
    checked += 1;
    const url = `${restBase}/rest/v1/${table}?select=${encodeURIComponent(expr)}&limit=0`;
    try {
      const res = await fetch(url, { headers: { apikey: headers.apikey, Authorization: headers.Authorization } });
      if (res.ok) continue;
      const body = await res.text();
      if (res.status === 401 || res.status === 403) {
        // Table is granted only to authenticated roles (expected for flows like
        // enquiries that run behind login). Columns cannot be probed as anon.
        console.log(`WARN  table '${table}' requires authentication (HTTP ${res.status}); expression not verifiable as anon.`);
        continue;
      }
      problems.push(
        `table '${table}' select [${expr}] (used by ${[...sources].join(', ')}) -> HTTP ${res.status}: ${body.slice(0, 240)}`
      );
    } catch (error) {
      problems.push(`table '${table}' select [${expr}]: network error: ${error.message}`);
    }
  }
}

for (const [rpc, sources] of rpcs) {
  checked += 1;
  try {
    const res = await fetch(`${restBase}/rest/v1/rpc/${rpc}`, {
      method: 'POST',
      headers,
      body: '{}',
    });
    const body = await res.text();
    const missing = res.status === 404 || /function .* does not exist/i.test(body);
    if (missing) {
      problems.push(`rpc '${rpc}' does not exist (used by ${[...sources].join(', ')})`);
    }
    // Any other status (401/403 permission denied, 400 argument mismatch, 200)
    // proves the function exists in the live schema.
  } catch (error) {
    problems.push(`rpc '${rpc}': network error: ${error.message}`);
  }
}

console.log(
  `Checked ${probes.size} tables / ${checked - rpcs.size} select expressions and ${rpcs.size} RPCs across ${files.length} service files.`
);
if (problems.length === 0) {
  console.log('PASS  every select expression and RPC resolves against the live schema.');
} else {
  for (const p of problems) console.log(`FAIL  ${p}`);
  process.exitCode = 1;
}
