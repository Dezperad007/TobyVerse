import type { WorldDef, OrbDef, PadDef, PropDef, PortalDef, CurrentDef } from './worlds';
import type { Spot } from './planets';
import type { MissionDef } from './missions';
// M6: the two Act IV open worlds (the Archipelago of Deeds and The Continent), the Nine Gates, the Tenth Gate and
// the Gate Court past them. Orb / planet indices are save format: append only.
type V3 = [number, number, number];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const T = (a: number, b = Math.PI / 2): Spot => ({ a, b });
const spore = (planet: number, spot: Spot, o: Partial<OrbDef> = {}): OrbDef => ({ planet, spot, kind: 'spore', ...o });
const home = (planet: number, spot: Spot): PortalDef => ({ planet, spot, to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe });
const S = (id: string, o: Omit<MissionDef, 'id'>): MissionDef => ({ id, ...o });
const PI = Math.PI;
const toward = (a: V3, b: V3, ra: number, lift: number): V3 => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); return [a[0] + dx / l * (ra + lift), a[1] + dy / l * (ra + lift), a[2] + dz / l * (ra + lift)]; };
const ribbon = (a: V3, ra: number, b: V3, rb: number, color: number, speed = 15): CurrentDef => {
  const p0 = toward(a, b, ra, 1.0), p3 = toward(b, a, rb, 1.6); const m = (k: number): V3 => [p0[0] + (p3[0] - p0[0]) * k, p0[1] + (p3[1] - p0[1]) * k + Math.sin(k * PI) * 4, p0[2] + (p3[2] - p0[2]) * k];
  return { pts: [p0, m(0.25), m(0.5), m(0.75), p3], r: 2.6, speed, lift: 0.95, color };
};
const dirTo = (from: V3, to: V3, y = 0.35): Spot => { const x = to[0] - from[0], z = to[2] - from[2], l = Math.hypot(x, z) || 1; return d(x / l, y, z / l); };

/** the six Act IV Gate Stones (the Tenth Gate needs all six) */
export const ACT4_ALL = ['echoes', 'epoch', 'current', 'nebula', 'deeds', 'continent'] as const;
/** the nine Lands, in ring order (Land Stones on the Continent's pylons; Gate arches in the Gate Court) */
export const LANDS = ['Pond', 'Sporegrove', 'Emberreach', 'Waystone', 'Mossmere', 'Windsong', 'Stillwater', 'Silverfog', 'Dawnwalk'];
const LAND_COL = [0x4fb4fe, 0x9a7aff, 0xff7a3a, 0xc8b88a, 0x5fae78, 0xb8e06a, 0x7fd8e6, 0xd8ecff, 0xffd060];
/** what the Tenth Gate asks for */
export const TENTH_SPORES = 165;
/** what the Jade Chest asks for, once Rune IV glows and the nine grains are home */
export const CHEST_SPORES = 240;

// ---------- Archipelago of Deeds: nine Landmark Isles in a ring around the closed Deed Forge ----------
export const AD_R = 40;
const landPos = (k: number): V3 => [Math.cos(k * 2 * PI / 9) * AD_R, Math.sin(k * 1.3) * 4, Math.sin(k * 2 * PI / 9) * AD_R];
const fakeA = (j: number) => (j < 4 ? 2 * j + 0.5 : 8.5) * 2 * PI / 9;
const fakePos = (j: number): V3 => [Math.cos(fakeA(j)) * 56, [5, -5, 6, -4, 3][j], Math.sin(fakeA(j)) * 56]; /* outside the ring, so no Forge flight passes them */
/** which landmark isle (planet index) hands you to each counterfeit isle */
const FAKE_FROM = [1, 3, 5, 7, 9];
export const AD_FAKES = [10, 11, 12, 13, 14];
const ISLE_NAMES = ['Pond Isle', 'Grove Isle', 'Ember Isle', 'Waystone Isle', 'Moss Isle', 'Windsong Isle', 'Drift Isle', 'Silverfog Isle', 'Dawnwalk Isle'];
const ORD = ['first', 'second', 'third', 'fourth', 'fifth'];
const AD_RELIC = d(0.45, 0.9, -0.2);

