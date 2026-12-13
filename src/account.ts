// Optional account login (Google or a wallet, via Privy). Guests play exactly as before; nothing is gated.
// The Privy SDK is a separate lazy chunk: guests never download it unless they tap LOGIN, and returning
// account holders get it in the background a few seconds after the game is already running.
import { save, persist, SLOT, SAVE_N, setActiveSlot, anySlot, writeRec, readRec, blankSave, totalSpores, menuIsOpen, playNextLoad, setActiveSaveSlot, activeSaveSlot, SLOT_NUMS, type Save } from './save';
import { WORLDS, GATES } from './worlds';
import type { PrivyState } from './privy-island';
import { startCloud, peekCloud, markSynced, resetMeta, retryCloud, covers, flushCloud, stopCloud, cloudState, localDoc, writeDoc, type CloudStatus, type Summary } from './cloud';
import type { User } from '@privy-io/react-auth';
import { shareButton, shareOpen } from './sharehook';

export const PRIVY_APP_ID = 'cmx8g2yzx020b0hjyrwff0enc';
/** External wallet login/linking is switched off for now (Google and email only). Flip to true to bring it back; the Privy dashboard must allow it too. */
export const WALLET_LOGIN = false;
const PROFILE_KEY = 'tobyverse.acct';
interface Profile { id: string; name: string; via: string }
const $ = (id: string) => document.getElementById(id)!;
let toast: (m: string, ms?: number) => void = () => {};
let st: PrivyState | null = null;
let phase: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
let wantLogin = false, switching = false, readyTimer = 0;
let panelOpen = false, choosing = false;
let cloud: CloudStatus = 'off', cloudAt: string | undefined, savedFlash = 0;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const shortAddr = (a: string) => a && a.startsWith('0x') && a.length > 12 ? `0x${a.slice(2, 6).toUpperCase()}…${a.slice(-4).toUpperCase()}` : a;
const walletLabel = (t?: string) => ({ base_account: 'Base Account', coinbase_wallet: 'Coinbase Wallet', coinbase_smart_wallet: 'Base smart wallet', metamask: 'MetaMask', wallet_connect: 'WalletConnect', wallet_connect_v2: 'WalletConnect', rainbow: 'Rainbow', phantom: 'Phantom' } as Record<string, string>)[t ?? ''] ?? 'Wallet';
function profileOf(u: User): Profile {
  const g = u.google; const w = u.wallet; const m = u.email;
  if (g) return { id: u.id, name: g.name || g.email || 'Player', via: 'Google' };
  if (m) return { id: u.id, name: m.address, via: 'Email' };
  if (w) return { id: u.id, name: shortAddr(w.address), via: walletLabel(w.walletClientType) };
  return { id: u.id, name: 'Player', via: 'Account' };
}
const cached = (): Profile | null => { try { const p = JSON.parse(localStorage.getItem(PROFILE_KEY) || 'null'); return p && p.id === SLOT ? p : null; } catch { return null; } };
const cache = (p: Profile | null) => { try { if (p) localStorage.setItem(PROFILE_KEY, JSON.stringify(p)); else localStorage.removeItem(PROFILE_KEY); } catch { /* ignore */ } };
const initial = (name: string) => { const n = name.startsWith('0x') ? name.slice(2) : name; return (n.trim()[0] || '?').toUpperCase(); };
const busy = () => panelOpen || !!st?.modalOpen;
function syncPause() { document.body.classList.toggle('acct', busy()); }

// ---------- HUD button ----------
function paint() {
  const b = $('bAcct'); const p = (st?.ready && st.authenticated && st.user) ? profileOf(st.user) : SLOT ? cached() : null;
  b.classList.toggle('in', !!p); b.classList.toggle('wait', phase === 'loading' && !p);
  if (p) {
    const c = CLOUD_LABEL[cloud]; const flash = cloud === 'saved' && Date.now() < savedFlash;
    b.innerHTML = `<span class="av">${esc(initial(p.name))}</span><span class="nm">${esc(p.name)}</span>` +
      (cloud === 'off' ? '' : `<span class="cl ${cloud}${flash ? ' flash' : ''}" aria-live="polite"><span class="ct">${c.text}</span>☁</span>`);
    b.title = `${p.name} · profile${cloud === 'off' ? '' : ' · ' + c.title}`;
  }
  else { b.textContent = phase === 'loading' ? 'LOGIN…' : 'LOGIN'; b.title = phase === 'error' ? 'Login is unavailable right now. You can keep playing as a guest.' : `Log in with Google or email${WALLET_LOGIN ? ' or a wallet' : ''} (optional)`; }
  dispatchEvent(new Event('tv:acct'));
}
/** what the start menu's account pill shows */
export function acctView(): { name: string | null; via: string; cloud: CloudStatus; phase: typeof phase; title: string } {
  const p = (st?.ready && st.authenticated && st.user) ? profileOf(st.user) : SLOT ? cached() : null;
  return { name: p?.name ?? null, via: p?.via ?? '', cloud, phase, title: $('bAcct').title };
}
/** the start menu's account pill: the same as pressing the LOGIN / profile button */
export const openAccount = () => $('bAcct').click();

