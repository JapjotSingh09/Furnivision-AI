/**
 * FurniVision AI — Priority 4 manufacturer-verification security tests.
 *
 * Anonymous checks run with the public anon key; authenticated checks read
 * credentials from environment variables only. No secret is logged or stored.
 * See scripts/phase4-verification-security-tests.md.
 */
import fs from 'fs';

const envFile = new URL('../.env', import.meta.url);
let envUrl = process.env.P4_SUPABASE_URL;
let envKey = process.env.P4_SUPABASE_ANON_KEY;
if ((!envUrl || !envKey) && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  const pick = (prefix) => lines.find((x) => x.startsWith(prefix))?.split('=').slice(1).join('=').trim();
  envUrl ||= pick('VITE_SUPABASE_URL=');
  envKey ||= pick('VITE_SUPABASE_ANON_KEY=');
}
const BASE_URL = (envUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = envKey || '';

const CUSTOMER = { email: process.env.P4_CUSTOMER_EMAIL, password: process.env.P4_CUSTOMER_PASSWORD };
const UNVERIFIED = {
  email: process.env.P4_UNVERIFIED_EMAIL,
  password: process.env.P4_UNVERIFIED_PASSWORD,
  mfrId: process.env.P4_UNVERIFIED_MFR_ID,
};
const VERIFIED = {
  email: process.env.P4_VERIFIED_EMAIL,
  password: process.env.P4_VERIFIED_PASSWORD,
  mfrId: process.env.P4_VERIFIED_MFR_ID,
};
const CATEGORY_ID = process.env.P4_CATEGORY_ID;
const UNVERIFIED_ENQUIRY_ID = process.env.P4_UNVERIFIED_ENQUIRY_ID;

let passes = 0, failures = 0, blocked = 0;
const forbidden = (s) => s === 400 || s === 401 || s === 403;
const present = (a) => Boolean(a.email && a.password);
const record = (name, ok, detail = '') => {
  if (ok) passes += 1; else failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
};
const skip = (name, why) => { blocked += 1; console.log(`BLOCKED  ${name} :: ${why}`); };

async function request(path, { token, method = 'GET', body } = {}) {
  const headers = { apikey: KEY };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  const res = await fetch(BASE_URL + path, { method, headers, body: body === undefined ? undefined : JSON.stringify(body) });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON */ }
  return { status: res.status, json, text };
}

async function signIn(account, label) {
  if (!present(account)) { skip(label, 'credentials not supplied'); return null; }
  const r = await request('/auth/v1/token?grant_type=password', {
    method: 'POST', body: { email: account.email, password: account.password },
  });
  const ok = r.status === 200 && typeof r.json?.access_token === 'string';
  record(label + ' login', ok, 'HTTP ' + r.status);
  return ok ? { token: r.json.access_token, id: r.json.user?.id } : null;
}

async function getMyManufacturer(session) {
  const r = await request('/rest/v1/rpc/get_my_manufacturer', { token: session.token, method: 'POST', body: {} });
  return Array.isArray(r.json) && r.json.length === 1 ? r.json[0] : r.json;
}

async function anonymousChecks() {
  console.log('--- anonymous manufacturer checks ---');
  const list = await request('/rest/v1/manufacturers?select=id,business_name,is_verified');
  const rows = Array.isArray(list.json) ? list.json : [];
  record('public sees only verified workshops',
    list.status === 200 && rows.length > 0 && rows.every((r) => r.is_verified === true),
    'rows=' + rows.length);

  const ins = await request('/rest/v1/manufacturers?select=id', {
    method: 'POST',
    body: { user_id: '00000000-0000-4000-8000-000000000001', business_name: 'Anon Forge', city: 'X', specialization: 'Y', is_verified: false },
  });
  record('anon cannot register a workshop', forbidden(ins.status), 'HTTP ' + ins.status);

  const upd = await request('/rest/v1/manufacturers?id=eq.00000000-0000-4000-8000-000000000001', {
    method: 'PATCH', body: { is_verified: true },
  });
  record('anon cannot approve a workshop', forbidden(upd.status), 'HTTP ' + upd.status);
}

