import type { WorldDef, OrbDef, PadDef, PropDef, PortalDef } from './worlds';
import type { Spot } from './planets';
import type { MissionDef } from './missions';
// Act II (M3): Taboshi rests in the pond. Four standard worlds open behind Door II (the Lily Terrace), and the
// Drift Lake open world opens after two of their Gate Stones. Every Act II world hands over a Gate Stone; all five
// light Rune II. Indices of orbs / planets are part of the save format: append only.
type V3 = [number, number, number];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const out = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z], out: true });
const along = (x: number, y: number, z: number, dist: number): V3 => { const l = Math.hypot(x, y, z); return [x / l * dist, y / l * dist, z / l * dist]; };
const T = (a: number, b = Math.PI / 2): Spot => ({ a, b });
const spore = (planet: number, spot: Spot, o: Partial<OrbDef> = {}): OrbDef => ({ planet, spot, kind: 'spore', ...o });
const home = (planet: number, spot: Spot): PortalDef => ({ planet, spot, to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe });
const PI = Math.PI;

export const ACT2_IDS = ['waystone', 'mossmere', 'meadow', 'reeds', 'drift'] as const;
export const ACT2_STD = ['waystone', 'mossmere', 'meadow', 'reeds'] as const;

// ---------- Waystone Belt: a dark ring planet with four stone isles above it and a compass isle in its middle ----------
export const WS_ISLE = [0, PI / 2, PI, 3 * PI / 2];
const WS_RACE = [2.2, 2.55, 2.9, 3.25, 3.6, 3.95];
// ---------- Mossmere: Moss Back (a standing capsule), two moss moons and a slow Wisp Ring ----------
export const MM_CLEAR: V3[] = [[0.9, 0.3, 0.3], [-0.8, -0.2, 0.55], [0.2, -0.45, -0.85]];
export const MM_STELE: V3[] = [[0.7, -0.4, -0.6], [-0.7, -0.4, -0.6], [0, -0.75, -0.65]];
const MM_LOOP: V3[] = [[1, -0.95, 0.1], [1, -0.55, 0.25], [1, -0.15, 0.35], [1, 0.25, 0.3], [1, 0.65, 0.15], [0.6, 1, 0]];
// ---------- Windsong Terraces: five stacked terraces, updrafts between them, three kite isles ----------
export const MW_TIERS = [{ r: 22, h: 2.5, y: 0 }, { r: 16, h: 2.5, y: 5 }, { r: 11, h: 2.5, y: 10 }, { r: 7, h: 2.5, y: 15 }, { r: 4, h: 2, y: 19.5 }];
/** a point on terrace i's top face at radius rr and angle a, as a ray direction from that terrace's centre */
export const tierTop = (i: number, a: number, rr: number): Spot => rr <= 0 ? d(0, 1, 0) : d(Math.cos(a) * rr, MW_TIERS[i].h, Math.sin(a) * rr);
const MW_UP = [0, 1.6, 3.2, 4.8]; // updraft angles (tier i -> i+1)
const MW_SKY = 33; // M4: the Sky Deck above the summit
const MW_KITES = [{ y: 10, r: 30, a: 4.3 }, { y: 14, r: 27, a: 5.6 }, { y: 22, r: 24, a: 2.6 }]; // anchored beside the pad that reaches each one
/** where an updraft from terrace i sets you down: the open ring of terrace i+1 (between its rim and the next wall) */
export const mwLand = (i: number) => (MW_TIERS[i + 1].r + (MW_TIERS[i + 2]?.r ?? 0)) / 2;
const updraft = (i: number) => { const a = MW_UP[i], t = MW_TIERS[i], n = MW_TIERS[i + 1]; const r0 = (t.r + n.r) / 2, r1 = mwLand(i), top = n.y + n.h;
  const P = (r: number, y: number): V3 => [Math.cos(a) * r, y, Math.sin(a) * r];
  return { pts: [P(r0, t.y + t.h + 0.4), P(r0, top + 2.6), P((r0 + r1) / 2, top + 3.2), P(r1, top + 2.2)], r: 2.6, speed: 10, lift: 0.95, color: 0xfff0c8 }; };
// ---------- Seven Reeds: a dojo disc ringed by seven reed towers, each topped by a small isle ----------
export const RD_N = 7, RD_RING = 10, RD_H = 11, RD_DOJO = { r: 14, h: 1.5 };
const reedA = (i: number) => i / RD_N * PI * 2;
const RD_KATA: V3[] = [0, 1, 2, 3, 4, 5].map(k => { const t = 0.3 + k * 1.15; return [Math.cos(t), -4.5 + k * 1.9, Math.sin(t)] as V3; });
// ---------- Drift Lake: a planet-sized pond. Above is the outer face, the Below its underside (inner face) ----------
export const DL_R = 56, DL_T = 2.5, DL_OUT = DL_R + DL_T;
export const DL_BELOW: V3[] = [[0.7, -0.6, 0.4], [-0.7, -0.5, -0.5], [0.15, -0.2, 0.97]];
export const DL_SEEDS: V3[] = [[0.95, -0.3, 0.1], [-0.6, -0.35, -0.72], [-0.3, -0.4, 0.86]];
const DL_RAFT: V3[] = [[0.35, 0.75, 0.55], [0.55, 0.55, 0.62], [0.72, 0.32, 0.6], [0.85, 0.08, 0.52], [0.9, -0.15, 0.4], [0.85, -0.38, 0.35]];