const CLOUD_LABEL: Record<CloudStatus, { text: string; title: string }> = {
  off: { text: '', title: '' }, syncing: { text: 'Saving', title: 'Saving to the cloud…' }, saved: { text: 'Saved', title: 'Saved to the cloud' },
  offline: { text: 'Offline', title: 'Can’t reach the cloud right now; progress is safe on this device and will upload when you’re back online' },
  error: { text: 'Local', title: 'Cloud save needs you to log in again; progress is safe on this device' },
};
export const fmtWhen = (iso: string | null | undefined) => { if (!iso) return 'just now'; const d = new Date(iso); if (isNaN(+d)) return 'unknown time';
  return d.toLocaleString(undefined, { month: 'short', day: 'numeric', hour: 'numeric', minute: '2-digit' }); };
const cloudUi = {
  status(c: CloudStatus, info: { at?: string }) { const was = cloud; cloud = c; cloudAt = info.at; if (c === 'saved' && was !== 'saved') { savedFlash = Date.now() + 2600; setTimeout(paint, 2700); } paint(); if (panelOpen && !choosing && !switching) renderPanel(); },
  choose: (c: Summary, d: Summary, slot?: number) => openChoose(c, d, slot),
  toast: (m: string, ms?: number) => toast(m, ms),
  slots: () => dispatchEvent(new Event('tv:slots')),
};
const pl = (n: number, one: string, many: string) => (n === 1 ? one : many);
const sum = (x: Summary) => `<b>${x.spores}</b> ${pl(x.spores, 'spore', 'spores')} · <b>${x.gates}</b> of ${GATES.length} Gates · <b>${x.keepers}</b> ${pl(x.keepers, 'Keeper', 'Keepers')}`;
function openChoose(c: Summary, d: Summary, slot?: number): Promise<'cloud' | 'device'> {
  choosing = true;
  showPanel(`<div id="acctTop"><b>Two saves found${slot ? ` · Slot ${slot}` : ''}</b></div>
    <p class="aq">${slot ? `Your Slot ${slot} journey` : 'Your journey'} moved on in two places. Which one should continue?</p>
    <div class="achoose"><button id="aKeepCloud" class="opt"><span class="ot">☁ Cloud save from ${esc(fmtWhen(c.at))}</span><span class="os">${sum(c)}</span></button>
    <button id="aKeepDev" class="opt"><span class="ot">This device</span><span class="os">${sum(d)}</span></button></div>
    <p class="anote">The one you don't pick is replaced.</p>`);
  return new Promise(res => {
    const done = (v: 'cloud' | 'device') => { choosing = false; $('acct').classList.remove('show'); panelOpen = false; syncPause(); res(v); };
    $('aKeepCloud').addEventListener('click', () => done('cloud'));
    $('aKeepDev').addEventListener('click', () => done('device'));
  });
}