async function authenticatedChecks() {
  console.log('--- authenticated verification checks ---');
  const customer = await signIn(CUSTOMER, 'customer');
  const unverified = await signIn(UNVERIFIED, 'unverified workshop');
  const verified = await signIn(VERIFIED, 'verified workshop');

  if (!unverified && !verified && !customer) return;

  // Any client attempting to approve a workshop must be rejected.
  const targetId = UNVERIFIED.mfrId || VERIFIED.mfrId;
  if (targetId && customer) {
    const r = await request(`/rest/v1/manufacturers?id=eq.${targetId}&select=id`, {
      token: customer.token, method: 'PATCH', body: { is_verified: true },
    });
    const noRows = r.status === 200 && Array.isArray(r.json) && r.json.length === 0;
    record('customer cannot approve a workshop', forbidden(r.status) || noRows, 'HTTP ' + r.status);
  } else {
    skip('customer approval attempt', 'customer credentials / manufacturer id missing');
  }

  if (unverified) {
    const mine = await getMyManufacturer(unverified);
    record('unverified workshop starts unverified', mine?.is_verified === false, 'is_verified=' + mine?.is_verified);

    if (UNVERIFIED.mfrId) {
      for (const [label, body] of [
        ['self-verify', { is_verified: true }],
        ['ownership transfer', { user_id: '00000000-0000-4000-8000-000000000009' }],
      ]) {
        const r = await request(`/rest/v1/manufacturers?id=eq.${UNVERIFIED.mfrId}&select=id`, {
          token: unverified.token, method: 'PATCH', body,
        });
        const noRows = r.status === 200 && Array.isArray(r.json) && r.json.length === 0;
        record(`unverified cannot ${label}`, forbidden(r.status) || noRows, 'HTTP ' + r.status);
      }

      const safe = await request(`/rest/v1/manufacturers?id=eq.${UNVERIFIED.mfrId}&select=id`, {
        token: unverified.token, method: 'PATCH', body: { business_name: 'P4 Test Workshop' },
      });
      record('unverified can still edit own business details', safe.status === 200, 'HTTP ' + safe.status);

      if (CATEGORY_ID) {
        const pub = await request('/rest/v1/products?select=id', {
          token: unverified.token, method: 'POST',
          body: {
            manufacturer_id: UNVERIFIED.mfrId, category_id: CATEGORY_ID, name: 'P4 publish attempt',
            price: 1, image_url: 'https://example.test/x.png', city: 'Saharanpur', is_active: true,
          },
        });
        record('unverified cannot publish a live product', forbidden(pub.status), 'HTTP ' + pub.status);
      } else {
        skip('unverified publish attempt', 'P4_CATEGORY_ID not supplied');
      }
    } else {
      skip('unverified workshop tests', 'P4_UNVERIFIED_MFR_ID not supplied');
    }

    if (UNVERIFIED_ENQUIRY_ID) {
      const enc = await request(`/rest/v1/enquiries?id=eq.${UNVERIFIED_ENQUIRY_ID}&select=id`, {
        token: unverified.token,
      });
      const noRows = enc.status === 200 && Array.isArray(enc.json) && enc.json.length === 0;
      record('unverified workshop cannot read customer enquiries', forbidden(enc.status) || noRows, 'HTTP ' + enc.status);
    } else {
      skip('unverified enquiry access', 'P4_UNVERIFIED_ENQUIRY_ID not supplied (optional)');
    }
  }

  if (verified) {
    const mine = await getMyManufacturer(verified);
    record('verified workshop is verified', mine?.is_verified === true, 'is_verified=' + mine?.is_verified);

    if (VERIFIED.mfrId) {
      const self = await request(`/rest/v1/manufacturers?id=eq.${VERIFIED.mfrId}&select=id`, {
        token: verified.token, method: 'PATCH', body: { is_verified: false },
      });
      const noRows = self.status === 200 && Array.isArray(self.json) && self.json.length === 0;
      record('verified cannot self-revoke verification', forbidden(self.status) || noRows, 'HTTP ' + self.status);
    } else {
      skip('verified self-revoke test', 'P4_VERIFIED_MFR_ID not supplied');
    }
  }
}

async function main() {
  if (!BASE_URL || !KEY) {
    console.log('BLOCKED  all tests :: configure P4_SUPABASE_URL and P4_SUPABASE_ANON_KEY');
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
