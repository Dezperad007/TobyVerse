/* NB41: shared botanical & mineral craft helpers (lilypads, lotuses, grass, reeds, ferns, trees, mushrooms, natural rocks, basalt, crystals).
   Does not import propart/worlddress/planets to avoid circular deps. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GQ } from './gfx';

const V = THREE.Vector3;
export const fLite = () => GQ.level === 'low';

export function fMix(a: number, b: number, t: number): number {
  const ar = (a >> 16) & 255, ag = (a >> 8) & 255, ab = a & 255;
  const br = (b >> 16) & 255, bg = (b >> 8) & 255, bb = b & 255;
  return (Math.round(ar + (br - ar) * t) << 16) | (Math.round(ag + (bg - ag) * t) << 8) | Math.round(ab + (bb - ab) * t);
}

/** Normalize to non-indexed with position + normal (and color if present), no uv */
export function fClean(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const n = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'color') n.deleteAttribute(k);
  if (!n.attributes.normal) n.computeVertexNormals();
  return n;
}

/** Flat-colored part compatible with propart.part / craftBody / mergeGeometries */
export function fPart(g: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const n = fClean(g); g.dispose();
  const cnt = n.attributes.position.count, a = new Float32Array(cnt * 3), c = new THREE.Color(hex);
  for (let i = 0; i < cnt; i++) { a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b; }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}

/** Vertical vertex-color gradient (y0..y1) with soft normal-Y AO */
export function fGrad(g: THREE.BufferGeometry, loHex: number, hiHex: number, y0: number, y1: number, ao = 0.24): THREE.BufferGeometry {
  const n = fClean(g); g.dispose();
  const pos = n.attributes.position, nor = n.attributes.normal, cnt = pos.count;
  const a = new Float32Array(cnt * 3), c0 = new THREE.Color(loHex), c1 = new THREE.Color(hiHex), c = new THREE.Color();
  const inv = 1 / Math.max(1e-4, y1 - y0);
  for (let i = 0; i < cnt; i++) {
    const t = THREE.MathUtils.clamp((pos.getY(i) - y0) * inv, 0, 1);
    const ny = nor ? nor.getY(i) : 0.5;
    const k = 1 - ao * (0.55 * (1 - t) + 0.45 * Math.max(0, -ny));
    c.copy(c0).lerp(c1, t).multiplyScalar(k);
    a[i * 3] = c.r; a[i * 3 + 1] = c.g; a[i * 3 + 2] = c.b;
  }
  n.setAttribute('color', new THREE.BufferAttribute(a, 3));
  return n;
}

/** Safe merge helper that disposes inputs */
export function fMerge(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  const m = mergeGeometries(parts)!;
  for (const p of parts) p.dispose();
  return m;
}

// ---------- LILYPADS & LOTUSES ----------

export interface LilyPadOpts {
  segs?: number; rings?: number; lip?: number; veins?: number;
  baseCol?: number; rimCol?: number; veinCol?: number; underCol?: number;
  flatWhite?: boolean;
}

/** Organic notched lilypad with upturned outer lip rim, radial vein ridges & emerald->chartreuse vertex shading.
 *  Centered at y=0..h (same footprint radius r and thickness h as the old CylinderGeometry). */
