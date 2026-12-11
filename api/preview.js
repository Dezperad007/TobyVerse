// Vercel Function: /api/preview (reached through /preview/og.jpg and /preview/fc.jpg). Serves one of the three chosen
// share-art images (1 Cosmic Leap, 2 Ukiyo-e Cosmos, 3 Twilight Horizon) picked at random on every fetch, so each link
// preview of tobyverse.fun can show a different piece of art. ?v=1|2|3 forces a variant (handy for testing).
// type=og -> 1200x630 (X / Open Graph), type=fc -> 1200x800 3:2 (Farcaster embed). Same bundling pattern as api/card.js:
// the JPEGs live in api/_preview/ and are bundled via "includeFiles" in vercel.json.
import { readFileSync } from 'node:fs';
import { randomInt } from 'node:crypto';

export const VARIANTS = [1, 2, 3];
const cache = new Map();
const art = (type, v) => { const k = `${type}-${v}`; let b = cache.get(k); if (!b) { b = readFileSync(new URL(`./_preview/${k}.jpg`, import.meta.url)); cache.set(k, b); } return b; };

const NO_STORE = 'no-store, no-cache, must-revalidate, max-age=0';

export function pick(v) {
  const n = Number(v); return v != null && v !== '' && VARIANTS.includes(n) ? n : VARIANTS[randomInt(VARIANTS.length)];
}

export function GET(req) {
  const u = new URL(req.url);
  const type = u.searchParams.get('type') === 'fc' ? 'fc' : 'og';
  const v = pick(u.searchParams.get('v'));
  let b;
  try { b = art(type, v); } catch { return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': NO_STORE } }); }
  const headers = {
    'content-type': 'image/jpeg',
    'content-length': String(b.length),
    'access-control-allow-origin': '*',
    'x-tobyverse-art': String(v),
    'cache-control': NO_STORE,
    'cdn-cache-control': 'no-store',
    'vercel-cdn-cache-control': 'no-store',
  };
  if (req.method === 'HEAD') return new Response(null, { status: 200, headers });
  return new Response(b, { status: 200, headers });
}
export const HEAD = GET;
