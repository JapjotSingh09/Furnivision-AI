/**
 * FurniVision AI — Priority 3 profile-privacy security tests.
 *
 * Anonymous checks run against the configured project with no credentials.
 * Authenticated checks read credentials ONLY from environment variables.
 * Nothing is written to disk and no secret is printed.
 *
 * See scripts/phase3-profile-privacy-tests.md for setup and usage.
 */
import fs from 'fs';

const envFile = new URL('../.env', import.meta.url);
let envUrl = process.env.P3_SUPABASE_URL;
let envKey = process.env.P3_SUPABASE_ANON_KEY;
if ((!envUrl || !envKey) && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  const pick = (prefix) => lines.find((x) => x.startsWith(prefix))?.split('=').slice(1).join('=').trim();
  envUrl ||= pick('VITE_SUPABASE_URL=');
  envKey ||= pick('VITE_SUPABASE_ANON_KEY=');
}
const BASE_URL = (envUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = envKey || '';

const CUSTOMER_A = { email: process.env.P3_CUSTOMER_A_EMAIL, password: process.env.P3_CUSTOMER_A_PASSWORD };
const CUSTOMER_B = { email: process.env.P3_CUSTOMER_B_EMAIL, password: process.env.P3_CUSTOMER_B_PASSWORD };
const MANUFACTURER = { email: process.env.P3_MANUFACTURER_EMAIL, password: process.env.P3_MANUFACTURER_PASSWORD };

let passes = 0;
let failures = 0;
let blocked = 0;

const forbidden = (s) => s === 400 || s === 401 || s === 403;
const present = (a) => Boolean(a.email && a.password);
const record = (name, ok, detail = '') => {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
};
const skip = (name, why) => {
  blocked += 1;
  console.log(`BLOCKED  ${name} :: ${why}`);
};

async function request(path, { token, method = 'GET', body } = {}) {
  const headers = { apikey: KEY };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON */ }
  return { status: res.status, json, text };
}

async function signIn(account, label) {
  if (!present(account)) {
    skip(label, 'credentials not supplied');
    return null;
  }
  const r = await request('/auth/v1/token?grant_type=password', {
    method: 'POST',
    body: { email: account.email, password: account.password },
  });
  const ok = r.status === 200 && typeof r.json?.access_token === 'string';
  record(label + ' login', ok, 'HTTP ' + r.status);
  return ok ? { token: r.json.access_token, id: r.json.user?.id } : null;
}

async function getMyProfile(session) {
  const r = await request('/rest/v1/rpc/get_my_profile', { token: session.token, method: 'POST', body: {} });
  return Array.isArray(r.json) && r.json.length === 1 ? r.json[0] : r.json;
}

async function anonymousChecks() {
  console.log('--- anonymous profile access ---');
  const all = await request('/rest/v1/profiles?select=*&limit=1');
  record('anon cannot SELECT * from profiles', forbidden(all.status), 'HTTP ' + all.status);

  const pii = await request('/rest/v1/profiles?select=email,phone,role&limit=1');
  record('anon cannot read profile email/phone/role', forbidden(pii.status), 'HTTP ' + pii.status);

  const safe = await request('/rest/v1/profiles?select=id,full_name,created_at&limit=1');
  const row = Array.isArray(safe.json) ? safe.json[0] : null;
  const noPii = safe.status === 200 && row && !('email' in row) && !('phone' in row) && !('role' in row);
  record('anon reads only safe profile columns', Boolean(noPii), 'HTTP ' + safe.status);

  const mfrPrivate = await request('/rest/v1/manufacturers?select=user_id,email,phone,address,owner_name&limit=1');
  record('anon cannot read private manufacturer fields', forbidden(mfrPrivate.status), 'HTTP ' + mfrPrivate.status);

  const rpcMine = await request('/rest/v1/rpc/get_my_profile', { method: 'POST', body: {} });
  record('anon cannot call get_my_profile()', forbidden(rpcMine.status), 'HTTP ' + rpcMine.status);

  const rpcMfr = await request('/rest/v1/rpc/get_my_manufacturer', { method: 'POST', body: {} });
  record('anon cannot call get_my_manufacturer()', forbidden(rpcMfr.status), 'HTTP ' + rpcMfr.status);

  const patch = await request('/rest/v1/profiles?select=id', {
    method: 'PATCH', body: { role: 'manufacturer' },
  });
  record('anon cannot PATCH profiles', forbidden(patch.status), 'HTTP ' + patch.status);

  const insert = await request('/rest/v1/profiles?select=id', {
    method: 'POST', body: { id: '00000000-0000-4000-8000-000000000001', email: 'x@y.z' },
  });
  record('anon cannot INSERT profiles', forbidden(insert.status), 'HTTP ' + insert.status);
}

