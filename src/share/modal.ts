/* The Share Card modal: art card preview + Post to X, Share (OS sheet), Copy image, Copy text, Save image.
   Full-res PNGs are painted on demand (never at boot) and cached in memory for the session. */
import './share.css';
import { track } from '../track';
import { CW, CH } from './paint';
import { paintCard, type CardSpec } from './art';
import { findItem, allItems, staticItems, cardMeta, cardUrl, type ShareItem } from './catalog';
import type { ShareRef } from '../sharehook';

const $ = (id: string) => document.getElementById(id)!;
let fontsP: Promise<unknown> | null = null;
const fonts = () => fontsP ??= Promise.race([Promise.all(['400 25px Fredoka', '600 22px Fredoka', '700 62px Fredoka'].map(f => document.fonts?.load(f).catch(() => null))), new Promise(r => setTimeout(r, 1500))]);
type Png = { blob: Blob; url: string };
const full = new Map<string, Promise<Png>>(); const thumbs = new Map<string, string>();

/** paint a card into a fresh canvas at a scale of the 1200x675 design */
export function paint(spec: CardSpec, scale = 1): HTMLCanvasElement {
  const cv = document.createElement('canvas'); cv.width = Math.round(CW * scale); cv.height = Math.round(CH * scale);
  const c = cv.getContext('2d')!; c.setTransform(scale, 0, 0, scale, 0, 0); paintCard(c, spec); return cv;
}
const toBlob = (cv: HTMLCanvasElement) => new Promise<Blob>((res, rej) => cv.toBlob(b => b ? res(b) : rej(new Error('PNG encode failed')), 'image/png'));
/** the cached full-resolution PNG of a card */
export function png(spec: CardSpec): Promise<Png> {
  let p = full.get(spec.key);
  if (!p) { p = fonts().then(() => toBlob(paint(spec, 1))).then(blob => ({ blob, url: URL.createObjectURL(blob) })); full.set(spec.key, p); p.catch(() => full.delete(spec.key)); }
  return p;
}
/** a quick, cached low-res preview (a third of the size) shown while the full card renders */
export function thumb(spec: CardSpec): string { let u = thumbs.get(spec.key); if (!u) { u = paint(spec, 1 / 3).toDataURL('image/jpeg', 0.82); thumbs.set(spec.key, u); } return u; }

// ---------- actions ----------
/** the card's own link: X, iMessage, Discord, Telegram and Farcaster unfurl it into the big art card, and a tap opens the game */
export const intentUrl = (it: ShareItem) => `https://x.com/intent/tweet?text=${encodeURIComponent(it.text)}&url=${encodeURIComponent(cardUrl(it.ref))}`;
const fullText = (it: ShareItem) => `${it.text}\n${cardUrl(it.ref)}`;
const canImgClip = () => typeof (window as any).ClipboardItem !== 'undefined' && !!navigator.clipboard?.write;
/** start the clipboard write synchronously inside the tap (Safari needs the promise form) */
function copyImage(it: ShareItem): Promise<boolean> {
  if (!canImgClip()) return Promise.resolve(false);
  try { const CI = (window as any).ClipboardItem; const blobP = png(it.spec).then(p => p.blob);
    return navigator.clipboard.write([new CI({ 'image/png': blobP })]).then(() => true, () => blobP.then(b => navigator.clipboard.write([new CI({ 'image/png': b })])).then(() => true, () => false));
  } catch { return Promise.resolve(false); }
}
async function download(it: ShareItem) {
  const p = await png(it.spec); const a = document.createElement('a'); a.href = p.url; a.download = it.file; a.rel = 'noopener'; document.body.appendChild(a); a.click(); a.remove();
  (window as any).__shareLast = { action: 'download', file: it.file };
}
async function copyText(it: ShareItem): Promise<boolean> {
  const t = fullText(it);
  try { await navigator.clipboard.writeText(t); return true; } catch { /* fall back below */ }
  try { const ta = document.createElement('textarea'); ta.value = t; ta.setAttribute('readonly', ''); ta.style.cssText = 'position:fixed;left:-9999px;top:0'; document.body.appendChild(ta); ta.select(); const ok = document.execCommand('copy'); ta.remove(); return ok; } catch { return false; }
}
const fileOf = async (it: ShareItem) => new File([(await png(it.spec)).blob], it.file, { type: 'image/png' });
const canShareFiles = (f?: File) => { try { return !!navigator.share && !!navigator.canShare && navigator.canShare({ files: [f ?? new File([new Blob([''], { type: 'image/png' })], 'x.png', { type: 'image/png' })] }); } catch { return false; } };

