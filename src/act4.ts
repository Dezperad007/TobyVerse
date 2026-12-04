import type { WorldDef, OrbDef, PadDef, PropDef, PortalDef, CurrentDef } from './worlds';
import type { Spot } from './planets';
import type { MissionDef } from './missions';
// Act IV (M5): the spiral turns. Door IV (Rune III and 110 spores) opens the Sky Terrace with four standard worlds
// (Forge of Echoes, Epoch Stone, Spiral Current, Rune Nebula). The Archipelago of Deeds, The Continent and the Tenth
// Gate rise in M6; their doors are already on the Terrace, sealed in mist. Orb / planet indices are save format: append only.
type V3 = [number, number, number];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const along = (x: number, y: number, z: number, dist: number): V3 => { const l = Math.hypot(x, y, z); return [x / l * dist, y / l * dist, z / l * dist]; };
const T = (a: number, b = Math.PI / 2): Spot => ({ a, b });
const spore = (planet: number, spot: Spot, o: Partial<OrbDef> = {}): OrbDef => ({ planet, spot, kind: 'spore', ...o });
const home = (planet: number, spot: Spot): PortalDef => ({ planet, spot, to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe });
const PI = Math.PI;

export const ACT4_IDS = ['echoes', 'epoch', 'current', 'nebula'] as const;
/** the six Act IV Gate Stones: the four worlds now, the two open worlds in M6 */
export const ACT4_STONES = ['echoes', 'epoch', 'current', 'nebula', 'deeds', 'continent'] as const;

// ---------- Forge of Echoes: the Heart Flame, six anvil isles around it, the Smithy above, two ghost isles ----------
export const FE_R = 24;
const anvilPos = (k: number): V3 => [Math.cos(k * PI / 3) * FE_R, Math.sin(k * 1.7) * 2, Math.sin(k * PI / 3) * FE_R];
/** echo anvils (planet index) and the ash altars */
export const FE_ANVILS = [1, 3, 5], FE_ALTARS = [2, 4, 6];
export const FE_ECHO_T = 1.5; // an echo repeats your spin 1.5 s later
export const FE_BEAT = 0.9;   // Anvil Rhythm beat (s)
// ---------- Epoch Stone: the Stone, three era rings (each solid only in its own era), the Ishi Dais above ----------
export const EP_R = 14;
export const EP_RINGS: { size: number; tilt: V3; a: number; color: number }[] = [
  { size: 21, tilt: [0.35, 0, 0], a: 0, color: 0x4f8cff },      // E1 blue: the x axis stays level
  { size: 25, tilt: [0, 0, 0.4], a: PI / 2, color: 0xff6a4a },  // E2 triangle: the z axis stays level
  { size: 29, tilt: [-0.3, 0, 0], a: PI, color: 0x5fd67a },     // E3 earth
];
export const ERA_NAMES = ['Blue', 'Triangle', 'Earth'];
export const EP_SITS: V3[] = [[0.6, 0.6, -0.55], [-0.6, 0.55, -0.6], [0, -0.75, 0.66]];
const EP_RUN: V3[] = [[0.3, 0.9, 0.3], [0.6, 0.7, 0.4], [0.85, 0.4, 0.35], [0.95, 0.05, 0.3], [0.8, -0.35, 0.5], [0.5, -0.6, 0.62]];
// ---------- Spiral Current: a core isle and five lane planets on a log spiral, carried by ribbons of light ----------
export const SC_CORE = 11;
const scA = (k: number) => k * 1.3, scR = (k: number) => 22 * Math.pow(1.25, k);
export const SC_LANES: { pos: V3; size: number }[] = [0, 1, 2, 3, 4].map(k => ({ pos: [Math.cos(scA(k)) * scR(k), [0, 3, -2, 4, -3][k], Math.sin(scA(k)) * scR(k)] as V3, size: [6, 5, 6, 5, 6.5][k] }));
const toward = (a: V3, b: V3, ra: number, lift: number): V3 => { const dx = b[0] - a[0], dy = b[1] - a[1], dz = b[2] - a[2], l = Math.hypot(dx, dy, dz); return [a[0] + dx / l * (ra + lift), a[1] + dy / l * (ra + lift), a[2] + dz / l * (ra + lift)]; };
/** a ribbon from body A's surface (facing B) to body B's surface, bowed upward through the middle */
const ribbon = (a: V3, ra: number, b: V3, rb: number, color: number, speed = 15): CurrentDef => {
  const p0 = toward(a, b, ra, 1.0), p3 = toward(b, a, rb, 1.6); const m = (k: number): V3 => [p0[0] + (p3[0] - p0[0]) * k, p0[1] + (p3[1] - p0[1]) * k + Math.sin(k * PI) * 4, p0[2] + (p3[2] - p0[2]) * k];
  return { pts: [p0, m(0.25), m(0.5), m(0.75), p3], r: 2.6, speed, lift: 0.95, color };
};
const SC_RIBBONS: CurrentDef[] = [
  ribbon([0, 0, 0], SC_CORE, SC_LANES[0].pos, SC_LANES[0].size, 0x9ff0ff),
  ...[0, 1, 2, 3].map(k => ribbon(SC_LANES[k].pos, SC_LANES[k].size, SC_LANES[k + 1].pos, SC_LANES[k + 1].size, k % 2 ? 0xffffff : 0x9ff0ff)),
  ribbon(SC_LANES[4].pos, SC_LANES[4].size, [0, 0, 0], SC_CORE, 0xb8a0ff, 18),
];
export const SC_GLYPHS = ['1111', '777,777,777', 'the four signs', 'the spiral'];
export const SC_MARKS: V3[] = [[0.9, 0.3, 0.3], [-0.5, 0.35, 0.8], [-0.4, 0.4, -0.85]];
// ---------- Rune Nebula: low gravity, twelve-ish star isles around the Rune Core, the Dark Constellation below ----------
export const RN_GRAV = 0.38; // jumps reach about 2.6x as high
export const RN_ISLES: { pos: V3; size: number }[] = [
  { pos: along(1, 0.2, 0.3, 27), size: 4 }, { pos: along(0.3, 0.5, 1, 31), size: 3.5 }, { pos: along(-0.9, 0.6, 0.5, 33), size: 4.5 },
  { pos: along(-0.8, -0.2, -0.7, 30), size: 3.5 }, { pos: along(0.4, -0.5, -0.9, 32), size: 3 }, { pos: along(0.9, 0.8, -0.5, 34), size: 3 },
];
export const RN_MEMORY: V3[] = [[0.2, 1, 0.1], [0.75, 0.6, 0.2], [0.3, 0.6, 0.75], [-0.6, 0.7, 0.3], [-0.3, 0.7, -0.6]];
/** Starstring: pulse Decode beside a star stone and a string of light carries you to the next isle (8 s) */
export const RN_STRING_T = 8;

