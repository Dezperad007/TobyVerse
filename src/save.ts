export interface Save {
  spores: Record<string, number[]>;   // collected Lotus Spore indices per world
  gates: Record<string, boolean>;     // Gate unlocked (world rune collected)
  restored: Record<string, boolean>;  // "world:planet" hacked planets that were hacked back
  intro: Record<string, boolean>;     // legacy (phase 2 intro cards)
  flags: Record<string, boolean>;     // story beats already played
  journal: string[];                  // unlocked journal entry ids, in order found
  seen: number;                       // journal entries already viewed
  decode: boolean;                    // Spiral Decode learned from sat0
  muted: boolean;
  keepers: string[];                  // Keepers unlocked (satoby, hush, og)
  keeper: string;                     // active Keeper
  coop: boolean;                      // Player 2 steers the Keeper
  quality?: 'auto' | 'high' | 'medium' | 'low';  // graphics quality setting
  v?: number;                         // save schema version (3 = missions + checkpoints)
  missions: MissionSave;              // mission progress (v3)
  checkpoint: Record<string, Checkpoint>; // last safe spot per open world (v3 autosave)
  played?: string;                    // when this journey was last played (ISO); travels with the save but never counts as a change by itself
  gen?: number;                       // save-slot generation: bumped each time the slot is deleted (absent = 0, so old saves are unchanged)
}
/** v3 mission state: the tracked mission, finished missions, and per-mission objective progress counters */
export interface MissionSave { active: string; done: Record<string, boolean>; prog: Record<string, number[]> }
export interface Checkpoint { planet: number; dir: [number, number, number]; out?: boolean /* M3: outer face of a hollow world */ }
export const SAVE_VERSION = 3;
const blank = (): Save => ({ spores: {}, gates: {}, restored: {}, intro: {}, flags: {}, journal: [], seen: 0, decode: false, muted: false, keepers: [], keeper: '', coop: false, quality: 'auto', v: SAVE_VERSION, missions: { active: '', done: {}, prog: {} }, checkpoint: {} });
// ---------- save slots + storage ----------
// Guests use the original key. A logged-in player gets their own slot, namespaced by their account id, so
// several people (or a guest and an account) can share one device. The active slot is remembered so the game
// boots straight into the right progress without waiting for the login SDK.
const BASE_KEY = 'tobyverse.save.v2', SLOT_KEY = 'tobyverse.slot';
/** Save slots (start menu): every namespace (guest, or one account) has three. Slot 1 is the ORIGINAL key, so an
 *  existing single-slot save simply is Slot 1: nothing is copied, moved or rewritten (zero-loss migration).
 *  Slots 2 and 3 live beside it (".s2", ".s3"). */
export const SAVE_SLOTS = 3;
export const SLOT_NUMS = [1, 2, 3] as const;
export const slotKey = (uid: string | null, n = 1) => (uid ? `${BASE_KEY}.${uid}` : BASE_KEY) + (n > 1 ? `.s${n}` : '');
const pickKey = (uid: string | null) => `tobyverse.saveslot${uid ? '.' + uid : ''}`;
const PLAY_KEY = 'tobyverse.play';
/** Where saves live. Local storage today; a cloud store can implement the same interface later
 *  (sync reads come from the local cache, then a remote store reconciles in the background). */
export interface SaveStore {
  readonly kind: string;
  load(slot: string | null, n?: number): Partial<Save> | null;
  store(slot: string | null, data: Save, n?: number): void;
  exists(slot: string | null, n?: number): boolean;
}
/** remote mirror for logged-in players (cloud.ts implements it over /api/save). The local slot stays the
 *  source the game reads synchronously; the remote store reconciles in the background. */
