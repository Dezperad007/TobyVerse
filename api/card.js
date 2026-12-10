// Vercel Function: /api/card (reached through /cards/<kind>/<id>.jpg). Serves one pre-rendered 1200x675 art card JPEG
// out of the packed card art in api/_cards/ (10 packs instead of 222 files), cached hard at the CDN.
import { readFileSync } from 'node:fs';
import INDEX from './_card-index.js';

const KINDS = { journal: 'journal', log: 'journal', memory: 'memory', world: 'world', race: 'race', journey: 'journey' };
const packs = new Map();
const pack = n => { let b = packs.get(n); if (!b) { b = readFileSync(new URL(`./_cards/p${n}.bin`, import.meta.url)); packs.set(n, b); } return b; };

export function cardBytes(kind, id) {
  const k = KINDS[String(kind || '').toLowerCase()], i = String(id || '').toLowerCase().replace(/\.jpe?g$/, '');
  const hit = k && /^[a-z0-9-]{1,64}$/.test(i) ? INDEX[`${k}/${i}`] : null; if (!hit) return null;
  const [n, off, len] = hit; return pack(n).subarray(off, off + len);
}
export function GET(req) {
  const u = new URL(req.url); const b = cardBytes(u.searchParams.get('kind'), u.searchParams.get('id'));
  if (!b) return new Response('Not found', { status: 404, headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'public, s-maxage=300' } });
  return new Response(b, { status: 200, headers: { 'content-type': 'image/jpeg', 'content-length': String(b.length), 'cache-control': 'public, max-age=86400, s-maxage=31536000, stale-while-revalidate=604800' } });
}
export const HEAD = GET;
