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

/** Translucent additive energy mesh for High/Medium plasma rings, halos, and lotus mist (skipped on Low) */
function auraMesh(g: THREE.BufferGeometry, color: number, opacity = 0.28): THREE.Mesh {
  const m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({
    color, transparent: true, opacity, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide
  }));
  m.userData.noOutline = true;
  return m;
}

/** Build a sculpted tapered petal/blade geometry for lotus petals, wings & dorsal fins */
function petalGeo(len: number, wid: number, thick = 0.08, curve = 0.35): THREE.BufferGeometry {
  const g = new THREE.ConeGeometry(wid * 0.5, len, 4);
  g.scale(1, 1, thick / Math.max(0.01, wid * 0.5));
  g.translate(0, len * 0.5, 0);
  const pos = g.attributes.position;
  for (let i = 0; i < pos.count; i++) {
    const y = pos.getY(i) / Math.max(1e-4, len);
    pos.setZ(i, pos.getZ(i) + Math.sin(y * Math.PI) * curve * len * 0.35);
  }
  g.computeVertexNormals();
  return g;
}

export interface BossAnimParts {
  petals?: THREE.Object3D;
  ringA?: THREE.Object3D;
  ringB?: THREE.Object3D;
  core?: THREE.Object3D;
  flames?: THREE.Object3D;
  crown?: THREE.Object3D;
  aura?: THREE.Object3D;
  breath?: THREE.Object3D;
  ringASpeed?: number;
  ringBSpeed?: number;
}

function attachAnim(host: THREE.Group, anim: BossAnimParts): THREE.Group {
  host.userData.bossAnim = anim;
  return host;
}

/** NB57: continuous bespoke idle + combat animation for upgraded Wave-2-inspired boss rigs */
export function animateBossDeco(root: THREE.Object3D, t: number, active = false, telegraph = false) {
  const boost = telegraph ? 2.4 : active ? 1.45 : 1.0;
  root.traverse(o => {
    const a = o.userData?.bossAnim as BossAnimParts | undefined;
    if (!a) return;
    if (a.petals) {
      const pulse = 1 + Math.sin(t * (active ? 3.2 : 1.9)) * (telegraph ? 0.11 : 0.055);
      a.petals.scale.set(pulse, 1 + Math.sin(t * 1.9 + 0.7) * 0.06, pulse);
      a.petals.rotation.y = Math.sin(t * 0.65) * 0.16;
    }
    if (a.ringA) {
      a.ringA.rotation.y = t * (a.ringASpeed ?? 1.15) * boost;
      a.ringA.rotation.z = Math.sin(t * 1.3) * 0.12;
    }
    if (a.ringB) {
      a.ringB.rotation.y = -t * (a.ringBSpeed ?? 1.55) * boost;
      a.ringB.rotation.x = Math.cos(t * 1.1) * 0.16;
    }
    if (a.core) {
      const s = 1 + Math.sin(t * (telegraph ? 9 : 3.6)) * (telegraph ? 0.18 : 0.1);
      a.core.scale.setScalar(s);
      a.core.rotation.y = t * 1.6 * boost;
    }
    if (a.flames) {
      const f = 1 + Math.sin(t * 14) * 0.14 + Math.cos(t * 23) * 0.08;
      a.flames.scale.set(1, f * (telegraph ? 1.35 : 1), 1);
    }
    if (a.crown) {
      a.crown.position.y = Math.sin(t * 2.4) * 0.14;
      a.crown.rotation.y = t * 0.65 * boost;
    }
    if (a.aura) {
      const s = 1 + Math.sin(t * 2.8) * 0.07;
      a.aura.scale.setScalar(s);
    }
    if (a.breath) {
      const b = 1 + Math.sin(t * 4.2) * 0.14;
      a.breath.scale.set(1, 1, b);
    }
  });
}

// ---------------- Act I Mini-Bosses & Shadower ----------------

