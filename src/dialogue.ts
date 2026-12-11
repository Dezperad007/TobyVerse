import { JOURNAL, COMPANION, type Line, type Who } from './story';
import { save, persist } from './save';
import { touchify } from './hints';
import { shareButton } from './sharehook';

const SP: Record<Who, { name: string; cls: string }> = {
  sensei: { name: 'SENSEI', cls: 'w-sensei' }, sat0: { name: 'sat0', cls: 'w-sat0' }, shadower: { name: 'SHADOWER', cls: 'w-shadow' },
  narrator: { name: '', cls: 'w-narr' }, hush: { name: 'HUSH', cls: 'w-hush' },
  satoby: { name: 'SATOBY', cls: 'w-satoby' }, og: { name: 'OG', cls: 'w-og' }, hasu: { name: COMPANION.toUpperCase(), cls: 'w-hasu' },
};
const $ = (id: string) => document.getElementById(id)!;
let queue: Line[] = [], idx = 0, shown = 0, active = false, done: (() => void) | null = null, lastAdvance = 0;
const CPS = 42;

export const dlgActive = () => active;
export const dlgState = () => ({ active, idx, count: queue.length, shown: Math.floor(shown), full: queue[idx]?.text.length ?? 0, who: queue[idx]?.who, text: queue[idx]?.text });

export function play(lines: Line[], cb?: () => void) {
  if (!lines.length) { cb?.(); return; }
  queue = document.body.classList.contains('touch') ? lines.map(l => ({ ...l, text: touchify(l.text) })) : lines; idx = 0; shown = 0; active = true; done = cb ?? null;
  document.body.classList.add('dlg'); $('dlg').classList.add('show'); render();
}
function render() {
  const l = queue[idx], sp = SP[l.who];
  const box = $('dlgBox'); box.className = sp.cls;
  $('dlgWho').textContent = sp.name; $('dlgWho').style.display = sp.name ? '' : 'none';
  $('dlgText').textContent = l.text.slice(0, Math.floor(shown));
  $('dlgSrc').textContent = '';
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

// ---- journal ----
export function journalBadge() {
  const n = save.journal.length, fresh = Math.max(0, n - save.seen);
  $('bLog').textContent = fresh ? `LOG •${fresh}` : `LOG ${n}`; $('bLog').classList.toggle('fresh', fresh > 0); document.getElementById('bMenu')?.classList.toggle('fresh', fresh > 0); /* M17: LOG lives in the menu, so MENU carries the glow */
}
export function openJournal() {
  const list = $('jList'); list.innerHTML = '';
  const ids = save.journal; const by = new Map(JOURNAL.map(e => [e.id, e]));
  $('jCount').textContent = `${ids.length} / ${JOURNAL.length} entries found`;
  ids.forEach((id, i) => {
    const e = by.get(id); if (!e) return;
    const art = document.createElement('article'); if (i >= save.seen) art.classList.add('new');
    const h = document.createElement('h3'); h.textContent = e.title; art.append(h);
    const p = document.createElement('p'); p.textContent = touchify(e.body); art.append(p);
    art.append(shareButton({ kind: 'log', id: e.id }));
    list.append(art);
  });
  if (!ids.length) list.textContent = 'Nothing yet. Explore.';
  for (let k = ids.length; k < JOURNAL.length; k++) { const a = document.createElement('article'); a.className = 'locked'; a.textContent = '— undiscovered —'; list.append(a); }
  if (!document.getElementById('jShareMe')) { const b = shareButton({ kind: 'journey', id: 'me' }, 'MY JOURNEY'); b.id = 'jShareMe'; $('jClose').before(b); }
  save.seen = ids.length; persist(); journalBadge();
  $('journal').classList.add('show'); document.body.classList.add('journal');
}
export function closeJournal() { $('journal').classList.remove('show'); document.body.classList.remove('journal'); }
export const journalOpen = () => document.body.classList.contains('journal');
