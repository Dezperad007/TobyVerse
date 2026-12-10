// Anonymous event tracking core (no Vercel specifics, so it can be tested with a mocked database).
// POST /api/track  { d: <uuid v4 device id>, e: <event>, m?: { kind, id } }  ->  204 (counted or quietly dropped) | 400 | 403 | 405 | 413
// The browser never gets a database key: this function calls public.track_event with the server-only secret.
import { limiter } from './_save-core.js';

export const EVENTS = new Set(['play', 'pwa_install', 'card_save', 'card_copy', 'card_share_x', 'card_share_native']);
export const MAX_BODY = 1024;
const UUID = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
const SLUG = /^[A-Za-z0-9_.:\-]{1,64}$/;
const ORIGIN_OK = /^https?:\/\/(?:(?:www\.)?tobyverse\.fun|[a-z0-9-]+\.vercel\.app|localhost(?::\d+)?|127\.0\.0\.1(?::\d+)?)$/i;
const send = (status, body) => new Response(body === undefined ? null : JSON.stringify(body), {
  status, headers: { 'cache-control': 'no-store', 'x-content-type-options': 'nosniff', ...(body === undefined ? {} : { 'content-type': 'application/json; charset=utf-8' }) },
});

/** only { kind, id } slugs survive; anything else is dropped */
export function cleanMeta(m) {
  if (!m || typeof m !== 'object' || Array.isArray(m)) return null;
  const out = {};
  for (const k of ['kind', 'id']) if (typeof m[k] === 'string' && SLUG.test(m[k])) out[k] = m[k];
  return Object.keys(out).length ? out : null;
}

/** @param {{ rpc: (fn: string, args: object) => Promise<any>, ipLimit?: (k: string) => boolean }} cfg */
export function createTrackHandler(cfg) {
  const ipLimit = cfg.ipLimit || limiter(90, 60_000);
  return async function handle(req) {
    if (req.method.toUpperCase() !== 'POST') return new Response(null, { status: 405, headers: { allow: 'POST' } });
    const origin = req.headers.get('origin');
    if (origin && !ORIGIN_OK.test(origin)) return send(403, { error: 'forbidden_origin' });
    const len = Number(req.headers.get('content-length') || 0);
    if (len > MAX_BODY) return send(413, { error: 'too_large' });
    let text = '';
    try { text = await req.text(); } catch { return send(400, { error: 'bad_body' }); }
    if (text.length > MAX_BODY) return send(413, { error: 'too_large' });
    let data; try { data = JSON.parse(text); } catch { return send(400, { error: 'bad_json' }); }
    if (!data || typeof data !== 'object' || Array.isArray(data)) return send(400, { error: 'bad_json' });
    if (typeof data.e !== 'string' || !EVENTS.has(data.e)) return send(400, { error: 'bad_event' });
    if (typeof data.d !== 'string' || !UUID.test(data.d)) return send(400, { error: 'bad_device' });
    const ip = (req.headers.get('x-real-ip') || req.headers.get('x-forwarded-for') || 'local').split(',')[0].trim();
    if (!ipLimit('ip:' + ip)) return new Response(null, { status: 429, headers: { 'retry-after': '30', 'cache-control': 'no-store' } });
    try {
      await cfg.rpc('track_event', { p_device_id: data.d, p_event: data.e, p_meta: cleanMeta(data.m) });
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });
    } catch (e) {
      console.error('track api', e && e.message);
      return new Response(null, { status: 204, headers: { 'cache-control': 'no-store' } });  // analytics must never look like a failure
    }
  };
}