export const ACT4_WORLDS: Record<string, WorldDef> = {
  echoes: {
    id: 'echoes', name: 'Forge of Echoes', subtitle: 'Act IV · the forge has closed', sky: 0x140806, keyName: 'Echo Gate Stone', door: 4, act: 4, echo: true,
    planets: [
      { id: 'flame', name: 'Heart Flame', shape: 'sphere', pos: [0, 0, 0], size: 9, theme: 'ember', color: 0xff8a3a, decor: { rocks: 4 } },
      ...[0, 1, 2, 3, 4, 5].map(k => ({ id: 'anvil' + k, name: k % 2 ? 'Ash Isle' : 'Anvil Isle', shape: 'sphere' as const, pos: anvilPos(k), size: 4, theme: 'ember' as const, color: k % 2 ? 0x4a3a36 : 0x5a4038, decor: { rocks: 2 } })),
      { id: 'smithy', name: 'Smithy', shape: 'sphere', pos: [0, 30, 0], size: 7, theme: 'ember', color: 0x6a4a3a, hacked: true },
      { id: 'ghostpond', name: 'Echo of the Pond', shape: 'sphere', pos: [0, -28, 0], size: 5, theme: 'pond', color: 0x7fb8ff, decor: { pads: 5, flowers: 2 } },
      { id: 'ghostgrove', name: 'Echo of the Sporegrove', shape: 'sphere', pos: along(-0.5, -0.6, 1, 36), size: 4.5, theme: 'spore', color: 0x9a8aff, decor: { mushrooms: 4 } },
    ],
    spawn: { planet: 1, spot: d(0.3, 1, 0.2), look: d(-1, 0.2, 0) },
    orbs: [
      spore(0, d(0.7, 0.6, 0.3)), spore(0, d(-0.6, 0.4, -0.7)), spore(0, d(0.2, -0.8, 0.55)),                // 0-2 on the flame
      spore(3, d(0, 1, 0)), spore(5, d(0, 1, 0.3)),                                                         // 3-4 isles
      { planet: 7, spot: d(0, 1, 0), kind: 'key' },                                                        // 5 Echo Gate Stone (the Echo Smith guards it)
      spore(8, d(0.3, 1, 0.2)), spore(9, d(0, 1, 0)),                                                       // 6-7 ghost isles
      spore(8, d(0, -1, 0.2), { needs: 'm:echoes:ghosts:1' }),                                              // 8 ghost isles prize
      spore(0, d(0, 1, 0.3), { needs: 'm:echoes:rhythm:0' }),                                               // 9 Anvil Rhythm prize
      spore(4, d(0.2, -1, 0.2), { needs: 'm:echoes:ash:2' }),                                               // 10 ash altars prize
      spore(6, d(-0.4, -0.8, 0.4), { hidden: true }),                                                       // 11 cipher spore
    ],
    pads: [
      ...[0, 1, 2, 3, 4, 5].map((k): PadDef => ({ planet: 1 + k, spot: d(Math.cos((k + 1) * PI / 3) - Math.cos(k * PI / 3), 0.9, Math.sin((k + 1) * PI / 3) - Math.sin(k * PI / 3)), kind: 'launch', target: 1 + (k + 1) % 6 })),
      { planet: 1, spot: d(-1, 0.5, 0), kind: 'launch', target: 0 }, { planet: 0, spot: d(1, 0.3, 0), kind: 'launch', target: 1 },
      { planet: 0, spot: d(0.1, 1, -0.2), kind: 'launch', target: 7, flag: 'm:echoes:anvils:2', flagMsg: 'The Smithy is sealed. Ring the three echo anvils first.', label: 'The Smithy', labelSub: 'ring the echo anvils first' },
      { planet: 7, spot: d(0.4, -0.2, 1), kind: 'launch', target: 0 },
      { planet: 0, spot: d(0.15, -1, 0.1), kind: 'launch', target: 8 }, { planet: 8, spot: d(0.4, 1, -0.3), kind: 'launch', target: 0 },
      { planet: 4, spot: d(-0.4, -0.3, 0.9), kind: 'launch', target: 9 }, { planet: 9, spot: d(0.6, 0.6, -0.4), kind: 'launch', target: 4 },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0.5, sp: 0.4 }],
    nodes: [], portals: [home(1, d(0.7, 0.4, -0.6))],
    props: [
      ...FE_ANVILS.map((k, i): PropDef => ({ planet: k, spot: d(0, 1, 0), kind: 'anvil', lit: `m:echoes:anvils:${i}` })),
      ...FE_ALTARS.map((k, i): PropDef => ({ planet: k, spot: d(0, 1, 0), kind: 'altar', lit: `m:echoes:ash:${i}` })),
      { planet: 0, spot: d(-0.3, 0.9, 0.35), kind: 'anvil', lit: 'm:echoes:rhythm:0' },
    ],
    boss: { kind: 'echosmith', planet: 7, spot: d(0, 0.4, -0.9), arena: d(0, 0.6, 0.8), intro: 'smithIntro', win: 'smithWin' },
    enterScript: 'echoesIntro', enterJournal: ['echoes'],
    keyHint: 'The Echo Smith holds the Smithy.',
  },
  epoch: {
    id: 'epoch', name: 'Epoch Stone', subtitle: 'Act IV · three years on a stone', sky: 0x0a0c14, keyName: 'Epoch Gate Stone', door: 4, act: 4, eras: true,
    planets: [
      { id: 'stone', name: 'The Stone', shape: 'sphere', pos: [0, 0, 0], size: EP_R, theme: 'hub', color: 0x6a7080, decor: { rocks: 8, flowers: 2 } },
      ...EP_RINGS.map((r, k) => ({ id: 'era' + k, name: ERA_NAMES[k] + ' Ring', shape: 'torus' as const, pos: [0, 0, 0] as V3, size: r.size, tube: 1.6, tilt: r.tilt, theme: 'hub' as const, color: r.color, era: k })),
      { id: 'dais', name: 'Ishi Dais', shape: 'sphere', pos: [0, 40, 0], size: 6, theme: 'hub', color: 0x5a5a6a, hacked: true },
    ],
    spawn: { planet: 0, spot: d(0.3, 0.9, 0.4), look: d(1, 0.2, 0) },
    orbs: [
      spore(0, d(0.8, 0.3, -0.5)), spore(0, d(-0.7, -0.3, 0.6)), spore(0, d(0.1, -1, -0.2)),                // 0-2 on the Stone
      spore(1, T(PI)), spore(2, T(-PI / 2)), spore(3, T(0)),                                                // 3-5 one per era ring
      { planet: 4, spot: d(0, 1, 0), kind: 'key' },                                                         // 6 Epoch Gate Stone (the Epoch Eater guards it)
      spore(0, d(0, 1, 0.2), { needs: 'm:epoch:ishi:2' }),                                                  // 7 Ishi prize
      spore(0, d(0.5, -0.6, 0.62), { needs: 'm:epoch:gauntlet:0' }),                                        // 8 gauntlet prize
      spore(0, d(-0.9, 0.3, -0.3), { hidden: true }),                                                       // 9 cipher spore
    ],
    pads: [
      ...EP_RINGS.map((r, k): PadDef => ({ planet: 0, spot: d(Math.cos(r.a) * 1, 0.12, Math.sin(r.a) * 1), kind: 'launch', target: 1 + k, aim: T(r.a), flag: 'era:' + k, flagMsg: `The ${ERA_NAMES[k]} Ring is not here in this era. Spin an era stone until it is ${ERA_NAMES[k]}.`, label: ERA_NAMES[k] + ' Ring', labelSub: `solid in the ${ERA_NAMES[k]} era` })),
      ...EP_RINGS.map((r, k): PadDef => ({ planet: 1 + k, spot: T(r.a + 0.18, PI * 0.8), kind: 'launch', target: 0 }) /* on the inner face of the tube, looking at the Stone */),
      { planet: 0, spot: d(-0.2, 1, -0.15), kind: 'launch', target: 4, flag: 'm:epoch:warm:2', flagMsg: 'The dais is out of reach until the Stone is warm. Light the three era pillars.', label: 'Ishi Dais', labelSub: 'warm the Stone first' },
      { planet: 4, spot: d(0.5, -0.1, 0.9), kind: 'launch', target: 0 },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 1.2, sp: 0.35 }],
    nodes: [], portals: [home(0, d(-0.5, 0.6, 0.65))],
    props: [
      ...EP_RINGS.map((r, k): PropDef => ({ planet: 1 + k, spot: T(r.a + 1.2), kind: 'stone', lit: `m:epoch:warm:${k}` })),
      { planet: 0, spot: d(0.55, 0.8, 0.1), kind: 'erastone' }, { planet: 0, spot: d(-0.7, 0.1, -0.7), kind: 'erastone' }, { planet: 0, spot: d(0.2, -0.6, 0.8), kind: 'erastone' },
      { planet: 4, spot: d(-0.7, 0.6, 0.2), kind: 'erastone' },
      ...EP_SITS.map((v, k): PropDef => ({ planet: 0, spot: d(...v), kind: 'glyph', lit: `m:epoch:ishi:${k}`, era: k })),
    ],
    boss: { kind: 'epocheater', planet: 4, spot: d(0, 0.3, -0.95), arena: d(0, 0.6, 0.8), intro: 'eaterIntro', win: 'eaterWin' },
    enterScript: 'epochIntro', enterJournal: ['epoch'],
    keyHint: 'The Epoch Eater sits on the Ishi Dais.',
  },
  current: {
    id: 'current', name: 'Spiral Current', subtitle: 'Act IV · sat0’s domain', sky: 0x04041a, keyName: 'Current Gate Stone', door: 4, act: 4,
    planets: [
      { id: 'core', name: 'Spiral Isle', shape: 'sphere', pos: [0, 0, 0], size: SC_CORE, theme: 'hub', color: 0x3a3a8a, decor: { pads: 8, flowers: 3 } },
      ...SC_LANES.map((l, k) => ({ id: 'lane' + k, name: ['First Eddy', 'Second Eddy', 'Third Eddy', 'Fourth Eddy', 'Outer Eddy'][k], shape: 'sphere' as const, pos: l.pos, size: l.size, theme: 'hub' as const, color: [0x4a5aa8, 0x5a4aa8, 0x3a6aa8, 0x6a4a9a, 0x4a7ab8][k], decor: { rocks: 2 } })),
      { id: 'counter', name: 'Counter-Spiral', shape: 'sphere', pos: [0, 34, 0], size: 7, theme: 'hub', color: 0x2a2a5a, hacked: true },
      { id: 'eddy', name: 'Hidden Eddy', shape: 'sphere', pos: [-12, -34, 30], size: 3.5, theme: 'hub', color: 0x7fe3ff },
    ],
    currents: SC_RIBBONS,
    spawn: { planet: 0, spot: d(0.6, 0.7, -0.3), look: d(1, 0, 0) },
    orbs: [
      spore(0, d(-0.6, 0.6, 0.5)), spore(0, d(0.3, -0.9, -0.3)),                                             // 0-1 core
      spore(1, d(0, 1, 0)), spore(2, d(0, 1, 0)), spore(3, d(0, 1, 0)), spore(4, d(0, 1, 0)), spore(5, d(0, 1, 0)), // 2-6 one per eddy
      { planet: 6, spot: d(0, 1, 0), kind: 'key' },                                                         // 7 Current Gate Stone (the Anti-Spiral guards it)
      spore(7, d(0, 1, 0), { needs: 'm:current:eddy:0' }),                                                  // 8 hidden-lane prize
      spore(0, d(0.95, 0.1, 0.3), { needs: 'm:current:cup:0' }),                                            // 9 surf cup prize
      spore(0, d(-0.9, -0.2, -0.4), { hidden: true }),                                                      // 10 cipher spore
    ],
    pads: [
      { planet: 0, spot: d(-0.1, 1, 0.2), kind: 'launch', target: 6, flag: 'm:current:glyphs:3', flagMsg: 'The Counter-Spiral is sealed. Read the four lane glyphs first.', label: 'Counter-Spiral', labelSub: 'read the lane glyphs first' },
      { planet: 6, spot: d(0.5, -0.2, 0.85), kind: 'launch', target: 0 },
      { planet: 3, spot: d(-0.2, -0.6, 0.8), kind: 'launch', target: 7, hidden: true },
      { planet: 7, spot: d(0.5, 0.6, -0.5), kind: 'launch', target: 0 },
      { planet: 1, spot: d(-0.8, 0.5, 0.1), kind: 'launch', target: 0 }, { planet: 3, spot: d(0.8, 0.5, -0.3), kind: 'launch', target: 0 },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 2.2, sp: -0.35 }, { planet: 3, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 0, sp: 0.5 }],
    nodes: [], portals: [home(0, d(0.2, 0.6, 0.8))],
    props: [
      ...[1, 2, 3, 4].map((k, i): PropDef => ({ planet: k, spot: d(0.4, 0.9, -0.2), kind: 'glyph', lit: `m:current:glyphs:${i}` })),
      { planet: 0, spot: d(0.6, 0.75, 0.2), kind: 'terminal', lit: 'm:current:glyphs:3' },
    ],
    boss: { kind: 'antispiral', planet: 6, spot: d(0, 0.3, -0.95), arena: d(0, 0.6, 0.8), intro: 'antiIntro', win: 'antiWin' },
    enterScript: 'currentIntro', enterJournal: ['current'],
    keyHint: 'The Anti-Spiral turns backward above the Spiral Isle.',
  },
  nebula: {
    id: 'nebula', name: 'Rune Nebula', subtitle: 'Act IV · no croak unheard', sky: 0x0e0418, keyName: 'Nebula Gate Stone', door: 4, act: 4, grav: RN_GRAV,
    planets: [
      { id: 'runecore', name: 'Rune Core', shape: 'sphere', pos: [0, 0, 0], size: 12, theme: 'spore', color: 0x5a3a8a, decor: { flowers: 4, mushrooms: 3 } },
      ...RN_ISLES.map((s, k) => ({ id: 'star' + k, name: 'Star Isle', shape: 'sphere' as const, pos: s.pos, size: s.size, theme: 'spore' as const, color: [0x8a6ad8, 0x6a8ad8, 0xd86aa8, 0x6ad8c8, 0xd8b86a, 0xa86ad8][k] })),
      { id: 'dark', name: 'Dark Constellation', shape: 'sphere', pos: [0, -36, 0], size: 6, theme: 'spore', color: 0x2a1a3a, hacked: true },
    ],
    spawn: { planet: 0, spot: d(0.5, 0.8, 0.3), look: d(1, 0.3, 0.3) },
    orbs: [
      spore(0, d(0.5, 0.4, -0.75)), spore(0, d(-0.7, -0.5, 0.5)),                                            // 0-1 core
      ...RN_ISLES.map((_, k) => spore(1 + k, d(0.2, 1, 0.1), { alt: 2.6 })),                                // 2-7 one per star isle (low gravity: float up)
      { planet: 7, spot: d(0, 1, 0), kind: 'key' },                                                         // 8 Nebula Gate Stone (the Dimmer guards it)
      spore(0, d(0, 1, 0.15), { needs: 'm:nebula:memory:4' }),                                              // 9 memory prize
      spore(0, d(0.1, -1, 0.2), { needs: 'm:nebula:signs:3' }),                                             // 10 four signs prize
      spore(3, d(-0.5, -0.8, 0.3), { hidden: true }),                                                       // 11 cipher spore
    ],
    pads: [
      { planet: 0, spot: d(0.15, -1, -0.1), kind: 'launch', target: 7, flag: 'm:nebula:relight:2', flagMsg: 'The Dark Constellation is sealed. Relight three star isles first.', label: 'Dark Constellation', labelSub: 'relight three isles first' },
      { planet: 7, spot: d(0.5, 0.2, 0.85), kind: 'launch', target: 0 },
      ...[4, 5, 6].map((k): PadDef => ({ planet: k, spot: d(-0.6, 0.6, -0.3), kind: 'launch', target: 0 })),
      { planet: 0, spot: d(-0.8, 0.3, -0.5), kind: 'launch', target: 4 }, { planet: 0, spot: d(0.4, -0.4, -0.8), kind: 'launch', target: 5 }, { planet: 0, spot: d(0.7, 0.6, -0.4), kind: 'launch', target: 6 },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 0.3, sp: 0.4 }],
    nodes: [], portals: [home(0, d(-0.4, 0.7, 0.6))],
    props: [
      { planet: 0, spot: d(0.75, 0.6, 0.25), kind: 'star', to: 1 }, { planet: 1, spot: d(0, 1, 0.3), kind: 'star', to: 2, lit: 'm:nebula:relight:0' },
      { planet: 2, spot: d(0.3, 1, 0), kind: 'star', to: 3, lit: 'm:nebula:relight:1' }, { planet: 3, spot: d(0, 1, -0.3), kind: 'star', to: 0, lit: 'm:nebula:relight:2' },
      ...RN_MEMORY.map((v, k): PropDef => ({ planet: 0, spot: d(...v), kind: 'glyph', lit: `m:nebula:memory:${k}` })),
    ],
    boss: { kind: 'dimmer', planet: 7, spot: d(0, 0.3, -0.95), arena: d(0, 0.6, 0.8), intro: 'dimmerIntro', win: 'dimmerWin' },
    enterScript: 'nebulaIntro', enterJournal: ['nebula'],
    keyHint: 'The Dimmer waits in the Dark Constellation.',
  },
  // M6 open worlds and the Tenth Gate: their doors stand on the Sky Terrace, sealed until they rise
  deeds: { id: 'deeds', name: 'Archipelago of Deeds', subtitle: 'Act IV', sky: 0x05030c, soon: true, sealedMsg: 'Still under the cloud sea', planets: [], spawn: { planet: 0, spot: d(0, 1, 0) }, orbs: [], pads: [], glitches: [], nodes: [], portals: [] },
  continent: { id: 'continent', name: 'The Continent', subtitle: 'Act IV', sky: 0x05030c, soon: true, sealedMsg: 'New lands will rise from the mist', planets: [], spawn: { planet: 0, spot: d(0, 1, 0) }, orbs: [], pads: [], glitches: [], nodes: [], portals: [] },
  tenth: { id: 'tenth', name: 'The Tenth Gate', subtitle: 'Act IV', sky: 0x05030c, soon: true, sealedMsg: 'Six Act IV stones, nine Land Stones', planets: [], spawn: { planet: 0, spot: d(0, 1, 0) }, orbs: [], pads: [], glitches: [], nodes: [], portals: [] },
};

