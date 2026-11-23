/**
 * FurniVision AI — Priority 7 account-security regression tests.
 * Anonymous checks need no accounts. Destructive password changes are opt-in.
 * Credentials are read from environment variables only and never logged.
 * See scripts/phase7-account-security-tests.md.
 */
import fs from 'fs';

const envFile = new URL('../.env', import.meta.url);
let envUrl = process.env.P7_SUPABASE_URL;
let envKey = process.env.P7_SUPABASE_ANON_KEY;
if ((!envUrl || !envKey) && fs.existsSync(envFile)) {
  const lines = fs.readFileSync(envFile, 'utf8').split(/\r?\n/);
  const pick = (prefix) => lines.find((x) => x.startsWith(prefix))?.split('=').slice(1).join('=').trim();
  envUrl ||= pick('VITE_SUPABASE_URL=');
  envKey ||= pick('VITE_SUPABASE_ANON_KEY=');
}
const BASE_URL = (envUrl || '').replace(/\/rest\/v1\/?$/, '').replace(/\/+$/, '');
const KEY = envKey || '';
const ALLOW_PASSWORD_CHANGE = process.env.P7_ALLOW_PASSWORD_CHANGE === '1';

const USER = { email: process.env.P7_USER_EMAIL, password: process.env.P7_USER_PASSWORD };
const OTHER = { email: process.env.P7_OTHER_EMAIL, password: process.env.P7_OTHER_PASSWORD };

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

async function anonymousChecks() {
  console.log('--- anonymous / recovery enumeration ---');
  // This address is intentionally non-existent: no email should be sent.
  const probe = `p7-nonexistent-${Date.now()}@example.test`;
  const r = await request('/auth/v1/recover', { method: 'POST', body: { email: probe } });
  record('recover endpoint does not enumerate addresses',
    r.status === 200 || r.status === 204,
    'HTTP ' + r.status + ' body=' + r.text.slice(0, 80));

  const anonPatch = await request('/rest/v1/profiles?id=eq.00000000-0000-4000-8000-000000000001', {
    method: 'PATCH', body: { full_name: 'Anon' },
  });
  record('anon cannot edit a profile', forbidden(anonPatch.status), 'HTTP ' + anonPatch.status);

  const rpc = await request('/rest/v1/rpc/get_my_profile', { method: 'POST', body: {} });
  record('anon cannot read own profile RPC', forbidden(rpc.status), 'HTTP ' + rpc.status);
}

async function authenticatedChecks() {
  console.log('--- authenticated account security ---');
  const user = await signIn(USER, 'account user');

  if (user) {
    const me = await request('/rest/v1/rpc/get_my_profile', { token: user.token, method: 'POST', body: {} });
    const row = Array.isArray(me.json) && me.json.length === 1 ? me.json[0] : me.json;
    record('own profile includes email & role', typeof row?.email === 'string' && typeof row?.role === 'string', 'role=' + (row?.role ?? 'unknown'));

    const refresh = await request('/auth/v1/user', { token: user.token });
    record('session refresh works', refresh.status === 200, 'HTTP ' + refresh.status);

    const patch = await request(`/rest/v1/profiles?id=eq.${user.id}&select=full_name,phone`, {
      token: user.token, method: 'PATCH', body: { full_name: 'P7 Test User' },
    });
    record('owner can edit safe profile fields', patch.status === 200, 'HTTP ' + patch.status);

    for (const [label, body] of [
      ['role', { role: 'manufacturer' }],
      ['email', { email: 'escalated@example.test' }],
      ['id', { id: '00000000-0000-4000-8000-000000000009' }],
    ]) {
      const r = await request(`/rest/v1/profiles?id=eq.${user.id}`, { token: user.token, method: 'PATCH', body });
      record(`protected profile field (${label}) rejected`, forbidden(r.status), 'HTTP ' + r.status);
    }

    const logout = await request('/auth/v1/logout', { token: user.token, method: 'POST' });
    const after = await request('/auth/v1/user', { token: user.token });
    record('logout invalidates token', (logout.status === 200 || logout.status === 204) && forbidden(after.status),
      'HTTP ' + logout.status + '/' + after.status);

    if (!ALLOW_PASSWORD_CHANGE) {
      skip('authenticated password update', 'set P7_ALLOW_PASSWORD_CHANGE=1 to enable (mutates test account)');
    } else {
      const again = await signIn(USER, 'account user re-login');
      if (again) {
        // Use a distinct throwaway password; update the harness env afterwards.
        const next = process.env.P7_NEW_PASSWORD;
        if (!next) {
          skip('authenticated password update', 'P7_NEW_PASSWORD not supplied');
        } else {
          // GoTrue PUT /user is the endpoint used by auth.updateUser().
          const upd = await request('/auth/v1/user', {
            token: again.token, method: 'PUT', body: { password: next },
          });
          record('authenticated password update', upd.status === 200, 'HTTP ' + upd.status);
          record('new password can be used to sign in', Boolean(await (async () => {
            const r = await request('/auth/v1/token?grant_type=password', {
              method: 'POST', body: { email: USER.email, password: next },
            });
            return r.status === 200;
          })()), 'HTTP checked');
        }
      }
    }
  }

  if (present(OTHER)) {
    const other = await signIn(OTHER, 'second user');
    if (other && user) {
      const cross = await request(`/rest/v1/profiles?id=eq.${user.id}&select=phone`, {
        token: other.token, method: 'PATCH', body: { phone: 'tampered' },
      });
      const noRows = cross.status === 200 && Array.isArray(cross.json) && cross.json.length === 0;
      record('cannot edit another user profile', forbidden(cross.status) || noRows, 'HTTP ' + cross.status);
    }
  } else {
    skip('cross-user profile edit', 'P7_OTHER_EMAIL / P7_OTHER_PASSWORD not supplied');
  }

  skip('email-change confirmation flow', 'requires mailbox access to confirm the new address');
  skip('password-recovery link validity/expiry', 'requires mailbox access to a real recovery email');
}

async function main() {
  if (!BASE_URL || !KEY) {
    console.log('BLOCKED  all tests :: configure P7_SUPABASE_URL and P7_SUPABASE_ANON_KEY');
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
