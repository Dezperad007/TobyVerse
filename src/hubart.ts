/* M9: Hub detail pass. Each piece is one vertex-coloured toon body (one draw call), built from merged parts. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { lite, em, fl, sp, flame, sparks } from './structart';
import { toon } from './gfx';
import { lilyPad, lotusParts, lotusPetal, naturalRock, mossCushion, cattailReedGeo, steppingStone } from './floraart';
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
  /* M15: colonnade on the plinth (door arc left open), an entablature ring, arched window frames with solid mullions, a rooftop armillary + spire, entrance rune pillars and lantern posts */
  for (let k = 0; k < 16; k++) { const a = k / 16 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.45) continue; const x = Math.sin(a) * 2.74, z = Math.cos(a) * 2.74;
    P.push(part(cyl(0.13, 0.13, 0.08, 8).translate(x, 0.5, z), trim), part(cyl(0.085, 0.1, 1.0, 8).translate(x, 1.0, z), light), part(box(0.24, 0.07, 0.24).translate(x, 1.53, z).rotateY(0), trim)); }
  P.push(part(new THREE.TorusGeometry(2.74, 0.06, 4, 48, Math.PI * 2 - 0.9).rotateX(Math.PI / 2).rotateY(-Math.PI / 2 + 0.45).translate(0, 1.58, 0), brass));
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5) continue;
    const fr = new THREE.TorusGeometry(0.2, 0.035, 4, 12, Math.PI).translate(0, 1.1, 0); const sideL = box(0.05, 0.42, 0.05).translate(-0.2, 0.89, 0), sideR = box(0.05, 0.42, 0.05).translate(0.2, 0.89, 0), sill = box(0.5, 0.05, 0.1).translate(0, 0.68, 0), mull = box(0.03, 0.62, 0.04).translate(0, 0.98, 0);
    for (const g of [fr, sideL, sideR, sill, mull]) P.push(part(g.translate(0, 0, 2.58).rotateY(a), brass)); }
  P.push(part(cyl(0.035, 0.06, 1.1, 6).translate(0, 4.6, 0), brass), part(new THREE.OctahedronGeometry(0.1, 0).translate(0, 5.2, 0), brass));
  for (const [rx, rz] of [[1.2, 0], [0, 1.0], [Math.PI / 2, 0]] as [number, number][]) P.push(part(new THREE.TorusGeometry(0.5, 0.025, 4, 28).rotateX(rx).rotateZ(rz).translate(0, 4.5, 0), brass));
  for (const sx of [-1, 1]) { P.push(part(box(0.3, 0.2, 0.3).translate(sx * 1.05, 0.1, 3.55), trim), part(box(0.2, 1.1, 0.2).translate(sx * 1.05, 0.75, 3.55), stone), part(new THREE.ConeGeometry(0.16, 0.3, 4).rotateY(Math.PI / 4).translate(sx * 1.05, 1.45, 3.55), brass));
    P.push(part(cyl(0.05, 0.07, 1.2, 6).translate(sx * 1.55, 0.6, 3.3), dark), part(box(0.22, 0.04, 0.22).translate(sx * 1.55, 1.22, 3.3), brass), part(new THREE.ConeGeometry(0.17, 0.16, 4).rotateY(Math.PI / 4).translate(sx * 1.55, 1.52, 3.3), brass)); }
  return body(P);
}
/** M15: the Observatory's glowing parts (window panes, rune slots on the entrance pillars, lantern flames): one bright mesh for the bloom layer */
export function observatoryGlow(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.5) continue;
    P.push(new THREE.CircleGeometry(0.18, 10, 0, Math.PI).translate(0, 1.1, 2.565).rotateY(a), new THREE.PlaneGeometry(0.36, 0.42).translate(0, 0.89, 2.565).rotateY(a)); }
  for (const sx of [-1, 1]) { for (let k = 0; k < 3; k++) P.push(new THREE.PlaneGeometry(0.07, 0.16).rotateZ(k % 2 ? 0.5 : -0.5).translate(sx * 1.05, 0.55 + k * 0.25, 3.651));
    P.push(new THREE.OctahedronGeometry(0.1, 0).translate(sx * 1.55, 1.36, 3.3)); }
  const clean = P.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  const m = new THREE.Mesh(mergeGeometries(clean)!, new THREE.MeshBasicMaterial({ color: 0xbfeaff, side: THREE.DoubleSide })); P.forEach(g => g.dispose()); m.name = 'observatoryGlow'; return m;
}
/** a Gate Stone's base: a stepped octagonal plinth with an inlay ring and rubble (the stone, band and runes stay as they were) */
export function gateBase(seed: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [part(cyl(1.05, 1.22, 0.2, 8).translate(0, 0.1, 0), 0x56606b), part(cyl(0.86, 0.96, 0.16, 8).translate(0, 0.28, 0), 0x6a7480),
    part(new THREE.TorusGeometry(0.9, 0.035, 4, 24).rotateX(Math.PI / 2).translate(0, 0.21, 0), 0x3a4250)];
  for (let k = 0; k < 4; k++) { const a = seed * 1.7 + k * 1.9; P.push(naturalRock(0.16 + 0.06 * (k % 2), seed + k, { detail: 0, sy: 0.52, baseCol: 0x4c5464, topCol: k % 2 ? 0x7c8698 : 0x929cae }).translate(Math.cos(a) * 1.35, 0.05, Math.sin(a) * 1.35)); }
  return body(P, true);
}
/** NB41: the tend-plot: raised soil bed with furrows, faceted mineral border stones, cushion moss & sculpted Taboshi leaves */
export function plotBody(): THREE.Mesh {
  const lo = lite();
  const P: THREE.BufferGeometry[] = [part(cyl(1.12, 1.2, 0.3, 18).translate(0, 0.15, 0), 0x3a3028), part(cyl(1.02, 1.08, 0.06, 18).translate(0, 0.31, 0), 0x4a3a2c)];
  for (const z of [-0.5, 0, 0.5]) P.push(part(box(1.6 - Math.abs(z) * 1.1, 0.06, 0.16).translate(0, 0.36, z), 0x5a4632));
  for (let i = 0; i < 11; i++) { const a = i / 11 * Math.PI * 2;
    P.push(naturalRock(0.26 + 0.07 * Math.sin(i * 2.3), i + 1, { detail: lo ? 0 : 1, sy: 0.54, baseCol: 0x566070, topCol: i % 3 ? 0x9ca6b8 : 0x828ea0 }).translate(Math.cos(a) * 1.3, 0.14, Math.sin(a) * 1.3)); }
  for (let i = 0; i < 5; i++) { const a = i * 1.3 + 0.4;
    for (const m of mossCushion(0.16, 0.08, i + 2, 0x2c6434, 0x66b252, true)) P.push(m.translate(Math.cos(a) * 1.44, 0.04, Math.sin(a) * 1.44)); }
  for (const sx of [-1, 1]) {
    const lf = lotusPetal(0.85, 0.48, 0.09, -0.15, 0x4fa45c, 0xbef0bc, lo ? 3 : 4).rotateY(sx > 0 ? Math.PI / 2 : -Math.PI / 2).translate(sx * 1.35, 0.1, 0.6);
    P.push(lf, part(cyl(0.03, 0.03, 0.5, 4).rotateZ(sx * 0.9).translate(sx * 1.45, 0.12, 0.6), 0x4f7a3a));
  }
  return body(P, true);
}
/** NB41: the pond's edge: faceted river stones, cushion moss, curving cattail reed clumps & floating notched lilypads */
export function pondEdge(r: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [], lo = lite(); const n = Math.round(r * 7);
  for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + Math.sin(i * 3.1) * 0.05, rr = r + 0.12 + 0.08 * Math.sin(i * 1.7);
    const colTop = i % 4 === 0 ? 0x7e8898 : i % 2 ? 0x98a2b4 : 0xb0bac8;
    P.push(naturalRock(0.3 + 0.08 * Math.sin(i * 2.9), i + 3, { detail: lo ? 0 : 1, sy: 0.46, baseCol: 0x4c5462, topCol: colTop }).translate(Math.cos(a) * rr, 0.06, Math.sin(a) * rr));
    if (!lo && i % 4 === 1) for (const m of mossCushion(0.22, 0.09, i + 7, 0x2a6232, 0x64b054, true)) P.push(m.translate(Math.cos(a) * (rr + 0.16), 0.05, Math.sin(a) * (rr + 0.16)));
  }
  for (let c = 0; c < 5; c++) { const a = c * 1.31 + 0.5, rr = r + 0.34;
    const rd = cattailReedGeo(lo).scale(0.68, 0.64, 0.68).rotateY(a + 0.4).translate(Math.cos(a) * rr, 0.0, Math.sin(a) * rr);
    P.push(rd); }
  // Floating notched lilypads & small lotus buds near the pond edge
  for (let k = 0; k < 4; k++) { const a = k * 1.55 + 0.2, rr = r * (0.58 + 0.12 * (k % 2));
    P.push(lilyPad(0.48 + 0.08 * (k % 2), 0.045, 0.28, { segs: lo ? 10 : 14, rings: 2, lip: 0.025 }).rotateY(a).translate(Math.cos(a) * rr, 0.082, Math.sin(a) * rr));
    if (k % 2 === 0) for (const lp of lotusParts(0.45, { withCore: true })) P.push(lp.rotateY(a).translate(Math.cos(a) * rr, 0.125, Math.sin(a) * rr)); }
  return body(P, true);
}
/** NB41: natural beveled stepping flagstones along a path of points on the surface (merged; one draw) */
export function pathStones(pts: { p: THREE.Vector3; n: THREE.Vector3 }[]): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), Y = new THREE.Vector3(0, 1, 0);
  pts.forEach((s, i) => { const g = steppingStone(0.34 + 0.05 * Math.sin(i * 2.1), 0.12, i, 0x566070, i % 3 ? 0x929dad : 0x7e8a9c);
    q.setFromUnitVectors(Y, s.n); m4.compose(s.p.clone().addScaledVector(s.n, -0.045), q, new THREE.Vector3(1, 1, 1)); g.applyMatrix4(m4); P.push(g); });
  const m = body(P, true); m.userData.noGround = true; return m;
}
/** sat0's relay base: a stepped hex plinth with carved panels, a banded column, four struts and a cradle ring under the core */
export function relayBase(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [], st = 0x8892a4, dk = 0x5f6a7c, lt = 0xa9b3c4, cy = 0x3f86c8;
  P.push(part(cyl(1.62, 1.78, 0.24, 6).translate(0, 0.12, 0), dk), part(cyl(1.38, 1.5, 0.42, 6).translate(0, 0.45, 0), st), part(cyl(1.22, 1.32, 0.1, 6).translate(0, 0.71, 0), lt));
  for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; P.push(part(box(0.9, 0.24, 0.05).translate(0, 0.46, 1.25).rotateY(a), dk), part(box(0.5, 0.05, 0.06).translate(0, 0.46, 1.28).rotateY(a), cy)); }
  P.push(part(cyl(0.3, 0.42, 1.7, 6).translate(0, 1.6, 0), st));
  for (const y of [1.0, 1.65, 2.3]) P.push(part(cyl(0.38 - (y - 1) * 0.05, 0.4 - (y - 1) * 0.05, 0.1, 6).translate(0, y, 0), dk));
  for (let k = 0; k < 4; k++) { const a = k * Math.PI / 2 + Math.PI / 4; const s = box(0.1, 1.3, 0.1); s.rotateZ(0.5).translate(0.55, 2.0, 0).rotateY(a); P.push(part(s, dk)); }
  P.push(part(new THREE.TorusGeometry(0.95, 0.07, 6, 24).rotateX(Math.PI / 2).translate(0, 2.42, 0), lt), part(cyl(0.5, 0.36, 0.16, 12).translate(0, 2.5, 0), dk));
  for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.6; P.push(naturalRock(0.18, k + 3, { detail: 0, sy: 0.52, baseCol: 0x4c5464, topCol: 0x8692a6 }).translate(Math.cos(a) * 2.0, 0.05, Math.sin(a) * 2.0)); }
  return body(P, true);
}
/** the spore-total area: a stone basin with a lotus fountain and glowing spore beads in the water */
export function sporeBasin(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [], st = 0x8892a4, dk = 0x5f6a7c;
  P.push(part(cyl(1.3, 1.4, 0.22, 20).translate(0, 0.11, 0), dk), part(new THREE.TorusGeometry(1.08, 0.16, 6, 28).rotateX(Math.PI / 2).translate(0, 0.42, 0), st), part(cyl(1.0, 1.08, 0.3, 20).translate(0, 0.3, 0), st));
  P.push(part(cyl(0.98, 0.98, 0.04, 20).translate(0, 0.44, 0), 0x2f86b8), part(cyl(0.16, 0.22, 0.5, 8).translate(0, 0.66, 0), st));
  for (const lp of lotusParts(0.68, { withCore: true })) P.push(lp.translate(0, 0.88, 0));
  for (let k = 0; k < 7; k++) { const a = k * 2.4, r = 0.35 + 0.4 * ((k * 37) % 10) / 10; P.push(part(new THREE.SphereGeometry(0.07, 6, 4).translate(Math.cos(a) * r, 0.49, Math.sin(a) * r), 0xffe48a)); }
  for (let k = 0; k < 3; k++) { const a = k * 2.2 + 0.3; P.push(lilyPad(0.24, 0.025, 0.28, { segs: 10, rings: 2, lip: 0.015 }).rotateY(a).translate(Math.cos(a) * 0.6, 0.46, Math.sin(a) * 0.6)); }
  return body(P, true);
}
/** Satoby's spot: a low gold-trimmed stone perch with a lotus cushion, a spore basket and a little lantern */
export function satobyPerch(): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [], st = 0x8892a4, gold = 0xd8b04a;
  P.push(part(cyl(0.62, 0.7, 0.36, 10).translate(0, 0.18, 0), st), part(new THREE.TorusGeometry(0.6, 0.04, 4, 24).rotateX(Math.PI / 2).translate(0, 0.36, 0), gold));
  P.push(part(cyl(0.5, 0.56, 0.12, 14).translate(0, 0.42, 0), 0x4f9a6a));
  for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2; P.push(lotusPetal(0.34, 0.2, 0.05, -0.22, k % 2 ? 0xe498be : 0xf2b4d4, 0xfff0f6, 3).translate(0, 0.48, 0.36).rotateY(a)); }
  P.push(part(cyl(0.2, 0.15, 0.22, 8, true).translate(0.95, 0.11, 0.2), 0x9a7a4a), part(new THREE.TorusGeometry(0.2, 0.025, 4, 12).rotateX(Math.PI / 2).translate(0.95, 0.22, 0.2), 0x7a5a2a));
  for (let k = 0; k < 3; k++) P.push(part(new THREE.SphereGeometry(0.07, 6, 4).translate(0.9 + k * 0.06, 0.25, 0.16 + k * 0.05), 0xffe48a));
  P.push(part(box(0.06, 0.8, 0.06).translate(-0.9, 0.4, -0.2), 0x6a5030), part(box(0.24, 0.24, 0.24).translate(-0.9, 0.9, -0.2), 0xffd86b), part(cone(0.2, 0.16, 4).rotateY(Math.PI / 4).translate(-0.9, 1.1, -0.2), gold));
  return body(P, true);
}
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
/** terrace dressing: lily stone lanterns (Lily Terrace) or basalt braziers with embers (Ember Terrace), one merged body */
export function terraceProp(kind: 'lily' | 'ember', seed: number): THREE.BufferGeometry[] {
  const P: THREE.BufferGeometry[] = [], lo = lite();
  if (kind === 'lily') { /* NB40: a small kasuga-style stone lantern: hex base, ringed post, a lotus platform, a six-post fire box with a glowing core, a hex roof with curled corners and a jewel */
    const st = 0x9aa8b0, dk = 0x6a7880;
    P.push(part(cyl(0.34, 0.42, 0.16, 6).translate(0, 0.08, 0), dk), part(cyl(0.24, 0.3, 0.08, 6).translate(0, 0.2, 0), st), part(cyl(0.1, 0.13, 0.56, lo ? 6 : 10).translate(0, 0.52, 0), st));
    P.push(part(cyl(0.3, 0.15, 0.12, 6).translate(0, 0.86, 0), dk), part(cyl(0.27, 0.27, 0.04, 6).translate(0, 0.94, 0), st), part(cyl(0.27, 0.27, 0.04, 6).translate(0, 1.22, 0), st));
    for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.push(part(box(0.05, 0.26, 0.05).translate(Math.sin(a) * 0.22, 1.08, Math.cos(a) * 0.22), st)); }
    P.push(em(part(cyl(0.18, 0.18, 0.24, 6).translate(0, 1.08, 0), 0xffe2a0)));
    P.push(part(cyl(0.5, 0.48, 0.05, 6).translate(0, 1.265, 0), dk), part(cyl(0.08, 0.48, 0.22, 6).translate(0, 1.4, 0), dk), part(new THREE.SphereGeometry(0.075, 8, 6).scale(1, 1.25, 1).translate(0, 1.57, 0), st));
    if (!lo) { P.push(part(new THREE.TorusGeometry(0.12, 0.02, 4, 10).rotateX(Math.PI / 2).translate(0, 0.52, 0), dk));
      for (let i = 0; i < 6; i++) P.push(part(cone(0.035, 0.13, 4).translate(0, 0.065, 0).rotateX(0.75).translate(0, 1.27, 0.5).rotateY(i * Math.PI / 3), dk)); }
    P.push(part(new THREE.CircleGeometry(0.34, 10).rotateX(-Math.PI / 2).translate(0.5, 0.02, 0.2), 0x3f9a5a));
  } else { /* NB40: a basalt brazier: footed base and banded shaft, a turned bowl with a gilt rim, a glowing coal bed with living flames and sparks */
    const st = 0x3a3036, dk = 0x2a2226, gild = 0xb8904a;
    P.push(part(cyl(0.38, 0.48, 0.2, 7).translate(0, 0.1, 0), dk), part(cyl(0.18, 0.28, 0.6, 7).translate(0, 0.5, 0), st));
    P.push(part(new THREE.LatheGeometry([[0.2, 0.8], [0.3, 0.84], [0.44, 0.96], [0.5, 1.08], [0.53, 1.11], [0.5, 1.13], [0.42, 1.06]].map(([r, y]) => new THREE.Vector2(r, y)), lo ? 9 : 18), st));
    P.push(part(new THREE.TorusGeometry(0.52, 0.025, 4, lo ? 12 : 24).rotateX(Math.PI / 2).translate(0, 1.115, 0), gild), part(new THREE.TorusGeometry(0.22, 0.03, 4, 12).rotateX(Math.PI / 2).translate(0, 0.62, 0), gild));
    P.push(part(cyl(0.44, 0.44, 0.04, 9).translate(0, 1.08, 0), 0x2a1410), em(part(new THREE.SphereGeometry(0.2, 8, 4).scale(1, 0.35, 1).translate(0.04, 1.1, 0), 0xd8501a))); /* dark coal bed, a glowing heart */
    if (!lo) for (let k = 0; k < 7; k++) { const a = k * 0.9 + seed, rr = 0.16 + 0.1 * (k % 3); P.push(em(part(new THREE.DodecahedronGeometry(0.045, 0).translate(Math.cos(a) * rr, 1.11, Math.sin(a) * rr), k % 2 ? 0xff8a2a : 0xb83a12))); }
    for (let k = 0; k < 3; k++) { const a = seed + k * 2.1; P.push(part(new THREE.CylinderGeometry(0.06, 0.12, 0.7 - k * 0.15, 5).rotateZ(0.2).translate(Math.cos(a) * 0.75, 0.3, Math.sin(a) * 0.75), 0x2a2026)); }
    P.push(...fl(flame(0, 1.08, 0, 0.75, 0.6, seed * 1.3)), ...fl(flame(0.14, 1.07, 0.06, 0.45, 0.35, seed * 1.3 + 2)));
    const s = sp(sparks(0, 1.15, 0, 1.6, 8, seed)); if (s) P.push(s);
  }
  return P;
}
/** NB40: a Gate pylon on the Continent: a stepped drum, an entasis fluted shaft with carved bronze bands, corbelled capital and claws cradling the crystal (same base footprint as before) */
export function pylonBody(): THREE.Mesh { const P: THREE.BufferGeometry[] = [], lo = lite(), st = 0x8a8478, dk = 0x6a6458, lt = 0xb0aa98, br = 0x9a7a3a, sg = lo ? 8 : 16;
  P.push(part(cyl(1.1, 1.4, 0.4, sg).translate(0, 0.2, 0), dk), part(cyl(0.82, 0.98, 0.18, sg).translate(0, 0.49, 0), st), part(new THREE.TorusGeometry(0.66, 0.06, 4, sg * 2).rotateX(Math.PI / 2).translate(0, 0.6, 0), lt));
  P.push(part(cyl(0.45, 0.6, 3.6, sg).translate(0, 2.2, 0), st));
  if (!lo) for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(part(box(0.06, 2.6, 0.04).translate(0, 2.3, 0.55).rotateX(-0.04).rotateY(a), dk)); }
  for (const y of [3.65, 3.9]) P.push(part(new THREE.TorusGeometry(0.5, 0.045, 4, sg * 2).rotateX(Math.PI / 2).translate(0, y, 0), br));
  P.push(part(cyl(0.75, 0.5, 0.35, sg).translate(0, 4.1, 0), lt), part(cyl(0.8, 0.8, 0.08, sg).translate(0, 4.31, 0), st));
  if (!lo) for (let i = 0; i < 4; i++) P.push(part(box(0.16, 0.3, 0.2).translate(0, 3.9, 0.62).rotateY(i * Math.PI / 2 + Math.PI / 4), dk));
  for (let i = 0; i < 4; i++) P.push(part(cone(0.06, 0.6, 4).rotateZ(-0.35).translate(0.36, 4.62, 0).rotateY(i * Math.PI / 2), br));
  const m = body(P, true); return m; }
