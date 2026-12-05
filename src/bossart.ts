// M8c5: modelled boss bodies. Decoration only: each build keeps every original part (same meshes, same order, same
// materials, same positions), so hitboxes (distance from the boss point), tells (paint / visibility / colour swaps) and
// hit flashes work exactly as before. Details are merged per colour into plain MeshBasic meshes, so dressRig's toon
// banding, rim light and outline apply to them, and the white hit flash reaches them too.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
type P = [THREE.BufferGeometry, number];
const clean = (g: THREE.BufferGeometry) => { const o = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k); return o; };
const MATS = new Map<number, THREE.MeshBasicMaterial>();
export function deco(parts: P[]): THREE.Group {
  const by = new Map<number, THREE.BufferGeometry[]>(); for (const [g, c] of parts) { if (!by.has(c)) by.set(c, []); by.get(c)!.push(clean(g)); }
  const out = new THREE.Group(); out.userData.deco = true;
  for (const [c, gs] of by) { let m = MATS.get(c); if (!m) { m = new THREE.MeshBasicMaterial({ color: c }); MATS.set(c, m); } out.add(new THREE.Mesh(mergeGeometries(gs), m.clone())); }
  return out;
}
const T = (g: THREE.BufferGeometry, x = 0, y = 0, z = 0) => g.translate(x, y, z);
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
const cyl = (a: number, b: number, h: number, s = 8) => new THREE.CylinderGeometry(a, b, h, s);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const sph = (r: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const tor = (r: number, t: number, rs = 5, ts = 20) => new THREE.TorusGeometry(r, t, rs, ts);
const lathe = (pts: [number, number][], s = 14) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s);

