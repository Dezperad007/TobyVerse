// NB42: intricate modelled bodies for ALL 19 bosses, mini-bosses, minions & attacks.
// Decoration only: each build keeps every original part (same meshes, same order, same materials, same positions),
// so hitboxes, tells, colour swaps, and white hit flashes work identically.
// Parts are merged per colour into plain MeshBasic meshes, so dressRig's toon banding, rim light, outline and white hit flash apply cleanly.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GQ } from './gfx';

type P = [THREE.BufferGeometry, number];
export const bLite = () => GQ.level === 'low';

const clean = (g: THREE.BufferGeometry) => {
  const o = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
  if (!o.attributes.normal) o.computeVertexNormals();
  return o;
};

const MATS = new Map<number, THREE.MeshBasicMaterial>();
export function deco(parts: P[]): THREE.Group {
  const by = new Map<number, THREE.BufferGeometry[]>();
  for (const [g, c] of parts) {
    if (!by.has(c)) by.set(c, []);
    by.get(c)!.push(clean(g));
  }
  const out = new THREE.Group();
  out.userData.deco = true;
  for (const [c, gs] of by) {
    let m = MATS.get(c);
    if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); MATS.set(c, m); }
    out.add(new THREE.Mesh(mergeGeometries(gs), m.clone()));
  }
  return out;
}

const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
const cyl = (a: number, b: number, h: number, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const sph = (r: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const oct = (r: number, d = 0) => new THREE.OctahedronGeometry(r, d);
const tor = (r: number, t: number, rs = 5, ts = 18) => new THREE.TorusGeometry(r, t, rs, ts);
const lathe = (pts: [number, number][], s = 12) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y)), s);

// ---------------- Act I Mini-Bosses & Shadower ----------------

/** Ripple Warden: armored lily-fortress base with radial ribs, bronze rim clasps, samurai-horned obsidian crown */
export function wardenDeco() {
  const lo = bLite();
  const p: P[] = [
    // stepped armor collar around core base
    [cyl(1.15, 1.48, 0.34, lo ? 8 : 12).translate(0, 0.45, 0), 0x252c34],
    [tor(1.18, 0.08, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 0.62, 0), 0x8a6a28],
    // brow visor guard over eye
    [box(1.12, 0.14, 0.24).translate(0, 1.54, 0.58), 0x2a323e],
    [box(0.32, 0.22, 0.16).translate(0, 1.72, 0.55), 0x8a6a28],
    // central crown crest
    [cone(0.24, 0.72, 4).rotateY(Math.PI / 4).translate(0, 2.38, 0), 0x1e252e],
  ];
  // radial armored ribs & bronze clasps around lily pad
  const n = lo ? 6 : 10;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push([box(0.16, 0.24, 0.85).rotateY(-a).translate(Math.cos(a) * 1.45, 0.34, Math.sin(a) * 1.45), 0x2e3844]);
    if (!lo || i % 2 === 0) {
      p.push([box(0.22, 0.28, 0.22).rotateY(-a).translate(Math.cos(a) * 1.84, 0.28, Math.sin(a) * 1.84), 0x8a6a28]);
    }
  }
  // swept samurai horns
  for (const sx of [-1, 1]) {
    p.push([cone(0.12, 0.85, 5).rotateZ(-sx * 0.68).rotateX(-0.18).translate(sx * 0.68, 2.08, 0.1), 0x92742c]);
    p.push([box(0.26, 0.62, 0.42).rotateZ(sx * 0.25).translate(sx * 0.78, 1.12, 0), 0x252c34]);
  }
  return deco(p);
}

