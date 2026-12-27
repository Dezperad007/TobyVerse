import './startmenu.css';
import { trackPlay } from './track';
// Start menu: the title screen over the live Hub, with three save slots (Continue / New Journey / guarded Delete),
// the account + cloud pill, and quick sound / graphics toggles. Opening it never writes anything: the boot game
// behind it is held (no persist) until the player continues, and picking another slot reloads into that slot.
import { SLOT, SAVE_N, SLOT_NUMS, readRec, writeRec, deleteRec, notifySlots, setActiveSaveSlot, playNextLoad, takePlayFlag,
  setMenuOpen, menuIsOpen, holdPersist, markPlaying, isFrozen, persist, blankSave, save, type Save } from './save';
import { WORLDS, GATES } from './worlds';
import { acctView, openAccount } from './account';
import { activeStale, cloudAt } from './cloud';

export interface MenuHost {
  /** close the menu and play the slot already loaded */
  resume(): void;
  gfxLabel(): string; cycleGfx(): void;
  muted(): boolean; toggleMute(): void;
  /** M16: Blue-Lotus trail (null until the fifth rune is found) */
  trail?(): boolean | null; toggleTrail?(): void;
}
let host: MenuHost | null = null;
let root: HTMLElement | null = null;
let confirmN = 0, armT = 0, fromGame = false, leaving = false, note = '';
const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
const pl = (n: number, one: string, many: string) => (n === 1 ? one : many);

/** should the start menu greet this page load? (?menu=1 forces it, ?menu=0 / ?world= / a slot pick / automation skip it) */
export function wantStartMenu(): boolean {
  const q = new URLSearchParams(location.search);
  const skip = takePlayFlag();   // always consume the one-shot flag
  if (skip) return false;                         // a slot was just picked (or a login reload from inside the game)
  if (q.get('menu') === '1') return true;
  if (q.get('menu') === '0' || q.has('world')) return false;
  if ((navigator as any).webdriver) return false;   // automated test browsers go straight into play unless ?menu=1
  return true;
}

// ---------- slot summaries ----------
const ACTS = ['Act I · The Pond Remembers', 'Act II · Taboshi Rests in the Pond', 'Act III · The Rootwalker Walks', 'Act IV · The Spiral Turns'];
const sporesOf = (s: Save) => Object.entries(s.spores).reduce((a, [k, b]) => k === 'lab' ? a : a + b.length, 0);
const actGates = (s: Save, act: number) => GATES.filter(g => (g.act ?? 1) === act && g.world !== 'beyond').every(g => s.gates[g.world]);
function actOf(s: Save): number {
  const n = sporesOf(s);
  if (actGates(s, 3) && n >= 110 && actGates(s, 2)) return 4;
  if (actGates(s, 2) && n >= 60) return 3;
  if (actGates(s, 1) && n >= 20) return 2;
  return 1;
}
const playable = Object.values(WORLDS).filter(w => w.id !== 'hub' && w.id !== 'observatory' && !w.soon && !w.dev);
export function slotSummary(s: Save) {
  const gates = GATES.filter(g => g.world === 'beyond' ? !!s.flags.rune4 : !!s.gates[g.world]);
  const visited = playable.filter(w => s.flags['enter:' + w.id] || s.spores[w.id]?.length || (w.id === 'beyond' ? !!s.flags.rune4 : !!s.gates[w.id]) || (w.id === 'summerland' && !!s.flags.fifthRuneFound) || (w.id === 'rift' && !!s.flags.riftDone)).length;
  const act = actOf(s);
  const last = gates[gates.length - 1];
  return {
    spores: sporesOf(s), gates: gates.length, gatesOf: GATES.length, worlds: visited, worldsOf: playable.length, act,
    title: s.flags.epilogue ? 'Epilogue · The Stone Is Warm' : ACTS[act - 1],
    where: last ? `Latest Gate · ${last.name}` : s.flags.prologue ? 'Still-Water Garden' : 'A new journey begins',
    keepers: s.keepers.length,
  };
}
function when(iso: string | null | undefined): string {
  if (!iso) return 'Saved on this device';
  const d = new Date(iso); if (isNaN(+d)) return 'Saved on this device';
  const now = new Date(); const t = d.toLocaleTimeString(undefined, { hour: 'numeric', minute: '2-digit' });
  const day = (x: Date) => new Date(x.getFullYear(), x.getMonth(), x.getDate()).getTime();
  const dd = Math.round((day(now) - day(d)) / 86400000);
  if (dd === 0) { const m = Math.round((+now - +d) / 60000); return m < 1 ? 'Just now' : m < 60 ? `${m} min ago` : `Today, ${t}`; }
  if (dd === 1) return `Yesterday, ${t}`;
  return d.toLocaleDateString(undefined, { month: 'short', day: 'numeric', ...(d.getFullYear() !== now.getFullYear() ? { year: 'numeric' } : {}) }) + `, ${t}`;
}

