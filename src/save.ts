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
}
const KEY = 'tobyverse.save.v2';
const blank = (): Save => ({ spores: {}, gates: {}, restored: {}, intro: {}, flags: {}, journal: [], seen: 0, decode: false, muted: false, keepers: [], keeper: '', coop: false, quality: 'auto' });
function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') return { ...blank(), ...s }; } catch { /* ignore */ }
  return blank();
}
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
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const totalSpores = () => Object.values(save.spores).reduce((a, b) => a + b.length, 0);
export const gateCount = () => Object.values(save.gates).filter(Boolean).length;
export const resetSave = () => { Object.assign(save, blank()); persist(); };
export const unlock = (id: string) => { if (save.journal.includes(id)) return false; save.journal.push(id); persist(); return true; };
