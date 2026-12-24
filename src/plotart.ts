/* NB44: the Tend Plot, heart of the Still-Water Garden. One merged vertex-coloured body (same single draw as before):
   multi-tiered moss-trimmed hand-dressed stone curbing with beveled capstones, jade-inlaid corner markers, river pebbles,
   rich cultivated soil with a sculpted mound and concentric zen-raked furrows, a carved stone cradle holding the bound
   Taboshi leaves tied with golden-hemp cord, a miniature stone lantern (toro), and a bamboo water dipper on a small basin.
   Stage accents (dew / spore beads, sprouts) for the Seed's growth stages are separate small merged groups. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GQ, toon, glow } from './gfx';
import { fLite, fPart, fGrad, fMix, lilyPad, lotusPetal, mossCushion, naturalRock, steppingStone } from './floraart';

const cyl = (rt: number, rb: number, h: number, s = 12, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const merged = (P: THREE.BufferGeometry[]) => { const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, true, { vertexColors: true })); P.forEach(g => g.dispose()); return m; };
const ring = (r: number, t: number, s: number) => new THREE.TorusGeometry(r, t, s, Math.max(12, Math.round(r * (fLite() ? 16 : 26)))).rotateX(Math.PI / 2);

/** a hand-dressed curbstone: beveled block, slightly varied */
function curb(w: number, h: number, d: number, seed: number, lo: number, hi: number): THREE.BufferGeometry {
  const g = box(w, h, d);
  g.rotateY(0.05 * Math.sin(seed * 2.3));
  return fGrad(g, lo, hi, -h / 2, h / 2, 0.22);
}

