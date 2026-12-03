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
}
const KEY = 'tobyverse.save.v2';
const blank = (): Save => ({ spores: {}, gates: {}, restored: {}, intro: {}, flags: {}, journal: [], seen: 0, decode: false, muted: false });
function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') return { ...blank(), ...s }; } catch { /* ignore */ }
  return blank();
}
export const save: Save = load();
// phase-2 saves that already cleared the Pond meet sat0 on next hub visit (decode stays false until then)
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const totalSpores = () => Object.values(save.spores).reduce((a, b) => a + b.length, 0);
export const gateCount = () => Object.values(save.gates).filter(Boolean).length;
export const resetSave = () => { Object.assign(save, blank()); persist(); };
export const unlock = (id: string) => { if (save.journal.includes(id)) return false; save.journal.push(id); persist(); return true; };
