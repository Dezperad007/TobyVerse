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

// ---------- 5. ghost isles in the Archipelago (after the seams are shut) ----------
const GH = [{ a: 3 * 2 * Math.PI / 9, y: 9, from: 4 }, { a: 7 * 2 * Math.PI / 9, y: -7, from: 8 }];
export const GHOST_POS = GH.map(g => [Math.cos(g.a) * 60, g.y, Math.sin(g.a) * 60] as [number, number, number]);
const landP = (pl: number): [number, number, number] => { const k = pl - 1; return [Math.cos(k * 2 * Math.PI / 9) * 40, Math.sin(k * 1.3) * 4, Math.sin(k * 2 * Math.PI / 9) * 40]; };
const dirTo = (f: number[], t: number[], y: number): Spot => { const x = t[0] - f[0], z = t[2] - f[2], l = Math.hypot(x, z) || 1; return d(x / l, y, z / l); };

// ---------- 6. the daily isle: one Landmark Isle a day blooms (device-only streak, never in the synced save) ----------
export const DAILY_KEY = 'tobyverse.daily';
export const dayKey = (t = new Date()) => `${t.getFullYear()}-${String(t.getMonth() + 1).padStart(2, '0')}-${String(t.getDate()).padStart(2, '0')}`;
export const dailyIsle = (t = new Date()) => { const k = dayKey(t); let h = 0; for (const c of k) h = (h * 31 + c.charCodeAt(0)) | 0; return 1 + (Math.abs(h) % 9); };
export function claimDaily(t = new Date()): { streak: number; fresh: boolean } {
  let st: { day?: string; streak?: number } = {}; try { st = JSON.parse(localStorage.getItem(DAILY_KEY) || '{}'); } catch { st = {}; }
  const today = dayKey(t); if (st.day === today) return { streak: st.streak ?? 1, fresh: false };
  const y = new Date(t); y.setDate(y.getDate() - 1); const streak = st.day === dayKey(y) ? (st.streak ?? 0) + 1 : 1;
  try { localStorage.setItem(DAILY_KEY, JSON.stringify({ day: today, streak })); } catch { /* private mode: no streak */ }
  return { streak, fresh: true };
}
export const dailyClaimed = (t = new Date()) => { try { return JSON.parse(localStorage.getItem(DAILY_KEY) || '{}').day === dayKey(t); } catch { return false; } };

// ---------- 7. the Continent: keeper camps, region micro-events and the Ascend mission ----------
export const CAMPS = [{ k: 1, who: 'satoby', name: 'Satoby’s Camp' }, { k: 4, who: 'hush', name: 'Hush’s Camp' }, { k: 7, who: 'og', name: 'OG’s Camp' }].map(c => ({ ...c, spot: T(CA(c.k) + 0.22) }));
export const REGION_EVENTS = [
  'a spore drift rolls over the {r} region', 'lily lanterns float up from the {r} region', 'the {r} region hums, the way the Gates used to',
  'a warm wind crosses the {r} region', 'frogs sing all at once in the {r} region', 'starlight pools on the {r} region',
];

// ---------- 4. Ripple Stones (NB39, formerly memory plates): stand still on one and it remembers an Act for you. Flags stay plate0-3 / platesAll ----------
export const PLATES: { world: string; planet: number; spot: Spot; name: string }[] = [
  { world: 'hub', planet: 0, spot: d(-0.72, 0.68, 0.05), name: 'Ripple Stone · the Pond' } /* NB26: its own clearing between the Observatory, the Gate Stones and the Sporegrove portal (was 2.5 m from a Gate Stone) */,
  { world: 'deeds', planet: 0, spot: d(-0.35, 1, 0.3), name: 'Ripple Stone · the Lands' },
  { world: 'continent', planet: 0, spot: T(CA(6) + 0.3), name: 'Ripple Stone · the Vault' },
  { world: 'beyond', planet: 0, spot: d(-0.45, 0.85, -0.25), name: 'Ripple Stone · the Gates' },
];
export const PLATE_FLAG = (k: number) => `plate${k}`;

