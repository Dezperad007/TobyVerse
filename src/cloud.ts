// Cloud saves for logged-in players, over /api/save (a Vercel function that checks the Privy token).
// The local slot stays what the game reads; this module mirrors it to the cloud in the background:
// pull + reconcile on login, debounced autosave after progress, a flush when the page is hidden, and a retry
// queue while offline (the latest local save is what gets uploaded; nothing is lost by retrying later).
import { save, SLOT, SAVE_N, SLOT_NUMS, blankSave, migrate, onPersist, DEVICE_FIELDS, setRemoteStore, readRec, writeRec, menuIsOpen, playNextLoad, type Save, type SlotRec } from './save';
import { GATES } from './worlds';

export type CloudStatus = 'off' | 'syncing' | 'saved' | 'offline' | 'error';
export interface CloudSnap { save: Partial<Save>; version: number; updatedAt: string | null }
interface Meta { version: number; synced: string; pending: boolean; at?: string }
export interface CloudUi {
  status: (s: CloudStatus, info: { at?: string }) => void;
  /** both this device and the cloud moved on (in save slot n): ask the player which one to keep */
  choose: (cloud: Summary, device: Summary, slot?: number) => Promise<'cloud' | 'device'>;
  toast: (m: string, ms?: number) => void;
  /** save slots other than the one being played changed (start menu repaints) */
  slots?: () => void;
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
// ---------- the cloud document: three save slots, backwards compatible with the v3 single save ----------
// The row in tobyverse_saves holds ONE JSON document. Slot 1 stays at the top level exactly as a v3 save always was,
// so a v3 cloud save simply IS Slot 1 (and an older client still reads Slot 1 as its save). Slots 2 and 3 ride along
// under `slots`, which is only present once one of them is used. A slot that was deleted on purpose is
// { empty: true, gen } (gen = how many times it was cleared); the higher generation wins, so a deletion is never
// mistaken for lost progress, and nothing else ever removes progress.
export type CloudDoc = Partial<Save> & { slots?: Record<string, Partial<Save> | { empty: true; gen: number }>; empty?: boolean };
const HASH_SKIP = ['played'];
const strip = (o: Record<string, unknown>) => { for (const k of HASH_SKIP) delete o[k]; return o; };
const recJourney = (r: SlotRec): Record<string, unknown> | null =>
  r.data ? { ...journeyOf(r.data), ...(r.gen ? { gen: r.gen } : {}) } : r.gen ? { empty: true, gen: r.gen } : null;
/** build the document from three slot records */
export function docOf(recs: SlotRec[]): CloudDoc {
  const root = recJourney(recs[0]) ?? { ...journeyOf(blankSave()), empty: true };
  delete (root as any).slots;
  const slots: Record<string, unknown> = {};
  for (let i = 1; i < recs.length; i++) { const j = recJourney(recs[i]); if (j) slots[String(i + 1)] = j; }
  return (Object.keys(slots).length ? { ...root, slots } : root) as CloudDoc;
}
/** split a document (any age: a v2/v3 single save, or the slotted shape) into three slot records */
export function recsOf(d: Partial<Save> | null | undefined): SlotRec[] {
  const recOf = (o: any): SlotRec => {
    if (!o || typeof o !== 'object') return { gen: 0, data: null };
    const gen = Number.isInteger(o.gen) ? o.gen : 0;
    if (o.empty) return { gen, data: null };
    const x = { ...o }; delete x.slots; delete x.empty; return { gen, data: migrate(x) };
  };
  const D = d as CloudDoc | null | undefined;
  return SLOT_NUMS.map(n => n === 1 ? recOf(D) : recOf(D?.slots?.[String(n)]));
}
/** this device's document for a namespace (always read from storage: persist() writes before it tells us) */
export const localDoc = (ns: string | null): CloudDoc => docOf(SLOT_NUMS.map(n => readRec(ns, n)));
const saveHash = (s: Partial<Save>) => JSON.stringify(sortDeep(strip(journeyOf({ ...blankSave(), ...s }) as Record<string, unknown>)));
/** stable fingerprint of a document. A device with only Slot 1 hashes exactly like the old single save did,
 *  so existing sync bookkeeping stays valid after the upgrade. */
export function hashOf(d: Partial<Save>): string {
  const D = d as CloudDoc;
  const root = D.empty ? JSON.stringify(sortDeep({ empty: true, gen: D.gen ?? 0 })) : saveHash({ ...D, slots: undefined } as Partial<Save>);
  if (!D.slots || !Object.keys(D.slots).length) return root;
  const sl = Object.fromEntries(Object.entries(D.slots).sort().map(([k, v]) => [k, (v as any).empty ? { empty: true, gen: (v as any).gen ?? 0 } : JSON.parse(saveHash(v as Partial<Save>))]));
  return root + '|' + JSON.stringify(sl);
}
const sporesOf = (s: Partial<Save>) => Object.values(s.spores ?? {}).reduce((a, b) => a + (b?.length ?? 0), 0);
export const summaryOf = (s: Partial<Save>, at: string | null): Summary =>
  ({ spores: sporesOf(s), gates: GATES.filter(g => s.gates?.[g.world]).length, keepers: s.keepers?.length ?? 0, at });
/** does save a contain everything b has? (then a can replace b with nothing lost) */
export function coversSave(a: Partial<Save>, b: Partial<Save>): boolean {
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
/** one slot: a newer generation (the slot was cleared on purpose) replaces an older one; same generation = progress check */
export function coversRec(a: SlotRec, b: SlotRec): boolean {
  if (a.gen !== b.gen) return a.gen > b.gen;
  if (!b.data) return true; if (!a.data) return false;
  return coversSave(a.data, b.data);
}
/** does document a contain everything document b has, in every slot? (a v3 single save is a one-slot document) */
export const covers = (a: Partial<Save>, b: Partial<Save>): boolean => { const A = recsOf(a), B = recsOf(b); return A.every((r, i) => coversRec(r, B[i])); };
/** keep this device's own settings (sound, graphics, co-op) in each slot when a cloud copy is written over it */
function keepDevice(ns: string | null, recs: SlotRec[]): SlotRec[] {
  return recs.map((r, i) => {
    if (!r.data) return r;
    const mine = readRec(ns, i + 1).data ?? (ns === SLOT ? save : null);
    const keep = Object.fromEntries(DEVICE_FIELDS.map(k => [k, (mine as any)?.[k] ?? (save as any)[k]]));
    return { gen: r.gen, data: migrate({ ...journeyOf(r.data), ...keep } as Partial<Save>) };
  });
}
/** write a document into a namespace's local slots (device settings kept). Returns true if the slot being played changed. */
export function writeDoc(ns: string | null, d: Partial<Save>): boolean {
  const recs = keepDevice(ns, recsOf(d)); let activeChanged = false;
  recs.forEach((r, i) => {
    const before = readRec(ns, i + 1);
    const same = before.gen === r.gen && (!before.data === !r.data) && (!r.data || saveHash(before.data!) === saveHash(r.data));
    if (!same) { writeRec(ns, i + 1, r); if (ns === SLOT && i + 1 === SAVE_N) activeChanged = true; }
  });
  return activeChanged;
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
/** the slot being played changed underneath the game (cloud) while the start menu is up: Continue must reload */
let staleActive = false;
export const activeStale = () => staleActive;
function adopt(c: CloudSnap, msg: string) {
  const changed = writeDoc(uid, c.save);
  const now = localDoc(uid);
  meta = { version: c.version, synced: hashOf(now), pending: false, at: c.updatedAt ?? undefined }; saveMeta();
  afterWrite(changed, msg);
}
function afterWrite(changed: boolean, msg: string) {
  if (!changed) { set('saved'); ui?.slots?.(); return; }            // only other slots moved on: nothing to reload
  const r = readRec(uid, SAVE_N);
  if (menuIsOpen()) { staleActive = true; if (r.data) Object.assign(save, r.data); set('saved'); ui?.slots?.(); return; }
  blocked = true; if (r.data) Object.assign(save, r.data);
  ui?.toast(msg, 3500); playNextLoad(); setTimeout(() => location.reload(), 900);   // back into the game, not the start menu
}

// ---------- reconcile + push ----------
async function reconcile(c: CloudSnap) {
  const L = localDoc(uid); const local = hashOf(L);
  if (!c.save) { await push(0); return; }
  const cloud = hashOf(c.save);
  if (cloud === local) { meta = { ...meta, version: c.version, synced: local, pending: false, at: c.updatedAt ?? meta.at }; saveMeta(); set('saved'); return; }
  const localDirty = local !== meta.synced;
  if (!localDirty && meta.synced) { adopt(c, 'Loaded your newer cloud save…'); return; }   // another device moved on
  if (meta.version === c.version && meta.synced) { await push(c.version); return; }       // only this device moved on
  if (covers(L, c.save)) { await push(c.version); return; }
  if (covers(c.save, L)) { adopt(c, 'Loaded your cloud save…'); return; }
  // both moved on: settle it slot by slot (whichever side holds everything wins; only a true clash asks the player)
  set('syncing');
  const lr = recsOf(L), cr = recsOf(c.save); const out: SlotRec[] = [];
  for (let i = 0; i < lr.length; i++) {
    if (coversRec(lr[i], cr[i])) out.push(lr[i]);
    else if (coversRec(cr[i], lr[i])) out.push(cr[i]);
    else { const pick = ui ? await ui.choose(summaryOf(cr[i].data ?? {}, c.updatedAt), summaryOf(lr[i].data ?? {}, null), i + 1) : 'device'; out.push(pick === 'cloud' ? cr[i] : lr[i]); }
  }
  const merged = docOf(out);
  if (hashOf(merged) === cloud) { adopt(c, 'Loading your cloud save…'); return; }
  const changed = writeDoc(uid, merged);
  await push(c.version);
  if (changed) afterWrite(true, 'Loading your combined save…');
}
async function push(base: number) {
  const body = localDoc(uid); const h = hashOf(body);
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
    else if (hashOf(localDoc(uid)) !== meta.synced) await push(meta.version); else set('saved');
    retryMs = 5000;
  } catch (e) {
    const code = e instanceof Http ? e.code : 0;
    meta.pending = hashOf(localDoc(uid)) !== meta.synced; saveMeta();
    if (code === 401) { set('error'); }
    else { set('offline'); const wait = code === 429 ? 30000 : retryMs; retryMs = Math.min(retryMs * 2, 120000); timer = window.setTimeout(() => sync(pulled ? 'push' : 'pull'), wait); }
    busy = false; return;
  }
  busy = false;
  if (again) { again = false; schedule(); }
}
function schedule() { if (!uid || blocked) return; if (hashOf(localDoc(uid)) === meta.synced) return; meta.pending = true; saveMeta(); set('syncing'); clearTimeout(timer); timer = window.setTimeout(() => sync('push'), DEBOUNCE); }
/** page closing: send the latest save with keepalive so the request survives the page going away
 *  (a hidden-but-alive tab uses the normal immediate push instead) */
function flushNow() {
  if (!uid || blocked || busy) return;
  const body = localDoc(uid); const h = hashOf(body); if (h === meta.synced) return;
  const t = token && token.exp - Date.now() > 30_000 ? token.t : null; if (!t) { sync('push'); return; }
  clearTimeout(timer);
  fetch(API, { method: 'PUT', keepalive: true, headers: { authorization: 'Bearer ' + t, 'content-type': 'application/json' }, body: JSON.stringify({ save: body, baseVersion: meta.version }) })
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
export function markSynced(forUid: string, c: CloudSnap) { try { localStorage.setItem(metaKey(forUid), JSON.stringify({ version: c.version, synced: hashOf(localDoc(forUid)), pending: false, at: c.updatedAt })); } catch { /* ignore */ } }
export function startCloud(forUid: string, tokenFn: () => Promise<string | null>, u: CloudUi) {
  if (started || forUid !== SLOT) return; started = true;
  uid = forUid; getToken = tokenFn; ui = u; meta = loadMeta(forUid);
  onPersist(schedule);
  document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'hidden') { if (hashOf(localDoc(uid)) !== meta.synced) sync('push'); } else if (meta.pending || !pulled) sync(pulled ? 'push' : 'pull'); });
  addEventListener('pagehide', flushNow);
  addEventListener('online', () => { retryMs = 5000; sync(pulled ? 'push' : 'pull'); });
  setRemoteStore({ pull: async () => (await call('GET')).save ?? null, push: async () => { await sync('push'); } });
  sync('pull');
}
/** before logging out: try to get the last progress up (best effort, short timeout) */
export async function flushCloud(ms = 3000) {
  if (!uid || blocked || hashOf(localDoc(uid)) === meta.synced) return;
  await Promise.race([sync('push'), new Promise(r => setTimeout(r, ms))]);
}
export function stopCloud() { blocked = true; clearTimeout(timer); onPersist(null); set('off'); }
export const cloudState = () => ({ status, uid, version: meta.version, pending: meta.pending, at: meta.at ?? null, synced: !!uid && hashOf(localDoc(uid)) === meta.synced });
/** the last cloud save time for an account (start menu fallback for "last played") */
export const cloudAt = (u: string) => loadMeta(u).at ?? null;

/** test hook: the document helpers (local suites check the v3 <-> slots mapping) */
(window as any).__cloudDoc = { localDoc, docOf, recsOf, covers, hashOf, writeDoc };
