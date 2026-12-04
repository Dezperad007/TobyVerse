// Optional account login (Google or a wallet, via Privy). Guests play exactly as before; nothing is gated.
// The Privy SDK is a separate lazy chunk: guests never download it unless they tap LOGIN, and returning
// account holders get it in the background a few seconds after the game is already running.
import { save, persist, SLOT, setActiveSlot, slotExists, readSlot, writeSlot, blankSave, totalSpores, type Save } from './save';
import { WORLDS, GATES } from './worlds';
import type { PrivyState } from './privy-island';
import type { User } from '@privy-io/react-auth';

export const PRIVY_APP_ID = 'cmx8g2yzx020b0hjyrwff0enc';
const PROFILE_KEY = 'tobyverse.acct';
interface Profile { id: string; name: string; via: string }
const $ = (id: string) => document.getElementById(id)!;
let toast: (m: string, ms?: number) => void = () => {};
let st: PrivyState | null = null;
let phase: 'idle' | 'loading' | 'ready' | 'error' = 'idle';
let wantLogin = false, switching = false, readyTimer = 0;
let panelOpen = false;

const esc = (s: string) => s.replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]!));
export const shortAddr = (a: string) => a && a.startsWith('0x') && a.length > 12 ? `0x${a.slice(2, 6).toUpperCase()}…${a.slice(-4).toUpperCase()}` : a;
const walletLabel = (t?: string) => ({ base_account: 'Base Account', coinbase_wallet: 'Coinbase Wallet', coinbase_smart_wallet: 'Base smart wallet', metamask: 'MetaMask', wallet_connect: 'WalletConnect', wallet_connect_v2: 'WalletConnect', rainbow: 'Rainbow', phantom: 'Phantom' } as Record<string, string>)[t ?? ''] ?? 'Wallet';
function profileOf(u: User): Profile {
  const g = u.google; const w = u.wallet;
  if (g) return { id: u.id, name: g.name || g.email || 'Player', via: 'Google' };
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
  if (p) { b.innerHTML = `<span class="av">${esc(initial(p.name))}</span><span class="nm">${esc(p.name)}</span>`; b.title = `${p.name} · profile`; }
  else { b.textContent = phase === 'loading' ? 'LOGIN…' : 'LOGIN'; b.title = phase === 'error' ? 'Login is unavailable right now. You can keep playing as a guest.' : 'Log in with Google or a wallet (optional)'; }
}

// ---------- the Privy chunk ----------
function load(): Promise<void> {
  if (phase === 'loading' || phase === 'ready') return Promise.resolve();
  phase = 'loading'; paint();
  clearTimeout(readyTimer); readyTimer = window.setTimeout(() => { if (!st?.ready) fail(); }, 15000);
  return import('./privy-island').then(m => { m.mountPrivy(PRIVY_APP_ID, { onState, onLogin: () => {}, onError }); }).catch(() => fail());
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
  syncPause(); paint(); if (panelOpen) renderPanel();
  if (!s.ready || switching) return;
  if (s.authenticated && s.user) { const p = profileOf(s.user); if (p.id === SLOT) cache(p); else beginSwitch(s.user); return; }
  if (SLOT) { sessionEnded(); return; }
  if (wantLogin) { wantLogin = false; s.login(); }
}

// ---------- slots ----------
const hasProgress = (s: Save) => totalSpores() > 0 || Object.values(s.gates).some(Boolean) || !!s.decode || s.keepers.length > 0 || Object.keys(s.flags).some(k => k.startsWith('enter:'));
function reloadInto(uid: string | null, msg: string) {
  switching = true; persist(); setActiveSlot(uid); toast(msg, 4000);
  setTimeout(() => location.reload(), 650);
}
function freshFor(): Save { const f = blankSave(); f.muted = save.muted; f.quality = save.quality; return f; }
function beginSwitch(u: User) {
  const p = profileOf(u); switching = true; cache(p);
  if (slotExists(p.id)) { reloadInto(p.id, `Welcome back, ${p.name}. Loading your progress…`); return; }
  if (SLOT === null && hasProgress(save)) { openCarry(p); return; }
  persist(); writeSlot(p.id, SLOT === null ? freshFor() : freshFor()); reloadInto(p.id, `Welcome, ${p.name}. Your journey now saves to this account.`);
}
function openCarry(p: Profile) {
  const gates = GATES.filter(g => save.gates[g.world]).length;
  showPanel(`<div id="acctTop"><b>Bring your progress?</b></div>
    <p class="aq">This account has no saved journey yet. Carry this device's progress over to it?</p>
    <ul class="asum"><li><b>${totalSpores()}</b> Lotus Spores</li><li><b>${gates}</b> of ${GATES.length} Gates</li><li><b>${save.keepers.length}</b> Keepers met</li></ul>
    <div class="arow"><button id="aCarry" class="pri">CARRY IT OVER</button><button id="aFresh">START FRESH</button></div>
    <p class="anote">Either way, the guest progress stays on this device too.</p>`);
  $('aCarry').addEventListener('click', () => { persist(); writeSlot(p.id, readSlot(null) ?? save); reloadInto(p.id, `Progress carried over, ${p.name}.`); });
  $('aFresh').addEventListener('click', () => { persist(); writeSlot(p.id, freshFor()); reloadInto(p.id, `Fresh start, ${p.name}.`); });
}
function sessionEnded() {
  cache(null); switching = true; persist(); setActiveSlot(null);
  showPanel(`<div id="acctTop"><b>Signed out</b></div><p class="aq">Your login session ended, so you're playing as a guest now. Log in again any time to pick up your account's progress.</p>
    <div class="arow"><button id="aOk" class="pri">OK</button></div>`);
  $('aOk').addEventListener('click', () => location.reload());
}

