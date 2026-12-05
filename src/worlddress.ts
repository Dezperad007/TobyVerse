/* M9j per-world dressing: small merged set pieces (one draw per world) placed clear of everything already built */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { toon } from './gfx';
import { addSolidStatic } from './solids';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Planet } from './planets';
const V = THREE.Vector3;
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.6 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); g.rotateY(seed); return g; };
type Recipe = (k: number) => THREE.BufferGeometry[];
/** a stacked cairn of three to five flat stones with a moss cap */
const cairn: Recipe = k => { const P: THREE.BufferGeometry[] = []; let y = 0; const n = 3 + (k % 3);
  for (let i = 0; i < n; i++) { const r = 0.42 - i * 0.07, h = r * 0.55; P.push(part(rock(r, k * 7 + i).translate(0.04 * Math.sin(i * 2 + k), y + h * 0.5, 0.04 * Math.cos(i * 3 + k)), i % 2 ? 0x8a8f98 : 0x9aa0a8)); y += h * 0.85; }
  P.push(part(new THREE.SphereGeometry(0.12, 6, 4).scale(1, 0.5, 1).translate(0, y, 0), 0x5f8a4a)); return P; };
/** a fern clump with a mossy boulder (Mossmere) */
const fern: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) { const f = new THREE.ConeGeometry(0.12, 1.1, 4).scale(1, 1, 0.3).translate(0, 0.5, 0).rotateZ(0.55 + 0.1 * (i % 3)).rotateY(i * 1.05 + k); P.push(part(f, i % 2 ? 0x3f8f4e : 0x4f9a5a)); }
  if (k % 2 === 0) { P.push(part(rock(0.5, k).translate(0.7, 0.18, 0.2), 0x6a7a70), part(new THREE.SphereGeometry(0.42, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.45, 1).translate(0.7, 0.32, 0.2), 0x4f8a4a)); }
  return P; };
/** a broken column drum and a fallen capital (the Gate Court) */
const ruin: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(new THREE.CylinderGeometry(0.32, 0.34, 0.6 + (k % 3) * 0.35, 8).translate(0, 0.3 + (k % 3) * 0.17, 0), 0xa8a294), part(new THREE.BoxGeometry(0.8, 0.14, 0.8).translate(0, 0.07, 0), 0x8a8478));
  P.push(part(new THREE.BoxGeometry(0.5, 0.18, 0.5).rotateY(0.5).rotateZ(0.3).translate(0.75, 0.12, 0.3), 0xa8a294), part(new THREE.SphereGeometry(0.16, 6, 4).scale(1.2, 0.5, 1).translate(-0.35, 0.05, 0.4), 0x5f8a4a)); return P; };