/** Hub additions: the Sky Terrace (Door IV, high over the garden) */
export const SKY_POS: V3 = [-22, 46, -12];
export const SKY_LAND: Spot = T(Math.atan2(30 - SKY_POS[2], 24 - SKY_POS[0])); // the side facing the Ember Terrace (lands here)
const SA = Math.atan2(-SKY_POS[2], -SKY_POS[0]);
export const SKY_BACK: Spot = T(SA + PI / 2);
const SKY_SLOTS = [0, 1, 2, 3, 4, 5, 6].map(k => SKY_LAND.a! + PI / 4 + k * (3 * PI / 2) / 6);
export const SKY_PORTALS: PortalDef[] = [
  { planet: 3, spot: T(SKY_SLOTS[0]), to: 'echoes', label: 'Forge of Echoes', color: 0xff9a4a },
  { planet: 3, spot: T(SKY_SLOTS[1]), to: 'epoch', label: 'Epoch Stone', color: 0x8aa8ff },
  { planet: 3, spot: T(SKY_SLOTS[2]), to: 'current', label: 'Spiral Current', color: 0x9ff0ff },
  { planet: 3, spot: T(SKY_SLOTS[3]), to: 'nebula', label: 'Rune Nebula', color: 0xd88aff },
  { planet: 3, spot: T(SKY_SLOTS[4]), to: 'deeds', label: 'Archipelago of Deeds', color: 0xffd8a0 },
  { planet: 3, spot: T(SKY_SLOTS[5]), to: 'continent', label: 'The Continent', color: 0xa8ffc8 },
  { planet: 3, spot: T(SKY_SLOTS[6]), to: 'tenth', label: 'The Tenth Gate', color: 0xffd86b },
];
/** Ember Terrace slot that faces the Sky Terrace (it held the Door IV placeholder portal) */
export const EMBER_TO_SKY = (emberPos: V3): Spot => T(Math.atan2(SKY_POS[2] - emberPos[2], SKY_POS[0] - emberPos[0]));