// ---------- profile panel ----------
function showPanel(html: string) { $('acctBox').innerHTML = html; $('acct').classList.add('show'); panelOpen = true; syncPause(); }
export function closePanel() { if (switching) return; $('acct').classList.remove('show'); panelOpen = false; syncPause(); }
export const accountOpen = () => busy();
function progressHtml() {
  const visited = Object.values(WORLDS).filter(w => w.id !== 'hub' && !w.soon && (save.flags['enter:' + w.id] || save.spores[w.id]?.length || save.gates[w.id])).length;
  const worlds = Object.values(WORLDS).filter(w => w.id !== 'hub' && !w.soon).length;
  const gates = GATES.filter(g => save.gates[g.world]).length;
  return `<ul class="asum"><li><b>${totalSpores()}</b> Lotus Spores</li><li><b>${gates}</b> of ${GATES.length} Gates</li><li><b>${visited}</b> of ${worlds} worlds visited</li><li><b>${save.keepers.length}</b> Keepers met</li></ul>`;
}
function renderPanel() {
  const u = st?.user; const p = u ? profileOf(u) : cached();
  if (!p) { closePanel(); return; }
  const linked = (u?.linkedAccounts ?? []).map(a => {
    const x = a as unknown as { type: string; email?: string; name?: string; address?: string; walletClientType?: string };
    if (x.type === 'google_oauth') return `<li><span class="at">Google</span> ${esc(x.email || x.name || '')}</li>`;
    if (x.type === 'wallet' || x.type === 'smart_wallet') return `<li><span class="at">${esc(walletLabel(x.walletClientType))}</span> <code>${esc(shortAddr(x.address || ''))}</code></li>`;
    return '';
  }).join('');
  const ok = !!(st?.ready && st.authenticated);
  const hasG = !!u?.google;
  $('acctBox').innerHTML = `<div id="acctTop"><span class="av big">${esc(initial(p.name))}</span><div><b>${esc(p.name)}</b><div class="via">Signed in with ${esc(p.via)}</div></div><button id="aClose">CLOSE ✕</button></div>
    <h4>Linked accounts</h4><ul class="alink">${linked || (phase === 'error' ? '<li class="dim">Can’t reach login right now. Your progress is safe on this device.</li>' : '<li class="dim">Connecting…</li>')}</ul>
    <h4>Your journey</h4>${progressHtml()}
    <div class="arow">${ok && !hasG ? '<button id="aLinkG">LINK GOOGLE</button>' : ''}${ok ? '<button id="aLinkW">LINK A WALLET</button>' : ''}<button id="aOut" class="warn">LOG OUT</button></div>
    <p class="anote">Progress for this account is saved on this device.</p>`;
  $('aClose').addEventListener('click', closePanel);
  document.getElementById('aLinkG')?.addEventListener('click', () => st?.linkGoogle());
  document.getElementById('aLinkW')?.addEventListener('click', () => st?.linkWallet());
  $('aOut').addEventListener('click', async () => { $('aOut').textContent = 'LOGGING OUT…'; switching = true; try { if (st?.authenticated) await st.logout(); } catch { /* still drop the slot */ } cache(null); persist(); setActiveSlot(null); location.reload(); });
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
  addEventListener('keydown', e => { if (panelOpen && e.code === 'Escape') closePanel(); }, true);
  paint();
  (window as any).__acct = { get phase() { return phase; }, slot: SLOT, previewCarry: (p: Profile) => openCarry(p), openProfile };
  // returning account holders: confirm the session in the background once the game is up
  if (SLOT) { const go = () => load(); setTimeout(() => ('requestIdleCallback' in window ? (window as any).requestIdleCallback(go, { timeout: 4000 }) : go()), 2500); }
}
