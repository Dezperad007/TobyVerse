// Cloud saves for logged-in players, over /api/save (a Vercel function that checks the Privy token).
// The local slot stays what the game reads; this module mirrors it to the cloud in the background:
// pull + reconcile on login, debounced autosave after progress, a flush when the page is hidden, and a retry
// queue while offline (the latest local save is what gets uploaded; nothing is lost by retrying later).
import { save, SLOT, blankSave, migrate, writeSlot, onPersist, DEVICE_FIELDS, setRemoteStore, type Save } from './save';
import { GATES } from './worlds';

export type CloudStatus = 'off' | 'syncing' | 'saved' | 'offline' | 'error';
export interface CloudSnap { save: Partial<Save>; version: number; updatedAt: string | null }
interface Meta { version: number; synced: string; pending: boolean; at?: string }
export interface CloudUi {
  status: (s: CloudStatus, info: { at?: string }) => void;
  /** both this device and the cloud moved on: ask the player which one to keep */
  choose: (cloud: Summary, device: Summary) => Promise<'cloud' | 'device'>;
  toast: (m: string, ms?: number) => void;
}
export interface Summary { spores: number; gates: number; keepers: number; at: string | null }

const API = 'api/save';
const DEBOUNCE = 3000;
const metaKey = (uid: string) => `tobyverse.cloud.${uid}`;
let getToken: (() => Promise<string | null>) | null = null;
let ui: CloudUi | null = null;
let uid: string | null = null;
let meta: Meta = { version: 0, synced: '', pending: false };
let status: CloudStatus = 'off';
let timer = 0, retryMs = 5000, busy = false, again = false, started = false, blocked = false, pulled = false;
let token: { t: string; exp: number } | null = null;

// ---------- helpers ----------
const sortDeep = (v: unknown): unknown => Array.isArray(v) ? v.map(sortDeep) : v && typeof v === 'object'
  ? Object.fromEntries(Object.keys(v as object).sort().map(k => [k, sortDeep((v as Record<string, unknown>)[k])])) : v;
/** the part of a save that travels (device settings stay local) */
export function journeyOf(s: Partial<Save>): Partial<Save> {
  const o: Record<string, unknown> = { ...s }; for (const k of DEVICE_FIELDS) delete o[k];
  if (o.spores) o.spores = Object.fromEntries(Object.entries(o.spores as Record<string, number[]>).map(([k, v]) => [k, [...v].sort((a, b) => a - b)]));
  return o as Partial<Save>;
}
export const hashOf = (s: Partial<Save>) => JSON.stringify(sortDeep(journeyOf({ ...blankSave(), ...s })));
const sporesOf = (s: Partial<Save>) => Object.values(s.spores ?? {}).reduce((a, b) => a + (b?.length ?? 0), 0);
export const summaryOf = (s: Partial<Save>, at: string | null): Summary =>
  ({ spores: sporesOf(s), gates: GATES.filter(g => s.gates?.[g.world]).length, keepers: s.keepers?.length ?? 0, at });
