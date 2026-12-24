/* NB42: shared craft builders for world items, collectibles, pickups, materials & interactive relics.
   Does not import game/propart/bosses to avoid circular deps. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GQ, toon } from './gfx';

export const iLite = () => GQ.level === 'low';

/** Strip to non-indexed position+normal (no uv/color) for monochrome merged geometries */
export function bareGeo(g: THREE.BufferGeometry): THREE.BufferGeometry {
  const o = g.index ? g.toNonIndexed() : g.clone();
  for (const k of Object.keys(o.attributes)) if (k !== 'position' && k !== 'normal') o.deleteAttribute(k);
  if (!o.attributes.normal) o.computeVertexNormals();
  return o;
}

/** Paint a geometry with flat vertex color (or vertical gradient) for single-draw toon meshes */
export function paintGeo(g: THREE.BufferGeometry, hexA: number, hexB?: number, y0 = 0, y1 = 1): THREE.BufferGeometry {
  const o = bareGeo(g);
  const pos = o.attributes.position;
  const cols = new Float32Array(pos.count * 3);
  const ca = new THREE.Color(hexA), cb = hexB !== undefined ? new THREE.Color(hexB) : ca;
  const span = Math.max(1e-4, y1 - y0);
  for (let i = 0; i < pos.count; i++) {
    const t = hexB !== undefined ? Math.max(0, Math.min(1, (pos.getY(i) - y0) / span)) : 0;
    cols[i * 3] = ca.r + (cb.r - ca.r) * t;
    cols[i * 3 + 1] = ca.g + (cb.g - ca.g) * t;
    cols[i * 3 + 2] = ca.b + (cb.b - ca.b) * t;
  }
  o.setAttribute('color', new THREE.BufferAttribute(cols, 3));
  return o;
}

export function mergeBare(parts: THREE.BufferGeometry[]): THREE.BufferGeometry {
  return mergeGeometries(parts.map(bareGeo), false);
}

export function mergePainted(parts: THREE.BufferGeometry[], flat = true): THREE.Mesh {
  const g = mergeGeometries(parts, false);
  return new THREE.Mesh(g, toon(0xffffff, flat, { vertexColors: true }));
}

const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cyl = (rt: number, rb: number, h: number, s = 8) => new THREE.CylinderGeometry(rt, rb, h, s);
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
const tor = (r: number, t: number, rs = 5, ts = 16) => new THREE.TorusGeometry(r, t, rs, ts);
const sph = (r: number, w = 8, h = 6) => new THREE.SphereGeometry(r, w, h);
const oct = (r: number, d = 0) => new THREE.OctahedronGeometry(r, d);
const lathe = (pts: [number, number][], s = 10) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(Math.max(0.002, r), y)), s);

// ---------------- Collectibles / Orbs (cached per tier for zero extra draw calls) ----------------
const _cache: Record<string, THREE.BufferGeometry> = {};
function cached(key: string, fn: () => THREE.BufferGeometry): THREE.BufferGeometry {
  const k = key + ':' + (iLite() ? 'L' : 'H');
  if (!_cache[k]) _cache[k] = fn();
  return _cache[k];
}

/** Faceted crystalline spore-bud: bi-pyramidal core, beveled equatorial ring, delicate calyx fins */
export function sporeGeo(): THREE.BufferGeometry {
  return cached('spore', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [
      cone(0.28, 0.44, lo ? 5 : 6).translate(0, 0.22, 0),
      cone(0.24, 0.34, lo ? 5 : 6).rotateX(Math.PI).translate(0, -0.17, 0),
      cyl(0.31, 0.31, 0.08, lo ? 5 : 6),
    ];
    if (!lo) {
      for (let i = 0; i < 3; i++) {
        const a = (i / 3) * Math.PI * 2;
        parts.push(cone(0.09, 0.32, 4).rotateZ(0.55).rotateY(a).translate(Math.cos(a) * 0.24, -0.02, Math.sin(a) * 0.24));
      }
    }
    return mergeBare(parts);
  });
}