/* ---- M9k hero set pieces: 3-6 m tall, readable from the gameplay camera ---- */
const cyl = (rt: number, rb: number, h: number, sg = 8) => new THREE.CylinderGeometry(rt, rb, h, sg);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number, sg = 6) => new THREE.ConeGeometry(r, h, sg);
const sph = (r: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
/** M9l: vertex colours on a gradient (bottom->top by local y) with a soft AO term: faces turned down and low verts darken */
const gpart = (geo: THREE.BufferGeometry, lo: number, hi: number, y0: number, y1: number, ao = 0.3) => { const g = part(geo, lo), q = g.attributes.position, nn = g.attributes.normal, c = g.attributes.color;
  const a = new THREE.Color(lo), b = new THREE.Color(hi), t = new THREE.Color();
  for (let i = 0; i < q.count; i++) { const f = Math.min(1, Math.max(0, (q.getY(i) - y0) / (y1 - y0))); t.copy(a).lerp(b, f); const k = 1 - ao * (0.5 - 0.5 * nn.getY(i)) - ao * 0.4 * (1 - f); c.setXYZ(i, t.r * k, t.g * k, t.b * k); }
  return g; };
const mix = (h1: number, h2: number, f: number) => new THREE.Color(h1).lerp(new THREE.Color(h2), f).getHex();
const rbox = (x: number, y: number, z: number, r = 0.12) => new RoundedBoxGeometry(x, y, z, 2, r);
/** a trilithon (M9l): bevelled two-tone stones, weathered lean, moss caps dripping over the lintel, a footing slab, rubble */
const trilithon: Recipe = k => { const P: THREE.BufferGeometry[] = [], st = k % 2 ? 0x9a9fa8 : 0xa8aab0, dk = 0x6e737c, moss = 0x5f9a4a;
  P.push(gpart(rbox(3.4, 0.28, 1.3, 0.1).translate(0, 0.08, 0), dk, 0x8a8f98, 0, 0.25));
  for (const sx of [-1, 1]) { P.push(gpart(rbox(0.72, 2.2, 0.66, 0.14).rotateZ(sx * 0.035).translate(sx * 1.05, 1.25, 0), dk, st, 0.2, 2.35, 0.25));
    P.push(gpart(sph(0.34, 10, 6).scale(1.2, 0.5, 1.1).translate(sx * 1.05 + 0.05, 0.3, 0.32), 0x3f7a3a, moss, 0, 0.5, 0.1)); }
  P.push(gpart(rbox(3.1, 0.55, 0.78, 0.16).rotateZ(0.025).translate(0, 2.6, 0), dk, st, 2.33, 2.9, 0.25));
  P.push(gpart(sph(0.5, 12, 6).scale(2.4, 0.32, 0.95).translate(0.25, 2.88, 0), 0x3f7a3a, 0x7ab85a, 2.75, 3.05, 0.1));
  for (const x of [-0.6, 0.9]) P.push(gpart(cyl(0.1, 0.02, 0.5, 5).translate(x, 2.2, 0.38), 0x3f7a3a, moss, 1.95, 2.45, 0.1));
  for (let i = 0; i < 3; i++) P.push(gpart(rock(0.26, k + i).translate(-1.7 + i * 1.6, 0.12, 0.85 - i * 0.55), dk, st, 0, 0.3)); return P; };
/** a giant moss boulder with a fern crown and a small waterfall-free pool rim */
const mossBoulder: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(rock(1.6, k).translate(0, 0.9, 0), 0x6a7a70), part(sph(1.5, 12, 6).scale(1.1, 0.45, 1.0).translate(0.1, 1.6, 0.05), 0x4f8a4a));
  for (let i = 0; i < 7; i++) P.push(part(cone(0.18, 1.6, 4).scale(1, 1, 0.3).translate(0, 0.75, 0).rotateZ(0.5 + 0.12 * (i % 3)).rotateY(i * 0.9 + k).translate(0.2, 1.9, 0), i % 2 ? 0x3f8f4e : 0x5aa060));
  return P; };
/** a tall wind banner: pole, crossbar, long streamer and a stone foot */
const banner = (col: number): Recipe => k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.08, 0.1, 4.6, 6).translate(0, 2.3, 0), 0x6a5030), part(box(1.4, 0.08, 0.08).translate(0.5, 4.3, 0), 0x6a5030), part(cyl(0.4, 0.5, 0.3, 8).translate(0, 0.15, 0), 0x8a8f98));
  const cl = new THREE.PlaneGeometry(1.1, 2.4, 1, 6); { const q = cl.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setZ(i, 0.18 * Math.sin(y * 2.2 + k)); } }
  P.push(part(cl.translate(0.55, 3.05, 0), col), part(cl.clone().rotateY(Math.PI).translate(1.1, 0, 0), col)); return P; };
/** a torii gate */
const torii = (col: number): Recipe => k => { const P: THREE.BufferGeometry[] = []; void k;
  for (const sx of [-1, 1]) P.push(part(cyl(0.16, 0.2, 3.6, 10).translate(sx * 1.3, 1.8, 0), col), part(cyl(0.26, 0.26, 0.3, 10).translate(sx * 1.3, 0.15, 0), 0x2a2226));
  const beam = new THREE.BoxGeometry(3.8, 0.24, 0.36, 10, 1, 1); { const q = beam.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i); q.setY(i, q.getY(i) + 0.04 * x * x); } }
  P.push(part(beam.translate(0, 3.7, 0), 0x2a2226), part(box(3.1, 0.18, 0.26).translate(0, 3.1, 0), col), part(box(0.24, 0.6, 0.12).translate(0, 3.4, 0.1), col)); return P; };
