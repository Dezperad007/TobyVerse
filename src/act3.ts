import type { WorldDef, OrbDef, PadDef, PropDef, PortalDef } from './worlds';
import type { Spot } from './planets';
import type { MissionDef } from './missions';
// Act III (M4): Patience rises through the flame. Door III (Rune II and 60 spores) opens the Ember Terrace with four
// standard worlds and the Rootwalker open world (after two of their Gate Stones). Every Act III world hands over a
// Gate Stone; all five light Rune III, and the Pond ascends. Orb / planet indices are part of the save format: append only.
type V3 = [number, number, number];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const out = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z], out: true });
const along = (x: number, y: number, z: number, dist: number): V3 => { const l = Math.hypot(x, y, z); return [x / l * dist, y / l * dist, z / l * dist]; };
const T = (a: number, b = Math.PI / 2): Spot => ({ a, b });
const spore = (planet: number, spot: Spot, o: Partial<OrbDef> = {}): OrbDef => ({ planet, spot, kind: 'spore', ...o });
const home = (planet: number, spot: Spot): PortalDef => ({ planet, spot, to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe });
const PI = Math.PI;

export const ACT3_IDS = ['frostveil', 'sunfield', 'vault', 'toll', 'root'] as const;
export const ACT3_STD = ['frostveil', 'sunfield', 'vault', 'toll'] as const;

// ---------- Silverfog Peaks: the Silver Droplet, the Glass Ring around it, the Ice Cube above, an eclipse disc ----------
export const FV_R = 18, FV_RING = 31;
export const FV_BEACONS: V3[] = [[0.8, 0.3, -0.5], [-0.8, 0.3, -0.5], [0, -0.9, 0.4]];
const FV_SKATE = [0.6, 1.1, 1.6, 2.1, 2.6, 3.1];
// ---------- Dawnwalk Bowl: walk the inside of a hollow sphere; a sundial isle floats at its centre ----------
export const SB_R = 40;
export const SB_ARCH: V3[] = [[1, -0.35, 0], [0, -0.35, 1], [-1, -0.35, 0], [0, -0.35, -1]];
const archPos = (v: V3): V3 => along(...v, SB_R - 4 + 1.5);
const archTop = (v: V3): Spot => d(-v[0], -v[1], -v[2]); // the arch face that looks at the sundial
const SB_DASH = [0.3, 0.7, 1.1, 1.5, 1.9, 2.3];
// ---------- Patience Vault: a jade cube that turns a quarter on every beat, four small cubes, a hollow vault room ----------
export const PV_SEALS: V3[] = [[0, 1, 0], [0, 0, 1], [0, -1, 0], [0, 0, -1]];
export const PV_BEAT = { every: 9, dur: 1.4 };
// ---------- Toll Road: a toll ring with six plazas and a billboard spire in the middle ----------
export const TR_R = 40, TR_TUBE = 2.6;
const plazaA = (k: number) => k * PI / 3 + PI / 6;
const TR_FLIP = [1.05, 3.15, 5.25]; // between the plazas
const TR_LANE = [0.9, 1.4, 1.9, 2.4, 2.9, 3.4];
// ---------- The Rootwalker: a walking root creature (capsule body, four stepping legs), the Far Shore, the Heart ----------
export const RW_STEP = 2 * PI / 30; // one step cycle every 30 s
export const RW_LEGS: V3[] = [[16, -18.5, 7], [16, -18.5, -7], [-16, -18.5, 7], [-16, -18.5, -7]];
export const RW_SPROUTS: V3[] = [[1, -0.6, 0.2], [1, -0.2, -0.3], [1, 0.2, 0.3], [1, 0.6, -0.2], [0.8, 0.85, 0.35]]; // local dirs: +x local = up on the back
export const RW_NODES: { planet: number; spot: V3 }[] = [{ planet: 0, spot: [1, 0, 0.05] }, { planet: 3, spot: [0, -0.3, 1] }, { planet: 0, spot: [-1, 0.5, 0] }];
export const RW_BULBS: V3[] = [[-1, -0.4, 0.3], [-1, 0.25, -0.3]];
const RW_RACE: V3[] = [[1, -0.9, 0], [1, -0.55, 0.1], [1, -0.2, 0], [1, 0.15, -0.1], [1, 0.5, 0], [1, 0.85, 0.1]];