export const ACT2_WORLDS: Record<string, WorldDef> = {
  waystone: {
    id: 'waystone', name: 'Waystone Belt', subtitle: 'Act II · the stone isles', sky: 0x14100c, keyName: 'Waystone Gate Stone', door: 2, act: 2,
    planets: [
      { id: 'belt', name: 'Waystone Belt', shape: 'torus', pos: [0, 0, 0], size: 30, tube: 6, theme: 'hub', color: 0x4a4f5a, decor: { pads: 18, flowers: 2 } },
      ...WS_ISLE.map((a, i) => ({ id: 'isle' + i, name: ['Dawn Isle', 'Moss Isle', 'Dusk Isle', 'Root Isle'][i], shape: 'sphere' as const, pos: [Math.cos(a) * 30, 19, Math.sin(a) * 30] as V3, size: 5, theme: 'hub' as const, color: [0x5a6a5a, 0x4a6a4a, 0x6a5a4a, 0x5a5a6a][i], decor: { pads: 4, flowers: 1 } })),
      { id: 'compass', name: 'Compass Isle', shape: 'sphere', pos: [0, 0, 0], size: 5, theme: 'hub', color: 0x6a6252, decor: { pads: 3, flowers: 2 } },
      { id: 'cairn', name: 'Cairn Crown', shape: 'sphere', pos: [0, 22, 0], size: 7, theme: 'hub', color: 0x5a5248, hacked: true }, /* M4: the Cairnbreaker's arena */
    ],
    spawn: { planet: 0, spot: T(-0.7), look: T(0) },
    orbs: [
      ...WS_ISLE.map((a, i) => spore(i + 1, d(Math.cos(a), -0.7, Math.sin(a)))),           // 0-3 under each isle
      spore(0, T(1.2, -PI / 2)), spore(0, T(4.0, 0)),                                         // 4-5 ring underside / rim
      spore(0, T(4.4, PI / 4), { needs: 'm:way:run:0' }),                                      // 6 Compass Run prize
      spore(5, d(0, 1, 0.3), { needs: 'm:way:tenth:0' }),                                      // 7 the tenth stone
      { planet: 6, spot: d(0, 1, 0), kind: 'key' },                                            // 8 Gate Stone (M4: the Cairnbreaker guards it)
      spore(0, T(3.0, -PI / 2), { hidden: true }),                                             // 9 cipher spore
      spore(6, d(0.7, 0.3, 0.6), { needs: 'boss:waystone' }),                                  // 10 M4: the Cairnbreaker's spore
    ],
    pads: [
      ...WS_ISLE.map((a, i): PadDef => ({ planet: 0, spot: T(a + 0.35), kind: 'launch', target: i + 1 })),
      ...WS_ISLE.map((a, i): PadDef => ({ planet: i + 1, spot: d(Math.cos(a), 0.15, Math.sin(a)), kind: 'launch', target: 0 })),
      { planet: 0, spot: T(2.7, PI), kind: 'launch', target: 5 },
      { planet: 5, spot: d(0.9, 0, -0.43), kind: 'launch', target: 0, aim: T(2.7 - PI, PI) }, /* opposite where the inner-rim launch lands; aims at the belt's inner rim, not its (shared) centre */
      { planet: 5, spot: d(-0.8, 0.6, 0.2), kind: 'launch', target: 6, flag: 'm:way:link:3', flagMsg: 'The Cairn Crown is sealed. Wake all four standing stones first.' }, { planet: 6, spot: d(0, -0.45, 1), kind: 'launch', target: 5 },
    ],
    glitches: [
      { planet: 2, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0, sp: 0.5 },
      { planet: 4, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 1.5, sp: -0.5 },
    ],
    nodes: [], portals: [home(0, T(-0.95))], /* NB27b: clear of the Root Isle launch pad (was 2.9 m) */
    props: WS_ISLE.map((_, i): PropDef => ({ planet: i + 1, spot: d(0, 1, 0), kind: 'stone', lit: `m:way:link:${i}` })),
    boss: { kind: 'cairn', planet: 6, spot: d(0, 0.3, -1), arena: d(0, 0.6, 0.8), intro: 'cairnIntro', win: 'cairnWin' },
    enterScript: 'wayIntro', enterJournal: ['waystone'],
  },
  mossmere: {
    id: 'mossmere', name: 'Mossmere', subtitle: 'Act II · the sleeping moss', sky: 0x04121a, keyName: 'Mossmere Gate Stone', door: 2, act: 2,
    planets: [
      { id: 'mossback', name: 'Moss Back', shape: 'capsule', pos: [0, 0, 0], size: 12, len: 18, theme: 'pond', color: 0x2f7a4a, decor: { pads: 34, flowers: 8 } },
      { id: 'mossA', name: 'Fern Moon', shape: 'sphere', pos: [0, 22, 30], size: 8, theme: 'pond', color: 0x3a8a5a, decor: { pads: 8, flowers: 3 } },
      { id: 'mossB', name: "Hush's Hollow", shape: 'sphere', pos: [0, -22, -30], size: 6, theme: 'pond', color: 0x2a5a4a, decor: { pads: 5 } },
      { id: 'wisp', name: 'Wisp Ring', shape: 'torus', pos: [0, 0, 0], size: 26, tube: 2.2, theme: 'pond', color: 0x3a8a8a, decor: { pads: 10, flowers: 2 }, motion: { spin: { axis: [0, 1, 0], rate: 0.06 } } },
      { id: 'glade', name: 'Mimic Glade', shape: 'sphere', pos: [0, 46, 0], size: 7, theme: 'pond', color: 0x2a5a3a, hacked: true }, /* M4: the Kiribako Mimic's arena */
    ],
    spawn: { planet: 0, spot: d(0, 0.2, 1), look: d(1, 0, 0) },
    orbs: [
      ...MM_CLEAR.map((v, i) => spore(0, d(v[0] + 0.12, v[1] + 0.12, v[2]), { needs: `m:moss:patience:${i}` })), // 0-2 crate spores
      spore(1, d(0, 1, 0)), spore(1, d(1, 0, 0)),                                                               // 3-4
      spore(2, d(0, -1, 0)),                                                                                    // 5
      spore(0, d(0.2, 1, 0), { needs: 'm:moss:loop:0' }),                                                       // 6 loop prize
      spore(2, d(0, 0, -1), { needs: 'm:moss:hollow:2' }),                                                      // 7 Hush's Hollow prize
      spore(0, d(0, 1, 0.1), { hidden: true }),                                                                 // 8 cipher spore
      { planet: 4, spot: d(0, 1, 0), kind: 'key' },                                                            // 9 Gate Stone (M4: the Kiribako Mimic guards it)
      spore(3, T(PI, PI / 2)),                                                                                  // 10 on the Wisp Ring
      spore(4, d(0.7, 0.3, 0.6), { needs: 'boss:mossmere' }),                                                   // 11 M4: the Mimic's spore
    ],
    pads: [
      { planet: 0, spot: d(0, 0.6, 0.8), kind: 'launch', target: 1 }, { planet: 1, spot: d(0, -0.6, -0.8), kind: 'launch', target: 0 },
      { planet: 0, spot: d(0, -0.6, -0.8), kind: 'launch', target: 2 }, { planet: 2, spot: d(0, 0.6, 0.8), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-1, 0, 0.05), kind: 'launch', target: 3 }, { planet: 3, spot: T(0, PI), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-0.5, 1, -0.5), kind: 'launch', target: 4, flag: 'm:moss:patience:3', flagMsg: 'The glade above is sealed. Open all three crates first.' }, { planet: 4, spot: d(0, -0.5, 1), kind: 'launch', target: 0 },
    ],
    glitches: [
      { planet: 1, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0.6, sp: 0.4 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 2.4, sp: -0.12 },
    ],
    nodes: [], portals: [home(0, d(-0.3, 0.05, 1))],
    props: [
      ...MM_CLEAR.map((v, i): PropDef => ({ planet: 0, spot: d(...v), kind: 'crate', lit: `m:moss:patience:${i}` })),
      ...MM_STELE.map((v, i): PropDef => ({ planet: 2, spot: d(...v), kind: 'stone', lit: `m:moss:hollow:${i}` })),
    ],
    boss: { kind: 'mimic', planet: 4, spot: d(1, 0.35, 0), arena: d(0, 0.5, 0.85), intro: 'mimicIntro', win: 'mimicWin' },
    enterScript: 'mossIntro', enterJournal: ['mossmere'],
  },
  meadow: {
    id: 'meadow', name: 'Windsong Terraces', subtitle: 'Act II · the meadow ziggurat', sky: 0x5a3a4a, keyName: 'Windsong Gate Stone', door: 2, act: 2,
    planets: [
      ...MW_TIERS.map((t, i) => ({ id: 'tier' + i, name: ['Low Terrace', 'Wind Terrace', 'Chime Terrace', 'High Terrace', 'Summit'][i], shape: 'cylinder' as const, pos: [0, t.y, 0] as V3, size: t.r, height: t.h, round: i === 4 ? 1.1 : 1.5, theme: 'hub' as const, color: [0x5a9a4a, 0x6aaa52, 0x7ab85a, 0x8ac062, 0xa0c86a][i], decor: { pads: [26, 16, 9, 4, 0][i], flowers: [8, 5, 3, 2, 0][i] } })),
      ...MW_KITES.map((k, i) => ({ id: 'kite' + i, name: 'Kite Isle', shape: 'sphere' as const, pos: [Math.cos(k.a) * k.r, k.y, Math.sin(k.a) * k.r] as V3, size: 3, theme: 'hub' as const, color: [0xd8a060, 0xc890d0, 0x80c0e0][i], decor: { flowers: 1, pads: 1 } })),
      { id: 'sky', name: 'Sky Deck', shape: 'cylinder', pos: [0, MW_SKY, 0], size: 10, height: 1, round: 0.8, theme: 'hub', color: 0x9ab88a, hacked: true }, /* M4: the Windbreaker's arena */
    ],
    spawn: { planet: 0, spot: tierTop(0, 1.4, 20), look: tierTop(0, 0, 18) },
    orbs: [
      spore(0, tierTop(0, 0.4, 20)), spore(0, tierTop(0, 3.5, 20)),                       // 0-1
      spore(1, tierTop(1, 4.0, 13.5)), spore(2, tierTop(2, 0.6, 9)), spore(3, tierTop(3, 2.4, 5.5)), // 2-4
      ...MW_KITES.map((_, i) => spore(5 + i, d(0, -1, 0))),                                // 5-7 under the kites
      spore(0, tierTop(0, 2.2, 20.5), { needs: 'm:meadow:slalom:0' }),                     // 8 slalom prize
      spore(3, tierTop(3, 5.4, 5.5), { needs: 'm:meadow:chimes:2' }),                      // 9 chime prize
      { planet: 8, spot: d(0, 1, 0), kind: 'key' },                                        // 10 Gate Stone (M4: the Windbreaker guards it)
      spore(0, d(0.7, 0, -0.7), { hidden: true }),                                         // 11 cipher spore (on the wall)
      spore(8, d(4, 1, 4), { needs: 'boss:meadow' }),                                      // 12 M4: the Windbreaker's spore
    ],
    pads: [
      { planet: 0, spot: tierTop(0, 4.3, 20.5), kind: 'launch', target: 5 }, { planet: 1, spot: tierTop(1, 5.6, 15), kind: 'launch', target: 6 }, { planet: 2, spot: tierTop(2, 2.6, 10), kind: 'launch', target: 7 },
      ...MW_KITES.map((k, i): PadDef => ({ planet: 5 + i, spot: d(-Math.cos(k.a), -0.35, -Math.sin(k.a)), kind: 'launch', target: i, aim: tierTop(i, k.a, MW_TIERS[i].r - 1.5) })), /* back to the rim of the terrace that launched you */
      { planet: 4, spot: d(-1.2, 1, -0.8), kind: 'launch', target: 8, flag: 'm:meadow:climb:3', flagMsg: 'The Sky Deck is sealed. Ring the summit chime first.' }, { planet: 8, spot: d(8.4, 1, 0), kind: 'launch', target: 3, drop: true, power: 14 } /* down to the High Terrace */,
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [1, 0.12, 0], b: [0, 0.12, 1], th: 0, sp: 0.18 }],
    nodes: [], portals: [home(0, tierTop(0, 1.0, 20))],
    currents: [...[0, 1, 2, 3].map(updraft), ...[-1, 1].map(sx => ({ pts: [[sx * 6, MW_SKY + 1.2, 0], [sx * 6, MW_SKY + 9, 0]] as V3[], r: 2.2, speed: 9, lift: 0.95, color: 0xfff0c8 }))], /* M4: two updrafts on the Sky Deck */
    boss: { kind: 'windbreaker', planet: 8, spot: d(0, 1, 0), arena: d(0, 1, 0.6), intro: 'windIntro', win: 'windWin' },
    props: [
      { planet: 4, spot: d(0.4, 1, 0.2), kind: 'chime', lit: 'm:meadow:climb:3' },
      ...MW_KITES.map((_, i): PropDef => ({ planet: 5 + i, spot: d(0.5, 0.8, 0.3), kind: 'chime', lit: `m:meadow:chimes:${i}` })),
    ],
    enterScript: 'meadowIntro', enterJournal: ['meadow'],
  },
  reeds: {
    id: 'reeds', name: 'Seven Reeds', subtitle: 'Act II · seven reeds, one pond', sky: 0x101012, keyName: 'Seven Reeds Gate Stone', door: 2, act: 2,
    planets: [
      { id: 'dojo', name: 'Reed Dojo', shape: 'cylinder', pos: [0, 0, 0], size: RD_DOJO.r, height: RD_DOJO.h, round: 1.2, theme: 'hub', color: 0xcfc8b4, decor: { pads: 10, flowers: 3 } },
      ...Array.from({ length: RD_N }, (_, i) => ({ id: 'reed' + i, name: 'Reed ' + (i + 1), shape: 'cylinder' as const, pos: [Math.cos(reedA(i)) * RD_RING, RD_H + 0.3, Math.sin(reedA(i)) * RD_RING] as V3 /* the foot sits inside the dojo, so there is no seam to fall through */, size: 1.6, height: RD_H, round: 0.6, theme: 'hub' as const, color: 0x3a3a38 })),
      ...Array.from({ length: RD_N }, (_, i) => ({ id: 'reedtop' + i, name: 'Reed Crown', shape: 'sphere' as const, pos: [Math.cos(reedA(i)) * RD_RING, RD_H * 2 + 0.3 + 2.4, Math.sin(reedA(i)) * RD_RING] as V3, size: 2.5, theme: 'hub' as const, color: 0x8a8a84, decor: { flowers: 1, pads: 1 } })),
      { id: 'echo', name: 'Echo Dojo', shape: 'cylinder', pos: [0, 34, 0], size: 9, height: 1, round: 0.8, theme: 'hub', color: 0xb8b0a0, hacked: true }, /* M4: the Ronin Echo's arena */
    ],
    spawn: { planet: 0, spot: d(Math.cos(0.45) * 6, RD_DOJO.h, Math.sin(0.45) * 6), look: d(1, 0.12, 0) },
    orbs: [
      ...[0, 2, 4, 6].map(i => spore(8 + i, d(Math.cos(reedA(i)), 0.2, Math.sin(reedA(i))))),       // 0-3 on crowns
      spore(0, d(Math.cos(1.3) * 5, RD_DOJO.h, Math.sin(1.3) * 5)), spore(0, d(Math.cos(4.0) * 5, RD_DOJO.h, Math.sin(4.0) * 5)), // 4-5
      spore(0, d(Math.cos(2.7) * 4, RD_DOJO.h, Math.sin(2.7) * 4), { needs: 'm:reeds:kata:0' }),     // 6 kata prize
      spore(0, d(Math.cos(5.4) * 4, RD_DOJO.h, Math.sin(5.4) * 4), { needs: 'm:reeds:still:0' }),    // 7 Still Reed prize
      spore(0, d(0, -1, 0), { hidden: true }),                                                       // 8 cipher spore (under the dojo)
      { planet: 15, spot: d(0, 1, 0), kind: 'key' },                                                // 9 Gate Stone (M4: the Ronin Echo guards it)
      spore(15, d(5, 1, 3), { needs: 'boss:reeds' }),                                               // 10 M4: the Ronin Echo's spore
    ],
    pads: [{ planet: 0, spot: d(Math.cos(5.0) * 7, RD_DOJO.h, Math.sin(5.0) * 7), kind: 'launch', target: 15, flag: 'm:reeds:seven:6', flagMsg: 'The Echo Dojo is sealed. Light all seven reeds first.' }, { planet: 15, spot: d(7.4, 1, 0), kind: 'launch', target: 0, drop: true, power: 14 }],
    glitches: [{ planet: 0, path: 'orbit', a: [1, 0.1, 0], b: [0, 0.1, 1], th: 0, sp: 0.15 }], nodes: [],
    portals: [home(0, d(Math.cos(3.6) * 6, RD_DOJO.h, Math.sin(3.6) * 6))],
    props: Array.from({ length: RD_N }, (_, i): PropDef => ({ planet: 8 + i, spot: d(0, 1, 0), kind: 'lantern', lit: `m:reeds:seven:${i}` })),
    boss: { kind: 'ronin', planet: 15, spot: d(0, 1, -0.6), arena: d(0, 1, 0.6), intro: 'roninIntro', win: 'roninWin' },
    enterScript: 'reedsIntro', enterJournal: ['reeds'],
  },
  drift: {
    id: 'drift', name: 'Drift Lake', subtitle: 'Act II · the open lake', sky: 0x1a1430, keyName: 'Stillwater Gate Stone', door: 2, act: 2, stones: 2, open: true,
    planets: [
      { id: 'lake', name: 'Drift Lake', shape: 'shell', pos: [0, 0, 0], size: DL_R, thick: DL_T, theme: 'pond', color: 0x2a6f8f, decor: { pads: 64, flowers: 18 } },
      { id: 'bell', name: 'Bell Island', shape: 'sphere', pos: [0, DL_OUT + 9 + 9, 0], size: 9, theme: 'pond', color: 0x4a8a6a, decor: { pads: 10, flowers: 5 } },
      { id: 'hop', name: 'Hop Isle', shape: 'sphere', pos: along(1, 0.25, 0, DL_OUT + 4 + 1.6), size: 4, theme: 'pond', color: 0x3a8a6a, decor: { pads: 3, flowers: 1 } },
      { id: 'flutter', name: 'Flutter Isle', shape: 'sphere', pos: along(-1, 0.25, 0, DL_OUT + 4 + 6.5), size: 4, theme: 'pond', color: 0x5a9a7a, decor: { pads: 3, flowers: 1 } },
      { id: 'cipher', name: 'Cipher Isle', shape: 'sphere', pos: along(0, 0.25, 1, DL_OUT + 4 + 10), size: 4, theme: 'pond', color: 0x4a7a9a, decor: { pads: 3, flowers: 1 } },
      { id: 'below', name: 'Mirror Isle', shape: 'sphere', pos: along(0, -0.4, -1, DL_R - 4 - 7), size: 4, theme: 'pond', color: 0x5a4a8a, decor: { pads: 3, flowers: 1 } },
      { id: 'dais', name: "Spoof's Dais", shape: 'sphere', pos: [0, DL_OUT + 9 + 9 + 9 + 9 + 7, 0], size: 7, theme: 'hub', color: 0x5a5a8a, hacked: true },
    ],
    spawn: { planet: 0, spot: out(0.35, 0.5, 0.8), look: out(0, 1, 0) },
    orbs: [
      ...([[0.8, 0.5, 0.3], [-0.7, 0.55, 0.45], [0.2, 0.2, -0.95], [-0.45, -0.2, 0.85], [0.9, -0.4, -0.2], [-0.85, -0.45, -0.2], [0.3, -0.85, 0.4], [-0.2, -0.9, -0.35]] as V3[]).map(v => spore(0, out(...v))), // 0-7 Above
      ...([[0.6, 0.3, 0.7], [-0.6, 0.2, 0.75], [0.1, -0.9, 0.4], [-0.5, -0.4, -0.75]] as V3[]).map(v => spore(0, d(...v))),                                                // 8-11 Below
      spore(1, d(0.75, 0.55, 0.3), { needs: 'm:drift:calm:0' }), spore(1, d(-0.75, 0.55, -0.3), { needs: 'm:drift:calm:0' }),                                          // 12-13
      ...DL_SEEDS.map(v => spore(0, out(...v), { needs: 'm:drift:below:2' })),                                                                                             // 14-16 lotus seeds
      spore(0, out(0.8, -0.55, 0.25), { needs: 'm:drift:raft:0' }),                                                                                                        // 17 raft prize
      spore(1, d(-0.5, 0.8, 0.3), { needs: 'm:drift:bell2:0' }),                                                                                                           // 18 backwards bell prize
      spore(2, d(1, -0.6, 0.3)), spore(3, d(-1, -0.6, 0.3)), spore(4, d(0.3, -0.6, 1)), spore(5, d(0.5, -0.6, -1)),                                                     // 19-22 one per bell isle
      spore(0, out(-0.3, 0.75, -0.6), { hidden: true }),                                                                                                                   // 23 cipher spore
      { planet: 6, spot: d(0, 1, 0), kind: 'key' },                                                                                                                        // 24 Stillwater Gate Stone (Spoof guards it)
    ],
    pads: [
      { planet: 0, spot: out(0.16, 1, 0.12), kind: 'launch', target: 1 }, { planet: 1, spot: d(0, -0.25, 1), kind: 'launch', target: 0 },
      { planet: 0, spot: out(0, 0.25, 1), kind: 'launch', target: 4, hidden: true }, { planet: 4, spot: d(1, 0, 0), kind: 'launch', target: 0 },
      { planet: 0, spot: d(0.15, -0.4, -1), kind: 'launch', target: 5 }, { planet: 5, spot: d(1, 0, 0), kind: 'launch', target: 0 },
      { planet: 1, spot: d(0.3, 0.95, 0.2), kind: 'launch', target: 6, flag: 'driftLotus', flagMsg: 'Sealed until the Great Lotus blooms.' }, { planet: 6, spot: d(0, -0.3, 1), kind: 'launch', target: 1 },
      { planet: 0, spot: out(0.6, 0.45, -0.65), kind: 'dive' }, { planet: 0, spot: d(-0.6, 0.45, 0.65), kind: 'dive' }, { planet: 0, spot: d(0.55, -0.6, -0.55), kind: 'dive' },
    ],
    glitches: [{ planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 0, 1], th: 0, sp: 0.35 }, { planet: 2, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 1, sp: 0.5 }],
    nodes: [], portals: [home(0, out(0.15, 0.62, 0.75))],
    boss: { kind: 'spoof', planet: 6, spot: d(0, 0.2, -1), arena: d(0, 0.6, 0.8), intro: 'spoofIntro', win: 'spoofWin' },
    props: [
      { planet: 2, spot: d(1, 0.25, 0), kind: 'bell', lit: 'm:drift:bells:0' }, { planet: 3, spot: d(-1, 0.25, 0), kind: 'bell', lit: 'm:drift:bells:1' },
      { planet: 4, spot: d(0, 0.25, 1), kind: 'bell', lit: 'm:drift:bells:2' }, { planet: 5, spot: d(0, -0.4, -1), kind: 'bell', lit: 'm:drift:bells:3' },
      ...DL_BELOW.map((v, i): PropDef => ({ planet: 0, spot: d(...v), kind: 'lantern', lit: `m:drift:below:${i}` })),
      { planet: 1, spot: d(0, 1, 0), kind: 'lotus', lit: 'driftLotus' },
      { planet: 0, spot: d(0, 1, 0), kind: 'bell', lit: 'm:drift:bell2:0' },
      { planet: 1, spot: d(0.6, 0.8, 0), kind: 'stone', lit: 'm:drift:calm:0' },
    ],
    enterScript: 'driftIntro', enterJournal: ['drift'],
    keyHint: 'Spoof waits above the Bell Island.',
  },
};