/** a cluster of big crystal spires */
const crystals = (col: number, col2: number): Recipe => k => { const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 5; i++) { const h = 1.6 + ((k + i * 7) % 5) * 0.5, a = i * 1.3 + k; P.push(part(new THREE.OctahedronGeometry(0.5, 0).scale(0.6, h, 0.6).rotateZ((i - 2) * 0.18).translate(Math.cos(a) * 0.6 * (i ? 1 : 0), h * 0.7, Math.sin(a) * 0.6 * (i ? 1 : 0)), i % 2 ? col : col2)); }
  P.push(part(rock(0.6, k).translate(0, 0.15, 0), 0x5a6070)); return P; };
/** an obelisk on a stepped base with a glowing cap */
const obelisk = (col: number, cap: number): Recipe => k => { const P: THREE.BufferGeometry[] = []; void k;
  P.push(part(box(1.4, 0.3, 1.4).translate(0, 0.15, 0), 0x6a6458), part(box(1.0, 0.25, 1.0).translate(0, 0.42, 0), 0x7a7468), part(cyl(0.3, 0.48, 4.0, 4).rotateY(Math.PI / 4).translate(0, 2.55, 0), col), part(cone(0.32, 0.6, 4).rotateY(Math.PI / 4).translate(0, 4.85, 0), cap));
  for (const y of [1.6, 3.0]) P.push(part(box(0.62, 0.06, 0.62).translate(0, y, 0), cap)); return P; };
/** a big tree (M9l): tapered, gently curved trunk with root flares; a rounded canopy of clustered blobs, dark underneath and sunlit on top */
const tree = (leaf: number): Recipe => k => { const P: THREE.BufferGeometry[] = [], bend = 0.35 * (k % 2 ? 1 : -1), bx = (y: number) => bend * (y / 3.2) * (y / 3.2);
  const tr = new THREE.CylinderGeometry(0.2, 0.44, 3.2, 9, 8).translate(0, 1.6, 0); { const q = tr.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setX(i, q.getX(i) + bx(y)); q.setZ(i, q.getZ(i) + 0.06 * Math.sin(y * 2.1 + k)); } }
  tr.deleteAttribute('normal'); tr.computeVertexNormals(); P.push(gpart(tr, 0x3e2a1e, 0x7a5a3e, 0, 3.2, 0.2));
  for (let i = 0; i < 5; i++) P.push(gpart(cyl(0.05, 0.2, 1.0, 6).rotateZ(1.15).translate(0.42, 0.16, 0).rotateY(i * 1.26 + k * 0.7), 0x3e2a1e, 0x5a4030, 0, 0.4, 0.1));
  for (const r of [-0.9, 1.0]) P.push(gpart(cyl(0.05, 0.11, 1.1, 5).rotateZ(r).translate(bx(2.8) + r * 0.45, 2.95, 0.1 * r), 0x4a3424, 0x6a4c34, 2.6, 3.4, 0.1));
  const top = bx(3.2), dk = mix(leaf, 0x1a2a20, 0.45), lt = mix(leaf, 0xfff2a8, 0.3);
  for (const [x, y, z, r] of [[0, 3.75, 0, 1.45], [1.05, 3.35, 0.45, 1.0], [-0.95, 3.4, -0.35, 1.05], [0.2, 4.6, -0.15, 1.0], [-0.35, 3.55, 0.95, 0.9], [0.65, 3.65, -0.95, 0.9], [-0.5, 4.3, 0.4, 0.8]])
    P.push(gpart(new THREE.IcosahedronGeometry(r, 2).scale(1, 0.82, 1).translate(top + x, y, z), dk, lt, 2.5, 5.4, 0.35));
  return P; };