// ---------- The Continent: one torus ring in nine regions; the Still Sky in the hole, the Tenth Gate isle above it ----------
export const CT_R = 46, CT_TUBE = 10;
export const CT_A = (k: number) => k * 2 * PI / 9;
/** M8: the nine region ground palettes, Pond → Sunfield (same order as LANDS) */
export const CT_PALETTE = [0x5fae7a, 0x8f74bc, 0xb8734e, 0xb8a87a, 0x4f9a78, 0x9cc65c, 0x6a9cbc, 0xc4d8e6, 0xd8b25a];
/** relocker pylons (Hold the Gates) */
export const CT_RELOCK = [2, 5, 8];
export const CT_STILL: V3 = [0, 0, 0], CT_TENTH: V3 = [0, 30, 0], CT_COURT: V3 = [0, -32, 0];
/** the far silhouette on the skybridge: never reachable, always distant */
export const SILHOUETTE: V3 = [0, 70, -300];

export const ACT6_WORLDS: Record<string, WorldDef> = {
  deeds: {
    id: 'deeds', name: 'Archipelago of Deeds', subtitle: 'Act IV · every deed has an isle', sky: 0x0c0a18, keyName: 'Archipelago Gate Stone', door: 4, act: 4, stones: 2, open: true,
    planets: [
      { id: 'forge', name: 'Deed Forge', shape: 'cylinder', pos: [0, 0, 0], size: 8, height: 6, round: 1.5, theme: 'ember', color: 0x6a5a6e, decor: { rocks: 3 } },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ({ id: 'isle' + k, name: ISLE_NAMES[k], shape: (k % 3 === 1 ? 'cube' : 'sphere') as 'cube' | 'sphere', round: 1.6, pos: landPos(k), size: k % 3 === 1 ? 4.6 : 5.5,
        theme: (['pond', 'spore', 'ember', 'hub', 'spore', 'hub', 'pond', 'hub', 'ember'] as const)[k], color: LAND_COL[k], decor: k % 2 ? { flowers: 3 } : { pads: 2, mushrooms: 2 } })),
      ...[0, 1, 2, 3, 4].map(j => ({ id: 'fake' + j, name: 'Counterfeit Isle', shape: 'sphere' as const, pos: fakePos(j), size: 3.6, theme: 'hub' as const, color: 0x8a7a9a })),
      { id: 'mint', name: 'The Mint', shape: 'sphere', pos: [0, 32, 0], size: 7, theme: 'ember', color: 0x5a4a5e, hacked: true },
      { id: 'fog', name: 'Fog Isle', shape: 'sphere', pos: [0, -26, 0], size: 4.5, theme: 'spore', color: 0x7a8aa0, decor: { mushrooms: 3 } },
    ],
    spawn: { planet: 1, spot: d(-0.6, 0.8, 0.2), look: d(-1, 0, 0) },
    orbs: [
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => spore(1 + k, d(-0.3, 0.9, 0.4))),                              // 0-8 one on each landmark isle
      { planet: 15, spot: d(0, 1, 0), kind: 'key' },                                                       // 9 Archipelago Gate Stone (the Counterfeiter guards it)
      spore(0, d(0.7, 0, 0.7), { needs: 'm:deeds:isles:8' }),                                              // 10 Nine Isles prize, on the Forge wall
      spore(16, d(0.1, -1, 0.2), { hidden: true }),                                                         // 11 cipher spore under the fog
    ],
    pads: [
      { planet: 0, spot: dirTo([0, 0, 0], landPos(0), 0.25), kind: 'launch', target: 1 },
      { planet: 0, spot: dirTo([0, 0, 0], landPos(3), 0.25), kind: 'launch', target: 4 },
      { planet: 0, spot: dirTo([0, 0, 0], landPos(6), 0.25), kind: 'launch', target: 7 },
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map((k): PadDef => ({ planet: 1 + k, spot: d(-Math.cos(k * 2 * PI / 9) * 0.75, -0.6, -Math.sin(k * 2 * PI / 9) * 0.75), kind: 'launch', target: 0 })) /* under the Forge-facing shoulder, so flights in from the Forge never touch it */,
      ...[0, 1, 2, 3, 4].map((j): PadDef => ({ planet: FAKE_FROM[j], spot: dirTo(landPos(FAKE_FROM[j] - 1), fakePos(j), 0.5), kind: 'launch', target: 10 + j })),
      ...[0, 1, 2, 3, 4].map((j): PadDef => ({ planet: 10 + j, spot: dirTo(fakePos(j), landPos(FAKE_FROM[j] - 1), 0.4), kind: 'launch', target: FAKE_FROM[j] })),
      { planet: 0, spot: d(0.2, -1, 0.1), kind: 'launch', target: 16, flag: 'm:deeds:seal:8', flagMsg: 'Fog below. Shut all five counterfeit seams first.', label: 'Fog Isle', labelSub: 'the Keepers’ Trial' },
      { planet: 16, spot: d(0.3, 1, 0.2), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-0.2, 1, -0.2), kind: 'launch', target: 15, flag: 'm:deeds:seal:9', flagMsg: 'The Mint is shut. Pass the Keepers’ Trial in the fog first.', label: 'The Mint', labelSub: 'after the Keepers’ Trial' },
      { planet: 15, spot: d(0.9, -0.35, 0.3), kind: 'launch', target: 0, aim: d(-0.3, 1, -0.1), power: 16 },
    ],
    currents: [0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => ribbon(landPos(k), 5.5, landPos((k + 1) % 9), 5.5, k % 2 ? 0xfff0c8 : 0xffd8a0)),
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0.4, sp: 0.35 }],
    nodes: [], portals: [home(1, d(-0.5, 0.6, -0.6))],
    props: [
      { planet: 1, spot: AD_RELIC, kind: 'stone', lit: 'm:deeds:seal:0', name: 'The Compass', sub: 'spin to turn it' },
      { planet: 4, spot: AD_RELIC, kind: 'lotus', lit: 'm:deeds:seal:1', name: 'The Seed Vessel', sub: 'wait beside it' },
      { planet: 7, spot: AD_RELIC, kind: 'glyph', lit: 'm:deeds:seal:2', decodeFlag: 'deedRune', name: 'The Ancient Rune', sub: 'Decode here' },
      { planet: 0, spot: d(0.25, 1, 0.3), kind: 'anvil', lit: 'm:deeds:seal:3', name: 'The Deed Forge', sub: 'closed' },
      ...AD_FAKES.map((pl, j): PropDef => ({ planet: pl, spot: d(0, 1, 0), kind: 'seam', hidden: true, flag: `seam${j}`, lit: `seam${j}` })),
      { planet: 16, spot: d(0, 1, 0), kind: 'chime', lit: 'm:deeds:seal:9' },
    ],
    boss: { kind: 'counterfeiter', planet: 15, spot: d(0, 0.4, -0.9), arena: d(0, 0.6, 0.8), intro: 'mintIntro', win: 'mintWin' },
    enterScript: 'deedsIntro', enterJournal: ['deeds'], keyScript: 'deedsKey',
    keyHint: 'The Counterfeiter waits in the Mint above the Forge.',
  },
  continent: {
    id: 'continent', name: 'The Continent', subtitle: 'Act IV · the Nine Gates', sky: 0x0a1410, keyName: 'Continent Gate Stone', door: 4, act: 4, stones: 2, open: true,
    planets: [
      { id: 'ring', name: 'The Continent', shape: 'torus', pos: [0, 0, 0], size: CT_R, tube: CT_TUBE, theme: 'hub', color: 0x6fa86a, regions: CT_PALETTE, decor: { pads: 6, flowers: 14, mushrooms: 8, rocks: 6 } },
      { id: 'court', name: 'Toll Court', shape: 'sphere', pos: CT_COURT, size: 8, theme: 'ember', color: 0x4a3a46, hacked: true },
      { id: 'stillsky', name: 'Still Sky', shape: 'sphere', pos: CT_STILL, size: 4.5, theme: 'pond', color: 0xbfe8d0, decor: { pads: 3, flowers: 3 } },
      { id: 'tenth', name: 'The Tenth Gate', shape: 'sphere', pos: CT_TENTH, size: 6, theme: 'hub', color: 0xd8c890, decor: { flowers: 4 } },
    ],
    spawn: { planet: 0, spot: T(-0.12), look: T(0.3) },
    orbs: [
      ...[0, 1, 2, 3, 4, 5, 6, 7, 8].map(k => spore(0, T(CT_A(k) + 0.2, PI / 2 + (k % 2 ? 0.45 : -0.45)))),   // 0-8 one in each region
      { planet: 1, spot: d(0, -0.9, 0.4), kind: 'key' },                                                     // 9 Continent Gate Stone (the Last Toll guards it)
      spore(2, d(-0.5, 0.8, 0), { needs: 'm:continent:veil:1' }),                                           // 10 the seed's last spore
      spore(3, d(0.6, 0.7, 0.3)), spore(3, d(-0.6, 0.7, -0.3)),                                             // 11-12 on the Tenth Gate isle
      spore(0, T(PI * 1.1, -PI / 2), { hidden: true }),                                                     // 13 cipher spore under the ring
    ],
    pads: [
      { planet: 0, spot: T(PI * 0.25, PI * 1.3), kind: 'launch', target: 1, flag: 'm:continent:gates:11', flagMsg: 'The way below opens once the relockers are gone.', label: 'The Last Toll', labelSub: 'drive off the relockers first' },
      { planet: 1, spot: d(0.5, 0.8, 0.3), kind: 'launch', target: 0, aim: T(PI * 0.25) },
      { planet: 0, spot: T(PI * 1.25, PI), kind: 'launch', target: 2, flag: 'continentGates', flagMsg: 'Something in the hole of the ring is quiet. The Gates come first.', label: 'Still Sky' },
      { planet: 2, spot: d(Math.cos(PI * 1.25), 0.3, Math.sin(PI * 1.25)), kind: 'launch', target: 0, aim: T(PI * 1.25) },
      { planet: 0, spot: T(PI * 0.75, PI * 0.7), kind: 'launch', target: 3, flag: 'tenth', flagMsg: 'TENTH', label: 'The Tenth Gate', labelSub: 'the skybridge' },
      { planet: 3, spot: d(Math.cos(PI * 0.75) * 0.6, -0.8, Math.sin(PI * 0.75) * 0.6), kind: 'launch', target: 0, aim: T(PI * 0.75) },
    ],
    glitches: [{ planet: 1, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0.5, sp: 0.5 }],
    nodes: [],
    portals: [home(0, T(-0.32, PI * 0.25)), home(3, d(-0.55, 0.1, -0.83)), /* NB27b: return portal on the far side of the isle from the Tenth Gate (was 7.5 m) */
      { planet: 3, spot: d(0.15, 0.45, 0.88), to: 'beyond', label: 'The Tenth Gate', color: 0xffd86b, sub: 'Past the Gates · the Gate Court' }],
    props: [
      ...LANDS.map((n, k): PropDef => ({ planet: 0, spot: T(CT_A(k)), kind: 'pylon', lit: `m:continent:gates:${k}`, name: `${n} Gate`, sub: `place the ${n} Stone · spin`, color: LAND_COL[k] })),
      ...CT_RELOCK.map((k, j): PropDef => ({ planet: 0, spot: T(CT_A(k) + 0.09), kind: 'relocker', showIf: 'm:continent:gates:8', goneIf: `m:continent:gates:${9 + j}` })),
      { planet: 2, spot: d(0.35, 1, 0.2), kind: 'lotus', lit: 'continentVeil', name: 'Still Sky', sub: 'be still' },
    ],
    boss: { kind: 'lasttoll', planet: 1, spot: d(0, 0.3, -0.95), arena: d(0.3, 0.7, 0.6), intro: 'lastTollIntro', win: 'lastTollWin' },
    enterScript: 'continentIntro', enterJournal: ['continent'], keyScript: 'continentKey',
    keyHint: 'Place the nine Land Stones, then go below the ring.',
  },
};

