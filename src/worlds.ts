import type { PlanetDef, Spot } from './planets';
import type { BossDef } from './bosses';
import { ACT2_WORLDS, TERRACE_POS, TERRACE_PORTALS, TERRACE_BACK } from './act2';
import { ACT3_WORLDS, EMBER_POS, EMBER_PORTALS, EMBER_BACK, EMBER_LAND, LILY_TO_EMBER, EMBER_DOOR4 } from './act3';
import { applyAct7 } from './act7';
import { ACT6_WORLDS, COURT_PROPS } from './act6';
import { SUMMER_WORLD } from './summerland';
import { ACT4_WORLDS, SKY_POS, SKY_PORTALS, SKY_BACK, SKY_LAND, JADE_GRAINS } from './act4';

export interface OrbDef {
  planet: number; spot: Spot; kind: 'spore' | 'key' | 'seed' | 'lore' | 'grain' /* M5 Jade Grain: save.flags['grain:<world>'] */; hidden?: boolean /* cipher spore: only Spiral Decode reveals it */;
  alt?: number;      // height above the surface (sky spores sit out of normal jump reach)
  bloom?: boolean;   // companion route: only Sensei (riding Hasu) can take it, Keepers can't fetch it
  journal?: string;  // lore tablet → journal entry
  needs?: string;    // reward spore: appears once this flag is set (a mission reward)
}
export interface PadDef { planet: number; spot: Spot; kind: 'launch' | 'bounce' | 'dive' | 'flip' /* dive: Mirror Dive through a shell to the same spot on its other face; flip (M4): to the other side of a ring's tube */; label?: string; labelSub?: string; drop?: boolean /* M4: step off the edge toward a target below (no lift) */; power?: number; flag?: string /* locked until this flag (or 'door:N') */; flagMsg?: string; aim?: Spot /* aim at this spot on the target instead of its centre (ring targets) */; needs?: string /* planet id that must be restored */; target?: number /* planet index the launch aims at */; hidden?: boolean; wake?: number[] /* asleep until these orbs (indices) are collected */ }
export interface GlitchDef { planet: number; path: 'orbit' | 'ring'; a?: [number, number, number]; b?: [number, number, number]; th: number; sp: number; hp?: number; shadow?: boolean; shield?: boolean }
export interface NodeDef { planet: number; spot: Spot; planetId: string; hits: number; firewall?: boolean; mode?: 'spin' | 'patience'; still?: number }
export interface HazardDef { planet: number; spot: Spot; r: number; period: number; phase: number; boss?: boolean /* driven by the boss fight */ }
export interface PortalDef { planet: number; spot: Spot; to: string; label: string; color: number; showIf?: string /* gate id */; hideIfFlag?: string; showIfFlag?: string; sub?: string; doneFlag?: string; doneSub?: string }
export interface WorldDef {
  id: string; name: string; subtitle: string; sky: number; keyName?: string; requires?: string; needsDecode?: boolean; soon?: boolean;
  needsFlag?: { flag: string; msg: string; unlessGate?: string };
  boss?: BossDef; keyHint?: string;
  planets: PlanetDef[]; spawn: { planet: number; spot: Spot; look?: Spot };
  orbs: OrbDef[]; pads: PadDef[]; glitches: GlitchDef[]; nodes: NodeDef[]; portals: PortalDef[]; hazards?: HazardDef[];
  enterScript?: string; keyScript?: string; keyJournal?: string; enterJournal?: string[];
  landTx?: Record<number, string>;   // sat0 transmission key when first landing on planet index
  zones?: ZoneDef[]; currents?: CurrentDef[];
  open?: boolean;   // open world: autosaves a checkpoint and resumes there
  dev?: boolean;    // engine test bed: never listed, never reachable from the game
  props?: PropDef[];
  act?: number;     // which act the world belongs to (HUD gate list)
  door?: number;    // reached through Door N (derived from gates + spores, never stored)
  stones?: number;  // needs this many Gate Stones from its own act
  ice?: boolean;    // M4 Silverfog: low friction (momentum steering, spin to brake)
  stillField?: boolean; // M4 Patience Vault: standing still 1 s slows the world around you to 30%
  sundial?: boolean; // M4 Dawnwalk Bowl: spinning the sundial sets dawn / noon / dusk
  echo?: boolean;    // M5 Forge of Echoes: every spin leaves an echo that repeats it 1.5 s later (Echo Strike)
  eras?: boolean;    // M5 Epoch Stone: spinning an era stone shifts the era; era bodies are solid only in their era
  grav?: number;     // M5 Rune Nebula: gravity scale (low gravity)
  sealedMsg?: string; // M5: the lock line on a door that is not open yet (worlds still to come)
  tenth?: boolean;  // M6: reached only through the Tenth Gate (derived: six Act IV stones, nine Land Stones, Hasu's veil, 165 spores)
}
/** world props: lanterns and echo stones that light when a flag is set (mission step flags are m:<id>:<step>) */
export interface PropDef { planet: number; spot: Spot; kind: 'lantern' | 'stone' | 'shroom' | 'brazier' | 'bell' | 'crate' | 'chime' | 'lotus' | 'sundial' | 'chest' | 'terminal' | 'camera' | 'anchor' | 'anvil' | 'altar' | 'erastone' | 'glyph' | 'star' | 'seam' | 'pylon' | 'relocker' | 'gatearch' | 'sign' | 'plate' | 'camp' | 'daily'; lit?: string; era?: number /* M5 glyph: wakes in this era */; to?: number /* M5 star stone: the isle its Starstring reaches */;
  /* M6 */ name?: string; sub?: string; color?: number; hidden?: boolean /* only Decode shows it */; flag?: string /* a spin beside it sets this flag */; decodeFlag?: string /* a Decode beside it sets this flag */; decodeMsg?: string /* M7: what Decode reads there */; showIf?: string; goneIf?: string }
