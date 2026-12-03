import type { PlanetDef, Spot } from './planets';

export interface OrbDef { planet: number; spot: Spot; kind: 'spore' | 'key'; hidden?: boolean /* cipher spore: only Spiral Decode reveals it */ }
export interface PadDef { planet: number; spot: Spot; kind: 'launch' | 'bounce'; power?: number; needs?: string /* planet id that must be restored */; target?: number /* planet index the launch aims at */; hidden?: boolean }
export interface GlitchDef { planet: number; path: 'orbit' | 'ring'; a?: [number, number, number]; b?: [number, number, number]; th: number; sp: number; hp?: number; shadow?: boolean; shield?: boolean }
export interface NodeDef { planet: number; spot: Spot; planetId: string; hits: number; firewall?: boolean; mode?: 'spin' | 'patience'; still?: number }
export interface HazardDef { planet: number; spot: Spot; r: number; period: number; phase: number }
export interface PortalDef { planet: number; spot: Spot; to: string; label: string; color: number }
export interface WorldDef {
  id: string; name: string; subtitle: string; sky: number; keyName?: string; requires?: string; needsDecode?: boolean; soon?: boolean;
  planets: PlanetDef[]; spawn: { planet: number; spot: Spot; look?: Spot };
  orbs: OrbDef[]; pads: PadDef[]; glitches: GlitchDef[]; nodes: NodeDef[]; portals: PortalDef[]; hazards?: HazardDef[];
  enterScript?: string; keyScript?: string; keyJournal?: string; enterJournal?: string[];
  landTx?: Record<number, string>;   // sat0 transmission key when first landing on planet index
}
export interface GateDef { world: string; name: string; short: string }
export const GATES: GateDef[] = [
  { world: 'pond', name: 'Gate of the Pond', short: 'Pond' },
  { world: 'sporegrove', name: 'Gate of the Sporegrove', short: 'Sporegrove' },
  { world: 'emberreach', name: 'Gate of Emberreach', short: 'Emberreach' },
];
const d = (x: number, y: number, z: number): Spot => ({ dir: [x, y, z] });
const back: PortalDef = { planet: 0, spot: d(0, 0.2, -1), to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe };

export const WORLDS: Record<string, WorldDef> = {
  hub: {
    id: 'hub', name: 'Still-Water Garden', subtitle: 'Sacred Pond observatory', sky: 0x06142a,
    planets: [{ id: 'garden', name: 'Still-Water Garden', shape: 'sphere', pos: [0, 0, 0], size: 13, theme: 'hub', color: 0x2f86b8, decor: { pads: 14, flowers: 6 } }],
    spawn: { planet: 0, spot: d(0, 0.45, 1), look: d(0, 0.85, 0.7) },
    orbs: [], pads: [], glitches: [], nodes: [],
    portals: [
      { planet: 0, spot: d(1, 0.45, 0.35), to: 'pond', label: 'World 1 · The Pond', color: 0x4fb4fe },
      { planet: 0, spot: d(-1, 0.45, 0.35), to: 'sporegrove', label: 'World 2 · Sporegrove', color: 0xb07cff },
      { planet: 0, spot: d(-0.4, 0.15, -1), to: 'emberreach', label: 'World 3 · Emberreach', color: 0xff7a3a },
    ],
  },
  pond: {
    id: 'pond', name: 'The Pond', subtitle: 'World 1 · lily-pad planets', sky: 0x0a0818, keyName: 'Gate Key',
    planets: [
      { id: 'pond', name: 'Pond Planet', shape: 'sphere', pos: [0, 0, 0], size: 12, theme: 'pond', color: 0x2f8f9a, decor: { pads: 16, flowers: 5 } },
      { id: 'moon', name: 'Lily Moon', shape: 'sphere', pos: [28, 0, 0], size: 5, theme: 'pond', color: 0x3a9a6a, decor: { pads: 6, flowers: 3 } },
    ],
    spawn: { planet: 0, spot: d(0, 12, 6), look: d(1, 0, 0.18) },
    orbs: [
      ...[[0, 1, 0.35], [0.7, 0.7, 0.2], [-0.7, 0.7, 0.1], [0.1, 0.5, -1], [-0.8, 0.2, -0.7], [0.9, -0.1, -0.6], [-1, -0.2, 0.3], [0.2, -1, 0.1], [0.6, 0.3, 0.9], [-0.4, 0.4, 1]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 1, spot: d(0, 1, 0), kind: 'spore' }, { planet: 1, spot: d(-0.8, 0.6, 0.3), kind: 'spore' },
      { planet: 1, spot: d(0.2, 0.3, -1), kind: 'key' },
    ],
    pads: [{ planet: 0, spot: d(1, 0, 0.18), kind: 'launch', target: 1 }, { planet: 1, spot: d(-0.8, 0.1, -0.7), kind: 'launch', target: 0 }],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.35 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 1.5, sp: -0.3 },
      { planet: 1, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 0, sp: 0.6 },
    ],
    nodes: [], portals: [{ ...back, spot: d(-0.3, 0.1, 1) }],
    enterScript: 'pondEnter', keyScript: 'pondKey', keyJournal: 'gatekey',
  },
  sporegrove: {
    id: 'sporegrove', name: 'Sporegrove', subtitle: 'World 2 · mushroom galaxy', sky: 0x0b0a1e, keyName: 'Ancient Rune', requires: 'pond',
    planets: [
      { id: 'hollow', name: 'Spore Hollow', shape: 'sphere', pos: [0, 0, 0], size: 10, theme: 'spore', color: 0x6b4fb0, decor: { mushrooms: 14 } },
      { id: 'cube', name: 'Capstone Cube', shape: 'cube', pos: [26, 0, 0], size: 6, round: 2.2, theme: 'spore', color: 0x2f9d78, hacked: true, decor: { mushrooms: 8 } },
      { id: 'ring', name: 'Mycelium Ring', shape: 'torus', pos: [26, 0, 28], size: 9, tube: 3.5, theme: 'spore', color: 0xc07a3c, decor: { mushrooms: 6 } },
    ],
    spawn: { planet: 0, spot: d(-0.3, 1, 0.5), look: d(1, 0, 0) },
    orbs: [
      ...[[0, 1, 0.6], [0.5, 0.8, -0.4], [-0.7, 0.5, 0.2], [0.2, -0.2, -1], [-0.3, -0.9, 0.3], [0.8, -0.5, 0.4]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 1, spot: d(0.3, 1, 0.6), kind: 'spore' }, { planet: 1, spot: d(-0.3, 1, -0.6), kind: 'spore' }, { planet: 1, spot: d(0.1, 0.4, 1), kind: 'spore' },
      { planet: 2, spot: { a: -Math.PI / 4, b: Math.PI / 2 }, kind: 'spore' }, { planet: 2, spot: { a: Math.PI / 3, b: Math.PI / 2 }, kind: 'spore' },
      { planet: 2, spot: { a: Math.PI / 2, b: Math.PI / 2 }, kind: 'key' },
      { planet: 0, spot: d(-0.9, -0.3, -0.6), kind: 'spore', hidden: true }, { planet: 2, spot: { a: Math.PI, b: -Math.PI / 2 }, kind: 'spore', hidden: true },
    ],
    pads: [
      { planet: 0, spot: d(1, 0, 0), kind: 'launch', target: 1 },
      { planet: 1, spot: d(0, 0, 1), kind: 'launch', needs: 'cube', target: 2 },
      { planet: 1, spot: d(-1, 0.55, 0), kind: 'launch', target: 0 },
      { planet: 2, spot: { a: -Math.PI / 2, b: 0.6 }, kind: 'launch', target: 1 },
      { planet: 0, spot: d(-0.2, 0.9, -0.5), kind: 'bounce', power: 15 },
      { planet: 0, spot: d(0.6, 0.6, 0.7), kind: 'bounce', power: 15 },
    ],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.4 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 2, sp: -0.35 },
      { planet: 1, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 1, sp: 0.55, hp: 2, shadow: true, shield: true },
      { planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 1, 0], th: 3, sp: -0.5, hp: 2, shadow: true, shield: true },
      { planet: 2, path: 'ring', th: 0, sp: 0.35 },
    ],
    nodes: [{ planet: 1, planetId: 'cube', spot: d(0, 1, 0), hits: 3, firewall: true }],
    portals: [{ ...back, spot: d(0.3, -1, -0.4) }],
    needsDecode: true, enterScript: 'sporeEnter', enterJournal: ['shadower', 'careful'], keyJournal: 'rune2', landTx: { 1: 'cubeLand' },
  },
  emberreach: {
    id: 'emberreach', name: 'Emberreach', subtitle: 'World 3 · the quiet forge', sky: 0x1a0805, keyName: 'Ember Rune', requires: 'sporegrove', needsDecode: true,
    planets: [
      { id: 'ash', name: 'Ash Shore', shape: 'sphere', pos: [0, 0, 0], size: 10, theme: 'ember', color: 0x5a3a33, decor: { rocks: 12 } },
      { id: 'forge', name: 'Quiet Forge', shape: 'cylinder', pos: [0, 25, 0], size: 6.5, height: 5, round: 1.8, theme: 'ember', color: 0x9a5a32, hacked: true, decor: { rocks: 5 } },
      { id: 'crown', name: 'Ember Crown', shape: 'sphere', pos: [20, 25, 0], size: 4.5, theme: 'ember', color: 0x7a3a2a, decor: { rocks: 4 } },
    ],
    spawn: { planet: 0, spot: d(0, 0.3, 1), look: d(0, 1, 0.3) },
    orbs: [
      ...[[1, 0.3, 0.2], [-1, 0.3, 0.2], [0.3, -0.5, 1], [-0.5, -0.6, -0.8], [0.6, 0.5, -0.7]].map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), kind: 'spore' as const })),
      { planet: 0, spot: d(0.2, -1, 0.1), kind: 'spore', hidden: true },
      { planet: 1, spot: d(0, 0, 1), kind: 'spore' }, { planet: 1, spot: d(-1, 0, 0), kind: 'spore' }, { planet: 1, spot: d(0, -0.6, -1), kind: 'spore', hidden: true },
      { planet: 2, spot: d(0, 1, 0), kind: 'spore' }, { planet: 2, spot: d(0, -1, 0), kind: 'spore' },
      { planet: 2, spot: d(1, 0.2, 0), kind: 'key' },
    ],
    pads: [
      { planet: 0, spot: d(0, 1, 0), kind: 'launch', target: 1 },
      { planet: 1, spot: d(1, -0.5, 0), kind: 'launch', target: 2, needs: 'forge', hidden: true },
      { planet: 1, spot: d(-0.3, -1, 0.7), kind: 'launch', target: 0 },
      { planet: 2, spot: d(-0.6, -1, 0), kind: 'launch', target: 0 },
    ],
    hazards: [
      ...[[0.45, 0.85, 0.35, 0], [-0.45, 0.85, 0.2, 1.3], [0.1, 0.85, -0.5, 2.6], [0.9, 0.1, 0.5, 0.7], [-0.8, 0, -0.6, 2.0], [0.7, -0.3, -0.6, 3.1]]
        .map(v => ({ planet: 0, spot: d(v[0], v[1], v[2]), r: 1.7, period: 4, phase: v[3] })),
      { planet: 2, spot: d(0, 1, 0.6), r: 1.2, period: 3.4, phase: 0.5 }, { planet: 2, spot: d(0.3, -0.6, 0.8), r: 1.2, period: 3.4, phase: 2.2 },
    ],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0.5, sp: 0.4 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 2, sp: -0.32 },
      { planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 0, 1], th: 0, sp: 0.5, hp: 2, shadow: true, shield: true },
      { planet: 1, path: 'orbit', a: [0, 1, 0], b: [0, 0, 1], th: 2, sp: -0.4, hp: 2, shadow: true, shield: true },
    ],
    nodes: [{ planet: 1, planetId: 'forge', spot: d(0, 1, 0), hits: 1, firewall: true, mode: 'patience', still: 2.5 }],
    portals: [{ ...back, spot: d(0, -1, 0.35) }],
    enterScript: 'emberEnter', enterJournal: ['forge', 'leaf'], keyScript: 'emberRune', keyJournal: 'rune3', landTx: { 1: 'forgeLand' },
  },
};
