// Cloud-save API core (no Vercel specifics, so it can be tested with a local JWKS and a mocked database).
// GET  /api/save -> { save, version, updatedAt, progress } (save is null when the player has none yet)
// PUT  /api/save  { save, baseVersion } -> 200 { version, updatedAt } | 409 { conflict, save, version, updatedAt, progress }
// Every request needs "Authorization: Bearer <Privy access token>"; the player id is the token's `sub`.
import { jwtVerify } from 'jose';

export const MAX_BODY = 256 * 1024;
const json = (status, body, extra = {}) => new Response(JSON.stringify(body), {
  status, headers: { 'content-type': 'application/json; charset=utf-8', 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...extra },
});

/** tiny fixed-window limiter (per warm instance; the database also caps writes per player) */
export function limiter(max, windowMs) {
  const hits = new Map();
  return key => {
    const now = Date.now(); let h = hits.get(key);
    if (!h || now - h.t > windowMs) { h = { t: now, n: 0 }; hits.set(key, h); }
    if (hits.size > 5000) for (const [k, v] of hits) if (now - v.t > windowMs) hits.delete(k);
    return ++h.n <= max;
  };
}

export const progressOf = s => {
  let n = 0; const sp = s && typeof s.spores === 'object' && s.spores ? s.spores : {};
  for (const v of Object.values(sp)) if (Array.isArray(v)) n += v.length;
  return Math.min(n, 100000);
};

async function readBody(req) {
  const len = Number(req.headers.get('content-length') || 0);
  if (len > MAX_BODY) return { tooLarge: true };
  if (!req.body) return { text: '' };
  const reader = req.body.getReader(); const chunks = []; let size = 0;
  for (;;) {
    const { done, value } = await reader.read(); if (done) break;
    size += value.byteLength; if (size > MAX_BODY) { try { await reader.cancel(); } catch {} return { tooLarge: true }; }
    chunks.push(value);
  }
  const buf = new Uint8Array(size); let o = 0; for (const c of chunks) { buf.set(c, o); o += c.byteLength; }
  return { text: new TextDecoder().decode(buf) };
}

/**
 * @param {{ appId: string, jwks: any, rpc: (fn: string, args: object) => Promise<any>,
 *           ipLimit?: (k: string) => boolean, userLimit?: (k: string) => boolean }} cfg
 */
export function createSaveHandler(cfg) {
  const ipLimit = cfg.ipLimit || limiter(120, 60_000);
  const userLimit = cfg.userLimit || limiter(60, 60_000);
  async function auth(req) {
    const m = /^Bearer\s+([A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+\.[A-Za-z0-9_\-]+)$/.exec(req.headers.get('authorization') || '');
    if (!m) return null;
    try {
      const { payload } = await jwtVerify(m[1], cfg.jwks, { issuer: 'privy.io', audience: cfg.appId, algorithms: ['ES256'], clockTolerance: 30 });
      const sub = typeof payload.sub === 'string' ? payload.sub : '';
      return /^did:privy:[A-Za-z0-9_\-]{1,100}$/.test(sub) ? sub : null;
    } catch { return null; }
  }
  return async function handle(req) {
    const method = req.method.toUpperCase();
    if (method !== 'GET' && method !== 'PUT') return json(405, { error: 'method_not_allowed' }, { allow: 'GET, PUT' });
    const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
    if (!ipLimit('ip:' + ip)) return json(429, { error: 'rate_limited' }, { 'retry-after': '30' });
    const uid = await auth(req);
    if (!uid) return json(401, { error: 'unauthorized' }, { 'www-authenticate': 'Bearer' });
    if (!userLimit('u:' + uid)) return json(429, { error: 'rate_limited' }, { 'retry-after': '30' });
    try {
      if (method === 'GET') {
        const r = await cfg.rpc('get_save', { p_user_id: uid });
        return json(200, { save: r.save ?? null, version: r.version ?? 0, updatedAt: r.updated_at ?? null, progress: r.progress ?? null });
      }
      const body = await readBody(req);
      if (body.tooLarge) return json(413, { error: 'too_large', max: MAX_BODY });
      let data; try { data = JSON.parse(body.text); } catch { return json(400, { error: 'bad_json' }); }
      const save = data && data.save; const base = data && data.baseVersion;
      if (!save || typeof save !== 'object' || Array.isArray(save)) return json(400, { error: 'bad_save' });
      if (!Number.isInteger(base) || base < 0) return json(400, { error: 'bad_base_version' });
      const r = await cfg.rpc('put_save', { p_user_id: uid, p_save: save, p_progress: progressOf(save), p_base_version: base });
      if (r.status === 'ok') return json(200, { version: r.version, updatedAt: r.updated_at });
      if (r.status === 'conflict') return json(409, { conflict: true, save: r.save, version: r.version, updatedAt: r.updated_at, progress: r.progress });
      if (r.status === 'too_large') return json(413, { error: 'too_large', max: MAX_BODY });
      if (r.status === 'rate_limited') return json(429, { error: 'rate_limited' }, { 'retry-after': '30' });
      return json(502, { error: 'unexpected' });
    } catch (e) {
      console.error('save api', e && e.message);
      return json(502, { error: 'storage_unavailable' });
    }
  };
}

/** Supabase REST RPC caller (publishable/anon key + server-only SAVE_SECRET) */
export function supabaseRpc({ url, key, secret, fetchImpl = fetch }) {
  return async (fn, args) => {
    const res = await fetchImpl(`${url.replace(/\/$/, '')}/rest/v1/rpc/${fn}`, {
      method: 'POST', headers: { apikey: key, 'content-type': 'application/json' }, body: JSON.stringify({ p_secret: secret, ...args }),
    });
    if (!res.ok) throw new Error(`rpc ${fn} ${res.status}`);
    return res.json();
  };
}