export function plotBody(): THREE.Mesh {
  const lo = fLite();
  const P: THREE.BufferGeometry[] = [];
  const soilDk = 0x2e2118, soil = 0x3e2c1e, soilHi = 0x5a4028, ridge = 0x6a4c30, damp = 0x241a12;
  const stLo = 0x555e6c, stHi = 0xa6b0c0, capLo = 0x6c7686, capHi = 0xc2cad6, mossA = 0x2a6232, mossB = 0x66b252;

  // ---- lower outer tier: weathered garden edging (a low stone skirt) ----
  P.push(fGrad(cyl(1.62, 1.7, 0.12, lo ? 18 : 28).translate(0, 0.05, 0), 0x4a5260, 0x7e8896, 0, 0.12, 0.3));
  // ---- cultivated soil bed: dark humus sides + damp top ----
  P.push(fGrad(cyl(1.2, 1.3, 0.3, lo ? 18 : 28).translate(0, 0.15, 0), soilDk, soil, 0, 0.3, 0.3));
  P.push(fGrad(cyl(1.1, 1.16, 0.05, lo ? 18 : 28).translate(0, 0.315, 0), damp, soilHi, 0.29, 0.34, 0.1));
  // sculpted central mound where the Seed rests
  P.push(fGrad(new THREE.SphereGeometry(0.5, lo ? 12 : 18, lo ? 5 : 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.2, 1).translate(0, 0.33, 0), soil, 0x6a4a2e, 0.33, 0.43, 0.18));
  // concentric zen-raked furrows around the mound
  const furrows = lo ? [0.66, 0.94] : [0.62, 0.78, 0.94];
  for (const r of furrows) {
    P.push(fGrad(ring(r, 0.022, lo ? 4 : 5).translate(0, 0.343, 0), ridge, 0x7a5a38, 0.32, 0.37, 0.12));
    if (!lo) P.push(fPart(ring(r + 0.055, 0.012, 4).translate(0, 0.338, 0), damp));
  }
  // a few short radial furrow strokes on the mound's shoulder
  if (!lo) for (let k = 0; k < 8; k++) { const a = k / 8 * Math.PI * 2 + 0.2; const s = box(0.03, 0.012, 0.16); s.rotateY(-a).translate(Math.cos(a) * 0.46, 0.372 - 0.02 * 0, Math.sin(a) * 0.46); P.push(fPart(s, 0x74522f)); }

  // ---- upper tier: ring of hand-dressed rectangular curbstones, each capped by a beveled capstone ----
  const N = lo ? 14 : 18;
  const seg = (2 * Math.PI * 1.36) / N;
  for (let i = 0; i < N; i++) {
    const a = i / N * Math.PI * 2 + Math.PI / N;
    const hgt = 0.27 + 0.025 * Math.sin(i * 2.1);
    const c = fGrad(box(seg * 0.94, hgt, 0.26), stLo, i % 3 ? stHi : 0x929cac, -hgt / 2, hgt / 2, 0.26);
    c.rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.36, 0.1 + hgt / 2, Math.sin(a) * 1.36); P.push(c);
    // beveled capstone: wider slab with a chamfered top (two stacked slabs)
    const cap = fGrad(box(seg * 1.0, 0.05, 0.34), capLo, capHi, -0.025, 0.025, 0.12);
    cap.rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.36, 0.1 + hgt + 0.025, Math.sin(a) * 1.36); P.push(cap);
    const top = fGrad(box(seg * 0.9, 0.03, 0.28), capHi, 0xd6dce6, -0.015, 0.015, 0.05);
    top.rotateY(-a + Math.PI / 2).translate(Math.cos(a) * 1.36, 0.1 + hgt + 0.065, Math.sin(a) * 1.36); P.push(top);
  }
  // ---- four jade-inlaid corner markers: taller dressed posts with a cap and a jade rune inlay on the outward face ----
  for (let k = 0; k < 4; k++) {
    const a = k * Math.PI / 2 + Math.PI / 4;
    const x = Math.cos(a) * 1.4, z = Math.sin(a) * 1.4;
    P.push(fGrad(box(0.3, 0.5, 0.3).rotateY(-a).translate(x, 0.25, z), 0x4e5866, 0x9aa4b4, 0, 0.5, 0.25));
    P.push(fGrad(box(0.36, 0.06, 0.36).rotateY(-a).translate(x, 0.53, z), 0x7a8494, 0xc6ceda, 0.5, 0.56, 0.12));
    P.push(fGrad(box(0.28, 0.04, 0.28).rotateY(-a).translate(x, 0.58, z), 0x9aa4b4, 0xd6dce6, 0.56, 0.6, 0.05));
    const jd = new THREE.OctahedronGeometry(0.06, 0).scale(0.8, 1.3, 0.35); jd.rotateY(-a + Math.PI / 2).translate(x + Math.cos(a) * 0.155, 0.27, z + Math.sin(a) * 0.155);
    P.push(fGrad(jd, 0x2fa874, 0x9dffd0, 0.19, 0.35, 0.05));
    if (!lo) { const ru = box(0.12, 0.018, 0.012); ru.rotateY(-a + Math.PI / 2).translate(x + Math.cos(a) * 0.153, 0.4, z + Math.sin(a) * 0.153); P.push(fPart(ru, 0x7fe8b8)); }
  }
  // ---- moss tufts nestled against the stones, inside and outside ----
  const M = lo ? 6 : 10;
  for (let i = 0; i < M; i++) {
    const a = i / M * Math.PI * 2 + 0.35;
    for (const m of mossCushion(0.15, 0.07, i + 2, mossA, mossB, lo)) P.push(m.translate(Math.cos(a) * 1.12, 0.31, Math.sin(a) * 1.12));
    if (!lo || i % 2 === 0) for (const m of mossCushion(0.17, 0.08, i + 9, mossA, mossB, lo)) P.push(m.translate(Math.cos(a) * 1.62, 0.09, Math.sin(a) * 1.62));
  }
  // ---- clustered river pebbles outside the edging ----
  const PN = lo ? 8 : 16;
  for (let i = 0; i < PN; i++) {
    const a = i / PN * Math.PI * 2 + 0.12 + 0.08 * Math.sin(i * 2.7);
    const rr = 1.76 + 0.06 * Math.sin(i * 1.9);
    P.push(naturalRock(0.07 + 0.035 * ((i * 7) % 3) / 2, i + 4, { detail: 0, sy: 0.5, baseCol: 0x5c6470, topCol: i % 2 ? 0xa8b0be : 0x8c96a6 }).translate(Math.cos(a) * rr, 0.03, Math.sin(a) * rr));
  }

  // ---- carved stone cradle with the bound Taboshi leaves & braided golden-hemp cord (front-right) ----
  {
    const a = 0.95, x = Math.cos(a) * 1.76, z = Math.sin(a) * 1.76;
    P.push(fGrad(box(0.62, 0.12, 0.4).rotateY(-a).translate(x, 0.08, z), 0x4e5866, 0x8892a2, 0.02, 0.14, 0.25));
    P.push(fGrad(box(0.54, 0.06, 0.32).rotateY(-a).translate(x, 0.17, z), 0x7a8494, 0xb8c0ce, 0.14, 0.2, 0.15));
    const nL = lo ? 3 : 5;
    for (let j = 0; j < nL; j++) {
      const off = (j - (nL - 1) / 2) * 0.07;
      const lf = lotusPetal(0.62 - Math.abs(off) * 0.6, 0.26, 0.07, -1.25, j % 2 ? 0x4fa45c : 0x3f8e4c, 0xbef0bc, lo ? 3 : 4);
      lf.rotateY(-a + Math.PI / 2 + off * 1.2).translate(x - Math.sin(a) * off, 0.21 + j * 0.012, z + Math.cos(a) * off); P.push(lf);
    }
    // braided golden-hemp cord: two thin bands around the bundle
    for (const t of [-0.05, 0.05]) {
      const cord = new THREE.TorusGeometry(0.1, 0.018, lo ? 4 : 5, lo ? 8 : 12); cord.rotateY(-a + Math.PI / 2); cord.rotateX(0.3);
      cord.translate(x + Math.cos(a) * t, 0.27, z + Math.sin(a) * t); P.push(fGrad(cord, 0xa87a1e, 0xf2cf62, 0.18, 0.36, 0.1));
    }
  }

  // ---- miniature stone lantern (toro) at the back-left ----
  {
    const a = 2.45, x = Math.cos(a) * 1.78, z = Math.sin(a) * 1.78; const s = lo ? 6 : 8;
    P.push(fGrad(cyl(0.17, 0.2, 0.07, s).translate(x, 0.035, z), 0x4e5866, 0x7e8896, 0, 0.07, 0.25));
    P.push(fGrad(cyl(0.055, 0.07, 0.26, s).translate(x, 0.2, z), 0x6a7484, 0xa2acbc, 0.07, 0.33, 0.2));
    P.push(fGrad(cyl(0.15, 0.11, 0.04, s).translate(x, 0.35, z), 0x7a8494, 0xb4bcc8, 0.33, 0.37, 0.15));
    // light box with warm amber core (vertex-coloured; a bloom core is added on High)
    P.push(fGrad(cyl(0.1, 0.1, 0.14, s).translate(x, 0.44, z), 0xffb454, 0xffe0a0, 0.37, 0.51, 0.05));
    for (let k = 0; k < 4; k++) { const b = k * Math.PI / 2 + Math.PI / 4; P.push(fPart(box(0.025, 0.15, 0.025).translate(x + Math.cos(b) * 0.1, 0.44, z + Math.sin(b) * 0.1), 0x6a7484)); }
    P.push(fGrad(new THREE.ConeGeometry(0.2, 0.1, s).translate(x, 0.56, z), 0x5a6472, 0xaab4c2, 0.51, 0.61, 0.15));
    P.push(fPart(new THREE.SphereGeometry(0.035, 6, 4).translate(x, 0.63, z), 0x9aa4b4));
    for (const m of mossCushion(0.1, 0.04, 5, mossA, mossB, lo)) P.push(m.translate(x + 0.14, 0.06, z + 0.05));
  }

  // ---- bamboo water dipper resting on a small stone water basin (back-right) ----
  {
    const a = -0.35, x = Math.cos(a) * 1.8, z = Math.sin(a) * 1.8;
    P.push(fGrad(cyl(0.2, 0.23, 0.16, lo ? 8 : 12).translate(x, 0.08, z), 0x4e5866, 0x8a94a4, 0, 0.16, 0.25));
    P.push(fGrad(cyl(0.15, 0.15, 0.02, lo ? 8 : 12).translate(x, 0.165, z), 0x2a6a8e, 0x5fb4d8, 0.155, 0.175, 0.0));
    // dipper: bamboo cup + handle
    P.push(fGrad(cyl(0.055, 0.05, 0.07, lo ? 6 : 8).translate(x + 0.04, 0.2, z + 0.02), 0x9a8a3a, 0xd8c870, 0.16, 0.24, 0.1));
    const h = cyl(0.014, 0.014, 0.46, 5); h.rotateZ(Math.PI / 2 - 0.18); h.rotateY(-a + 0.6); h.translate(x - 0.12, 0.27, z - 0.1);
    P.push(fGrad(h, 0xa89848, 0xe0d080, 0.2, 0.34, 0.1));
  }
  // small lily pads tucked at the soil edge (front-left), tying the plot to the pond
  {
    const a = Math.PI - 0.55;
    P.push(lilyPad(0.2, 0.02, 0.28, { segs: lo ? 8 : 12, rings: 2, lip: 0.012 }).translate(Math.cos(a) * 0.98, 0.335, Math.sin(a) * 0.98));
  }
  return merged(P);
}