export function lilyPad(r: number, h: number, notch = 0.26, opts: LilyPadOpts = {}): THREE.BufferGeometry {
  const lo = fLite();
  const segs = opts.segs ?? (lo ? 14 : 24);
  const rings = opts.rings ?? (lo ? 2 : 3);
  const lip = opts.lip ?? Math.min(0.045, h * 0.45);
  const veins = opts.veins ?? (lo ? 7 : 11);
  const fw = !!opts.flatWhite;
  const cCenter = new THREE.Color(fw ? 0xb4c8b4 : (opts.baseCol ?? 0x266a38));
  const cRim = new THREE.Color(fw ? 0xffffff : (opts.rimCol ?? 0x62b85a));
  const cVein = new THREE.Color(fw ? 0xf2ffe8 : (opts.veinCol ?? 0x88d46e));
  const cUnder = new THREE.Color(fw ? 0x708474 : (opts.underCol ?? 0x1a482a));

  const a0 = notch, span = Math.PI * 2 - notch * 2;
  const pos: number[] = [], col: number[] = [];
  const cc = new THREE.Color();

  // Helper to evaluate pad surface point (top or bottom) at ring fraction f in [0..1] and angle index j in [0..segs]
  const pt = (f: number, j: number, top: boolean): [number, number, number, THREE.Color] => {
    const u = j / segs, a = a0 + u * span;
    // Slight organic edge undulation & gentle pinch near notch
    const edgeWob = 1 + 0.032 * Math.sin(a * 5 + 0.7) + 0.018 * Math.cos(a * 8 - 0.4);
    const rr = r * f * (1 + (edgeWob - 1) * f * f);
    const x = Math.sin(a) * rr, z = Math.cos(a) * rr;
    // Radial vein ridge wave (strongest mid-pad, fades at center and notch edges)
    const vWave = Math.pow(Math.max(0, Math.cos((u * veins) * Math.PI * 2)), 6);
    const notchFade = Math.sin(u * Math.PI);
    const veinK = vWave * Math.sin(f * Math.PI) * notchFade;
    // Upturned lip near outer rim
    const lipY = Math.pow(f, 3.2) * lip;
    // Subtle central dimple
    const dimple = -0.004 * Math.exp(-f * f * 8) * Math.min(r, 1.5);
    const y = top
      ? h + lipY + dimple + veinK * Math.min(0.032, h * 0.35)
      : Math.max(0, lipY * 0.55 - 0.005);
    if (top) {
      cc.copy(cCenter).lerp(cRim, Math.pow(f, 0.75));
      if (veinK > 0.08) cc.lerp(cVein, veinK * 0.55);
      // Slight darkening right at the central stem dimple
      if (f < 0.25) cc.multiplyScalar(0.84 + 0.16 * (f / 0.25));
    } else {
      cc.copy(cUnder).lerp(cCenter, f * 0.35);
    }
    return [x, y, z, cc.clone()];
  };

  const tri = (p0: [number, number, number, THREE.Color], p1: [number, number, number, THREE.Color], p2: [number, number, number, THREE.Color]) => {
    pos.push(p0[0], p0[1], p0[2], p1[0], p1[1], p1[2], p2[0], p2[1], p2[2]);
    col.push(p0[3].r, p0[3].g, p0[3].b, p1[3].r, p1[3].g, p1[3].b, p2[3].r, p2[3].g, p2[3].b);
  };

  // Top & bottom radial rings
  for (let ri = 0; ri < rings; ri++) {
    const f0 = ri / rings, f1 = (ri + 1) / rings;
    for (let j = 0; j < segs; j++) {
      // Top
      const t00 = pt(f0, j, true), t01 = pt(f0, j + 1, true), t10 = pt(f1, j, true), t11 = pt(f1, j + 1, true);
      if (ri === 0) { tri(t00, t10, t11); }
      else { tri(t00, t10, t11); tri(t00, t11, t01); }
      // Bottom (reversed winding)
      const b00 = pt(f0, j, false), b01 = pt(f0, j + 1, false), b10 = pt(f1, j, false), b11 = pt(f1, j + 1, false);
      if (ri === 0) { tri(b00, b11, b10); }
      else { tri(b00, b11, b10); tri(b00, b01, b11); }
    }
  }
  // Outer rim skirt
  for (let j = 0; j < segs; j++) {
    const t0 = pt(1, j, true), t1 = pt(1, j + 1, true), b0 = pt(1, j, false), b1 = pt(1, j + 1, false);
    tri(t0, b0, b1); tri(t0, b1, t1);
  }
  // Notch cut walls (j=0 and j=segs)
  for (let ri = 0; ri < rings; ri++) {
    const f0 = ri / rings, f1 = (ri + 1) / rings;
    const t0a = pt(f0, 0, true), t1a = pt(f1, 0, true), b0a = pt(f0, 0, false), b1a = pt(f1, 0, false);
    tri(t0a, b0a, b1a); tri(t0a, b1a, t1a);
    const t0b = pt(f0, segs, true), t1b = pt(f1, segs, true), b0b = pt(f0, segs, false), b1b = pt(f1, segs, false);
    tri(t0b, b1b, b0b); tri(t0b, t1b, b1b);
  }

  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Curved, cupped, pointed lotus petal (base at origin, extends along +Z / +Y).
 *  Paints a smooth base->tip vertex-color gradient. */
export function lotusPetal(len: number, width: number, cup: number, tiltX: number, baseCol: number, tipCol: number, segs = 4): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const c0 = new THREE.Color(baseCol), c1 = new THREE.Color(tipCol), cc = new THREE.Color();
  const rows: [number, number, number, THREE.Color][][] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    // Graceful teardrop width profile: narrow base -> full belly at t=0.45 -> pointed tip at t=1
    const w = width * Math.sin(Math.pow(t, 0.72) * Math.PI);
    const z = t * len;
    // Gentle upward arch toward the tip
    const yBase = Math.sin(t * Math.PI) * len * 0.14 + t * t * len * 0.16;
    const thick = (1 - t * 0.75) * width * 0.09;
    cc.copy(c0).lerp(c1, Math.pow(t, 0.85));
    const cDark = cc.clone().multiplyScalar(0.84);
    if (i === segs) {
      rows.push([[0, yBase + cup * 0.15, z, cc.clone()]]);
    } else {
      rows.push([
        [-w * 0.5, yBase + cup * Math.sin(t * Math.PI), z, cc.clone()],
        [0, yBase, z, cDark],
        [w * 0.5, yBase + cup * Math.sin(t * Math.PI), z, cc.clone()],
        [0, yBase - thick, z, cDark], // slight thickness keel underneath so petal reads solid from any angle
      ]);
    }
  }
  const tri = (a: [number, number, number, THREE.Color], b: [number, number, number, THREE.Color], d: [number, number, number, THREE.Color]) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]);
    col.push(a[3].r, a[3].g, a[3].b, b[3].r, b[3].g, b[3].b, d[3].r, d[3].g, d[3].b);
  };
  for (let i = 0; i < segs; i++) {
    const r0 = rows[i], r1 = rows[i + 1];
    if (r1.length === 1) {
      const tip = r1[0];
      // Upper face
      tri(r0[0], r0[1], tip); tri(r0[1], r0[2], tip);
      // Lower face
      tri(r0[2], r0[3], tip); tri(r0[3], r0[0], tip);
    } else {
      // Upper cupped face (left + right quads)
      tri(r0[0], r0[1], r1[1]); tri(r0[0], r1[1], r1[0]);
      tri(r0[1], r0[2], r1[2]); tri(r0[1], r1[2], r1[1]);
      // Lower keel face
      tri(r0[2], r0[3], r1[3]); tri(r0[2], r1[3], r1[2]);
      tri(r0[3], r0[0], r1[0]); tri(r0[3], r1[0], r1[3]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.rotateX(tiltX);
  g.computeVertexNormals();
  return g;
}

/** Multi-layered lotus blossom (2 rings on Low, 3 on High) + optional golden stamen crown */
export function lotusParts(scale = 1, opts: { baseCol?: number; midCol?: number; tipCol?: number; coreCol?: number; withCore?: boolean; flatWhite?: boolean } = {}): THREE.BufferGeometry[] {
  const lo = fLite(), fw = !!opts.flatWhite;
  const bCol = fw ? 0xb8a4b0 : (opts.baseCol ?? 0xd86aa8);
  const mCol = fw ? 0xdcccd6 : (opts.midCol ?? 0xf49ec8);
  const tCol = fw ? 0xffffff : (opts.tipCol ?? 0xfff0f6);
  const seg = lo ? 3 : 4;
  const P: THREE.BufferGeometry[] = [];
  const rings: [number, number, number, number, number, number, number, number][] = lo
    ? [[7, 0.56, 0.3, 0.08, -0.32, 0.14, 0, bCol], [5, 0.44, 0.24, 0.07, -0.78, 0.08, 0.45, mCol]]
    : [[8, 0.58, 0.32, 0.09, -0.26, 0.15, 0, bCol], [7, 0.48, 0.27, 0.08, -0.64, 0.1, 0.4, mCol], [5, 0.36, 0.2, 0.06, -1.04, 0.05, 0.15, mCol]];
  for (const [n, len, w, cup, tilt, rad, off, bc] of rings) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + off;
      const p = lotusPetal(len * scale, w * scale, cup * scale, tilt, bc, tCol, seg);
      p.translate(0, 0.04 * scale, rad * scale).rotateY(a);
      P.push(p);
    }
  }
  if (opts.withCore) {
    const cc = opts.coreCol ?? 0xffd65c;
    P.push(fGrad(new THREE.CylinderGeometry(0.16 * scale, 0.1 * scale, 0.18 * scale, lo ? 7 : 10).translate(0, 0.14 * scale, 0), fMix(cc, 0x8a5a10, 0.45), cc, 0.04 * scale, 0.24 * scale, 0.15));
    const stN = lo ? 6 : 10;
    for (let i = 0; i < stN; i++) {
      const a = (i / stN) * Math.PI * 2, rr = 0.18 * scale;
      P.push(fPart(new THREE.SphereGeometry(0.036 * scale, 5, 4).translate(Math.cos(a) * rr, 0.24 * scale, Math.sin(a) * rr), 0xfff0a0));
    }
  }
  return P;
}