export const ACT3_WORLDS: Record<string, WorldDef> = {
  frostveil: {
    id: 'frostveil', name: 'Silverfog Peaks', subtitle: 'Act III · the silver fog', sky: 0x0c1424, keyName: 'Silverfog Gate Stone', door: 3, act: 3, ice: true,
    planets: [
      { id: 'droplet', name: 'Silver Droplet', shape: 'sphere', pos: [0, 0, 0], size: FV_R, theme: 'hub', color: 0xb8cce0, decor: { pads: 14, flowers: 3, rocks: 4 } },
      { id: 'glassring', name: 'Glass Ring', shape: 'torus', pos: [0, 0, 0], size: FV_RING, tube: 3, theme: 'hub', color: 0xcfe8ff, decor: { pads: 6 } },
      { id: 'icecube', name: 'Ice Cube', shape: 'cube', pos: [0, 31, 0], size: 6, round: 1.2, theme: 'hub', color: 0xa8d8f0, decor: { rocks: 2 } },
      { id: 'eclipse', name: 'Eclipse Disc', shape: 'cylinder', pos: [0, 52, 0], size: 8, height: 0.7, round: 0.5, theme: 'hub', color: 0x2a2a3a, motion: { orbit: { c: [0, 0, 0], axis: [0, 0, 1], r: 52, rate: 6 * PI / 180, phase: PI / 2 } } },
      { id: 'rimecoil', name: 'Rime Coil', shape: 'torus', pos: [0, -38, 0], size: 9, tube: 2.6, theme: 'hub', color: 0x9ad0f0, hacked: true }, /* M5: the Rimewyrm's ring */
    ],
    spawn: { planet: 0, spot: d(0.25, 0.5, 0.85), look: d(1, 0.3, 0) },
    orbs: [
      spore(0, d(0.8, 0.5, 0.3)), spore(0, d(-0.7, 0.4, 0.6)), spore(0, d(0.3, -0.6, -0.75)), spore(0, d(-0.5, -0.7, 0.5)), // 0-3
      spore(2, d(1, 0.2, 0.2)), spore(2, d(-0.2, 0.2, -1)),                                                          // 4-5 ice cube
      spore(1, T(1.0)), spore(1, T(4.2)),                                                                            // 6-7 glass ring
      { planet: 2, spot: d(0, 1, 0), kind: 'key', needs: 'm:frost:beacons:3' },                                      // 8 Gate Stone
      spore(1, T(2.9), { needs: 'm:frost:skate:0' }),                                                                // 9 skate prize
      spore(0, d(0.15, -1, 0.1), { needs: 'm:frost:mist:0' }),                                                       // 10 Mist Gate prize
      spore(1, T(0.5, -PI / 2)), spore(1, T(2.6, -PI / 2)), spore(1, T(4.7, -PI / 2)),                               // 11-13 frost flakes under the ring
      spore(3, d(0, 1, 0.4)),                                                                                        // 14 the flake on the eclipse
      spore(0, d(-0.9, 0.1, -0.4), { hidden: true }),                                                                // 15 cipher spore
      spore(0, d(0.1, 0.95, -0.3), { needs: 'm:frost:flakes:0' }),                                                   // 16 flakes prize
      spore(4, T(PI / 2), { needs: 'boss:frostveil' }),                                                              // 17 M5: the Rimewyrm's spore
    ],
    pads: [
      { planet: 0, spot: d(1, 0.06, 0), kind: 'launch', target: 1, aim: T(0) }, { planet: 1, spot: T(0.35), kind: 'launch', target: 0 },
      { planet: 0, spot: d(0.15, 1, 0.15), kind: 'launch', target: 2 }, { planet: 2, spot: d(0.4, -1, 0.4), kind: 'launch', target: 0 },
      { planet: 2, spot: d(-0.6, 1, 0.6), kind: 'launch', target: 3, flag: 'over:3', flagMsg: 'The Eclipse Disc is too far round. Wait until it passes overhead.', label: 'Eclipse launch', labelSub: 'wakes when the disc is overhead' }, { planet: 3, spot: d(0, -1, -0.5), kind: 'launch', target: 0, flag: 'face', flagMsg: 'The disc is too far round. Ride it back over the Droplet.' }, /* underside: faces the Droplet while overhead */
      { planet: 0, spot: d(0.35, -1, -0.3), kind: 'launch', target: 4, aim: T(0), flag: 'm:frost:beacons:3', flagMsg: 'Something coils in the fog below. Light all four beacons first.', label: 'Rime Coil', labelSub: 'light the four beacons first' }, /* M5 */
      { planet: 4, spot: T(0.35), kind: 'launch', target: 0 },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0.8, sp: 0.35 }, { planet: 0, path: 'orbit', a: [1, 0, 0], b: [0, 0, 1], th: 2.2, sp: -0.3 }],
    nodes: [], portals: [home(0, d(-0.3, 0.25, 1))],
    props: [
      ...FV_BEACONS.map((v, i): PropDef => ({ planet: 0, spot: d(...v), kind: 'lantern', lit: `m:frost:beacons:${i}` })),
      { planet: 2, spot: d(0.6, 1, -0.6), kind: 'lantern', lit: 'm:frost:beacons:3' },
    ],
    boss: { kind: 'rimewyrm', planet: 4, spot: T(PI), arena: T(0), intro: 'wyrmIntro', win: 'wyrmWin' }, /* M5 */
    enterScript: 'frostIntro', enterJournal: ['frostveil'],
  },
  sunfield: {
    id: 'sunfield', name: 'Dawnwalk Bowl', subtitle: 'Act III · the sun bowl', sky: 0x2a1a10, keyName: 'Dawnwalk Gate Stone', door: 3, act: 3, sundial: true,
    planets: [
      { id: 'bowl', name: 'The Bowl', shape: 'shell', pos: [0, 0, 0], size: SB_R, thick: 2.5, theme: 'ember', color: 0xd8a860, inside: true, decor: { rocks: 26, flowers: 6 } },
      { id: 'sundial', name: 'Sundial Isle', shape: 'sphere', pos: [0, 0, 0], size: 5, theme: 'ember', color: 0xc89858, decor: { flowers: 1 } },
      ...SB_ARCH.map((v, i) => ({ id: 'arch' + i, name: ['East Arch', 'South Arch', 'West Arch', 'North Arch'][i], shape: 'cube' as const, pos: archPos(v), size: 4, round: 1.6, theme: 'ember' as const, color: 0xc0784a })),
      { id: 'sunisle', name: 'Sun Isle', shape: 'sphere', pos: along(0.5, 0.6, -0.6, 22), size: 3, theme: 'ember', color: 0xffc860 },
      { id: 'scarabpit', name: 'Scarab Pit', shape: 'sphere', pos: along(-0.55, 0.5, 0.6, 21), size: 6, theme: 'ember', color: 0xc8904a, hacked: true }, /* M5: the Dune Scarab Queen's dune */
    ],
    spawn: { planet: 0, spot: d(0.25, -1, 0.3), look: d(0, 0, 1) },
    orbs: [
      ...([[0.7, -0.6, 0.4], [-0.6, -0.7, -0.4], [0.3, 0.6, 0.75], [-0.8, 0.3, 0.5], [0.5, 0.2, -0.85], [-0.2, 0.9, -0.4]] as V3[]).map(v => spore(0, d(...v))), // 0-5 inside the bowl
      spore(1, d(0, -1, 0)),                                                                                          // 6 under the sundial
      { planet: 1, spot: d(-1, 0.1, 0), kind: 'key', needs: 'm:sun:shadows:3' },                                     // 7 Gate Stone
      spore(0, d(0.98, -0.12, 0.15), { needs: 'm:sun:dash:0' }),                                                     // 8 Dune Dash prize
      spore(6, d(0.6, 0.8, 0), { needs: 'm:sun:mirage:0' }),                                                         // 9 mirage prize
      spore(0, d(0, 0.3, -0.95), { hidden: true }),                                                                  // 10 cipher spore
      spore(3, archTop(SB_ARCH[1])), spore(5, archTop(SB_ARCH[3])),                                                  // 11-12 on the south and north arches
      spore(7, d(0.6, 0.3, -0.7), { needs: 'boss:sunfield' }),                                                        // 13 M5: the Scarab Queen's spore
    ],
    pads: [
      { planet: 0, spot: d(0.05, -1, -0.25), kind: 'launch', target: 1 }, { planet: 1, spot: d(0.3, -1, 0), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-0.35, -0.9, 0.25), kind: 'launch', target: 6, flag: 'sun:noon', flagMsg: 'A heat mirage. It only holds at noon — spin the sundial.', label: 'Heat Mirage', labelSub: 'holds only at noon' },
      { planet: 6, spot: d(0, -1, 0.3), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-0.3, -1, 0.35), kind: 'launch', target: 7, flag: 'm:sun:shadows:3', flagMsg: 'Something stirs in a dune high above. Find the dawn flower first.', label: 'Scarab Pit', labelSub: 'find the dawn flower first' }, /* M5 */
      { planet: 7, spot: d(0.55, -0.8, -0.2), kind: 'launch', target: 0, aim: d(0, -1, 0) },
    ],
    glitches: [{ planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 0, 1], th: 0.5, sp: 0.4 }],
    nodes: [], portals: [home(0, d(-0.3, -1, 0.1))],
    props: [
      { planet: 1, spot: d(0, 1, 0), kind: 'sundial' },
      { planet: 2, spot: archTop(SB_ARCH[0]), kind: 'lotus', lit: 'm:sun:shadows:3' },
      { planet: 4, spot: archTop(SB_ARCH[2]), kind: 'stone', lit: 'm:sun:shadows:1' },
      { planet: 7, spot: d(-0.2, 0.95, -0.25), kind: 'sundial' }, /* M5: a small sundial on the Scarab Pit */
    ],
    boss: { kind: 'scarab', planet: 7, spot: d(0, 0.3, -0.95), arena: d(0, 0.6, 0.8), intro: 'scarabIntro', win: 'scarabWin' }, /* M5 */
    enterScript: 'sunIntro', enterJournal: ['sunfield'],
  },
  vault: {
    id: 'vault', name: 'Patience Vault', subtitle: 'Act III · the turning vault', sky: 0x061410, keyName: 'Patience Gate Stone', door: 3, act: 3, stillField: true,
    planets: [
      { id: 'vault', name: 'Jade Vault', shape: 'cube', pos: [0, 0, 0], size: 9, round: 1.5, theme: 'pond', color: 0x4aa87a, motion: { spin: { axis: [1, 0, 0], rate: 0, beat: PV_BEAT } } },
      { id: 'tick0', name: 'Quick Cube', shape: 'cube', pos: [24, 0, 0], size: 3, round: 0.8, theme: 'pond', color: 0x6ac89a, motion: { spin: { axis: [0, 0, 1], rate: 2.2 } } },
      { id: 'tick1', name: 'Lock Cube', shape: 'cube', pos: [0, 0, 24], size: 3, round: 0.8, theme: 'pond', color: 0x3a8a6a, motion: { spin: { axis: [1, 0, 0], rate: 0.4 } } },
      { id: 'tick2', name: 'Lock Cube', shape: 'cube', pos: [-24, 0, 0], size: 3, round: 0.8, theme: 'pond', color: 0x3a8a6a, motion: { spin: { axis: [0, 1, 0], rate: 0.5 } } },
      { id: 'tick3', name: 'Lock Cube', shape: 'cube', pos: [0, 0, -24], size: 3, round: 0.8, theme: 'pond', color: 0x3a8a6a, motion: { spin: { axis: [0, 0, 1], rate: -0.45 } } },
      { id: 'room', name: 'Vault Room', shape: 'shell', pos: [0, -32, 0], size: 8, thick: 1.5, theme: 'pond', color: 0x2f7a5a },
      { id: 'hall', name: 'Antechamber', shape: 'cylinder', pos: [12, 22, -12], size: 6, height: 1, round: 0.8, theme: 'pond', color: 0x5ab88a, decor: { flowers: 2 } },
      { id: 'court', name: 'Lock Court', shape: 'sphere', pos: [36, 25, -12], size: 6, theme: 'pond', color: 0x3a7a5a, hacked: true }, /* M5: the Combination Cube's court */
    ],
    spawn: { planet: 6, spot: d(Math.cos(0.4) * 3.5, 1, Math.sin(0.4) * 3.5), look: d(0, 1, -3) },
    orbs: [
      spore(0, d(1, 0.5, -0.5)), spore(0, d(-1, -0.5, 0.5)),                                                         // 0-1 on the vault's side faces
      spore(2, d(0, 1, 0)), spore(4, d(0, 1, 0)),                                                                    // 2-3 lock cubes
      spore(6, d(Math.cos(3.6) * 4, 1, Math.sin(3.6) * 4)),                                                          // 4 antechamber
      { planet: 5, spot: d(0.35, -1, 0.3), kind: 'key', needs: 'm:vault:turn:3' },                                   // 5 Gate Stone (inside the room)
      spore(1, d(0, 1, 0), { needs: 'm:vault:still:0' }),                                                            // 6 Stillness prize (on the quick cube)
      spore(5, d(-0.4, -1, -0.3), { needs: 'm:vault:chest:0' }),                                                     // 7 Jade Chest prize
      spore(0, d(1, -0.5, -0.5), { hidden: true }),                                                                  // 8 cipher spore
      spore(5, out(0, -1, 0.2)),                                                                                     // 9 under the vault room
      spore(7, d(0.6, 0.3, -0.7), { needs: 'boss:vault' }),                                                          // 10 M5: the Combination Cube's spore
    ],
    pads: [
      { planet: 6, spot: d(Math.cos(3 * PI / 4) * 4.6, 1, Math.sin(3 * PI / 4) * 4.6), kind: 'launch', target: 0, power: 12 } /* off the edge, down onto whichever face is up */, { planet: 0, spot: d(0.6, 0.6, 1), kind: 'launch', target: 6, flag: 'face', flagMsg: 'This pad faces away from the Antechamber. Wait for the vault to turn it round.' },
      { planet: 0, spot: d(1, -0.2, 0.55), kind: 'launch', target: 1 }, { planet: 1, spot: d(-1, 0.3, 0.3), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-0.5, 0.3, -1), kind: 'launch', target: 5, aim: out(0, 1, 0) }, { planet: 5, spot: out(-0.45, 1, 0.3), kind: 'launch', target: 0 },
      { planet: 5, spot: out(0.3, 1, 0), kind: 'dive' }, { planet: 5, spot: d(0.3, -1, -0.45), kind: 'dive' },
      { planet: 6, spot: d(Math.cos(-0.45) * 4.4, 1, Math.sin(-0.45) * 4.4), kind: 'launch', target: 7, flag: 'm:vault:turn:4', flagMsg: 'The Lock Court is sealed. Reach the vault room first.', label: 'Lock Court', labelSub: 'reach the vault room first' }, /* M5 */
      { planet: 7, spot: d(-0.9, 0.3, 0.1), kind: 'launch', target: 6 },
    ],
    glitches: [{ planet: 6, path: 'orbit', a: [1, 0.05, 0], b: [0, 0.05, 1], th: 0, sp: 0.4 }],
    nodes: [], portals: [home(6, d(Math.cos(1.3) * 3.6, 1, Math.sin(1.3) * 3.6))],
    props: [
      ...PV_SEALS.map((v, i): PropDef => ({ planet: 0, spot: d(...v), kind: 'stone', lit: `m:vault:turn:${i}` })),
      { planet: 5, spot: d(0, -1, 0), kind: 'chest', lit: 'm:vault:chest:0' },
    ],
    boss: { kind: 'combocube', planet: 7, spot: d(0, 0.3, -0.95), arena: d(0, 0.6, 0.8), intro: 'cubeIntro', win: 'cubeWin' }, /* M5 */
    enterScript: 'vaultIntro', enterJournal: ['vault'],
  },
  toll: {
    id: 'toll', name: 'Toll Road', subtitle: 'Act III · Shadower’s crew', sky: 0x100608, keyName: 'Toll Gate Stone', door: 3, act: 3,
    planets: [
      { id: 'tollring', name: 'Toll Ring', shape: 'torus', pos: [0, 0, 0], size: TR_R, tube: TR_TUBE, theme: 'hub', color: 0x4a4f58, decor: { rocks: 8 } },
      ...[0, 1, 2, 3, 4, 5].map(k => ({ id: 'plaza' + k, name: 'Toll Plaza', shape: 'cube' as const, pos: [Math.cos(plazaA(k)) * TR_R, TR_TUBE + 3.5 - 1.0, Math.sin(plazaA(k)) * TR_R] as V3, size: 3.5, round: 0.8, theme: 'hub' as const, color: k < 3 ? 0x5a4a52 : 0x4a4a5a })),
      { id: 'spire', name: 'Billboard Spire', shape: 'cylinder', pos: [0, 0, 0], size: 7, height: 10, round: 1, theme: 'hub', color: 0x3a3a48, hacked: true },
    ],
    spawn: { planet: 0, spot: T(0.05), look: T(0.5) },
    orbs: [
      spore(0, T(0.0, 0)), spore(0, T(1.05, PI)), spore(0, T(2.1, 0)), spore(0, T(3.15, PI)), spore(0, T(4.2, 0)), spore(0, T(5.25, PI)), // 0-5
      { planet: 7, spot: d(0, 1, 0), kind: 'key' },                                                                  // 6 Toll Gate Stone (the Tollkeeper guards it)
      spore(7, d(0.35, 1, 0.2), { needs: 'm:toll:logs:2' }),                                                          // 7 voice-log prize
      spore(0, T(3.8, -PI / 2), { needs: 'm:toll:flip:0' }),                                                         // 8 flip-lane prize
      spore(0, T(2.6, -PI / 2 + 0.6), { hidden: true }),                                                             // 9 cipher spore
      spore(4, d(0.3, 1, 0.3)), spore(5, d(0.3, 1, 0.3)), spore(6, d(0.3, 1, 0.3)),                                  // 10-12 far plazas
    ],
    pads: [
      ...TR_FLIP.flatMap((a): PadDef[] => [{ planet: 0, spot: T(a), kind: 'flip' }, { planet: 0, spot: T(a + 0.06, -PI / 2), kind: 'flip' }]),
      { planet: 3, spot: d(-0.5, 1, 0.5), kind: 'launch', target: 7, aim: d(0, 1, 0), power: 11, flag: 'm:toll:run:2', flagMsg: 'The spire lift is locked. Open all three toll booths first.' },
      { planet: 7, spot: d(0.45, 1, -0.3), kind: 'launch', target: 0, aim: T(plazaA(2) + 0.25) },
    ],
    glitches: [{ planet: 2, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0, sp: 0.6 }, { planet: 5, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 1, sp: -0.5 }],
    nodes: [], portals: [home(0, T(5.95))],
    props: [
      ...[1, 2, 3].map((k, i): PropDef => ({ planet: k, spot: d(0, 1, 0), kind: 'stone', lit: `m:toll:run:${i}` })),
      ...[4, 5, 6].map((k, i): PropDef => ({ planet: k, spot: d(-0.4, 1, -0.4), kind: 'terminal', lit: `m:toll:logs:${i}` })),
      ...[0, 1, 2].map((k): PropDef => ({ planet: 0, spot: T(plazaA(k + 1) - 0.2), kind: 'camera' })),
    ],
    boss: { kind: 'tollkeeper', planet: 7, spot: d(0, 1, -0.45), arena: d(0, 1, 0.4), intro: 'tollIntro', win: 'tollWin' },
    enterScript: 'tollIntro0', enterJournal: ['toll'],
    keyHint: 'The Tollkeeper holds the spire.',
  },
  root: {
    id: 'root', name: 'The Rootwalker', subtitle: 'Act III · it walks toward the Pond', sky: 0x081008, keyName: 'Rootwalker Gate Stone', door: 3, act: 3, stones: 2, open: true,
    planets: [
      { id: 'back', name: 'The Back', shape: 'capsule', pos: [0, 0, 0], size: 13, len: 26, tilt: [0, 0, PI / 2], theme: 'pond', color: 0x4a6a3a, decor: { pads: 26, flowers: 10 } },
      ...RW_LEGS.map((p, i) => ({ id: 'leg' + i, name: 'Root Leg', shape: 'cylinder' as const, pos: p, size: 3, height: 9, round: 1, theme: 'pond' as const, color: 0x5a4a32, motion: { bob: { dir: [1, 0.3, 0] as V3, amp: 3, rate: RW_STEP, phase: i * PI / 2 } } })),
      { id: 'shore', name: 'Far Shore', shape: 'sphere', pos: [64, -6, 0], size: 7, theme: 'pond', color: 0x3f8a4e, decor: { pads: 6, flowers: 6 } },
      { id: 'heart', name: 'The Heart', shape: 'shell', pos: [0, -42, 0], size: 9, thick: 1.5, theme: 'pond', color: 0x6a3a3a, hacked: true },
    ],
    spawn: { planet: 0, spot: d(1, 0, 0.3), look: d(1, -0.5, 0) },
    orbs: [
      ...RW_SPROUTS.map(v => spore(0, d(...v))),                                                                     // 0-4 lost sproutlings
      spore(0, d(0, 0.3, 1)), spore(0, d(0, -0.4, -1)), spore(0, d(-1, 0.8, 0)),                                     // 5-7
      spore(2, d(-1, 0, 0)), spore(5, d(0.5, 0.5, 0.7)),                                                             // 8-9 leg, Far Shore
      { planet: 6, spot: d(0.1, -1, 0.15), kind: 'key' },                                                            // 10 Rootwalker Gate Stone (Rootkit guards it)
      spore(0, d(-1, -0.5, 0.2), { hidden: true }),                                                                  // 11 cipher spore
      spore(0, d(1, 0.95, 0.15), { needs: 'm:root:race:0' }),                                                        // 12 ride-the-back race prize
      spore(5, d(-0.2, 0.9, -0.4), { needs: 'rootGrown' }),                                                          // 13 grove gift
    ],
    pads: [
      { planet: 1, spot: d(1, -2.5, 0), kind: 'launch', target: 5, flag: 'rootWake', flagMsg: 'The leg is still asleep. Wake the Heartroot first.' }, { planet: 5, spot: d(-0.6, 0.7, 0.4), kind: 'launch', target: 0 },
      { planet: 0, spot: d(-1, 0.05, 0.05), kind: 'launch', target: 6, aim: out(0, 1, 0), flag: 'm:root:under:1', flagMsg: 'The Heart is closed. Calm the Underbelly first.' },
      { planet: 6, spot: out(-0.35, 1, 0.2), kind: 'launch', target: 0 },
      { planet: 6, spot: out(0.3, 1, -0.2), kind: 'dive' }, { planet: 6, spot: d(-0.3, 1, -0.3), kind: 'dive' },
    ],
    glitches: [{ planet: 0, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 0.6, sp: 0.2 }, { planet: 5, path: 'orbit', a: [0, 1, 0], b: [1, 0, 0], th: 0, sp: 0.4 }],
    nodes: [], portals: [home(0, d(1, 0.15, -0.4))],
    props: [
      ...RW_NODES.map((n, i): PropDef => ({ planet: n.planet, spot: d(...n.spot), kind: 'stone', lit: `m:root:wake:${i}` })),
      ...RW_BULBS.map((v, i): PropDef => ({ planet: 0, spot: d(...v), kind: 'lantern', lit: `m:root:under:${i}` })),
      { planet: 5, spot: d(0, 1, 0), kind: 'lotus', lit: 'rootGrown' },
      { planet: 5, spot: d(-1, 0.25, 0), kind: 'anchor' }, { planet: 0, spot: d(0.4, -1, 0.3), kind: 'anchor' },
      { planet: 6, spot: d(0.8, 0.6, 0), kind: 'anchor' }, { planet: 6, spot: d(-0.4, 0.6, 0.7), kind: 'anchor' }, { planet: 6, spot: d(-0.4, 0.6, -0.7), kind: 'anchor' },
    ],
    boss: { kind: 'rootkit', planet: 6, spot: d(0, -1, -0.6), arena: d(0, -1, 0.5), intro: 'rootkitIntro', win: 'rootkitWin', inner: true },
    enterScript: 'rootIntro', enterJournal: ['root'],
    keyHint: 'Rootkit has hijacked the Heart.',
  },
};