/** Hub additions: the Lily Terrace (a ring planet past the garden) and its Act II doors */
export const TERRACE_POS: V3 = along(0.75, 0.3, -0.65, 42);
const TA = Math.atan2(0.65, -0.75); // ring angle that faces the garden
export const TERRACE_BACK: Spot = T(TA);
export const TERRACE_PORTALS: PortalDef[] = [
  { planet: 1, spot: T(TA + PI / 6), to: 'waystone', label: 'Waystone Belt', color: 0xffd890 },
  { planet: 1, spot: T(TA + PI / 6 + 2 * PI / 6), to: 'mossmere', label: 'Mossmere', color: 0x4ff0d8 },
  { planet: 1, spot: T(TA + PI / 6 + 4 * PI / 6), to: 'meadow', label: 'Windsong Terraces', color: 0xffe0a0 },
  { planet: 1, spot: T(TA + PI / 6 + 6 * PI / 6), to: 'reeds', label: 'Seven Reeds', color: 0xe8e4d8 },
  { planet: 1, spot: T(TA + PI / 6 + 8 * PI / 6), to: 'drift', label: 'Drift Lake', color: 0xb8a0ff },
  /* M4: the sixth slot is now the Door III pad to the Ember Terrace (worlds.ts) */
];

const S = (id: string, o: Omit<MissionDef, 'id'>): MissionDef => ({ id, ...o });
export const ACT2_MISSIONS: MissionDef[] = [
  // Waystone Belt
  S('way:link', { world: 'waystone', title: 'Waystone Link', blurb: 'Four standing stones sleep on the isles above the belt. Spin beside each one to wake it.', objectives: [
    ...WS_ISLE.map((_, i) => ({ kind: 'spin' as const, planet: i + 1, spot: d(0, 1, 0), r: 2.8, label: ['Wake the Dawn stone', 'Wake the Moss stone', 'Wake the Dusk stone', 'Wake the Root stone'][i] })),
    { kind: 'flag', flag: 'boss:waystone', label: 'Beat the Cairnbreaker on the Cairn Crown' },
    { kind: 'collect', orbs: [8], label: 'Take the Gate Stone on the Cairn Crown' }], reward: { flag: 'wayLink' } }),
  S('way:run', { world: 'waystone', side: true, title: 'Compass Run', blurb: 'Rings follow the outer lane of the belt. Run them all before the light fades.', objectives: [
    { kind: 'race', planet: 0, spots: WS_RACE.map(a => T(a, PI / 4)), alt: 1.5, time: 30, label: 'Run the rings' },
    { kind: 'collect', orbs: [6], label: 'Take the prize spore' }], reward: { flag: 'wayRun' } }),
  S('way:tenth', { world: 'waystone', side: true, title: 'The Tenth Stone', blurb: 'The truest paths appear to those who do not chase them. Stand still at the heart of the compass.', objectives: [
    { kind: 'still', planet: 5, spot: d(0, 1, 0), r: 2.6, secs: 5, label: 'Stand still on the Compass Isle' },
    { kind: 'collect', orbs: [7], label: 'Take what the stone uncovered' }], reward: { flag: 'wayTenth' } }),
  // Mossmere
  S('moss:patience', { world: 'mossmere', title: 'Gather Patience', blurb: 'Sealed crates drop for patient toads. Stand silent in each mossy clearing until one lands.', objectives: [
    ...MM_CLEAR.map((v, i) => ({ kind: 'still' as const, planet: 0, spot: d(...v), r: 3, secs: 4, label: ['Wait in the bright clearing', 'Wait in the low clearing', 'Wait in the far clearing'][i] })),
    { kind: 'collect', orbs: [0, 1, 2], label: 'Open the crates' },
    { kind: 'flag', flag: 'boss:mossmere', label: 'Beat the Kiribako Mimic in the glade above' },
    { kind: 'collect', orbs: [9], label: 'Take the Gate Stone in the Mimic Glade' }], reward: { flag: 'mossPatience' } }),
  S('moss:loop', { world: 'mossmere', side: true, title: 'Moss Back Loop', blurb: 'Run the length of the giant’s back, over the tail and up to the crown, through every ring.', objectives: [
    { kind: 'race', planet: 0, spots: MM_LOOP.map(v => d(...v)), alt: 1.5, time: 28, label: 'Run the rings' },
    { kind: 'collect', orbs: [6], label: 'Take the prize spore' }], reward: { flag: 'mossLoop' } }),
  S('moss:hollow', { world: 'mossmere', side: true, title: "Hush's Hollow", blurb: 'Three fog-lit steles stand on the small moon. Read them in order.', objectives: [
    ...MM_STELE.map((v, i) => ({ kind: 'reach' as const, planet: 2, spot: d(...v), r: 2.6, label: ['Read the first stele', 'Read the second stele', 'Read the third stele'][i] })),
    { kind: 'collect', orbs: [7], label: 'Take what the Hollow kept' }], reward: { flag: 'mossHollow' } }),
  // Windsong Terraces
  S('meadow:climb', { world: 'meadow', title: 'Climb the Terraces', blurb: 'Ride the warm updrafts from terrace to terrace and ring the summit chime.', objectives: [
    { kind: 'reach', planet: 1, spot: tierTop(1, MW_UP[0], mwLand(0)), r: 5, label: 'Ride up to the Wind Terrace' },
    { kind: 'reach', planet: 2, spot: tierTop(2, MW_UP[1], mwLand(1)), r: 4.5, label: 'Ride up to the Chime Terrace' },
    { kind: 'reach', planet: 3, spot: tierTop(3, MW_UP[2], mwLand(2)), r: 4, label: 'Ride up to the High Terrace' },
    { kind: 'reach', planet: 4, spot: d(0.4, 1, 0.2), r: 3.5, label: 'Ring the summit chime' },
    { kind: 'flag', flag: 'boss:meadow', label: 'Beat the Windbreaker on the Sky Deck' },
    { kind: 'collect', orbs: [10], label: 'Take the Gate Stone on the Sky Deck' }], reward: { flag: 'meadowClimb' } }),
  S('meadow:slalom', { world: 'meadow', side: true, title: 'Kite Slalom', blurb: 'Rings bob along the low terrace. Weave through them before the wind turns.', objectives: [
    { kind: 'race', planet: 0, spots: [0.7, 1.1, 1.5, 1.9, 2.3, 2.7].map(a => tierTop(0, a, 19.5)), alt: 1.5, time: 24, label: 'Run the rings' },
    { kind: 'collect', orbs: [8], label: 'Take the prize spore' }], reward: { flag: 'meadowSlalom' } }),
  S('meadow:chimes', { world: 'meadow', side: true, title: 'Sky Chimes', blurb: 'Three chimes ride the kite isles, and they only sing to someone who reaches them.', objectives: [
    ...MW_KITES.map((_, i) => ({ kind: 'reach' as const, planet: 5 + i, spot: d(0.5, 0.8, 0.3), r: 2.6, label: ['Ring the low kite chime', 'Ring the middle kite chime', 'Ring the high kite chime'][i] })),
    { kind: 'collect', orbs: [9], label: 'Take the chime prize' }], reward: { flag: 'meadowChimes' } }),
  // Seven Reeds
  S('reeds:seven', { world: 'reeds', title: 'Seven Reeds', blurb: 'Seven reeds ring the dojo. Run up each one and light the lantern on its crown.', objectives: [
    ...Array.from({ length: RD_N }, (_, i) => ({ kind: 'reach' as const, planet: 8 + i, spot: d(0, 1, 0), r: 2.6, label: `Light the lantern on reed ${i + 1}` })),
    { kind: 'flag', flag: 'boss:reeds', label: 'Beat the Ronin Echo in the Echo Dojo' },
    { kind: 'collect', orbs: [9], label: 'Take the Gate Stone in the Echo Dojo' }], reward: { flag: 'reedsSeven' } }),
  S('reeds:kata', { world: 'reeds', side: true, title: 'Reed Kata', blurb: 'Rings spiral up the first reed. Climb through them in one breath.', objectives: [
    { kind: 'race', planet: 1, spots: RD_KATA.map(v => d(...v)), alt: 1.2, time: 26, label: 'Run the rings' },
    { kind: 'collect', orbs: [6], label: 'Take the prize spore' }], reward: { flag: 'reedsKata' } }),
  S('reeds:still', { world: 'reeds', side: true, title: 'The Still Reed', blurb: 'There is no seventh reed on the scroll, only an empty circle. Stand in it and be still.', objectives: [
    { kind: 'still', planet: 0, spot: d(0, 1, 0), r: 2.2, secs: 6, label: 'Be still at the centre of the dojo' },
    { kind: 'collect', orbs: [7], label: 'Take what the stillness left' }], reward: { flag: 'reedsStill' } }),
  // Drift Lake (open world)
  S('drift:bells', { world: 'drift', title: 'Four Bells', blurb: 'Four bells hang on four isles around the lake. Each one asks for a different skill.', objectives: [
    { kind: 'reach', planet: 2, spot: d(1, 0.25, 0), r: 3, label: 'Hop to the Hop Isle bell' },
    { kind: 'reach', planet: 3, spot: d(-1, 0.25, 0), r: 3, label: 'Flutter to the Flutter Isle bell' },
    { kind: 'reach', planet: 4, spot: d(0, 0.25, 1), r: 3, label: 'Decode the way to the Cipher Isle bell' },
    { kind: 'reach', planet: 5, spot: d(0, -0.4, -1), r: 3, label: 'Dive Below to the Mirror Isle bell' }], reward: { flag: 'driftBells' } }),
  S('drift:calm', { world: 'drift', title: 'Calm the Ripples', after: 'drift:bells', blurb: 'Static keeps the lake ringing. Stand still on the temple stone until the water calms.', objectives: [
    { kind: 'still', planet: 1, spot: d(0.6, 0.8, 0), r: 2.6, secs: 5, label: 'Be still on the temple stone' },
    { kind: 'collect', orbs: [12, 13], label: 'Gather the calm spores' }], reward: { flag: 'driftCalm' } }),
  S('drift:below', { world: 'drift', title: 'The Below', after: 'drift:calm', blurb: 'Under the lake, everything is reflected. Light the three lanterns of the Below.', objectives: [
    ...DL_BELOW.map((v, i) => ({ kind: 'reach' as const, planet: 0, spot: d(...v), r: 3, label: ['Light the first reflected lantern', 'Light the second reflected lantern', 'Light the third reflected lantern'][i] }))], reward: { flag: 'driftBelow' } }),
  S('drift:lotus', { world: 'drift', title: 'Lotus Rite', after: 'drift:below', blurb: 'Three lotus seeds floated up to the surface. Gather them and bring them to the Great Lotus.', objectives: [
    { kind: 'collect', orbs: [14, 15, 16], label: 'Gather the lotus seeds' },
    { kind: 'reach', planet: 1, spot: d(0, 1, 0), r: 3, label: 'Bring them to the Great Lotus' }], reward: { flag: 'driftLotus' } }),
  S('drift:spoof', { world: 'drift', title: 'Spoof', after: 'drift:lotus', blurb: 'Shadower’s mimic took your reflection to the dais above the Bell Island.', objectives: [
    { kind: 'flag', flag: 'boss:drift', label: 'Beat Spoof on the dais' },
    { kind: 'collect', orbs: [24], label: 'Take the Stillwater Gate Stone' }], reward: { flag: 'driftSpoof' } }),
  S('drift:raft', { world: 'drift', side: true, title: 'Lily Raft Race', blurb: 'Rings drift across the eastern water. Race the current through all of them.', objectives: [
    { kind: 'race', planet: 0, spots: DL_RAFT.map(v => out(...v)), alt: 1.5, time: 34, label: 'Run the rings' },
    { kind: 'collect', orbs: [17], label: 'Take the prize spore' }], reward: { flag: 'driftRaft' } }),
  S('drift:bell2', { world: 'drift', side: true, title: 'The Backwards Bell', blurb: 'They say a bell hangs Below, under the Bell Island. Ring it there and listen up here.', objectives: [
    { kind: 'reach', planet: 0, spot: d(0, 1, 0), r: 3, label: 'Find the bell Below' },
    { kind: 'collect', orbs: [18], label: 'Take the spore that rang Above' }], reward: { flag: 'driftBell2' } }),
];