export interface RemoteSaveStore { pull(uid: string): Promise<Partial<Save> | null>; push(uid: string, data: Save): Promise<void> }
/** fields that describe this device, not the journey: never uploaded, never overwritten by a cloud save */
export const DEVICE_FIELDS = ['muted', 'quality', 'coop'] as const;
let persistHook: (() => void) | null = null;
export function onPersist(fn: (() => void) | null) { persistHook = fn; }
/** a slot that was deleted keeps a small marker (its generation) so the deletion can sync; it reads as empty */
const rawLoad = (uid: string | null, n: number): Record<string, unknown> | null => { try { const s = JSON.parse(localStorage.getItem(slotKey(uid, n)) || 'null'); return s && typeof s === 'object' && !Array.isArray(s) ? s : null; } catch { return null; } };
export const localStore: SaveStore = {
  kind: 'local',
  load(slot, n = 1) { const s = rawLoad(slot, n); return s && !s.empty ? s as Partial<Save> : null; },
  store(slot, data, n = 1) { try { localStorage.setItem(slotKey(slot, n), JSON.stringify(data)); } catch { /* private mode */ } },
  exists(slot, n = 1) { const s = rawLoad(slot, n); return !!s && !s.empty; },
};
let store: SaveStore = localStore;
export let remoteStore: RemoteSaveStore | null = null;
export function setRemoteStore(r: RemoteSaveStore | null) { remoteStore = r; }
export const activeSlot = (): string | null => { try { return localStorage.getItem(SLOT_KEY) || null; } catch { return null; } };
export function setActiveSlot(uid: string | null) { try { if (uid) localStorage.setItem(SLOT_KEY, uid); else localStorage.removeItem(SLOT_KEY); } catch { /* ignore */ } }
/** the account namespace this page session reads and writes (fixed at boot; switching reloads the page) */
export const SLOT = activeSlot();
/** which of the three save slots a namespace plays (remembered per namespace; defaults to Slot 1) */
export const activeSaveSlot = (uid: string | null): number => { try { const n = +(localStorage.getItem(pickKey(uid)) || 1); return n >= 1 && n <= SAVE_SLOTS ? n : 1; } catch { return 1; } };
export function setActiveSaveSlot(uid: string | null, n: number) { try { if (n === 1) localStorage.removeItem(pickKey(uid)); else localStorage.setItem(pickKey(uid), String(n)); } catch { /* ignore */ } }
/** the save slot this page session plays (fixed at boot; switching slots reloads the page) */
export const SAVE_N = activeSaveSlot(SLOT);
/** device-only race bests are kept per save slot (Slot 1 keeps the original key, so nothing is lost) */
export const bestKey = (k: string) => 'tobyverse.best.' + (SAVE_N > 1 ? `s${SAVE_N}.` : '') + k;
/** the next page load goes straight into play (no start menu): used after picking a slot or a login reload */
let menuFlag = false;
/** is the start menu up? (cloud + account avoid reloading underneath it) */
export const menuIsOpen = () => menuFlag;
export function setMenuOpen(on: boolean) { menuFlag = on; }
export function playNextLoad() { try { sessionStorage.setItem(PLAY_KEY, '1'); } catch { /* ignore */ } }
export function takePlayFlag(): boolean { try { const v = sessionStorage.getItem(PLAY_KEY); sessionStorage.removeItem(PLAY_KEY); return !!v; } catch { return false; } }
export const blankSave = (): Save => blank();
/** v2 → v3: add mission + checkpoint sections (nothing existing changes; unknown future fields are kept) */
export function migrate(s: Partial<Save>): Save {
  const o = { ...blank(), ...s } as Save;
  const m = (s.missions ?? {}) as Partial<MissionSave>;
  o.missions = { active: typeof m.active === 'string' ? m.active : '', done: { ...(m.done ?? {}) }, prog: { ...(m.prog ?? {}) } };
  o.checkpoint = s.checkpoint && typeof s.checkpoint === 'object' ? { ...s.checkpoint } : {};
  o.v = Math.max(SAVE_VERSION, s.v ?? 0); return o;
}
export const readSlot = (uid: string | null, n = 1): Save | null => { const s = store.load(uid, n); return s ? migrate(s) : null; };
export const writeSlot = (uid: string | null, data: Save, n = 1) => store.store(uid, data, n);
export const slotExists = (uid: string | null, n = 1) => store.exists(uid, n);
/** does this namespace have any save slot on this device? */
export const anySlot = (uid: string | null) => SLOT_NUMS.some(n => store.exists(uid, n));
/** one slot as the start menu and cloud see it: its generation and its save (null = empty) */
export interface SlotRec { gen: number; data: Save | null }
export function readRec(uid: string | null, n: number): SlotRec {
  const s = rawLoad(uid, n); const gen = s && Number.isInteger(s.gen) ? s.gen as number : 0;
  return { gen, data: s && !s.empty ? migrate(s as Partial<Save>) : null };
}
export function writeRec(uid: string | null, n: number, r: SlotRec) {
  if (r.data) { const d = { ...r.data } as Save; if (r.gen) d.gen = r.gen; else delete d.gen; store.store(uid, d, n); }
  else try { if (r.gen) localStorage.setItem(slotKey(uid, n), JSON.stringify({ empty: true, gen: r.gen })); else localStorage.removeItem(slotKey(uid, n)); } catch { /* ignore */ }
}
/** delete a slot on purpose: the save is kept once in a local backup, and the slot's generation goes up so every
 *  device (via the cloud) agrees this slot was cleared rather than treating it as missing progress */