/** Mycelium Sentinel: gnarled root buttresses, fluted trunk armor, pleated cap ribs & bioluminescent gill ring */
export function sentinelDeco() {
  const lo = bLite();
  const p: P[] = [
    // trunk bronze-chitin collar & lower root skirt
    [tor(0.62, 0.09, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 1.28, 0), 0x4a3860],
    [tor(0.76, 0.11, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 0.18, 0), 0x221b2c],
    // glowing under-cap gill ring
    [tor(1.16, 0.09, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 1.32, 0), 0x3ad8e8],
    // visor brow cowl
    [box(1.02, 0.14, 0.26).translate(0, 1.22, 0.56), 0x1c1428],
    // spire finial on mushroom cap
    [cone(0.22, 0.68, 5).translate(0, 2.88, 0), 0x2c1e42],
  ];
  // root buttresses & pleated cap ribs
  const rn = lo ? 5 : 8;
  for (let i = 0; i < rn; i++) {
    const a = (i / rn) * Math.PI * 2;
    p.push([cone(0.22, 0.85, 5).rotateZ(0.55).rotateY(a).translate(Math.cos(a) * 0.72, 0.34, Math.sin(a) * 0.72), 0x241d30]);
    p.push([box(0.1, 0.14, 0.82).rotateX(-0.55).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.05, 1.98, Math.sin(a) * 1.05), 0x2d2040]);
  }
  for (const sx of [-1, 1]) {
    p.push([cone(0.1, 0.55, 4).rotateZ(-sx * 0.55).translate(sx * 0.78, 2.38, 0.45), 0xd848b8]);
  }
  return deco(p);
}

/** Forge Warden: riveted anvil flanges, boiler bands, heavy pauldrons, horned furnace-hood & exhaust stacks */
export function forgeDeco() {
  const lo = bLite();
  const p: P[] = [
    // heavy anvil plinth horn & heel flanges
    [cone(0.52, 1.0, 4).rotateZ(Math.PI / 2).translate(1.38, 0.48, 0), 0x2c201c],
    [box(0.55, 0.48, 1.1).translate(-1.26, 0.46, 0), 0x2c201c],
    // glowing molten slag seam around base
    [box(2.3, 0.08, 1.7).translate(0, 0.82, 0), 0xff6a1a],
    // iron boiler bands & chest grate
    [box(1.52, 0.14, 1.32).translate(0, 1.12, 0), 0x4c3a32],
    [box(1.52, 0.14, 1.32).translate(0, 2.08, 0), 0x4c3a32],
    // visor grille brow
    [box(1.1, 0.14, 0.24).translate(0, 2.02, 0.64), 0x4c3a32],
    // peaked hood crest
    [box(0.14, 0.45, 0.95).translate(0, 3.25, 0), 0x4c3a32],
  ];
  for (const sx of [-1, 1]) {
    // heavy iron pauldrons
    p.push([box(0.55, 0.55, 1.15).rotateZ(-sx * 0.22).translate(sx * 0.96, 2.02, 0), 0x3b2a24]);
    p.push([box(0.18, 0.18, 1.2).translate(sx * 1.15, 2.18, 0), 0x8a6a28]);
    // horned hood & twin exhaust chimneys
    p.push([cone(0.12, 0.68, 5).rotateZ(-sx * 0.85).translate(sx * 0.72, 2.86, 0.12), 0xd8c8a8]);
    p.push([cyl(0.16, 0.22, 0.9, lo ? 6 : 8).translate(sx * 0.45, 2.58, -0.72), 0x241a18]);
    p.push([cyl(0.14, 0.14, 0.08, 6).translate(sx * 0.45, 3.05, -0.72), 0xff7824]);
  }
  return deco(p);
}

/** Shadower (and Spoof): oni-mask crown horns, armored gorget, tattered 8-panel obsidian shard-cloak blades */
export function shadowerDeco() {
  const lo = bLite();
  const p: P[] = [
    // horned crown & brow ridge
    [box(0.86, 0.1, 0.22).translate(0, 2.78, 0.4), 0x2e2e3c],
    [cone(0.16, 0.62, 4).rotateY(Math.PI / 4).translate(0, 3.45, 0), 0x1a1a24],
    // stepped gorget collar plates
    [cyl(0.58, 0.86, 0.28, lo ? 6 : 8).translate(0, 1.98, 0), 0x222230],
    [tor(0.86, 0.06, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 1.88, 0), 0xff2bd6],
  ];
  for (const sx of [-1, 1]) {
    // swept oni horns
    p.push([cone(0.11, 0.82, 4).rotateZ(-sx * 0.58).rotateX(-0.25).translate(sx * 0.56, 3.16, 0.08), 0x3c3c4e]);
    // faceted shoulder spikes
    p.push([cone(0.24, 0.68, 4).rotateZ(-sx * 0.95).translate(sx * 0.92, 1.98, 0), 0x181822]);
  }
  // tattered obsidian cloak blades
  const n = lo ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push([cone(0.18, 0.95, 4).rotateX(Math.PI).rotateZ(0.22).rotateY(a).translate(Math.cos(a) * 0.72, 0.58, Math.sin(a) * 0.72), i % 2 ? 0x14141e : 0x2b2b3a]);
  }
  return deco(p);
}