/** Instanced lotus blossom geometry for planets.ts (flatWhite so instanceColor tints cleanly) */
export function lotusBlossomGeo(): THREE.BufferGeometry {
  return fMerge(lotusParts(0.95, { flatWhite: true, withCore: false }));
}

// ---------- GRASS, REEDS, FERNS, FLOWERS & MOSS ----------

/** Curved, tapered, slightly V-creased grass/reed/fern blade (root at y=0, curves toward +X) */
export function curvedBlade(w: number, h: number, bend: number, segs: number, loCol: number, hiCol: number): THREE.BufferGeometry {
  const pos: number[] = [], col: number[] = [];
  const c0 = new THREE.Color(loCol), c1 = new THREE.Color(hiCol), cc = new THREE.Color();
  const rows: [number, number, number, THREE.Color][][] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs;
    const hw = w * 0.5 * (1 - Math.pow(t, 1.35));
    const bx = bend * Math.pow(t, 1.85);
    const by = h * t * (1 - 0.12 * Math.abs(bend / Math.max(0.2, h)) * t);
    cc.copy(c0).lerp(c1, Math.pow(t, 0.8));
    if (i === segs) {
      rows.push([[bx, by, 0, cc.clone()]]);
    } else {
      const crease = hw * 0.35;
      rows.push([
        [bx - crease, by, -hw, cc.clone().multiplyScalar(0.92)],
        [bx + crease * 0.6, by, 0, cc.clone()],
        [bx - crease, by, hw, cc.clone().multiplyScalar(0.92)],
      ]);
    }
  }
  const tri = (a: [number, number, number, THREE.Color], b: [number, number, number, THREE.Color], d: [number, number, number, THREE.Color]) => {
    pos.push(a[0], a[1], a[2], b[0], b[1], b[2], d[0], d[1], d[2]);
    col.push(a[3].r, a[3].g, a[3].b, b[3].r, b[3].g, b[3].b, d[3].r, d[3].g, d[3].b);
  };
  for (let i = 0; i < segs; i++) {
    const r0 = rows[i], r1 = rows[i + 1];
    if (r1.length === 1) {
      const tip = r1[0];
      tri(r0[0], r0[1], tip); tri(r0[1], r0[2], tip);
      tri(r0[1], r0[0], tip); tri(r0[2], r0[1], tip); // double-sided
    } else {
      tri(r0[0], r0[1], r1[1]); tri(r0[0], r1[1], r1[0]);
      tri(r0[1], r0[2], r1[2]); tri(r0[1], r1[2], r1[1]);
      tri(r0[1], r0[0], r1[0]); tri(r0[1], r1[0], r1[1]);
      tri(r0[2], r0[1], r1[1]); tri(r0[2], r1[1], r1[2]);
    }
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.computeVertexNormals();
  return g;
}