/** NB57 Ripple Warden: Wave-2-inspired obsidian armored sentinel rising from layered iridescent unfurling lotus petals */
export function wardenDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  // Sculpted obsidian sentinel torso, horned crescent samurai crown, luminous cyan-emerald core & gilded trim
  const p: P[] = [
    // Stepped obsidian & gold plinth collar
    [cyl(1.16, 1.56, 0.36, lo ? 8 : 14).translate(0, 0.46, 0), 0x161a24],
    [tor(1.22, 0.09, 5, lo ? 12 : 24).rotateX(Math.PI / 2).translate(0, 0.66, 0), 0xd4a43a],
    // Sculpted obsidian sentinel chest & pauldrons rising above the core
    [cyl(0.64, 0.92, 0.95, lo ? 6 : 10).translate(0, 1.25, 0), 0x0d121c],
    [cone(0.54, 0.85, lo ? 6 : 8).rotateY(Math.PI / 4).translate(0, 2.28, 0), 0x111520],
    // Brow visor & golden forehead diadem
    [box(1.14, 0.15, 0.3).translate(0, 1.62, 0.58), 0x1d2432],
    [oct(0.18, 0).scale(0.8, 1.35, 0.6).translate(0, 1.88, 0.64), 0x2bf0ff],
    [box(0.38, 0.24, 0.18).translate(0, 1.76, 0.56), 0xd4a43a],
    // Luminous emerald-cyan chest core jewel
    [oct(0.32, 0).scale(0.95, 1.25, 0.55).translate(0, 1.18, 0.68), 0x36f4c8],
    // Tall central obsidian spire crest
    [cone(0.22, 0.96, 4).rotateY(Math.PI / 4).translate(0, 2.86, -0.04), 0x141824],
  ];
  for (const sx of [-1, 1]) {
    // Swept dramatic Wave-2 crescent horns (obsidian + gold edge)
    p.push([cone(0.14, 1.45, 5).rotateZ(-sx * 0.52).rotateX(-0.14).translate(sx * 0.66, 2.52, 0.06), 0xd8aa3e]);
    p.push([cone(0.1, 1.15, 4).rotateZ(-sx * 0.82).rotateX(-0.18).translate(sx * 0.96, 2.24, 0.02), 0x1a202e]);
    // Sculpted layered obsidian shoulder pauldrons with cyan rim trim
    p.push([box(0.42, 0.68, 0.58).rotateZ(sx * 0.32).translate(sx * 0.92, 1.36, 0), 0x181e2c]);
    p.push([box(0.46, 0.1, 0.62).rotateZ(sx * 0.32).translate(sx * 0.96, 1.66, 0), 0x2bf0ff]);
  }
  root.add(deco(p));

  // Animated unfurling iridescent lotus-petal bloom (cyan / magenta / violet / gold)
  const petalParts: P[] = [];
  const pn = lo ? 6 : 12;
  for (let i = 0; i < pn; i++) {
    const a = (i / pn) * Math.PI * 2;
    // Outer sweeping obsidian-violet lotus blade fanned radially outward
    const outer = petalGeo(lo ? 1.85 : 2.45, 0.78, 0.12, 0.45);
    outer.rotateZ(-1.24).rotateY(-a).translate(Math.cos(a) * 1.12, 0.44, Math.sin(a) * 1.12);
    petalParts.push([outer, i % 2 === 0 ? 0x1a1632 : 0x241c44]);
    // Glowing iridescent cyan/magenta inner petal rib fanned radially outward
    const inner = petalGeo(lo ? 1.48 : 2.0, 0.34, 0.08, 0.38);
    inner.rotateZ(-1.12).rotateY(-a).translate(Math.cos(a) * 1.16, 0.54, Math.sin(a) * 1.16);
    petalParts.push([inner, i % 2 === 0 ? 0x2bf0ff : 0xff38c8]);
    if (!lo) {
      // Upper gilded/emerald inner lotus crown petals
      const a2 = a + Math.PI / pn;
      const up = petalGeo(1.22, 0.38, 0.07, 0.3);
      up.rotateZ(-0.74).rotateY(-a2).translate(Math.cos(a2) * 0.98, 0.64, Math.sin(a2) * 0.98);
      petalParts.push([up, i % 3 === 0 ? 0xf5c84a : 0x36f4c8]);
    }
  }
  const petals = deco(petalParts);
  root.add(petals);

  // Animated concentric emerald-cyan water-light ripple rings around the base
  const ringParts: P[] = [
    [tor(2.15, 0.065, 4, lo ? 16 : 32).rotateX(Math.PI / 2).translate(0, 0.18, 0), 0x36f4c8],
  ];
  if (!lo) {
    ringParts.push([tor(2.72, 0.05, 4, 32).rotateX(Math.PI / 2).translate(0, 0.1, 0), 0x2bf0ff]);
  }
  const ringA = deco(ringParts);
  root.add(ringA);

  let aura: THREE.Object3D | undefined;
  if (!lo) {
    aura = auraMesh(new THREE.RingGeometry(1.4, 3.1, 28).rotateX(-Math.PI / 2).translate(0, 0.08, 0), 0x36f4c8, 0.22);
    root.add(aura);
  }
  return attachAnim(root, { petals, ringA, aura, ringASpeed: 0.75 });
}

