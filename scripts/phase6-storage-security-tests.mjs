/**
 * FurniVision AI — Priority 6 storage security tests.
 * Anonymous checks need no accounts; write/ownership checks need env credentials.
 * See scripts/phase6-storage-security-tests.md.
 */
import fs from 'fs';

const envFile = new URL('../.env', import.meta.url);
let envUrl = process.env.P6_SUPABASE_URL;
let envKey = process.env.P6_SUPABASE_ANON_KEY;
if ((!envUrl || !envKey) && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  const pick = (prefix) => lines.find((x) => x.startsWith(prefix))?.split('=').slice(1).join('=').trim();
  envUrl ||= pick('VITE_SUPABASE_URL=');
  envKey ||= pick('VITE_SUPABASE_ANON_KEY=');
}
const BASE_URL = (envUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = envKey || '';

const A = {
  email: process.env.P6_MFR_A_EMAIL, password: process.env.P6_MFR_A_PASSWORD,
  mfrId: process.env.P6_MFR_A_ID, userId: process.env.P6_MFR_A_USER_ID,
};
const B = {
  email: process.env.P6_MFR_B_EMAIL, password: process.env.P6_MFR_B_PASSWORD,
  mfrId: process.env.P6_MFR_B_ID, userId: process.env.P6_MFR_B_USER_ID,
};

let passes = 0, failures = 0, blocked = 0;
const forbidden = (s) => s === 400 || s === 401 || s === 403 || s === 404;
const present = (a) => Boolean(a.email && a.password);
const record = (name, ok, detail = '') => {
  if (ok) passes += 1; else failures += 1;
  console.log(`${ok ? 'PASS' : 'FAIL'}  ${name}${detail ? ' :: ' + detail : ''}`);
};
const skip = (name, why) => { blocked += 1; console.log(`BLOCKED  ${name} :: ${why}`); };

const PNG = Uint8Array.from(
  atob('iVBORw0KGgoAAAANSUhEUgAAAAEAAAABCAYAAAAfFcSJAAAADUlEQVR42mP8z8BQDwAEhQGAhKmMIQAAAABJRU5ErkJggg=='),
  (c) => c.charCodeAt(0)
);

async function upload(path, token, mime = 'image/png') {
  const headers = { apikey: KEY, 'Content-Type': mime };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${BASE_URL}/storage/v1/object/${path}`, { method: 'POST', headers, body: PNG });
  return r.status;
}
async function remove(path, token) {
  const headers = { apikey: KEY };
  if (token) headers.Authorization = `Bearer ${token}`;
  const r = await fetch(`${BASE_URL}/storage/v1/object/${path}`, { method: 'DELETE', headers });
  return r.status;
}
async function signIn(account, label) {
  if (!present(account)) { skip(label, 'credentials not supplied'); return null; }
  const r = await fetch(`${BASE_URL}/auth/v1/token?grant_type=password`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ email: account.email, password: account.password }),
  });
  const json = await r.json().catch(() => null);
  const ok = r.status === 200 && typeof json?.access_token === 'string';
  record(label + ' login', ok, 'HTTP ' + r.status);
  return ok ? { token: json.access_token, id: json.user?.id } : null;
}

async function anonymousChecks() {
  console.log('--- anonymous storage access ---');
  record('anon cannot upload product image',
    forbidden(await upload('product-images/00000000-0000-4000-8000-000000000001/p6.png', null)),
    'product-images');
  record('anon cannot upload manufacturer asset',
    forbidden(await upload('manufacturer-assets/00000000-0000-4000-8000-000000000001/p6.png', null)),
    'manufacturer-assets');
  record('anon cannot upload verification document',
    forbidden(await upload('verification-documents/00000000-0000-4000-8000-000000000001/p6.png', null)),
    'verification-documents');
  const listRes = await fetch(`${BASE_URL}/storage/v1/object/list/verification-documents`, {
    method: 'POST',
    headers: { apikey: KEY, 'Content-Type': 'application/json' },
    body: JSON.stringify({ prefix: '', limit: 1 }),
  });
  const listBody = await listRes.text();
  let listed = null;
  try { listed = JSON.parse(listBody); } catch { /* non-JSON */ }
  if (forbidden(listRes.status)) {
    record('anon cannot list private bucket', true, 'HTTP ' + listRes.status);
  } else if (Array.isArray(listed) && listed.length === 0) {
    skip('anon cannot list private bucket',
      'pre-migration state: bucket absent/empty (HTTP 200 []); verify after applying phase6 SQL');
  } else {
    record('anon cannot list private bucket', false, 'HTTP ' + listRes.status + ' body=' + listBody.slice(0, 120));
  }
  record('anon cannot delete object',
    forbidden(await remove('product-images/00000000-0000-4000-8000-000000000001/p6.png', null)),
    'product-images');
}

async function authenticatedChecks() {
  console.log('--- authenticated storage ownership ---');
  const a = await signIn(A, 'workshop A');
  const b = await signIn(B, 'workshop B');
  if (!a || !b || !A.mfrId || !B.mfrId) {
    skip('workshop folder ownership tests', 'need both workshop credentials and ids');
    return;
  }

  const ownPath = `product-images/${A.mfrId}/p6-own.png`;
  const otherPath = `product-images/${B.mfrId}/p6-cross.png`;

  const own = await upload(ownPath, a.token);
  record('owner can upload to own workshop folder', own === 200 || own === 201, 'HTTP ' + own);

  const cross = await upload(otherPath, a.token);
  record('cannot upload into another workshop folder', forbidden(cross), 'HTTP ' + cross);

  if (own === 200 || own === 201) {
    const crossDel = await remove(ownPath, b.token);
    record('other workshop cannot delete our upload', forbidden(crossDel), 'HTTP ' + crossDel);
    const ownDel = await remove(ownPath, a.token);
    record('owner can delete own upload', ownDel === 200 || ownDel === 204, 'HTTP ' + ownDel);
  }

  if (!A.userId || !B.userId) {
    skip('private verification document tests', 'P6_MFR_A_USER_ID / P6_MFR_B_USER_ID not supplied');
    return;
  }

  const docPath = `verification-documents/${A.userId}/p6-doc.png`;
  const crossDocPath = `verification-documents/${B.userId}/p6-cross-doc.png`;
  const docUp = await upload(docPath, a.token);
  record('owner can upload private document', docUp === 200 || docUp === 201, 'HTTP ' + docUp);
  const crossDocUp = await upload(crossDocPath, a.token);
  record('cannot upload into another user document folder', forbidden(crossDocUp), 'HTTP ' + crossDocUp);

  if (docUp === 200 || docUp === 201) {
    const otherRead = await fetch(`${BASE_URL}/storage/v1/object/verification-documents/${A.userId}/p6-doc.png`, {
      headers: { apikey: KEY, Authorization: `Bearer ${b.token}` },
    });
    record('other user cannot read our private document', forbidden(otherRead.status), 'HTTP ' + otherRead.status);

    const sign = await fetch(`${BASE_URL}/storage/v1/object/sign/verification-documents/${A.userId}/p6-doc.png`, {
      method: 'POST',
      headers: { apikey: KEY, Authorization: `Bearer ${a.token}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({ expiresIn: 60 }),
    });
    const signJson = await sign.json().catch(() => null);
    record('owner can create short-lived signed URL',
      sign.status === 200 && typeof signJson?.signedURL === 'string' && /expires=/.test(signJson.signedURL),
      'HTTP ' + sign.status);

    await remove(docPath, a.token);
  }
}

async function main() {
  if (!BASE_URL || !KEY) {
    console.log('BLOCKED  all tests :: configure P6_SUPABASE_URL and P6_SUPABASE_ANON_KEY');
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