// ---------------- Act II & III Bosses (brand new intricate models!) ----------------

/** Cairnbreaker: stacked chiseled basalt monoliths, bronze waist clamps, stone gauntlets & fracture runes */
export function cairnDeco() {
  const lo = bLite();
  const p: P[] = [
    // heavy stepped plinth feet
    [box(2.05, 0.42, 1.42).translate(0, 0.21, 0), 0x3e3832],
    // bronze waist band & clasp
    [box(1.88, 0.22, 1.28).translate(0, 1.18, 0), 0x7e5e26],
    [oct(0.22, 0).translate(0, 1.18, 0.66), 0x92742c],
    // carved stone brow & crown collar
    [box(1.42, 0.26, 0.98).translate(0, 3.06, 0), 0x4c463e],
    [box(0.88, 0.12, 0.24).translate(0, 2.74, 0.56), 0x36302a],
  ];
  for (const sx of [-1, 1]) {
    // chiseled monolith shoulder slabs & gauntlets
    p.push([box(0.68, 0.78, 0.92).rotateZ(-sx * 0.18).translate(sx * 1.18, 2.48, 0), 0x4e4840]);
    p.push([box(0.56, 1.05, 0.56).translate(sx * 1.24, 1.48, 0.14), 0x3e3832]);
    p.push([box(0.68, 0.56, 0.68).translate(sx * 1.26, 0.78, 0.22), 0x5c544a]);
    // glowing magenta fracture rune slashes
    if (!lo) p.push([box(0.1, 0.65, 0.08).rotateZ(sx * 0.3).translate(sx * 0.46, 1.65, 0.58), 0xff2bd6]);
  }
  return deco(p);
}

/** KiribakoMimic: lacquered treasure-box gold corner brackets, brass lock escutcheon, curled tongue & inner fangs */
export function mimicDeco() {
  const lo = bLite();
  const p: P[] = [
    // heavy wooden base skirt & brass lock plate
    [box(1.66, 0.22, 1.66).translate(0, 0.11, 0), 0x543c24],
    [box(0.46, 0.52, 0.12).translate(0, 0.58, 0.78), 0x8e6e28],
    [box(0.14, 0.22, 0.15).translate(0, 0.56, 0.8), 0x1a120a],
    // menacing curled tongue peeking out
    [tor(0.32, 0.09, 4, lo ? 8 : 14).rotateY(Math.PI / 2).translate(0, 0.94, 0.78), 0xb8244a],
  ];
  // gold corner brackets & side ring handles
  for (const sx of [-1, 1]) {
    for (const sz of [-1, 1]) {
      p.push([box(0.22, 1.24, 0.22).translate(sx * 0.76, 0.62, sz * 0.76), 0x8e6e28]);
    }
    p.push([tor(0.18, 0.045, 4, 10).rotateY(Math.PI / 2).translate(sx * 0.78, 0.64, 0), 0x8e6e28]);
  }
  // lower jaw fangs
  for (let k = 0; k < 4; k++) {
    p.push([cone(0.08, 0.2, 4).translate(-0.45 + k * 0.3, 0.94, 0.72), 0xf8eed8]);
  }
  return deco(p);
}

/** KiribakoMimic hinged lid trim (parented to lid so it opens with the jaw!) */
export function mimicLidDeco() {
  const p: P[] = [
    [box(1.68, 0.08, 1.68).translate(0, 0.14, 0), 0x543c24],
    [box(1.7, 0.28, 0.16).translate(0, 0.02, 0.76), 0x8e6e28],
    [box(1.7, 0.28, 0.16).translate(0, 0.02, -0.76), 0x8e6e28],
  ];
  for (const sx of [-0.55, 0.55]) p.push([box(0.18, 0.3, 1.68).translate(sx, 0.03, 0), 0x8e6e28]);
  return deco(p);
}