export const mergedBody = (P: THREE.BufferGeometry[]) => body(P, true);
/** M9g Mirror Rift dressing: jagged standing mirror shards (violet glass with a cyan edge) and broken Gate stubs, mirrored from the garden */
export function riftPiece(seed: number): THREE.BufferGeometry[] {
  const P: THREE.BufferGeometry[] = []; const r = (k: number) => 0.5 + 0.5 * Math.sin(seed * 12.9898 + k * 78.233);
  if (seed % 3 === 2) { /* a broken Gate Stone stub on a cracked plinth */
    P.push(part(cyl(0.95, 1.1, 0.2, 8).translate(0, 0.1, 0), 0x3a2a52), part(new THREE.DodecahedronGeometry(0.6, 0).scale(0.8, 1.2, 0.7).translate(0, 0.75, 0), 0x6a4a9a));
    for (let k = 0; k < 3; k++) { const a = k * 2.1 + seed; P.push(part(new THREE.TetrahedronGeometry(0.22).translate(Math.cos(a) * 1.2, 0.08, Math.sin(a) * 1.2), 0x8a6ac8)); }
    return P; }
  for (let k = 0; k < 3; k++) { const h = 1.0 + r(k) * 1.6, w = 0.35 + r(k + 3) * 0.35; const s = new THREE.Shape(); s.moveTo(-w, 0); s.lineTo(w, 0); s.lineTo(w * (0.3 + r(k + 5) * 0.5), h * (0.6 + r(k + 7) * 0.2)); s.lineTo(-w * 0.1, h); s.lineTo(-w * 0.8, h * 0.5);
    const g = new THREE.ExtrudeGeometry(s, { depth: 0.06, bevelEnabled: false }).translate(0, 0, -0.03); g.deleteAttribute('uv');
    const e = new THREE.EdgesGeometry(g); void e; g.rotateZ((r(k + 9) - 0.5) * 0.4).rotateY(k * 2.1 + seed).translate(Math.cos(k * 2.1) * 0.5 * k, -0.08, Math.sin(k * 2.1) * 0.5 * k);
    P.push(part(g, k % 2 ? 0x9a7ae8 : 0x7a5ad0)); }
  P.push(part(new THREE.TorusGeometry(0.6, 0.04, 4, 14).rotateX(Math.PI / 2).translate(0, 0.02, 0), 0x5ff0ff));
  return P;
}