/** Instanced grass tuft geometry (flatWhite vertex-color gradient from shaded root -> sunlit tip) */
export function grassTuftGeo(lo = fLite()): THREE.BufferGeometry {
  const n = lo ? 4 : 7, seg = lo ? 2 : 3;
  const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + (i % 2) * 0.31;
    const h = 0.42 + ((i * 37) % 10) * 0.032;
    const w = 0.095 + (i % 3) * 0.014;
    const bend = 0.14 + (i % 3) * 0.07;
    const b = curvedBlade(w, h, bend, seg, 0x6e8068, 0xffffff);
    b.rotateY(a).translate(Math.cos(a) * 0.04, 0, Math.sin(a) * 0.04);
    P.push(b);
  }
  return fMerge(P);
}

/** Instanced cattail reed clump (curved stalks + arching marsh blades + fuzzy umber cattail head) */
export function cattailReedGeo(lo = fLite()): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [];
  const seg = lo ? 3 : 5;
  // Main tall reed stalk with gentle curve
  const stalk = (h: number, bendX: number, bendZ: number, ox: number, oz: number, withHead: boolean) => {
    const curve = new THREE.QuadraticBezierCurve3(new V(ox, 0, oz), new V(ox + bendX * 0.4, h * 0.55, oz + bendZ * 0.4), new V(ox + bendX, h, oz + bendZ));
    P.push(fGrad(new THREE.TubeGeometry(curve, seg, 0.026, lo ? 4 : 5, false), 0x607850, 0xeeffda, 0, h, 0.18));
    if (withHead) {
      const headP = curve.getPoint(0.84);
      const tan = curve.getTangent(0.84).normalize();
      const q = new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), tan);
      // Fuzzy brown cattail head (tinted slightly warm even under olive instanceColor)
      const head = new THREE.CapsuleGeometry(0.062, 0.24, 3, lo ? 5 : 7);
      head.applyQuaternion(q).translate(headP.x, headP.y, headP.z);
      P.push(fGrad(head, 0x5c3624, 0x9c6244, headP.y - 0.16, headP.y + 0.16, 0.18));
      // Fine top spike
      const tipP = curve.getPoint(0.98);
      const spike = new THREE.ConeGeometry(0.016, 0.24, 4).applyQuaternion(q).translate(tipP.x, tipP.y + 0.06, tipP.z);
      P.push(fPart(spike, 0xc8b482));
    }
  };
  stalk(1.55, 0.12, 0.05, 0, 0, true);
  stalk(1.32, -0.16, 0.12, 0.12, 0.04, !lo);
  if (!lo) stalk(1.08, 0.08, -0.14, -0.09, -0.06, false);
  // Arching basal marsh-leaf blades
  const nb = lo ? 2 : 4;
  for (let i = 0; i < nb; i++) {
    const a = i * 1.65 + 0.4;
    const bl = curvedBlade(0.08, 0.85 + (i % 2) * 0.25, 0.34, lo ? 2 : 3, 0x58744c, 0xf0ffd8);
    bl.rotateY(a).translate(Math.cos(a) * 0.06, 0, Math.sin(a) * 0.06);
    P.push(bl);
  }
  return fMerge(P);
}

/** Instanced wildflower geometry (curved stem, basal leaves, cupped 5-petal blossom, golden pollen heart) */
export function wildflowerGeo(lo = fLite()): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [];
  const curve = new THREE.QuadraticBezierCurve3(new V(0, 0, 0), new V(0.04, 0.2, 0.02), new V(0.06, 0.36, 0.02));
  P.push(fGrad(new THREE.TubeGeometry(curve, lo ? 3 : 4, 0.014, 4, false), 0x486e42, 0x80b068, 0, 0.36, 0.15));
  for (const s of [-1, 1]) {
    const lf = curvedBlade(0.06, 0.2, 0.12, 2, 0x486e42, 0x8ac06a);
    lf.rotateY(s * 1.3 + 0.3);
    P.push(lf);
  }
  for (let k = 0; k < 5; k++) {
    const p = lotusPetal(0.14, 0.085, 0.022, -0.25, 0xd8c8d4, 0xffffff, 2);
    p.rotateY((k / 5) * Math.PI * 2).translate(0.06, 0.36, 0.02);
    P.push(p);
  }
  P.push(fPart(new THREE.SphereGeometry(0.042, 6, 4).scale(1, 0.7, 1).translate(0.06, 0.38, 0.02), 0xffe066));
  return fMerge(P);
}

/** Organic layered cushion moss mound */
export function mossCushion(r: number, h: number, seed: number, baseCol = 0x2a5a32, tipCol = 0x62a852, lo = fLite()): THREE.BufferGeometry[] {
  const P: THREE.BufferGeometry[] = [];
  const lobes = lo ? 3 : 5;
  for (let i = 0; i < lobes; i++) {
    const a = seed * 1.7 + i * 2.399;
    const dist = i === 0 ? 0 : r * (0.38 + 0.22 * ((i * 7 + seed) % 3) / 2);
    const lr = r * (i === 0 ? 0.72 : 0.44 + 0.12 * (i % 2));
    const lh = h * (i === 0 ? 1.0 : 0.65 + 0.2 * ((i + seed) % 2));
    const g = new THREE.SphereGeometry(lr, lo ? 6 : 8, lo ? 4 : 5, 0, Math.PI * 2, 0, Math.PI * 0.56);
    const q = g.attributes.position;
    for (let j = 0; j < q.count; j++) {
      const x = q.getX(j), y = q.getY(j), z = q.getZ(j);
      const bump = 1 + 0.14 * Math.sin(x * 7 + seed) * Math.cos(z * 7 - i);
      q.setXYZ(j, x * bump, y * (lh / lr) * bump, z * bump);
    }
    g.computeVertexNormals();
    g.translate(Math.cos(a) * dist, 0, Math.sin(a) * dist);
    P.push(fGrad(g, baseCol, tipCol, 0, lh, 0.25));
  }
  return P;
}