// ---------- the Privy chunk ----------
function load(): Promise<void> {
  if (phase === 'loading' || phase === 'ready') return Promise.resolve();
  phase = 'loading'; paint();
  clearTimeout(readyTimer); readyTimer = window.setTimeout(() => { if (!st?.ready) fail(); }, 15000);
  // (test seam: the local suites supply a fake island instead of the real Privy chunk)
  return ((window as any).__testIsland ? Promise.resolve((window as any).__testIsland as typeof import('./privy-island')) : import('./privy-island')).then(m => { m.mountPrivy(PRIVY_APP_ID, { onState, onLogin: () => {}, onError }, { wallets: WALLET_LOGIN }); }).catch(() => fail());
}
function fail() {
  if (phase === 'ready' && st?.ready) return;
  phase = 'error'; paint(); if (panelOpen && !switching) renderPanel();
  if (wantLogin) toast('Login can’t be reached right now (offline or blocked). Keep playing; progress still saves on this device.', 4200);
  wantLogin = false;
}
function onError(code: string) { if (code !== 'exited_auth_flow') toast('Login didn’t finish. You can try again any time.', 3000); wantLogin = false; }
function onState(s: PrivyState) {
  st = s; if (s.ready) { phase = 'ready'; clearTimeout(readyTimer); }
  syncPause(); paint(); if (panelOpen && !switching && !choosing) renderPanel();   // never repaint over a card that is mid-flow
  if (!s.ready || switching) return;
  if (s.authenticated && s.user) { const p = profileOf(s.user); if (p.id === SLOT) { cache(p); startCloud(SLOT, s.getToken, cloudUi); } else beginSwitch(s.user, s.getToken); return; }
  if (SLOT) { sessionEnded(); return; }
  if (wantLogin) { wantLogin = false; s.login(); }
}

// ---------- slots ----------
const sporesIn = (s: Save) => Object.entries(s.spores).reduce((a, [k, b]) => k === 'lab' ? a : a + b.length, 0);
const hasProgress = (s: Save) => sporesIn(s) > 0 || Object.values(s.gates).some(Boolean) || !!s.decode || s.keepers.length > 0 || Object.keys(s.flags).some(k => k.startsWith('enter:'));
/** any of the guest save slots on this device holds progress */
const guestProgress = () => SLOT === null && SLOT_NUMS.some(n => { const r = readRec(null, n).data; return !!r && hasProgress(r); });
function reloadInto(uid: string | null, msg: string) {
  switching = true; persist();
  // the account starts in the same save slot number unless it already remembers one
  if (uid && activeSaveSlot(uid) === 1 && SAVE_N !== 1 && !anySlot(uid)) setActiveSaveSlot(uid, SAVE_N);
  setActiveSlot(uid); toast(msg, 4000);
  if (!menuIsOpen()) playNextLoad();   // logged in from inside the game: come back to the game, not the start menu
  setTimeout(() => location.reload(), 650);
}
function freshFor(): Save { const f = blankSave(); f.muted = save.muted; f.quality = save.quality; return f; }
/** copy every guest save slot into an account (the guest copies stay on this device too) */
function copyGuestTo(uid: string) { persist(); writeDoc(uid, localDoc(null)); if (!SLOT_NUMS.some(n => readRec(uid, n).data)) writeRec(uid, 1, { gen: 0, data: freshFor() }); }
async function beginSwitch(u: User, tokenFn: () => Promise<string | null>) {
  const p = profileOf(u); switching = true; cache(p);
  if (anySlot(p.id)) { reloadInto(p.id, `Welcome back, ${p.name}. Loading your progress…`); return; }
  // first time on this device: look for a cloud save, and always bring this device's progress along (nothing is ever lost)
  toast('Setting up your account…', 2500);
  const c = await peekCloud(tokenFn);
  persist();
  const guest = guestProgress() ? localDoc(null) : null;
  resetMeta(p.id);
  if (c) {
    if (guest && !covers(c.save, guest)) {
      // this device has progress the cloud lacks: start the account from this device; the first sync merges slot by slot or asks
      copyGuestTo(p.id); reloadInto(p.id, `Welcome back, ${p.name}. Combining this device with your cloud save…`); return;
    }
    writeDoc(p.id, c.save); markSynced(p.id, c);   // a v3 cloud save lands in Slot 1; slotted cloud saves fill all three
    reloadInto(p.id, `Welcome back, ${p.name}. Loading your cloud save…`); return;
  }
  if (guest) { copyGuestTo(p.id); reloadInto(p.id, `Welcome, ${p.name}. Your progress is now saving to this account.`); return; }
  writeRec(p.id, 1, { gen: 0, data: freshFor() }); setActiveSaveSlot(p.id, 1); reloadInto(p.id, `Welcome, ${p.name}. Your journey now saves to this account.`);
}
function openCarry(p: Profile) {
  const gates = GATES.filter(g => save.gates[g.world]).length;
  showPanel(`<div id="acctTop"><b>Bring your progress?</b></div>
    <p class="aq">This account has no saved journey yet. Carry this device's progress over to it?</p>
    <ul class="asum"><li><b>${totalSpores()}</b> Lotus ${pl(totalSpores(), 'Spore', 'Spores')}</li><li><b>${gates}</b> of ${GATES.length} Gates</li><li><b>${save.keepers.length}</b> ${pl(save.keepers.length, 'Keeper', 'Keepers')} met</li></ul>
    <div class="arow"><button id="aCarry" class="pri">CARRY IT OVER</button><button id="aFresh">START FRESH</button></div>
    <p class="anote">Either way, the guest progress stays on this device too.</p>`);
  $('aCarry').addEventListener('click', () => { copyGuestTo(p.id); reloadInto(p.id, `Progress carried over, ${p.name}.`); });
  $('aFresh').addEventListener('click', () => { persist(); writeRec(p.id, 1, { gen: 0, data: freshFor() }); setActiveSaveSlot(p.id, 1); reloadInto(p.id, `Fresh start, ${p.name}.`); });
}
function sessionEnded() {
  cache(null); switching = true; persist(); setActiveSlot(null);
  showPanel(`<div id="acctTop"><b>Signed out</b></div><p class="aq">Your login session ended, so you're playing as a guest now. Log in again any time to pick up your account's progress.</p>
    <div class="arow"><button id="aOk" class="pri">OK</button></div>`);
  $('aOk').addEventListener('click', () => location.reload());
}

