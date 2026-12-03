export interface Save {
  spores: Record<string, number[]>;   // collected Lotus Spore indices per world
  gates: Record<string, boolean>;     // Gate unlocked (world key collected)
  restored: Record<string, boolean>;  // "world:planet" hacked planets that were hacked back
  intro: Record<string, boolean>;
  muted: boolean;
}
const KEY = 'tobyverse.save.v2';
const blank = (): Save => ({ spores: {}, gates: {}, restored: {}, intro: {}, muted: false });
function load(): Save {
  try { const s = JSON.parse(localStorage.getItem(KEY) || 'null'); if (s && typeof s === 'object') return { ...blank(), ...s }; } catch { /* ignore */ }
  return blank();
}
export const save: Save = load();
export const persist = () => { try { localStorage.setItem(KEY, JSON.stringify(save)); } catch { /* private mode */ } };
export const totalSpores = () => Object.values(save.spores).reduce((a, b) => a + b.length, 0);
export const gateCount = () => Object.values(save.gates).filter(Boolean).length;
export const resetSave = () => { Object.assign(save, blank()); persist(); };