/** Instanced moss clump geometry (flatWhite) */
export function mossClumpGeo(lo = fLite()): THREE.BufferGeometry {
  return fMerge(mossCushion(0.32, 0.14, 1, 0x728a74, 0xffffff, lo));
}

/** Botanical arching fern rosette (2 tiers of curved fronds + central fiddlehead curls on High) */
export function fernRosette(scale: number, seed: number, lo = fLite()): THREE.BufferGeometry[] {
  const P: THREE.BufferGeometry[] = [];
  const nOuter = lo ? 5 : 8, nInner = lo ? 0 : 4;
  for (let i = 0; i < nOuter; i++) {
    const a = (i / nOuter) * Math.PI * 2 + seed * 0.7 + (i % 2) * 0.18;
    const len = (0.95 + 0.22 * Math.sin(i * 2.1 + seed)) * scale;
    const w = 0.26 * scale;
    const bend = len * (0.68 + 0.12 * (i % 3));
    const fr = curvedBlade(w, len, bend, lo ? 3 : 5, 0x1e5a2c, i % 2 ? 0x54a850 : 0x68bc58);
    fr.rotateZ(-0.22).rotateY(a);
    P.push(fr);
  }
  for (let i = 0; i < nInner; i++) {
    const a = (i / nInner) * Math.PI * 2 + seed * 1.3 + 0.4;
    const len = (0.62 + 0.12 * (i % 2)) * scale;
    const fr = curvedBlade(0.18 * scale, len, len * 0.35, 4, 0x266c34, 0x7ed062);
    fr.rotateZ(-0.08).rotateY(a);
    P.push(fr);
  }
  if (!lo) {
    // Central unfurling fiddlehead curls
    for (let i = 0; i < 2; i++) {
      const a = seed + i * 2.8;
      const fh = new THREE.TorusGeometry(0.065 * scale, 0.022 * scale, 4, 8, Math.PI * 1.55);
      fh.rotateY(a).translate(Math.cos(a) * 0.05 * scale, 0.26 * scale, Math.sin(a) * 0.05 * scale);
      P.push(fPart(fh, 0x74c658));
    }
  }
  return P;
}

// ---------- NATURAL ROCKS, BOULDERS, BASALT & CRYSTALS ----------

export interface RockOpts {
  sx?: number; sy?: number; sz?: number;
  baseCol?: number; topCol?: number;
  detail?: number; flatWhite?: boolean;
}

/** Faceted, stratified natural rock with grounded bottom & multi-tone mineral vertex shading */
export function naturalRock(r: number, seed: number, opts: RockOpts = {}): THREE.BufferGeometry {
  const lo = fLite();
  const detail = opts.detail ?? (lo ? 0 : 1);
  const sx = opts.sx ?? (1 + 0.22 * Math.sin(seed * 3.1));
  const sy = opts.sy ?? (0.62 + 0.18 * Math.cos(seed * 1.7));
  const sz = opts.sz ?? (1 + 0.22 * Math.sin(seed * 5.3));
  const g0 = new THREE.IcosahedronGeometry(r, detail);
  const q = g0.attributes.position;
  let yMin = 1e9, yMax = -1e9;
  for (let i = 0; i < q.count; i++) {
    let x = q.getX(i), y = q.getY(i), z = q.getZ(i);
    const len = Math.hypot(x, y, z) || 1;
    const nx = x / len, ny = y / len, nz = z / len;
    // Deterministic directional strata + craggy facets
    const n1 = Math.sin(nx * 3.7 + seed * 1.9) * Math.cos(nz * 3.3 - seed * 1.3);
    const n2 = Math.sin(ny * 5.2 + nx * 2.4 + seed * 2.7);
    const k = 1 + 0.17 * n1 + 0.09 * n2;
    x *= sx * k;
    z *= sz * k;
    // Flatten underside slightly so rock sits grounded on planet surface
    y *= sy * (ny < -0.25 ? 0.68 : k);
    // Subtle terraced ledge step
    y += 0.04 * r * Math.sin(y * 6 / Math.max(0.2, r) + seed);
    q.setXYZ(i, x, y, z);
    if (y < yMin) yMin = y;
    if (y > yMax) yMax = y;
  }
  g0.rotateY(seed * 1.37);
  // Non-indexed before computeVertexNormals so facets read crisp and geological!
  const g = g0.toNonIndexed(); g0.dispose();
  g.deleteAttribute('uv');
  g.computeVertexNormals();
  const fw = !!opts.flatWhite;
  const cLo = fw ? 0x6c727c : (opts.baseCol ?? 0x525a66);
  const cHi = fw ? 0xffffff : (opts.topCol ?? 0xa6aeb8);
  return fGrad(g, cLo, cHi, yMin, yMax, 0.28);
}

/** Grounded pebble skirt around a boulder, cairn, tree, or stone */
export function pebbleSkirt(r: number, n: number, seed: number, colA: number, colB: number, lo = fLite()): THREE.BufferGeometry[] {
  if (lo) return [];
  const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < n; i++) {
    const a = seed * 1.9 + (i / n) * Math.PI * 2 + 0.25 * Math.sin(i * 3.1 + seed);
    const rr = r * (0.88 + 0.24 * ((i * 7 + seed) % 5) / 4);
    const pr = 0.08 + 0.06 * ((i * 3 + seed) % 3) / 2;
    const g = naturalRock(pr, seed + i * 2.1, { detail: 0, sy: 0.52, baseCol: fMix(colA, 0x181c22, 0.35), topCol: i % 2 ? colA : colB });
    g.translate(Math.cos(a) * rr, pr * 0.28, Math.sin(a) * rr);
    P.push(g);
  }
  return P;
}

