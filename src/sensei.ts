import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Sensei — built procedurally, flat/unlit materials, front-facing (+Z is forward).
 * Units: 1 = one eye width. SENSEI_HEIGHT (7.32) is the scale unit used by the game, so the head keeps its exact size.
 * Head (eyes, mask, mouth) is unchanged; the body below it is a compact, Mario-like build: the whole head group sits
 * HEAD_DROP lower on a `neck` pivot. Body (y up): boots 0..0.6, legs .., torso 1.4..3.3, collar to 3.46, mouth from 3.55.
 */
export const SENSEI_HEIGHT = 7.32;
/** how far the (unchanged) head sits below its original height, for the shorter body */
export const HEAD_DROP = 1.25;
/** actual standing height in model units (eyes top) */
export const SENSEI_TOTAL = SENSEI_HEIGHT - HEAD_DROP;
export const LAYOUT = {
  eyeW: 1, eyeH: 1, maskW: 2, maskH: 1.1, mouthH: 0.33, gap: 0.14, mouthBottom: 4.8,
};

function tex(rows: string[][]): THREE.CanvasTexture {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => r.forEach((col, x) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); }));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
const basic = (hex: string) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex) });
/** body only: unlit vertex-coloured material (colour comes from shade()) */
const basicV = () => new THREE.MeshBasicMaterial({ vertexColors: true });
/** body only: bake a soft vertical gradient around a base hex: bottom `dark` darker, top `light` lighter, middle = exact hex */
function shade(g: THREE.BufferGeometry, hex: string, light: number, dark: number): THREE.BufferGeometry {
  g.computeBoundingBox(); const bb = g.boundingBox!, pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(hex), c = new THREE.Color(), white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y);
    c.copy(base); if (t < 0.35) c.multiplyScalar(dark + (1 - dark) * (t / 0.35)); else if (t > 0.7) c.lerp(white, light * (t - 0.7) / 0.3);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

/** Extrude a 2D shape with thin depth; front/back use banded texture mapped across the shape bbox. */
function slab(shape: THREE.Shape, t: THREE.Texture, depth: number, sideHex: string): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  }
  // ExtrudeGeometry puts back lid then front lid in group 0 — split so only the FRONT lid carries the banded texture.
  const g0 = geo.groups.find(g => g.materialIndex === 0)!, g1 = geo.groups.find(g => g.materialIndex === 1)!;
  const half = g0.count / 2;
  geo.clearGroups();
  geo.addGroup(g0.start, half, 2); geo.addGroup(g0.start + half, half, 0); geo.addGroup(g1.start, g1.count, 1);
  return new THREE.Mesh(geo, [new THREE.MeshBasicMaterial({ map: t }), basic(sideHex), basic(sideHex)]);
}