/** Windbreaker: sleek swept raptor wing-blades, feathered wingtips, horned crest & segmented bladed tail */
export function windDeco() {
  const lo = bLite();
  const p: P[] = [
    // sculpted raptor fuselage & dorsal crest
    [cone(0.45, 1.85, 6).rotateX(Math.PI / 2).translate(0, 0.68, 0.25), 0x2a1c3c],
    [box(0.12, 0.48, 1.35).translate(0, 0.96, -0.15), 0x523674],
    // horned brow crest over cyan optic
    [box(0.62, 0.12, 0.32).translate(0, 0.94, 0.85), 0x1c122a],
  ];
  for (const sx of [-1, 1]) {
    // layered wing-blade feathers
    const n = lo ? 2 : 4;
    for (let k = 0; k < n; k++) {
      p.push([box(0.85 - k * 0.12, 0.07, 0.32).rotateY(sx * (0.35 + k * 0.12)).translate(sx * (1.2 + k * 0.45), 0.62 + k * 0.04, -0.25 - k * 0.22), k % 2 ? 0x483268 : 0x221632]);
    }
    // swept head horns
    p.push([cone(0.08, 0.56, 4).rotateX(-0.95).rotateZ(-sx * 0.35).translate(sx * 0.32, 1.05, 0.58), 0xd8c8ff]);
  }
  return deco(p);
}

/** RoninEcho: spectral samurai energy mantle collar & twin floating spirit-blade wisps */
export function roninDeco() {
  const lo = bLite();
  const p: P[] = [
    [tor(0.68, 0.08, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 1.48, 0), 0x6a4aff],
    [tor(0.95, 0.05, 4, lo ? 12 : 22).rotateX(0.35).translate(0, 1.85, -0.35), 0x9882ff],
  ];
  for (const sx of [-1, 1]) {
    p.push([cone(0.1, 0.85, 4).rotateZ(sx * 0.25).translate(sx * 0.95, 1.35, -0.15), 0x5ff0ff]);
  }
  return deco(p);
}

/** Tollkeeper: riveted iron toll-fortress armor, pitched pagoda roof, barred visor & spiked wheel hubs */
export function tollkeeperDeco() {
  const lo = bLite();
  const p: P[] = [
    [box(2.15, 0.18, 1.72).translate(0, 2.28, 0), 0x262632],
    [cone(1.42, 0.56, 4).rotateY(Math.PI / 4).translate(0, 2.64, 0), 0x4a3838],
    [box(1.18, 0.74, 0.08).translate(0, 1.7, 0.69), 0x181820],
    [box(1.94, 0.14, 1.54).translate(0, 0.55, 0), 0x525264],
    [box(1.94, 0.14, 1.54).translate(0, 1.25, 0), 0x525264],
    // counterweight box on opposite side of barrier arm
    [box(0.45, 0.45, 0.45).translate(-1.12, 1.9, 0), 0x4a3a24],
  ];
  for (const sx of [-1, 1]) {
    p.push([box(0.18, 2.2, 0.18).translate(sx * 0.92, 1.1, 0.72), 0x262632]);
    if (!lo) p.push([cyl(0.28, 0.28, 0.12, 8).rotateZ(Math.PI / 2).translate(sx * 0.86, 0.15, 0.5), 0x846426]);
  }
  return deco(p);
}

/** Rootkit: gnarled braided bark armor plates, thorny corruption roots & horned heart-wood crown */
export function rootkitDeco() {
  const lo = bLite();
  const p: P[] = [
    [tor(0.88, 0.12, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 0.26, 0), 0x3b2416],
    [box(0.88, 0.12, 0.24).translate(0, 1.42, 0.78), 0x26160e],
  ];
  const n = lo ? 4 : 6;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2 + 0.3;
    p.push([cone(0.16, 0.92, 5).rotateX(-0.35).rotateY(a).translate(Math.cos(a) * 0.48, 1.88, Math.sin(a) * 0.48), k % 2 ? 0x4a2c1c : 0x2a1810]);
    p.push([oct(0.16, 0).translate(Math.cos(a) * 0.86, 1.05, Math.sin(a) * 0.86), 0xff2bd6]);
  }
  return deco(p);
}