/** Natural beveled flagstone / river-stone stepping slab (same height h and footprint radius r) */
export function steppingStone(r: number, h: number, seed: number, colLo: number, colHi: number): THREE.BufferGeometry {
  const seg = fLite() ? 7 : 9;
  const pts = [[0, 0], [r * 1.04, 0], [r * 1.0, h * 0.68], [r * 0.86, h], [0, h]].map(([x, y]) => new THREE.Vector2(x, y));
  const g0 = new THREE.LatheGeometry(pts, seg);
  const q = g0.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x);
    const wob = 1 + 0.14 * Math.sin(a * 3 + seed * 2.1) + 0.07 * Math.cos(a * 5 - seed);
    q.setX(i, x * wob);
    q.setZ(i, z * wob * (0.78 + 0.14 * Math.cos(seed * 1.3)));
  }
  g0.rotateY(seed * 0.9);
  const g = g0.toNonIndexed(); g0.dispose(); g.deleteAttribute('uv'); g.computeVertexNormals();
  return fGrad(g, colLo, colHi, 0, h, 0.22);
}

/** Instanced pebble cluster geometry for planets.ts (flatWhite) */
export function pebbleClusterGeo(lo = fLite()): THREE.BufferGeometry {
  const P: THREE.BufferGeometry[] = [
    naturalRock(0.22, 1.3, { detail: lo ? 0 : 1, sy: 0.56, flatWhite: true }),
  ];
  if (!lo) {
    P.push(naturalRock(0.11, 4.7, { detail: 0, sy: 0.5, flatWhite: true }).translate(0.22, -0.02, 0.08));
    P.push(naturalRock(0.085, 8.2, { detail: 0, sy: 0.52, flatWhite: true }).translate(-0.17, -0.03, 0.15));
  }
  return fMerge(P);
}

/** Stepped hexagonal basalt column outcrop for planets.ts foliage (flatWhite) */
export function basaltOutcropGeo(lo = fLite()): THREE.BufferGeometry {
  const col = (r: number, h: number, ox: number, oz: number, tilt: number, rot: number) => {
    const g = new THREE.CylinderGeometry(r * 0.86, r * 1.04, h, 6).toNonIndexed();
    // Chipped diagonal bevel on top face
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      if (q.getY(i) > h * 0.3) q.setY(i, q.getY(i) + q.getX(i) * 0.28);
    }
    g.deleteAttribute('uv'); g.rotateZ(tilt).rotateY(rot).translate(ox, h * 0.42, oz); g.computeVertexNormals();
    return fGrad(g, 0x565054, 0xffffff, -0.05, h * 0.95, 0.25);
  };
  const P: THREE.BufferGeometry[] = [
    col(0.32, 0.92, 0, 0, 0.06, 0.2),
    col(0.22, 0.56, 0.28, 0.12, -0.1, 1.1),
  ];
  if (!lo) P.push(col(0.19, 0.42, -0.24, -0.16, 0.12, 2.3));
  // Cooled lava-crust footing
  const foot = naturalRock(0.54, 2.4, { detail: 0, sy: 0.28, flatWhite: true }).translate(0, -0.02, 0);
  P.push(foot);
  return fMerge(P);
}

/** Multi-faceted ember/quartz crystal cluster (flatWhite for InstancedMesh) */
export function crystalClusterGeo(lo = fLite()): THREE.BufferGeometry {
  const shard = (r: number, h: number, tx: number, tz: number, ox: number, oz: number) => {
    const tip = new THREE.CylinderGeometry(0.01, r, h * 0.38, 6).translate(0, h * 0.81, 0);
    const body = new THREE.CylinderGeometry(r, r * 0.82, h * 0.62, 6).translate(0, h * 0.31, 0);
    const g = mergeGeometries([tip.toNonIndexed(), body.toNonIndexed()])!;
    tip.dispose(); body.dispose(); g.deleteAttribute('uv');
    g.rotateX(tx).rotateZ(tz).translate(ox, 0, oz); g.computeVertexNormals();
    return fGrad(g, 0x988890, 0xffffff, 0, h, 0.12);
  };
  const P: THREE.BufferGeometry[] = [shard(0.12, 0.52, 0.05, -0.06, 0, 0)];
  if (!lo) {
    P.push(shard(0.08, 0.34, -0.22, 0.26, 0.11, 0.04));
    P.push(shard(0.07, 0.28, 0.25, -0.2, -0.09, -0.07));
  }
  return fMerge(P);
}

// ---------- MUSHROOMS ----------