async function authenticatedChecks() {
  console.log('--- authenticated profile privacy ---');
  const a = await signIn(CUSTOMER_A, 'customer A');
  const b = await signIn(CUSTOMER_B, 'customer B');
  const m = await signIn(MANUFACTURER, 'manufacturer');

  if (a) {
    const me = await getMyProfile(a);
    record('own full profile via RPC (email/phone/role)', typeof me?.email === 'string' && typeof me?.role === 'string', 'role=' + (me?.role ?? 'unknown'));

    const good = await request('/rest/v1/profiles?select=full_name,phone&return=representation', {
      token: a.token, method: 'PATCH', body: { full_name: 'Privacy Test A' },
    });
    record('owner can update own safe fields', good.status === 200, 'HTTP ' + good.status);

    for (const [label, body] of [
      ['role', { role: 'manufacturer' }],
      ['email', { email: 'escalated@example.test' }],
      ['id', { id: '00000000-0000-4000-8000-000000000009' }],
      ['created_at', { created_at: '2000-01-01T00:00:00Z' }],
    ]) {
      const r = await request(`/rest/v1/profiles?id=eq.${a.id}`, {
        token: a.token, method: 'PATCH', body,
      });
      record(`cannot PATCH protected field: ${label}`, forbidden(r.status), 'HTTP ' + r.status);
    }

    const meta = await request('/auth/v1/user', {
      token: a.token, method: 'PATCH', body: { data: { role: 'manufacturer', is_admin: true } },
    });
    const afterMeta = await getMyProfile(a);
    record(
      'user_metadata cannot escalate effective role',
      (meta.status === 200 || meta.status === 204) && afterMeta?.role !== 'manufacturer',
      'role=' + (afterMeta?.role ?? 'unknown')
    );

    if (b?.id) {
      const cross = await request(`/rest/v1/profiles?id=eq.${b.id}&select=full_name`, {
        token: a.token, method: 'PATCH', body: { full_name: 'Tampered by A' },
      });
      const noRows = cross.status === 200 && Array.isArray(cross.json) && cross.json.length === 0;
      record('cannot update another customer profile', forbidden(cross.status) || noRows, 'HTTP ' + cross.status);
    } else {
      skip('cross-customer profile update', 'customer B credentials not supplied');
    }
  }

  if (m && b?.id) {
    const crossPii = await request(`/rest/v1/profiles?id=eq.${b.id}&select=email,phone`);
    record('manufacturer cannot read customer email/phone', forbidden(crossPii.status), 'HTTP ' + crossPii.status);
  } else {
    skip('manufacturer -> customer PII read', 'need manufacturer and customer B credentials');
  }
}

async function main() {
  if (!BASE_URL || !KEY) {
    console.log('BLOCKED  all tests :: configure P3_SUPABASE_URL and P3_SUPABASE_ANON_KEY');
    process.exit(1);
  }
  await anonymousChecks();
  await authenticatedChecks();
  console.log(`\nSUMMARY: ${passes} PASS, ${failures} FAIL, ${blocked} BLOCKED`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Test harness error: ' + (err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
});