/** a giant lotus: notched pad, two rings of petals, a gold heart */
const giantLotus: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(new THREE.CylinderGeometry(2.0, 2.0, 0.12, 20, 1, false, 0.3, Math.PI * 2 - 0.6).translate(0, 0.06, 0), 0x3f9a5a));
  for (let i = 0; i < 8; i++) P.push(part(sph(0.6, 8, 5).scale(0.5, 0.25, 1.3).rotateX(-0.6).translate(0, 0.5, 0.6).rotateY(i * Math.PI / 4 + k), 0xffa8d8));
  for (let i = 0; i < 6; i++) P.push(part(sph(0.45, 8, 5).scale(0.5, 0.25, 1.1).rotateX(-1.0).translate(0, 0.7, 0.35).rotateY(i * Math.PI / 3 + 0.3), 0xffc8e8));
  P.push(part(sph(0.3).translate(0, 0.9, 0), 0xffd86b)); return P; };
/** a forge chimney: stacked stone, an iron band, a glowing mouth */
const chimney: Recipe = k => { const P: THREE.BufferGeometry[] = []; void k;
  P.push(part(cyl(0.9, 1.2, 1.0, 8).translate(0, 0.5, 0), 0x3a3036), part(cyl(0.6, 0.85, 3.4, 8).translate(0, 2.7, 0), 0x4a3c40), part(cyl(0.7, 0.7, 0.2, 8).translate(0, 4.4, 0), 0x2a2226));
  P.push(part(box(0.7, 0.6, 0.2).translate(0, 0.55, 1.05), 0xff7a2a), part(new THREE.TorusGeometry(0.75, 0.06, 4, 16).rotateX(Math.PI / 2).translate(0, 2.2, 0), 0x8a6a4a)); return P; };
/** a stone lantern, tall (toro) */
const toro: Recipe = k => { const P: THREE.BufferGeometry[] = []; void k;
  P.push(part(cyl(0.6, 0.7, 0.3, 6).translate(0, 0.15, 0), 0x7a8088), part(cyl(0.2, 0.26, 1.6, 6).translate(0, 1.1, 0), 0x8a9098), part(cyl(0.55, 0.4, 0.25, 6).translate(0, 2.0, 0), 0x7a8088));
  P.push(part(box(0.7, 0.6, 0.7).translate(0, 2.42, 0), 0x8a9098), part(box(0.45, 0.4, 0.72).translate(0, 2.42, 0), 0xffe9a8), part(box(0.72, 0.4, 0.45).translate(0, 2.42, 0), 0xffe9a8), part(cone(0.75, 0.55, 6).translate(0, 2.98, 0), 0x6a7078), part(sph(0.12).translate(0, 3.3, 0), 0x8a9098)); return P; };
/** a broken clock pillar with a tilted ring */
const clockPillar: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(0.45, 0.55, 3.2 + (k % 2) * 0.8, 10).translate(0, 1.6 + (k % 2) * 0.4, 0), 0xa8a294), part(box(1.3, 0.3, 1.3).translate(0, 0.15, 0), 0x8a8478));
  P.push(part(new THREE.TorusGeometry(1.1, 0.09, 6, 28).rotateX(Math.PI / 2).rotateX(1.2).rotateZ(0.3).translate(0, 3.0, 0), 0xd8b04a));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(part(box(0.08, 0.22, 0.08).rotateZ(a).translate(Math.cos(a + Math.PI / 2) * 0.92, Math.sin(a + Math.PI / 2) * 0.92, 0).rotateX(Math.PI / 2).rotateX(1.2).rotateZ(0.3).translate(0, 3.0, 0), 0xf0d890)); }
  return P; };
