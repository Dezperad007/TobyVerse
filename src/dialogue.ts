import { JOURNAL, COMPANION, type Line, type Who } from './story';
import { save, persist } from './save';

const SP: Record<Who, { name: string; cls: string }> = {
  sensei: { name: 'SENSEI', cls: 'w-sensei' }, sat0: { name: 'sat0 🌀', cls: 'w-sat0' }, shadower: { name: 'SHADOWER', cls: 'w-shadow' },
  narrator: { name: '', cls: 'w-narr' }, hush: { name: 'HUSH', cls: 'w-hush' },
  satoby: { name: 'SATOBY', cls: 'w-satoby' }, og: { name: 'OG', cls: 'w-og' }, hasu: { name: COMPANION.toUpperCase(), cls: 'w-hasu' },
};
const $ = (id: string) => document.getElementById(id)!;
let queue: Line[] = [], idx = 0, shown = 0, active = false, done: (() => void) | null = null, lastAdvance = 0;
const CPS = 42;

export const dlgActive = () => active;
export const dlgState = () => ({ active, idx, count: queue.length, shown: Math.floor(shown), full: queue[idx]?.text.length ?? 0, who: queue[idx]?.who });

export function play(lines: Line[], cb?: () => void) {
  if (!lines.length) { cb?.(); return; }
  queue = lines; idx = 0; shown = 0; active = true; done = cb ?? null;
  document.body.classList.add('dlg'); $('dlg').classList.add('show'); render();
}
function render() {
  const l = queue[idx], sp = SP[l.who];
  const box = $('dlgBox'); box.className = sp.cls;
  $('dlgWho').textContent = sp.name; $('dlgWho').style.display = sp.name ? '' : 'none';
  $('dlgText').textContent = l.text.slice(0, Math.floor(shown));
  $('dlgSrc').textContent = l.src ? l.src : (l.who === 'narrator' && !l.src ? '' : 'original fiction');
  $('dlgSrc').classList.toggle('quote', !!l.src);
  $('dlgMore').textContent = shown >= l.text.length ? (idx < queue.length - 1 ? '▸ next' : '▸ close') : '';
  $('dlgPage').textContent = `${idx + 1}/${queue.length}`;
}
export function tickDialogue(dt: number) {
  if (!active) return; const l = queue[idx];
  if (shown < l.text.length) { shown = Math.min(l.text.length, shown + dt * CPS); render(); }
}
export function advance() {
  if (!active) return; const now = performance.now(); if (now - lastAdvance < 120) return; lastAdvance = now;
  const l = queue[idx];
  if (shown < l.text.length) { shown = l.text.length; render(); return; }
  idx++; if (idx >= queue.length) close(); else { shown = 0; render(); }
}
export function skipAll() { if (active) close(); }
function close() {
  active = false; $('dlg').classList.remove('show'); document.body.classList.remove('dlg');
  const cb = done; done = null; cb?.();
}

// ---- sat0 transmissions (non-blocking, top centre) ----
let txT = 0, txFull = '', txShown = 0;
export function transmit(text: string, src?: string, secs = 5) {
  txFull = text; txShown = 0; txT = secs; $('txSrc').textContent = src ? 'quote · ' + src : '';
  $('tx').classList.add('show'); $('txText').textContent = '';
  (window as any).__lastTx = text;
}
export function tickTx(dt: number) {
  if (txT <= 0) return; txT -= dt;
  if (txShown < txFull.length) { txShown = Math.min(txFull.length, txShown + dt * 50); $('txText').textContent = txFull.slice(0, Math.floor(txShown)); }
  if (txT <= 0) $('tx').classList.remove('show');
}

// ---- journal ----
export function journalBadge() {
  const n = save.journal.length, fresh = Math.max(0, n - save.seen);
  $('bLog').textContent = fresh ? `LOG •${fresh}` : `LOG ${n}`; $('bLog').classList.toggle('fresh', fresh > 0);
}
export function openJournal() {
  const list = $('jList'); list.innerHTML = '';
  const ids = save.journal; const by = new Map(JOURNAL.map(e => [e.id, e]));
  $('jCount').textContent = `${ids.length} / ${JOURNAL.length} entries found`;
  ids.forEach((id, i) => {
    const e = by.get(id); if (!e) return;
    const art = document.createElement('article'); if (i >= save.seen) art.classList.add('new');
    const h = document.createElement('h3'); h.textContent = e.title; const tag = document.createElement('span'); tag.className = 'tag ' + e.kind;
    tag.textContent = e.kind === 'lore' ? 'sourced lore' : e.kind === 'fiction' ? 'original fiction' : 'lore + fiction'; h.append(' ', tag); art.append(h);
    const p = document.createElement('p'); p.textContent = e.body; art.append(p);
    const ul = document.createElement('ul');
    e.sources.forEach(s => { const li = document.createElement('li'); if (s.url) { const a = document.createElement('a'); a.href = s.url; a.target = '_blank'; a.rel = 'noopener'; a.textContent = s.label; li.append(a); } else li.textContent = s.label; ul.append(li); });
    art.append(ul); list.append(art);
  });
  if (!ids.length) list.textContent = 'Nothing yet. Explore.';
  for (let k = ids.length; k < JOURNAL.length; k++) { const a = document.createElement('article'); a.className = 'locked'; a.textContent = '— undiscovered —'; list.append(a); }
  save.seen = ids.length; persist(); journalBadge();
  $('journal').classList.add('show'); document.body.classList.add('journal');
}
export function closeJournal() { $('journal').classList.remove('show'); document.body.classList.remove('journal'); }
export const journalOpen = () => document.body.classList.contains('journal');