function roundRect(x: number, y: number, w: number, h: number, r: [number, number, number, number]): THREE.Shape {
  const [tl, tr, br, bl] = r; const s = new THREE.Shape();
  s.moveTo(x + bl, y);
  s.lineTo(x + w - br, y); if (br) s.absarc(x + w - br, y + br, br, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - tr); if (tr) s.absarc(x + w - tr, y + h - tr, tr, 0, Math.PI / 2, false);
  s.lineTo(x + tl, y + h); if (tl) s.absarc(x + tl, y + h - tl, tl, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + bl); if (bl) s.absarc(x + bl, y + bl, bl, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Half-dome eye, 1 wide x 1 tall: semicircle top (r=.5) over a lower half with the OUTER bottom corner a quarter-circle. */
function eyeShape(side: 'L' | 'R'): THREE.Shape {
  const s = new THREE.Shape();
  if (side === 'L') {
    s.moveTo(1, 0); s.lineTo(1, 0.5);
    s.absarc(0.5, 0.5, 0.5, 0, Math.PI, false);   // dome over the top
    s.absarc(0.5, 0.5, 0.5, Math.PI, Math.PI * 1.5, false); // rounded bottom-left (outer)
    s.lineTo(1, 0);
  } else {
    s.moveTo(0, 0); s.lineTo(0, 0.5);
    s.absarc(0.5, 0.5, 0.5, Math.PI, 0, true);     // dome over the top
    s.absarc(0.5, 0.5, 0.5, 0, -Math.PI / 2, true); // rounded bottom-right (outer)
    s.lineTo(0, 0);
  }
  return s;
}

function mouthShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Quadratic midpoints, not control points, set the silhouette.
  // Edge y=0.22; top mid=0.34 (cp 0.46); bottom mid=0.01 (cp -0.20) → center thickness 0.33 ≈ 0.3×maskH.
  s.moveTo(-1, 0.22); s.quadraticCurveTo(0, 0.46, 1, 0.22);
  s.quadraticCurveTo(0, -0.20, -1, 0.22);
  return s;
}

export interface SenseiRig {
  root: THREE.Group; body: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
}

export function buildSensei(): SenseiRig {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const L = LAYOUT, D = 0.5;

  // ---------- HEAD ----------
  const neck = new THREE.Group(); neck.position.y = -HEAD_DROP; body.add(neck);
  const head = new THREE.Group(); head.position.z = -0.25; neck.add(head);
  const mouthTop = L.mouthBottom + L.mouthH;
  const maskY = mouthTop - 0.0 + L.gap - 0.0; // placeholder, set below
  const maskBottom = L.mouthBottom + 0.34 + L.gap; // mouth top at centre ≈ +0.34; gap ≈ 12.7% of maskH
  const eyeBottom = maskBottom + L.maskH;
  void maskY;

  const eyeTex = tex([['#777b7c', '#777b7c'], ['#d4d4d4', '#111113']]); // upper half gray; lower-left light; lower-right dark
  const eyeSide = '#4d5051';
  const eL = slab(eyeShape('L'), eyeTex, D, eyeSide); eL.position.set(-1, eyeBottom, 0);
  const eR = slab(eyeShape('R'), eyeTex, D, eyeSide); eR.position.set(0, eyeBottom, 0);
  head.add(eL, eR);

  const maskTex = tex([['#333333', '#444348', '#444348', '#333333']]);
  const mask = slab(roundRect(-1, 0, 2, L.maskH, [0.12, 0.12, 0.55, 0.55]), maskTex, D, '#26262a');
  mask.position.set(0, maskBottom, 0); head.add(mask);

  const mouthTex = tex([['#545456', '#3a3c39', '#b4b4b4', '#abacb4']]);
  const mouth = slab(mouthShape(), mouthTex, D * 0.8, '#2c2c2e');
  mouth.position.set(0, L.mouthBottom, D * 0.1); head.add(mouth);

  // ---------- TORSO (compact, rounded) ----------
  // flat colours stay the same hexes; a baked top-light / bottom-shade gradient gives the body form without lighting
  const tg = new RoundedBoxGeometry(1.72, 1.9, 1.15, 5, 0.54); // slight pear taper: a touch narrower at the chest than the hips
  { const q = tg.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - 0.07 * Math.max(0, q.getY(i)) / 0.95; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * (0.5 + 0.5 * k)); } tg.computeVertexNormals(); }
  const torso = new THREE.Mesh(shade(tg, '#2f2e33', 0.1, 0.78), basicV());
  torso.position.set(0, 2.35, 0); body.add(torso);
  const collar = new THREE.Mesh(shade(new RoundedBoxGeometry(1.75, 0.32, 1.2, 4, 0.14), '#232226', 0.08, 0.85), basicV());
  collar.position.set(0, 3.3, 0); body.add(collar);
  const belt = new THREE.Mesh(new THREE.CylinderGeometry(0.86, 0.86, 0.14, 24, 1, true), basic('#232226')); belt.scale.z = 0.69; belt.position.set(0, 1.52, 0); body.add(belt);
  const belly = slab(roundRect(-0.5, 0, 1.0, 0.82, [0.38, 0.38, 0.4, 0.4]), tex([['#86898e']]), 0.06, '#6a6d72');
  belly.position.set(0, 1.66, 0.575); body.add(belly);

  // emblem (#939393): slanted block, triangle, circle, half-pill on upper-right chest
  const em = new THREE.Group(); em.position.set(0.4, 2.78, 0.585); em.scale.setScalar(0.72); body.add(em);
  const embMat = basic('#939393');
  const sh = (s: THREE.Shape, x: number, y: number) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), embMat); m.position.set(x, y, 0); em.add(m); };
  const par = new THREE.Shape(); par.moveTo(0, 0); par.lineTo(0.34, 0); par.lineTo(0.46, 0.18); par.lineTo(0.12, 0.18); sh(par, -0.35, 0.18);
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.3, 0); tri.lineTo(0.15, 0.26); sh(tri, 0.12, 0.12);
  const circ = new THREE.Shape(); circ.absarc(0, 0, 0.11, 0, Math.PI * 2, false); sh(circ, -0.2, -0.08);
  const pill = new THREE.Shape(); pill.moveTo(-0.2, 0); pill.lineTo(0.2, 0); pill.absarc(0, 0, 0.2, 0, Math.PI, false); sh(pill, 0.2, -0.22);

  // ---------- ARMS (slim, natural shoulders) ----------
  const mkArm = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.98, 3.0, 0); body.add(g);
    const cap = new THREE.Mesh(shade(new THREE.SphereGeometry(0.3, 16, 12), '#55545a', 0.12, 0.8), basicV()); cap.scale.set(0.95, 0.82, 0.95); cap.position.x = -sx * 0.03; g.add(cap);
    const upper = new THREE.Mesh(shade(new THREE.CapsuleGeometry(0.22, 0.4, 4, 14), '#55545a', 0.1, 0.85), basicV()); upper.position.y = -0.42; g.add(upper);
    const elbow = new THREE.Mesh(new THREE.SphereGeometry(0.2, 12, 8), basic('#4a4950')); elbow.position.y = -0.72; g.add(elbow);
    const fore = new THREE.Mesh(shade(new THREE.CapsuleGeometry(0.21, 0.32, 4, 14), '#6a696f', 0.1, 0.85), basicV()); fore.position.y = -0.98; g.add(fore);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.25, 0.18, 16), basic('#2b2a32')); cuff.position.y = -1.22; g.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -1.42; g.add(hand);
    const palm = new THREE.Mesh(shade(new RoundedBoxGeometry(0.5, 0.34, 0.42, 3, 0.13), '#858a8d', 0.15, 0.8), basicV()); hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.3, 0.12, 2, 0.045), basic('#858a8d'));
      f.position.set(-0.195 + i * 0.13, -0.25, 0.0); hand.add(f);
    }
    const thumb = new THREE.Mesh(new RoundedBoxGeometry(0.11, 0.22, 0.12, 2, 0.045), basic('#858a8d')); thumb.position.set(sx * -0.2, -0.08, 0.17); thumb.rotation.x = -0.5; hand.add(thumb);
    return g;
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // ---------- LEGS + BOOTS (short legs, chunky boots) ----------
  const mkLeg = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.45, 1.45, 0); body.add(g);
    const leg = new THREE.Mesh(shade(new RoundedBoxGeometry(0.55, 0.72, 0.62, 3, 0.18), '#858a8d', 0.12, 0.85), basicV()); leg.position.y = -0.32; g.add(leg);
    const boot = new THREE.Mesh(shade(new RoundedBoxGeometry(0.78, 0.62, 1.12, 4, 0.26), '#55545a', 0.12, 0.85), basicV()); boot.position.set(0, -1.07, 0.15); g.add(boot);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.42, 18, 12), basic('#c2c2c2')); toe.scale.set(0.9, 0.85, 0.9); toe.position.set(0, -1.15, 0.6); g.add(toe);
    const sole = new THREE.Mesh(new RoundedBoxGeometry(0.82, 0.1, 1.16, 2, 0.04), basic('#2b2a32')); sole.position.set(0, -1.36, 0.17); g.add(sole);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.05, 8, 18), basic('#c2c2c2'));
    ring.rotation.y = Math.PI / 2; ring.position.set(-sx * 0.4, -1.02, -0.1); g.add(ring); // inner side
    return g;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // soles reach y = 1.45 - 1.36 - 0.05 = 0.04; body.position.y = -0.05 puts the feet on the ground
  root.userData.footOffset = 0;
  body.position.y = -0.05;
  return { root, body, head, armL, armR, legL, legR };
}