/** Counterfeiter / Last Toll mask: flared robe, gold collar, shoulders, sleeves and hands, a carved brow, cheek scars, chin and a spiked halo */
export function maskDeco() {
  const p: P[] = [[lathe([[0.86, 0.32], [1.0, 0.12], [1.2, 0.0], [1.12, 0.05]], 16), 0x3a2a4a], [tor(0.52, 0.09, 5, 18).rotateX(Math.PI / 2).translate(0, 1.98, 0), 0xb08a3a]];
  for (const sx of [-1, 1]) {
    p.push([sph(0.36, 10, 8).scale(1, 0.75, 0.9).translate(sx * 0.6, 1.88, 0), 0x2a2034], [cone(0.27, 1.0, 7).translate(sx * 0.86, 1.35, 0.12), 0x3a2a4a], [sph(0.14).translate(sx * 0.9, 0.82, 0.22), 0xe8dcc0]);
    p.push([box(0.06, 0.32, 0.05).rotateZ(sx * 0.3).translate(sx * 0.3, 2.28, 0.43), 0x8a2a3a]);
  }
  p.push([box(0.74, 0.09, 0.12).translate(0, 2.72, 0.42), 0xc8b89a], [cone(0.16, 0.36, 6).rotateX(Math.PI).translate(0, 1.82, 0.3), 0xe8dcc0]);
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; p.push([cone(0.07, 0.32, 4).rotateZ(-a).translate(Math.sin(a) * 1.1, 2.45 + Math.cos(a) * 1.1, -0.25), 0xb08a3a]); }
  return deco(p);
}
/** Last Toll stage 2 (the toll booth) and stage 3 (the root) */
export function tollDeco() {
  const p: P[] = [[box(2.2, 0.18, 1.8).translate(0, 2.3, 0), 0x2a2a34], [cone(1.45, 0.6, 4).rotateY(Math.PI / 4).translate(0, 2.68, 0), 0x4a3a3a], [box(1.24, 0.82, 0.06).translate(0, 1.7, 0.69), 0x1a1a22], [cyl(0.12, 0.14, 1.9).translate(1.0, 0.95, 0), 0x3a3a48]];
  for (const x of [0.8, 1.4, 2.0]) p.push([box(0.22, 0.18, 0.18).translate(x, 1.9, 0), 0x1a1a1a]);
  for (const sx of [-1, 1]) { p.push([box(0.22, 0.12, 0.06).translate(sx * 0.32, 1.15, 0.71), 0xffd23a]); for (const sz of [-1, 1]) p.push([cyl(0.2, 0.2, 0.16, 10).rotateX(Math.PI / 2).translate(sx * 0.75, 0.18, sz * 0.72), 0x1a1a22]); }
  return deco(p);
}
export function rootDeco() {
  const p: P[] = [];
  for (let k = 0; k < 5; k++) { const a = k * 1.3; p.push([new THREE.DodecahedronGeometry(0.26, 0).translate(Math.cos(a) * 0.75, 1.0 + Math.sin(k * 2.1) * 0.45, Math.sin(a) * 0.75), 0x3a2418]); }
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + 0.4; p.push([cone(0.12, 1.1, 5).rotateX(-0.35).rotateY(a).translate(Math.cos(a) * 0.35, 2.0, Math.sin(a) * 0.35), 0x4a2a1a]); }
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + 0.25; p.push([cyl(0.06, 0.13, 1.5, 5).rotateZ(Math.PI / 2).rotateY(-a).translate(Math.cos(a) * 1.25, 0.1, Math.sin(a) * 1.25), 0x3a2418]); }
  return deco(p);
}
/** Rimewyrm head: lower jaw, swept horns, an ice frill on the crown ring and a ridge of spikes */
export function rimeHeadDeco() {
  const p: P[] = [[cone(0.62, 1.7, 6).rotateX(Math.PI / 2).translate(0, 0.62, 0.55), 0xa8c8e8]];
  for (const sx of [-1, 1]) p.push([cone(0.13, 1.1, 5).rotateX(-1.0).translate(sx * 0.42, 1.75, -0.2), 0xf4fbff]);
  for (let k = 0; k < 7; k++) { const a = k / 7 * Math.PI * 2; p.push([cone(0.1, 0.5, 4).rotateZ(-a).translate(Math.sin(a) * 0.95, 1.0 + Math.cos(a) * 0.95, -0.42), 0xa8d0f0]); }
  for (const z of [0.5, 0.05, -0.35]) p.push([cone(0.12, 0.55, 4).translate(0, 1.6, z), 0xe0f4ff]);
  return deco(p);
}
/** one shared dorsal fin + side plates for every Rimewyrm body segment (oriented to the ground normal in layBody) */
let segG: THREE.BufferGeometry | null = null; const segM = new THREE.MeshBasicMaterial({ color: 0xe8f6ff });
export function rimeSegDeco(r: number) {
  if (!segG) segG = mergeGeometries([clean(cone(0.18, 0.75, 4).translate(0, 0.95, 0)), clean(box(0.08, 0.35, 0.6).rotateZ(0.6).translate(0.7, 0.35, 0)), clean(box(0.08, 0.35, 0.6).rotateZ(-0.6).translate(-0.7, 0.35, 0))]);
  const m = new THREE.Mesh(segG, segM); m.scale.setScalar(r / 0.85); return m;
}
/** Echo Smith: leather apron and belt, pauldrons, arms, a hammer handle, a horned helm over the visor and a forge chimney on the back */
export function smithDeco() {
  const p: P[] = [[box(1.25, 1.2, 0.1).rotateX(-0.12).translate(0, 0.85, 1.08), 0x6a4a2e], [tor(1.06, 0.08, 5, 24).rotateX(Math.PI / 2).translate(0, 1.0, 0), 0x2a1a12], [box(0.24, 0.2, 0.1).translate(0, 1.0, 1.12), 0xb08a3a]];
  for (const sx of [-1, 1]) p.push([sph(0.42, 10, 8).scale(1, 0.7, 1).translate(sx * 0.95, 1.7, 0), 0x4a3a34], [cyl(0.18, 0.22, 0.9).translate(sx * 1.12, 1.2, 0.08), 0x3a2a24], [sph(0.2).translate(sx * 1.12, 0.72, 0.1), 0x8a6a5a]);
  p.push([cyl(0.07, 0.07, 1.1).translate(1.0, 1.15, 0), 0x6a4a2e], [new THREE.SphereGeometry(0.5, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2).translate(0, 2.25, 0), 0x4a3a34], [box(0.1, 0.22, 0.7).translate(0, 2.76, 0), 0x2a1a12]);
  for (const sx of [-1, 1]) p.push([cone(0.09, 0.5, 5).rotateZ(-sx * 1.0).translate(sx * 0.55, 2.55, 0), 0xe8dcc0]);
  p.push([cyl(0.22, 0.28, 0.8).translate(0, 1.9, -0.75), 0x2a2020], [cyl(0.2, 0.2, 0.1).translate(0, 2.33, -0.75), 0xff6a1a]);
  return deco(p);
}
/** Epoch Eater: bone teeth in the triangle maw, two tilted clock rings with hour ticks, stubby legs and a horn crown under the era glyph */
export function eaterDeco() {
  const p: P[] = [];
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; p.push([cone(0.09, 0.36, 4).rotateZ(Math.PI / 2 - a + Math.PI).translate(Math.cos(a) * 0.72, 1.3 + Math.sin(a) * 0.72, 0.72), 0xf0e6cc]); }
  p.push([tor(1.55, 0.05, 4, 40).rotateX(Math.PI / 2 + 0.35).translate(0, 1.3, 0), 0x6a6a8a], [tor(1.7, 0.04, 4, 40).rotateX(Math.PI / 2 - 0.5).rotateY(0.8).translate(0, 1.3, 0), 0x5a5a7a]);
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; const v = new THREE.Vector3(Math.cos(a) * 1.55, 0, Math.sin(a) * 1.55).applyAxisAngle(new THREE.Vector3(1, 0, 0), 0.35); p.push([box(0.08, 0.2, 0.08).translate(v.x, 1.3 + v.y, v.z), 0xb8b8d0]); }
  for (let k = 0; k < 3; k++) { const a = k / 3 * Math.PI * 2 + 0.5; p.push([cone(0.3, 0.6, 5).rotateX(Math.PI).translate(Math.cos(a) * 0.7, 0.3, Math.sin(a) * 0.7), 0x1a1a2a]); p.push([cone(0.12, 0.6, 4).rotateX(Math.sin(a) * 0.4).rotateZ(-Math.cos(a) * 0.4).translate(Math.cos(a) * 0.35, 2.3, Math.sin(a) * 0.35), 0x3a3a4a]); }
  return deco(p);
}
/** Anti-Spiral: a spiked dark star at the core and two orbiting beads */
export function antiDeco() {
  const p: P[] = []; const dirs = new THREE.IcosahedronGeometry(1, 0).getAttribute('position'); const seen: string[] = [];
  for (let i = 0; i < dirs.count; i++) { const v = new THREE.Vector3().fromBufferAttribute(dirs, i).normalize(); const key = v.toArray().map(x => x.toFixed(2)).join(); if (seen.includes(key)) continue; seen.push(key);
    const c = cone(0.09, 0.45, 4); c.translate(0, 0.55, 0); c.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), v)); p.push([c, 0x2a2a5a]); }
  p.push([sph(0.12).translate(1.3, 0, 0), 0xc8c8ff], [sph(0.1).translate(-0.95, 0.3, 0.6), 0xc8c8ff]);
  return deco(p);
}
/** the Dimmer: a hood (the lamp stays clear in front), a tattered hem, a shoulder mantle, sleeves and a dead lantern */
export function dimmerDeco() {
  const p: P[] = [[cone(0.56, 1.0, 9).translate(0, 2.75, -0.12), 0x120618], [tor(0.62, 0.1, 5, 18).rotateX(Math.PI / 2).translate(0, 2.05, 0), 0x2a1a3a]];
  for (let k = 0; k < 9; k++) { const a = k / 9 * Math.PI * 2; p.push([cone(0.18, 0.45, 4).rotateX(Math.PI).translate(Math.cos(a) * 0.95, 0.12, Math.sin(a) * 0.95), 0x1a0a2a]); }
  for (const sx of [-1, 1]) p.push([cone(0.24, 1.0, 7).translate(sx * 0.72, 1.55, 0.2), 0x24102e]);
  p.push([cyl(0.01, 0.01, 0.4, 3).translate(-0.75, 0.85, 0.3), 0x3a2a4a], [box(0.26, 0.34, 0.26).translate(-0.75, 0.5, 0.3), 0x3a2a4a], [box(0.16, 0.22, 0.16).translate(-0.75, 0.5, 0.3), 0x5a4a3a]);
  return deco(p);
}