export const ACT7_MISSIONS: MissionDef[] = [
  S('continent:cup', { world: 'continent', side: true, title: 'Hasu Gallop Cup', blurb: 'Nine rings once round the Continent, every region in turn. Hasu has to carry you the whole way.', objectives: [
    { kind: 'race', planet: 0, spots: CUP_RINGS, alt: 1.8, time: 75, ride: true, label: 'Gallop through the nine rings on Hasu' },
    { kind: 'collect', orbs: [14], label: 'Take the Gallop Cup spore' }], reward: { flag: 'gallopCup' } }),
  S('beyond:trial', { world: 'beyond', side: true, coop: true, title: 'Keepers’ Trial', blurb: 'A trial for two. With a Keeper beside you (O), keep still together in the Gate Court, then wake three of the Nine Gates.', objectives: [
    { kind: 'flag', flag: 'boss:veil', label: 'Answer Shadower in the Gate Court first' },
    { kind: 'still', planet: 0, spot: d(0.3, 1, -0.3), r: 3.5, secs: 4, label: 'Keep still together in the Court' },
    ...[0, 3, 6].map(k => ({ kind: 'spin' as const, planet: 0, spot: d(Math.cos(k * 2 * Math.PI / 9 + 0.35), 0.12, Math.sin(k * 2 * Math.PI / 9 + 0.35)), r: 3.2, label: `Wake the ${['Pond', 'Waystones', 'Stillwater'][[0, 3, 6].indexOf(k)]} Gate together` })),
    { kind: 'collect', orbs: [3], label: 'Take the Keepers’ spore' }], reward: { flag: 'keepersTrial' } }),
  S('continent:ascend', { world: 'continent', side: true, after: 'continent:veil', title: 'Ascend', blurb: 'The three Keepers made camp on the Continent. Sit a while at each fire, then climb to the Still Sky and look down at the whole ring.', objectives: [
    ...CAMPS.map(c => ({ kind: 'still' as const, planet: 0, spot: c.spot, r: 3.2, secs: 2.5, label: `Sit by the fire at ${c.name}` })),
    { kind: 'reach', planet: 2, spot: d(0, 1, 0), r: 7, label: 'Land on the Still Sky and look back at the whole ring' },
    { kind: 'collect', orbs: [15], label: 'Take the Ascend spore' }], reward: { flag: 'ascended' } }),
];

export function applyAct7(W: Record<string, WorldDef>) {
  SIGNS.forEach((s, k) => { const w = W[s.world]; (w.props ??= []).push({ planet: s.planet, spot: s.spot, kind: 'sign', decodeFlag: SIGN_FLAG(k), decodeMsg: s.read, name: s.name, sub: 'Decode here' } as PropDef); });
  W.continent.orbs.push(spore(0, T(CA(0) + 0.3), { needs: 'm:continent:cup:0' }));   // continent 14: Gallop Cup prize
  CAMPS.forEach(c => W.continent.props!.push({ planet: 0, spot: c.spot, kind: 'camp', name: c.name, sub: 'sit by the fire', lit: 'camp:' + c.who }));
  W.continent.orbs.push(spore(2, d(-0.62, 0.45, -0.62), { needs: 'm:continent:ascend:3' }));    // continent 15: the Ascend prize, on the Still Sky
  W.beyond.orbs.push(spore(0, d(0.3, 1, -0.3), { needs: 'm:beyond:trial:4' }));   // beyond 3: the Keepers' Trial prize
  W.hub.orbs.push(spore(0, d(0.28, 1, 0.5), { needs: 'signsAll' }));   // hub 0: the Six Signs prize, in the Still-Water Garden
  { const w = W.deeds; GH.forEach((g, j) => { const pi = w.planets.length; /* deeds 17, 18 */
      w.planets.push({ id: 'ghost' + j, name: 'Ghost Isle', shape: 'sphere', pos: GHOST_POS[j], size: 3.8, theme: 'hub', color: 0xc8d8f0 });
      w.pads.push({ planet: g.from, spot: dirTo(landP(g.from), GHOST_POS[j], 0.5), kind: 'launch', target: pi, flag: 'm:deeds:seal:8', flagMsg: 'Something pale waits past the ring. Shut the five seams first.', label: 'Ghost Isle', labelSub: 'after the seams' });
      w.pads.push({ planet: pi, spot: dirTo(GHOST_POS[j], landP(g.from), 0.4), kind: 'launch', target: g.from });
      w.orbs.push(spore(pi, d(0.2, 1, 0.1)));                                      // deeds 12, 13: one spore on each ghost isle
    }); }
  PLATES.forEach((pl, k) => (W[pl.world].props ??= []).push({ planet: pl.planet, spot: pl.spot, kind: 'plate', lit: PLATE_FLAG(k), name: pl.name, sub: 'stand still · watch the water' }));
  W.hub.orbs.push(spore(0, d(-0.3, 0.9, 0.55), { needs: 'platesAll' }));  // hub 1: all four memories
}
