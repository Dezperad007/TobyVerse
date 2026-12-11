// Single HUD layout manager: dedicated slots, one message at a time, compact mode on short screens.
// Source tracking and story stay elsewhere; this file only places and queues the chrome.

import { touchify } from './hints';
import { input } from './input';
const $ = (id: string) => document.getElementById(id)!;
const blocked = () => document.body.classList.contains('dlg') || document.body.classList.contains('journal');

type Msg = { kind: 'toast' | 'tx'; text: string; ms: number };
const q: Msg[] = [];
let cur: Msg | null = null;
let tLeft = 0;
let txShown = 0;

export function say(s: string, ms = 3500) {
  s = touchify(s);
  // Always write the toast text immediately so combat hooks / tests can read #msg.
  $('msg').textContent = s;
  if (cur?.kind === 'tx') q.unshift({ kind: 'tx', text: cur.text, ms: Math.max(800, tLeft) });
  // Replace a current toast; don't pile two toasts
  cur = { kind: 'toast', text: s, ms };
  tLeft = ms;
  showCur();
}

export function transmit(text: string, _src?: string, secs = 5) {
  text = touchify(text);
  (window as any).__lastTx = text;
  const msg: Msg = { kind: 'tx', text, ms: secs * 1000 };
  if (!cur && !blocked()) { cur = msg; tLeft = msg.ms; txShown = 0; showCur(); }
  else q.push(msg);
}

export function clearMessages() {
  q.length = 0; cur = null; tLeft = 0; txShown = 0;
  $('msg').textContent = '';
  $('txText').textContent = '';
  $('tx').classList.remove('show');
  $('msg').classList.remove('show');
}

function showCur() {
  const hide = blocked() || !cur;
  const txOn = !hide && cur!.kind === 'tx';
  const toastOn = !hide && cur!.kind === 'toast';
  $('tx').classList.toggle('show', txOn);
  $('msg').classList.toggle('show', toastOn);
  if (txOn) {
    if (txShown === 0) $('txText').textContent = '';
  } else if (!txOn) {
    /* keep last typwriter text only while shown */
  }
  if (toastOn) $('msg').textContent = cur!.text;
}

function finishCurrent() {
  if (cur?.kind === 'toast' && $('msg').textContent === cur.text) $('msg').textContent = '';
  cur = null; tLeft = 0; txShown = 0;
  $('tx').classList.remove('show');
  $('msg').classList.remove('show');
  $('txText').textContent = '';
}

function promote() {
  if (blocked() || cur) return;
  const next = q.shift();
  if (!next) return;
  cur = next; tLeft = next.ms; txShown = 0;
  showCur();
}

export function layoutHud() {
  const vh = Math.round(window.visualViewport?.height ?? innerHeight);
  const vw = Math.round(window.visualViewport?.width ?? innerWidth);
  document.body.classList.toggle('compact', vh <= 560 || (vh <= 640 && vw <= 1100));
  document.body.classList.toggle('short', vh <= 430);
  document.body.classList.toggle('narrow', vw <= 820);
  showCur();
}

let clock = 0, lastMove = -9, isMoving = false;
export function tickHud(dt: number) {
  layoutHud();
  clock += dt; if (Math.hypot(input.x, input.y) > 0.12) lastMove = clock;
  const mv = clock - lastMove < 1.2; if (mv !== isMoving) { isMoving = mv; document.body.classList.toggle('moving', mv); } // the info card fades while you run
  if (menuOpen && blocked()) setMenu(false);
  if (blocked()) { showCur(); return; } // pause the timer while a modal is up
  if (!cur) { promote(); return; }
  if (cur.kind === 'tx') {
    txShown = Math.min(cur.text.length, txShown + dt * 50);
    $('txText').textContent = cur.text.slice(0, Math.floor(txShown));
  }
  tLeft -= dt * 1000;
  if (tLeft <= 0) { finishCurrent(); promote(); }
}

let menuOpen = false;
export function setMenu(on: boolean) {
  menuOpen = on; document.body.classList.toggle('menuopen', on); $('bMenu').setAttribute('aria-expanded', String(on));
  if (on) (input as any)._release?.(); // a thumb still on the stick or JUMP lets go when the sheet opens
}
function initMenu() {
  $('bMenu').addEventListener('click', () => setMenu(!menuOpen));
  $('menuClose').addEventListener('click', () => setMenu(false));
  $('menuScrim').addEventListener('click', () => setMenu(false));
  for (const id of ['bHub', 'b2P', 'bKeeper', 'bAcct', 'bTitle', 'bLog', 'bBoard', 'bPhoto']) $(id).addEventListener('click', () => setMenu(false)); // the button's own action still runs; SFX and GFX stay open so you see them change
  addEventListener('keydown', e => { if (e.code === 'Escape' && menuOpen) setMenu(false); });
}

export function initHud() {
  initMenu();
  layoutHud();
  addEventListener('resize', layoutHud);
  window.visualViewport?.addEventListener('resize', layoutHud);
}

// ---- beautify pass helpers ----
const calm = () => matchMedia('(prefers-reduced-motion: reduce)').matches;
/** a HUD number: the real value lands in #id at once (readers and tests see it); the visible twin counts up and pops */
export function num(id: string, n: number) {
  const el = $(id), v = String(n); if (el.textContent === v) return;
  const prev = Number(el.textContent) || 0; el.textContent = v;
  const tw = el.nextElementSibling as HTMLElement | null; if (!tw || !tw.classList.contains('cu')) return;
  if (calm() || n <= prev || document.hidden) { tw.textContent = v; return; }
  const t0 = performance.now(), dur = Math.min(900, 160 + 90 * (n - prev)), tok = String(t0); tw.dataset.tok = tok;
  const f = (t: number) => { if (tw.dataset.tok !== tok) return; const k = Math.min(1, (t - t0) / dur), e = 1 - (1 - k) ** 3;
    tw.textContent = String(Math.round(prev + (n - prev) * e)); if (k < 1) requestAnimationFrame(f); else { tw.textContent = v; tw.classList.remove('pop'); void tw.offsetWidth; tw.classList.add('pop'); } };
  requestAnimationFrame(f);
}
const ICONS: [string, string][] = [['🌀', 'i-spiral'], ['🌱', 'i-sprout'], ['🪷', 'i-lotus']];
/** text with a leading emoji becomes an SVG icon + the words (same words, consistent look on every phone) */
export function iconText(el: HTMLElement, text: string, fallback = '') {
  let ico = fallback, t = text;
  for (const [e, c] of ICONS) if (t.startsWith(e)) { ico = c; t = t.slice(e.length).trimStart(); break; }
  const key = ico + '|' + t; if (el.dataset.k === key) return; el.dataset.k = key;
  el.textContent = ''; if (!t) return;
  if (ico) { const i = document.createElement('span'); i.className = 'ico ' + ico; i.setAttribute('aria-hidden', 'true'); el.appendChild(i); }
  el.appendChild(document.createTextNode(t));
}