/** does save a contain everything b has? (then a can replace b with nothing lost) */
export function covers(a: Partial<Save>, b: Partial<Save>): boolean {
  const A = { ...blankSave(), ...a }, B = { ...blankSave(), ...b };
  for (const [w, list] of Object.entries(B.spores)) { const have = new Set(A.spores[w] ?? []); if (list.some(i => !have.has(i))) return false; }
  for (const k of ['gates', 'restored', 'flags', 'intro'] as const) for (const [x, v] of Object.entries(B[k])) if (v && !A[k][x]) return false;
  if (B.journal.some(j => !A.journal.includes(j)) || B.keepers.some(k => !A.keepers.includes(k))) return false;
  if (B.decode && !A.decode) return false;
  // v3: finished missions and objective progress must not be lost either (older saves simply have none)
  const AM = A.missions ?? { done: {}, prog: {} }, BM = B.missions ?? { done: {}, prog: {} };
  for (const [id, v] of Object.entries(BM.done ?? {})) if (v && !AM.done?.[id]) return false;
  for (const [id, pr] of Object.entries(BM.prog ?? {})) { if (AM.done?.[id]) continue; const ap = AM.prog?.[id] ?? []; if (pr.some((x, i) => x > (ap[i] ?? 0))) return false; }
  return true;
}
const loadMeta = (u: string): Meta => { try { return { version: 0, synced: '', pending: false, ...JSON.parse(localStorage.getItem(metaKey(u)) || '{}') }; } catch { return { version: 0, synced: '', pending: false }; } };
const saveMeta = () => { if (uid) try { localStorage.setItem(metaKey(uid), JSON.stringify(meta)); } catch { /* ignore */ } };
function set(s: CloudStatus) { status = s; ui?.status(s, { at: meta.at }); }
const jwtExp = (t: string) => { try { return JSON.parse(atob(t.split('.')[1].replace(/-/g, '+').replace(/_/g, '/'))).exp * 1000 || 0; } catch { return 0; } };
async function bearer(fresh = false): Promise<string | null> {
  if (!fresh && token && token.exp - Date.now() > 60_000) return token.t;
  const t = getToken ? await getToken().catch(() => null) : null;
  token = t ? { t, exp: jwtExp(t) } : null; return t;
}
class Http extends Error { constructor(public code: number, public body: any) { super('http ' + code); } }
async function call(method: 'GET' | 'PUT', body?: unknown, keepalive = false): Promise<any> {
  let t = await bearer(); if (!t) throw new Http(401, null);
  for (let attempt = 0; ; attempt++) {
    // a request that never answers must not leave the panel on "connecting" forever
    const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 20000);
    let r: Response, j: any;
    try {
      r = await fetch(API, { method, keepalive, cache: 'no-store', signal: ctl.signal, headers: { authorization: 'Bearer ' + t, ...(body ? { 'content-type': 'application/json' } : {}) }, body: body ? JSON.stringify(body) : undefined });
      j = await r.json().catch(() => null);
    } finally { clearTimeout(to); }
    if (r.status === 401 && attempt === 0) { t = await bearer(true); if (t) continue; }
    if (!r.ok && r.status !== 409) throw new Http(r.status, j);
    return { status: r.status, ...j };
  }
}

// ---------- applying a cloud save ----------
function adopt(c: CloudSnap, msg: string) {
  const keep = Object.fromEntries(DEVICE_FIELDS.map(k => [k, (save as any)[k]]));
  const next = migrate({ ...journeyOf(c.save), ...keep } as Partial<Save>);
  meta = { version: c.version, synced: hashOf(next), pending: false, at: c.updatedAt ?? undefined }; saveMeta();
  blocked = true; writeSlot(SLOT, next); Object.assign(save, next);
  ui?.toast(msg, 3500); setTimeout(() => location.reload(), 900);
}

// ---------- reconcile + push ----------
async function reconcile(c: CloudSnap) {
  const local = hashOf(save);
  if (!c.save) { await push(0); return; }
  const cloud = hashOf(c.save);
  if (cloud === local) { meta = { ...meta, version: c.version, synced: local, pending: false, at: c.updatedAt ?? meta.at }; saveMeta(); set('saved'); return; }
  const localDirty = local !== meta.synced;
  if (!localDirty && meta.synced) { adopt(c, 'Loaded your newer cloud save…'); return; }   // another device moved on
  if (meta.version === c.version && meta.synced) { await push(c.version); return; }       // only this device moved on
  if (covers(save, c.save)) { await push(c.version); return; }
  if (covers(c.save, save)) { adopt(c, 'Loaded your cloud save…'); return; }
  set('syncing');
  const pick = ui ? await ui.choose(summaryOf(c.save, c.updatedAt), summaryOf(save, null)) : 'device';
  if (pick === 'cloud') adopt(c, 'Loading your cloud save…'); else await push(c.version);
}
async function push(base: number) {
  const body = journeyOf(save); const h = hashOf(save);
  const r = await call('PUT', { save: body, baseVersion: base });
  if (r.status === 409) { await reconcile({ save: r.save, version: r.version, updatedAt: r.updatedAt }); return; }
  meta = { version: r.version, synced: h, pending: false, at: r.updatedAt }; saveMeta(); set('saved');
}
async function sync(mode: 'pull' | 'push') {
  if (!uid || blocked) return;
  if (busy) { again = true; return; }
  busy = true; clearTimeout(timer); set('syncing');
  try {
    if (mode === 'pull' || !pulled) { const r = await call('GET'); pulled = true; await reconcile({ save: r.save, version: r.version ?? 0, updatedAt: r.updatedAt ?? null }); }
    else if (hashOf(save) !== meta.synced) await push(meta.version); else set('saved');
    retryMs = 5000;
  } catch (e) {
    const code = e instanceof Http ? e.code : 0;
    meta.pending = hashOf(save) !== meta.synced; saveMeta();
    if (code === 401) { set('error'); }
    else { set('offline'); const wait = code === 429 ? 30000 : retryMs; retryMs = Math.min(retryMs * 2, 120000); timer = window.setTimeout(() => sync(pulled ? 'push' : 'pull'), wait); }
    busy = false; return;
  }
  busy = false;
  if (again) { again = false; schedule(); }
}
function schedule() { if (!uid || blocked) return; if (hashOf(save) === meta.synced) return; meta.pending = true; saveMeta(); set('syncing'); clearTimeout(timer); timer = window.setTimeout(() => sync('push'), DEBOUNCE); }
/** page closing: send the latest save with keepalive so the request survives the page going away
 *  (a hidden-but-alive tab uses the normal immediate push instead) */