/** ScarabQueen: regal gilded bronze-and-obsidian wing-elytra, solar crest, horned mandibles & royal sun-disc crown */
export function scarabDeco() {
  const lo = bLite();
  const p: P[] = [
    // gilded solar crown & head shield
    [cyl(0.45, 0.58, 0.35, 6).translate(0, 0.95, 1.28), 0x3a2810],
    [tor(0.32, 0.06, 4, lo ? 10 : 16).translate(0, 1.48, 1.22), 0x96762c],
    // ornate tail-plate & gold rim around carapace
    [tor(1.18, 0.09, 4, lo ? 12 : 20).rotateX(Math.PI / 2).scale(1, 1, 1.38).translate(0, 0.68, 0), 0x8e6e28],
  ];
  for (const sx of [-1, 1]) {
    // sculpted wing-elytra plates
    p.push([box(0.75, 0.22, 1.95).rotateZ(-sx * 0.35).translate(sx * 0.58, 1.12, -0.1), 0x563c14]);
    p.push([box(0.12, 0.26, 1.85).rotateZ(-sx * 0.35).translate(sx * 0.92, 0.96, -0.1), 0x96762c]);
    // curved serrated mandibles
    p.push([cone(0.14, 0.72, 4).rotateX(Math.PI / 2).rotateY(sx * 0.38).translate(sx * 0.38, 0.84, 1.78), 0x2a1c08]);
  }
  return deco(p);
}

/** ComboCube: ancient jade-and-gold monolith corner brass clamps, beveled face frames & corner runes */
export function cubeDeco() {
  const lo = bLite();
  const p: P[] = [];
  // 8 ornate brass corner brackets
  for (const sx of [-1, 1]) for (const sy of [-1, 1]) for (const sz of [-1, 1]) {
    p.push([box(0.46, 0.46, 0.46).translate(sx * 1.12, sy * 1.12, sz * 1.12), 0x8e6e28]);
  }
  // beveled edge rails
  const rails: [number, number, number, number, number, number][] = [
    [2.52, 0.14, 0.14, 0, 1.22, 1.22], [2.52, 0.14, 0.14, 0, -1.22, 1.22],
    [2.52, 0.14, 0.14, 0, 1.22, -1.22], [2.52, 0.14, 0.14, 0, -1.22, -1.22],
    [0.14, 2.52, 0.14, 1.22, 0, 1.22], [0.14, 2.52, 0.14, -1.22, 0, 1.22],
    [0.14, 2.52, 0.14, 1.22, 0, -1.22], [0.14, 2.52, 0.14, -1.22, 0, -1.22],
  ];
  for (const [w, h, d, x, y, z] of rails) p.push([box(w, h, d).translate(x, y, z), 0x1d4a34]);
  if (!lo) {
    // recessed golden frame around core face
    p.push([box(1.52, 0.14, 0.14).translate(0, 0.72, 1.24), 0x8e6e28], [box(1.52, 0.14, 0.14).translate(0, -0.72, 1.24), 0x8e6e28]);
    p.push([box(0.14, 1.52, 0.14).translate(0.72, 0, 1.24), 0x8e6e28], [box(0.14, 1.52, 0.14).translate(-0.72, 0, 1.24), 0x8e6e28]);
  }
  return deco(p);
}

// ---------------- Upgraded Act III–VI Bosses (existing bossart elevated!) ----------------

/** Counterfeiter / Last Toll mask: pleated kabuki robe, gilt brocade collar, samurai pauldrons, cheek scars & sunburst halo */
export function maskDeco() {
  const lo = bLite();
  const p: P[] = [
    [lathe([[0.86, 0.32], [1.02, 0.12], [1.24, 0.0], [1.14, 0.06]], lo ? 10 : 16), 0x3a2a4a],
    [tor(0.54, 0.1, 5, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 1.98, 0), 0x8e6e28],
    [tor(1.06, 0.06, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 0.28, 0), 0x8e6e28],
  ];
  for (const sx of [-1, 1]) {
    p.push([sph(0.38, 10, 8).scale(1, 0.75, 0.9).translate(sx * 0.62, 1.88, 0), 0x261c32]);
    p.push([box(0.34, 0.12, 0.42).rotateZ(-sx * 0.35).translate(sx * 0.74, 2.02, 0), 0x8e6e28]);
    p.push([cone(0.28, 1.05, 7).translate(sx * 0.88, 1.35, 0.12), 0x3a2a4a]);
    p.push([sph(0.14).translate(sx * 0.92, 0.8, 0.22), 0xe8dcc0]);
    p.push([box(0.06, 0.34, 0.05).rotateZ(sx * 0.3).translate(sx * 0.3, 2.28, 0.43), 0x9a263a]);
  }
  p.push([box(0.78, 0.1, 0.14).translate(0, 2.74, 0.42), 0xd4c4a4], [cone(0.16, 0.38, 6).rotateX(Math.PI).translate(0, 1.8, 0.3), 0xe8dcc0]);
  const rays = lo ? 8 : 12;
  for (let k = 0; k < rays; k++) {
    const a = (k / rays) * Math.PI * 2;
    p.push([cone(0.075, k % 2 ? 0.26 : 0.4, 4).rotateZ(-a).translate(Math.sin(a) * 1.12, 2.45 + Math.cos(a) * 1.12, -0.25), 0x8e6e28]);
  }
  return deco(p);
}