export function deleteRec(uid: string | null, n: number) {
  const key = slotKey(uid, n); const r = readRec(uid, n);
  try { const raw = localStorage.getItem(key); if (raw) localStorage.setItem('tobyverse.trash.' + key, raw); } catch { /* ignore */ }
  writeRec(uid, n, { gen: r.gen + 1, data: null });
  if (uid === SLOT && n === SAVE_N) frozen = true;   // the loaded game can never write the deleted slot back
  persistHook?.();
}
let frozen = false, held = false, heldDirty = false, playing = false;
/** start menu: while it is up nothing is written (the synced save is never changed just by opening the game) */
export function holdPersist(on: boolean) { held = on; if (!on && heldDirty) { heldDirty = false; persist(); } }
/** the player is actually playing this slot (stamps "last played" on later saves) */
export function markPlaying() { playing = true; save.played = new Date().toISOString(); }
export const isFrozen = () => frozen;
function load(): Save { const r = readRec(SLOT, SAVE_N); if (r.data) return r.data; const b = blank(); if (r.gen) b.gen = r.gen; return b; }
export const save: Save = load();
// Phase-4 migration (least disruptive): a world whose rune was already taken counts its mini-boss as beaten
// and its Keeper as met; the Mirror Rift still appears once, as new content.
{
  const K: [string, string][] = [['pond', 'satoby'], ['sporegrove', 'hush'], ['emberreach', 'og']];
  for (const [w, k] of K) if (save.gates[w]) { save.flags['boss:' + w] = true; if (!save.keepers.includes(k)) save.keepers.push(k); }
  if (save.keepers.length && !save.keeper) save.keeper = save.keepers[save.keepers.length - 1];
  if (save.gates.emberreach) save.flags.riftDone = save.flags.riftDone || false;
}
// Phase-5 migration: saves past the Pond already found the Seed (it is planted on the next hub visit);
// saves past the Mirror Rift escape get the companion hatched straight away.
{
  if (save.gates.pond || save.flags.riftDone) save.flags.seedFound = true;
  if (save.flags.riftDone && !save.flags.hatched) { save.flags.seedPlanted = true; save.flags.hatched = true; save.flags.hatchMigrated = true; }
}
// phase-2 saves that already cleared the Pond meet sat0 on next hub visit (decode stays false until then)
export const persist = () => {
  if (frozen) return; if (held) { heldDirty = true; return; }
  if (playing) save.played = new Date().toISOString();
  store.store(SLOT, save, SAVE_N); persistHook?.();
};
/** something outside persist() changed the stored slots (start menu new/delete): let the cloud mirror know */
export const notifySlots = () => persistHook?.();
export const totalSpores = () => Object.entries(save.spores).reduce((a, [k, b]) => k === 'lab' ? a : a + b.length, 0); // 'lab' = engine test bed, never counted
export const gateCount = () => Object.values(save.gates).filter(Boolean).length;
export const resetSave = () => { Object.assign(save, blank()); persist(); };
export const unlock = (id: string) => { if (save.journal.includes(id)) return false; save.journal.push(id); persist(); return true; };