// ---------- the modal ----------
let cur: ShareItem | null = null, built = false, toastT = 0, prevFocus: HTMLElement | null = null;
const X_LOGO = '<svg viewBox="0 0 24 24" aria-hidden="true"><path fill="currentColor" d="M17.75 3h3.07l-6.7 7.66L22 21h-6.18l-4.84-6.33L5.44 21H2.37l7.17-8.2L2 3h6.33l4.38 5.79L17.75 3Zm-1.08 16.17h1.7L7.4 4.74H5.58l11.1 14.43Z"/></svg>';
const I = (d: string) => `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${d}" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg>`;
function build() {
  if (built) return; built = true;
  const m = document.createElement('div'); m.id = 'shareModal'; m.setAttribute('role', 'dialog'); m.setAttribute('aria-modal', 'true'); m.setAttribute('aria-labelledby', 'shTitle');
  m.innerHTML = `<div id="shBox" tabindex="-1"><div id="shTop"><div class="shHead"><span id="shKick"></span><b id="shTitle"></b></div><button id="shClose" type="button" aria-label="Close">CLOSE ✕</button></div>
    <div id="shArt"><img id="shImg" alt="" width="1200" height="675"><div id="shLoad"><i></i></div></div>
    <p id="shText"></p>
    <div id="shActs">
      <button id="shX" type="button" class="pri">${X_LOGO}<span>Post to X</span></button>
      <button id="shShare" type="button" hidden>${I('M4 12v7a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2v-7M16 6l-4-4-4 4M12 2v13')}<span>Share…</span></button>
      <button id="shCopyImg" type="button">${I('M8 4h10a2 2 0 0 1 2 2v10M4 8h10a2 2 0 0 1 2 2v10H6a2 2 0 0 1-2-2zM7 17l3-3 2 2 2-2')}<span>Copy image</span></button>
      <button id="shCopyTxt" type="button">${I('M9 4h9a2 2 0 0 1 2 2v12M5 8h9a2 2 0 0 1 2 2v10H7a2 2 0 0 1-2-2zM8 12h5M8 16h4')}<span>Copy text</span></button>
      <button id="shSave" type="button">${I('M12 3v12M7 10l5 5 5-5M5 21h14')}<span>Save image</span></button>
    </div><div id="shToast" role="status" aria-live="polite"></div></div>`;
  document.body.appendChild(m);
  m.addEventListener('click', e => { if (e.target === m) closeShareModal(); });
  for (const ev of ['pointerdown', 'touchstart', 'keydown'] as const) m.addEventListener(ev, e => e.stopPropagation());
  $('shClose').onclick = () => closeShareModal();
  $('shX').onclick = () => { if (cur) { track('card_share_x', cur.ref); postToX(cur); } };
  $('shCopyImg').onclick = () => { const it = cur; if (!it) return; track('card_copy', it.ref); if (!canImgClip()) { download(it).then(() => toast('Your browser can’t copy images, so the art card was saved instead.')); return; }
    copyImage(it).then(ok => ok ? toast('Art card copied ✓') : download(it).then(() => toast('Image copy was blocked, so the art card was saved instead.'))); };
  $('shCopyTxt').onclick = () => { if (cur) copyText(cur).then(ok => toast(ok ? 'Text and link copied ✓' : 'Couldn’t reach the clipboard. Long-press the text above to copy it.')); };
  $('shSave').onclick = () => { if (cur) track('card_save', cur.ref); if (cur) download(cur).then(() => toast('Art card saved ✓')); };
  $('shShare').onclick = async () => { const it = cur; if (!it) return; track('card_share_native', it.ref); try { const f = await fileOf(it); if (canShareFiles(f)) await navigator.share({ files: [f], title: 'TobyVerse', text: fullText(it) }); else await navigator.share({ title: 'TobyVerse', text: it.text, url: cardUrl(it.ref) }); (window as any).__shareLast = { action: 'share', file: it.file }; }
    catch (e) { if ((e as Error)?.name !== 'AbortError') toast('Sharing isn’t available here. Try Copy image or Save image.'); } };
  window.addEventListener('keydown', e => { if (!document.body.classList.contains('sharing')) return; if (e.code === 'Escape') { e.stopImmediatePropagation(); e.preventDefault(); closeShareModal(); } }, true);
}
function postToX(it: ShareItem) {
  const url = intentUrl(it); (window as any).__shareLast = { action: 'x', url };
  // the link carries the art: X pulls the big card from it, and tapping the card opens TobyVerse (no image to attach)
  const w = window.open(url, '_blank'); if (w) { try { w.opener = null; } catch { /* cross-origin */ } }
  toast(w ? 'Your art card rides on the link. X shows it as a big card that opens the game ✓' : 'Pop-up blocked. Allow pop-ups for tobyverse.fun, or use Copy text.');
}
function toast(msg: string) { const t = $('shToast'); t.textContent = msg; t.classList.add('show'); clearTimeout(toastT); toastT = window.setTimeout(() => t.classList.remove('show'), 4200); (window as any).__shareToast = msg; }
export async function openShareModal(ref: ShareRef) {
  build(); const it = findItem(ref); if (!it) return false; cur = it;
  prevFocus = document.activeElement as HTMLElement | null;
  $('shKick').textContent = it.spec.kicker; $('shTitle').textContent = it.spec.title.replace(/[\p{Extended_Pictographic}\uFE0F]/gu, '').trim(); $('shText').textContent = fullText(it);
  $('shToast').classList.remove('show'); $('shShare').hidden = !navigator.share; const img = $('shImg') as HTMLImageElement; img.alt = `TobyVerse art card: ${it.spec.title}`;
  document.body.classList.add('sharing'); $('shareModal').classList.add('show'); ($('shBox') as HTMLElement).focus({ preventScroll: true });
  $('shArt').classList.add('loading'); await fonts(); if (cur !== it) return true;
  img.src = thumb(it.spec);
  const p = await png(it.spec); if (cur === it) { img.src = p.url; $('shArt').classList.remove('loading'); }
  if (navigator.share) $('shShare').hidden = !canShareFiles(await fileOf(it)) && !navigator.share;
  return true;
}
export function closeShareModal() { cur = null; $('shareModal')?.classList.remove('show'); document.body.classList.remove('sharing'); prevFocus?.focus?.({ preventScroll: true }); }

