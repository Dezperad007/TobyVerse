// Single HUD layout manager: dedicated slots, one message at a time, compact mode on short screens.
// Source tracking and story stay elsewhere; this file only places and queues the chrome.

const $ = (id: string) => document.getElementById(id)!;
const blocked = () => document.body.classList.contains('dlg') || document.body.classList.contains('journal');

type Msg = { kind: 'toast' | 'tx'; text: string; ms: number };
const q: Msg[] = [];
let cur: Msg | null = null;
let tLeft = 0;
let txShown = 0;

export function say(s: string, ms = 3500) {
  // Always write the toast text immediately so combat hooks / tests can read #msg.
  $('msg').textContent = s;
  if (cur?.kind === 'tx') q.unshift({ kind: 'tx', text: cur.text, ms: Math.max(800, tLeft) });
  // Replace a current toast; don't pile two toasts
  cur = { kind: 'toast', text: s, ms };
  tLeft = ms;
  showCur();
}

export function transmit(text: string, _src?: string, secs = 5) {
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

export function tickHud(dt: number) {
  layoutHud();
  if (blocked()) { showCur(); return; } // pause the timer while a modal is up
  if (!cur) { promote(); return; }
  if (cur.kind === 'tx') {
    txShown = Math.min(cur.text.length, txShown + dt * 50);
    $('txText').textContent = cur.text.slice(0, Math.floor(txShown));
  }
  tLeft -= dt * 1000;
  if (tLeft <= 0) { finishCurrent(); promote(); }
}

export function initHud() {
  layoutHud();
  addEventListener('resize', layoutHud);
  window.visualViewport?.addEventListener('resize', layoutHud);
}
