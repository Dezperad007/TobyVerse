/* M9: Hub detail pass. Each piece is one vertex-coloured toon body (one draw call), built from merged parts. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { toon } from './gfx';
const cyl = (rt: number, rb: number, h: number, s = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.55 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); g.rotateY(seed * 1.3); return g; };
const body = (P: THREE.BufferGeometry[], flat = false) => { const m = new THREE.Mesh(mergeGeometries(P), toon(0xffffff, flat, { vertexColors: true })); P.forEach(g => g.dispose()); return m; };

/** the Sacred Pond Observatory: a stepped plinth, a panelled drum with pilasters, a door with steps, a brass band, a ribbed dome with a finial */
export function observatoryBody(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [];
  const stone = 0xb8c2d2, light = 0xdfe6f0, trim = 0x8a94a8, brass = 0xd8b04a, dome = 0x9fd8ff, rib = 0x6fa8d8, dark = 0x2a3448;
  P.push(part(cyl(3.05, 3.2, 0.26, 20).translate(0, 0.13, 0), trim), part(cyl(2.78, 2.9, 0.2, 20).translate(0, 0.36, 0), stone));
  P.push(part(cyl(2.42, 2.55, 1.0, 24).translate(0, 0.96, 0), light), part(cyl(2.5, 2.5, 0.1, 24).translate(0, 0.5, 0), trim));
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2 + Math.PI / 12; P.push(part(box(0.26, 1.04, 0.16).translate(0, 0.96, 2.5).rotateY(a), stone)); }
  P.push(part(new THREE.TorusGeometry(2.46, 0.08, 6, 40).rotateX(Math.PI / 2).translate(0, 1.47, 0), brass), part(cyl(2.52, 2.46, 0.08, 24).translate(0, 1.4, 0), trim));
  // door on the front (+z), with a lintel and three steps
  P.push(part(box(0.9, 0.95, 0.12).translate(0, 0.95, 2.48), dark), part(box(1.18, 0.14, 0.24).translate(0, 1.5, 2.5), brass), part(cyl(0.45, 0.45, 0.12, 12, false).rotateX(Math.PI / 2).translate(0, 1.42, 2.47), dark));
  for (let s = 0; s < 3; s++) P.push(part(box(1.3 - s * 0.12, 0.16, 0.42).translate(0, 0.08 + s * 0.16, 3.35 - s * 0.3), s % 2 ? stone : trim));
  // dome: smooth shell with eight ribs, a finial and a lip
  P.push(part(new THREE.SphereGeometry(2.3, 28, 12, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 1.42, 0), dome));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + Math.PI / 8; P.push(part(new THREE.TorusGeometry(2.32, 0.045, 4, 20, Math.PI / 2).rotateY(Math.PI / 2).translate(0, 1.42, 0).rotateY(a), rib)); }
  P.push(part(cyl(0.18, 0.28, 0.24, 10).translate(0, 3.78, 0), brass), part(new THREE.SphereGeometry(0.16, 10, 6).translate(0, 4.0, 0), brass), part(new THREE.TorusGeometry(2.34, 0.07, 5, 40).rotateX(Math.PI / 2).translate(0, 1.44, 0), rib));
  return body(P);
}
/** a Gate Stone's base: a stepped octagonal plinth with an inlay ring and rubble (the stone, band and runes stay as they were) */
export function gateBase(seed: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [part(cyl(1.05, 1.22, 0.2, 8).translate(0, 0.1, 0), 0x56606b), part(cyl(0.86, 0.96, 0.16, 8).translate(0, 0.28, 0), 0x6a7480),
    part(new THREE.TorusGeometry(0.9, 0.035, 4, 24).rotateX(Math.PI / 2).translate(0, 0.21, 0), 0x3a4250)];
  for (let k = 0; k < 4; k++) { const a = seed * 1.7 + k * 1.9; P.push(part(rock(0.16 + 0.06 * (k % 2), seed + k).translate(Math.cos(a) * 1.35, 0.05, Math.sin(a) * 1.35), k % 2 ? 0x6a7384 : 0x7c8598)); }
  return body(P, true);
}
/** the tend-plot: a raised soil bed with furrows, a ring of border stones of varied size, two bound Taboshi leaves */
export function plotBody(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [part(cyl(1.12, 1.2, 0.3, 18).translate(0, 0.15, 0), 0x3a3028), part(cyl(1.02, 1.08, 0.06, 18).translate(0, 0.31, 0), 0x4a3a2c)];
  for (const z of [-0.5, 0, 0.5]) P.push(part(box(1.6 - Math.abs(z) * 1.1, 0.06, 0.16).translate(0, 0.36, z), 0x5a4632));
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2; P.push(part(rock(0.26 + 0.08 * Math.sin(i * 2.3), i).translate(Math.cos(a) * 1.3, 0.14, Math.sin(a) * 1.3), i % 3 ? 0x8892a4 : 0x6f7a8c)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4; P.push(part(new THREE.SphereGeometry(0.12, 6, 4).scale(1, 0.6, 1).translate(Math.cos(a) * 1.45, 0.05, Math.sin(a) * 1.45), 0x4f8a4a)); } /* moss in the gaps */
  for (const sx of [-1, 1]) P.push(part(new THREE.SphereGeometry(0.35, 10, 6).scale(1.3, 0.2, 0.7).translate(sx * 1.7, 0.1, 0.6), 0xb2e9b4), part(cyl(0.03, 0.03, 0.5, 4).rotateZ(sx * 0.9).translate(sx * 1.45, 0.12, 0.6), 0x4f7a3a));
  return body(P, true);
}
/** the pond's edge: a ring of flat stones, reed clumps and a few lily buds around a disc of radius r */
export function pondEdge(r: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const n = Math.round(r * 7);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.sin(i * 3.1) * 0.05, rr = r + 0.12 + 0.08 * Math.sin(i * 1.7);
    P.push(part(rock(0.3 + 0.08 * Math.sin(i * 2.9), i + 3).translate(Math.cos(a) * rr, 0.05, Math.sin(a) * rr), i % 4 === 0 ? 0x6a7384 : i % 2 ? 0x8892a4 : 0x9aa4b4)); }
  for (let c = 0; c < 5; c++) { const a = c * 1.31 + 0.5, rr = r + 0.35; for (let k = 0; k < 4; k++) { const h = 0.7 + 0.25 * Math.sin(c * 3 + k);
    P.push(part(cyl(0.025, 0.04, h, 4).translate(0, h / 2, 0).rotateZ(0.12 * Math.sin(k * 2.1 + c)).rotateX(0.1 * Math.cos(k * 1.7)).translate(Math.cos(a) * rr + 0.1 * Math.cos(k * 2), 0, Math.sin(a) * rr + 0.1 * Math.sin(k * 2)), 0x5a8a4a)); }
    P.push(part(cyl(0.05, 0.05, 0.22, 5).translate(Math.cos(a) * rr, 0.85 + 0.1 * Math.sin(c), Math.sin(a) * rr), 0x6a4a2a)); }
  return body(P, true);
}
/** stepping stones along a path of points on the surface (merged; one draw) */
export function pathStones(pts: { p: THREE.Vector3; n: THREE.Vector3 }[]): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
  pts.forEach((s, i) => { const g = part(new THREE.CylinderGeometry(0.3 + 0.06 * Math.sin(i * 2.1), 0.36, 0.12, 7).scale(1, 1, 0.75 + 0.15 * Math.cos(i * 1.3)).rotateY(i * 0.9), i % 3 ? 0x7f8a98 : 0x6f7a88);
    q.setFromUnitVectors(Y, s.n); m4.compose(s.p.clone().addScaledVector(s.n, -0.045), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m4); P.push(g); });
  const m = body(P, true); m.userData.noGround = true; return m;
}
