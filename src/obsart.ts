/* NB44: Observatory telescope miniatures. Each world the Telescope looks at is shown as a small, detailed diorama:
   its real bodies (shapes, colours, layout) dressed with the landmarks, flora and light of that world, an atmosphere rim in the
   world's grade colour, and gentle living motion. Everything is merged into a handful of draws (solid toon body, unlit glow,
   atmosphere shell, a few moving groups), and the whole stage only exists while a lens view is open (Observatory.clearStage
   disposes it), so it adds nothing to the Observatory or any world when idle. Read-only: nothing here touches the save. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { WorldDef } from './worlds';
import type { PlanetDef } from './planets';
import { toon, gradeOf, shared } from './gfx';
import { lilyPad, lotusParts, grassTuftGeo, cattailReedGeo, naturalRock, mossCushion, steppingStone, crystalClusterGeo, mushroomStemGeo, mushroomCapGeo, sculptedTree, fPart, fGrad, fMix } from './floraart';

const V = THREE.Vector3;
type G = THREE.BufferGeometry;
const TAU = Math.PI * 2;
const hash = (x: number) => { const s = Math.sin(x * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s); };
const mix = fMix;

/* ---------------- geometry kit (local space, base at y = 0, +Y up) ---------------- */
const SEG = { lo: false };
const S = (hi: number, lo: number) => SEG.lo ? lo : hi;
const sph = (r: number, hi = 20, lo = 12) => new THREE.SphereGeometry(r, S(hi, lo), S(Math.round(hi * 0.7), Math.round(lo * 0.7)));
const cyl = (rt: number, rb: number, h: number, hi = 14) => new THREE.CylinderGeometry(rt, rb, h, S(hi, Math.max(6, Math.round(hi * 0.6))));
const cone = (r: number, h: number, hi = 10) => new THREE.ConeGeometry(r, h, S(hi, Math.max(5, Math.round(hi * 0.6))));
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rbox = (x: number, y: number, z: number, r = 0.04) => new RoundedBoxGeometry(x, y, z, SEG.lo ? 1 : 2, r);
const tor = (r: number, t: number, hi = 40) => new THREE.TorusGeometry(r, t, S(8, 6), S(hi, Math.round(hi * 0.6)));

/** a bag of painted parts that ends as one merged toon body + one unlit glow mesh */
class Bag {
  solid: G[] = []; glow: G[] = [];
  p(g: G, m?: THREE.Matrix4) { if (m) g.applyMatrix4(m); this.solid.push(g); return this; }
  c(g: G, hex: number, m?: THREE.Matrix4) { return this.p(fPart(g, hex), m); }
  g(g: G, lo: number, hi: number, y0: number, y1: number, m?: THREE.Matrix4) { return this.p(fGrad(g, lo, hi, y0, y1), m); }
  e(g: G, hex: number, m?: THREE.Matrix4) { const q = fPart(g, hex); if (m) q.applyMatrix4(m); this.glow.push(q); return this; }
  take(other: Bag, m?: THREE.Matrix4) { for (const g of other.solid) { if (m) g.applyMatrix4(m); this.solid.push(g); } for (const g of other.glow) { if (m) g.applyMatrix4(m); this.glow.push(g); } other.solid = []; other.glow = []; return this; }
}

const _q = new THREE.Quaternion(), _s = new THREE.Vector3(), _up = new V(0, 1, 0);
/** matrix that puts a local-Y prop at p, its up along n, scaled, spun about its own up */
function frame(p: THREE.Vector3, n: THREE.Vector3, s = 1, spin = 0) {
  _q.setFromUnitVectors(_up, n.clone().normalize()); if (spin) _q.multiply(new THREE.Quaternion().setFromAxisAngle(_up, spin));
  return new THREE.Matrix4().compose(p, _q, _s.set(s, s, s));
}
const at = (x: number, y: number, z: number, ry = 0, s = 1) => new THREE.Matrix4().compose(new V(x, y, z), new THREE.Quaternion().setFromAxisAngle(_up, ry), new V(s, s, s));

/* props ---------------------------------------------------------------------------------------- */
function curvedTop(len: number, h: number, d: number, lift: number) {
  const g = box(len, h, d).toNonIndexed(); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i) / (len / 2); p.setY(i, p.getY(i) + lift * x * x); }
  g.computeVertexNormals(); return g;
}
function torii(b: Bag, col = 0xd8342a, gold = 0xe8c060) {
  for (const x of [-0.5, 0.5]) { b.g(cyl(0.055, 0.07, 1.0, 10).translate(x, 0.5, 0), mix(col, 0x000000, 0.2), col, 0, 1); b.c(cyl(0.085, 0.09, 0.08, 10).translate(x, 0.04, 0), 0x2a2a30); }
  b.c(box(1.34, 0.07, 0.1).translate(0, 0.78, 0), col);
  b.c(curvedTop(1.62, 0.12, 0.16, 0.1).translate(0, 1.02, 0), 0x2a1a1c);
  b.c(box(1.5, 0.05, 0.13).translate(0, 0.95, 0), col);
  b.e(box(0.12, 0.16, 0.03).translate(0, 0.87, 0.06), gold);
}
function lantern(b: Bag, light = 0xffc870, stone = 0x9a9488) {
  b.g(cyl(0.13, 0.16, 0.08, 8).translate(0, 0.04, 0), mix(stone, 0x000000, 0.2), stone, 0, 0.08);
  b.c(cyl(0.045, 0.055, 0.34, 8).translate(0, 0.25, 0), stone);
  b.c(cyl(0.15, 0.12, 0.05, 6).translate(0, 0.44, 0), stone);
  b.e(cyl(0.1, 0.1, 0.18, 6).translate(0, 0.55, 0), light);
  for (let i = 0; i < 6; i++) { const a = i / 6 * TAU; b.c(box(0.018, 0.18, 0.018).translate(Math.cos(a) * 0.1, 0.55, Math.sin(a) * 0.1), 0x3a3028); }
  b.g(cone(0.2, 0.12, 6).translate(0, 0.7, 0), 0x5a554c, stone, 0.64, 0.76);
  b.c(sph(0.035, 8, 6).translate(0, 0.78, 0), stone);
}
function standingStone(b: Bag, h: number, seed: number, col = 0x6a7080, rune = 0x6ff0ff) {
  const g = rbox(0.26 + 0.06 * hash(seed), h, 0.16, 0.04); g.translate(0.02 * Math.sin(seed), h / 2, 0); g.rotateZ(0.06 * Math.sin(seed * 2.3));
  b.g(g, mix(col, 0x000000, 0.25), mix(col, 0xffffff, 0.2), 0, h);
  b.e(box(0.05, h * 0.42, 0.012).translate(0, h * 0.58, 0.085), rune);
  b.e(box(0.12, 0.025, 0.012).translate(0, h * 0.66, 0.086), rune);
}
function cairn(b: Bag, seed: number) {
  let y = 0; const n = 3 + Math.floor(hash(seed) * 2);
  for (let i = 0; i < n; i++) { const r = 0.2 - i * 0.032; b.p(naturalRock(r, seed + i, { sy: 0.5 }).translate(0.015 * Math.sin(i + seed), y + r * 0.25, 0)); y += r * 0.42; }
  for (const m of mossCushion(0.08, 0.04, seed, 0x2e6434, 0x6cb458, SEG.lo)) b.p(m.translate(0, y - 0.01, 0));
}
/** multiply a vertex-coloured geometry by a colour (tint flatWhite flora) */
function tintGeo(g: G, hex: number) { const c = new THREE.Color(hex), a = g.attributes.color; if (a) for (let i = 0; i < a.count; i++) a.setXYZ(i, a.getX(i) * c.r, a.getY(i) * c.g, a.getZ(i) * c.b); return g; }
function mushroom(b: Bag, h: number, capR: number, cap: number, glowCol?: number) {
  b.p(mushroomStemGeo(SEG.lo).scale(capR * 0.9, h, capR * 0.9).translate(0, h * 0.5, 0));
  const c = mushroomCapGeo(SEG.lo).scale(capR, capR * 0.8, capR).translate(0, h, 0);
  if (glowCol !== undefined) b.e(tintGeo(c, new THREE.Color(glowCol).lerp(new THREE.Color(0xffffff), 0.25).getHex()), glowCol); else b.p(tintGeo(c, cap));
  if (glowCol !== undefined && !SEG.lo) for (let i = 0; i < 5; i++) { const a = i / 5 * TAU + 0.4; b.e(sph(capR * 0.08, 6, 5).translate(Math.cos(a) * capR * 0.55, h + capR * 0.5, Math.sin(a) * capR * 0.55), 0xfff4ff); }
}
function crystal(b: Bag, s: number, col: number, glowCol?: number) {
  const g = crystalClusterGeo(SEG.lo).scale(s, s, s);
  if (glowCol !== undefined) b.e(tintGeo(g, col), glowCol); else b.p(tintGeo(g, col));
}
function tree(b: Bag, s: number, leaf: number, seed: number) {
  const P = sculptedTree(leaf, seed, { height: 3.0, lo: SEG.lo });
  for (const g of P) b.p(g.scale(s, s, s));
}
function bamboo(b: Bag, h: number, seed: number) {
  const n = 3; for (let k = 0; k < n; k++) { const x = (k - 1) * 0.07, hh = h * (0.8 + 0.2 * hash(seed + k));
    b.g(cyl(0.018, 0.024, hh, 6).translate(x, hh / 2, 0.03 * k), 0x3f7a34, 0x8cc85a, 0, hh);
    for (let j = 1; j < 4; j++) b.c(cyl(0.027, 0.027, 0.012, 6).translate(x, hh * j / 4, 0.03 * k), 0x2c5a26);
    for (let j = 0; j < 3; j++) { const a = seed + j * 2.1; b.c(box(0.16, 0.008, 0.03).rotateZ(0.3).rotateY(a).translate(x + Math.cos(a) * 0.08, hh * (0.7 + j * 0.1), 0.03 * k + Math.sin(a) * 0.08), 0x5aa848); } }
}
function anvil(b: Bag, col = 0x4a4650, glowCol = 0xff8a3a) {
  b.g(rbox(0.26, 0.1, 0.2, 0.02).translate(0, 0.05, 0), 0x3a2a22, 0x5a4030, 0, 0.1);
  b.c(cyl(0.07, 0.1, 0.14, 8).translate(0, 0.17, 0), col);
  b.g(rbox(0.42, 0.1, 0.16, 0.02).translate(0, 0.29, 0), mix(col, 0x000000, 0.2), mix(col, 0xffffff, 0.25), 0.24, 0.34);
  b.c(cone(0.07, 0.16, 8).rotateZ(-Math.PI / 2).translate(0.28, 0.29, 0), col);
  b.e(box(0.3, 0.012, 0.1).translate(-0.02, 0.345, 0), glowCol);
}
function brazier(b: Bag, flameCol = 0xffa040) {
  b.g(cyl(0.14, 0.1, 0.08, 8).translate(0, 0.04, 0), 0x2a2224, 0x4a3a36, 0, 0.08);
  for (let i = 0; i < 3; i++) { const a = i / 3 * TAU; b.c(cyl(0.02, 0.025, 0.22, 6).translate(Math.cos(a) * 0.08, 0.17, Math.sin(a) * 0.08), 0x3a3030); }
  b.g(cyl(0.17, 0.11, 0.12, 10).translate(0, 0.32, 0), 0x3a2a26, 0x6a4a3a, 0.26, 0.38);
  b.e(cone(0.1, 0.26, 7).translate(0, 0.5, 0), flameCol); b.e(cone(0.05, 0.16, 6).translate(0, 0.5, 0), 0xfff0b0);
}
function tablet(b: Bag, h: number, col = 0x8a8494, seam = 0xffd060) {
  b.g(rbox(0.3, h, 0.08, 0.02).translate(0, h / 2 + 0.04, 0), mix(col, 0x000000, 0.3), mix(col, 0xffffff, 0.2), 0, h);
  b.c(rbox(0.4, 0.08, 0.16, 0.02).translate(0, 0.04, 0), mix(col, 0x000000, 0.4));
  for (let i = 0; i < 3; i++) b.e(box(0.16 - i * 0.03, 0.018, 0.01).translate(0, h * (0.72 - i * 0.18), 0.045), seam);
}
function arch(b: Bag, w: number, h: number, col = 0x9a9488, glowCol?: number) {
  for (const x of [-w / 2, w / 2]) b.g(rbox(0.1, h, 0.12, 0.02).translate(x, h / 2, 0), mix(col, 0x000000, 0.25), col, 0, h);
  b.g(new THREE.TorusGeometry(w / 2, 0.06, 6, S(18, 10), Math.PI).translate(0, h, 0), col, mix(col, 0xffffff, 0.25), h, h + w / 2);
  if (glowCol !== undefined) b.e(new THREE.TorusGeometry(w / 2 - 0.07, 0.012, 4, S(18, 10), Math.PI).translate(0, h, 0.03), glowCol);
}
function obelisk(b: Bag, h: number, col = 0xd8b070, cap = 0xffd060) {
  b.g(cyl(0.08, 0.13, h, 4).rotateY(Math.PI / 4).translate(0, h / 2, 0), mix(col, 0x000000, 0.2), col, 0, h);
  b.e(cone(0.085, 0.14, 4).rotateY(Math.PI / 4).translate(0, h + 0.07, 0), cap);
  b.c(rbox(0.36, 0.08, 0.36, 0.02).translate(0, 0.04, 0), mix(col, 0x000000, 0.3));
}
function ziggurat(b: Bag, r: number, tiers: number, col = 0xd0a868) {
  let y = 0; for (let i = 0; i < tiers; i++) { const rr = r * (1 - i / (tiers + 0.6)), hh = r * 0.22; b.g(rbox(rr * 2, hh, rr * 2, 0.02).translate(0, y + hh / 2, 0), mix(col, 0x000000, 0.25), mix(col, 0xffffff, 0.18), y, y + hh); y += hh; }
  b.c(box(r * 0.3, y * 0.7, 0.04).translate(0, y * 0.35, r * 0.95), mix(col, 0x000000, 0.35));
}
function rootArch(b: Bag, len: number, r: number, seed: number, col = 0x5a4030) {
  const pts: THREE.Vector3[] = []; for (let i = 0; i <= 5; i++) { const t = i / 5; pts.push(new V(Math.sin(t * 3 + seed) * 0.12 * t * len, t * len, Math.cos(t * 2.2 + seed) * 0.1 * t * len)); }
  b.g(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), S(12, 7), r, S(7, 5), false), mix(col, 0x000000, 0.2), mix(col, 0xffffff, 0.15), 0, len);
}