/** M5 Jade Grains: nine hard secrets, one in each Land world. They fill the Jade Chest in the Patience Vault.
 *  Appended to each world's orb list (append only; picked up into save.flags['grain:<world>']). */
export const JADE_GRAINS: { world: string; orb: OrbDef; hint: string }[] = [
  { world: 'pond', orb: { planet: 2, spot: d(0.1, -1, 0.2), kind: 'grain', needs: 'pondEcho' }, hint: 'under the reed isle, once the Echo Stones have spoken' },
  { world: 'sporegrove', orb: { planet: 3, spot: d(0, -1, 0.1), kind: 'grain', needs: 'sgChorus' }, hint: 'beneath the Puffball, after the Mushroom Chorus' },
  { world: 'emberreach', orb: { planet: 2, spot: d(0.15, -1, 0), kind: 'grain', hidden: true }, hint: 'a vent under the Ember Crown that only Decode shows' },
  { world: 'waystone', orb: { planet: 5, spot: d(0, -1, 0.2), kind: 'grain', needs: 'wayTenth' }, hint: 'under the compass, after the tenth stone' },
  { world: 'mossmere', orb: { planet: 2, spot: d(0.1, -1, 0.1), kind: 'grain', needs: 'mossHollow' }, hint: 'Hush’s Hollow, once its steles are read' },
  { world: 'meadow', orb: { planet: 7, spot: d(0, 1, 0.2), kind: 'grain', needs: 'meadowChimes' }, hint: 'the high kite, after the three chimes' },
  { world: 'drift', orb: { planet: 5, spot: d(0.2, -1, 0), kind: 'grain', needs: 'driftBelow' }, hint: 'the isle of the Below, after the dive' },
  { world: 'frostveil', orb: { planet: 3, spot: d(0.3, 1, -0.3), kind: 'grain', needs: 'frostFlakes' }, hint: 'on the eclipse disc, after the last flake' },
  { world: 'sunfield', orb: { planet: 2, spot: d(-0.6, -0.2, 0.6), kind: 'grain', needs: 'sunDawn' }, hint: 'the East Arch, where the dawn flower points' },
];
export const GRAIN_WORLDS = JADE_GRAINS.map(g => g.world);