// ---------- art ----------
const HUE = ['#36d654', '#7fe3ff', '#c9a8ff'];
const NUM = ['I', 'II', 'III', 'IV'];
function emblem(n: number, act: number | null): string {
  const c = HUE[n - 1];
  const spiral = 'M50 50a3 3 0 1 1 3 3 7 7 0 0 1-9.5-4.5 10.5 10.5 0 0 1 13.4-8 14 14 0 0 1 8 17.7 17.5 17.5 0 0 1-22.3 10';
  return `<svg class="emb" viewBox="0 0 100 100" aria-hidden="true"><defs><radialGradient id="eg${n}" cx="50%" cy="42%" r="60%"><stop offset="0" stop-color="${c}" stop-opacity=".55"/><stop offset=".6" stop-color="${c}" stop-opacity=".12"/><stop offset="1" stop-color="${c}" stop-opacity="0"/></radialGradient></defs>
    <circle cx="50" cy="50" r="47" fill="url(#eg${n})"/>
    <circle cx="50" cy="50" r="38" fill="none" stroke="${c}" stroke-opacity="${act ? '.85' : '.45'}" stroke-width="2.2" ${act ? '' : 'stroke-dasharray="4 5"'}/>
    <circle cx="50" cy="50" r="31" fill="rgba(4,18,14,.55)" stroke="${c}" stroke-opacity=".25" stroke-width="1"/>
    ${act ? `<g class="orb">${[0, 1, 2, 3].map(i => { const a = i * Math.PI / 2 - Math.PI / 2; const on = i < act; return `<circle cx="${(50 + Math.cos(a) * 38).toFixed(1)}" cy="${(50 + Math.sin(a) * 38).toFixed(1)}" r="${on ? 4.2 : 3}" fill="${on ? c : '#0b1a16'}" stroke="${c}" stroke-width="1.4"/>`; }).join('')}</g>
      <text x="50" y="58" text-anchor="middle" class="embNum" fill="#f2fff4">${NUM[act - 1]}</text>`
    : `<path d="${spiral}" fill="none" stroke="${c}" stroke-width="2.6" stroke-linecap="round" opacity=".8"/><path d="M50 38v24M38 50h24" stroke="#eafff0" stroke-width="3.2" stroke-linecap="round" opacity=".9"/>`}
  </svg>`;
}
const SPIRAL_LOGO = `<svg class="smLogo" viewBox="0 0 120 120" aria-hidden="true"><defs><linearGradient id="smLg" x1="0" y1="0" x2="1" y2="1"><stop offset="0" stop-color="#bfffd0"/><stop offset=".5" stop-color="#36d654"/><stop offset="1" stop-color="#7fe3ff"/></linearGradient></defs>
  <circle cx="60" cy="60" r="56" fill="none" stroke="url(#smLg)" stroke-opacity=".35" stroke-width="1.5"/>
  <path d="M60 60a4 4 0 1 1 4 4 9.5 9.5 0 0 1-13-6 14 14 0 0 1 18-11 19 19 0 0 1 11 24 24 24 0 0 1-31 13.5 28.5 28.5 0 0 1-16-37 33.5 33.5 0 0 1 43-18.5" fill="none" stroke="url(#smLg)" stroke-width="5" stroke-linecap="round"/>
  <circle cx="60" cy="60" r="3.2" fill="#eafff0"/></svg>`;