/** Sacred Gate Key core: beveled star-crystal reliquary */
export function keyGeo(): THREE.BufferGeometry {
  return cached('key', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [
      oct(0.48, 0).scale(0.88, 1.25, 0.88),
      oct(0.38, 0).rotateY(Math.PI / 4).scale(1.12, 0.65, 1.12),
      cyl(0.22, 0.22, 0.14, lo ? 6 : 8).translate(0, 0.48, 0),
      cyl(0.18, 0.18, 0.14, lo ? 6 : 8).translate(0, -0.48, 0),
    ];
    if (!lo) {
      for (let i = 0; i < 4; i++) {
        const a = (i / 4) * Math.PI * 2;
        parts.push(cone(0.1, 0.32, 4).rotateZ(-Math.PI / 2).rotateY(a).translate(Math.cos(a) * 0.46, 0, Math.sin(a) * 0.46));
      }
    }
    return mergeBare(parts);
  });
}

/** Ornate filigree gimbal ring for Gate Key */
export function keyRingGeo(): THREE.BufferGeometry {
  return cached('keyRing', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [
      tor(0.95, 0.055, lo ? 4 : 6, lo ? 16 : 28),
      tor(0.78, 0.028, 4, lo ? 12 : 20),
    ];
    const n = lo ? 4 : 8;
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2;
      const major = i % 2 === 0;
      parts.push(oct(major ? 0.1 : 0.06, 0).translate(Math.cos(a) * 0.95, Math.sin(a) * 0.95, 0));
    }
    return mergeBare(parts);
  });
}

/** Carved Weathered Jade Grain: faceted jade medallion with spiral boss & rim */
export function grainGeo(): THREE.BufferGeometry {
  return cached('grain', () => {
    const lo = iLite();
    const s = lo ? 6 : 8;
    return mergeBare([
      cyl(0.32, 0.36, 0.18, s),
      cyl(0.24, 0.32, 0.1, s).translate(0, 0.14, 0),
      cyl(0.36, 0.24, 0.1, s).translate(0, -0.14, 0),
      tor(0.16, 0.04, 4, lo ? 8 : 14).rotateX(Math.PI / 2).translate(0, 0.19, 0),
    ]);
  });
}

/** Ornate notched golden halo ring for Jade Grain */
export function grainRingGeo(): THREE.BufferGeometry {
  return cached('grainRing', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [tor(0.56, 0.048, lo ? 4 : 6, lo ? 14 : 24)];
    for (let i = 0; i < 4; i++) {
      const a = (i / 4) * Math.PI * 2;
      parts.push(oct(0.075, 0).translate(Math.cos(a) * 0.56, Math.sin(a) * 0.56, 0));
    }
    return mergeBare(parts);
  });
}

/** Sculpted Taboshi Seed: teardrop jade seed with spiral ribs and crown finial */
export function seedGeo(): THREE.BufferGeometry {
  return cached('seed', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [
      lathe([[0.01, -0.28], [0.16, -0.22], [0.24, -0.05], [0.21, 0.14], [0.11, 0.28], [0.01, 0.36]], lo ? 8 : 12),
      tor(0.19, 0.025, 4, lo ? 8 : 14).rotateX(Math.PI / 2).translate(0, 0.04, 0),
    ];
    return mergeBare(parts);
  });
}

/** Ancient Carved Lore Scroll-Tablet: chamfered jade stele with rolled bronze scroll ends */
export function loreGeo(): THREE.BufferGeometry {
  return cached('lore', () => {
    const lo = iLite();
    const s = lo ? 6 : 10;
    const parts: THREE.BufferGeometry[] = [
      box(0.76, 0.92, 0.11),
      box(0.84, 0.08, 0.15).translate(0, 0.44, 0),
      box(0.84, 0.08, 0.15).translate(0, -0.44, 0),
      cyl(0.085, 0.085, 0.94, s).rotateZ(Math.PI / 2).translate(0, 0.5, 0),
      cyl(0.085, 0.085, 0.94, s).rotateZ(Math.PI / 2).translate(0, -0.5, 0),
    ];
    if (!lo) {
      parts.push(box(0.56, 0.68, 0.14));
      for (const sx of [-0.49, 0.49]) {
        parts.push(oct(0.075, 0).translate(sx, 0.5, 0), oct(0.075, 0).translate(sx, -0.5, 0));
      }
    }
    return mergeBare(parts);
  });
}

