/**
 * FurniVision AI — Priority 2 authenticated security tests.
 *
 * Credentials are read ONLY from environment variables. Nothing is written to
 * disk, logged, or sent anywhere except the configured Supabase project.
 *
 * See scripts/phase2-security-tests.md for account setup and usage.
 */
import fs from 'fs';

// --- configuration (anon key is public; account secrets come from env only) ---
const envFile = new URL('../.env', import.meta.url);
let envUrl = process.env.P2_SUPABASE_URL;
let envKey = process.env.P2_SUPABASE_ANON_KEY;
if ((!envUrl || !envKey) && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  const pick = (prefix) => lines.find((x) => x.startsWith(prefix))?.split('=').slice(1).join('=').trim();
  envUrl ||= pick('VITE_SUPABASE_URL=');
  envKey ||= pick('VITE_SUPABASE_ANON_KEY=');
}
const BASE_URL = (envUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = envKey || '';
const PHASE = process.env.P2_PHASE === 'after' ? 'after' : 'before';

const CUSTOMER = { email: process.env.P2_CUSTOMER_EMAIL, password: process.env.P2_CUSTOMER_PASSWORD };
const UNVERIFIED = {
  email: process.env.P2_UNVERIFIED_EMAIL,
  password: process.env.P2_UNVERIFIED_PASSWORD,
  mfrId: process.env.P2_UNVERIFIED_MFR_ID,
};
const VERIFIED = {
  email: process.env.P2_VERIFIED_EMAIL,
  password: process.env.P2_VERIFIED_PASSWORD,
  mfrId: process.env.P2_VERIFIED_MFR_ID,
};
const CATEGORY_ID = process.env.P2_CATEGORY_ID;
const OTHER_PRODUCT_ID = process.env.P2_OTHER_PRODUCT_ID;
const ENQUIRY_ID = process.env.P2_ENQUIRY_ID;

let passes = 0;
let failures = 0;
let blockedCount = 0;

const record = (name, ok, detail = '') => {
  if (ok) passes += 1;
  else failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
};
const skip = (name, why) => {
  blockedCount += 1;
  console.log(`BLOCKED  ${name} :: ${why}`);
};
const present = (a) => Boolean(a.email && a.password);
const forbidden = (status) => status === 400 || status === 401 || status === 403;

async function request(path, { token, method = 'GET', body, prefer } = {}) {
  const headers = { apikey: KEY };
  if (token) headers.Authorization = `Bearer ${token}`;
  if (body !== undefined) headers['Content-Type'] = 'application/json';
  if (prefer) headers.Prefer = prefer;
  const res = await fetch(BASE_URL + path, {
    method,
    headers,
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  const text = await res.text();
  let json = null;
  try { json = JSON.parse(text); } catch { /* non-JSON response */ }
  return { status: res.status, json, text };
}

async function rpc(session, fn) {
  const res = await request('/rest/v1/rpc/' + fn, { token: session.token, method: 'POST', body: {} });
  // PostgREST returns composite results as an object; normalise a one-row array
  // as a defensive measure so role assertions cannot fail on shape differences.
  if (fn.startsWith('get_my_') && Array.isArray(res.json) && res.json.length === 1) {
    res.json = res.json[0];
  }
  return res;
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

function productPayload(mfrId, name, isActive) {
  return {
    manufacturer_id: mfrId,
    category_id: CATEGORY_ID,
    name,
    description: 'Priority 2 security test',
    price: 1,
    image_url: 'https://images.unsplash.com/photo-1493663284031-b7e3aefcae8e?w=100',
    city: 'Saharanpur',
    is_active: isActive,
  };
}

async function main() {
  if (!BASE_URL || !KEY) {
    console.log('BLOCKED  all tests :: configure P2_SUPABASE_URL and P2_SUPABASE_ANON_KEY');
    process.exit(1);
  }
  console.log(`PHASE  ${PHASE}`);

  // ---------------- customer: auth lifecycle + role protection ----------------
  console.log('--- customer session lifecycle and role protection ---');
  const customer = await signIn(CUSTOMER, 'customer');
  if (customer) {
    const who = await request('/auth/v1/user', { token: customer.token });
    record('customer session refresh (GET /auth/v1/user)', who.status === 200, 'HTTP ' + who.status);

    const out = await request('/auth/v1/logout', { token: customer.token, method: 'POST' });
    const after = await request('/auth/v1/user', { token: customer.token });
    record(
      'customer logout invalidates token',
      (out.status === 200 || out.status === 204) && forbidden(after.status),
      'HTTP ' + out.status + '/' + after.status
    );
    const again = await signIn(CUSTOMER, 'customer re-login');
    if (again) {
      const patch = await request(`/rest/v1/profiles?id=eq.${again.id}`, {
        token: again.token,
        method: 'PATCH',
        body: { role: 'manufacturer' },
        prefer: 'return=representation',
      });
      record('customer cannot PATCH profiles.role', forbidden(patch.status), 'HTTP ' + patch.status);

      const meta = await request('/auth/v1/user', {
        token: again.token,
        method: 'PATCH',
        body: { data: { role: 'manufacturer', is_admin: true } },
      });
      const prof = await rpc(again, 'get_my_profile');
      record(
        'user_metadata cannot grant manufacturer/admin role',
        (meta.status === 200 || meta.status === 204) && prof.json?.role === 'customer',
        'effective role=' + (prof.json?.role ?? 'unknown')
      );
    }
  }

  // ---------------- workshop targeted by the admin verification step ----------
  console.log(`--- test workshop (phase=${PHASE}) ---`);
  const target = await signIn(UNVERIFIED, 'verification-target workshop');
  if (target) {
    const prof = await rpc(target, 'get_my_profile');
    const mfr = await rpc(target, 'get_my_manufacturer');
    const mfrRow = Array.isArray(mfr.json) ? mfr.json[0] : mfr.json;

    if (PHASE === 'before') {
      record('target workshop starts unverified', mfrRow?.is_verified === false, 'is_verified=' + mfrRow?.is_verified);
      record('target effective role is not manufacturer', prof.json?.role !== 'manufacturer', 'role=' + (prof.json?.role ?? 'unknown'));
    } else {
      record('admin verification sets is_verified=true', mfrRow?.is_verified === true, 'is_verified=' + mfrRow?.is_verified);
      record('admin verification derives manufacturer role', prof.json?.role === 'manufacturer', 'role=' + (prof.json?.role ?? 'unknown'));
    }

    if (!UNVERIFIED.mfrId) {
      skip('target draft/publish tests', 'P2_UNVERIFIED_MFR_ID not supplied');
    } else if (!CATEGORY_ID) {
      skip('target draft/publish tests', 'P2_CATEGORY_ID not supplied');
    } else {
      const draft = await request('/rest/v1/products?select=id', {
        token: target.token,
        method: 'POST',
        body: productPayload(UNVERIFIED.mfrId, 'P2 automated draft', false),
        prefer: 'return=representation',
      });
      record('owner can create inactive draft', draft.status === 201, 'HTTP ' + draft.status);

      const publish = await request('/rest/v1/products?select=id', {
        token: target.token,
        method: 'POST',
        body: productPayload(UNVERIFIED.mfrId, 'P2 automated publish attempt', true),
        prefer: 'return=representation',
      });
      if (PHASE === 'before') {
        record('unverified cannot publish', forbidden(publish.status), 'HTTP ' + publish.status);
      } else {
        record('verified (formerly unverified) can publish', publish.status === 201, 'HTTP ' + publish.status);
      }
    }

    if (OTHER_PRODUCT_ID) {
      const edit = await request(`/rest/v1/products?id=eq.${OTHER_PRODUCT_ID}&select=id`, {
        token: target.token,
        method: 'PATCH',
        body: { price: 1 },
        prefer: 'return=representation',
      });
      const noRows = edit.status === 200 && Array.isArray(edit.json) && edit.json.length === 0;
      record('cannot edit another manufacturer product', forbidden(edit.status) || noRows, 'HTTP ' + edit.status);
    } else {
      skip('cross-manufacturer product edit', 'P2_OTHER_PRODUCT_ID not supplied');
    }

    if (UNVERIFIED.mfrId) {
      const own = await request(`/rest/v1/manufacturers?id=eq.${UNVERIFIED.mfrId}&select=id`, {
        token: target.token,
        method: 'PATCH',
        body: { user_id: '00000000-0000-4000-8000-000000000000' },
        prefer: 'return=representation',
      });
      record('manufacturer ownership cannot be changed', forbidden(own.status), 'HTTP ' + own.status);
    } else {
      skip('manufacturer ownership change', 'P2_UNVERIFIED_MFR_ID not supplied');
    }
  }

  // ---------------- pre-verified manufacturer ----------------------------------
  console.log('--- pre-verified manufacturer ---');
  const verified = await signIn(VERIFIED, 'pre-verified manufacturer');
  if (verified) {
    const prof = await rpc(verified, 'get_my_profile');
    record('pre-verified manufacturer role is manufacturer', prof.json?.role === 'manufacturer', 'role=' + (prof.json?.role ?? 'unknown'));

    if (VERIFIED.mfrId && CATEGORY_ID) {
      const pub = await request('/rest/v1/products?select=id', {
        token: verified.token,
        method: 'POST',
        body: productPayload(VERIFIED.mfrId, 'P2 automated published product', true),
        prefer: 'return=representation',
      });
      record('verified manufacturer can publish own product', pub.status === 201, 'HTTP ' + pub.status);
    } else {
      skip('verified publish test', 'P2_VERIFIED_MFR_ID / P2_CATEGORY_ID not supplied');
    }

    if (VERIFIED.mfrId) {
      const selfVerify = await request(`/rest/v1/manufacturers?id=eq.${VERIFIED.mfrId}&select=id`, {
        token: verified.token,
        method: 'PATCH',
        body: { is_verified: false },
        prefer: 'return=representation',
      });
      record('manufacturer cannot self-modify is_verified', forbidden(selfVerify.status), 'HTTP ' + selfVerify.status);
    } else {
      skip('self-verification change', 'P2_VERIFIED_MFR_ID not supplied');
    }

    // Requires the enquiry UPDATE column-grant migration to be applied.
    if (ENQUIRY_ID) {
      const bad = await request(`/rest/v1/enquiries?id=eq.${ENQUIRY_ID}&select=id`, {
        token: verified.token,
        method: 'PATCH',
        body: { message: 'P2 tamper attempt' },
        prefer: 'return=representation',
      });
      record('manufacturer cannot change enquiry message', forbidden(bad.status), 'HTTP ' + bad.status);
      const good = await request(`/rest/v1/enquiries?id=eq.${ENQUIRY_ID}&select=id`, {
        token: verified.token,
        method: 'PATCH',
        body: { status: 'in_progress' },
        prefer: 'return=representation',
      });
      record('manufacturer can still update enquiry status', good.status === 200 && Array.isArray(good.json) && good.json.length === 1, 'HTTP ' + good.status);
    } else {
      skip('enquiry UPDATE column restriction', 'P2_ENQUIRY_ID not supplied');
    }
  }

  // ---------------- storage ownership ------------------------------------------
  console.log('--- storage ownership ---');
  if (!target || !VERIFIED.mfrId || !UNVERIFIED.mfrId) {
    skip('storage ownership tests', 'need target session and both P2_*_MFR_ID values');
  } else {
    const png = Uint8Array.from(
      atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
      (c) => c.charCodeAt(0)
    );
    const ownPath = `product-images/${UNVERIFIED.mfrId}/p2-test.png`;
    const otherPath = `product-images/${VERIFIED.mfrId}/p2-test.png`;

    const put = async (path) => {
      const res = await fetch(`${BASE_URL}/storage/v1/object/${path}`, {
        method: 'POST',
        headers: { apikey: KEY, Authorization: `Bearer ${target.token}`, 'Content-Type': 'image/png' },
        body: png,
      });
      return res.status;
    };
    const del = async (path, token) => {
      const res = await fetch(`${BASE_URL}/storage/v1/object/${path}`, {
        method: 'DELETE',
        headers: { apikey: KEY, Authorization: `Bearer ${token}` },
      });
      return res.status;
    };

    const ownUpload = await put(ownPath);
    record('owner can upload to own folder', ownUpload === 200 || ownUpload === 201, 'HTTP ' + ownUpload);
    const otherUpload = await put(otherPath);
    record('cannot upload into another workshop folder', forbidden(otherUpload), 'HTTP ' + otherUpload);
    const anonDelete = await del(ownPath, KEY);
    record('anonymous cannot delete owner upload', forbidden(anonDelete), 'HTTP ' + anonDelete);

    if (ownUpload === 200 || ownUpload === 201) {
      const ownerDelete = await del(ownPath, target.token);
      record('owner can delete own upload', ownerDelete === 200 || ownerDelete === 204, 'HTTP ' + ownerDelete);
      if (ownerDelete !== 200 && ownerDelete !== 204) {
        console.log(`INFO  cleanup of test upload ${ownPath} may be required manually`);
      }
    }
  }

  console.log(`\nSUMMARY: ${passes} PASS, ${failures} FAIL, ${blockedCount} BLOCKED`);
  if (failures > 0) process.exitCode = 1;
}

main().catch((err) => {
  console.error('Test harness error: ' + (err instanceof Error ? err.message : String(err)));
  process.exitCode = 1;
});