/** Hub additions: the Ember Terrace (Door III, above the garden) and its Act III doors */
export const EMBER_POS: V3 = [24, 30, 6];
const LILY: V3 = along(0.75, 0.3, -0.65, 42);
const EA = Math.atan2(-EMBER_POS[2], -EMBER_POS[0]);                                   // ring angle facing the garden
export const EMBER_LAND: Spot = T(Math.atan2(LILY[2] - EMBER_POS[2], LILY[0] - EMBER_POS[0])); // facing the Lily Terrace
export const EMBER_BACK: Spot = T(EA);
/** Lily Terrace slot that faces the Ember Terrace (it used to hold the Door III placeholder portal) */
export const LILY_TO_EMBER: Spot = T(Math.atan2(EMBER_POS[2] - LILY[2], EMBER_POS[0] - LILY[0]));
const EMBER_SLOTS = (() => { const la = (EMBER_LAND.a! - EA + 4 * PI) % (2 * PI); const big = 2 * PI - la; const r = [EA + la / 2]; for (let k = 1; k <= 5; k++) r.push(EA + la + big * k / 6); return r; })();
export const EMBER_PORTALS: PortalDef[] = [
  { planet: 2, spot: T(EMBER_SLOTS[0]), to: 'frostveil', label: 'Silverfog Peaks', color: 0xcfe8ff },
  { planet: 2, spot: T(EMBER_SLOTS[1]), to: 'sunfield', label: 'Dawnwalk Bowl', color: 0xffc860 },
  { planet: 2, spot: T(EMBER_SLOTS[2]), to: 'vault', label: 'Patience Vault', color: 0x6ae0a8 },
  { planet: 2, spot: T(EMBER_SLOTS[3]), to: 'toll', label: 'Toll Road', color: 0xff6a3a },
  { planet: 2, spot: T(EMBER_SLOTS[4]), to: 'root', label: 'The Rootwalker', color: 0x8ad86a },
];
/** M5: the Ember Terrace slot that held the Door IV placeholder now holds the Door IV pad up to the Sky Terrace */
export const EMBER_DOOR4: Spot = T(EMBER_SLOTS[5]);

