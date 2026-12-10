// node --test tests/api-track.test.mjs
import test from 'node:test'; import assert from 'node:assert/strict';
import { createTrackHandler, cleanMeta, EVENTS } from '../api/_track-core.js';

const DID = '3f2b8c1e-9a4d-4e7b-8c21-0d5e6f7a8b9c';
const mk = () => { const calls = []; return { calls, rpc: async (fn, a) => { calls.push([fn, a]); return { status: 'ok' }; } }; };
const req = (body, { method = 'POST', headers = {} } = {}) => new Request('https://tobyverse.fun/api/track', { method, headers, body: body === undefined ? undefined : typeof body === 'string' ? body : JSON.stringify(body) });

test('valid events are counted (204) and call the RPC with clean args', async () => {
  for (const e of EVENTS) { const db = mk(); const h = createTrackHandler({ rpc: db.rpc });
    const r = await h(req({ d: DID, e, m: { kind: 'journal', id: 'sensei', junk: 'x' } }, { headers: { 'content-type': 'text/plain', origin: 'https://tobyverse.fun' } }));
    assert.equal(r.status, 204); assert.equal(db.calls.length, 1);
    assert.deepEqual(db.calls[0], ['track_event', { p_device_id: DID, p_event: e, p_meta: { kind: 'journal', id: 'sensei' } }]); }
});
test('bogus events, devices, json and big bodies are rejected before the database', async () => {
  const db = mk(); const h = createTrackHandler({ rpc: db.rpc });
  for (const b of [{ d: DID, e: 'hack' }, { d: DID }, { d: DID, e: 5 }, { d: 'nope', e: 'play' }, { e: 'play' }, { d: DID.toUpperCase(), e: 'play' }, { d: '3f2b8c1e-9a4d-1e7b-8c21-0d5e6f7a8b9c', e: 'play' }, [1], 'not json', 'null'])
    assert.equal((await h(req(b))).status, 400, JSON.stringify(b));
  assert.equal((await h(req({ d: DID, e: 'play', m: { kind: 'x'.repeat(2000) } }))).status, 413);
  assert.equal((await h(req(undefined, { method: 'GET' }))).status, 405);
  assert.equal((await h(req({ d: DID, e: 'play' }, { headers: { origin: 'https://evil.example' } }))).status, 403);
  assert.equal(db.calls.length, 0);
});
test('meta is reduced to kind/id slugs', () => {
  assert.equal(cleanMeta(null), null); assert.equal(cleanMeta([1]), null); assert.equal(cleanMeta({ a: 1 }), null);
  assert.deepEqual(cleanMeta({ kind: 'log', id: 'a-b_c.1' }), { kind: 'log', id: 'a-b_c.1' });
  assert.deepEqual(cleanMeta({ kind: '<script>', id: 'ok' }), { id: 'ok' });
});
test('database failures never surface as errors, and the per-IP limiter works', async () => {
  const h = createTrackHandler({ rpc: async () => { throw new Error('down'); } });
  assert.equal((await h(req({ d: DID, e: 'play' }))).status, 204);
  const h2 = createTrackHandler({ rpc: mk().rpc, ipLimit: (() => { let n = 0; return () => ++n <= 2; })() });
  const s = []; for (let i = 0; i < 4; i++) s.push((await h2(req({ d: DID, e: 'play' }))).status);
  assert.deepEqual(s, [204, 204, 429, 429]);
});