/** NB58 Mycelium Sentinel: sculpted obsidian-plum fungal dome, crisp bioluminescent cyan/magenta gills, glowing eye sigil & orbiting spore tendrils */
export function sentinelDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  const p: P[] = [
    // Deep sculpted obsidian-plum outer mushroom dome (high contrast, never washes out in bloom!)
    [new THREE.SphereGeometry(1.72, lo ? 10 : 18, lo ? 6 : 10, 0, Math.PI * 2, 0, Math.PI * 0.52).scale(1.06, 0.90, 1.06).translate(0, 1.38, 0), 0x220c28],
    // Secondary dark-obsidian armored crown tier
    [new THREE.SphereGeometry(1.18, lo ? 8 : 14, lo ? 5 : 8, 0, Math.PI * 2, 0, Math.PI * 0.45).translate(0, 2.02, 0), 0x16081c],
    // Crisp glowing magenta cap edge trim & glowing jade-cyan under-cap gill ring
    [tor(1.72, 0.075, 5, lo ? 14 : 28).rotateX(Math.PI / 2).translate(0, 1.40, 0), 0xff36b0],
    [tor(1.26, 0.08, 4, lo ? 12 : 24).rotateX(Math.PI / 2).translate(0, 1.28, 0), 0x32f4c8],
    // Dark obsidian trunk collar & root armor
    [tor(0.70, 0.11, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 1.18, 0), 0x28183e],
    [tor(0.88, 0.12, 4, lo ? 10 : 18).rotateX(Math.PI / 2).translate(0, 0.18, 0), 0x181026],
    // Recessed obsidian brow visor + piercing glowing cyan forehead sigil
    [box(1.10, 0.18, 0.30).translate(0, 1.24, 0.58), 0x10081a],
    [oct(0.20, 0).scale(0.85, 1.35, 0.65).translate(0, 1.62, 1.45), 0x36f4ff],
    // Obsidian-magenta apex spire crystal
    [cone(0.22, 0.72, 5).translate(0, 3.04, 0), 0x180a22],
    [oct(0.20, 0).scale(0.8, 1.4, 0.8).translate(0, 3.42, 0), 0xff48d8],
  ];
  const rn = lo ? 5 : 8;
  for (let i = 0; i < rn; i++) {
    const a = (i / rn) * Math.PI * 2;
    // Sculpted gnarled dark-obsidian root buttresses
    p.push([cone(0.26, 1.05, 5).rotateZ(0.58).rotateY(a).translate(Math.cos(a) * 0.80, 0.38, Math.sin(a) * 0.80), 0x1a1028]);
    // Raised pleated obsidian ribs across the cap + crisp bioluminescent spots
    p.push([box(0.11, 0.14, 0.96).rotateX(-0.52).rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.18, 2.02, Math.sin(a) * 1.18), 0x14081c]);
    p.push([oct(0.14, 0).translate(Math.cos(a + 0.35) * 1.42, 1.88, Math.sin(a + 0.35) * 1.42), i % 2 === 0 ? 0xff44c8 : 0x36f4c8]);
  }
  root.add(deco(p));

  // Animated orbiting spore ring + floating glowing jade & magenta spore motes
  const ringParts: P[] = [
    [tor(2.18, 0.045, 4, lo ? 14 : 28).rotateX(Math.PI / 2 + 0.28).translate(0, 1.62, 0), 0xff44cc],
  ];
  const mn = lo ? 4 : 8;
  for (let i = 0; i < mn; i++) {
    const a = (i / mn) * Math.PI * 2;
    ringParts.push([oct(0.13, 0).translate(Math.cos(a) * 2.18, 1.62 + Math.sin(a * 2) * 0.42, Math.sin(a) * 2.18), i % 2 === 0 ? 0x36f4c8 : 0xff5ce6]);
  }
  const ringA = deco(ringParts);
  root.add(ringA);

  return attachAnim(root, { ringA, ringASpeed: 1.05 });
}