// test / tooling hooks (no UI)
(window as any).__shareKit = {
  items: () => allItems().map(i => ({ kind: i.ref.kind, id: i.ref.id, on: i.on, title: i.spec.title, text: i.text, file: i.file, recipe: i.spec.recipe, kicker: i.spec.kicker, quote: i.spec.quote ?? '', meta: i.spec.meta ?? '' })),
  png: async (kind: string, id: string) => { const it = findItem({ kind, id } as ShareRef); if (!it) return null; const p = await png(it.spec); const buf = new Uint8Array(await p.blob.arrayBuffer());
    let h = 0x811c9dc5; for (let i = 0; i < buf.length; i++) { h ^= buf[i]; h = Math.imul(h, 0x01000193); } const sig = buf[0] === 0x89 && buf[1] === 0x50 && buf[2] === 0x4e && buf[3] === 0x47;
    const bmp = await createImageBitmap(p.blob); return { bytes: buf.length, hash: (h >>> 0).toString(16), png: sig, w: bmp.width, h: bmp.height, type: p.blob.type }; },
  /** pixel fingerprint of the art (left text panel excluded): 32x18 RGB grid, for distinctness checks */
  grid: async (kind: string, id: string) => { const it = findItem({ kind, id } as ShareRef); if (!it) return null; await fonts(); const cv = paint(it.spec, 1); const g = document.createElement('canvas'); g.width = 24; g.height = 18;
    const c = g.getContext('2d')!; c.drawImage(cv, 480, 0, 720, 675, 0, 0, 24, 18); return Array.from(c.getImageData(0, 0, 24, 18).data).filter((_, i) => i % 4 !== 3); },
  sheet: async (refs: [string, string][], cols = 2, cellW = 600) => { await fonts(); const cellH = Math.round(cellW * CH / CW), pad = 16, rows = Math.ceil(refs.length / cols);
    const cv = document.createElement('canvas'); cv.width = cols * cellW + (cols + 1) * pad; cv.height = rows * cellH + (rows + 1) * pad; const c = cv.getContext('2d')!; c.fillStyle = '#0b0f14'; c.fillRect(0, 0, cv.width, cv.height);
    refs.forEach(([k, id], i) => { const it = findItem({ kind: k, id } as ShareRef); if (!it) return; const card = paint(it.spec, cellW / CW); c.drawImage(card, pad + (i % cols) * (cellW + pad), pad + Math.floor(i / cols) * (cellH + pad)); });
    return cv.toDataURL('image/png'); },
  /** player-neutral art behind the /s/ links, as a JPEG data URL (export tooling) */
  staticList: () => staticItems().map(i => ({ kind: i.ref.kind, id: i.ref.id, ...cardMeta(i) })),
  jpeg: async (kind: string, id: string, q = 0.9) => { await fonts(); const it = staticItems().find(i => i.ref.kind === kind && i.ref.id === id); return it ? paint(it.spec, 1).toDataURL('image/jpeg', q) : null; },
  url: (kind: string, id: string) => { const it = findItem({ kind, id } as ShareRef); return it ? cardUrl(it.ref) : null; },
  intent: (kind: string, id: string) => { const it = findItem({ kind, id } as ShareRef); return it ? intentUrl(it) : null; },
  close: closeShareModal,
};