/** High-only glow accents: warm lantern core + drifting golden spore motes (one merged basic-material draw). */
export function plotGlow(): THREE.Object3D | null {
  if (GQ.level === 'low') return null;
  const P: THREE.BufferGeometry[] = [];
  const bare = (g: THREE.BufferGeometry) => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; };
  const a = 2.45, x = Math.cos(a) * 1.78, z = Math.sin(a) * 1.78;
  P.push(bare(new THREE.SphereGeometry(0.06, 8, 6).translate(x, 0.44, z)));
  const m = new THREE.Mesh(mergeGeometries(P)!, new THREE.MeshBasicMaterial({ color: 0xffc878 }));
  glow(m, false); m.name = 'nb44plotGlow'; m.userData.noGround = true; m.raycast = () => {};
  const grp = new THREE.Group(); grp.add(m);
  // drifting golden spore motes
  const n = 14, pos = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const t = i * 2.399; const r = 0.35 + 0.75 * ((i * 0.618) % 1); pos.set([Math.cos(t) * r, 0.55 + 1.3 * ((i * 0.382) % 1), Math.sin(t) * r], i * 3); }
  const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.BufferAttribute(pos, 3));
  const pts = new THREE.Points(pg, new THREE.PointsMaterial({ color: 0xffe09a, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false }));
  pts.name = 'nb44motes'; pts.userData.noGround = true; pts.raycast = () => {}; grp.add(pts);
  grp.name = 'nb44plotAccents'; return grp;
}