/** NB57 Forge Warden: volcanic obsidian furnace colossus, molten-amber ribs, counter-rotating ember-rune rings & twin flame jets */
export function forgeDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  const p: P[] = [
    // Heavy volcanic obsidian anvil plinth & molten lava seam
    [cone(0.56, 1.12, 4).rotateZ(Math.PI / 2).translate(1.42, 0.48, 0), 0x1c1414],
    [box(0.62, 0.52, 1.18).translate(-1.3, 0.46, 0), 0x1c1414],
    [box(2.42, 0.12, 1.82).translate(0, 0.84, 0), 0xff7a18],
    // Molten-amber furnace ribs across the torso
    [box(1.58, 0.12, 1.36).translate(0, 1.1, 0), 0xff8c24],
    [box(1.58, 0.12, 1.36).translate(0, 1.48, 0), 0xff5a14],
    [box(1.58, 0.14, 1.36).translate(0, 2.12, 0), 0x3a2a24],
    // Visor brow & gilded furnace crest
    [box(1.18, 0.16, 0.28).translate(0, 2.06, 0.66), 0x2a1e1c],
    [cone(0.26, 0.72, 4).rotateY(Math.PI / 4).translate(0, 3.45, 0), 0xf5b83a],
  ];
  for (const sx of [-1, 1]) {
    // Horned obsidian anvil pauldrons with gilded edges
    p.push([box(0.64, 0.66, 1.24).rotateZ(-sx * 0.24).translate(sx * 1.02, 2.06, 0), 0x221818]);
    p.push([box(0.22, 0.2, 1.3).translate(sx * 1.22, 2.26, 0), 0xe8a832]);
    // Swept obsidian-gold furnace horns
    p.push([cone(0.14, 0.92, 5).rotateZ(-sx * 0.72).translate(sx * 0.78, 2.98, 0.1), 0xf0c050]);
    // Angled twin furnace exhaust stacks
    p.push([cyl(0.18, 0.26, 1.0, lo ? 6 : 8).rotateZ(-sx * 0.42).translate(sx * 0.78, 2.66, -0.45), 0x1a1212]);
  }
  root.add(deco(p));

  // Animated twin blazing molten flame jets rising from the shoulder vents
  const flameParts: P[] = [];
  for (const sx of [-1, 1]) {
    flameParts.push([cone(0.24, 1.25, lo ? 5 : 7).rotateZ(-sx * 0.44).translate(sx * 1.18, 3.38, -0.45), 0xffa822]);
    flameParts.push([cone(0.13, 0.85, 5).rotateZ(-sx * 0.44).translate(sx * 1.16, 3.32, -0.45), 0xfff2a8]);
  }
  const flames = deco(flameParts);
  root.add(flames);

  // Counter-rotating amber-gold ember-rune rings
  const ringA = deco([
    [tor(1.98, 0.06, 4, lo ? 14 : 28).rotateX(Math.PI / 2 + 0.22).translate(0, 1.65, 0), 0xffa428],
  ]);
  root.add(ringA);

  let ringB: THREE.Object3D | undefined;
  if (!lo) {
    ringB = deco([
      [tor(2.32, 0.045, 4, 28).rotateX(Math.PI / 2 - 0.32).translate(0, 1.7, 0), 0xff4818],
    ]);
    root.add(ringB);
  }
  return attachAnim(root, { flames, ringA, ringB, ringASpeed: 1.2, ringBSpeed: 1.65 });
}

