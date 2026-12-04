// node --test tests/api-save.test.mjs
// Live round trip (optional): SAVE_SECRET=... SUPABASE_URL=... SUPABASE_ANON_KEY=... node --test tests/api-save.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { generateKeyPair, exportJWK, SignJWT, createLocalJWKSet } from 'jose';
import { createSaveHandler, supabaseRpc, limiter, MAX_BODY } from '../api/_save-core.js';

const APP = 'cmx8g2yzx020b0hjyrwff0enc';
const { privateKey, publicKey } = await generateKeyPair('ES256');
const other = await generateKeyPair('ES256');
const jwk = { ...(await exportJWK(publicKey)), kid: 'k1', alg: 'ES256', use: 'sig' };
const jwks = createLocalJWKSet({ keys: [jwk] });
const mint = (o = {}) => new SignJWT({ sid: 's1' }).setProtectedHeader({ alg: 'ES256', kid: o.kid ?? 'k1', typ: 'JWT' })
  .setIssuer(o.iss ?? 'privy.io').setAudience(o.aud ?? APP).setSubject(o.sub ?? 'did:privy:player1')
  .setIssuedAt(o.iat ?? Math.floor(Date.now() / 1000)).setExpirationTime(o.exp ?? '1h').sign(o.key ?? privateKey);

function memDb() {
  const rows = new Map(); const calls = [];
  const rpc = async (fn, a) => { calls.push([fn, a]);
    const r = rows.get(a.p_user_id);
    if (fn === 'get_save') return r ? { save: r.save, version: r.version, progress: r.progress, updated_at: r.at } : { save: null, version: 0 };
    if (!r) { rows.set(a.p_user_id, { save: a.p_save, version: 1, progress: a.p_progress, at: new Date().toISOString() }); return { status: 'ok', version: 1, updated_at: rows.get(a.p_user_id).at }; }
    if (r.version !== a.p_base_version) return { status: 'conflict', save: r.save, version: r.version, progress: r.progress, updated_at: r.at };
    Object.assign(r, { save: a.p_save, version: r.version + 1, progress: a.p_progress, at: new Date().toISOString() }); return { status: 'ok', version: r.version, updated_at: r.at };
  };
  return { rows, calls, rpc };
}
const req = (method, { token, body, headers = {} } = {}) => new Request('https://tobyverse.fun/api/save', {
  method, headers: { ...(token ? { authorization: 'Bearer ' + token } : {}), ...(body !== undefined ? { 'content-type': 'application/json' } : {}), ...headers },
  body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });

test('missing / malformed / bad tokens are 401 and never reach the database', async () => {
  const db = memDb(); const h = createSaveHandler({ appId: APP, jwks, rpc: db.rpc });
  const bad = [
    undefined, 'not-a-jwt', 'a.b.c',
    await mint({ key: other.privateKey }),                       // signed by a key not in the JWKS
    await mint({ aud: 'some-other-app' }),                       // wrong audience
    await mint({ iss: 'evil.io' }),                              // wrong issuer
    await mint({ exp: Math.floor(Date.now() / 1000) - 3600, iat: Math.floor(Date.now() / 1000) - 7200 }), // expired
    await mint({ sub: 'someone' }),                              // not a Privy DID
    await new SignJWT({}).setProtectedHeader({ alg: 'HS256' }).setIssuer('privy.io').setAudience(APP).setSubject('did:privy:x').setExpirationTime('1h').sign(new TextEncoder().encode('k'.repeat(32))), // alg swap
    'eyJhbGciOiJub25lIn0.' + Buffer.from(JSON.stringify({ iss: 'privy.io', aud: APP, sub: 'did:privy:x', exp: 9e9 })).toString('base64url') + '.', // alg none
  ];
  for (const t of bad) for (const m of ['GET', 'PUT']) {
    const r = await h(req(m, { token: t, body: m === 'PUT' ? { save: { spores: {} }, baseVersion: 0 } : undefined }));
    assert.equal(r.status, 401, `${m} ${String(t).slice(0, 24)}`); assert.equal(r.headers.get('cache-control'), 'no-store');
  }
  const tampered = (await mint()).split('.'); tampered[1] = Buffer.from(JSON.stringify({ iss: 'privy.io', aud: APP, sub: 'did:privy:victim', exp: 9e9 })).toString('base64url');
  assert.equal((await h(req('GET', { token: tampered.join('.') }))).status, 401, 'tampered payload');
  assert.equal(db.calls.length, 0);
});

