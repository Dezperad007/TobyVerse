/* Share entry points used across the game (journal, Memory Alcove, Telescope, profile, toasts).
   This file stays tiny and eager; the card painter and the share modal load only when a player taps Share,
   so boot time and frame rate are untouched. */
import './sharehook.css';
export type ShareKind = 'memory' | 'log' | 'world' | 'race' | 'journey';
export interface ShareRef { kind: ShareKind; id: string }
export interface ShareEnv { bossBeaten(id: string): boolean; elder(): boolean; known(id: string): boolean; gateOpen(id: string): boolean }
let env: ShareEnv | null = null;
export const shareEnv = () => env;
export function initShare(e: ShareEnv) { env = e; (window as any).__share = { open: openShare, chip: shareChip, load: () => import('./share/modal') }; }
export const shareOpen = () => document.body.classList.contains('sharing');
export function openShare(ref: ShareRef) { return import('./share/modal').then(m => m.openShareModal(ref)); }
const ICON = '<svg viewBox="0 0 24 24" aria-hidden="true"><path d="M12 3v12M7.5 7.5 12 3l4.5 4.5" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round" stroke-linejoin="round"/><path d="M5 12v6.5A2.5 2.5 0 0 0 7.5 21h9a2.5 2.5 0 0 0 2.5-2.5V12" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg>';
/** a small Share button for a list row or card */
export function shareButton(ref: ShareRef, label = 'SHARE', extra = ''): HTMLButtonElement {
  const b = document.createElement('button'); b.type = 'button'; b.className = 'shareBtn' + (extra ? ' ' + extra : ''); b.dataset.share = `${ref.kind}:${ref.id}`;
  b.setAttribute('aria-label', `Share ${label === 'SHARE' ? '' : label}`.trim()); b.title = 'Share · copy · post to X'; b.innerHTML = ICON + (label ? `<span>${label}</span>` : '');
  b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); openShare(ref); });
  return b;
}
export const shareButtonHtml = (ref: ShareRef, label = '') => `<button type="button" class="shareBtn${label ? '' : ' ico'}" data-share="${ref.kind}:${ref.id}" title="Share · copy · post to X" aria-label="Share">${ICON}${label ? `<span>${label}</span>` : ''}</button>`;
/** wire every [data-share] button inside a container that was built with innerHTML */
export function wireShare(root: ParentNode) {
  root.querySelectorAll<HTMLButtonElement>('button[data-share]').forEach(b => { if (b.dataset.wired) return; b.dataset.wired = '1';
    b.addEventListener('click', e => { e.preventDefault(); e.stopPropagation(); const s = b.dataset.share!; const i = s.indexOf(':'); openShare({ kind: s.slice(0, i) as ShareKind, id: s.slice(i + 1) }); }); });
}
let chipT = 0, chipLeft = 0;
const chipBlocked = () => /\b(dlg|journal|obsui|sharing)\b/.test(document.body.className);
/** a short-lived "Share this moment" chip after a discovery (new memory, journal entry, Gate, race record) */
export function shareChip(ref: ShareRef, label: string, ms = 8000) {
  let el = document.getElementById('shareChip') as HTMLButtonElement | null;
  if (!el) { el = document.createElement('button'); el.id = 'shareChip'; el.type = 'button'; document.body.appendChild(el);
    el.addEventListener('click', e => { e.stopPropagation(); const r = (el as any)._ref as ShareRef; el!.classList.remove('show'); if (r) openShare(r); }); }
  (el as any)._ref = ref; el.innerHTML = `${ICON}<span class="t">${label.replace(/[&<>"]/g, '')}</span><span class="go">SHARE</span>`; el.classList.add('show');
  chipLeft = ms; clearInterval(chipT);   /* counts down only while nothing covers it (a scene, the journal, a panel) */
  chipT = window.setInterval(() => { if (!chipBlocked()) chipLeft -= 250; if (chipLeft <= 0) { clearInterval(chipT); el!.classList.remove('show'); } }, 250);
}