/** NB57 Shadower (and Spoof): obsidian eclipse-lord with oni horns, winged pauldrons, magenta-cyan energy collar & halo */
export function shadowerDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  const p: P[] = [
    // Horned obsidian oni crown & brow ridge
    [box(0.92, 0.12, 0.24).translate(0, 2.8, 0.42), 0x222234],
    [cone(0.18, 0.78, 4).rotateY(Math.PI / 4).translate(0, 3.56, 0), 0x12121e],
    // Stepped obsidian gorget & blazing magenta-cyan collar
    [cyl(0.62, 0.92, 0.32, lo ? 6 : 10).translate(0, 1.98, 0), 0x181826],
    [tor(0.92, 0.075, 4, lo ? 12 : 22).rotateX(Math.PI / 2).translate(0, 1.88, 0), 0xff2bd6],
    [oct(0.24, 0).scale(0.9, 1.4, 0.6).translate(0, 1.72, 0.56), 0x2bf0ff],
  ];
  for (const sx of [-1, 1]) {
    // Swept dramatic oni horns
    p.push([cone(0.13, 1.05, 4).rotateZ(-sx * 0.52).rotateX(-0.22).translate(sx * 0.62, 3.24, 0.06), 0x2c2c44]);
    p.push([cone(0.08, 0.72, 4).rotateZ(-sx * 0.88).translate(sx * 0.82, 2.98, 0.04), 0xff2bd6]);
    // Sculpted winged obsidian shoulder blades
    p.push([petalGeo(1.15, 0.48, 0.12, 0.25).rotateZ(-sx * 1.05).translate(sx * 0.72, 2.02, -0.06), 0x141420]);
    p.push([petalGeo(0.85, 0.2, 0.07, 0.2).rotateZ(-sx * 1.05).translate(sx * 0.78, 2.06, -0.02), 0x2bf0ff]);
  }
  const n = lo ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    p.push([cone(0.2, 1.05, 4).rotateX(Math.PI).rotateZ(0.22).rotateY(a).translate(Math.cos(a) * 0.78, 0.58, Math.sin(a) * 0.78), i % 2 ? 0x10101a : 0x242438]);
  }
  root.add(deco(p));

  // Animated counter-rotating magenta & cyan glitch-rune halo
  const ringA = deco([
    [tor(1.62, 0.055, 4, lo ? 12 : 24).rotateX(Math.PI / 2 + 0.35).translate(0, 1.65, 0), 0xff2bd6],
  ]);
  root.add(ringA);
  let ringB: THREE.Object3D | undefined;
  if (!lo) {
    ringB = deco([
      [tor(1.88, 0.045, 4, 24).rotateX(Math.PI / 2 - 0.35).translate(0, 2.35, 0), 0x2bf0ff],
    ]);
    root.add(ringB);
  }
  return attachAnim(root, { ringA, ringB, ringASpeed: 1.4, ringBSpeed: 1.9 });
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
/** NB58 Rimewyrm head: commanding glacial-obsidian armored dragon head & jaw, glowing cyan eyes, swept ice horns & frost aura */
export function rimeHeadDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  const p: P[] = [
    // Sculpted dark glacial-obsidian upper skull & armored dragon snout (elevated for commanding silhouette!)
    [cone(0.86, 2.55, 6).rotateX(Math.PI / 2).translate(0, 1.42, 0.92), 0x132238],
    [box(1.12, 0.48, 1.35).translate(0, 1.56, 0.15), 0x101c2e],
    // Articulated dark-obsidian lower jaw (angled slightly open in a roar)
    [cone(0.56, 1.85, 5).rotateX(Math.PI / 2 + 0.16).translate(0, 0.88, 0.86), 0x1a2e4a],
    // Translucent frost-cyan snout ridge & nasal horn
    [box(0.24, 0.24, 1.55).translate(0, 1.82, 0.98), 0x7ef4ff],
    [cone(0.14, 0.68, 4).rotateX(0.32).translate(0, 1.86, 1.78), 0xdcf8ff],
    // Obsidian neck armor collar
    [cyl(0.78, 0.98, 0.85, lo ? 6 : 8).rotateX(Math.PI / 2).translate(0, 1.32, -0.72), 0x122036],
  ];
  for (const sx of [-1, 1]) {
    // Swept double-tier crystalline frost-cyan & obsidian dragon crown horns
    p.push([cone(0.20, 1.95, 5).rotateX(-0.88).rotateZ(-sx * 0.26).translate(sx * 0.56, 2.56, -0.32), 0x7ef4ff]);
    p.push([cone(0.15, 1.45, 4).rotateX(-1.12).rotateZ(-sx * 0.58).translate(sx * 0.86, 2.16, -0.38), 0x1a2f4d]);
    // Recessed dark brow ridges + piercing glowing frost-cyan dragon eyes
    p.push([box(0.38, 0.16, 0.46).rotateZ(-sx * 0.22).translate(sx * 0.48, 1.84, 1.05), 0x0c1524]);
    p.push([oct(0.20, 0).scale(1.15, 0.72, 1.3).translate(sx * 0.48, 1.66, 1.18), 0x00f6ff]);
    // Razor glacial fangs
    p.push([cone(0.095, 0.48, 4).rotateX(Math.PI).translate(sx * 0.36, 1.18, 1.56), 0xf4fcff]);
    p.push([cone(0.075, 0.36, 4).rotateX(Math.PI).translate(sx * 0.28, 1.16, 1.18), 0xb8f0ff]);
  }
  const frill = lo ? 6 : 10;
  for (let k = 0; k < frill; k++) {
    const a = (k / frill) * Math.PI * 2;
    p.push([cone(0.17, 1.05, 4).rotateZ(-a).translate(Math.sin(a) * 1.12, 1.38 + Math.cos(a) * 1.12, -0.58), k % 2 ? 0x182b46 : 0x7ef4ff]);
  }
  root.add(deco(p));

  // Animated swirling crystalline frost aura ring around the dragon's neck
  const ringA = deco([
    [tor(1.65, 0.055, 4, lo ? 12 : 24).rotateX(0.22).translate(0, 1.38, -0.45), 0x7ef4ff],
  ]);
  root.add(ringA);

  // Animated icy frost-breath crystal plume
  const breath = deco([
    [cone(0.28, 1.45, lo ? 5 : 7).rotateX(Math.PI / 2).translate(0, 1.16, 2.55), 0x8ef4ff],
  ]);
  root.add(breath);

  let aura: THREE.Object3D | undefined;
  if (!lo) {
    aura = auraMesh(new THREE.ConeGeometry(0.58, 2.2, 10, 1, true).rotateX(Math.PI / 2).translate(0, 1.16, 2.75), 0x5ceeff, 0.20);
    root.add(aura);
  }
  return attachAnim(root, { ringA, breath, aura, ringASpeed: 1.35 });
}