test('GET/PUT round trip with optimistic versioning, user id taken from the token', async () => {
  const db = memDb(); const h = createSaveHandler({ appId: APP, jwks, rpc: db.rpc }); const t = await mint();
  let r = await h(req('GET', { token: t })); assert.equal(r.status, 200); assert.deepEqual(await r.json(), { save: null, version: 0, updatedAt: null, progress: null });
  r = await h(req('PUT', { token: t, body: { save: { spores: { pond: [0, 1, 2] } }, baseVersion: 0, userId: 'did:privy:victim' } }));
  assert.equal(r.status, 200); assert.equal((await r.json()).version, 1);
  assert.ok(db.rows.has('did:privy:player1') && !db.rows.has('did:privy:victim'), 'body cannot choose the user');
  assert.equal(db.calls.at(-1)[1].p_progress, 3, 'progress computed server-side');
  r = await h(req('PUT', { token: t, body: { save: { spores: { pond: [0, 1, 2, 3] } }, baseVersion: 1 } })); assert.equal((await r.json()).version, 2);
  r = await h(req('PUT', { token: t, body: { save: { spores: {} }, baseVersion: 1 } }));
  assert.equal(r.status, 409); const c = await r.json(); assert.equal(c.version, 2); assert.deepEqual(c.save.spores.pond, [0, 1, 2, 3]);
  r = await h(req('GET', { token: await mint({ sub: 'did:privy:player2' }) })); assert.equal((await r.json()).save, null, 'players are isolated');
});

test('body validation and the 256 KB size limit', async () => {
  const db = memDb(); const h = createSaveHandler({ appId: APP, jwks, rpc: db.rpc }); const t = await mint();
  assert.equal((await h(req('PUT', { token: t, body: '{nope' }))).status, 400);
  assert.equal((await h(req('PUT', { token: t, body: { save: [1], baseVersion: 0 } }))).status, 400);
  assert.equal((await h(req('PUT', { token: t, body: { save: {}, baseVersion: -1 } }))).status, 400);
  const big = JSON.stringify({ save: { pad: 'x'.repeat(MAX_BODY) }, baseVersion: 0 });
  assert.equal((await h(req('PUT', { token: t, body: big }))).status, 413);
  // a lying/missing content-length still gets cut off while streaming
  const stream = new ReadableStream({ start(c) { c.enqueue(new TextEncoder().encode(big)); c.close(); } });
  const r = await h(new Request('https://tobyverse.fun/api/save', { method: 'PUT', headers: { authorization: 'Bearer ' + t }, body: stream, duplex: 'half' }));
  assert.equal(r.status, 413);
  assert.equal((await h(req('DELETE', { token: t }))).status, 405);
  assert.equal(db.calls.length, 0);
});

test('rate limiting per IP and per player', async () => {
  const db = memDb(); const h = createSaveHandler({ appId: APP, jwks, rpc: db.rpc, ipLimit: limiter(5, 60_000), userLimit: limiter(3, 60_000) });
  const t = await mint(); const codes = [];
  for (let i = 0; i < 5; i++) codes.push((await h(req('GET', { token: t, headers: { 'x-forwarded-for': '1.1.1.1' } }))).status);
  assert.deepEqual(codes, [200, 200, 200, 429, 429]);
  assert.equal((await h(req('GET', { headers: { 'x-forwarded-for': '1.1.1.1' } }))).status, 429, 'ip limit applies before auth');
  assert.equal((await h(req('GET', { headers: { 'x-forwarded-for': '2.2.2.2' } }))).status, 401);
});

test('storage failure is a 502, not a crash', async () => {
  const h = createSaveHandler({ appId: APP, jwks, rpc: async () => { throw new Error('down'); } });
  assert.equal((await h(req('GET', { token: await mint() }))).status, 502);
});

const live = process.env.SAVE_SECRET && process.env.SUPABASE_URL && process.env.SUPABASE_ANON_KEY;
test('LIVE: real round trip through the API core into Supabase', { skip: !live && 'set SAVE_SECRET/SUPABASE_URL/SUPABASE_ANON_KEY' }, async () => {
  const rpc = supabaseRpc({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, secret: process.env.SAVE_SECRET });
  const h = createSaveHandler({ appId: APP, jwks, rpc }); const sub = 'did:privy:apitest' + Date.now(); const t = await mint({ sub });
  let r = await h(req('GET', { token: t })); assert.equal(r.status, 200); let j = await r.json(); assert.equal(j.save, null); assert.equal(j.version, 0);
  r = await h(req('PUT', { token: t, body: { save: { spores: { pond: [1, 4] }, gates: { pond: true } }, baseVersion: 0 } })); assert.equal(r.status, 200); assert.equal((await r.json()).version, 1);
  r = await h(req('PUT', { token: t, body: { save: { spores: { pond: [1, 4, 5] }, gates: { pond: true } }, baseVersion: 1 } })); assert.equal((await r.json()).version, 2);
  r = await h(req('PUT', { token: t, body: { save: { spores: {} }, baseVersion: 1 } })); assert.equal(r.status, 409); j = await r.json(); assert.deepEqual(j.save.spores.pond, [1, 4, 5]); assert.equal(j.progress, 3);
  r = await h(req('GET', { token: t })); j = await r.json(); assert.equal(j.version, 2); assert.equal(j.progress, 3); assert.ok(j.updatedAt);
  const bad = supabaseRpc({ url: process.env.SUPABASE_URL, key: process.env.SUPABASE_ANON_KEY, secret: 'wrong' });
  await assert.rejects(bad('get_save', { p_user_id: sub }), /401/);
  console.log('live user', sub);
});