/** Seed Vessel: carved mossy stone lotus-basin on stepped plinth (1 draw call) */
export function buildSeedVessel(): THREE.Mesh {
  const lo = iLite();
  const s = lo ? 8 : 12;
  const P: THREE.BufferGeometry[] = [
    paintGeo(cyl(0.46, 0.56, 0.16, s).translate(0, 0.08, 0), 0x5c6472, 0x768090, 0, 0.16),
    paintGeo(cyl(0.28, 0.38, 0.28, s).translate(0, 0.28, 0), 0x687282, 0x8490a2, 0.14, 0.42),
    paintGeo(lathe([[0.22, 0.40], [0.46, 0.48], [0.60, 0.72], [0.56, 0.84], [0.48, 0.82], [0.42, 0.58], [0.16, 0.52]], s), 0x7e8a9c, 0x9aa8ba, 0.4, 0.84),
    paintGeo(tor(0.57, 0.045, 4, s).rotateX(Math.PI / 2).translate(0, 0.82, 0), 0x9aa8ba),
    paintGeo(cyl(0.44, 0.44, 0.05, s).translate(0, 0.62, 0), 0x2c6e5a),
  ];
  if (!lo) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      P.push(paintGeo(cone(0.14, 0.24, 4).rotateZ(0.45).rotateY(a).translate(Math.cos(a) * 0.48, 0.54, Math.sin(a) * 0.48), 0x487a58, 0x6ea878, 0.42, 0.66));
    }
  }
  return mergePainted(P, true);
}

// ---------------- Interactive Pads & Shadow Terminals ----------------

/** Sculpted beveled pad base geometry (replaces plain cylinder with 0 extra draw calls) */
export function padGeo(): THREE.BufferGeometry {
  return cached('pad', () => {
    const lo = iLite();
    const s = lo ? 8 : 16;
    return mergeBare([
      cyl(0.86, 1.04, 0.28, s).translate(0, -0.02, 0),
      cyl(0.72, 0.86, 0.08, s).translate(0, 0.14, 0),
    ]);
  });
}

/** Sculpted Lotus/Rune Launch Pad base rim (attached to pad mesh, 1 draw call) */
export function buildPadRim(kind?: string): THREE.Mesh {
  const lo = iLite();
  const s = lo ? 8 : 12;
  const stoneA = kind === 'dive' ? 0x3b3556 : kind === 'flip' ? 0x2a4558 : kind === 'bounce' ? 0x5c3e26 : 0x4a3552;
  const stoneB = kind === 'dive' ? 0x665c90 : kind === 'flip' ? 0x4e7c9c : kind === 'bounce' ? 0x9a6c3e : 0x805e8c;
  const accent = kind === 'dive' ? 0xc4b0ff : kind === 'flip' ? 0x7fe3ff : kind === 'bounce' ? 0xffc668 : 0xffa6e0;
  const P: THREE.BufferGeometry[] = [
    paintGeo(cyl(1.06, 1.18, 0.28, s).translate(0, -0.04, 0), stoneA, stoneB, -0.13, 0.1),
    paintGeo(tor(1.02, 0.06, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 0.1, 0), accent),
  ];
  const n = lo ? 4 : 8;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    P.push(paintGeo(box(0.18, 0.14, 0.24).rotateY(-a).translate(Math.cos(a) * 1.04, 0.06, Math.sin(a) * 1.04), stoneB));
  }
  const rim = mergePainted(P, true); rim.userData.noGround = true; /* NB42: decorative rim; the pad body alone sets the grounding footprint (as before) */
  return rim;
}