/** NB58: Dark glacial-obsidian carapace plates topped with jagged glowing frost-cyan dorsal ice spines for every Rimewyrm segment */
let segObsG: THREE.BufferGeometry | null = null;
let segIceG: THREE.BufferGeometry | null = null;
const segObsM = new THREE.MeshBasicMaterial({ color: 0x162842 });
const segIceM = new THREE.MeshBasicMaterial({ color: 0x8cf4ff });
export function rimeSegDeco(r: number) {
  if (!segObsG || !segIceG) {
    segObsG = mergeGeometries([
      clean(box(0.18, 0.54, 0.88).rotateZ(0.62).translate(0.76, 0.34, 0)),
      clean(box(0.18, 0.54, 0.88).rotateZ(-0.62).translate(-0.76, 0.34, 0)),
      clean(cyl(0.68, 0.78, 0.62, 6).rotateX(Math.PI / 2).translate(0, 0.16, 0)),
    ]);
    segIceG = mergeGeometries([
      clean(cone(0.26, 1.42, 4).rotateX(-0.18).translate(0, 1.24, 0)),
      clean(cone(0.16, 0.82, 4).rotateX(-0.48).translate(0, 1.0, -0.44)),
      clean(cone(0.13, 0.72, 4).rotateZ(-0.55).translate(0.82, 0.68, 0)),
      clean(cone(0.13, 0.72, 4).rotateZ(0.55).translate(-0.82, 0.68, 0)),
    ]);
  }
  const g = new THREE.Group();
  g.add(new THREE.Mesh(segObsG, segObsM), new THREE.Mesh(segIceG, segIceM));
  g.scale.setScalar(r / 0.85);
  return g;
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

/** NB57 Epoch Eater: Wave-2-inspired faceted obsidian cosmic-clockwork sentinel with gilded astrolabe & radiant diamond crest */
export function eaterDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  // Faceted black-obsidian polyhedral torso, jagged shoulder monoliths & horned crown
  const p: P[] = [
    [oct(1.18, 0).scale(1.12, 1.05, 0.92).translate(0, 1.32, 0), 0x0c0e18],
    [cone(0.32, 0.92, 4).rotateY(Math.PI / 4).translate(0, 2.38, 0), 0x181c2c],
  ];
  for (const sx of [-1, 1]) {
    // Faceted obsidian monolith shoulders
    p.push([oct(0.78, 0).scale(0.88, 1.18, 0.78).rotateZ(-sx * 0.28).translate(sx * 1.08, 1.56, 0), 0x161928]);
    p.push([cone(0.14, 0.96, 4).rotateZ(-sx * 0.42).translate(sx * 0.48, 2.52, 0), 0x262c44]);
  }
  // Base lower obsidian spike
  p.push([cone(0.55, 0.95, 5).rotateX(Math.PI).translate(0, 0.22, 0), 0x141624]);
  root.add(deco(p));

  // Animated gleaming engraved golden astrolabe/clock-dial ring with hour ticks
  const ringAParts: P[] = [
    [tor(1.88, 0.14, 5, lo ? 16 : 36).rotateX(Math.PI / 2).translate(0, 1.12, 0), 0xe8bc42],
    [tor(1.66, 0.045, 4, lo ? 14 : 32).rotateX(Math.PI / 2).translate(0, 1.16, 0), 0xfff0a8],
  ];
  const ticks = lo ? 8 : 12;
  for (let k = 0; k < ticks; k++) {
    const a = (k / ticks) * Math.PI * 2;
    ringAParts.push([box(0.08, 0.18, 0.24).rotateY(-a).translate(Math.cos(a) * 1.88, 1.2, Math.sin(a) * 1.88), 0x241c12]);
  }
  const ringA = deco(ringAParts);
  root.add(ringA);

  // Counter-rotating temporal orbital rings (cyan & iridescent violet-gold) + fractured monolith shards
  const ringBParts: P[] = [
    [tor(2.35, 0.055, 4, lo ? 16 : 32).rotateX(Math.PI / 2 + 0.48).translate(0, 1.45, 0), 0x5ce8ff],
  ];
  if (!lo) {
    ringBParts.push([tor(2.65, 0.045, 4, 32).rotateX(Math.PI / 2 - 0.55).rotateY(0.7).translate(0, 1.5, 0), 0xd870ff]);
  }
  const ringB = deco(ringBParts);
  root.add(ringB);

  // Radiant levitating crystal diamond crest above the crown
  const core = deco([
    [oct(0.42, 0).scale(0.85, 1.35, 0.85).translate(0, 3.15, 0), 0xb8f4ff],
  ]);
  root.add(core);

  // Hovering fractured obsidian monolith shards
  const shardParts: P[] = [];
  const sn = lo ? 3 : 6;
  for (let k = 0; k < sn; k++) {
    const a = (k / sn) * Math.PI * 2;
    shardParts.push([oct(0.22, 0).scale(0.65, 1.8, 0.65).translate(Math.cos(a) * 2.25, 1.65 + Math.sin(k * 2.1) * 0.45, Math.sin(a) * 2.25), k % 2 ? 0x222638 : 0x5ce8ff]);
  }
  const crown = deco(shardParts);
  root.add(crown);

  return attachAnim(root, { ringA, ringB, core, crown, ringASpeed: 0.9, ringBSpeed: 1.35 });
}