/** Bioluminescent instanced mushroom cluster for planets.ts spore foliage (flatWhite) */
export function glowShroomClusterGeo(lo = fLite()): THREE.BufferGeometry {
  const one = (h: number, capR: number, bend: number, ox: number, oz: number, rot: number) => {
    const curve = new THREE.QuadraticBezierCurve3(new V(0, 0, 0), new V(bend * 0.4, h * 0.55, 0), new V(bend, h, 0));
    const st = fGrad(new THREE.TubeGeometry(curve, lo ? 3 : 5, capR * 0.22, lo ? 5 : 6, false), 0x706880, 0xe8e0f8, 0, h, 0.2);
    const capPts = [[capR * 0.18, 0], [capR * 0.72, -capR * 0.08], [capR * 1.04, -capR * 0.04], [capR * 0.94, capR * 0.25], [capR * 0.58, capR * 0.58], [0, capR * 0.72]].map(([r, y]) => new THREE.Vector2(r, y));
    const cap = fGrad(new THREE.LatheGeometry(capPts, lo ? 8 : 12).translate(bend, h, 0), 0xa8a0b8, 0xffffff, h - capR * 0.1, h + capR * 0.72, 0.1);
    const m = fMerge([st, cap]);
    m.rotateY(rot).translate(ox, 0, oz);
    return m;
  };
  const P: THREE.BufferGeometry[] = [one(0.32, 0.17, 0.04, 0, 0, 0)];
  if (!lo) P.push(one(0.2, 0.11, 0.05, 0.12, 0.06, 2.2));
  return fMerge(P);
}

/** Sculpted mushroom stem (flared fibrous base + annulus collar skirt) for planets.ts decorate() */
export function mushroomStemGeo(lo = fLite()): THREE.BufferGeometry {
  const seg = lo ? 9 : 14;
  const st0 = new THREE.LatheGeometry(
    [[0.36, -0.5], [0.33, -0.4], [0.24, -0.18], [0.21, 0.08], [0.24, 0.36], [0.2, 0.5], [0, 0.5]].map(([x, y]) => new THREE.Vector2(x, y)),
    seg
  );
  // Subtle organic vertical flutes along the stem
  const q = st0.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x);
    const fl = 1 + 0.055 * Math.sin(a * 7);
    q.setX(i, x * fl); q.setZ(i, z * fl);
  }
  st0.computeVertexNormals();
  const P: THREE.BufferGeometry[] = [fGrad(st0, 0xb8a890, 0xffffff, -0.5, 0.5, 0.24)];
  // Delicate skirt collar (annulus)
  const skirt = new THREE.LatheGeometry([[0.22, 0.26], [0.34, 0.17], [0.32, 0.13], [0.23, 0.21]].map(([x, y]) => new THREE.Vector2(x, y)), seg);
  P.push(fGrad(skirt, 0xc8baa2, 0xf8f0e4, 0.13, 0.26, 0.18));
  return fMerge(P);
}

/** Sculpted mushroom cap with rolled lip & radial ribbed gill underside (flatWhite for InstancedMesh tinting) */
export function mushroomCapGeo(lo = fLite()): THREE.BufferGeometry {
  const seg = lo ? 12 : 20;
  const pts = [[0.22, 0.0], [0.55, 0.02], [0.82, -0.03], [0.94, -0.06], [0.96, 0.05], [0.88, 0.32], [0.72, 0.54], [0.44, 0.76], [0.18, 0.85], [0, 0.88]].map(([x, y]) => new THREE.Vector2(x, y));
  const cap0 = new THREE.LatheGeometry(pts, seg);
  const q = cap0.attributes.position;
  for (let i = 0; i < q.count; i++) {
    const x = q.getX(i), y = q.getY(i), z = q.getZ(i), r = Math.hypot(x, z);
    if (y < 0.04 && r > 0.24 && r < 0.9) {
      // Subtle radial gill ribbing on the underside
      const a = Math.atan2(z, x);
      q.setY(i, y + 0.022 * Math.sin(a * (lo ? 12 : 20)));
    }
  }
  cap0.computeVertexNormals();
  return fGrad(cap0, 0x867c90, 0xffffff, -0.06, 0.88, 0.28);
}

// ---------- TREES ----------

export interface TreeOpts {
  height?: number; trunkR?: number; bend?: number;
  barkLo?: number; barkHi?: number;
  blossomHex?: number;
  lo?: boolean;
}

/** Handcrafted canopy tree: fluted curved trunk, flaring buttress roots, spreading limbs,
 *  multi-cluster organic sculpted foliage with shaded undersides & sunlit crown + optional blossom accents. */