const S = (id: string, o: Omit<MissionDef, 'id'>): MissionDef => ({ id, ...o });
export const ACT3_MISSIONS: MissionDef[] = [
  // Silverfog Peaks
  S('frost:beacons', { world: 'frostveil', title: 'Frost Beacons', blurb: 'Four beacons went dark in the silver fog. The ground is ice: steer with momentum, spin to brake.', objectives: [
    ...FV_BEACONS.map((v, i) => ({ kind: 'reach' as const, planet: 0, spot: d(...v), r: 3, label: ['Light the dawn-side beacon', 'Light the dusk-side beacon', 'Light the low beacon'][i] })),
    { kind: 'reach', planet: 2, spot: d(0.6, 1, -0.6), r: 2.6, label: 'Light the beacon on the Ice Cube' },
    { kind: 'flag', flag: 'boss:frostveil', label: 'Beat the Rimewyrm on the Rime Coil below' },
    { kind: 'collect', orbs: [8], label: 'Take the Gate Stone on the Ice Cube' }], reward: { flag: 'frostBeacons' } }),
  S('frost:skate', { world: 'frostveil', side: true, title: 'Silverfog Skate', blurb: 'Fog gates line the Glass Ring. Skate through them all before the fog closes.', objectives: [
    { kind: 'race', planet: 1, spots: FV_SKATE.map(a => T(a)), alt: 1.5, time: 26, label: 'Skate the fog gates' },
    { kind: 'collect', orbs: [9], label: 'Take the prize spore' }], reward: { flag: 'frostSkate' } }),
  S('frost:flakes', { world: 'frostveil', side: true, title: 'Frost Flakes', blurb: 'Flakes cling under the Glass Ring, and the last one rides the eclipse.', objectives: [
    { kind: 'collect', orbs: [11, 12, 13, 14], label: 'Gather the frost flakes' },
    { kind: 'collect', orbs: [16], label: 'Take what the flakes uncovered' }], reward: { flag: 'frostFlakes' } }),
  S('frost:mist', { world: 'frostveil', side: true, title: 'The Mist Gate', blurb: 'Footprints in the fog lead to the bottom of the Droplet. Stand still where they end.', objectives: [
    { kind: 'still', planet: 0, spot: d(0, -1, 0), r: 2.8, secs: 5, label: 'Be still where the footprints end' },
    { kind: 'collect', orbs: [10], label: 'Take what the mist left' }], reward: { flag: 'frostMist' } }),
  // Dawnwalk Bowl
  S('sun:shadows', { world: 'sunfield', title: 'Sundial Shadows', blurb: 'Spin the sundial at the centre of the Bowl to set the time of day. Shadows draw a map at dusk; a flower opens at dawn.', objectives: [
    { kind: 'flag', flag: 'sunDusk', label: 'Spin the sundial round to dusk' },
    { kind: 'reach', planet: 4, spot: archTop(SB_ARCH[2]), r: 3, label: 'Read the dusk shadows on the West Arch' },
    { kind: 'flag', flag: 'sunDawn', label: 'Spin the sundial round to dawn' },
    { kind: 'reach', planet: 2, spot: archTop(SB_ARCH[0]), r: 3, label: 'Find the dawn flower on the East Arch' },
    { kind: 'flag', flag: 'boss:sunfield', label: 'Beat the Dune Scarab Queen in the Scarab Pit' },
    { kind: 'collect', orbs: [7], label: 'Take the Gate Stone at the sundial' }], reward: { flag: 'sunShadows' } }),
  S('sun:dash', { world: 'sunfield', side: true, title: 'Dune Dash', blurb: 'Rings run along the Bowl’s equator. The far side is overhead; keep running.', objectives: [
    { kind: 'race', planet: 0, spots: SB_DASH.map(a => d(Math.cos(a), 0, Math.sin(a))), alt: 1.5, time: 30, label: 'Run the rings' },
    { kind: 'collect', orbs: [8], label: 'Take the prize spore' }], reward: { flag: 'sunDash' } }),
  S('sun:mirage', { world: 'sunfield', side: true, title: 'Noon Mirage', blurb: 'At noon a heat mirage turns solid and a pad reaches the Sun Isle.', objectives: [
    { kind: 'reach', planet: 6, spot: d(0, 1, 0), r: 2.6, label: 'Reach the Sun Isle at noon' },
    { kind: 'collect', orbs: [9], label: 'Take the prize spore' }], reward: { flag: 'sunMirage' } }),
  // Patience Vault
  S('vault:turn', { world: 'vault', title: 'Turn of the Vault', blurb: 'The vault turns a quarter on every beat. Touch its four seals, then dive into the vault room.', objectives: [
    ...PV_SEALS.map((v, i) => ({ kind: 'reach' as const, planet: 0, spot: d(...v), r: 3, label: ['Touch the first seal', 'Touch the second seal', 'Touch the third seal', 'Touch the fourth seal'][i] })),
    { kind: 'reach', planet: 5, spot: d(0, -1, 0), r: 4.5, label: 'Dive into the vault room' },
    { kind: 'flag', flag: 'boss:vault', label: 'Beat the Combination Cube in the Lock Court' },
    { kind: 'collect', orbs: [5], label: 'Take the Gate Stone in the vault room' }], reward: { flag: 'vaultTurn' } }),
  S('vault:still', { world: 'vault', side: true, title: 'Stillness Is Motion', blurb: 'The Quick Cube spins too fast to land on. Stand still a moment: the Stillness Field slows the world, not you.', objectives: [
    { kind: 'reach', planet: 1, spot: d(0, 1, 0), r: 2.6, label: 'Touch the seal on the Quick Cube' },
    { kind: 'collect', orbs: [6], label: 'Take the prize spore' }], reward: { flag: 'vaultStill' } }),
  S('vault:chest', { world: 'vault', side: true, title: 'The Jade Chest', blurb: 'Something heavy rests in the vault room, with nine empty slots.', objectives: [
    { kind: 'reach', planet: 5, spot: d(0, -1, 0), r: 3, label: 'Find the Jade Chest' },
    { kind: 'collect', orbs: [7], label: 'Take the spore beside it' }], reward: { flag: 'vaultChest' } }),
  // Toll Road
  S('toll:run', { world: 'toll', title: 'Stealth Toll Run', blurb: 'Toll cameras sweep the road. Slip past them (Decode blinds them) and open three booths, then ride the lift to the spire.', objectives: [
    ...[1, 2, 3].map((k, i) => ({ kind: 'reach' as const, planet: k, spot: d(0, 1, 0), r: 2.6, label: ['Open the first toll booth', 'Open the second toll booth', 'Open the third toll booth'][i] })),
    { kind: 'flag', flag: 'boss:toll', label: 'Beat the Tollkeeper on the spire' },
    { kind: 'collect', orbs: [6], label: 'Take the Toll Gate Stone' }], reward: { flag: 'tollRun' } }),
  S('toll:logs', { world: 'toll', side: true, title: 'Voice Logs', blurb: 'Three terminals on the far plazas still hold a voice. None says its name.', objectives: [
    ...[4, 5, 6].map((k, i) => ({ kind: 'reach' as const, planet: k, spot: d(-0.4, 1, -0.4), r: 2.4, label: ['“Every gate should carry a toll.”', '“They built the gates for another age.”', '“Access, not scarcity. So I will own the access.”'][i] })),
    { kind: 'collect', orbs: [7], label: 'Take the spore on the spire' }], reward: { flag: 'tollLogs' } }),
  S('toll:flip', { world: 'toll', side: true, title: 'Flip Lane', blurb: 'Under the road runs a lane the cameras never see. Flip down and run it.', objectives: [
    { kind: 'race', planet: 0, spots: TR_LANE.map(a => T(a, -PI / 2)), alt: 1.5, time: 30, label: 'Run the under-lane rings' },
    { kind: 'collect', orbs: [8], label: 'Take the prize spore' }], reward: { flag: 'tollFlip' } }),
  // The Rootwalker (open world)
  S('root:wake', { world: 'root', title: 'Wake the Heartroot', blurb: 'Three root nodes went quiet: one on the canopy, one on a marrow leg, one on the underbelly. Spin each one awake.', objectives: [
    ...RW_NODES.map((n, i) => ({ kind: 'spin' as const, planet: n.planet, spot: d(...n.spot), r: 3, label: ['Wake the canopy node', 'Wake the marrow node on the leg', 'Wake the underbelly node'][i] }))], reward: { flag: 'rootWake' } }),
  S('root:walk', { world: 'root', title: 'Walk With It', after: 'root:wake', blurb: 'The legs step every half minute. Ride the front leg and launch from its foot to the Far Shore.', objectives: [
    { kind: 'reach', planet: 1, spot: d(1, -2.5, 0), r: 3.2, label: 'Ride the front leg down to its foot' },
    { kind: 'reach', planet: 5, spot: d(0, 1, 0), r: 4, label: 'Launch to the Far Shore' }], reward: { flag: 'rootWalk' } }),
  S('root:grove', { world: 'root', title: 'Taboshi Grove', after: 'root:walk', blurb: 'Five sproutlings fell off the Back. Carry them to the grove on the Far Shore.', objectives: [
    { kind: 'collect', orbs: [0, 1, 2, 3, 4], label: 'Gather the five lost sproutlings' },
    { kind: 'reach', planet: 5, spot: d(0, 1, 0), r: 4, label: 'Bring them to the Taboshi Grove' }], reward: { flag: 'rootGrown' } }),
  S('root:under', { world: 'root', title: 'The Underbelly', after: 'root:grove', blurb: 'Glowing bulbs hang under the Back. They only calm for someone who does not rush.', objectives: [
    ...RW_BULBS.map((v, i) => ({ kind: 'still' as const, planet: 0, spot: d(...v), r: 3, secs: 3, label: ['Be still under the first bulb', 'Be still under the second bulb'][i] }))], reward: { flag: 'rootUnder' } }),
  S('root:rootkit', { world: 'root', title: 'Rootkit', after: 'root:under', blurb: 'Shadower’s lieutenant hijacked the Heart. Launch down to it and dive in.', objectives: [
    { kind: 'flag', flag: 'boss:root', label: 'Beat Rootkit inside the Heart' },
    { kind: 'collect', orbs: [10], label: 'Take the Rootwalker Gate Stone' }], reward: { flag: 'rootDone' } }),
  S('root:race', { world: 'root', side: true, title: 'Ride the Back', blurb: 'Rings run along the Back from tail to head. Run them while it walks.', objectives: [
    { kind: 'race', planet: 0, spots: RW_RACE.map(v => d(...v)), alt: 1.5, time: 30, label: 'Run the rings' },
    { kind: 'collect', orbs: [12], label: 'Take the prize spore' }], reward: { flag: 'rootRace' } }),
];