/** Stage accents for the Seed's growth (1 seed · 2 sprout · 3 bud · 4 jade pod · 5 hatched lotus).
 *  Parented to the stage group, so it is disposed with it. Kept low and close to the soil. */
export function plotStageAccent(stage: number): THREE.Object3D | null {
  if (stage <= 0) return null;
  const lo = fLite(); const P: THREE.BufferGeometry[] = [];
  // ring of tiny dew / spore beads on the mound, more as the Seed matures
  const nb = Math.min(10, 3 + stage * 2) - (lo ? 2 : 0);
  for (let i = 0; i < nb; i++) {
    const a = i / nb * Math.PI * 2 + stage * 0.4, r = 0.34 + 0.05 * (i % 2);
    P.push(fGrad(new THREE.SphereGeometry(0.035 + 0.008 * (i % 3), lo ? 5 : 7, lo ? 4 : 5).translate(Math.cos(a) * r, 0.035, Math.sin(a) * r), 0x6fd8c0, 0xd8fff0, 0, 0.07, 0.1));
  }
  // small companion sprouts / leaves around the base from the sprout stage on
  if (stage >= 2) { const ns = lo ? 3 : 5; for (let i = 0; i < ns; i++) { const a = i / ns * Math.PI * 2 + 0.7;
    for (const sx of [-1, 1]) { const lf = lotusPetal(0.2 + 0.03 * stage, 0.08, 0.03, -0.9, 0x2f7a3a, 0x9fe08a, lo ? 2 : 3); lf.rotateY(a + sx * 0.5).translate(Math.cos(a) * 0.3, 0.0, Math.sin(a) * 0.3); P.push(lf); } } }
  // hatched: fallen petals resting on the soil around the opened lotus
  if (stage >= 5) { const np = lo ? 4 : 7; for (let i = 0; i < np; i++) { const a = i / np * Math.PI * 2 + 0.3;
    P.push(lotusPetal(0.22, 0.1, 0.02, -1.5, 0x3f9a58, 0xc8f4b8, lo ? 2 : 3).rotateY(a).translate(Math.cos(a) * 0.55, 0.0, Math.sin(a) * 0.55)); } }
  const m = merged(P); m.name = 'nb44stageAccent'; return m;
}