// ---------- profile panel ----------
function showPanel(html: string) { lastHtml = ''; $('acctBox').innerHTML = html; $('acct').classList.add('show'); panelOpen = true; syncPause(); }
export function closePanel() { if (switching || choosing) return; $('acct').classList.remove('show'); panelOpen = false; syncPause(); }
export const accountOpen = () => busy();
function progressHtml() {
  const visited = Object.values(WORLDS).filter(w => w.id !== 'hub' && !w.soon && !w.dev && (save.flags['enter:' + w.id] || save.spores[w.id]?.length || save.gates[w.id])).length;
  const worlds = Object.values(WORLDS).filter(w => w.id !== 'hub' && !w.soon && !w.dev).length;
  const gates = GATES.filter(g => save.gates[g.world]).length;
  return `<ul class="asum"><li><b>${totalSpores()}</b> Lotus ${pl(totalSpores(), 'Spore', 'Spores')}</li><li><b>${gates}</b> of ${GATES.length} Gates</li><li><b>${visited}</b> of ${worlds} ${pl(worlds, 'world', 'worlds')} visited</li><li><b>${save.keepers.length}</b> ${pl(save.keepers.length, 'Keeper', 'Keepers')} met</li></ul>`;
}
let lastHtml = '';
function renderPanel() {
  if (choosing) return;   // never replace the save choice with the profile
  const u = st?.user; const p = u ? profileOf(u) : cached();
  if (!p) { closePanel(); return; }
  const linked = (u?.linkedAccounts ?? []).map(a => {
    const x = a as unknown as { type: string; email?: string; name?: string; address?: string; walletClientType?: string };
    if (x.type === 'google_oauth') return `<li><span class="at">Google</span> ${esc(x.email || x.name || '')}</li>`;
    if (x.type === 'email') return `<li><span class="at">Email</span> ${esc(x.email || x.address || '')}</li>`;
    if (x.type === 'wallet' || x.type === 'smart_wallet') return `<li><span class="at">${esc(walletLabel(x.walletClientType))}</span> <code>${esc(shortAddr(x.address || ''))}</code></li>`;
    return '';
  }).join('');
  const ok = !!(st?.ready && st.authenticated);
  const hasG = !!u?.google;
  const html = `<div id="acctTop"><span class="av big">${esc(initial(p.name))}</span><div><b>${esc(p.name)}</b><div class="via">Signed in with ${esc(p.via)}</div></div><button id="aClose">CLOSE ✕</button></div>
    <h4>Linked accounts</h4><ul class="alink">${linked || (phase === 'error' ? '<li class="dim">Can’t reach login right now. Your progress is safe on this device.</li>' : '<li class="dim">Connecting…</li>')}</ul>
    <h4>Your journey</h4>${progressHtml()}
    <div class="arow">${ok && !hasG ? '<button id="aLinkG">LINK GOOGLE</button>' : ''}${ok && WALLET_LOGIN ? '<button id="aLinkW">LINK A WALLET</button>' : ''}${ok && (cloud === 'error' || cloud === 'offline') ? '<button id="aRetry" class="pri">RETRY SYNC</button>' : ''}<button id="aOut" class="warn">LOG OUT</button></div>
    <p class="anote">${cloudNote()}</p>
    <p class="alegal"><a href="/privacy" target="_blank" rel="noopener">privacy</a> · <a href="/terms" target="_blank" rel="noopener">terms</a></p>`;
  if (html === lastHtml && $('acctBox').firstElementChild) return;   // nothing changed: leave the card (and any button being pressed) alone
  lastHtml = html; $('acctBox').innerHTML = html;

  $('aClose').addEventListener('click', closePanel);
  { const row = $('acctBox').querySelector('.asum'); if (row && !document.getElementById('aShare')) { const b = shareButton({ kind: 'journey', id: 'me' }, 'SHARE MY JOURNEY'); b.id = 'aShare'; row.after(b); } }
  document.getElementById('aLinkG')?.addEventListener('click', () => st?.linkGoogle());
  document.getElementById('aLinkW')?.addEventListener('click', () => st?.linkWallet());
  document.getElementById('aRetry')?.addEventListener('click', () => { retryCloud(); });
  $('aOut').addEventListener('click', async () => { $('aOut').textContent = 'LOGGING OUT…'; switching = true; await flushCloud().catch(() => {}); stopCloud(); try { if (st?.authenticated) await st.logout(); } catch { /* still drop the slot */ } cache(null); persist(); setActiveSlot(null); location.reload(); });
}
const ago = (iso?: string | null) => { if (!iso) return 'just now'; const t = +new Date(iso); if (isNaN(t)) return 'just now'; const m = Math.round((Date.now() - t) / 60000);
  return m < 1 ? 'just now' : m < 60 ? `${m} min ago` : fmtWhen(iso); };