function flushNow() {
  if (!uid || blocked || busy || hashOf(save) === meta.synced) return;
  const t = token && token.exp - Date.now() > 30_000 ? token.t : null; if (!t) { sync('push'); return; }
  clearTimeout(timer);
  const h = hashOf(save);
  fetch(API, { method: 'PUT', keepalive: true, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ save: journeyOf(save), baseVersion: meta.version }) })
    .then(r => r.ok ? r.json() : Promise.reject(r.status)).then(j => { meta = { version: j.version, synced: h, pending: false, at: j.updatedAt }; saveMeta(); set('saved'); })
    .catch(() => { meta.pending = true; saveMeta(); });
}

// ---------- public ----------
/** before a fresh account slot exists on this device: is there a save in the cloud? (null = none / unreachable) */
export async function peekCloud(tokenFn: () => Promise<string | null>): Promise<CloudSnap | null> {
  getToken = tokenFn;
  try { const ctl = new AbortController(); const to = setTimeout(() => ctl.abort(), 6000);
    const t = await bearer(); if (!t) return null;
    const r = await fetch(API, { headers: { authorization: 'Bearer ' + t }, cache: 'no-store', signal: ctl.signal }); clearTimeout(to);
    if (!r.ok) return null; const j = await r.json(); return j && j.save ? { save: j.save, version: j.version, updatedAt: j.updatedAt } : null;
  } catch { return null; }
}
/** forget the sync bookkeeping for an account whose local slot is being (re)created, so nothing stale can overwrite the cloud */
export function resetMeta(forUid: string) { try { localStorage.removeItem(metaKey(forUid)); } catch { /* ignore */ } }
/** player pressed RETRY (or came back online): try the sync again right now */
export function retryCloud() { if (!uid || blocked) return; retryMs = 5000; clearTimeout(timer); sync(pulled ? 'push' : 'pull'); }
/** remember a cloud save we just wrote into a fresh local slot, so the next boot treats it as in sync */
export function markSynced(forUid: string, c: CloudSnap, s: Save) { try { localStorage.setItem(metaKey(forUid), JSON.stringify({ version: c.version, synced: hashOf(s), pending: false, at: c.updatedAt })); } catch { /* ignore */ } }
export function startCloud(forUid: string, tokenFn: () => Promise<string | null>, u: CloudUi) {
  if (started || forUid !== SLOT) return; started = true;
  uid = forUid; getToken = tokenFn; ui = u; meta = loadMeta(forUid);
  onPersist(schedule);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (hashOf(save) !== meta.synced) sync('push'); } else if (meta.pending || !pulled) sync(pulled ? 'push' : 'pull'); });
  addEventListener('pagehide', flushNow);
  addEventListener('online', () => { retryMs = 5000; sync(pulled ? 'push' : 'pull'); });
  setRemoteStore({ pull: async () => (await call('GET')).save ?? null, push: async () => { await sync('push'); } });
  sync('pull');
}
/** before logging out: try to get the last progress up (best effort, short timeout) */
export async function flushCloud(ms = 3000) {
  if (!uid || blocked || hashOf(save) === meta.synced) return;
  await Promise.race([sync('push'), new Promise(r => setTimeout(r, ms))]);
}
export function stopCloud() { blocked = true; clearTimeout(timer); onPersist(null); set('off'); }
export const cloudState = () => ({ status, uid, version: meta.version, pending: meta.pending, at: meta.at ?? null, synced: !!uid && hashOf(save) === meta.synced });