/* bodies --------------------------------------------------------------------------------------- */
interface Body { def: PlanetDef; c: THREE.Vector3; r: number; ext: number; q: THREE.Quaternion; group: THREE.Group; bag: Bag }

function shapeExtent(pd: PlanetDef) {
  const s = pd.size;
  if (pd.shape === 'torus') return s + (pd.tube ?? 2);
  if (pd.shape === 'cube') return s * 1.38;
  if (pd.shape === 'capsule') return s + (pd.len ?? s);
  if (pd.shape === 'cylinder') return Math.max(s, pd.height ?? s);
  return s;
}

/** rough value noise on the sphere for terrain mottling */
function noise3(x: number, y: number, z: number) {
  return Math.sin(x * 2.3 + 1.7) * Math.sin(y * 1.9 + 0.4) * Math.sin(z * 2.7 + 2.2) + 0.5 * Math.sin(x * 5.1 + y * 4.3 + 1.1) * Math.sin(z * 4.7 + y * 3.3);
}

interface Surf { base: number; hi?: number; water?: number; waterLevel?: number; lava?: number; snow?: number; bands?: number[] }

function paintBody(g: G, sf: Surf, seed: number) {
  const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k);
  if (!n.attributes.normal) n.computeVertexNormals();
  const pos = n.attributes.position, nor = n.attributes.normal, cnt = pos.count, a = new Float32Array(cnt * 3);
  const base = new THREE.Color(sf.base), hi = new THREE.Color(sf.hi ?? mix(sf.base, 0xffffff, 0.25)), water = sf.water !== undefined ? new THREE.Color(sf.water) : null,
    lava = sf.lava !== undefined ? new THREE.Color(sf.lava) : null, snow = sf.snow !== undefined ? new THREE.Color(sf.snow) : null, c = new THREE.Color(), tmp = new THREE.Color();
  const bands = sf.bands?.map(h => new THREE.Color(h));
  for (let i = 0; i < cnt; i++) {
    const x = pos.getX(i), y = pos.getY(i), z = pos.getZ(i), rr = Math.hypot(x, y, z) || 1;
    const nx = x / rr, ny = y / rr, nz = z / rr;
    const nz1 = noise3(nx * 1.6 + seed, ny * 1.6, nz * 1.6 - seed);
    const t = THREE.MathUtils.clamp(0.5 + 0.35 * nz1 + 0.15 * ny, 0, 1);
    c.copy(base).lerp(hi, t);
    if (bands && bands.length) { const ang = (Math.atan2(nz, nx) + TAU) % TAU; const k = ang / TAU * bands.length, k0 = Math.floor(k), f = k - k0; const bl = bands[k0 % bands.length].clone().lerp(bands[(k0 + 1) % bands.length], THREE.MathUtils.smoothstep(f, 0.35, 0.65)); c.lerp(bl, 0.7); }
    if (water) { const wl = sf.waterLevel ?? -0.15; const wv = THREE.MathUtils.smoothstep(wl - (ny + 0.12 * nz1), -0.02, 0.12); c.lerp(water, wv * 0.92); }
    if (lava) { const crack = Math.abs(Math.sin(nx * 9 + nz1 * 3) * Math.sin(nz * 8 + ny * 6)); const l = THREE.MathUtils.smoothstep(0.16 - crack, 0, 0.1); c.lerp(lava, l * 0.9); }
    if (snow) { const s = THREE.MathUtils.smoothstep(ny + 0.1 * nz1, 0.25, 0.55); c.lerp(snow, s * 0.9); }
    const ao = 1 - 0.18 * Math.max(0, -nor.getY(i));
    tmp.copy(c).multiplyScalar(ao);
    a[i * 3] = tmp.r; a[i * 3 + 1] = tmp.g; a[i * 3 + 2] = tmp.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3)); return n;
}