/** the Gate Court (Past the Gates, rebuilt in M6): the nine Gate arches ring the threshold, lit by the Land Stones */
export const COURT_PROPS: PropDef[] = LANDS.map((n, k): PropDef => ({ planet: 0, spot: d(Math.cos(k * 2 * PI / 9 + 0.35), 0.12, Math.sin(k * 2 * PI / 9 + 0.35)), kind: 'gatearch', lit: `m:continent:gates:${k}`, name: n, color: LAND_COL[k] }));

export const ACT6_MISSIONS: MissionDef[] = [
  S('deeds:seal', { world: 'deeds', title: 'The Closed Forge', blurb: 'Every deed has an isle. Wake three relics, climb the Deed Forge, spot the five fakes and face the one who forges them.', objectives: [
    { kind: 'spin', planet: 1, spot: AD_RELIC, r: 3, label: 'First Lights: turn the Compass on Pond Isle (spin)' },
    { kind: 'still', planet: 4, spot: AD_RELIC, r: 3, secs: 3, label: 'First Lights: wait by the Seed Vessel on Waystone Isle' },
    { kind: 'flag', flag: 'deedRune', label: 'First Lights: read the Ancient Rune on Drift Isle (Pulse Decode)' },
    { kind: 'reach', planet: 0, spot: d(0, 1, 0), r: 5, label: 'Climb to the top of the Deed Forge' },
    ...ORD.map(o => ({ kind: 'flag' as const, flag: `seam${ORD.indexOf(o)}`, label: `Spot the Fakes: Decode the seam on the ${o} counterfeit isle, then spin it shut` })),
    { kind: 'still', planet: 16, spot: d(0, 1, 0), r: 3, secs: 4, label: 'Keepers’ Trial: be still in the fog' },
    { kind: 'flag', flag: 'boss:deeds', label: 'Beat the Counterfeiter in the Mint' },
    { kind: 'collect', orbs: [9], label: 'Take the Archipelago Gate Stone' }], reward: { flag: 'deedsSeal' } }),
  S('deeds:isles', { world: 'deeds', side: true, title: 'Nine Isles', blurb: 'The ribbons of light run isle to isle. Stand on top of every Landmark Isle.', objectives: [
    ...ISLE_NAMES.map((n, k) => ({ kind: 'reach' as const, planet: 1 + k, spot: d(0, 1, 0), r: 4, label: `Stand on ${n}` })),
    { kind: 'collect', orbs: [10], label: 'Take the prize spore on the Forge wall' }], reward: { flag: 'deedsIsles' } }),
  S('continent:gates', { world: 'continent', title: 'The Nine Gates', blurb: 'One ring, nine regions, nine Gate pylons. Place each Land Stone in order, hold the Gates, and pay no toll.', objectives: [
    ...LANDS.map((n, k) => ({ kind: 'spin' as const, planet: 0, spot: T(CT_A(k)), r: 3.2, label: `Place the ${n} Stone on its pylon` })),
    ...CT_RELOCK.map(k => ({ kind: 'spin' as const, planet: 0, spot: T(CT_A(k) + 0.09), r: 3.2, label: `Hold the Gates: spin the relocker off the ${LANDS[k]} Gate` })),
    { kind: 'flag', flag: 'boss:continent', label: 'The Last Toll: win below the ring' },
    { kind: 'collect', orbs: [9], label: 'Take the Continent Gate Stone' }], reward: { flag: 'continentGates' } }),
  S('continent:veil', { world: 'continent', after: 'continent:gates', title: 'The Quiet Veil', blurb: 'Hasu keeps looking at the hole in the ring. Something there is very quiet.', objectives: [
    { kind: 'reach', planet: 2, spot: d(0.35, 1, 0.2), r: 3.5, label: 'Follow Hasu to the Still Sky' },
    { kind: 'still', planet: 2, spot: d(0.35, 1, 0.2), r: 3, secs: 4, label: 'Be still where it began' },
    { kind: 'collect', orbs: [10], label: 'Take the seed’s last spore' }], reward: { flag: 'continentVeil' } }),
  S('continent:tenth', { world: 'continent', after: 'continent:veil', title: 'The Tenth Gate', blurb: 'Six Act IV Gate Stones, nine Land Stones placed, Hasu’s veil, and 165 spores. Then the skybridge opens.', objectives: [
    { kind: 'flag', flag: 'tenthSeen', label: 'Open the Tenth Gate (six Act IV stones · nine Land Stones · 165 spores)' },
    { kind: 'reach', planet: 3, spot: d(0, 1, 0), r: 4.5, label: 'Cross the skybridge to the Tenth Gate' }], reward: { flag: 'continentTenth' } }),
];
