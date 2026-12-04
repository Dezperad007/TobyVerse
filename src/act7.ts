import type { WorldDef, OrbDef, PropDef } from './worlds';
import type { Spot } from './planets';
import type { MissionDef } from './missions';
// M7: side missions and extras laid over the existing worlds. Orb / planet indices are save format: append only.
// applyAct7() runs once, after every world is defined, and only ever pushes onto the end of a world's lists.
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const T = (a: number, b = Math.PI / 2): Spot => ({ a, b });
const spore = (planet: number, spot: Spot, o: Partial<OrbDef> = {}): OrbDef => ({ planet, spot, kind: 'spore', ...o });
const S = (id: string, o: Omit<MissionDef, 'id'>): MissionDef => ({ id, ...o });

// ---------- 1. the Six Sign Fragments: one on each Act IV world; Decode beside it to read it ----------
export const SIGNS: { world: string; planet: number; spot: Spot; name: string; read: string }[] = [
  { world: 'echoes', planet: 0, spot: d(-0.62, 0.42, 0.66), name: 'Sign of the Echo', read: 'the first fragment: what you do comes back' },
  { world: 'epoch', planet: 0, spot: d(0.58, 0.5, 0.64), name: 'Sign of the Epoch', read: 'the second fragment: three eras on one stone' },
  { world: 'current', planet: 0, spot: d(0.66, 0.4, -0.63), name: 'Sign of the Current', read: 'the third fragment: the way carries those who wait' },
  { world: 'nebula', planet: 0, spot: d(-0.6, 0.45, -0.66), name: 'Sign of the Stars', read: 'the fourth fragment: light strung between strangers' },
  { world: 'deeds', planet: 0, spot: d(-0.72, 0, 0.7), name: 'Sign of the Deed', read: 'the fifth fragment: a true deed cannot be copied' },
  { world: 'continent', planet: 0, spot: T(2 * Math.PI / 9 * 3 + 0.3), name: 'Sign of the Land', read: 'the sixth fragment: nine lands, one ring' },
];
/** 3. the Lotus Crown: worn once this many spores are home */
export const CROWN_SPORES = 300;
export const SIGN_FLAG = (k: number) => `sign${k}`;
export const signCount = (f: Record<string, unknown>) => SIGNS.filter((_, k) => f[SIGN_FLAG(k)]).length;

// ---------- 2. the Hasu Gallop Cup: nine rings once round the Continent, riding Hasu ----------
const CA = (k: number) => k * 2 * Math.PI / 9;
export const CUP_RINGS = [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => T(CA(k) + 0.17));

// ---------- 4. memory plates: stand still on one and it remembers an Act for you ----------
export const PLATES: { world: string; planet: number; spot: Spot; name: string }[] = [
  { world: 'hub', planet: 0, spot: d(-0.5, 0.85, 0.3), name: 'Memory Plate · the Pond' },
  { world: 'deeds', planet: 0, spot: d(-0.35, 1, 0.3), name: 'Memory Plate · the Lands' },
  { world: 'continent', planet: 0, spot: T(CA(6) + 0.3), name: 'Memory Plate · the Vault' },
  { world: 'beyond', planet: 0, spot: d(-0.45, 0.85, -0.25), name: 'Memory Plate · the Gates' },
];
export const PLATE_FLAG = (k: number) => `plate${k}`;

export const ACT7_MISSIONS: MissionDef[] = [
  S('continent:cup', { world: 'continent', side: true, title: 'Hasu Gallop Cup', blurb: 'Nine rings once round the Continent, every region in turn. Hasu has to carry you the whole way.', objectives: [
    { kind: 'race', planet: 0, spots: CUP_RINGS, alt: 1.8, time: 75, ride: true, label: 'Gallop through the nine rings on Hasu' },
    { kind: 'collect', orbs: [14], label: 'Take the Gallop Cup spore' }], reward: { flag: 'gallopCup' } }),
];

export function applyAct7(W: Record<string, WorldDef>) {
  SIGNS.forEach((s, k) => { const w = W[s.world]; (w.props ??= []).push({ planet: s.planet, spot: s.spot, kind: 'sign', decodeFlag: SIGN_FLAG(k), decodeMsg: s.read, name: s.name, sub: 'Decode here' } as PropDef); });
  W.continent.orbs.push(spore(0, T(CA(0) + 0.3), { needs: 'm:continent:cup:0' }));   // continent 14: Gallop Cup prize
  W.hub.orbs.push(spore(0, d(0.28, 1, 0.5), { needs: 'signsAll' }));   // hub 0: the Six Signs prize, in the Still-Water Garden
  PLATES.forEach((pl, k) => (W[pl.world].props ??= []).push({ planet: pl.planet, spot: pl.spot, kind: 'plate', lit: PLATE_FLAG(k), name: pl.name, sub: 'stand still on it' }));
  W.hub.orbs.push(spore(0, d(-0.3, 0.9, 0.55), { needs: 'platesAll' }));  // hub 1: all four memories
}