function bodyGeometry(pd: PlanetDef): G {
  const s = pd.size;
  switch (pd.shape) {
    case 'cube': return new RoundedBoxGeometry(s * 2, s * 2, s * 2, SEG.lo ? 2 : 4, Math.min(s * 0.9, pd.round ?? s * 0.2));
    case 'cylinder': return new THREE.CylinderGeometry(s, s * 1.02, (pd.height ?? s) * 2, S(36, 20), 1);
    case 'torus': { const g = new THREE.TorusGeometry(s, pd.tube ?? 2, S(14, 9), S(56, 32)); g.rotateX(Math.PI / 2); return g; }
    case 'capsule': return new THREE.CapsuleGeometry(s, (pd.len ?? s) * 2, S(8, 5), S(24, 14));
    case 'shell': { const hole = pd.hole ?? 0; const th = hole > 0 ? Math.PI - Math.asin(Math.min(0.95, hole / s)) : Math.PI * (pd.inside ? 0.5 : 1); return new THREE.SphereGeometry(s, S(32, 20), S(22, 14), 0, TAU, 0, Math.min(Math.PI, th)); }
    default: { const g = new THREE.SphereGeometry(s, S(40, 24), S(28, 16));
      if (pd.shape === 'macro') { const p = g.attributes.position, amp = (pd.amp ?? 1.5) / s; for (let i = 0; i < p.count; i++) { const x = p.getX(i) / s, y = p.getY(i) / s, z = p.getZ(i) / s; const k = 1 + amp * 0.6 * noise3(x * 1.3, y * 1.3, z * 1.3); p.setXYZ(i, p.getX(i) * k, p.getY(i) * k, p.getZ(i) * k); } g.computeVertexNormals(); }
      return g; }
  }
}

/** surface point + outward normal for a local direction on a body (approx; good enough for miniature dressing) */
function surfPoint(bd: Body, dir: THREE.Vector3, lift = 0): { p: THREE.Vector3; n: THREE.Vector3 } {
  const d = dir.clone().normalize(), pd = bd.def, s = pd.size;
  if (pd.shape === 'torus') { const tube = pd.tube ?? 2; const h = new V(d.x, 0, d.z); if (h.lengthSq() < 1e-6) h.set(1, 0, 0); h.normalize();
    const out = h.clone().multiplyScalar(d.x * h.x + d.z * h.z).add(new V(0, d.y, 0)).normalize();
    const p = h.multiplyScalar(s).addScaledVector(out, tube + lift); return { p: p.applyQuaternion(bd.q), n: out.applyQuaternion(bd.q) }; }
  if (pd.shape === 'cylinder') { const hh = pd.height ?? s; const side = Math.hypot(d.x, d.z);
    if (Math.abs(d.y) * s > side * hh) { const sg = Math.sign(d.y) || 1; const k = Math.min(0.75, side * 2); return { p: new V(d.x / (side || 1) * s * k, sg * (hh + lift), d.z / (side || 1) * s * k).applyQuaternion(bd.q), n: new V(0, sg, 0).applyQuaternion(bd.q) }; }
    const n = new V(d.x, 0, d.z).normalize(); return { p: n.clone().multiplyScalar(s + lift).setY(d.y / (Math.abs(d.y) + side) * hh).applyQuaternion(bd.q), n: n.applyQuaternion(bd.q) }; }
  if (pd.shape === 'cube') { const m = Math.max(Math.abs(d.x), Math.abs(d.y), Math.abs(d.z)); const p = d.clone().multiplyScalar(s * 0.92 / m); const n = p.clone().normalize().lerp(d, 0.5).normalize(); return { p: p.addScaledVector(n, lift).applyQuaternion(bd.q), n: n.applyQuaternion(bd.q) }; }
  if (pd.shape === 'capsule') { const L = pd.len ?? s; const yy = d.y * (L + s), y = THREE.MathUtils.clamp(yy, -L, L); const rr = new V(d.x, 0, d.z); if (rr.lengthSq() < 1e-6) rr.set(1, 0, 0); rr.normalize();
    const capY = yy - y; const rc = Math.sqrt(Math.max(0, s * s - capY * capY)); const p = rr.clone().multiplyScalar(rc).setY(y + capY); const n = p.clone().sub(new V(0, y, 0)).normalize(); return { p: p.addScaledVector(n, lift).applyQuaternion(bd.q), n: n.applyQuaternion(bd.q) }; }
  const r0 = s * (pd.shape === 'macro' ? 1.02 : 1);
  return { p: d.clone().multiplyScalar(r0 + lift), n: d.clone() };
}

/* ---------------- per-world palettes ---------------- */
const SURF: Record<string, Surf> = {
  pond: { base: 0x2f8f9a, hi: 0x5fc0a8, water: 0x1f6fa8, waterLevel: 0.05 },
  sporegrove: { base: 0x6b4fb0, hi: 0x9a7ad8 },
  emberreach: { base: 0x4a302c, hi: 0x7a4a3a, lava: 0xff6a1a },
  rift: { base: 0x5a3a8a, hi: 0x8a5ab8, water: 0x3a2a6a, waterLevel: -0.1 },
  beyond: { base: 0xb9b08a, hi: 0xe0d4a8 },
  waystone: { base: 0x4a4f5a, hi: 0x7a8090 },
  mossmere: { base: 0x2f7a4a, hi: 0x5faa5a },
  meadow: { base: 0x8ab86a, hi: 0xb8d888 },
  reeds: { base: 0xcfc8b4, hi: 0xe8e0cc },
  drift: { base: 0x2a6f8f, hi: 0x4a9ab8, water: 0x1f5f9a, waterLevel: 0.6 },
  frostveil: { base: 0x8fb0cc, hi: 0xc8dcf0, snow: 0xf0f8ff },
  sunfield: { base: 0xd8a860, hi: 0xf0cc84 },
  vault: { base: 0x3a8a6a, hi: 0x5fc090 },
  toll: { base: 0x4a4f58, hi: 0x6a7080 },
  root: { base: 0x4a6a3a, hi: 0x6f9a4e },
  echoes: { base: 0xff8a3a, hi: 0xffc070, lava: 0xffe0a0 },
  epoch: { base: 0x6a7080, hi: 0x9aa0b0 },
  current: { base: 0x3a3a8a, hi: 0x6a6ac0 },
  nebula: { base: 0x5a3a8a, hi: 0x9a6ad0 },
  deeds: { base: 0x6a5a6e, hi: 0x9a8aa0 },
  continent: { base: 0x6fa86a, hi: 0x9fd08a },
  summerland: { base: 0x7fb85a, hi: 0xb0d878, water: 0x3aa0c8, waterLevel: -0.35 },
};