// ---------- render ----------
function card(n: number): string {
  const r = readRec(SLOT, n); const s = r.data;
  const active = n === SAVE_N && !!s;
  if (!s) return `<article class="slot empty" data-n="${n}" style="--hue:${HUE[n - 1]}">
      <div class="slTop"><span class="slNum">Slot ${n}</span></div>
      <div class="slBody">${emblem(n, null)}<div class="slInfo"><h3 class="slAct">Empty slot</h3><p class="slWhere">Begin at the Still-Water Garden with Sensei.</p></div></div>
      <div class="slBtns"><button class="smGo new" data-act="new" data-n="${n}" aria-label="New Journey in Slot ${n}">New Journey <span aria-hidden="true">▸</span></button></div>
    </article>`;
  const m = slotSummary(s);
  const at = s.played ?? (SLOT && n === 1 ? cloudAt(SLOT) : null);
  const conf = confirmN === n;
  return `<article class="slot occ${active ? ' active' : ''}${conf ? ' confirm' : ''}" data-n="${n}" style="--hue:${HUE[n - 1]}">
    <div class="slTop"><span class="slNum">Slot ${n}</span>${active ? '<span class="slBadge">Last played</span>' : ''}<span class="slTime">${esc(when(at))}</span></div>
    <div class="slBody">${emblem(n, m.act)}<div class="slInfo"><h3 class="slAct">${esc(m.title)}</h3><p class="slWhere">${esc(m.where)}</p></div></div>
    <dl class="slStats">
      <div class="st sp"><dt>Spores</dt><dd><i class="ico i-gold" aria-hidden="true"></i>${m.spores}</dd></div>
      <div class="st gt"><dt>Gates</dt><dd>${m.gates}<small>/${m.gatesOf}</small></dd></div>
      <div class="st wd"><dt>Worlds</dt><dd>${m.worlds}<small>/${m.worldsOf}</small></dd></div>
    </dl>
    ${conf ? `<div class="slConfirm" role="alertdialog" aria-label="Delete Slot ${n}?"><p><b>Delete Slot ${n}?</b> ${m.spores} ${pl(m.spores, 'spore', 'spores')} and ${m.gates} ${pl(m.gates, 'Gate', 'Gates')} will be erased from this slot${SLOT ? ' on every device' : ''}.</p>
        <div class="slBtns"><button class="smKeep" data-act="keep" data-n="${n}">Keep it</button><button class="smErase arming" data-act="erase" data-n="${n}" aria-label="Yes, delete Slot ${n}"><span class="fill" aria-hidden="true"></span><span class="lb">Delete</span></button></div></div>`
      : `<div class="slBtns"><button class="smGo" data-act="go" data-n="${n}" aria-label="Continue Slot ${n}">Continue <span aria-hidden="true">▸</span></button><button class="smDel" data-act="del" data-n="${n}" aria-label="Delete Slot ${n}" title="Delete this save"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M5 7h14M10 7V5h4v2M7 7l1 12h8l1-12" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round"/></svg></button></div>`}
  </article>`;
}
function pill(): string {
  const a = acctView();
  if (!a.name) return `<button id="smAcct" class="smPill guest" title="${esc(a.title)}"><span class="pav g" aria-hidden="true"></span><span class="ptx"><b>${a.phase === 'loading' ? 'Connecting…' : 'Playing as guest'}</b><small>${a.phase === 'error' ? 'Login unavailable right now · saves stay on this device' : 'Log in with Google or email to keep saves in the cloud'}</small></span></button>`;
  const cl = { off: ['', 'Signed in'], syncing: ['sync', 'Saving to the cloud…'], saved: ['ok', 'Saved to the cloud ✓'], offline: ['off', 'Offline · saved on this device'], error: ['err', 'Cloud paused · saved on this device'] }[a.cloud];
  return `<button id="smAcct" class="smPill in ${cl[0]}" title="${esc(a.title)}"><span class="pav" aria-hidden="true">${esc((a.name.trim()[0] || '?').toUpperCase())}</span><span class="ptx"><b>${esc(a.name)}</b><small><i class="cdot" aria-hidden="true"></i>${cl[1]}</small></span></button>`;
}
function render() {
  if (!root || !host) return;
  const muted = host.muted();
  root.querySelector('.smSlots')!.innerHTML = SLOT_NUMS.map(card).join('');
  root.querySelector('.smAcctWrap')!.innerHTML = pill();
  const q = root.querySelector('.smQuick')!;
  q.innerHTML = `<button id="smSnd" class="smChip${muted ? ' off' : ''}" aria-pressed="${!muted}"><i class="ci snd" aria-hidden="true"></i><span>Sound ${muted ? 'off' : 'on'}</span></button>
    <button id="smGfx" class="smChip"><i class="ci gfx" aria-hidden="true"></i><span><span class="gl">Graphics · </span>${esc(host.gfxLabel())}</span></button>`
    + (host.trail?.() != null ? `<button id="smTrail" class="smChip${host.trail!() ? '' : ' off'}" aria-pressed="${!!host.trail!()}"><i class="ci lotus" aria-hidden="true"></i><span>Lotus trail ${host.trail!() ? 'on' : 'off'}</span></button>` : '');
  { const n = root.querySelector('.smNote')!;
    n.textContent = note || (SLOT ? 'Your three slots sync to your account.' : 'Progress saves automatically on this device.');
    n.insertAdjacentHTML('beforeend', '<span class="smLegal"><a href="/privacy" target="_blank" rel="noopener">privacy</a> · <a href="/terms" target="_blank" rel="noopener">terms</a></span>'); }
  if (confirmN) { const b = root.querySelector('.smErase') as HTMLButtonElement | null; if (b) { b.disabled = true; clearTimeout(armT); armT = window.setTimeout(() => { b.disabled = false; b.classList.remove('arming'); }, 900); } }
}
function build() {
  root = document.createElement('div'); root.id = 'startMenu'; root.setAttribute('role', 'dialog'); root.setAttribute('aria-modal', 'true'); root.setAttribute('aria-label', 'TobyVerse — The Quantum Spiral');
  root.innerHTML = `<div class="smVeil" aria-hidden="true"></div>
    <div class="smWrap">
      <header class="smHead">${SPIRAL_LOGO}<h1 class="smTitle"><span class="w1">Toby</span><span class="w2">Verse</span></h1><p class="smSub"><span class="ln" aria-hidden="true"></span>The Quantum Spiral<span class="ln" aria-hidden="true"></span></p></header>
      <section class="smSlots" aria-label="Save slots"></section>
      <footer class="smFoot"><div class="smAcctWrap"></div><div class="smQuick"></div></footer>
      <p class="smNote" aria-live="polite"></p>
    </div>`;
  document.body.appendChild(root);
  root.addEventListener('click', onClick);
  addEventListener('tv:acct', () => { if (menuIsOpen()) { const w = root?.querySelector('.smAcctWrap'); if (w) w.innerHTML = pill(); } });
  addEventListener('tv:slots', () => { if (menuIsOpen() && !confirmN) render(); });
  addEventListener('keydown', e => {
    if (!menuIsOpen() || document.body.classList.contains('acct')) return;
    if ((e.code === 'Enter' || e.code === 'NumpadEnter') && !confirmN && !(e.target as HTMLElement)?.closest?.('button')) { const b = root?.querySelector('.slot.active .smGo') as HTMLButtonElement | null; if (b) { e.preventDefault(); b.click(); } return; }
    if (e.code === 'Escape') { if (confirmN) { confirmN = 0; render(); } else if (fromGame) resumeHere(); e.stopImmediatePropagation(); }
  }, true);
}
function onClick(e: Event) {
  const b = (e.target as HTMLElement).closest('button') as HTMLButtonElement | null; if (!b || !host || leaving) return;
  if (b.id === 'smAcct') { openAccount(); return; }
  if (b.id === 'smSnd') { host.toggleMute(); render(); return; }
  if (b.id === 'smGfx') { host.cycleGfx(); render(); return; }
  if (b.id === 'smTrail') { host.toggleTrail?.(); render(); return; }
  const n = +(b.dataset.n || 0); const act = b.dataset.act;
  if (!n || !act) return;
  if (act === 'go') pick(n);
  else if (act === 'new') newJourney(n);
  else if (act === 'del') { confirmN = n; note = ''; render(); (root?.querySelector('.smKeep') as HTMLElement | null)?.focus(); }
  else if (act === 'keep') { confirmN = 0; render(); }
  else if (act === 'erase' && !b.disabled) { confirmN = 0; deleteRec(SLOT, n); note = `Slot ${n} cleared. It's ready for a new journey.`; render(); }
}
/** carry this device's sound + graphics settings into the slot we are switching to (device-only fields) */
function carryDevice(n: number) {
  const r = readRec(SLOT, n); if (!r.data) return;
  if (r.data.muted === save.muted && r.data.quality === save.quality) return;
  writeRec(SLOT, n, { gen: r.gen, data: { ...r.data, muted: save.muted, quality: save.quality } });
}
function leave(n: number) {
  leaving = true; persist(); setActiveSaveSlot(SLOT, n); playNextLoad();
  root?.classList.add('leaving'); setTimeout(() => location.reload(), 380);
}
function pick(n: number) {
  if (n === SAVE_N && !isFrozen() && !activeStale()) { resumeHere(); return; }
  carryDevice(n); leave(n);
}
function newJourney(n: number) {
  const r = readRec(SLOT, n); if (r.data) return;
  const f = blankSave(); f.muted = save.muted; f.quality = save.quality; f.played = new Date().toISOString();
  writeRec(SLOT, n, { gen: r.gen, data: f }); notifySlots(); leave(n);
}
function resumeHere() {
  if (!host) return;
  root?.classList.remove('show'); document.body.classList.remove('startmenu'); setMenuOpen(false); confirmN = 0; note = '';
  markPlaying(); trackPlay(); holdPersist(false); host.resume();
}
export function initStartMenu(h: MenuHost, show: boolean) {
  host = h; build();
  if (show) openStartMenu(false); else { markPlaying(); trackPlay(); }
  (window as any).__startMenu = { open: () => openStartMenu(true), get on() { return menuIsOpen(); }, pick, newJourney, slots: () => SLOT_NUMS.map(n => { const r = readRec(SLOT, n); return { n, gen: r.gen, data: r.data ? slotSummary(r.data) : null }; }), active: SAVE_N };
}
/** show the start menu (boot, or the in-game SAVES button) */
export function openStartMenu(inGame = true) {
  if (!root) return;
  fromGame = inGame; confirmN = 0; note = ''; leaving = false;
  if (inGame) persist();   // everything so far is on disk before the slots are shown
  setMenuOpen(true); document.body.classList.add('startmenu'); render(); root.classList.add('show');
}
export const startMenuOn = () => menuIsOpen();