/** gravity zone: inside it, "down" is a fixed direction (sphere r, or box with half extents) */
export interface ZoneDef { c: [number, number, number]; r?: number; half?: [number, number, number]; dir: [number, number, number] }
/** current: a stream along a polyline that carries the player (speed m/s) and eases gravity (lift 0..1) */
export interface CurrentDef { pts: [number, number, number][]; r: number; speed: number; lift?: number; color?: number }
export interface GateDef { world: string; name: string; short: string; act?: number }
export const GATES: GateDef[] = [
  { world: 'pond', name: 'Gate of the Pond', short: 'Pond' },
  { world: 'sporegrove', name: 'Gate of the Sporegrove', short: 'Sporegrove' },
  { world: 'emberreach', name: 'Gate of Emberreach', short: 'Emberreach' },
  // Act II (M3): shown in the HUD once Door II opens; Rune II lights (derived) when all five are open
  { world: 'waystone', name: 'Waystone Gate', short: 'Waystone', act: 2 },
  { world: 'mossmere', name: 'Mossmere Gate', short: 'Mossmere', act: 2 },
  { world: 'meadow', name: 'Windsong Gate', short: 'Windsong', act: 2 },
  { world: 'reeds', name: 'Seven Reeds Gate', short: 'Reeds', act: 2 },
  { world: 'drift', name: 'Stillwater Gate', short: 'Drift', act: 2 },
  // Act III (M4): shown once Door III opens; Rune III lights (derived) when all five are open, and the Pond ascends
  { world: 'frostveil', name: 'Silverfog Gate', short: 'Silverfog', act: 3 },
  { world: 'sunfield', name: 'Dawnwalk Gate', short: 'Dawnwalk', act: 3 },
  { world: 'vault', name: 'Patience Gate', short: 'Vault', act: 3 },
  { world: 'toll', name: 'Toll Gate', short: 'Toll', act: 3 },
  { world: 'root', name: 'Rootwalker Gate', short: 'Rootwalker', act: 3 },
  // Act IV (M5): shown once Door IV opens; the Archipelago and the Continent rise in M6
  { world: 'echoes', name: 'Echo Gate', short: 'Echoes', act: 4 },
  { world: 'epoch', name: 'Epoch Gate', short: 'Epoch', act: 4 },
  { world: 'current', name: 'Current Gate', short: 'Current', act: 4 },
  { world: 'nebula', name: 'Nebula Gate', short: 'Nebula', act: 4 },
  { world: 'deeds', name: 'Archipelago Gate', short: 'Isles', act: 4 },
  { world: 'continent', name: 'Continent Gate', short: 'Continent', act: 4 },
  // M6: Rune IV closes the Act IV list. It lights only when the four-phase finale is won (save.flags.rune4)
  { world: 'beyond', name: 'Rune IV', short: 'Rune IV', act: 4 },
];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
/** a world-space position at `dist` from the origin along a direction (for side planets placed off a main sphere) */
const along = (x: number, y: number, z: number, dist: number): [number, number, number] => { const l = Math.hypot(x, y, z); return [x / l * dist, y / l * dist, z / l * dist]; };
const sky = (planet: number, v: [number, number, number]): OrbDef => ({ planet, spot: d(v[0], v[1], v[2]), kind: 'spore', alt: 6.2, bloom: true });
const bloom = (planet: number, v: [number, number, number]): OrbDef => ({ planet, spot: d(v[0], v[1], v[2]), kind: 'spore', bloom: true });
// Bloom isles float FLUTTER_GAP above a main planet: out of reach of a normal jump (apex ≈ 2.5 m), easy with Hasu's flutter (≈ 7 m).
const FLUTTER_GAP = 6.5;
/** Act I open world: the Pond planet radius, and its landmark directions (shared with the missions) */
export const POND_R = 52;
export const SG_R = 24, EM_R = 24;
export const SG_SHROOMS: [number, number, number][] = [[0.7, 0.55, 0.45], [-0.75, -0.3, 0.6], [0.1, -0.6, -0.8]];
export const SG_RACE: [number, number, number][] = [[-0.2, 0.95, 0.3], [-0.45, 0.85, 0.3], [-0.68, 0.68, 0.28], [-0.85, 0.48, 0.22], [-0.95, 0.25, 0.18], [-1, 0.02, 0.12]];
export const EM_BRAZIERS: [number, number, number][] = [[0.65, 0.2, 0.75], [-0.85, 0.35, -0.4], [0.35, -0.55, -0.75]];
export const EM_SPRINT: [number, number, number][] = [[0.15, 0.6, 0.8], [0.35, 0.45, 0.82], [0.55, 0.28, 0.79], [0.72, 0.08, 0.69], [0.62, -0.15, 0.77], [0.4, -0.3, 0.87]];
export const RIFT_STONES: [number, number, number][] = [[0.7, 0.5, -0.5], [-0.7, 0.5, -0.5], [0, 0.2, -1]];
export const LANTERNS: [number, number, number][] = [[0.85, 0.45, -0.3], [-0.9, 0.2, -0.4], [0.2, -0.85, 0.5]];
export const STONES: [number, number, number][] = [[-0.3, -0.6, 0.75], [0.55, -0.2, 0.8], [-0.75, -0.55, 0.35]];
export const RACE: [number, number, number][] = [[0.2, 0.75, 0.63], [0.42, 0.62, 0.66], [0.62, 0.44, 0.65], [0.78, 0.26, 0.57], [0.9, 0.06, 0.43], [0.96, -0.16, 0.22]];
const back: PortalDef = { planet: 0, spot: d(0, 0.2, -1), to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe };

export const WORLDS: Record<string, WorldDef> = {
  hub: {
    id: 'hub', name: 'Still-Water Garden', subtitle: 'Sacred Pond observatory', sky: 0x06142a,
    planets: [{ id: 'garden', name: 'Still-Water Garden', shape: 'sphere', pos: [0, 0, 0], size: 18, theme: 'hub', color: 0x2f86b8, decor: { pads: 24, flowers: 10 } },
      { id: 'terrace', name: 'Lily Terrace', shape: 'torus', pos: TERRACE_POS, size: 12, tube: 2.5, theme: 'hub', color: 0x3f9a8a, decor: { pads: 12, flowers: 6 } }, /* M3: Door II, the Act II hub ring */
      { id: 'ember', name: 'Ember Terrace', shape: 'torus', pos: EMBER_POS, size: 12, tube: 2.5, theme: 'ember', color: 0xb8643a, decor: { flowers: 4, rocks: 6 } }, /* M4: Door III, the Act III hub ring */
      { id: 'sky', name: 'Sky Terrace', shape: 'torus', pos: SKY_POS, size: 13, tube: 2.5, theme: 'hub', color: 0x8a9ad8, decor: { flowers: 4, pads: 6 } }], /* M5: Door IV, the Act IV hub ring */
    spawn: { planet: 0, spot: d(0, 0.45, 1), look: d(0, 0.85, 0.7) },
    orbs: [], glitches: [], nodes: [],
    pads: [{ planet: 0, spot: d(0.72, 0.38, -0.62), kind: 'launch', target: 1, flag: 'door:2', aim: TERRACE_BACK }, { planet: 1, spot: TERRACE_BACK, kind: 'launch', target: 0 },
      { planet: 1, spot: LILY_TO_EMBER, kind: 'launch', target: 2, flag: 'door:3', aim: EMBER_LAND, label: 'Door III', labelSub: 'the Ember Terrace' }, { planet: 2, spot: EMBER_BACK, kind: 'launch', target: 0 },
      { planet: 2, spot: EMBER_DOOR4, kind: 'launch', target: 3, flag: 'door:4', aim: SKY_LAND, power: 13, label: 'Door IV', labelSub: 'the Sky Terrace' }, { planet: 3, spot: SKY_BACK, kind: 'launch', target: 0 }],
    portals: [
      { planet: 0, spot: d(1, 0.45, 0.35), to: 'pond', label: 'World 1 · The Pond', color: 0x4fb4fe },
      { planet: 0, spot: d(-1, 0.45, 0.35), to: 'sporegrove', label: 'World 2 · Sporegrove', color: 0xb07cff },
      { planet: 0, spot: d(-0.1, 0.1, -1), to: 'emberreach', label: 'World 3 · Emberreach', color: 0xff7a3a }, /* NB27: ~15 m from the Mirror Rift portal (was ~10 m and overlapped it from the garden) */
      { planet: 0, spot: d(-0.85, 0.3, -0.6), to: 'rift', label: 'Mirror Rift', color: 0xff2bd6, showIf: 'sporegrove', sub: 'Shadower is waiting', doneFlag: 'riftDone', doneSub: 'Explore · the mirror is quiet' }, /* M3: reopens for exploration after the meeting; the fight never replays */
      { planet: 0, spot: d(0, 0.8, -0.62), to: 'beyond', label: 'Past the Gates', color: 0xffd86b, showIf: 'emberreach' },
      ...TERRACE_PORTALS,
      ...EMBER_PORTALS,
      ...SKY_PORTALS,
    ],
  },
  pond: {
    id: 'pond', name: 'The Pond', subtitle: 'World 1 · the open Pond', sky: 0x0a0818, keyName: 'Gate Key', open: true,
    planets: [
      // M2: the Pond is now the Act I open world, a streamed planet with rolling banks and flat clearings at every landmark
      { id: 'pond', name: 'Pond Planet', shape: 'macro', pos: [0, 0, 0], size: POND_R, amp: 1.9, theme: 'pond', color: 0x2f8f9a, decor: { pads: 70, flowers: 22 },
        flats: [
          { dir: [0, 12, 6], r: 0.14 }, { dir: [-0.3, 0.1, 1], r: 0.1 }, { dir: [1, 0, 0.18], r: 0.08 }, { dir: [0.25, 0.2, -1], r: 0.08 },
          { dir: [0, 1, 0], r: 0.12 }, { dir: [0.3, 0.9, 0.55], r: 0.06 }, { dir: [0, -0.26, 0.97], r: 0.09 }, { dir: [0, 0.01, 1], r: 0.07 },
          ...LANTERNS.map(v => ({ dir: v, r: 0.05 })), ...STONES.map(v => ({ dir: v, r: 0.05 })),
        ] },
      { id: 'moon', name: 'Lily Moon', shape: 'sphere', pos: [POND_R + 25, 0, 0], size: 9, theme: 'pond', color: 0x3a9a6a, decor: { pads: 10, flowers: 3 } },
      { id: 'reed', name: 'Reed Isle', shape: 'sphere', pos: [0, 0, -(POND_R + 22)], size: 6, theme: 'pond', color: 0x4f9a7a, decor: { pads: 6, flowers: 4 } },
      { id: 'bloomP', name: 'Bloom Isle', shape: 'sphere', pos: [0, POND_R + FLUTTER_GAP + 3.5, 0], size: 3.5, theme: 'pond', color: 0x5fbf9a, decor: { flowers: 3 } },
      // M2 set pieces (appended): a hollow lily bud you ride a current into, and a small isle circling low over the water
      { id: 'hollowLily', name: 'Hollow Lily', shape: 'shell', pos: [0, 0, 90], size: 13, thick: 1.5, hole: 5, tilt: [-Math.PI / 2, 0, 0], theme: 'pond', color: 0x7fc8a0 },
      { id: 'carousel', name: 'Lily Carousel', shape: 'sphere', pos: [0, 0, 0], size: 3.2, theme: 'pond', color: 0x5fbf9a, decor: { flowers: 2 },
        motion: { orbit: { c: [0, 0, 0], axis: [0.25, 1, 0.1], r: POND_R + 3.2 + 2.4, rate: 0.045, phase: 0.6 }, spin: { axis: [0, 1, 0], rate: 0.3 } } },
    ],
    spawn: { planet: 0, spot: d(0, 12, 6), look: d(1, 0, 0.18) },
    orbs: [
      ...[[0, 1, 0.35], [0.7, 0.7, 0.2], [-0.7, 0.7, 0.1], [0.1, 0.5, -1], [-0.8, 0.2, -0.7], [0.9, -0.1, -0.6], [-1, -0.2, 0.3], [0.2, -1, 0.1], [0.6, 0.3, 0.9], [-0.4, 0.4, 1]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 1, spot: d(0, 1, 0), kind: 'spore' }, { planet: 1, spot: d(-0.8, 0.6, 0.3), kind: 'spore' },
      { planet: 1, spot: d(0.2, 0.3, -1), kind: 'key' },
      // phase 5 (appended so old save indices stay valid)
      { planet: 0, spot: d(0.3, 0.9, 0.55), kind: 'seed', alt: 1.2 },
      ...([[0, 1, 0], [0.8, 0.5, 0.3], [-0.7, 0.4, -0.6]] as [number, number, number][]).map(v => ({ planet: 2, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 2, spot: d(0.2, -0.9, -0.3), kind: 'spore', hidden: true },
      sky(0, [0.5, 0.85, -0.3]), sky(0, [-0.6, 0.5, 0.6]),
      bloom(3, [1, 0.3, 0]), bloom(3, [-0.5, 0.3, 0.85]), bloom(3, [-0.5, 0.3, -0.85]),
      { planet: 3, spot: d(0, 1, 0), kind: 'lore', journal: 'lotusrise', bloom: true },
      // M2 Act I (appended, indices 24+): Hollow Lily 24-26, Carousel 27-29, mission rewards 30-33, decode mystery 34
      ...([[0.6, -0.6, 0.5], [-0.6, -0.6, 0.4], [0, -0.55, -0.8]] as [number, number, number][]).map(v => ({ planet: 4, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      ...([[0, 1, 0], [0.85, 0.45, 0], [-0.85, 0.45, 0]] as [number, number, number][]).map(v => ({ planet: 5, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 0, spot: d(-0.2, -0.6, -0.8), kind: 'spore', needs: 'm:pond:lanterns:2' }, { planet: 0, spot: d(0.7, -0.6, -0.4), kind: 'spore', needs: 'm:pond:lanterns:2' },
      { planet: 0, spot: d(0.97, -0.25, 0.1), kind: 'spore', needs: 'm:pond:race:0' },
      { planet: 0, spot: d(-0.55, -0.75, 0.45), kind: 'spore', needs: 'm:pond:echo:2' },
      { planet: 0, spot: d(-0.5, -0.3, -0.8), kind: 'spore', hidden: true },
    ],
    pads: [
      { planet: 0, spot: d(1, 0, 0.18), kind: 'launch', target: 1 }, { planet: 1, spot: d(-0.8, 0.1, -0.7), kind: 'launch', target: 0 },
      { planet: 0, spot: d(0.25, 0.2, -1), kind: 'launch', target: 2 }, { planet: 2, spot: d(0.1, 0.3, 1), kind: 'launch', target: 0 },
      { planet: 3, spot: d(0.6, 0.6, 0.5), kind: 'launch', target: 0, power: 14 },
      { planet: 4, spot: d(0.1, -1, 0.1), kind: 'launch', target: 0, wake: [24, 25, 26] }, /* M2: out of the Hollow Lily, back through its mouth */
    ],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.12 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 1.5, sp: -0.1 },
      { planet: 2, path: 'orbit', a: [1, 0, 0], b: [0, 1, 0], th: 0.5, sp: 0.45 },
    ],
    currents: [{ pts: [[0, -13.3, 50.6], [0, -10.5, 60], [0, -4.5, 69], [0, -0.6, 76], [0, 0, 99]], r: 3.2, speed: 14, lift: 0.9, color: 0x9ff5d0 }], /* straight down the Hollow Lily's axis: you fly through its mouth and land on the far wall */
    props: [
      ...LANTERNS.map((v, i) => ({ planet: 0, spot: d(...v), kind: 'lantern' as const, lit: `m:pond:lanterns:${i}` })),
      ...STONES.map((v, i) => ({ planet: 0, spot: d(...v), kind: 'stone' as const, lit: `m:pond:echo:${i}` })),
    ],
    nodes: [], portals: [{ ...back, spot: d(-0.3, 0.1, 1) }],
    enterScript: 'pondEnter', keyScript: 'pondKey', keyJournal: 'gatekey',
    boss: { kind: 'warden', planet: 1, spot: d(0.6, 0.7, 0.3), arena: d(-0.6, 0.5, -0.6), intro: 'pondBossIntro', win: 'pondBossWin' },
    keyHint: 'The Ripple Warden guards the Gate Key.',
  },
  sporegrove: {
    id: 'sporegrove', name: 'Sporegrove', subtitle: 'World 2 · mushroom galaxy', sky: 0x0b0a1e, keyName: 'Ancient Rune', requires: 'pond',
    planets: [
      { id: 'hollow', name: 'Spore Hollow', shape: 'sphere', pos: [0, 0, 0], size: SG_R, theme: 'spore', color: 0x6b4fb0, decor: { mushrooms: 40 } }, /* M2: 16 -> 24 m; satellites moved out 8 m, same gaps */
      { id: 'cube', name: 'Capstone Cube', shape: 'cube', pos: [48, 0, 0], size: 8, round: 3, theme: 'spore', color: 0x2f9d78, hacked: true, decor: { mushrooms: 12 } },
      { id: 'ring', name: 'Mycelium Ring', shape: 'torus', pos: [48, 0, 44], size: 12, tube: 4.5, theme: 'spore', color: 0xc07a3c, decor: { mushrooms: 10 } },
      { id: 'puff', name: 'Puffball', shape: 'sphere', pos: [-46, 0, 0], size: 6, theme: 'spore', color: 0x9a6bc8, decor: { mushrooms: 8 } },
      { id: 'bloomS', name: 'Spore Spire Isle', shape: 'sphere', pos: along(0.3, 1, -0.5, SG_R + FLUTTER_GAP + 3.5), size: 3.5, theme: 'spore', color: 0x5fbf9a, decor: { mushrooms: 3 } },
      // M2 set piece (appended): a slowly turning cap isle you reach on a spore updraft
      { id: 'canopy', name: 'Cap Canopy', shape: 'sphere', pos: along(0, 0.6, 0.8, SG_R + 20), size: 5, theme: 'spore', color: 0xc07a3c, decor: { mushrooms: 6 }, motion: { spin: { axis: [0, 0.6, 0.8], rate: 0.25 } } },
    ],
    spawn: { planet: 0, spot: d(-0.3, 1, 0.5), look: d(1, 0, 0) },
    orbs: [
      ...[[0, 1, 0.6], [0.5, 0.8, -0.4], [-0.7, 0.5, 0.2], [0.2, -0.2, -1], [-0.3, -0.9, 0.3], [0.8, -0.5, 0.4]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 1, spot: d(0.3, 1, 0.6), kind: 'spore' }, { planet: 1, spot: d(-0.3, 1, -0.6), kind: 'spore' }, { planet: 1, spot: d(0.1, 0.4, 1), kind: 'spore' },
      { planet: 2, spot: { a: -Math.PI / 4, b: Math.PI / 2 }, kind: 'spore' }, { planet: 2, spot: { a: Math.PI / 3, b: Math.PI / 2 }, kind: 'spore' },
      { planet: 2, spot: { a: Math.PI / 2, b: Math.PI / 2 }, kind: 'key' },
      { planet: 0, spot: d(-0.9, -0.3, -0.6), kind: 'spore', hidden: true }, { planet: 2, spot: { a: Math.PI, b: -Math.PI / 2 }, kind: 'spore', hidden: true },
      ...([[0, 1, 0], [-0.6, 0.3, 0.75], [-0.6, 0.3, -0.75]] as [number, number, number][]).map(v => ({ planet: 3, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 3, spot: d(-1, -0.4, 0), kind: 'spore', hidden: true },
      sky(0, [-0.5, 0.8, 0.3]), sky(0, [0.6, 0.7, -0.1]),
      bloom(4, [1, 0.2, 0]), bloom(4, [-0.5, 0.2, 0.85]), bloom(4, [-0.5, 0.2, -0.85]),
      { planet: 4, spot: d(0.3, 1, -0.5), kind: 'lore', journal: 'sprouted', bloom: true },
      // M2 Act I (appended, indices 24+): Cap Canopy 24-26, race prize 27, chorus prize 28, new banks 29-30, decode mystery 31
      ...([[0, 1, 0], [0.8, 0.3, 0.4], [-0.8, 0.3, -0.4]] as [number, number, number][]).map(v => ({ planet: 5, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 0, spot: d(-0.95, -0.1, 0.3), kind: 'spore', needs: 'm:sg:race:0' },
      { planet: 0, spot: d(0.4, -0.85, -0.35), kind: 'spore', needs: 'm:sg:chorus:2' },
      { planet: 0, spot: d(0.9, 0.35, -0.25), kind: 'spore' }, { planet: 0, spot: d(-0.35, 0.4, -0.85), kind: 'spore' },
      { planet: 0, spot: d(0.6, -0.2, -0.75), kind: 'spore', hidden: true },
    ],
    pads: [
      { planet: 0, spot: d(1, 0, 0), kind: 'launch', target: 1 },
      { planet: 1, spot: d(0, 0, 1), kind: 'launch', needs: 'cube', target: 2 },
      { planet: 1, spot: d(-1, 0.55, 0), kind: 'launch', target: 0 },
      { planet: 2, spot: { a: -Math.PI / 2, b: 0.6 }, kind: 'launch', target: 1 },
      { planet: 0, spot: d(-0.2, 0.9, -0.5), kind: 'bounce', power: 15 },
      { planet: 0, spot: d(0.6, 0.6, 0.7), kind: 'bounce', power: 15 },
      { planet: 0, spot: d(-1, 0, 0.15), kind: 'launch', target: 3 }, { planet: 3, spot: d(1, 0.1, 0.2), kind: 'launch', target: 0 },
      { planet: 4, spot: d(0.6, 0.4, 0.6), kind: 'launch', target: 0, power: 14 },
      { planet: 5, spot: d(1, 0, 0), kind: 'launch', target: 0 }, /* M2: off the Cap Canopy's rim, back to the Hollow */
    ],
    currents: [{ pts: [along(0, 0.6, 0.8, SG_R + 0.4), along(0, 0.6, 0.8, SG_R + 7), along(0, 0.6, 0.8, SG_R + 13.6)], r: 2.8, speed: 11, lift: 0.95, color: 0xd8b0ff }],
    props: [
      ...SG_SHROOMS.map((v, i) => ({ planet: 0, spot: d(...v), kind: 'shroom' as const, lit: `m:sg:chorus:${i}` })),
    ],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.2 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 2, sp: -0.17 },
      { planet: 1, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 1, sp: 0.45, hp: 2, shadow: true, shield: true },
      { planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 1, 0], th: 3, sp: -0.4, hp: 2, shadow: true, shield: true },
      { planet: 3, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 0, sp: 0.5 },
    ],
    nodes: [{ planet: 1, planetId: 'cube', spot: d(0, 1, 0), hits: 3, firewall: true }],
    portals: [{ ...back, spot: d(0.3, -1, -0.4) }],
    needsDecode: true, enterScript: 'sporeEnter', enterJournal: ['shadower', 'careful'], keyJournal: 'rune2', landTx: { 1: 'cubeLand' },
    boss: { kind: 'sentinel', planet: 2, spot: { a: Math.PI, b: Math.PI / 2 }, arena: { a: -Math.PI / 2, b: Math.PI / 2 }, intro: 'sporeBossIntro', win: 'sporeBossWin' },
    keyHint: 'The Mycelium Sentinel guards the rune.',
  },
  emberreach: {
    id: 'emberreach', name: 'Emberreach', subtitle: 'World 3 · the quiet forge', sky: 0x1a0805, keyName: 'Ember Rune', requires: 'sporegrove', needsDecode: true,
    needsFlag: { flag: 'riftDone', msg: 'Sealed — answer the Mirror Rift first', unlessGate: 'emberreach' },
    planets: [
      { id: 'ash', name: 'Ash Shore', shape: 'sphere', pos: [0, 0, 0], size: EM_R, theme: 'ember', color: 0x5a3a33, decor: { rocks: 34 } }, /* M2: 16 -> 24 m */
      { id: 'forge', name: 'Quiet Forge', shape: 'cylinder', pos: [0, 45, 0], size: 9, height: 7, round: 2.5, theme: 'ember', color: 0x9a5a32, hacked: true, decor: { rocks: 8 } },
      { id: 'crown', name: 'Ember Crown', shape: 'sphere', pos: [30, 45, 0], size: 8, theme: 'ember', color: 0x7a3a2a, decor: { rocks: 6 } },
      { id: 'cinder', name: 'Cinder Isle', shape: 'sphere', pos: [-46, 0, 0], size: 6, theme: 'ember', color: 0x6a4033, decor: { rocks: 6 } },
      { id: 'bloomE', name: 'Kiln Isle', shape: 'sphere', pos: along(-0.6, 0.4, 0.7, EM_R + FLUTTER_GAP + 3.5), size: 3.5, theme: 'ember', color: 0x5fbf9a, decor: { rocks: 2 } },
      // M2 set piece (appended): a cooled slag isle drifting low around the shore, carrying spores
      { id: 'drifter', name: 'Slag Drifter', shape: 'sphere', pos: [0, 0, 0], size: 3.4, theme: 'ember', color: 0x6a4a3a, decor: { rocks: 2 },
        motion: { orbit: { c: [0, 0, 0], axis: [0.15, 1, -0.2], r: EM_R + 3.4 + 2.3, rate: -0.06, phase: 2.2 }, spin: { axis: [0, 1, 0], rate: -0.35 } } },
    ],
    spawn: { planet: 0, spot: d(0, 0.3, 1), look: d(0, 1, 0.3) },
    orbs: [
      ...[[1, 0.3, 0.2], [-1, 0.3, 0.2], [0.3, -0.5, 1], [-0.5, -0.6, -0.8], [0.6, 0.5, -0.7]].map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 0, spot: d(0.2, -1, 0.1), kind: 'spore', hidden: true },
      { planet: 1, spot: d(0, 0, 1), kind: 'spore' }, { planet: 1, spot: d(-1, 0, 0), kind: 'spore' }, { planet: 1, spot: d(0, -0.6, -1), kind: 'spore', hidden: true },
      { planet: 2, spot: d(0, 1, 0), kind: 'spore' }, { planet: 2, spot: d(0, -1, 0), kind: 'spore' },
      { planet: 2, spot: d(1, 0.2, 0), kind: 'key' },
      ...([[0, 1, 0], [0.7, 0.2, 0.7], [0.3, -0.6, -0.7]] as [number, number, number][]).map(v => ({ planet: 3, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 3, spot: d(-1, 0, 0), kind: 'spore', hidden: true },
      sky(0, [0.6, 0.6, 0.6]), sky(0, [-0.3, 0.9, -0.3]),
      bloom(4, [0.9, 0.4, 0.2]), bloom(4, [-0.2, 0.4, 0.9]), bloom(4, [-0.6, 0.4, -0.6]),
      { planet: 4, spot: d(-0.6, 0.4, 0.7), kind: 'lore', journal: 'vessel', bloom: true },
      // M2 Act I (appended, indices 22+): Slag Drifter 22-24, bellows prizes 25-26, sprint prize 27, new shore 28-29, decode mystery 30
      ...([[0, 1, 0], [0.85, 0.4, 0], [-0.85, 0.4, 0]] as [number, number, number][]).map(v => ({ planet: 5, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 0, spot: d(-0.7, -0.6, 0.4), kind: 'spore', needs: 'm:em:bellows:2' }, { planet: 0, spot: d(0.75, -0.55, 0.35), kind: 'spore', needs: 'm:em:bellows:2' },
      { planet: 0, spot: d(-0.2, 0.25, -0.95), kind: 'spore', needs: 'm:em:sprint:0' },
      { planet: 0, spot: d(0.95, 0.1, -0.3), kind: 'spore' }, { planet: 0, spot: d(-0.95, -0.2, -0.25), kind: 'spore' },
      { planet: 0, spot: d(0.05, -0.75, -0.65), kind: 'spore', hidden: true },
    ],
    pads: [
      { planet: 0, spot: d(-1, 0.1, 0.25), kind: 'launch', target: 3 }, { planet: 3, spot: d(1, 0.1, -0.1), kind: 'launch', target: 0 },
      { planet: 4, spot: d(0.5, 0.2, 0.8), kind: 'launch', target: 0, power: 14 },
      { planet: 0, spot: d(0, 1, 0), kind: 'launch', target: 1 },
      { planet: 1, spot: d(1, -0.5, 0), kind: 'launch', target: 2, needs: 'forge', hidden: true },
      { planet: 1, spot: d(-0.3, -1, 0.7), kind: 'launch', target: 0 },
      { planet: 2, spot: d(-0.6, -1, 0), kind: 'launch', target: 0 },
    ],
    hazards: [
      ...[[0.45, 0.85, 0.35, 0], [-0.45, 0.85, 0.2, 1.3], [0.1, 0.85, -0.5, 2.6], [0.9, 0.1, 0.5, 0.7], [-0.8, 0, -0.6, 2.0], [0.7, -0.3, -0.6, 3.1], [0.3, 0.3, 1, 1.8], [-0.4, -0.7, 0.5, 0.4]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), r: 2.4, period: 4, phase: v[3] })),
      ...[[0.5, 0.7, 0.5], [-0.3, 0.8, -0.5], [0.4, 0.1, -0.9], [0.1, -0.3, 0.95], [0.8, -0.5, 0.2], [-0.2, 0.2, 0.95]]
        .map(v => ({ planet: 2, spot: d(v[0], v[1], v[2]), r: 2.0, period: 3.4, phase: 0, boss: true })),
      { planet: 3, spot: d(0.2, 0.7, -0.6), r: 1.8, period: 3.6, phase: 1 }, { planet: 3, spot: d(-0.3, 0.2, 0.9), r: 1.8, period: 3.6, phase: 2.6 },
      ...[[-0.75, 0.55, 0.35, 0.9], [0.2, 0.55, 0.8, 2.2], [-0.55, -0.25, 0.8, 3.0], [0.55, -0.75, -0.35, 1.5]].map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), r: 2.4, period: 4, phase: v[3] })), /* M2: more cooling plates on the bigger shore */
    ],
    props: [...EM_BRAZIERS.map((v, i) => ({ planet: 0, spot: d(...v), kind: 'brazier' as const, lit: `m:em:bellows:${i}` }))],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0.5, sp: 0.2 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 2, sp: -0.16 },
      { planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 0, 1], th: 0, sp: 0.4, hp: 2, shadow: true, shield: true },
      { planet: 1, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 2, sp: -0.32, hp: 2, shadow: true, shield: true },
    ],
    nodes: [{ planet: 1, planetId: 'forge', spot: d(0, 1, 0), hits: 1, firewall: true, mode: 'patience', still: 2.5 }],
    portals: [{ ...back, spot: d(0, -1, 0.35) }],
    enterScript: 'emberEnter', enterJournal: ['forge', 'leaf'], keyScript: 'emberRune', keyJournal: 'rune3', landTx: { 1: 'forgeLand' },
    boss: { kind: 'forge', planet: 2, spot: d(0.3, 1, 0), arena: d(-0.9, 0.4, 0.3), intro: 'emberBossIntro', win: 'emberBossWin' },
    keyHint: 'The Forge Warden guards the Ember Rune.',
  },
  rift: {
    id: 'rift', name: 'Mirror Rift', subtitle: 'the garden, reflected wrong', sky: 0x12041c, requires: 'sporegrove', needsDecode: true,
    planets: [{ id: 'mirror', name: 'Mirror Garden', shape: 'sphere', pos: [0, 0, 0], size: 21, theme: 'hub', color: 0x5a3a8a, hacked: true, decor: { pads: 26, flowers: 5 } }], /* M2: 15 -> 21 m */
    spawn: { planet: 0, spot: d(0, 1, 0.35), look: d(0, 0.5, -1) },
    orbs: [
      ...[[0.8, 0.3, 0.5], [-0.8, 0.3, 0.5], [0, -0.4, 1]].map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      // M2 (appended, 3+): mirrored banks 3-4, reflections prize 5, decode mystery 6
      { planet: 0, spot: d(0.6, -0.7, -0.4), kind: 'spore' }, { planet: 0, spot: d(-0.6, -0.7, -0.4), kind: 'spore' },
      { planet: 0, spot: d(0, -1, 0), kind: 'spore', needs: 'm:rift:mirror:2' },
      { planet: 0, spot: d(0.9, 0.1, -0.4), kind: 'spore', hidden: true },
    ],
    props: [...RIFT_STONES.map((v, i) => ({ planet: 0, spot: d(...v), kind: 'stone' as const, lit: `m:rift:mirror:${i}` }))],
    pads: [], glitches: [], nodes: [], portals: [{ planet: 0, spot: d(0, 0.85, 0.6), to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe, showIfFlag: 'riftDone' }],
    boss: { kind: 'shadowMid', planet: 0, spot: d(0, 0.7, -0.7), arena: d(0, 1, 0.35), intro: 'riftIntro' },
    enterJournal: ['shadowface'],
  },
  beyond: {
    id: 'beyond', act: 4, name: 'Past the Gates', subtitle: 'the Gate Court and the Shadow Veil', sky: 0x05030c, keyName: 'Fourth Rune', requires: 'emberreach', needsDecode: true, tenth: true,
    needsFlag: { flag: 'riftDone', msg: 'Sealed — answer the Mirror Rift first' },
    planets: [
      { id: 'threshold', name: 'Gate Court', shape: 'sphere', pos: [0, 0, 0], size: 14, theme: 'hub', color: 0xb9b08a, decor: { pads: 8, flowers: 8 } },
      { id: 'veil', name: 'Shadow Veil', shape: 'sphere', pos: [0, 42, 0], size: 16, theme: 'spore', color: 0x4a5a7a, hacked: true, decor: { mushrooms: 10 } },
    ],
    spawn: { planet: 0, spot: d(0, 0.3, 1), look: d(0, 1, 0) },
    orbs: [
      { planet: 0, spot: d(0.8, 0.2, 0.5), kind: 'spore' }, { planet: 0, spot: d(-0.8, 0.2, 0.5), kind: 'spore' },
      { planet: 1, spot: d(0, 1, 0), kind: 'key' },
    ],
    pads: [{ planet: 0, spot: d(0, 1, 0), kind: 'launch', target: 1 }, { planet: 1, spot: d(0, -1, 0.15), kind: 'launch', target: 0 }],
    glitches: [], nodes: [],
    hazards: [[1, 0.4, 0.3], [-1, 0.4, 0.3], [0.3, 0.4, 1], [0.3, 0.4, -1], [0.7, 0.75, -0.6], [-0.7, 0.75, 0.6], [0.7, -0.2, 0.7], [-0.7, -0.2, -0.7]]
      .map(v => ({ planet: 1, spot: d(v[0], v[1], v[2]), r: 2.2, period: 4, phase: 0, boss: true })),
    portals: [{ ...back, spot: d(0, -0.2, -1) }],
    props: COURT_PROPS, /* M6: the Nine Gates stand in a ring around the court */
    boss: { kind: 'shadowFinal', planet: 1, spot: d(0, 0.6, 1), arena: d(0, -0.85, 0.5), intro: 'finalIntro', win: 'finalWin' },
    enterScript: 'beyondIntro', enterJournal: ['beyond'], keyScript: 'finale', keyJournal: 'rune4',
    keyHint: 'The fourth rune sleeps until Shadower falls on the Veil above the court.',
  },
  // Engine test bed (M1b): every gravity-toolkit shape, motion, zone, current, a streamed macro planet and test missions.
  // dev: never listed, never counted, unreachable from the game (only the test hook loads it).
  ...ACT2_WORLDS,
  ...ACT3_WORLDS,
  ...ACT4_WORLDS,
  ...ACT6_WORLDS,
  lab: {
    id: 'lab', name: 'Test Bed', subtitle: '', sky: 0x0a1428, dev: true, open: true,
    planets: [
      { id: 'labhome', name: 'Home', shape: 'sphere', pos: [0, 0, 0], size: 12, theme: 'hub', color: 0x2f86b8 },
      { id: 'labmacro', name: 'Macro', shape: 'macro', pos: [0, -260, 0], size: 200, amp: 9, theme: 'pond', color: 0x3a9a6a },
      { id: 'labcaps', name: 'Capsule', shape: 'capsule', pos: [0, 0, 40], size: 4, len: 10, tilt: [Math.PI / 2, 0, 0], theme: 'spore', color: 0x7a5ab0 },
      { id: 'labrib', name: 'Ribbon', shape: 'ribbon', pos: [-60, 0, 0], size: 18, width: 3, thick: 0.6, twist: 1, theme: 'ember', color: 0xb06a3a },
      { id: 'labshell', name: 'Shell', shape: 'shell', pos: [0, 0, -70], size: 20, thick: 1.5, hole: 6, theme: 'pond', color: 0x2f8f9a },
      { id: 'labspin', name: 'Spinner', shape: 'cylinder', pos: [40, 0, 0], size: 7, height: 1, motion: { spin: { axis: [0, 1, 0], rate: 0.5 } }, theme: 'hub', color: 0x9a8a5a },
      { id: 'laborb', name: 'Orbiter', shape: 'sphere', pos: [0, 30, 0], size: 4, motion: { orbit: { c: [0, 0, 0], axis: [0, 1, 0], r: 30, rate: 0.25 } }, theme: 'spore', color: 0x5a7ab0 },
    ],
    spawn: { planet: 0, spot: d(0, 1, 0.2) },
    orbs: [{ planet: 0, spot: d(1, 0.3, 0), kind: 'spore' }, { planet: 0, spot: d(-1, 0.3, 0), kind: 'spore' }],
    pads: [], glitches: [], nodes: [], portals: [],
    zones: [{ c: [0, 0, 40], half: [8, 8, 16], dir: [0, -1, 0] }],
    currents: [{ pts: [[0, 13, 0], [0, 18, 20], [0, 8, 34]], r: 3, speed: 12, lift: 0.6 }],
  },
};