/* ---------------- the builder ---------------- */
export function buildTelescopeWorld(w: WorldDef, low: boolean): THREE.Group {
  SEG.lo = low;
  const root = new THREE.Group(); root.name = 'telescope:' + w.id;
  const spin = new THREE.Group(); root.add(spin); /* the turning diorama (root itself carries the framing tilt) */
  const grade = gradeOf(w.id);
  const P = w.planets;

  /* layout: keep the real arrangement, but pull distant satellites in so the main world stays large and readable */
  const p0 = new V(...P[0].pos), R0 = shapeExtent(P[0]);
  const bodies: Body[] = [];
  P.forEach((pd, i) => {
    const c = new V(...pd.pos).sub(p0); const dist = c.length();
    if (i > 0 && dist > 1e-3) { const gap = Math.max(0, dist - R0 - shapeExtent(pd)); const want = dist - gap * 0.6; c.multiplyScalar(Math.max(0.2, want / dist)); }
    if (i > 0 && dist < 1e-3 && pd.motion?.orbit) { const rr = Math.max(pd.motion.orbit.r, R0 + shapeExtent(pd) + R0 * 0.1); c.set(rr * 0.8, rr * 0.15, 0); }
    const q = new THREE.Quaternion(); if (pd.tilt) q.setFromEuler(new THREE.Euler(...pd.tilt));
    bodies.push({ def: pd, c, r: pd.size, ext: shapeExtent(pd), q, group: new THREE.Group(), bag: new Bag() });
  });

  /* bodies */
  const sf = SURF[w.id] ?? { base: P[0].color };
  bodies.forEach((bd, i) => {
    const pd = bd.def; const g = bodyGeometry(pd);
    const own: Surf = i === 0 ? { ...sf } : { base: pd.color, hi: mix(pd.color, 0xffffff, 0.25) };
    if (pd.regions) own.bands = pd.regions;
    if (i > 0 && w.id === 'frostveil') own.snow = 0xf0f8ff;
    if (i > 0 && w.id === 'pond') { own.water = 0x2a7fb0; own.waterLevel = -0.35; }
    bd.bag.p(paintBody(g, own, i * 3.7 + w.id.length));
    bd.group.position.copy(bd.c); bd.group.quaternion.copy(bd.q); spin.add(bd.group);
  });

  const main = bodies[0];
  /* NB44: rings and far satellites shrink the main body in the lens, so its landmarks grow by how much of the frame the main body keeps */
  let layExt = main.ext; for (const bd of bodies) layExt = Math.max(layExt, bd.c.distanceTo(main.c) + bd.ext);
  const spread = Math.min(1.45, Math.max(1, Math.pow(layExt / Math.max(1e-3, main.ext), 0.7)));
  const decor = new Bag(); /* dressing in spin space */
  const anim: ((t: number) => void)[] = [];
  const glowMats: THREE.Material[] = [];

  /** place a prop bag on a body's surface along dir */
  const put = (bd: Body, dir: [number, number, number] | THREE.Vector3, bag: Bag, s = 1, spinA = 0, sink = 0.01) => {
    const d0 = Array.isArray(dir) ? new V(...dir) : dir; const dl = bd.q.clone().invert(); const d = d0.clone().applyQuaternion(dl);
    const { p, n } = surfPoint(bd, d, -sink * bd.r);
    const nn = n.applyQuaternion(bd.q); const pw = p.applyQuaternion(bd.q).add(bd.c);
    /* NB44: props stand upright (slightly leaned out along the surface) so they read as landmarks from the lens instead of pointing at the camera */
    const up = new V(0, 1, 0).multiplyScalar(0.72).addScaledVector(nn, 0.28).normalize();
    const m = frame(pw, up, s * bd.r * (bd === main ? spread : 1), spinA); decor.take(bag, m);
  };
  const dirOf = (a: number, y: number) => new V(Math.sin(a) * Math.cos(y), Math.sin(y), Math.cos(a) * Math.cos(y));
  /** directions spread over the camera-facing cap of the body */
  const cap = (k: number, n: number, yBase = 0.35, spread = 1.0) => { const a = k * 2.39996 + 0.7, rr = spread * Math.sqrt((k + 0.5) / n); return new V(Math.cos(a) * rr, yBase + Math.sin(a) * rr * 0.8, 1.0).normalize(); };
  const find = (bid: string) => bodies.find(b => b.def.id === bid);

  const id = w.id;
  const N = (n: number) => Math.max(2, Math.round(n * (low ? 0.6 : 1)));

  if (id === 'pond') {
    for (let k = 0; k < N(16); k++) { const b = new Bag(); b.p(lilyPad(0.07 + 0.03 * hash(k), 0.012, 0.26)); put(main, cap(k, 16, 0.25, 1.1), b, 1, k); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); for (const g of lotusParts(0.07, k % 2 ? { baseCol: 0xf0f0ff, midCol: 0xffffff, tipCol: 0xffffff } : {})) b.p(g); put(main, cap(k + 20, 8, 0.3, 0.9), b, 1, k); }
    { const b = new Bag(); torii(b); put(main, [0.05, 0.55, 0.83], b, 0.42); }
    for (const d of [[-0.55, 0.45, 0.7], [0.62, 0.4, 0.68], [-0.2, 0.05, 0.98]] as [number, number, number][]) { const b = new Bag(); lantern(b); put(main, d, b, 0.3); }
    for (let k = 0; k < N(7); k++) { const b = new Bag(); b.p(cattailReedGeo(low).scale(0.09, 0.11, 0.09)); put(main, dirOf(2.2 + k * 0.12, 0.1 + 0.08 * (k % 3)), b, 1, k); }
    const moon = find('moon'); if (moon) { for (let k = 0; k < N(5); k++) { const b = new Bag(); b.p(lilyPad(0.12, 0.02)); put(moon, cap(k + 3, 5, 0.6, 0.7), b, 1, k); } }
    const reed = find('reed'); if (reed) { for (let k = 0; k < 4; k++) { const b = new Bag(); b.p(cattailReedGeo(low).scale(0.16, 0.2, 0.16)); put(reed, cap(k, 4, 0.7, 0.6), b, 1, k); } }
    const hl = find('hollowLily'); if (hl) { for (const g of lotusParts(0.5, { baseCol: 0x7fc8a0, midCol: 0xa0e0b8, tipCol: 0xe0ffe8 })) hl.bag.p(g, at(0, 0, 0, 0, hl.r)); }
  } else if (id === 'sporegrove') {
    const caps = [0xc070ff, 0x5fe0d0, 0xff8ad0, 0xb08aff];
    for (let k = 0; k < N(7); k++) { const b = new Bag(); mushroom(b, 0.22 + 0.1 * hash(k), 0.16 + 0.06 * hash(k + 9), caps[k % 4], caps[k % 4]); put(main, cap(k, 7, 0.45, 0.95), b, 1, k); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); b.p(naturalRock(0.09, k + 2, { baseCol: 0x4a4060, topCol: 0x7a6a90 })); for (const m of mossCushion(0.07, 0.03, k, 0x3a6a5a, 0x70c0a0, low)) b.p(m.translate(0, 0.05, 0)); put(main, cap(k + 11, 6, 0.2, 1.0), b, 1, k); }
    const cube = find('cube'); if (cube) { for (let k = 0; k < 3; k++) { const b = new Bag(); mushroom(b, 0.3, 0.22, 0x5fe0d0, 0x5fe0d0); put(cube, [[0, 1, 0], [0.3, 0.8, 0.6], [-0.4, 0.8, 0.5]][k] as [number, number, number], b, 1, k); } }
    const ring = find('ring'); if (ring) { for (let k = 0; k < N(6); k++) { const b = new Bag(); mushroom(b, 0.2, 0.14, 0xffc070); const a = k / 6 * TAU; put(ring, [Math.cos(a), 0.9, Math.sin(a)], b, 1, k); } }
    const puff = find('puff'); if (puff) { for (let k = 0; k < 3; k++) { const b = new Bag(); mushroom(b, 0.26, 0.2, 0xd8a0ff, 0xd8a0ff); put(puff, cap(k, 3, 0.6, 0.6), b, 1, k); } }
    spores(spin, main.c, main.r * 1.6, low ? 30 : 70, 0xd8b0ff, anim);
  } else if (id === 'emberreach') {
    { const b = new Bag(); const cr = tor(0.2, 0.05, 24); cr.rotateX(Math.PI / 2); b.g(cr.translate(0, 0.03, 0), 0x3a201c, 0x6a3a2a, 0, 0.08); b.e(new THREE.CircleGeometry(0.17, S(20, 12)).rotateX(-Math.PI / 2).translate(0, 0.012, 0), 0xff5a10);
      b.e(cone(0.05, 0.12, 6).translate(0, 0.08, 0), 0xffb040); put(main, [0, 1, 0.15], b, 1.3); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.p(naturalRock(0.07 + 0.03 * hash(k), k + 4, { baseCol: 0x2a2022, topCol: 0x4a3a38 })); put(main, cap(k + 2, 7, 0.3, 1.0), b, 1, k); }
    for (const d of [[-0.5, 0.35, 0.8], [0.55, 0.3, 0.78]] as [number, number, number][]) { const b = new Bag(); brazier(b); put(main, d, b, 0.32); }
    const forge = find('forge'); if (forge) { const b = new Bag(); anvil(b, 0x3a3840, 0xffa040); put(forge, [0, 1, 0], b, 0.9);
      for (const d of [[0.7, 1, 0.6], [-0.7, 1, 0.5]] as [number, number, number][]) { const q = new Bag(); brazier(q); put(forge, d, q, 0.45); }
      for (const d of [[0.9, 0.3, -0.3], [-0.9, 0.3, -0.3]] as [number, number, number][]) { const q = new Bag(); q.g(cyl(0.08, 0.1, 0.5, 8).translate(0, 0.25, 0), 0x3a2a26, 0x6a4a3a, 0, 0.5); q.e(cyl(0.06, 0.06, 0.02, 8).translate(0, 0.5, 0), 0xff7a20); put(forge, d, q, 1); } }
    const crown = find('crown'); if (crown) { for (let k = 0; k < 5; k++) { const b = new Bag(); const a = k / 5 * TAU; b.g(cone(0.08, 0.3 + 0.1 * hash(k), 6).translate(0, 0.15, 0), 0x3a2020, 0x7a4030, 0, 0.3); b.e(cone(0.03, 0.08, 5).translate(0, 0.3 + 0.1 * hash(k), 0), 0xff8030); put(crown, [Math.cos(a) * 0.7, 0.7, Math.sin(a) * 0.7], b, 1, k); } }
    sparks(spin, main.c, main.r * 1.5, low ? 24 : 60, 0xffa050, anim);
  } else if (id === 'rift') {
    for (let k = 0; k < N(10); k++) { const b = new Bag(); b.p(lilyPad(0.08, 0.014)); const a = k / 10 * TAU; put(main, k % 2 ? cap(k, 10, 0.3, 1.0) : new V(Math.cos(a), 0.1, Math.sin(a)), b, 1, k); }
    { const b = new Bag(); torii(b, 0x6a2a7a, 0xff4be0); put(main, [0, 0.45, 0.9], b, 0.62); }
    { const b = new Bag(); torii(b, 0x4a1a5a, 0xb070ff); put(main, [0.2, 0.3, -0.93], b, 0.5, Math.PI); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); b.e(new THREE.OctahedronGeometry(0.05, 0).scale(0.5, 1.8, 0.3).translate(0, 0.1, 0), 0xff8af0); const a = k / 5 * TAU + 1; put(main, [Math.cos(a) * 0.9, -0.3, Math.sin(a) * 0.9], b, 1, k); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.e(new THREE.OctahedronGeometry(0.06 + 0.03 * hash(k), 0).scale(0.5, 1.6, 0.3).translate(0, 0.1, 0), k % 2 ? 0xff4be0 : 0xb070ff); put(main, cap(k + 7, 6, 0.4, 1.0), b, 1, k * 0.7); }
  } else if (id === 'beyond') {
    /* Past the Gates: the Gate Court of torii under the Shadow Veil */
    for (let k = 0; k < 9; k++) { const b = new Bag(); torii(b, k === 4 ? 0xe8b84a : 0xc83a2a, 0xffe0a0); const a = -1.25 + k * 0.31; put(main, dirOf(a, 0.12), b, 0.3, -a); }
    { const b = new Bag(); b.g(cyl(0.8, 0.86, 0.05, 28).translate(0, 0.025, 0), 0xa89c78, 0xd8cca0, 0, 0.05); b.e(tor(0.62, 0.015, 32).rotateX(Math.PI / 2).translate(0, 0.055, 0), 0xffd070); put(main, [0, 0.1, 1], b, 1); }
    { const b = new Bag(); torii(b, 0xf0c850, 0xfff4c0); put(main, [0, 0.62, 0.78], b, 0.42); }
    for (const d of [[-0.45, 0.55, 0.7], [0.45, 0.55, 0.7]] as [number, number, number][]) { const b = new Bag(); lantern(b, 0xffd890); put(main, d, b, 0.3); }
    for (const d of [[-0.8, 0.3, 0.5], [0.8, 0.3, 0.5]] as [number, number, number][]) { const b = new Bag(); lantern(b, 0xffd890); put(main, d, b, 0.26); }
    const veil = find('veil'); if (veil) { for (let k = 0; k < N(6); k++) { const b = new Bag(); mushroom(b, 0.2, 0.14, 0x8aa0d0, 0x7a90d0); put(veil, cap(k, 6, 0.1, 1.0), b, 1, k); }
      for (let k = 0; k < 3; k++) { const b = new Bag(); crystal(b, 0.5, 0x90a0ff, 0x8090ff); put(veil, cap(k + 9, 3, 0.5, 0.6), b, 1, k); } }
    stardust(spin, main.r * 2.2, low ? 60 : 140, 0xffe8b0, anim);
  } else if (id === 'waystone') {
    const belt = main;
    for (let k = 0; k < N(9); k++) { const b = new Bag(); standingStone(b, 0.5 + 0.2 * hash(k), k, 0x6a7080, 0x3ad0c0); const a = -1.3 + k * 0.33; put(belt, [Math.sin(a), 0.85, Math.cos(a)], b, 0.36, -a); }
    for (let k = 0; k < N(4); k++) { const b = new Bag(); cairn(b, k + 1); const a = -0.9 + k * 0.6; put(belt, [Math.sin(a), 0.6, Math.cos(a)], b, 0.4, a); }
    { const b = new Bag(); arch(b, 0.7, 0.6, 0x8a8478, 0x3ad0c0); put(belt, [0.1, 0.95, 1], b, 0.42, -0.1); }
    const comp = find('compass'); if (comp) { const b = new Bag(); b.c(cyl(0.3, 0.32, 0.04, 16).translate(0, 0.02, 0), 0x8a8070); b.e(box(0.04, 0.02, 0.5).translate(0, 0.05, 0), 0x3ad0c0); b.e(box(0.5, 0.02, 0.04).translate(0, 0.05, 0), 0xffe0a0); put(comp, [0, 1, 0], b, 1); }
    const cairnC = find('cairn'); if (cairnC) { for (let k = 0; k < 4; k++) { const b = new Bag(); cairn(b, k + 7); put(cairnC, cap(k, 4, 0.6, 0.7), b, 1.2, k); } }
  } else if (id === 'mossmere') {
    for (let k = 0; k < N(9); k++) { const b = new Bag(); for (const m of mossCushion(0.1 + 0.04 * hash(k), 0.05, k, 0x2c6434, 0x64b054, low)) b.p(m); put(main, cap(k, 9, 0.55, 0.95), b, 1, k); }
    for (let k = 0; k < 3; k++) { const b = new Bag(); tree(b, 0.1, 0x3f8a4a, k + 2); put(main, [[-0.5, 0.8, 0.5], [0.45, 0.85, 0.45], [0.05, 0.95, 0.3]][k] as [number, number, number], b, 1, k); }
    for (let k = 0; k < N(4); k++) { const b = new Bag(); bamboo(b, 0.5, k); const a = k / N(4) * TAU + 0.5; put(main, [Math.sin(a), 0.3, Math.cos(a)], b, 0.7, -a); }
    for (let k = 0; k < 3; k++) { const b = new Bag(); tree(b, 0.09, 0x4f9a4a, k + 8); const a = k / 3 * TAU + 1.4; put(main, [Math.sin(a), 0.55, Math.cos(a)], b, 1, k); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); for (const m of mossCushion(0.12, 0.05, k + 20, 0x2c6434, 0x70c060, low)) b.p(m); const a = k / 5 * TAU; put(main, [Math.sin(a), 0.95, Math.cos(a)], b, 1, k); }
    for (let k = 0; k < N(4); k++) { const b = new Bag(); crystal(b, 0.22, 0x5fe0a0, 0x4ff0b0); put(main, cap(k + 14, 4, 0.4, 0.9), b, 1, k); }
    const wisp = find('wisp'); if (wisp) wisps(spin, wisp, low ? 6 : 12, 0x9ffff0, anim);
  } else if (id === 'meadow') {
    for (const bd of bodies.filter(b => b.def.shape === 'cylinder')) {
      for (let k = 0; k < N(8); k++) { const b = new Bag(); b.p(grassTuftGeo(low).scale(0.05, 0.07, 0.05)); const a = k / 8 * TAU + 0.3; put(bd, [Math.cos(a) * 0.8, 1, Math.sin(a) * 0.8], b, 1.0, k); }
    }
    const top = bodies.filter(b => b.def.shape === 'cylinder').sort((a, b) => b.c.y - a.c.y)[1] ?? main;
    { const b = new Bag(); lantern(b, 0xffe090, 0xb8a070); put(top, [0, 1, 0], b, 1.4); const q = new Bag(); arch(q, 0.6, 0.5, 0xc8a060, 0xffd890); put(top, [0, 0.6, 0.8], q, 1.2); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('kite'))) { const b = new Bag(); b.c(new THREE.OctahedronGeometry(0.5, 0).scale(1, 1.3, 0.12), bd.def.color); b.c(box(0.03, 0.9, 0.02).translate(0, -1, 0), 0xf0e0c0); bd.bag.take(b); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); b.p(naturalRock(0.06, k, { baseCol: 0x7a7060, topCol: 0xa0988a })); put(bodies[0], dirOf(-1 + k * 0.5, 0.1), b, 1, k); }
  } else if (id === 'reeds') {
    for (let k = 0; k < N(14); k++) { const b = new Bag(); b.p(cattailReedGeo(low).scale(0.08, 0.1, 0.08)); const a = k / 14 * TAU; put(main, [Math.cos(a), 0.15 + 0.1 * (k % 2), Math.sin(a)], b, 1, k); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.p(steppingStone(0.08, 0.03, k, 0x7a7870, 0xb0aea4)); put(main, dirOf(-0.8 + k * 0.3, 0.02), b, 1, k); }
    { const b = new Bag(); b.g(cyl(0.5, 0.5, 0.02, 24).translate(0, 0.01, 0), 0x3a7a8a, 0x6ab0b8, 0, 0.02); put(main, [0, 1, 0], b, 1); }
    { const b = new Bag(); torii(b, 0xc83a2a); put(main, [0, 1, 0.2], b, 0.5); }
  } else if (id === 'drift') {
    for (let k = 0; k < N(14); k++) { const b = new Bag(); b.p(lilyPad(0.06 + 0.02 * hash(k), 0.012)); const a = k / 14 * TAU; put(main, k % 2 ? cap(k, 14, 0.35, 1.05) : new V(Math.cos(a), 0.05 + 0.1 * (k % 3), Math.sin(a)), b, 1, k); }
    for (const bd of bodies.filter(b => /^(hop|flutter|cipher|below)$/.test(b.def.id))) { const b = new Bag(); crystal(b, 0.5, 0x8fe0ff, 0x8fd8ff); put(bd, [0, 1, 0], b, 1, 0);
      for (let k = 0; k < 3; k++) { const q = new Bag(); q.p(lilyPad(0.16, 0.02)); put(bd, cap(k, 3, 0.5, 0.7), q, 1, k); } }
    /* floating shard isles drifting over the lake, with a reed tuft and a lantern each */
    for (let k = 0; k < N(5); k++) { const b = new Bag(); b.g(cone(0.2, 0.22, 7).rotateX(Math.PI).translate(0, -0.08, 0), 0x3a4a5a, 0x6a7a8a, -0.3, 0.02); b.g(cyl(0.21, 0.2, 0.05, 12).translate(0, 0.025, 0), 0x3a7a5a, 0x6ab08a, 0, 0.05);
      b.p(cattailReedGeo(low).scale(0.1, 0.14, 0.1).translate(-0.06, 0.05, 0)); lantern(b, 0xbfe8ff); 
      const a = -1.1 + k * 0.55; put(main, [Math.sin(a) * 0.95, 0.25 + 0.3 * (k % 2), Math.cos(a) * 0.95], b, 0.5, -a, -0.1); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); for (const g of lotusParts(0.08, k % 2 ? { baseCol: 0xf0f0ff, midCol: 0xffffff, tipCol: 0xffffff } : {})) b.p(g); const a = -0.9 + k * 0.45; put(main, [Math.sin(a) * 0.9, -0.25 - 0.1 * (k % 2), Math.cos(a) * 0.9], b, 1, k); }
    const bell = find('bell'); if (bell) { const b = new Bag(); b.g(new THREE.SphereGeometry(0.22, 12, 8, 0, TAU, 0, Math.PI / 2).translate(0, 0.08, 0), 0x8a6a2a, 0xe8c060, 0.08, 0.3); b.c(cyl(0.26, 0.26, 0.04, 14).translate(0, 0.08, 0), 0xc8a040); b.c(cyl(0.03, 0.03, 0.1, 6).translate(0, 0.34, 0), 0x8a6a2a); put(bell, [0, 1, 0], b, 1); }
    for (const bd of bodies.slice(1, 5)) { const a = main.c.clone().add(new V(0, main.r * 0.7, 0)), b2 = bd.c; const mid = a.clone().lerp(b2, 0.5); mid.y -= main.r * 0.15;
      decor.e(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(a, mid, b2), S(14, 8), main.r * 0.012, 4, false), 0xbfe8ff); }
  } else if (id === 'frostveil') {
    for (let k = 0; k < N(7); k++) { const b = new Bag(); crystal(b, 0.75 + 0.3 * hash(k), 0xd8f0ff, 0x9fe8ff); put(main, cap(k, 7, 0.35, 0.95), b, 1, k); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); crystal(b, 0.6 + 0.25 * hash(k + 4), 0xe4f6ff, 0xa8ecff); const a = k / 5 * TAU + 0.4; put(main, [Math.cos(a), -0.15 + 0.1 * (k % 2), Math.sin(a)], b, 1, k); }
    for (let k = 0; k < N(4); k++) { const b = new Bag(); b.g(cone(0.24, 0.62, 7).translate(0, 0.3, 0), 0x8aa8c4, 0xe8f4ff, 0, 0.62); b.g(cone(0.13, 0.26, 7).translate(0, 0.52, 0), 0xf4fbff, 0xffffff, 0.4, 0.66); put(main, cap(k + 9, 4, 0.2, 1.0), b, 1, k); }
    aurora(spin, main.r * 1.35, [0x4ff0d8, 0x8a7aff, 0x6fffc0], low);
    const cube = find('icecube'); if (cube) { const b = new Bag(); crystal(b, 0.6, 0xe0f4ff, 0xbfe8ff); put(cube, [0, 1, 0], b, 1); }
  } else if (id === 'sunfield') {
    { const b = new Bag(); ziggurat(b, 0.36, 4, 0xd8b070); put(main, [0, 1, 0.3], b, 1.3); }
    for (const d of [[-0.55, 0.8, 0.35], [0.55, 0.8, 0.35], [-0.3, 0.85, -0.45], [0.3, 0.85, -0.45]] as [number, number, number][]) { const b = new Bag(); obelisk(b, 0.7, 0xd8b070, 0xffd060); put(main, d, b, 0.8); }
    { const b = new Bag(); b.e(new THREE.CircleGeometry(0.42, S(32, 18)), 0xffd060); b.e(new THREE.RingGeometry(0.46, 0.52, S(32, 18)), 0xffb840); decor.take(b, new THREE.Matrix4().makeTranslation(main.c.x, main.c.y + main.r * 1.75, main.c.z - main.r * 0.6)); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.g(sph(0.14, 12, 8).scale(1.8, 0.25, 0.8).translate(0, 0.01, 0), 0xc89858, 0xf0cc84, 0, 0.04); put(main, cap(k + 3, 6, 0.75, 0.8), b, 1, k * 0.8); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.g(sph(0.14, 12, 8).scale(1.8, 0.25, 0.8).translate(0, 0.01, 0), 0xc89858, 0xf0cc84, 0, 0.04); put(main, cap(k + 3, 6, 0.25, 1.05), b, 1, k * 0.8); }
    const sun = find('sunisle'); if (sun) { const disc = new THREE.Mesh(new THREE.CircleGeometry(sun.r * 2.2, S(32, 18)), new THREE.MeshBasicMaterial({ color: 0xffd060, transparent: true, opacity: 0.55, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); disc.position.copy(sun.c); spin.add(disc); }
  } else if (id === 'vault') {
    { const b = new Bag(); b.g(new THREE.SphereGeometry(0.42, S(20, 12), S(12, 8), 0, TAU, 0, Math.PI / 2).translate(0, 0.02, 0), 0xb8902a, 0xffe080, 0, 0.42); b.e(sph(0.06, 8, 6).translate(0, 0.46, 0), 0xfff0b0); put(main, [0, 1, 0], b, 1.1); }
    { const b = new Bag(); b.g(cyl(0.36, 0.36, 0.08, 24).rotateX(Math.PI / 2).translate(0, 0.36, 0.02), 0x8a7030, 0xe8c860, 0, 0.72); b.e(tor(0.24, 0.02, 28).translate(0, 0.36, 0.07), 0x7fffd0); b.e(sph(0.07, 10, 8).translate(0, 0.36, 0.08), 0x9fffe0);
      for (let k = 0; k < 6; k++) { const a = k / 6 * TAU; b.c(cyl(0.025, 0.025, 0.08, 6).rotateX(Math.PI / 2).translate(Math.cos(a) * 0.3, 0.36 + Math.sin(a) * 0.3, 0.07), 0xffe080); } put(main, [0, 0.1, 1], b, 1.0); }
    for (const d of [[-0.8, 0.4, 0.5], [0.8, 0.4, 0.5]] as [number, number, number][]) { const b = new Bag(); arch(b, 0.5, 0.45, 0xd8b860, 0x7fffd0); put(main, d, b, 0.9); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('tick'))) { const t = tor(bd.r * 1.1, bd.r * 0.06, 24); t.rotateX(Math.PI / 2); bd.bag.e(t, 0xffe080); }
  } else if (id === 'toll') {
    for (let k = 0; k < N(8); k++) { const a = -1.4 + k * 0.4; const b = new Bag(); lantern(b, 0xffc04a, 0x5a5060); put(main, [Math.sin(a), 0.9, Math.cos(a)], b, 0.32, -a); }
    for (let k = 0; k < 4; k++) { const a = -1.0 + k * 0.66; const b = new Bag(); arch(b, 0.7, 0.55, 0x6a6070, 0xff4be0); put(main, [Math.sin(a), 0.95, Math.cos(a)], b, 0.34, -a + Math.PI / 2); }
    const sp = find('spire'); if (sp) { const b = new Bag(); b.g(rbox(0.7, 0.4, 0.06, 0.02).translate(0, 0.9, 0), 0x3a2a3a, 0x6a4a5a, 0.7, 1.1); b.e(box(0.6, 0.05, 0.01).translate(0, 0.95, 0.035), 0xff4be0); b.e(box(0.4, 0.04, 0.01).translate(0, 0.84, 0.035), 0xffc04a); put(sp, [0, 1, 0], b, 1); }
  } else if (id === 'root') {
    for (let k = 0; k < N(8); k++) { const b = new Bag(); rootArch(b, 0.5 + 0.2 * hash(k), 0.035, k, 0x5a4030); put(main, cap(k, 8, 0.6, 0.95), b, 1, k * 1.3); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); const pts = [new V(0, 0, 0), new V(0.1, 0.01, 0.12), new V(0.02, 0.01, 0.26), new V(0.14, 0.01, 0.4)]; b.e(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.012, 4, false), 0x8fffa0); put(main, cap(k + 5, 6, 0.45, 0.9), b, 1, k); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('leg'))) { bd.bag.g(cyl(bd.r * 0.8, bd.r * 1.2, bd.ext * 1.2, 8).translate(0, -bd.ext * 0.4, 0), 0x4a3a26, 0x6a5438, -bd.ext, bd.ext * 0.2); }
    const shore = find('shore'); if (shore) { for (let k = 0; k < 4; k++) { const b = new Bag(); b.p(lilyPad(0.14, 0.02)); put(shore, cap(k, 4, 0.6, 0.7), b, 1, k); } }
  } else if (id === 'echoes') {
    { const b = new Bag(); b.e(cone(0.12, 0.4, 8).translate(0, 0.2, 0), 0xffb050); b.e(cone(0.06, 0.26, 6).translate(0, 0.2, 0), 0xfff4c0); put(main, [0, 0.8, 0.6], b, 1.2); }
    for (let k = 0; k < 3; k++) { const b = new Bag(); anvil(b, 0x4a4650, 0xff8a3a); put(main, dirOf(-0.8 + k * 0.8, 0.3), b, 0.6, 0); }
    for (let k = 0; k < 3; k++) { const b = new Bag(); arch(b, 0.5, 0.5, 0x8a6a5a, 0xffc890); put(main, dirOf(-0.6 + k * 0.6, 0.75), b, 0.8, 0); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('ghost'))) { for (let k = 0; k < 3; k++) { const b = new Bag(); if (bd.def.id === 'ghostgrove') mushroom(b, 0.3, 0.2, 0x9a8aff, 0x9a8aff); else b.p(lilyPad(0.16, 0.02)); put(bd, cap(k, 3, 0.6, 0.6), b, 1, k); } }
  } else if (id === 'epoch') {
    for (let k = 0; k < 3; k++) { const rr = main.r * (1.25 + k * 0.2); const ring = new THREE.Mesh(tor(rr, main.r * 0.018, 64), new THREE.MeshBasicMaterial({ color: k === 1 ? 0x8aff9a : 0x8ab0ff, transparent: true, opacity: 0.8, toneMapped: false }));
      ring.rotation.x = Math.PI / 2 + (k - 1) * 0.45; ring.rotation.z = k * 0.5; ring.position.copy(main.c); spin.add(ring); anim.push(t => { ring.rotation.z = k * 0.5 + t * (0.2 + k * 0.1) * (k % 2 ? -1 : 1); }); }
    for (let k = 0; k < N(6); k++) { const b = new Bag(); standingStone(b, 0.45, k, 0x7a8090, 0x8ab0ff); const a = -1.2 + k * 0.48; put(main, [Math.sin(a), 0.05 + 0.12 * (k % 2), Math.cos(a)], b, 1.5, -a); }
    const dais = find('dais'); if (dais) { const b = new Bag(); b.g(cyl(0.4, 0.45, 0.12, 16).translate(0, 0.06, 0), 0x4a4a5a, 0x7a7a8a, 0, 0.12); const t = tor(0.3, 0.02, 24); t.rotateX(Math.PI / 2); b.e(t.translate(0, 0.13, 0), 0x8aff9a); put(dais, [0, 1, 0], b, 1); }
  } else if (id === 'current') {
    for (let k = 0; k < 3; k++) { const pts: THREE.Vector3[] = []; const turns = 2.2, n = 60; for (let i = 0; i <= n; i++) { const t = i / n, a = t * TAU * turns + k * TAU / 3, rr = main.r * (1.2 + t * 0.9); pts.push(new V(Math.cos(a) * rr, (t - 0.5) * main.r * 1.6 + (k - 1) * main.r * 0.1, Math.sin(a) * rr)); }
      const m = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), S(80, 40), main.r * 0.035, 5, false), new THREE.MeshBasicMaterial({ color: k === 1 ? 0x7fe8ff : 0x4fc0ff, transparent: true, opacity: 0.75, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false }));
      spin.add(m); anim.push(t => { (m.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.3 * Math.sin(t * 1.6 + k); }); }
    for (let k = 0; k < N(5); k++) { const b = new Bag(); const pts: THREE.Vector3[] = []; for (let i = 0; i <= 24; i++) { const t = i / 24, a = t * TAU * 1.8; pts.push(new V(Math.cos(a) * t * 0.16, 0.012, Math.sin(a) * t * 0.16)); } b.e(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 30, 0.012, 4, false), 0x9ff8ff); put(main, cap(k, 5, 0.5, 0.9), b, 1, k); }
  } else if (id === 'nebula') {
    nebulaCloud(spin, main.c, main.r, low ? 160 : 420, anim);
    for (let k = 0; k < N(5); k++) { const b = new Bag(); crystal(b, 0.85, 0xd0a0ff, 0xc890ff); b.g(cyl(0.12, 0.16, 0.06, 8).translate(0, 0.02, 0), 0x6a5a80, 0x9a8ab0, 0, 0.06); put(main, cap(k, 5, 0.3, 0.95), b, 1, k); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('star'))) { const b = new Bag(); const a = new THREE.OctahedronGeometry(bd.r * 0.38, 0).scale(1, 1.6, 1); bd.bag.e(a.translate(0, bd.r * 1.05, 0), new THREE.Color(bd.def.color).lerp(new THREE.Color(0xffffff), 0.35).getHex()); }
    { const b = new Bag(); arch(b, 0.5, 0.45, 0x8a78b0, 0xffb0f0); put(main, [0, 0.2, 1], b, 1.1); }
    const dark = find('dark'); if (dark) { for (let k = 0; k < 4; k++) { const b = new Bag(); b.e(sph(0.05, 6, 5), 0xf0d8ff); put(dark, cap(k, 4, 0.5, 0.8), b, 1); } }
  } else if (id === 'deeds') {
    for (let k = 0; k < 3; k++) { const b = new Bag(); tablet(b, 0.5, 0x8a8494, 0xffd060); put(main, [[0, 1, 0.2], [-0.5, 1, 0.3], [0.5, 1, 0.3]][k] as [number, number, number], b, 1.0, 0); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('isle'))) { const b = new Bag(); tablet(b, 0.55, bd.def.color, 0xffe090); put(bd, [0, 0.8, 0.6], b, 1.1, 0);
      const seam = tor(bd.ext * 1.02, bd.ext * 0.02, 32); seam.rotateX(Math.PI / 2); bd.bag.e(seam, 0xffd060); }
    for (const bd of bodies.filter(b => b.def.id.startsWith('fake'))) { bd.bag.e(new THREE.OctahedronGeometry(bd.r * 0.3, 0).translate(0, bd.r * 1.1, 0), 0xd8c8ff); }
  } else if (id === 'continent') {
    for (let k = 0; k < 10; k++) { const a = k / 10 * TAU + 0.15; const b = new Bag(); torii(b, k === 9 ? 0xf0c850 : 0xc83a2a, 0xffe0a0); put(main, [Math.sin(a), 0.92, Math.cos(a)], b, 0.2, -a + Math.PI / 2); }
    for (let k = 0; k < N(9); k++) { const a = k / 9 * TAU + 0.5; const b = new Bag(); tree(b, 0.05, [0x4f9a5a, 0x6a8a4a, 0x8a7a4a][k % 3], k + 1); put(main, [Math.sin(a), 0.75, Math.cos(a)], b, 1, k); }
    for (let k = 0; k < N(6); k++) { const a = k / 6 * TAU + 0.2; const b = new Bag(); b.g(cyl(0.2, 0.26, 0.06, 12).translate(0, 0.03, 0), 0x5a8a50, 0x8fc080, 0, 0.06); b.g(cyl(0.12, 0.16, 0.05, 12).translate(0, 0.085, 0), 0x5a8a50, 0x9fd08a, 0.06, 0.11); put(main, [Math.sin(a), 0.95, Math.cos(a)], b, 1.0, k); }
    const tenth = find('tenth'); if (tenth) { const b = new Bag(); torii(b, 0xf0c850, 0xfff4c0); put(tenth, [0, 0.6, 0.8], b, 0.6); }
    const court = find('court'); if (court) { for (const d of [[-0.4, 0.8, 0.5], [0.4, 0.8, 0.5]] as [number, number, number][]) { const b = new Bag(); lantern(b, 0xffc04a, 0x5a5060); put(court, d, b, 0.4); } }
  } else if (id === 'summerland') {
    for (let k = 0; k < N(14); k++) { const b = new Bag(); b.p(grassTuftGeo(low).scale(0.07, 0.09, 0.07)); const a = k / 14 * TAU; put(main, k % 2 ? cap(k, 14, 0.4, 1.0) : new V(Math.cos(a), 0.05, Math.sin(a)), b, 1, k); }
    for (let k = 0; k < 6; k++) { const b = new Bag(); tree(b, 0.15, [0x5aa84a, 0x7ab84a, 0x4a9a5a][k % 3], k + 3); const a = k / 6 * TAU + 0.3; put(main, [Math.cos(a) * 0.8, 0.35 + 0.25 * (k % 2), Math.sin(a) * 0.8], b, 1, k); }
    for (let k = 0; k < N(10); k++) { const b = new Bag(); const col = [0xffe060, 0xff8ab0, 0xffffff, 0xffb040][k % 4]; b.c(cyl(0.008, 0.01, 0.1, 4).translate(0, 0.05, 0), 0x3f8a34); for (let j = 0; j < 5; j++) { const a = j / 5 * TAU; b.c(sph(0.025, 6, 4).scale(1.4, 0.5, 1).translate(Math.cos(a) * 0.03, 0.105, Math.sin(a) * 0.03), col); } b.e(sph(0.014, 6, 4).translate(0, 0.11, 0), 0xfff0a0); put(main, cap(k + 21, 10, 0.2, 1.05), b, 1, k); }
    { const b = new Bag(); torii(b, 0xf0b83a, 0xfff4c0); put(main, [0, 0.55, 0.83], b, 0.5); }
    { const b = new Bag(); lantern(b, 0xffe090); put(main, [-0.5, 0.45, 0.75], b, 0.34); }
    { const b = new Bag(); lantern(b, 0xffe090); put(main, [0.5, 0.45, 0.75], b, 0.34); }
    { const sun = new THREE.Mesh(new THREE.CircleGeometry(main.r * 0.55, S(32, 18)), new THREE.MeshBasicMaterial({ color: 0xffd870, transparent: true, opacity: 0.7, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false })); sun.position.set(main.c.x - main.r * 1.5, main.c.y + main.r * 1.25, main.c.z - main.r * 1.2); spin.add(sun); }
    stardust(spin, main.r * 1.9, low ? 40 : 90, 0xfff0b0, anim);
  } else {
    for (let k = 0; k < N(6); k++) { const b = new Bag(); b.p(naturalRock(0.08, k, {})); put(main, cap(k, 6, 0.4, 1.0), b, 1, k); }
  }

  /* finish bodies: one toon body + one glow mesh per body */
  for (const bd of bodies) {
    if (bd.bag.solid.length) { const m = new THREE.Mesh(mergeGeometries(bd.bag.solid)!, toon(0xffffff, false, { vertexColors: true })); bd.bag.solid.forEach(g => g.dispose()); bd.group.add(m); }
    if (bd.bag.glow.length) { const m = new THREE.Mesh(mergeGeometries(bd.bag.glow)!, new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false })); bd.bag.glow.forEach(g => g.dispose()); m.name = 'telGlow'; bd.group.add(m); }
    const mo = bd.def.motion;
    if (mo?.spin && bd !== main) { const ax = new V(...mo.spin.axis).normalize(), rate = mo.spin.rate || 0.3; anim.push(t => bd.group.quaternion.copy(bd.q).multiply(new THREE.Quaternion().setFromAxisAngle(ax, t * rate))); }
  }
  if (decor.solid.length) { const m = new THREE.Mesh(mergeGeometries(decor.solid)!, toon(0xffffff, false, { vertexColors: true })); decor.solid.forEach(g => g.dispose()); spin.add(m); }
  if (decor.glow.length) { const mat = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false }); const m = new THREE.Mesh(mergeGeometries(decor.glow)!, mat); decor.glow.forEach(g => g.dispose()); m.name = 'telGlow'; spin.add(m); glowMats.push(mat); }

  /* atmosphere rim in the world's grade colour */
  const atm = atmosphere(new THREE.Color(grade.silGlow), low); atm.scale.setScalar(main.ext * 1.16); atm.position.copy(main.c); spin.add(atm);

  /* fit the whole miniature into the lens: centre it and scale to a fixed radius */
  spin.updateMatrixWorld(true);
  const bb = new THREE.Box3().setFromObject(spin); const ctr = bb.getCenter(new V()), size = bb.getSize(new V());
  const radius = Math.max(size.x, size.y, size.z * 0.8) / 2 || 1;
  const fit = 3.3 / radius;
  spin.position.copy(ctr).multiplyScalar(-fit); spin.scale.setScalar(fit);
  /* point sizes are in world units and ignore the parent scale, so shrink them by the same fit factor */
  spin.traverse(o => { const q = o as THREE.Points; if (q.isPoints) (q.material as THREE.PointsMaterial).size *= fit; });
  /* stacked worlds (a satellite high above the main body: Past the Gates, Windsong, Epoch…) are tipped forward so the lens looks onto the main world's face, not down on its pole */
  let stack = 0; for (const bd of bodies) stack = Math.max(stack, (bd.c.y - main.c.y) / Math.max(1, main.ext));
  root.rotation.x = stack > 1.2 ? -0.42 : 0.3;

  root.userData.radius = 3.3; root.userData.bodies = bodies.length;
  let t0 = -1;
  root.userData.tick = (t: number) => {
    if (t0 < 0) t0 = t; spin.rotation.y = 0.08 + (t - t0) * 0.07; /* slow, starting near the dressed face so landmarks stay in view */
    for (const f of anim) f(t);
    const pulse = 0.84 + 0.16 * Math.sin(t * 1.7);
    for (const m of glowMats) (m as THREE.MeshBasicMaterial).color.setScalar(pulse);
  };
  return root;
}

