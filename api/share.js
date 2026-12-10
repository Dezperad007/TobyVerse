// Vercel Function: /api/share (reached through /s/<kind>/<id>). Link-preview page for one TobyVerse art card:
// X / iMessage / Discord / Telegram / Farcaster read the card tags and show the big image; people are sent straight into the game.
import META from './_share-meta.js';

const SITE = 'https://tobyverse.fun';
const DEFAULT = 'journey/sensei-hasu';
const KINDS = { journal: 'journal', log: 'journal', memory: 'memory', world: 'world', race: 'race', journey: 'journey' };
const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c]);

export function sharePage(kind, id) {
  const k = KINDS[String(kind || '').toLowerCase()], i = String(id || '').toLowerCase().replace(/\/+$/, '');
  const want = k && /^[a-z0-9-]{1,64}$/.test(i) ? `${k}/${i}` : '';
  const path = want && META[want] ? want : DEFAULT, m = META[path], found = path === want;
  const url = `${SITE}/s/${path}`, img = `${SITE}/cards/${path}.jpg`;
  const t = esc(m.title), d = esc(m.description), a = esc(m.alt);
  const html = `<!doctype html><html lang="en"><head><meta charset="utf-8">
<meta name="viewport" content="width=device-width,initial-scale=1">
<title>${t}</title>
<meta name="description" content="${d}">
<link rel="canonical" href="${url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="TobyVerse">
<meta property="og:title" content="${t}">
<meta property="og:description" content="${d}">
<meta property="og:url" content="${url}">
<meta property="og:image" content="${img}">
<meta property="og:image:secure_url" content="${img}">
<meta property="og:image:type" content="image/jpeg">
<meta property="og:image:width" content="1200">
<meta property="og:image:height" content="675">
<meta property="og:image:alt" content="${a}">
<meta name="twitter:card" content="summary_large_image">
<meta name="twitter:title" content="${t}">
<meta name="twitter:description" content="${d}">
<meta name="twitter:image" content="${img}">
<meta name="twitter:image:alt" content="${a}">
<meta name="theme-color" content="#000000">
<link rel="icon" type="image/png" href="${SITE}/icons/icon-192.png">
<script>window.location.replace('${SITE}/');</script>
<style>html,body{margin:0;background:#05080b;color:#eafff0;font:16px/1.45 system-ui,-apple-system,Segoe UI,sans-serif}main{max-width:720px;margin:0 auto;padding:28px 18px;text-align:center}img{width:100%;height:auto;border-radius:16px;border:1px solid #1d3a26}h1{font-size:22px;margin:18px 0 6px}p{opacity:.8;margin:0 0 18px}a.play{display:inline-block;padding:12px 22px;border-radius:999px;background:#36d654;color:#03140a;font-weight:700;text-decoration:none}</style>
</head><body><main>
<a href="${SITE}/"><img src="${img}" alt="${a}" width="1200" height="675"></a>
<h1>${t}</h1><p>${d}</p>
<a class="play" href="${SITE}/">Play TobyVerse →</a>
</main></body></html>`;
  return { html, found, path };
}

export function GET(req) {
  const u = new URL(req.url); const { html, found } = sharePage(u.searchParams.get('kind'), u.searchParams.get('id'));
  return new Response(html, { status: 200, headers: { 'content-type': 'text/html; charset=utf-8', 'cache-control': found ? 'public, s-maxage=86400, stale-while-revalidate=604800' : 'public, s-maxage=3600', 'x-robots-tag': 'noindex' } });
}
export const HEAD = GET;