/* NB26: sat0's Spire Relay. A tall needle with a double helical ribbon coiling up it (one helix on Low), glowing edge rails,
   stacked twisting halo rings and a bright tip. `spin` turns on its axis every frame (game.ts), so the coil reads as a
   continuously climbing spiral. Base of the spire sits on relayBase()'s cradle (y = 2.5). */
class Helix extends THREE.Curve<THREE.Vector3> {
  constructor(public y0: number, public h: number, public r0: number, public r1: number, public turns: number, public ph: number, public off = 0) { super(); }
  getPoint(t: number, out = new THREE.Vector3()) { const a = t * this.turns * Math.PI * 2 + this.ph, r = this.r0 + (this.r1 - this.r0) * t + this.off; return out.set(Math.cos(a) * r, this.y0 + t * this.h, Math.sin(a) * r); }
}
/** a flat spiral-ramp ribbon: radial width w (inner..outer), vertical thickness th, following a tapering helix */
function helixRibbon(c: Helix, w: number, th: number, seg: number): THREE.BufferGeometry {
  const P: number[] = [], I: number[] = []; const rails: [number, number][] = [[-w / 2, th / 2], [w / 2, th / 2], [w / 2, -th / 2], [-w / 2, -th / 2]];
  for (let i = 0; i <= seg; i++) { const t = i / seg, a = t * c.turns * Math.PI * 2 + c.ph, r = c.r0 + (c.r1 - c.r0) * t, y = c.y0 + t * c.h, k = 1 - t * 0.55;
    for (const [dr, dy] of rails) { const rr = r + dr * k; P.push(Math.cos(a) * rr, y + dy, Math.sin(a) * rr); } }
  for (let i = 0; i < seg; i++) for (let f = 0; f < 4; f++) { const a = i * 4 + f, b = i * 4 + (f + 1) % 4, c2 = a + 4, d = b + 4; I.push(a, c2, b, b, c2, d); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setIndex(I); const ng = g.toNonIndexed(); ng.computeVertexNormals(); g.dispose(); return ng;
}
export function sat0Spire(awake: boolean, lite: boolean) {
  const spin = new THREE.Group(); spin.name = 'sat0Spire';
  const Y0 = 2.6, H = 5.2, turns = lite ? 3 : 3.5, segs = lite ? 70 : 160;
  // the needle: tapered banded column, carried by the spin group so the bands visibly turn
  const P: THREE.BufferGeometry[] = [part(cyl(0.2, 0.3, H + 0.2, 8).translate(0, Y0 + H / 2, 0), 0x5f6a7c)];
  for (let k = 0; k < 6; k++) { const y = Y0 + 0.4 + k * (H / 6.2), r = 0.3 - k * 0.03; P.push(part(cyl(r, r + 0.03, 0.09, 8).translate(0, y, 0), 0xa9b3c4)); }
  P.push(part(cyl(0.05, 0.18, 0.7, 8).translate(0, Y0 + H + 0.35, 0), 0xd8b04a));
  const helices = lite ? [0] : [0, Math.PI];
  for (const ph of helices) P.push(part(helixRibbon(new Helix(Y0, H, 1.15, 0.32, turns, ph), 0.34, 0.08, segs), ph ? 0xcfe0f4 : 0xf0f6ff));
  spin.add(body(P));
  const edgeCol = awake ? 0x4fb4fe : 0x3a4658, edgeCol2 = awake ? 0x9ff0ff : 0x444c5c;
  const edges: THREE.Mesh[] = [];
  for (const ph of helices) { const e = new THREE.Mesh(new THREE.TubeGeometry(new Helix(Y0 + 0.04, H, 1.15, 0.32, turns, ph, 0.17), segs, lite ? 0.035 : 0.03, lite ? 3 : 5), new THREE.MeshBasicMaterial({ color: ph ? edgeCol2 : edgeCol })); e.name = 'spireEdge'; spin.add(e); edges.push(e); }
  // stacked twisting halo rings (counter-rotated in game.ts)
  const rings: THREE.Mesh[] = []; const nR = lite ? 3 : 5;
  for (let k = 0; k < nR; k++) { const t = (k + 0.5) / nR, r = 1.55 - t * 1.0; const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 4, lite ? 24 : 40), new THREE.MeshBasicMaterial({ color: k % 2 ? edgeCol2 : edgeCol }));
    m.position.y = Y0 + t * H; m.rotation.x = Math.PI / 2 + Math.sin(k * 1.9) * 0.22; m.rotation.y = Math.cos(k * 1.3) * 0.22; m.name = 'spireRing'; rings.push(m); }
  const tip = new THREE.Mesh(new THREE.OctahedronGeometry(0.34, 0), new THREE.MeshBasicMaterial({ color: awake ? 0xf4fbff : 0x555a66 })); tip.scale.set(1, 1.5, 1); tip.position.y = Y0 + H + 0.95; tip.name = 'spireTip';
  return { spin, edges, rings, tip, tipY: tip.position.y, top: Y0 + H };
}
