import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

/**
 * Sensei — built procedurally, flat/unlit materials, front-facing (+Z is forward).
 * Units: 1 = one eye width. Total height ≈ 7.3 units; scaled by SENSEI_HEIGHT in game.
 * Layout (y up): boots 0..0.7, legs .., torso 1.9..4.7, mouth 4.8..5.08,
 * GAP (~12.7% of mask height) , mask 5.22..6.32, eyes 6.32..7.32.
 */
export const SENSEI_HEIGHT = 7.32;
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
  const head = new THREE.Group(); head.position.z = -0.25; body.add(head);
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

  // ---------- TORSO ----------
  const torsoMat = basic('#2f2e33');
  const torso = new THREE.Mesh(new RoundedBoxGeometry(2.3, 2.8, 1.4, 4, 0.4), torsoMat);
  torso.position.set(0, 3.3, 0); body.add(torso);
  const collar = new THREE.Mesh(new RoundedBoxGeometry(2.4, 0.5, 1.5, 4, 0.2), basic('#232226'));
  collar.position.set(0, 4.5, 0); body.add(collar);
  const belly = slab(roundRect(-0.65, 0, 1.3, 1.1, [0.45, 0.45, 0.5, 0.5]), tex([['#86898e']]), 0.08, '#6a6d72');
  belly.position.set(0, 2.25, 0.7); body.add(belly);

  // emblem (#939393): slanted block, triangle, circle, half-pill on upper-right chest
  const em = new THREE.Group(); em.position.set(0.55, 3.75, 0.72); body.add(em);
  const embMat = basic('#939393');
  const sh = (s: THREE.Shape, x: number, y: number) => { const m = new THREE.Mesh(new THREE.ShapeGeometry(s), embMat); m.position.set(x, y, 0); em.add(m); };
  const par = new THREE.Shape(); par.moveTo(0, 0); par.lineTo(0.34, 0); par.lineTo(0.46, 0.18); par.lineTo(0.12, 0.18); sh(par, -0.35, 0.18);
  const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.3, 0); tri.lineTo(0.15, 0.26); sh(tri, 0.12, 0.12);
  const circ = new THREE.Shape(); circ.absarc(0, 0, 0.11, 0, Math.PI * 2, false); sh(circ, -0.2, -0.08);
  const pill = new THREE.Shape(); pill.moveTo(-0.2, 0); pill.lineTo(0.2, 0); pill.absarc(0, 0, 0.2, 0, Math.PI, false); sh(pill, 0.2, -0.22);

  // ---------- ARMS ----------
  const mkArm = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 1.52, 4.15, 0); body.add(g);
    const pad = new THREE.Mesh(new THREE.SphereGeometry(0.62, 14, 10), basic('#55545a')); g.add(pad);
    const upper = new THREE.Mesh(new THREE.CapsuleGeometry(0.4, 0.55, 4, 12), basic('#55545a')); upper.position.y = -0.75; g.add(upper);
    const fore = new THREE.Mesh(new THREE.CapsuleGeometry(0.36, 0.5, 4, 12), basic('#6a696f')); fore.position.y = -1.5; g.add(fore);
    const cuff = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 0.3, 14), basic('#2b2a32')); cuff.position.y = -1.85; g.add(cuff);
    const hand = new THREE.Group(); hand.position.y = -2.1; g.add(hand);
    const palm = new THREE.Mesh(new RoundedBoxGeometry(0.62, 0.4, 0.5, 3, 0.15), basic('#858a8d')); hand.add(palm);
    for (let i = 0; i < 4; i++) {
      const f = new THREE.Mesh(new RoundedBoxGeometry(0.13, 0.4, 0.14, 2, 0.05), basic('#858a8d'));
      f.position.set(-0.24 + i * 0.16, -0.3, 0.0); hand.add(f);
    }
    return g;
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // ---------- LEGS + BOOTS ----------
  const mkLeg = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.62, 1.95, 0); body.add(g);
    const leg = new THREE.Mesh(new RoundedBoxGeometry(0.7, 1.2, 0.8, 3, 0.2), basic('#858a8d')); leg.position.y = -0.45; g.add(leg);
    const boot = new THREE.Mesh(new RoundedBoxGeometry(0.9, 0.8, 1.35, 4, 0.3), basic('#55545a')); boot.position.set(0, -1.5, 0.2); g.add(boot);
    const toe = new THREE.Mesh(new THREE.SphereGeometry(0.5, 16, 12), basic('#c2c2c2')); toe.scale.set(0.9, 0.85, 0.9); toe.position.set(0, -1.62, 0.78); g.add(toe);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.2, 0.06, 8, 18), basic('#c2c2c2'));
    ring.rotation.y = Math.PI / 2; ring.position.set(-sx * 0.46, -1.45, -0.15); g.add(ring); // inner side
    return g;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // boots bottom sits at y ≈ 0.1 → lift whole body so feet touch y=0
  body.position.y = 0.0 + 0.0;
  body.children.forEach(() => {});
  root.userData.footOffset = 0;
  // legs hang from y=1.95 down to boot bottom 1.95-1.9=0.05
  body.position.y = -0.05;
  return { root, body, head, armL, armR, legL, legR };
}