/** NB57 Anti-Spiral: Wave-2-inspired obsidian armored humanoid/mech sentinel encircled by razor-sharp magenta & cyan plasma rings */
export function antiDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  // Sleek dark-obsidian armored humanoid/mech torso, angular winged pauldrons, horned crest & magenta chevron core
  const p: P[] = [
    // Tapered dark-obsidian torso & waist
    [cyl(0.56, 0.32, 1.15, 6).translate(0, 0.25, 0), 0x10101e],
    [cyl(0.32, 0.52, 0.72, 6).translate(0, -0.58, 0), 0x16162a],
    // Horned obsidian helm
    [oct(0.42, 0).scale(0.88, 1.18, 0.92).translate(0, 1.12, 0), 0x121222],
    // Glowing magenta chevron chest ribs
    [box(0.58, 0.08, 0.14).rotateZ(0.28).translate(-0.18, 0.48, 0.46), 0xff2bd6],
    [box(0.58, 0.08, 0.14).rotateZ(-0.28).translate(0.18, 0.48, 0.46), 0xff2bd6],
    [box(0.48, 0.07, 0.14).rotateZ(0.28).translate(-0.15, 0.22, 0.44), 0x36f4ff],
    [box(0.48, 0.07, 0.14).rotateZ(-0.28).translate(0.15, 0.22, 0.44), 0x36f4ff],
    [oct(0.18, 0).translate(0, 1.12, 0.38), 0xff2bd6],
  ];
  for (const sx of [-1, 1]) {
    // Sharp angular winged obsidian pauldrons (like Wave 2 reveal!)
    p.push([petalGeo(1.48, 0.52, 0.16, 0.15).rotateZ(-sx * 0.62).translate(sx * 0.56, 0.62, -0.06), 0x141426]);
    p.push([petalGeo(1.18, 0.22, 0.08, 0.12).rotateZ(-sx * 0.62).translate(sx * 0.62, 0.66, 0.02), 0xff2bd6]);
    // Horned crest spikes
    p.push([cone(0.1, 0.85, 4).rotateZ(-sx * 0.42).translate(sx * 0.36, 1.56, 0), 0x262646]);
    // Armored lower leg/blade fins
    p.push([cone(0.22, 1.05, 4).rotateX(Math.PI).rotateZ(sx * 0.16).translate(sx * 0.34, -0.92, 0), 0x141424]);
  }
  root.add(deco(p));

  // Blazing razor-sharp counter-rotating magenta & cyan plasma rings
  const ringA = deco([
    [tor(2.15, 0.085, 4, lo ? 16 : 36).rotateX(Math.PI / 2 + 0.32).translate(0, 0.15, 0), 0xff2bd6],
    [tor(1.62, 0.065, 4, lo ? 14 : 32).rotateX(Math.PI / 2 - 0.18).translate(0, 0.35, 0), 0x36f4ff],
  ]);
  root.add(ringA);

  const ringB = deco([
    [tor(2.58, 0.06, 4, lo ? 16 : 36).rotateX(Math.PI / 2 - 0.45).rotateY(0.5).translate(0, 0.25, 0), 0x36f4ff],
    [oct(0.22, 0).translate(2.15, 0.45, 0), 0xff70f0],
    [oct(0.2, 0).translate(-2.15, -0.25, 0), 0x36f4ff],
  ]);
  root.add(ringB);

  let aura: THREE.Object3D | undefined;
  if (!lo) {
    aura = auraMesh(new THREE.SphereGeometry(1.95, 16, 12), 0x5ce8ff, 0.06);
    root.add(aura);
  }
  return attachAnim(root, { ringA, ringB, aura, ringASpeed: 1.85, ringBSpeed: 2.35 });
}

