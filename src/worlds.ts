import type { PlanetDef, Spot } from './planets';

export interface OrbDef { planet: number; spot: Spot; kind: 'spore' | 'key' }
export interface PadDef { planet: number; spot: Spot; kind: 'launch' | 'bounce'; power?: number; needs?: string /* planet id that must be restored */ }
export interface GlitchDef { planet: number; path: 'orbit' | 'ring'; a?: [number, number, number]; b?: [number, number, number]; th: number; sp: number; hp?: number; shadow?: boolean }
export interface NodeDef { planet: number; spot: Spot; planetId: string; hits: number }
export interface PortalDef { planet: number; spot: Spot; to: string; label: string; color: number }
export interface WorldDef {
  id: string; name: string; subtitle: string; sky: number; keyName?: string; requires?: string; soon?: boolean;
  planets: PlanetDef[]; spawn: { planet: number; spot: Spot; look?: Spot };
  orbs: OrbDef[]; pads: PadDef[]; glitches: GlitchDef[]; nodes: NodeDef[]; portals: PortalDef[];
  intro?: { who: string; note: string; text: string; hint: string };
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
    pads: [{ planet: 0, spot: d(1, 0, 0.18), kind: 'launch' }, { planet: 1, spot: d(-0.8, 0.1, -0.7), kind: 'launch' }],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.35 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 1.5, sp: -0.3 },
      { planet: 1, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 0, sp: 0.6 },
    ],
    nodes: [], portals: [{ ...back, spot: d(-0.3, 0.1, 1) }],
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
    ],
    pads: [
      { planet: 0, spot: d(1, 0, 0), kind: 'launch' },
      { planet: 1, spot: d(0, 0, 1), kind: 'launch', needs: 'cube' },
      { planet: 1, spot: d(-1, 0.55, 0), kind: 'launch' },
      { planet: 2, spot: { a: -Math.PI / 2, b: 0.6 }, kind: 'launch' },
      { planet: 0, spot: d(-0.2, 0.9, -0.5), kind: 'bounce', power: 15 },
      { planet: 0, spot: d(0.6, 0.6, 0.7), kind: 'bounce', power: 15 },
    ],
    glitches: [
      { planet: 0, path: 'orbit', a: [0, 0, 1], b: [1, 0, 0], th: 0, sp: 0.4 },
      { planet: 0, path: 'orbit', a: [0, 1, 0], b: [-1, 0, 0], th: 2, sp: -0.35 },
      { planet: 1, path: 'orbit', a: [0, 0, 1], b: [0, 1, 0], th: 1, sp: 0.55, hp: 2, shadow: true },
      { planet: 1, path: 'orbit', a: [1, 0, 0], b: [0, 1, 0], th: 3, sp: -0.5, hp: 2, shadow: true },
      { planet: 2, path: 'ring', th: 0, sp: 0.35 },
    ],
    nodes: [{ planet: 1, planetId: 'cube', spot: d(0, 1, 0), hits: 3 }],
    portals: [{ ...back, spot: d(0.3, -1, -0.4) }],
    intro: {
      who: 'SHADOWER', note: 'fiction — original writing for this fan game, not official Tobyworld lore',
      text: '“Still counting stones, little frog? The Sporegrove already hums to my signal. I tuned its roots myself — shadow runs faster than patience. By the time you reach the Gates, I will have sold them the keys. Catch me if your spiral can.”',
      hint: 'Land on the Capstone Cube, find the glowing hack node and SPIN it to hack back the shadow.',
    },
  },
  emberreach: {
    id: 'emberreach', name: 'Emberreach', subtitle: 'World 3 · coming soon', sky: 0x1a0805, soon: true, requires: 'sporegrove',
    planets: [], spawn: { planet: 0, spot: d(0, 1, 0) }, orbs: [], pads: [], glitches: [], nodes: [], portals: [],
  },
};