/** Last Toll stage 2 (the toll booth) and stage 3 (the root) */
export function tollDeco() {
  const p: P[] = [
    [box(2.24, 0.18, 1.84).translate(0, 2.3, 0), 0x262632],
    [cone(1.48, 0.62, 4).rotateY(Math.PI / 4).translate(0, 2.68, 0), 0x4e3838],
    [box(1.26, 0.84, 0.06).translate(0, 1.7, 0.69), 0x16161e],
    [cyl(0.12, 0.14, 1.9).translate(1.0, 0.95, 0), 0x3a3a48],
    [box(1.94, 0.14, 1.54).translate(0, 0.65, 0), 0x525264],
  ];
  for (const x of [0.8, 1.4, 2.0]) p.push([box(0.22, 0.18, 0.18).translate(x, 1.9, 0), 0x1a1a1a]);
  for (const sx of [-1, 1]) {
    p.push([box(0.24, 0.12, 0.06).translate(sx * 0.32, 1.15, 0.71), 0xffd23a]);
    for (const sz of [-1, 1]) p.push([cyl(0.22, 0.22, 0.16, 10).rotateX(Math.PI / 2).translate(sx * 0.75, 0.18, sz * 0.72), 0x1a1a22]);
  }
  return deco(p);
}

export function rootDeco() {
  const p: P[] = [];
  for (let k = 0; k < 5; k++) {
    const a = k * 1.3;
    p.push([new THREE.DodecahedronGeometry(0.28, 0).translate(Math.cos(a) * 0.75, 1.0 + Math.sin(k * 2.1) * 0.45, Math.sin(a) * 0.75), 0x3a2418]);
  }
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + 0.4;
    p.push([cone(0.13, 1.15, 5).rotateX(-0.35).rotateY(a).translate(Math.cos(a) * 0.35, 2.05, Math.sin(a) * 0.35), 0x4e2c1c]);
  }
  for (let k = 0; k < 6; k++) {
    const a = (k / 6) * Math.PI * 2 + 0.25;
    p.push([cyl(0.06, 0.14, 1.55, 5).rotateZ(Math.PI / 2).rotateY(-a).translate(Math.cos(a) * 1.25, 0.1, Math.sin(a) * 1.25), 0x3a2418]);
  }
  return deco(p);
}

/** Rimewyrm head: sculpted glacial dragon jaws with ice fangs, swept crystal horns & layered frost-mane */
export function rimeHeadDeco() {
  const lo = bLite();
  const p: P[] = [
    [cone(0.64, 1.75, 6).rotateX(Math.PI / 2).translate(0, 0.6, 0.56), 0x9ec4e8],
    [box(0.84, 0.14, 0.42).translate(0, 1.48, 0.96), 0xd8f0ff],
  ];
  for (const sx of [-1, 1]) {
    // swept crystalline dragon horns
    p.push([cone(0.15, 1.22, 5).rotateX(-1.05).rotateZ(-sx * 0.22).translate(sx * 0.44, 1.82, -0.22), 0xf4fbff]);
    // glacial fangs
    p.push([cone(0.08, 0.36, 4).rotateX(Math.PI).translate(sx * 0.32, 0.88, 1.15), 0xffffff]);
  }
  const frill = lo ? 6 : 9;
  for (let k = 0; k < frill; k++) {
    const a = (k / frill) * Math.PI * 2;
    p.push([cone(0.12, 0.58, 4).rotateZ(-a).translate(Math.sin(a) * 0.98, 1.0 + Math.cos(a) * 0.98, -0.44), k % 2 ? 0x9ec8f0 : 0xdaf2ff]);
  }
  for (const z of [0.55, 0.08, -0.35]) p.push([cone(0.13, 0.6, 4).translate(0, 1.66, z), 0xe6f6ff]);
  return deco(p);
}