export function sculptedTree(leafHex: number, seed: number, opts: TreeOpts = {}): THREE.BufferGeometry[] {
  const lo = opts.lo ?? fLite();
  const H = opts.height ?? 3.2;
  const rBase = opts.trunkR ?? 0.44;
  const bend = opts.bend ?? (0.35 * (seed % 2 ? 1 : -1));
  const barkLo = opts.barkLo ?? 0x352218;
  const barkHi = opts.barkHi ?? 0x76553a;
  const bx = (y: number) => bend * Math.pow(Math.max(0, y / H), 1.85);
  const bz = (y: number) => 0.08 * Math.sin(y * 2.1 + seed);

  const P: THREE.BufferGeometry[] = [];
  // 1. Fluted, gently curving tapered trunk
  const tr = new THREE.CylinderGeometry(rBase * 0.45, rBase, H, lo ? 8 : 12, lo ? 5 : 8).translate(0, H / 2, 0);
  {
    const q = tr.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i), a = Math.atan2(z, x);
      const t = y / H;
      // Fluting strongest at root flare
      const flute = 1 + (0.14 * (1 - t) + 0.04) * Math.sin(a * 5 + t * 2.2 + seed);
      const flare = t < 0.22 ? 1 + 0.28 * Math.pow(1 - t / 0.22, 2) : 1;
      q.setXYZ(i, x * flute * flare + bx(y), y, z * flute * flare + bz(y));
    }
  }
  tr.deleteAttribute('normal'); tr.computeVertexNormals();
  P.push(fGrad(tr, barkLo, barkHi, 0, H, 0.24));

  // 2. Flaring buttress roots hugging the ground
  const nRoots = lo ? 4 : 6;
  for (let i = 0; i < nRoots; i++) {
    const a = (i / nRoots) * Math.PI * 2 + seed * 0.7;
    const rl = (0.85 + 0.25 * (i % 2)) * (rBase / 0.44);
    const rc = new THREE.QuadraticBezierCurve3(
      new V(Math.cos(a) * rBase * 0.55, H * 0.19, Math.sin(a) * rBase * 0.55),
      new V(Math.cos(a) * rl * 0.72, H * 0.08, Math.sin(a) * rl * 0.72),
      new V(Math.cos(a) * rl * 1.05, 0.0, Math.sin(a) * rl * 1.05)
    );
    const rg = new THREE.TubeGeometry(rc, lo ? 3 : 5, rBase * 0.26, lo ? 4 : 6, false);
    // Taper root toward tip
    const q = rg.attributes.position;
    for (let j = 0; j < q.count; j++) {
      const dist = Math.hypot(q.getX(j), q.getZ(j));
      const tap = THREE.MathUtils.clamp(1.1 - dist / (rl * 1.3), 0.45, 1.1);
      q.setY(j, Math.max(-0.02, q.getY(j) * tap));
    }
    rg.computeVertexNormals();
    P.push(fGrad(rg, barkLo, fMix(barkLo, barkHi, 0.6), 0, H * 0.24, 0.2));
  }

  // 3. Spreading primary limbs reaching into the canopy
  const nLimbs = lo ? 2 : 4;
  for (let i = 0; i < nLimbs; i++) {
    const a = (i / nLimbs) * Math.PI * 2 + seed * 0.9 + 0.4;
    const y0 = H * (0.72 + 0.08 * (i % 2));
    const len = H * (0.34 + 0.06 * (i % 2));
    const lc = new THREE.QuadraticBezierCurve3(
      new V(bx(y0), y0, bz(y0)),
      new V(bx(y0) + Math.cos(a) * len * 0.55, y0 + len * 0.42, bz(y0) + Math.sin(a) * len * 0.55),
      new V(bx(y0) + Math.cos(a) * len, y0 + len * 0.65, bz(y0) + Math.sin(a) * len)
    );
    P.push(fGrad(new THREE.TubeGeometry(lc, lo ? 3 : 4, rBase * 0.21, lo ? 4 : 5, false), barkLo, barkHi, y0, y0 + len, 0.18));
  }

  // 4. Sculpted multi-cluster foliage canopy (organically bumpy lobed clusters, shaded underneath -> sunlit top)
  const topX = bx(H), topZ = bz(H), s = H / 3.2;
  const dk = fMix(leafHex, 0x12261c, 0.5);
  const lt = fMix(leafHex, 0xfff0a4, 0.36);
  const blobs: [number, number, number, number][] = lo
    ? [[0, 3.85, 0, 1.48], [1.08, 3.38, 0.42, 1.02], [-0.98, 3.42, -0.36, 1.05], [0.18, 4.68, -0.14, 1.02], [-0.36, 3.58, 0.96, 0.92], [0.64, 3.66, -0.94, 0.9]]
    : [[0, 3.85, 0, 1.46], [1.1, 3.35, 0.45, 1.02], [-1.0, 3.4, -0.38, 1.06], [0.18, 4.68, -0.12, 1.04], [-0.38, 3.55, 0.98, 0.94], [0.68, 3.65, -0.96, 0.92], [-0.52, 4.35, 0.42, 0.86], [0.76, 4.25, 0.58, 0.8], [-0.82, 4.05, -0.78, 0.82], [0.22, 3.22, -0.82, 0.78]];

  const det = lo ? 1 : 2;
  blobs.forEach(([ox, oy, oz, rad], idx) => {
    const g = new THREE.IcosahedronGeometry(rad * s, det);
    const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) {
      const x = q.getX(i), y = q.getY(i), z = q.getZ(i);
      const lobe = 1 + 0.14 * Math.sin(x * 2.8 + idx * 1.7 + seed) * Math.cos(z * 2.8 - y * 2.1);
      // Slightly fuller on top, softly tucked underneath
      q.setXYZ(i, x * lobe, y * (y < 0 ? 0.72 : 0.88) * lobe, z * lobe);
    }
    g.computeVertexNormals();
    g.translate(topX + ox * s, oy * s, topZ + oz * s);
    P.push(fGrad(g, dk, lt, 2.4 * s, 5.55 * s, 0.36));
  });

  // 5. High-only subtle blossom/sunlit leaf-tuft accents + mossy root stones
  if (!lo) {
    const blCol = opts.blossomHex ?? fMix(leafHex, 0xfff6c0, 0.55);
    for (let i = 0; i < 6; i++) {
      const a = seed * 1.5 + i * 1.05, rr = (0.85 + 0.35 * (i % 2)) * s;
      const by = (3.85 + 0.45 * Math.sin(i * 2.3 + seed)) * s;
      P.push(fPart(new THREE.IcosahedronGeometry(0.18 * s, 0).scale(1.2, 0.7, 1.1).translate(topX + Math.cos(a) * rr, by, topZ + Math.sin(a) * rr), blCol));
    }
    for (const m of mossCushion(rBase * 0.82, 0.14 * s, seed + 3, 0x2a5c32, 0x62ae52, true)) P.push(m.translate(0, -0.02, 0));
  }
  return P;
}