const S = (id: string, o: Omit<MissionDef, 'id'>): MissionDef => ({ id, ...o });
export const ACT4_MISSIONS: MissionDef[] = [
  // Forge of Echoes
  S('echoes:anvils', { world: 'echoes', title: 'Echo Anvils', blurb: 'Every spin here leaves an echo that strikes again 1.5 s later. An echo anvil rings only when you and your echo strike it together.', objectives: [
    ...FE_ANVILS.map((k, i) => ({ kind: 'flag' as const, flag: `echoAnvil${i}`, label: ['Ring the first echo anvil (spin, then spin again as your echo strikes)', 'Ring the second echo anvil', 'Ring the third echo anvil'][i] })),
    { kind: 'flag', flag: 'boss:echoes', label: 'Beat the Echo Smith in the Smithy' },
    { kind: 'collect', orbs: [5], label: 'Take the Echo Gate Stone' }], reward: { flag: 'echoesAnvils' } }),
  S('echoes:ash', { world: 'echoes', side: true, title: 'One Became Ash', blurb: 'Three altars hold an ingot each. Spin to give it to the flame, or stand still to keep it. Both are answers.', objectives: [
    ...FE_ALTARS.map((k, i) => ({ kind: 'flag' as const, flag: `altar${i}`, label: ['Burn or keep the first ingot', 'Burn or keep the second ingot', 'Burn or keep the third ingot'][i] })),
    { kind: 'collect', orbs: [10], label: 'Take what the altars left' }], reward: { flag: 'echoesAsh' } }),
  S('echoes:rhythm', { world: 'echoes', side: true, title: 'Anvil Rhythm', blurb: 'The anvil on the Heart Flame glows on the beat. Spin on four beats in a row.', objectives: [
    { kind: 'flag', flag: 'echoRhythm', label: 'Spin on four glowing beats in a row' },
    { kind: 'collect', orbs: [9], label: 'Take the prize spore' }], reward: { flag: 'echoesRhythm' } }),
  S('echoes:ghosts', { world: 'echoes', side: true, title: 'Ghost Isles', blurb: 'Two isles look like places you have been. Visit both echoes.', objectives: [
    { kind: 'reach', planet: 8, spot: d(0, 1, 0), r: 3.2, label: 'Walk the Echo of the Pond' },
    { kind: 'reach', planet: 9, spot: d(0, 1, 0), r: 3.2, label: 'Walk the Echo of the Sporegrove' },
    { kind: 'collect', orbs: [8], label: 'Take what the echoes remembered' }], reward: { flag: 'echoesGhosts' } }),
  // Epoch Stone
  S('epoch:warm', { world: 'epoch', title: 'When the Stone Is Warm', blurb: 'Three era rings circle the Stone, each solid only in its own era. Spin an era stone to change the era, then light the pillar on each ring.', objectives: [
    ...EP_RINGS.map((r, k) => ({ kind: 'reach' as const, planet: 1 + k, spot: T(r.a + 1.2), r: 3, label: `Light the pillar on the ${ERA_NAMES[k]} Ring` })),
    { kind: 'flag', flag: 'boss:epoch', label: 'Beat the Epoch Eater on the Ishi Dais' },
    { kind: 'collect', orbs: [6], label: 'Take the Epoch Gate Stone' }], reward: { flag: 'epochWarm' } }),
  S('epoch:ishi', { world: 'epoch', side: true, title: 'Three Years on a Stone', blurb: 'Three glyphs on the Stone each wake in one era. Sit by each one, still, in its own era.', objectives: [
    ...EP_SITS.map((_, k) => ({ kind: 'flag' as const, flag: `ishi${k}`, label: `Sit still by the ${ERA_NAMES[k]} glyph in the ${ERA_NAMES[k]} era` }))], reward: { flag: 'epochIshi' } }),
  S('epoch:gauntlet', { world: 'epoch', side: true, title: 'Three-Era Gauntlet', blurb: 'Rings run down the Stone from its crown. Run them before they fade.', objectives: [
    { kind: 'race', planet: 0, spots: EP_RUN.map(v => d(...v)), alt: 1.5, time: 26, label: 'Run the rings' },
    { kind: 'collect', orbs: [8], label: 'Take the prize spore' }], reward: { flag: 'epochGauntlet' } }),
  // Spiral Current
  S('current:glyphs', { world: 'current', title: 'Lane Glyphs', blurb: 'Ribbons of light carry you from eddy to eddy. Step into one and let it take you. Read the glyph on each eddy in lane order.', objectives: [
    ...[1, 2, 3, 4].map((k, i) => ({ kind: 'reach' as const, planet: k, spot: d(0.4, 0.9, -0.2), r: 2.8, label: `Read the glyph: ${SC_GLYPHS[i]}` })),
    { kind: 'flag', flag: 'boss:current', label: 'Beat the Anti-Spiral on the Counter-Spiral' },
    { kind: 'collect', orbs: [7], label: 'Take the Current Gate Stone' }], reward: { flag: 'currentGlyphs' } }),
  S('current:cup', { world: 'current', side: true, title: 'Current Surf Cup', blurb: 'Rings circle the Spiral Isle. Run them all before the current turns.', objectives: [
    { kind: 'race', planet: 0, spots: [0.2, 0.7, 1.2, 1.7, 2.2, 2.7].map(a => d(Math.cos(a), 0.15, Math.sin(a))), alt: 1.5, time: 24, label: 'Run the rings' },
    { kind: 'collect', orbs: [9], label: 'Take the prize spore' }], reward: { flag: 'currentCup' } }),
  S('current:eddy', { world: 'current', side: true, title: 'The Hidden Lane', blurb: 'One lane is not on any map. Decode near the Third Eddy shows it.', objectives: [
    { kind: 'reach', planet: 7, spot: d(0, 1, 0), r: 2.6, label: 'Find the Hidden Eddy' },
    { kind: 'collect', orbs: [8], label: 'Take the prize spore' }], reward: { flag: 'currentEddy' } }),
  // Rune Nebula
  S('nebula:relight', { world: 'nebula', title: 'Relight the Nebula', blurb: 'Gravity is light here. Pulse Decode beside a star stone and a string of light carries you to the next isle. Spin each dark star awake.', objectives: [
    ...[1, 2, 3].map((k, i) => ({ kind: 'spin' as const, planet: k, spot: [d(0, 1, 0.3), d(0.3, 1, 0), d(0, 1, -0.3)][i], r: 3, label: ['Relight the first star isle', 'Relight the second star isle', 'Relight the third star isle'][i] })),
    { kind: 'flag', flag: 'boss:nebula', label: 'Beat the Dimmer in the Dark Constellation' },
    { kind: 'collect', orbs: [8], label: 'Take the Nebula Gate Stone' }], reward: { flag: 'nebulaRelight' } }),
  S('nebula:memory', { world: 'nebula', side: true, title: 'Constellation Memory', blurb: 'Five glyphs on the Rune Core light in a pattern. Spin them in the same order.', objectives: [
    ...RN_MEMORY.map((v, k) => ({ kind: 'spin' as const, planet: 0, spot: d(...v), r: 2.8, label: `Spin glyph ${k + 1} of 5` })),
    { kind: 'collect', orbs: [9], label: 'Take the prize spore' }], reward: { flag: 'nebulaMemory' } }),
  S('nebula:signs', { world: 'nebula', side: true, title: 'The Four Signs', blurb: 'Three far isles and the Core draw a shape. Visit each point of it.', objectives: [
    ...[4, 5, 6].map((k, i) => ({ kind: 'reach' as const, planet: k, spot: d(0, 1, 0), r: 2.8, label: ['Stand on the blue point', 'Stand on the leaf point', 'Stand on the triangle point'][i] })),
    { kind: 'reach', planet: 0, spot: d(0, -1, 0), r: 3, label: 'Close the shape at the spiral point' },
    { kind: 'collect', orbs: [10], label: 'Take what the shape drew' }], reward: { flag: 'nebulaSigns' } }),
];