function cloudNote() {
  if (cloud === 'saved') return `☁ Saved to the cloud ✓ · ${esc(ago(cloudAt))}. Log in with the same account on any device to continue.`;
  if (cloud === 'syncing') return '☁ Saving to the cloud…';
  if (cloud === 'offline') return '☁ Can’t reach the cloud right now. Progress is safe on this device and uploads when you’re back online (retrying).';
  if (cloud === 'error') return '☁ Cloud save paused: your login needs a refresh. Progress is safe on this device. Try RETRY SYNC, or log out and back in.';
  if (phase === 'error') return 'Login can’t be reached right now. Progress is safe on this device and will sync when it reconnects.';
  return '☁ Connecting to your cloud save…';
}
function openProfile() { showPanel(''); renderPanel(); if (phase !== 'ready') load(); }

export function initAccount(opts: { toast: (m: string, ms?: number) => void }) {
  toast = opts.toast;
  $('bAcct').addEventListener('click', () => {
    if (switching) return;
    if (SLOT || (st?.ready && st.authenticated)) { openProfile(); return; }
    if (phase === 'ready' && st) { st.login(); return; }
    wantLogin = true; phase = phase === 'error' ? 'idle' : phase; load();
  });
  $('acct').addEventListener('click', e => { if (e.target === $('acct')) closePanel(); });
  addEventListener('keydown', e => { if (panelOpen && e.code === 'Escape' && !shareOpen()) closePanel(); }, true);
  paint();
  (window as any).__acct = { get phase() { return phase; }, slot: SLOT, previewCarry: (p: Profile) => openCarry(p), openProfile, cloud: cloudState, previewChoose: openChoose,
    /** test hook: start cloud sync with a supplied token source (used by the local suites; real logins go through Privy) */
    startCloudWith: (fn: () => Promise<string | null>) => SLOT && startCloud(SLOT, fn, cloudUi) };
  // coming back from Google's sign-in page: finish the login right away instead of waiting for another tap
  if (/[?&]privy_oauth_(code|state)=/.test(location.search)) load();
  // returning account holders: confirm the session in the background once the game is up
  if (SLOT) { const go = () => load(); setTimeout(() => ("requestIdleCallback" in window ? (window as any).requestIdleCallback(go, { timeout: 2000 }) : go()), 800); }
}