/** Shared dorsal ice-crest & overlapping frost-scale plates for every Rimewyrm body segment */
let segG: THREE.BufferGeometry | null = null;
const segM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff });
export function rimeSegDeco(r: number) {
  if (!segG) {
    segG = mergeGeometries([
      clean(cone(0.2, 0.85, 4).translate(0, 0.98, 0)),
      clean(cone(0.12, 0.45, 4).rotateX(-0.4).translate(0, 0.86, -0.38)),
      clean(box(0.1, 0.42, 0.68).rotateZ(0.6).translate(0.72, 0.38, 0)),
      clean(box(0.1, 0.42, 0.68).rotateZ(-0.6).translate(-0.72, 0.38, 0)),
    ]);
  }
  const m = new THREE.Mesh(segG, segM);
  m.scale.setScalar(r / 0.85);
  return m;
}

/** Echo Smith: master-blacksmith construct with riveted leather apron, layered pauldrons, rune-hammer & horned helm */
export function smithDeco() {
  const lo = bLite();
  const p: P[] = [
    [box(1.28, 1.24, 0.12).rotateX(-0.12).translate(0, 0.86, 1.08), 0x6e4c2e],
    [tor(1.08, 0.09, 5, lo ? 16 : 24).rotateX(Math.PI / 2).translate(0, 1.0, 0), 0x261810],
    [box(0.3, 0.24, 0.12).translate(0, 1.0, 1.13), 0x8e6e28],
    [cyl(0.08, 0.08, 1.25).translate(1.0, 1.18, 0), 0x6e4c2e],
    [box(0.58, 0.12, 1.28).translate(1.0, 1.9, 0), 0x8e6e28],
    [new THREE.SphereGeometry(0.52, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 2.26, 0), 0x4c3c36],
    [box(0.12, 0.26, 0.76).translate(0, 2.78, 0), 0x261810],
    [cyl(0.24, 0.3, 0.86).translate(0, 1.92, -0.76), 0x261c1c],
    [cyl(0.22, 0.22, 0.1, 8).translate(0, 2.38, -0.76), 0xff6a1a],
  ];
  for (const sx of [-1, 1]) {
    p.push([sph(0.45, 10, 8).scale(1, 0.72, 1).translate(sx * 0.98, 1.72, 0), 0x4c3c36]);
    p.push([tor(0.4, 0.05, 4, 12).rotateX(Math.PI / 2).translate(sx * 0.98, 1.56, 0), 0x8e6e28]);
    p.push([cyl(0.19, 0.23, 0.92).translate(sx * 1.14, 1.2, 0.08), 0x3a2a24]);
    p.push([sph(0.22).translate(sx * 1.14, 0.72, 0.1), 0x8e6e5c]);
    p.push([cone(0.1, 0.58, 5).rotateZ(-sx * 1.0).translate(sx * 0.58, 2.58, 0), 0xf0e4c8]);
  }
  return deco(p);
}

/** Epoch Eater: eldritch chronos-beast with serrated bone jaws, twin brass astrolabe clockwork rings & clawed legs */
export function eaterDeco() {
  const lo = bLite();
  const p: P[] = [];
  for (let k = 0; k < 9; k++) {
    const a = (k / 9) * Math.PI * 2;
    p.push([cone(0.1, 0.4, 4).rotateZ(Math.PI / 2 - a + Math.PI).translate(Math.cos(a) * 0.74, 1.3 + Math.sin(a) * 0.74, 0.74), 0xf4ead0]);
  }
  p.push(
    [tor(1.56, 0.06, 4, lo ? 24 : 40).rotateX(Math.PI / 2 + 0.35).translate(0, 1.3, 0), 0x8e84a8],
    [tor(1.74, 0.048, 4, lo ? 24 : 40).rotateX(Math.PI / 2 - 0.5).rotateY(0.8).translate(0, 1.3, 0), 0x8e6e28]
  );
  const ticks = lo ? 8 : 12;
  for (let k = 0; k < ticks; k++) {
    const a = (k / ticks) * Math.PI * 2;
    const v = new THREE.Vector3(Math.cos(a) * 1.56, 0, Math.sin(a) * 1.56).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.35);
    p.push([box(0.09, 0.24, 0.09).translate(v.x, 1.3 + v.y, v.z), 0xd8d0e8]);
  }
  for (let k = 0; k < 3; k++) {
    const a = (k / 3) * Math.PI * 2 + 0.5;
    p.push([cone(0.32, 0.65, 5).rotateX(Math.PI).translate(Math.cos(a) * 0.72, 0.32, Math.sin(a) * 0.72), 0x1a1a2a]);
    p.push([cone(0.14, 0.68, 4).rotateX(Math.sin(a) * 0.4).rotateZ(-Math.cos(a) * 0.4).translate(Math.cos(a) * 0.36, 2.34, Math.sin(a) * 0.36), 0x484860]);
  }
  return deco(p);
}