/* ---------------- atmosphere + ambience ---------------- */
function atmosphere(col: THREE.Color, low: boolean) {
  return new THREE.Mesh(new THREE.SphereGeometry(1, low ? 20 : 32, low ? 14 : 22), new THREE.ShaderMaterial({
    transparent: true, depthWrite: false, side: THREE.BackSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uCol: { value: col }, uTime: shared.uTime },
    vertexShader: 'varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
    fragmentShader: 'uniform vec3 uCol; uniform float uTime; varying vec3 vN; varying vec3 vV; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 3.2); float k = 0.9 + 0.1 * sin(uTime * 0.8); gl_FragColor = vec4(uCol * f * 1.6 * k, f); }',
  }));
}
let dotTex: THREE.Texture | null = null;
function pointsObj(pts: number[], cols: number[], size: number) {
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(cols, 3));
  if (!dotTex) { const cv = document.createElement('canvas'); cv.width = cv.height = 32; const cx = cv.getContext('2d')!; const grd = cx.createRadialGradient(16, 16, 0, 16, 16, 16); grd.addColorStop(0, 'rgba(255,255,255,1)'); grd.addColorStop(0.4, 'rgba(255,255,255,0.5)'); grd.addColorStop(1, 'rgba(255,255,255,0)'); cx.fillStyle = grd; cx.fillRect(0, 0, 32, 32); dotTex = new THREE.CanvasTexture(cv); }
  const p = new THREE.Points(g, new THREE.PointsMaterial({ size, map: dotTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
  p.frustumCulled = false; return p;
}
function spores(parent: THREE.Object3D, c: THREE.Vector3, r: number, n: number, col: number, anim: ((t: number) => void)[]) {
  const pts: number[] = [], cols: number[] = [], base: THREE.Vector3[] = [], cc = new THREE.Color(col);
  for (let i = 0; i < n; i++) { const p = new V(hash(i * 1.3) - 0.5, hash(i * 2.1 + 5) - 0.5, hash(i * 3.7 + 9) - 0.5).multiplyScalar(2 * r).add(c); base.push(p); pts.push(p.x, p.y, p.z); cols.push(cc.r, cc.g, cc.b); }
  const o = pointsObj(pts, cols, r * 0.05); parent.add(o);
  anim.push(t => { const a = o.geometry.attributes.position as THREE.BufferAttribute; base.forEach((p, i) => a.setXYZ(i, p.x + Math.sin(t * 0.6 + i) * r * 0.05, p.y + Math.sin(t * 0.4 + i * 1.7) * r * 0.06, p.z)); a.needsUpdate = true; });
}
function sparks(parent: THREE.Object3D, c: THREE.Vector3, r: number, n: number, col: number, anim: ((t: number) => void)[]) {
  const pts: number[] = [], cols: number[] = [], base: THREE.Vector3[] = [], cc = new THREE.Color(col);
  for (let i = 0; i < n; i++) { const p = new V((hash(i * 1.9) - 0.5) * 1.6 * r, 0, (hash(i * 2.7 + 3) - 0.5) * 1.6 * r).add(c); base.push(p); pts.push(p.x, p.y, p.z); const k = 0.6 + 0.4 * hash(i); cols.push(cc.r * k, cc.g * k, cc.b * k); }
  const o = pointsObj(pts, cols, r * 0.025); parent.add(o);
  anim.push(t => { const a = o.geometry.attributes.position as THREE.BufferAttribute; base.forEach((p, i) => { const f = (t * 0.25 + hash(i * 4.1)) % 1; a.setXYZ(i, p.x + Math.sin(t + i) * r * 0.04, c.y - r * 0.2 + f * r * 1.8, p.z); }); a.needsUpdate = true; });
}
function stardust(parent: THREE.Object3D, r: number, n: number, col: number, anim: ((t: number) => void)[]) {
  const pts: number[] = [], cols: number[] = [], cc = new THREE.Color(col);
  for (let i = 0; i < n; i++) { const a = i / n * TAU * 3 + hash(i) * 0.3, rr = r * (0.75 + 0.25 * hash(i * 2.2)); pts.push(Math.cos(a) * rr, (hash(i * 3.3) - 0.5) * r * 0.25 - r * 0.1, Math.sin(a) * rr); const k = 0.5 + 0.5 * hash(i * 5); cols.push(cc.r * k, cc.g * k, cc.b * k); }
  const o = pointsObj(pts, cols, r * 0.035); parent.add(o); anim.push(t => { o.rotation.y = -t * 0.15; });
}
function wisps(parent: THREE.Object3D, ring: Body, n: number, col: number, anim: ((t: number) => void)[]) {
  const pts: number[] = [], cols: number[] = [], cc = new THREE.Color(col), R = ring.def.size;
  for (let i = 0; i < n; i++) { const a = i / n * TAU; pts.push(ring.c.x + Math.cos(a) * R, ring.c.y + (ring.def.tube ?? 2) * 1.2, ring.c.z + Math.sin(a) * R); cols.push(cc.r, cc.g, cc.b); }
  const o = pointsObj(pts, cols, R * 0.08); parent.add(o); anim.push(t => { o.rotation.y = t * 0.3; });
}
function aurora(parent: THREE.Object3D, r: number, cols: number[], low: boolean) {
  const g = new THREE.CylinderGeometry(r, r * 1.08, r * 0.55, low ? 32 : 64, 1, true);
  const m = new THREE.Mesh(g, new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, fog: false,
    uniforms: { uTime: shared.uTime, uA: { value: new THREE.Color(cols[0]) }, uB: { value: new THREE.Color(cols[1]) }, uC: { value: new THREE.Color(cols[2]) } },
    vertexShader: 'varying vec2 vUv; void main(){ vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: 'uniform float uTime; uniform vec3 uA, uB, uC; varying vec2 vUv; void main(){ float w = sin(vUv.x * 40.0 + uTime * 0.6) * 0.5 + 0.5; float band = sin(vUv.x * 17.0 - uTime * 0.35) * 0.5 + 0.5; float v = smoothstep(0.0, 0.25, vUv.y) * (1.0 - smoothstep(0.45, 1.0, vUv.y)); float a = v * (0.25 + 0.55 * w * band); vec3 c = mix(uA, uB, band); c = mix(c, uC, w * 0.5); gl_FragColor = vec4(c, a * 0.8); }',
  }));
  m.position.y = r * 0.55; parent.add(m);
}
function nebulaCloud(parent: THREE.Object3D, c: THREE.Vector3, r: number, n: number, anim: ((t: number) => void)[]) {
  const pts: number[] = [], cols: number[] = [], pal = [0xd08aff, 0xff9ad8, 0x8a7aff, 0xffd0f0].map(h => new THREE.Color(h));
  for (let i = 0; i < n; i++) { const a = hash(i * 1.7) * TAU, rr = r * (1.25 + 0.9 * Math.pow(hash(i * 2.9), 0.7)), y = (hash(i * 4.3) - 0.5) * r * 0.9;
    pts.push(c.x + Math.cos(a) * rr, c.y + y, c.z + Math.sin(a) * rr); const col = pal[i % 4], k = 0.5 + 0.5 * hash(i * 6.1); cols.push(col.r * k, col.g * k, col.b * k); }
  const o = pointsObj(pts, cols, r * 0.07); (o.material as THREE.PointsMaterial).opacity = 0.55; parent.add(o); anim.push(t => { o.rotation.y = t * 0.08; });
}