/** NB57 Dimmer: Wave-2-inspired obsidian pyramidal eclipse sentinel with blazing magenta-violet diamond star core & corona */
export function dimmerDeco() {
  const lo = bLite();
  const root = new THREE.Group();
  root.userData.deco = true;

  // Commanding obsidian pyramidal obelisk body & sharp angled cloak fins
  const p: P[] = [
    [cone(0.76, 1.38, 4).rotateY(Math.PI / 4).translate(0, 2.75, 0), 0x0a0412],
    [tor(0.86, 0.1, 5, lo ? 12 : 24).rotateX(Math.PI / 2).translate(0, 2.02, 0), 0x5c2498],
    [tor(1.18, 0.07, 4, lo ? 12 : 24).rotateX(Math.PI / 2).translate(0, 1.15, 0), 0x9838e8],
  ];
  const fins = lo ? 5 : 8;
  for (let k = 0; k < fins; k++) {
    const a = (k / fins) * Math.PI * 2;
    p.push([petalGeo(1.42, 0.42, 0.1, 0.22).rotateX(Math.PI - 0.34).rotateY(a).translate(Math.cos(a) * 0.92, 1.48, Math.sin(a) * 0.92), k % 2 ? 0x140822 : 0x240e3c]);
  }
  root.add(deco(p));

  // Blazing magenta-violet diamond star core at the apex/eye
  const core = deco([
    [oct(0.46, 0).scale(0.95, 1.25, 0.95).translate(0, 2.55, 0.38), 0xff48f0],
    [oct(0.28, 0).translate(0, 2.55, 0.46), 0xfff0ff],
  ]);
  root.add(core);

  // Floating fractured obsidian crown shards orbiting the apex
  const crownParts: P[] = [];
  const cn = lo ? 4 : 7;
  for (let k = 0; k < cn; k++) {
    const a = (k / cn) * Math.PI * 2;
    crownParts.push([cone(0.14, 0.72, 4).rotateZ(0.22).rotateY(a).translate(Math.cos(a) * 1.22, 2.48 + (k % 2) * 0.22, Math.sin(a) * 1.22), k % 2 ? 0x1a0a2e : 0xb848ff]);
  }
  const crown = deco(crownParts);
  root.add(crown);

  // Dramatic concentric eclipse-corona pulse rings
  const ringA = deco([
    [tor(2.05, 0.08, 4, lo ? 16 : 32).rotateX(Math.PI / 2).translate(0, 0.28, 0), 0xa838ff],
    [tor(1.48, 0.06, 4, lo ? 14 : 28).rotateX(Math.PI / 2).translate(0, 0.55, 0), 0xff48f0],
  ]);
  root.add(ringA);

  let aura: THREE.Object3D | undefined;
  if (!lo) {
    aura = auraMesh(new THREE.RingGeometry(1.1, 2.85, 32).rotateX(-Math.PI / 2).translate(0, 0.16, 0), 0x9828f0, 0.24);
    root.add(aura);
  }
  return attachAnim(root, { core, crown, ringA, aura, ringASpeed: 0.95 });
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