/** Anti-Spiral: layered spiked polyhedral dark-matter star & tethered void-crystal satellites */
export function antiDeco() {
  const p: P[] = [];
  const dirs = new THREE.IcosahedronGeometry(1, 0).getAttribute('position');
  const seen: string[] = [];
  for (let i = 0; i < dirs.count; i++) {
    const v = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize();
    const key = v.toArray().map(x => x.toFixed(2)).join();
    if (seen.includes(key)) continue;
    seen.push(key);
    const c = cone(0.1, 0.52, 4);
    c.translate(0, 0.58, 0);
    c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v));
    p.push([c, 0x2e2e66]);
  }
  p.push([oct(0.16, 0).translate(1.32, 0, 0), 0xd0d0ff], [oct(0.14, 0).translate(-0.98, 0.32, 0.62), 0xd0d0ff], [oct(0.12, 0).translate(0.2, -0.9, -0.85), 0x7fe3ff]);
  return deco(p);
}

/** Dimmer: deep pointed cowl, tattered shadow-cloak hem, ornate shoulder mantle & caged dead-ember lantern */
export function dimmerDeco() {
  const lo = bLite();
  const p: P[] = [
    [cone(0.58, 1.08, lo ? 7 : 10).translate(0, 2.78, -0.12), 0x120618],
    [tor(0.64, 0.11, 5, lo ? 12 : 18).rotateX(Math.PI / 2).translate(0, 2.06, 0), 0x36204a],
  ];
  const hem = lo ? 6 : 9;
  for (let k = 0; k < hem; k++) {
    const a = (k / hem) * Math.PI * 2;
    p.push([cone(0.19, 0.48, 4).rotateX(Math.PI).translate(Math.cos(a) * 0.96, 0.12, Math.sin(a) * 0.96), 0x1c0a2e]);
  }
  for (const sx of [-1, 1]) p.push([cone(0.25, 1.05, 7).translate(sx * 0.74, 1.56, 0.2), 0x281236]);
  p.push(
    [cyl(0.02, 0.02, 0.42, 4).translate(-0.75, 0.86, 0.3), 0x4a385c],
    [box(0.28, 0.36, 0.28).translate(-0.75, 0.5, 0.3), 0x4a385c],
    [oct(0.14, 0).translate(-0.75, 0.5, 0.3), 0x7a5a42]
  );
  return deco(p);
}

// ---------------- Shared Minions & Boss Projectiles ----------------

let _boltGeo: THREE.BufferGeometry | null = null;
/** Faceted crystal-dart boss bolt (shared geometry, 1 draw call) */
export function bossBoltGeo(): THREE.BufferGeometry {
  if (!_boltGeo) {
    _boltGeo = mergeGeometries([
      clean(oct(0.3, 0).scale(0.85, 0.85, 1.45)),
      clean(tor(0.32, 0.045, 4, 10)),
    ]);
  }
  return _boltGeo;
}

/** Sentinel spore minion: faceted mini-mushroom-crystal crawler (1 draw call instead of 5 boxes!) */
export function buildSporeMinion(): THREE.Group {
  return deco([
    [cyl(0.18, 0.26, 0.42, 6).translate(0, 0.2, 0), 0x261e34],
    [new THREE.SphereGeometry(0.46, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 0.36, 0), 0x160e24],
    [tor(0.44, 0.05, 4, 10).rotateX(Math.PI / 2).translate(0, 0.36, 0), 0xff2bd6],
    [oct(0.14, 0).translate(0, 0.84, 0), 0x2bf0ff],
  ]);
}