// M5 Jade Grains: appended to the end of each Land world's orb list (orb indices are save format: append only)
for (const g of JADE_GRAINS) WORLDS[g.world].orbs.push(g.orb);
applyAct7(WORLDS); /* M7 extras: appended last (append-only indices) */
/* M8: the Sacred Pond Observatory. A new world (nothing renumbered) and one portal appended to the garden's list; it wakes with Rune I (derived) */
WORLDS.observatory = {
  id: 'observatory', name: 'The Observatory', subtitle: 'Sacred Pond observatory · the Orrery hall', sky: 0x040a18,
  planets: [{ id: 'hall', name: 'Orrery Hall', shape: 'sphere', pos: [0, 0, 0], size: 9, theme: 'hub', color: 0x3a5a7a, decor: { flowers: 4 } }],
  spawn: { planet: 0, spot: d(0, 1, 0.45), look: d(0.4, 0.85, -0.3) }, orbs: [], glitches: [], nodes: [], pads: [],
  portals: [{ planet: 0, spot: d(0, -0.1, 1), to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe }],
};
WORLDS.hub.portals.push({ planet: 0, spot: d(-0.42, 0.5, 0.8), to: 'observatory', label: 'Observatory', color: 0x9fd8ff });
/* M16: Infinite Summerland (a new world, nothing renumbered) and its sunlit portal, which appears in the garden once the hidden fifth rune is found */
WORLDS.summerland = SUMMER_WORLD;
WORLDS.hub.portals.push({ planet: 0, spot: d(-0.04, -0.97, -0.22), to: 'summerland', label: 'Infinite Summerland', color: 0xffc94a, showIfFlag: 'fifthRuneFound', sub: 'the fifth rune opened the summer' });