/** a wind vane pylon with two static rings */
const pylonRings: Recipe = k => { const P: THREE.BufferGeometry[] = []; void k;
  P.push(part(cyl(0.12, 0.3, 4.2, 6).translate(0, 2.1, 0), 0x6a7480), part(cyl(0.6, 0.7, 0.3, 6).translate(0, 0.15, 0), 0x56606b));
  P.push(part(new THREE.TorusGeometry(0.9, 0.06, 4, 24).rotateX(1.3).translate(0, 3.4, 0), 0x7fe3ff), part(new THREE.TorusGeometry(0.6, 0.05, 4, 20).rotateX(0.4).translate(0, 3.4, 0), 0x4fb4fe), part(sph(0.22).translate(0, 4.3, 0), 0xf4f8ff)); return P; };
type R = { planet: number; n: number; r: Recipe; scale: number; torusB?: number; top?: boolean; scatter?: boolean; plane?: boolean; face?: boolean; near?: boolean; dmin?: number; col?: number[][] };
const RECIPES: Record<string, R[]> = {
  waystone: [{ planet: 0, n: 5, r: trilithon, scale: 1.25, col: [[-1.05, 0, 0.42, 2.9], [1.05, 0, 0.42, 2.9]], torusB: 0.2, face: true }, { planet: 0, n: 10, r: cairn, scatter: true, scale: 2.0, torusB: 0.6 }],
  mossmere: [{ planet: 0, n: 5, r: mossBoulder, scale: 1.3, col: [[0, 0, 1.5, 2.2]] }, { planet: 1, n: 2, r: tree(0x4f9a5a), scale: 1.2, col: [[0, 0, 0.5, 3.0]] }, { planet: 0, n: 10, r: fern, scatter: true, scale: 2.0 }],
  beyond: [{ planet: 0, n: 9, r: ruin, scatter: true, scale: 2.2 }],
  meadow: [{ planet: 0, n: 3, r: banner(0xffe0a0), scale: 0.9, col: [[0, 0, 0.22, 4.6]], top: true, face: true, dmin: 6 }, { planet: 0, n: 2, r: tree(0x6fb05a), scale: 0.8, col: [[0, 0, 0.5, 3.0]], top: true, dmin: 6 }, { planet: 1, n: 3, r: banner(0xf2b8d0), scale: 0.9, col: [[0, 0, 0.22, 4.6]], top: true, face: true, near: true, dmin: 5 }],
  reeds: [{ planet: 0, n: 2, r: torii(0xc8402a), scale: 0.9, top: true, face: true, dmin: 5, col: [[-1.3, 0, 0.24, 3.8], [1.3, 0, 0.24, 3.8]] }, { planet: 0, n: 3, r: toro, scale: 0.8, top: true, dmin: 4.5, col: [[0, 0, 0.65, 3.2]] }],
  drift: [{ planet: 6, n: 3, r: toro, scale: 1.0, col: [[0, 0, 0.65, 3.2]] }, { planet: 1, n: 2, r: giantLotus, scale: 1.0 }, { planet: 0, n: 5, r: giantLotus, scale: 1.4, top: true }],
  frostveil: [{ planet: 0, n: 6, r: crystals(0xbfe8ff, 0x8fd0f0), scale: 1.4, col: [[0, 0, 0.85, 3.5]] }],
  sunfield: [{ planet: 0, n: 4, r: obelisk(0xc89a5a, 0xffd86b), scale: 0.95, col: [[0, 0, 0.7, 5]] }],
  vault: [{ planet: 6, n: 3, r: obelisk(0xd8dccf, 0x7fe3ff), scale: 0.7, top: true, dmin: 3.2, col: [[0, 0, 0.7, 5]] }, { planet: 7, n: 3, r: obelisk(0x5a7a6a, 0x5fd6a0), scale: 0.9, near: true, col: [[0, 0, 0.7, 5]] }],
  toll: [{ planet: 0, n: 6, r: banner(0xd84a3a), scale: 0.85, col: [[0, 0, 0.22, 4.6]], torusB: 0.3, face: true }, { planet: 7, n: 2, r: toro, scale: 0.9, col: [[0, 0, 0.65, 3.2]], top: true }],
  root: [{ planet: 0, n: 4, r: tree(0x4f8a4a), scale: 1.1, col: [[0, 0, 0.5, 3.0]] }, { planet: 5, n: 3, r: mossBoulder, scale: 0.8, col: [[0, 0, 1.5, 2.2]] }],
  echoes: [{ planet: 0, n: 4, r: chimney, scale: 1.1, col: [[0, 0, 1.15, 4.4]] }, { planet: 7, n: 2, r: chimney, scale: 0.9, col: [[0, 0, 1.15, 4.4]] }],
  epoch: [{ planet: 0, n: 5, r: clockPillar, scale: 1.2, col: [[0, 0, 0.6, 4]] }],
  current: [{ planet: 0, n: 5, r: pylonRings, scale: 1.1, col: [[0, 0, 0.55, 4.2]] }],
  nebula: [{ planet: 0, n: 6, r: crystals(0xd8a0ff, 0x9a6ad8), scale: 1.3, col: [[0, 0, 0.85, 3.5]] }, { planet: 7, n: 2, r: crystals(0x6a4ab0, 0x3a2a72), scale: 1.0, col: [[0, 0, 0.85, 3.5]] }],
  deeds: [{ planet: 1, n: 2, r: toro, scale: 0.7, dmin: 3.5, col: [[0, 0, 0.65, 3.2]] }, { planet: 1, n: 1, r: tree(0x6fb05a), scale: 0.6, dmin: 3.5, col: [[0, 0, 0.5, 3.0]] }, { planet: 0, n: 3, r: chimney, scale: 0.8, col: [[0, 0, 1.15, 4.4]], top: true }, { planet: 4, n: 2, r: toro, scale: 0.8, col: [[0, 0, 0.65, 3.2]] }, { planet: 6, n: 2, r: tree(0x6fb05a), scale: 0.8, col: [[0, 0, 0.5, 3.0]] }],
  continent: [{ planet: 0, n: 6, r: torii(0xc8402a), scale: 1.3, col: [[-1.3, 0, 0.24, 3.8], [1.3, 0, 0.24, 3.8]], torusB: 0.15, face: true }, { planet: 0, n: 12, r: tree(0x5f9a4a), scale: 1.5, col: [[0, 0, 0.5, 3.0]], torusB: 0.55 }],
};
export function dressWorld(id: string, planets: Planet[], wg: THREE.Group, spawn?: { planet: number; spot: any; look?: any }, avoid: { p: THREE.Vector3; r: number }[] = []): THREE.Mesh | null {
  const list = RECIPES[id]; if (!list) return null; const G: THREE.BufferGeometry[] = [], dm = new THREE.Object3D(), feet: { pl: Planet; pts: THREE.Vector3[] }[] = [];
  wg.updateMatrixWorld(true); const busy: THREE.Vector3[] = []; for (const o of wg.children) busy.push(o.getWorldPosition(new V())); const nOld = busy.length;
  /* M9k: hero pieces on the spawn planet go where the opening camera sees them: 6-16 m out, ahead of Sensei first */
  let sp: THREE.Vector3 | null = null, fw: THREE.Vector3 | null = null, spN = new V(0, 1, 0);
  if (spawn) { const s0 = planets[spawn.planet]?.spot(spawn.spot); if (s0) { sp = s0.p.clone(); spN = s0.n.clone(); if (spawn.look) { const s1 = planets[spawn.planet].spot(spawn.look); if (s1) { fw = s1.p.clone().sub(sp); fw.addScaledVector(s0.n, -fw.dot(s0.n)); if (fw.lengthSq() > 1e-6) fw.normalize(); else fw = null; } } } }
  const tn = new V();
  for (const rc of list) { const pl = planets[rc.planet]; if (!pl || pl.moving) continue; let placed = 0; const clear = 2.4 + rc.scale * 1.6;
    const cands: { s: { p: THREE.Vector3; n: THREE.Vector3 }; k: number }[] = [];
    /* M9l: measure the piece: height sets how far out it must stand to be seen whole; the base outline is the footprint we sink and check */
    let hMax = 0, foot = 0.3; for (const g of rc.r(0)) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); hMax = Math.max(hMax, y); if (y < 0.35) foot = Math.max(foot, Math.hypot(q.getX(i), q.getZ(i))); } g.dispose(); }
    foot = Math.min(foot, 2.2); const H = hMax * rc.scale, bowl = pl.def.shape === 'shell', dMin = rc.dmin ?? (bowl ? 7 : Math.max(6.5, 1.7 * H)), dMax = bowl ? 12.5 : dMin + 10; /* in a bowl the floor rises away from the camera, so stay close */
    for (let k = 0; k < rc.n * (rc.top ? 60 : 30); k++) { let s;
      if (pl.def.shape === 'torus') s = pl.spot({ a: k * 2.399, b: Math.PI / 2 + (k % 2 ? 1 : -1) * (rc.torusB ?? 0.5) });
      else { const z = 0.97 - ((k * 0.6180339 + rc.planet * 0.37) % 1) * 1.94, rr = Math.sqrt(1 - z * z), a = k * 2.399; s = pl.spot({ dir: [Math.cos(a) * rr, z, Math.sin(a) * rr] }); }
      if (!s || (rc.top && s.n.y < 0.85)) continue; /* cylinders and bowls: only the flat floor / top */
      if (rc.plane || (sp && sp.distanceTo(s.p) < 5.5)) continue;
      if (sp && fw && sp.distanceTo(s.p) < 13 && s.p.clone().sub(sp).dot(fw) < 0.3) continue; /* keep the camera side of the spawn open */
      cands.push({ s, k }); }
    const near0 = !!sp && (spawn!.planet === rc.planet || !!rc.near) && !rc.scatter;
    if (near0 && spawn!.planet === rc.planet && pl.def.shape !== 'torus') { /* extra candidates sampled on a ring around the spawn, projected onto the surface */
      const nUp = spN.clone();
      const t1 = (fw ?? new V(1, 0, 0).cross(nUp)).clone().normalize(), t2 = nUp.clone().cross(t1).normalize();
      for (let k = 0; k < 96; k++) { const a = (k * 2.399) % (Math.PI * 2) * (k % 3 ? 0.62 : 1) - (k % 3 ? Math.PI * 0.31 : Math.PI), d = dMin + 0.5 + (k * 0.618 % 1) * (dMax - dMin - 1);
        const pt = sp!.clone().addScaledVector(t1, Math.cos(a) * d).addScaledVector(t2, Math.sin(a) * d), dir = pt.sub(pl.c).normalize();
        let ss: { p: THREE.Vector3; n: THREE.Vector3 };
        if (rc.plane) ss = { p: sp!.clone().addScaledVector(t1, Math.cos(a) * d).addScaledVector(t2, Math.sin(a) * d), n: nUp.clone() }; /* walkable plane (lava/water sheet) through the spawn */
        else if (pl.def.shape === 'shell') ss = { p: pl.c.clone().addScaledVector(dir, pl.def.size), n: dir.clone().negate() };
        else if (pl.def.shape === 'sphere' || pl.def.shape === 'capsule') { ss = { p: new V(), n: new V() }; pl.surfaceAt(dir, ss.p, ss.n); }
        else { /* flat-topped shapes: drop straight down the spawn normal onto the surface */
          const top = sp!.clone().addScaledVector(t1, Math.cos(a) * d).addScaledVector(t2, Math.sin(a) * d), q = new V(), nn = new V(); let lo = -1.2, hi = 6;
          q.copy(top).addScaledVector(nUp, lo); if (pl.sdf(q, nn) >= 0) continue; q.copy(top).addScaledVector(nUp, hi); if (pl.sdf(q, nn) < 0) continue;
          for (let i = 0; i < 30; i++) { const m = (lo + hi) / 2; q.copy(top).addScaledVector(nUp, m); if (pl.sdf(q, nn) < 0) lo = m; else hi = m; }
          q.copy(top).addScaledVector(nUp, lo); pl.sdf(q, nn); ss = { p: q.clone(), n: nn.clone().normalize() }; }
        if (rc.top && ss.n.y < 0.85) continue; if (ss.p.distanceTo(sp!) < dMin || (fw && ss.p.clone().sub(sp!).dot(fw) < -0.2 * ss.p.distanceTo(sp!))) continue; cands.unshift({ s: ss, k: 100 + k }); } }
    /* nothing may sit buried inside another (static) planet */
    const tq = new V();
    for (let i = cands.length - 1; i >= 0; i--) { const c = cands[i]; tq.copy(c.s.p).addScaledVector(c.s.n, 1.0);
      if (planets.some(o => o !== pl && !o.moving && o.sdf(tq, tn) < 0)) cands.splice(i, 1); }
    const near = near0;
    const passes: ((c: { s: { p: THREE.Vector3 } }) => boolean)[] = near ? [
      c => { const d = c.s.p.distanceTo(sp!); return d >= dMin && d < dMax && (!fw || c.s.p.clone().sub(sp!).dot(fw) > 0.25 * d); },
      c => { const d = c.s.p.distanceTo(sp!); return d >= dMin * 0.8 && d < dMax + 4; }, () => true] : [() => true];
    for (const ok of passes) for (const c of cands) { if (placed >= rc.n) break; const s = c.s, k = c.k;
      if (!ok(c) || avoid.some(q => q.p.distanceTo(s.p) < q.r + foot * rc.scale + 0.45) || busy.some((b, i) => b.distanceTo(s.p) < (i < nOld ? (near0 ? 1.6 + rc.scale * 0.4 + foot * rc.scale * 0.5 : 2.8 + rc.scale * 0.6) : clear))) continue;
      dm.quaternion.setFromUnitVectors(new V(0, 1, 0), s.n);
      if (rc.face && sp) { const t = sp.clone().sub(s.p); t.addScaledVector(s.n, -t.dot(s.n)); if (t.lengthSq() > 1e-4) { t.normalize(); const x = s.n.clone().cross(t).normalize(); dm.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, s.n, t)); dm.rotateY((k % 5 - 2) * 0.12); } }
      else dm.rotateY(k * 1.7);
      /* footprint: sink until every point of the base outline is at or under the surface (+ a little), then register it with the ground check */
      const fp: THREE.Vector3[] = [s.p.clone()]; { const ax = new V(1, 0, 0).applyQuaternion(dm.quaternion), az = new V(0, 0, 1).applyQuaternion(dm.quaternion);
        for (let j = 0; j < 12; j++) { const an = j / 12 * Math.PI * 2; fp.push(s.p.clone().addScaledVector(ax, Math.cos(an) * foot * rc.scale).addScaledVector(az, Math.sin(an) * foot * rc.scale)); } }
      let gap = -1e9; for (const f of fp) gap = Math.max(gap, pl.sdf(f, tn)); const sink = Math.max(0.06, gap + 0.06);
      if (sink > 0.9 * rc.scale) continue; /* too steep or too curved for this piece */
      fp.forEach(f => f.addScaledVector(s.n, -sink)); if (fp.some(f => pl.sdf(f, tn) > 0.02)) continue; /* overhangs an edge: sinking can't ground it */ dm.position.copy(s.p).addScaledVector(s.n, -sink); dm.scale.setScalar(rc.scale); dm.updateMatrix();
      for (const g of rc.r(k)) G.push(g.applyMatrix4(dm.matrix)); for (const c of rc.col ?? []) addSolidStatic(new V(c[0], 0, c[1]).applyMatrix4(dm.matrix), s.n, c[2] * rc.scale, c[3] * rc.scale, id + ':piece'); busy.push(s.p.clone()); feet.push({ pl, pts: fp }); placed++; } }
  if (!G.length) return null; const m = new THREE.Mesh(mergeGeometries(G)!, toon(0xffffff, false, { vertexColors: true })); G.forEach(g => g.dispose());
  m.userData.noGround = true; m.name = 'worldDressing'; m.raycast = () => {}; wg.add(m); m.updateMatrixWorld(true);
  m.userData.feet = feet; /* M9l: groundPass registers these, so set pieces are part of the grounding check */
  return m;
}
