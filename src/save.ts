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
  quality?: 'auto' | 'high' | 'low';  // graphics quality setting
  v?: number;                         // save schema version (3 = missions + checkpoints)
  missions: MissionSave;              // mission progress (v3)
  checkpoint: Record<string, Checkpoint>; // last safe spot per open world (v3 autosave)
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
export const slotKey = (uid: string | null) => uid ? `${BASE_KEY}.${uid}` : BASE_KEY;
/** Where saves live. Local storage today; a cloud store can implement the same interface later
 *  (sync reads come from the local cache, then a remote store reconciles in the background). */
export interface SaveStore {
  readonly kind: string;
  load(slot: string | null): Partial<Save> | null;
  store(slot: string | null, data: Save): void;
  exists(slot: string | null): boolean;
}
/** remote mirror for logged-in players (cloud.ts implements it over /api/save). The local slot stays the
 *  source the game reads synchronously; the remote store reconciles in the background. */
export interface RemoteSaveStore { pull(uid: string): Promise<Partial<Save> | null>; push(uid: string, data: Save): Promise<void> }
/** fields that describe this device, not the journey: never uploaded, never overwritten by a cloud save */
export const DEVICE_FIELDS = ['muted', 'quality', 'coop'] as const;
let persistHook: (() => void) | null = null;
export function onPersist(fn: (() => void) | null) { persistHook = fn; }
export const localStore: SaveStore = {
  kind: 'local',
  load(slot) { try { const s = JSON.parse(localStorage.getItem(slotKey(slot)) || 'null'); return s && typeof s === 'object' ? s : null; } catch { return null; } },
  store(slot, data) { try { localStorage.setItem(slotKey(slot), JSON.stringify(data)); } catch { /* private mode */ } },
  exists(slot) { try { return localStorage.getItem(slotKey(slot)) !== null; } catch { return false; } },
};
let store: SaveStore = localStore;
export let remoteStore: RemoteSaveStore | null = null;
export function setRemoteStore(r: RemoteSaveStore | null) { remoteStore = r; }
export const activeSlot = (): string | null => { try { return localStorage.getItem(SLOT_KEY) || null; } catch { return null; } };
export function setActiveSlot(uid: string | null) { try { if (uid) localStorage.setItem(SLOT_KEY, uid); else localStorage.removeItem(SLOT_KEY); } catch { /* ignore */ } }
/** the slot this page session reads and writes (fixed at boot; switching slots reloads the page) */
export const SLOT = activeSlot();
export const blankSave = (): Save => blank();
/** v2 → v3: add mission + checkpoint sections (nothing existing changes; unknown future fields are kept) */
export function migrate(s: Partial<Save>): Save {
  const o = { ...blank(), ...s } as Save;
  const m = (s.missions ?? {}) as Partial<MissionSave>;
  o.missions = { active: typeof m.active === 'string' ? m.active : '', done: { ...(m.done ?? {}) }, prog: { ...(m.prog ?? {}) } };
  o.checkpoint = s.checkpoint && typeof s.checkpoint === 'object' ? { ...s.checkpoint } : {};
  o.v = Math.max(SAVE_VERSION, s.v ?? 0); return o;
}
export const readSlot = (uid: string | null): Save | null => { const s = store.load(uid); return s ? migrate(s) : null; };
export const writeSlot = (uid: string | null, data: Save) => store.store(uid, data);
export const slotExists = (uid: string | null) => store.exists(uid);
function load(): Save { const s = store.load(SLOT); return s ? migrate(s) : blank(); }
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
export const persist = () => { store.store(SLOT, save); persistHook?.(); };
export const totalSpores = () => Object.entries(save.spores).reduce((a, [k, b]) => k === 'lab' ? a : a + b.length, 0); // 'lab' = engine test bed, never counted
export const gateCount = () => Object.values(save.gates).filter(Boolean).length;
export const resetSave = () => { Object.assign(save, blank()); persist(); };
export const unlock = (id: string) => { if (save.journal.includes(id)) return false; save.journal.push(id); persist(); return true; };