/** Shadow Monolith Terminal body (replaces 2 plain boxes -> 1 draw call) */
export function buildNodeBody(done: boolean): THREE.Mesh {
  const lo = iLite();
  const baseA = done ? 0x1e2c2a : 0x14101e;
  const baseB = done ? 0x2e4a44 : 0x281e3c;
  const trim = done ? 0x5ad6a8 : 0x8e4a8c;
  const P: THREE.BufferGeometry[] = [
    // stepped plinth
    paintGeo(cyl(1.02, 1.22, 0.24, 4).rotateY(Math.PI / 4).translate(0, 0.12, 0), baseA, baseB, 0, 0.24),
    paintGeo(cyl(0.82, 0.96, 0.22, 4).rotateY(Math.PI / 4).translate(0, 0.34, 0), baseB, trim, 0.23, 0.45),
    // tapered faceted obelisk pillar
    paintGeo(cyl(0.36, 0.56, 1.95, 4).rotateY(Math.PI / 4).translate(0, 1.38, 0), baseA, baseB, 0.4, 2.35),
    // crown collar & finial prongs
    paintGeo(cyl(0.54, 0.44, 0.16, 4).rotateY(Math.PI / 4).translate(0, 2.28, 0), trim),
  ];
  for (let i = 0; i < 4; i++) {
    const a = (i / 4) * Math.PI * 2 + Math.PI / 4;
    // corner bronze/obsidian ribs along pillar
    P.push(paintGeo(box(0.1, 1.7, 0.1).rotateY(Math.PI / 4).translate(Math.cos(a) * 0.42, 1.32, Math.sin(a) * 0.42), trim));
    if (!lo) {
      P.push(paintGeo(cone(0.08, 0.32, 4).rotateZ(0.25).rotateY(a).translate(Math.cos(a) * 0.46, 2.48, Math.sin(a) * 0.46), trim));
    }
  }
  return mergePainted(P, true);
}

/** Sculpted Lotus Crown worn by Sensei (1 draw call) */
export function buildLotusCrownMesh(): THREE.Mesh {
  const lo = iLite();
  const P: THREE.BufferGeometry[] = [
    paintGeo(tor(0.88, 0.065, 5, lo ? 16 : 28).rotateX(Math.PI / 2).translate(0, 0.06, 0), 0xd4a442, 0xffe490, 0, 0.12),
  ];
  const n = lo ? 6 : 8;
  for (let k = 0; k < n; k++) {
    const a = (k / n) * Math.PI * 2;
    const pet = cone(0.28, 0.88, 5).scale(1, 1, 0.45).translate(0, 0.44, 0).rotateX(-0.48).rotateY(a).translate(Math.sin(a) * 0.88, 0.04, Math.cos(a) * 0.88);
    P.push(paintGeo(pet, 0xe87ab8, 0xffd6ec, 0, 0.8));
    if (!lo) {
      const inner = cone(0.18, 0.56, 4).scale(1, 1, 0.4).translate(0, 0.28, 0).rotateX(-0.22).rotateY(a + Math.PI / n).translate(Math.sin(a + Math.PI / n) * 0.78, 0.08, Math.cos(a + Math.PI / n) * 0.78);
      P.push(paintGeo(inner, 0xffa8d8, 0xfff2f8, 0.08, 0.6));
    }
  }
  P.push(paintGeo(oct(0.16, 0).translate(0, 0.34, 0.92), 0xffe89a));
  return mergePainted(P, false);
}

// ---------------- Comets, Star Sparks & Shadow Wraith (comets.ts) ----------------

export function cometCoreGeo(): THREE.BufferGeometry {
  return cached('cometCore', () => {
    const lo = iLite();
    return mergeBare([
      new THREE.IcosahedronGeometry(0.44, lo ? 0 : 1),
      tor(0.68, 0.045, 4, lo ? 12 : 20).rotateX(Math.PI / 3),
      oct(0.16, 0).translate(0, 0.64, 0),
    ]);
  });
}

export function sparkGeo(): THREE.BufferGeometry {
  return cached('spark', () => {
    const lo = iLite();
    const parts: THREE.BufferGeometry[] = [
      oct(0.32, 0).scale(0.85, 1.3, 0.85),
      oct(0.26, 0).rotateY(Math.PI / 4).scale(1.25, 0.55, 1.25),
    ];
    if (!lo) parts.push(tor(0.36, 0.025, 4, 12).rotateX(Math.PI / 2));
    return mergeBare(parts);
  });
}

/** Menacing Shadow Wraith for shadow comet trials (1 toon body + 2 eye meshes) */
export function buildShadowWraith(): THREE.Group {
  const lo = iLite();
  const g = new THREE.Group();
  const P: THREE.BufferGeometry[] = [
    // tattered conical cloak
    paintGeo(cone(0.56, 1.25, lo ? 6 : 9).translate(0, 0.68, 0), 0x160a24, 0x2e1848, 0.05, 1.3),
    // hunched shoulder mantle
    paintGeo(tor(0.36, 0.12, 5, lo ? 10 : 14).rotateX(Math.PI / 2).translate(0, 1.15, 0), 0x2a1442),
    // hooded cowl & head
    paintGeo(sph(0.35, lo ? 8 : 12, lo ? 6 : 10).translate(0, 1.42, 0), 0x180b28, 0x301a4a, 1.1, 1.75),
    paintGeo(cone(0.42, 0.65, lo ? 6 : 8).rotateX(-0.32).translate(0, 1.66, -0.1), 0x140820),
  ];
  for (const sx of [-1, 1]) {
    P.push(paintGeo(cone(0.06, 0.34, 4).rotateZ(-sx * 0.45).rotateX(-0.2).translate(sx * 0.24, 1.78, 0.06), 0x52307a));
    P.push(paintGeo(cone(0.14, 0.52, 5).rotateZ(sx * 0.3).translate(sx * 0.44, 0.96, 0.1), 0x221038));
  }
  if (!lo) {
    for (let i = 0; i < 6; i++) {
      const a = (i / 6) * Math.PI * 2;
      P.push(paintGeo(cone(0.11, 0.3, 4).rotateX(Math.PI).translate(Math.cos(a) * 0.52, 0.12, Math.sin(a) * 0.52), 0x160a24));
    }
  }
  g.add(mergePainted(P, true));
  const eyeMat = new THREE.MeshBasicMaterial({ color: 0xff4be0 });
  for (const x of [-0.13, 0.13]) {
    const eye = new THREE.Mesh(oct(0.065, 0), eyeMat);
    eye.scale.set(1.2, 0.65, 0.8);
    eye.position.set(x, 1.44, 0.33);
    g.add(eye);
  }
  return g;
}

// ---------------- Purify Lotus & Basin Rim (purify.ts) ----------------

export function buildPurifyLotus(): THREE.Group {
  const lo = iLite();
  const g = new THREE.Group();
  const P: THREE.BufferGeometry[] = [];
  const n = lo ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2;
    P.push(paintGeo(sph(0.22, lo ? 6 : 8, 5).scale(0.55, 0.32, 1.15).rotateX(-0.25).rotateY(-a).translate(Math.cos(a) * 0.24, 0.13, Math.sin(a) * 0.24), 0x4ec87e, 0xa8ffcb, 0.05, 0.24));
  }
  P.push(paintGeo(sph(0.12, 8, 6).translate(0, 0.19, 0), 0xffd86b, 0xfff5c0, 0.1, 0.3));
  g.add(mergePainted(P, false));
  return g;
}

export function buildPurifyPoolRim(): THREE.Mesh {
  const lo = iLite();
  const s = lo ? 16 : 28;
  const P: THREE.BufferGeometry[] = [
    paintGeo(tor(1.56, 0.14, lo ? 5 : 7, s).rotateX(-Math.PI / 2).translate(0, 0.06, 0), 0xb8b29c, 0xe4dec8, -0.05, 0.2),
    paintGeo(cyl(1.74, 1.84, 0.14, s).translate(0, -0.02, 0), 0x868272, 0xa8a290, -0.09, 0.05),
  ];
  if (!lo) {
    for (let i = 0; i < 8; i++) {
      const a = (i / 8) * Math.PI * 2;
      P.push(paintGeo(box(0.16, 0.14, 0.26).rotateY(-a).translate(Math.cos(a) * 1.56, 0.1, Math.sin(a) * 1.56), 0xd4c8a6));
    }
  }
  return mergePainted(P, true);
}

/** Faceted star-cut gem for Shrine spiral (replaces plain sphere) */
export function shrineGemGeo(): THREE.BufferGeometry {
  return cached('shrineGem', () => mergeBare([oct(0.11, 0).scale(1, 0.75, 1), cyl(0.11, 0.13, 0.04, 6).translate(0, -0.03, 0)]));
}
