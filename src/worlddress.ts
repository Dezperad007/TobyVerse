/* M9j per-world dressing: small merged set pieces (one draw per world) placed clear of everything already built */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { toon } from './gfx';
import { addSolidStatic } from './solids';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { Planet } from './planets';
import { lite, em, fl, sp, flame, sparks, curvedBeam, craftBody } from './structart';
import { lilyPad, lotusParts, fernRosette, mossCushion, naturalRock, pebbleSkirt, sculptedTree, fGrad, fMix, fPart } from './floraart';
const V = THREE.Vector3;
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.6 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); g.rotateY(seed); return g; };
type Recipe = (k: number) => THREE.BufferGeometry[];
/** NB40: freeze a recipe's placement measure (height, base radius) at its pre-upgrade value, so richer models keep every spot, footprint and spacing exactly */
const fix = (r: Recipe, h: number, foot: number): Recipe => Object.assign(r, { meas: [h, foot] });
const lathe = (pts: number[][], s: number) => new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y)), s);
/** NB41: a stacked cairn of faceted stratified slate stones with a moss cushion cap & pebble skirt */
const cairn: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(); let y = 0; const n = 3 + (k % 3);
  for (let i = 0; i < n; i++) { const r = 0.42 - i * 0.068, h = r * 0.52;
    const st = naturalRock(r, k * 7 + i + 1, { detail: lo ? 0 : 1, sy: 0.46, baseCol: i % 2 ? 0x5a606c : 0x666c78, topCol: i % 2 ? 0x9aa0aa : 0xb0b6c0 });
    st.translate(0.04 * Math.sin(i * 2 + k), y + h * 0.48, 0.04 * Math.cos(i * 3 + k)); P.push(st); y += h * 0.82; }
  for (const m of mossCushion(0.16, 0.08, k + 2, 0x2e6434, 0x6cb458, lo)) P.push(m.translate(0, y - 0.02, 0));
  P.push(...pebbleSkirt(0.46, 4, k + 5, 0x868c96, 0x6c727e, lo)); return P; }, 0.55088, 0.43588);
/** NB41: a botanical arching fern rosette with a faceted mossy boulder & pebble skirt (Mossmere) */
const fern: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite();
  P.push(...fernRosette(1.05, k, lo));
  if (k % 2 === 0) {
    P.push(naturalRock(0.52, k + 1.5, { detail: lo ? 0 : 1, sy: 0.58, baseCol: 0x425048, topCol: 0x829488 }).translate(0.7, 0.2, 0.2));
    for (const m of mossCushion(0.44, 0.16, k + 4, 0x2c6434, 0x64b054, lo)) P.push(m.translate(0.7, 0.36, 0.2));
    for (const pb of pebbleSkirt(0.52, 3, k + 9, 0x76887c, 0x5c6e62, lo)) P.push(pb.translate(0.7, 0, 0.2));
  }
  return P; }, 0.89515, 1.2269);
/** a broken column drum and a fallen capital (the Gate Court) */
const ruin: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), st = 0xa8a294, sd = 0x8a8478, lt = 0xc4bea8, moss = 0x5f8a4a, h = 0.6 + (k % 3) * 0.35;
  P.push(gpart(cyl(0.32, 0.34, h, lo ? 8 : 16).translate(0, h / 2, 0), sd, lt, 0, h + 0.1, 0.25), gpart(rbox(0.8, 0.14, 0.8, 0.03).translate(0, 0.07, 0), 0x6a6458, sd, 0, 0.14, 0.2));
  if (!lo) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(part(box(0.045, h - 0.12, 0.03).translate(0, h / 2 + 0.04, 0.322).rotateY(a), mix(sd, 0x000000, 0.15))); } /* flutes */
    for (let i = 0; i < 3; i++) { const a = k + i * 2.1; P.push(part(box(0.16, 0.08, 0.14).rotateZ(0.4 * (i - 1)).rotateY(a).translate(Math.cos(a) * 0.16, h + 0.02, Math.sin(a) * 0.16), st)); } } /* broken top */
  const cap = new THREE.Matrix4().makeRotationY(0.5).premultiply(new THREE.Matrix4().makeRotationZ(0.3)).setPosition(0.75, 0.12, 0.3);
  P.push(gpart(rbox(0.5, 0.18, 0.5, 0.03).applyMatrix4(cap), sd, st, 0, 0.35, 0.2));
  if (!lo) for (const s of [-1, 1]) P.push(part(new THREE.TorusGeometry(0.07, 0.025, 4, 10).translate(0, 0, s * 0.255).applyMatrix4(cap), lt)); /* volutes on the fallen capital */
  P.push(part(sph(0.16, 6, 4).scale(1.2, 0.5, 1).translate(-0.35, 0.05, 0.4), moss), part(sph(0.18, 7, 4).scale(1.1, 0.35, 0.9).translate(0.05, h - 0.02, 0.12), moss));
  return P; }, 0.6, 1.17097);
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
const trilithon: Recipe = fix(k => { const lo = lite(); const P: THREE.BufferGeometry[] = [], st = k % 2 ? 0x9a9fa8 : 0xa8aab0, dk = 0x6e737c, moss = 0x5f9a4a;
  P.push(gpart(rbox(3.4, 0.28, 1.3, 0.1).translate(0, 0.08, 0), dk, 0x8a8f98, 0, 0.25));
  for (const sx of [-1, 1]) { P.push(gpart(rbox(0.72, 2.2, 0.66, 0.14).rotateZ(sx * 0.035).translate(sx * 1.05, 1.25, 0), dk, st, 0.2, 2.35, 0.25));
    P.push(gpart(sph(0.34, 10, 6).scale(1.2, 0.5, 1.1).translate(sx * 1.05 + 0.05, 0.3, 0.32), 0x3f7a3a, moss, 0, 0.5, 0.1)); }
  P.push(gpart(rbox(3.1, 0.55, 0.78, 0.16).rotateZ(0.025).translate(0, 2.6, 0), dk, st, 2.33, 2.9, 0.25));
  P.push(gpart(sph(0.5, 12, 6).scale(2.4, 0.32, 0.95).translate(0.25, 2.88, 0), 0x3f7a3a, 0x7ab85a, 2.75, 3.05, 0.1));
  for (const x of [-0.6, 0.9]) P.push(gpart(cyl(0.1, 0.02, 0.5, 5).translate(x, 2.2, 0.38), 0x3f7a3a, moss, 1.95, 2.45, 0.1));
  for (let i = 0; i < 3; i++) P.push(gpart(rock(0.26, k + i).translate(-1.7 + i * 1.6, 0.12, 0.85 - i * 0.55), dk, st, 0, 0.3)); if (!lo) { for (let i = 0; i < 3; i++) P.push(em(part(box(0.05, 0.26, 0.02).rotateZ((i - 1) * 0.5).translate(-0.4 + i * 0.4, 2.6, 0.4), 0x8fe6c0))); P.push(part(box(2.6, 0.035, 0.02).translate(0, 2.36, 0.395), dk), part(box(2.6, 0.035, 0.02).translate(0, 2.84, 0.395), dk)); for (let i = 0; i < 5; i++) P.push(part(sph(0.07, 5, 3).scale(1, 0.3, 1).translate(-1.0 + (i % 2) * 2.1, 0.7 + i * 0.32, 0.33), 0x9ab87a)); }
  return P; }, 3.04, 2.15954);
/** NB41: a monumental stratified mossy boulder with companion stones, cushion moss blanket & arching fern crown */
const mossBoulder: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite();
  P.push(naturalRock(1.65, k + 1, { detail: lo ? 0 : 1, sy: 0.72, baseCol: 0x3c4a44, topCol: 0x82948a }).translate(0, 0.92, 0));
  if (!lo) {
    P.push(naturalRock(0.72, k + 4.3, { detail: 1, sy: 0.62, baseCol: 0x384640, topCol: 0x76887e }).translate(1.18, 0.34, 0.52));
    P.push(naturalRock(0.56, k + 8.1, { detail: 0, sy: 0.55, baseCol: 0x384640, topCol: 0x76887e }).translate(-1.05, 0.25, -0.68));
  }
  for (const m of mossCushion(1.48, 0.52, k + 2, 0x265c30, 0x62b050, lo)) P.push(m.translate(0.08, 1.56, 0.04));
  for (const fr of fernRosette(1.38, k + 3, lo)) P.push(fr.translate(0.16, 1.92, 0));
  P.push(...pebbleSkirt(1.62, 6, k + 7, 0x78887e, 0x5a6a62, lo));
  return P; }, 3.26025, 1.30639);
/** a tall wind banner: pole, crossbar, long streamer and a stone foot */
const banner = (col: number): Recipe => fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), brass = 0xc8a04a, st = 0x8a8f98, sd = 0x6a6f78, trim = mix(col, 0x000000, 0.5), emb = mix(col, 0xffffff, 0.8), dot = mix(col, 0x401010, 0.35);
  P.push(gpart(cyl(0.4, 0.5, 0.2, lo ? 8 : 14).translate(0, 0.1, 0), sd, st, 0, 0.2, 0.2), gpart(cyl(0.24, 0.33, 0.16, lo ? 8 : 14).translate(0, 0.28, 0), sd, st, 0.2, 0.36, 0.2));
  P.push(gpart(cyl(0.062, 0.085, 4.5, 8).translate(0, 2.58, 0), 0x241208, 0x5a3a22, 0.3, 4.8, 0.1));
  for (const y of lo ? [0.45, 4.27] : [0.45, 1.05, 4.27]) P.push(part(cyl(0.092, 0.092, 0.07, 8).translate(0, y, 0), brass));
  P.push(part(sph(0.085, 8, 6).scale(1, 1.35, 1).translate(0, 4.9, 0), brass), part(cone(0.03, 0.16, 6).translate(0, 5.06, 0), brass), part(cyl(0.05, 0.07, 0.08, 8).translate(0, 4.8, 0), brass));
  P.push(part(cyl(0.028, 0.028, 1.24, 6).rotateZ(Math.PI / 2).translate(0.62, 4.3, 0), 0x3a2418), part(sph(0.045, 6, 4).translate(1.24, 4.3, 0), brass));
  /* the nobori cloth: a rippling panel painted with a dark border and a pale crest disc, double-faced */
  const W = 1.05, H = 2.5, cl = new THREE.PlaneGeometry(W, H, lo ? 3 : 18, lo ? 8 : 44); { const q = cl.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), y = q.getY(i); q.setZ(i, 0.16 * Math.sin(y * 2.2 + k) * (0.35 + 0.65 * (x + W / 2) / W) + 0.03 * Math.sin(x * 6 + y)); } }
  const front = part(cl, col); { const q = front.attributes.position, c = front.attributes.color, C = new THREE.Color();
    for (let i = 0; i < q.count; i++) { const u = (q.getX(i) + W / 2) / W, v = (q.getY(i) + H / 2) / H, dx = (u - 0.5) * W, dy = (v - 0.76) * H, r = Math.hypot(dx, dy);
      C.setHex(u < 0.09 || u > 0.93 || v > 0.955 || v < 0.035 ? trim : lo ? col : r < 0.1 ? dot : r < 0.25 ? emb : (r < 0.29 ? trim : col)); const sh = 0.85 + 0.15 * v; c.setXYZ(i, C.r * sh, C.g * sh, C.b * sh); } }
  const back = front.clone(); { const q = back.attributes.position, n = back.attributes.normal, c = back.attributes.color; for (let i = 0; i < q.count; i += 3) for (const A of [q, n, c]) { const x = A.getX(i + 1), y = A.getY(i + 1), z = A.getZ(i + 1); A.setXYZ(i + 1, A.getX(i + 2), A.getY(i + 2), A.getZ(i + 2)); A.setXYZ(i + 2, x, y, z); }
    for (let i = 0; i < n.count; i++) n.setXYZ(i, -n.getX(i), -n.getY(i), -n.getZ(i)); back.translate(0, 0, -0.006); }
  P.push(front.translate(0.6, 3.02, 0), back.translate(0.6, 3.02, 0));
  if (!lo) { for (const y of [2.2, 3.0, 3.8]) P.push(part(new THREE.TorusGeometry(0.1, 0.018, 4, 10).rotateX(Math.PI / 2).translate(0.02, y, 0), brass)); /* chi loops on the pole */
    for (const x of [0.1, 1.1]) P.push(part(cone(0.04, 0.16, 5).rotateX(Math.PI).translate(x, 1.7, 0.16 * Math.sin(-1.25 * 2.2 + k) * (0.35 + 0.65 * (x - 0.075) / W)), brass)); }
  return P; }, 4.6, 0.5);
/** a torii gate */
const torii = (col: number): Recipe => fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), blk = 0x1b1719, stone = 0x8c8a84, stoneD = 0x5e5c58, gold = 0xd8b04a, wood = 0x3a2418, moss = 0x5f8a4a;
  const colD = mix(col, 0x000000, 0.32), colL = mix(col, 0xffd8b0, 0.16), sg = lo ? 10 : 18;
  for (const sx of [-1, 1]) { const x = sx * 1.3;
    P.push(gpart(lathe([[0.001, 0], [0.36, 0], [0.37, 0.08], [0.34, 0.19], [0.28, 0.29], [0.22, 0.34], [0.001, 0.34]], lo ? 8 : 16).translate(x, 0, 0), stoneD, stone, 0, 0.34, 0.15)); /* kamebara stone base */
    P.push(gpart(cyl(0.222, 0.236, 0.36, sg).translate(x, 0.5, 0), 0x0e0c0e, blk, 0.32, 0.68, 0.1)); /* nemaki: black lacquer collar */
    P.push(gpart(cyl(0.165, 0.2, 2.86, sg).translate(0, 1.43, 0).rotateZ(sx * 0.022).translate(x, 0.66, 0), colD, colL, 0.66, 3.6, 0.15)); /* hashira, leaning in a touch */
    P.push(part(box(0.07, 0.32, 0.12).translate(x + sx * 0.24, 2.98, 0), wood)); /* kusabi wedge through the nuki */
    if (!lo) { P.push(part(new THREE.TorusGeometry(0.229, 0.018, 4, 18).rotateX(Math.PI / 2).translate(x, 0.685, 0), gold), part(cyl(0.2, 0.2, 0.1, 16).translate(x - sx * 0.062, 3.43, 0), blk)); /* brass lip, daiwa */
      if ((k + (sx > 0 ? 1 : 0)) % 2) P.push(part(new THREE.SphereGeometry(0.22, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.3, 0.45, 1.1).translate(x + sx * 0.12, 0.16, 0.18), moss)); }
  }
  P.push(gpart(box(3.52, 0.2, 0.17).translate(0, 2.95, 0), colD, colL, 2.85, 3.05, 0.2)); /* nuki tie-beam, running through and past both pillars */
  if (!lo) for (const sx of [-1, 1]) P.push(part(box(0.03, 0.2, 0.17).translate(sx * 1.76, 2.95, 0), blk)); /* lacquered nuki end grain */
  P.push(gpart(box(0.13, 0.5, 0.13).translate(0, 3.27, 0), colD, colL, 3.0, 3.5, 0.15)); /* gakuzuka strut */
  P.push(part(rbox(0.46, 0.54, 0.07, 0.02).translate(0, 3.26, 0.11), blk)); /* the plaque */
  if (!lo) { for (const [w, h, x, y] of [[0.46, 0.03, 0, 3.52], [0.46, 0.03, 0, 3.0], [0.03, 0.54, -0.225, 3.26], [0.03, 0.54, 0.225, 3.26]]) P.push(part(box(w, h, 0.02).translate(x, y, 0.15), gold));
    P.push(em(part(box(0.05, 0.28, 0.012).translate(0, 3.27, 0.152), 0xffd98a)), em(part(box(0.18, 0.035, 0.012).translate(0, 3.33, 0.152), 0xffd98a)), em(part(box(0.14, 0.035, 0.012).translate(0, 3.19, 0.152), 0xffd98a))); }
  else P.push(em(part(box(0.05, 0.28, 0.012).translate(0, 3.27, 0.152), 0xffd98a)));
  P.push(gpart(curvedBeam(3.76, 0.17, 0.3, 0.1, lo ? 8 : 14).translate(0, 3.58, 0), 0x0e0c0e, 0x2a2428, 3.48, 3.75, 0.1)); /* shimaki: dark under-beam */
  P.push(gpart(curvedBeam(4.22, 0.22, 0.4, 0.34, lo ? 10 : 22).translate(0, 3.8, 0), colD, colL, 3.68, 4.25, 0.25)); /* kasagi: the upturned top lintel */
  P.push(gpart(curvedBeam(4.3, 0.07, 0.46, 0.37, lo ? 10 : 22).translate(0, 3.935, 0), 0x0e0c0e, 0x3a3236, 3.9, 4.4, 0.1)); /* its black copper cap */
  if (!lo) for (const sx of [-1, 1]) P.push(part(box(0.025, 0.24, 0.44).translate(sx * 2.12, 4.17, 0), gold)); /* gilt end plates */
  return P; }, 3.9644, 1.54936);
/** NB41: faceted hexagonal crystal spire cluster with mineral base & glowing terminations */
const crystals = (col: number, col2: number): Recipe => fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite();
  const n = lo ? 5 : 7;
  for (let i = 0; i < n; i++) {
    const h = (i === 0 ? 3.5 : 1.7 + ((k + i * 7) % 5) * 0.45), r = i === 0 ? 0.36 : 0.2 + (i % 3) * 0.05;
    const a = i * 1.3 + k, rad = i === 0 ? 0 : 0.48 + (i % 2) * 0.22;
    const cBase = fMix(i % 2 ? col : col2, 0x1a1e30, 0.38), cTip = fMix(i % 2 ? col : col2, 0xffffff, 0.32);
    const tip = new THREE.CylinderGeometry(0.015, r, h * 0.32, 6).translate(0, h * 0.84, 0);
    const shaft = new THREE.CylinderGeometry(r, r * 0.86, h * 0.68, 6).translate(0, h * 0.34, 0);
    const g = mergeGeometries([tip.toNonIndexed(), shaft.toNonIndexed()])!; tip.dispose(); shaft.dispose(); g.deleteAttribute('uv');
    g.rotateZ((i - 2) * 0.14).rotateY(a).translate(Math.cos(a) * rad, 0.08, Math.sin(a) * rad); g.computeVertexNormals();
    P.push(fGrad(g, cBase, cTip, 0, h, 0.16));
    if (!lo && i < 3) {
      const cap = new THREE.ConeGeometry(r * 0.62, h * 0.22, 6).translate(0, h * 0.92, 0).rotateZ((i - 2) * 0.14).rotateY(a).translate(Math.cos(a) * rad, 0.08, Math.sin(a) * rad);
      P.push(em(fPart(cap, cTip)));
    }
  }
  P.push(naturalRock(0.76, k + 2, { detail: lo ? 0 : 1, sy: 0.44, baseCol: 0x383e4e, topCol: 0x767e92 }).translate(0, 0.18, 0));
  P.push(...pebbleSkirt(0.82, 5, k + 6, 0x6c7488, 0x4c5466, lo));
  return P; }, 4.32, 0.6);
/** an obelisk on a stepped base with a glowing cap */
const obelisk = (col: number, cap: number): Recipe => fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), dk = 0x5a5448, md = 0x7a7468, lt = 0x9a9486, capL = mix(cap, 0xffffff, 0.35), moss = 0x5f8a4a;
  P.push(gpart(rbox(1.5, 0.3, 1.5, 0.05).translate(0, 0.15, 0), dk, md, 0, 0.3, 0.2), gpart(rbox(1.12, 0.24, 1.12, 0.04).translate(0, 0.42, 0), md, lt, 0.3, 0.54, 0.2));
  P.push(gpart(rbox(0.86, 0.4, 0.86, 0.04).translate(0, 0.74, 0), md, lt, 0.54, 0.94, 0.2), gpart(rbox(0.98, 0.08, 0.98, 0.03).translate(0, 0.98, 0), lt, mix(lt, 0xffffff, 0.2), 0.94, 1.02, 0.1));
  if (!lo) { P.push(part(box(1.54, 0.04, 1.54).translate(0, 0.27, 0), lt));
    for (let i = 0; i < 4; i++) { P.push(part(box(0.56, 0.24, 0.03).translate(0, 0.74, 0.43).rotateY(i * Math.PI / 2), dk), em(part(box(0.11, 0.11, 0.02).rotateZ(Math.PI / 4).translate(0, 0.74, 0.452).rotateY(i * Math.PI / 2), capL))); } }
  const y0 = 1.02, y1 = 4.55, r0 = 0.44, r1 = 0.3, hw = (y: number) => (r0 + (r1 - r0) * (y - y0) / (y1 - y0)) * Math.SQRT1_2;
  P.push(gpart(cyl(r1, r0, y1 - y0, 4).rotateY(Math.PI / 4).translate(0, (y0 + y1) / 2, 0), mix(col, 0x000000, 0.3), mix(col, 0xffffff, 0.15), y0, y1, 0.2));
  for (const y of [1.6, 3.0]) { const w = hw(y) * 2 + 0.05; P.push(part(box(w, 0.06, w).translate(0, y, 0), cap)); }
  if (!lo) for (let f = 0; f < 4; f++) for (let j = 0; j < 7; j++) { const y = 1.8 + j * 0.16 + (j > 3 ? 0.55 : 0); if (y > 4.2) break; const g = j % 3 === 0 ? box(0.14, 0.035, 0.02) : j % 3 === 1 ? box(0.035, 0.11, 0.02) : box(0.07, 0.07, 0.02).rotateZ(Math.PI / 4);
    P.push(em(part(g.translate(0, y, hw(y) + 0.004).rotateY(f * Math.PI / 2), mix(mix(cap, col, 0.45), 0x000000, 0.25)))); } /* incised glyph inlays: a soft inner light, not a beacon */
  P.push(part(box(0.5, 0.05, 0.5).translate(0, 4.565, 0), 0xd8b04a), em(part(cone(0.32, 0.6, 4).rotateY(Math.PI / 4).translate(0, 4.89, 0), capL))); /* gilt collar + glowing pyramidion */
  if (k % 2 === 0) P.push(part(new THREE.SphereGeometry(0.26, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.2, 0.4, 0.9).translate(0.62, 0.28, 0.5), moss));
  return P; }, 5.15, 0.98995);
/** NB41: sculpted canopy tree: fluted curved trunk, flaring buttress roots, spreading limbs, multi-cluster foliage & sunlit accents */
const tree = (leaf: number): Recipe => fix(k => sculptedTree(leaf, k, { height: 3.2, trunkR: 0.44, lo: lite() }), 5.40313, 0.9524);
/** NB41: giant lotus: notched upturned-lip veined pad, three layered rings of curved cupped petals & golden stamen crown */
const giantLotus: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [];
  P.push(lilyPad(2.0, 0.13, 0.3, { lip: 0.11, veins: lite() ? 8 : 13 }).rotateY(k * 0.7));
  for (const p of lotusParts(2.35, { baseCol: 0xd86aa8, midCol: 0xf4a2cc, tipCol: 0xfff0f6, coreCol: 0xffd86b, withCore: true })) P.push(p.translate(0, 0.12, 0).rotateY(k));
  return P; }, 1.2, 2);
/** a forge chimney: stacked stone, an iron band, a glowing mouth */
const chimney: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), s1 = 0x2a2226, s2 = 0x4a3c40, s3 = 0x5e4e50, rust = 0x8a6a4a, sg = lo ? 8 : 12;
  const rb = (y: number) => 1.2 - 0.28 * y, rs = (y: number) => 0.85 - 0.25 * (y - 1.07) / 3.3;
  P.push(gpart(cyl(0.92, 1.2, 1.0, sg).translate(0, 0.5, 0), s1, s2, 0, 1.0, 0.25), part(cyl(0.95, 0.95, 0.1, sg).translate(0, 1.03, 0), s3));
  P.push(gpart(cyl(0.6, 0.85, 3.3, sg).translate(0, 2.72, 0), s2, s3, 1.05, 4.4, 0.2));
  if (!lo) { for (const y of [0.33, 0.68]) P.push(part(cyl(rb(y) + 0.015, rb(y) + 0.015, 0.035, sg).translate(0, y, 0), s1));
    for (let i = 0; i < 6; i++) { const y = 1.5 + i * 0.5; if (Math.abs(y - 2.2) < 0.15 || Math.abs(y - 3.5) < 0.15) continue; P.push(part(cyl(rs(y) + 0.012, rs(y) + 0.012, 0.03, sg).translate(0, y, 0), s1)); } }
  for (const y of [2.2, 3.5]) { P.push(part(new THREE.TorusGeometry(rs(y) + 0.02, 0.05, 4, sg * 2).rotateX(Math.PI / 2).translate(0, y, 0), 0x2a2026));
    if (!lo) for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P.push(part(sph(0.035, 5, 3).translate(Math.cos(a) * (rs(y) + 0.07), y, Math.sin(a) * (rs(y) + 0.07)), rust)); } }
  P.push(part(cyl(0.72, 0.66, 0.16, sg).translate(0, 4.43, 0), s3), part(cyl(0.78, 0.74, 0.1, sg).translate(0, 4.56, 0), s1), part(cyl(0.5, 0.5, 0.02, sg).translate(0, 4.6, 0), 0x120a0a));
  P.push(em(part(new THREE.TorusGeometry(0.5, 0.035, 4, sg * 2).rotateX(Math.PI / 2).translate(0, 4.6, 0), 0xff6a2a)));
  /* the firebox: an arched mouth with stone jambs, a sill and a glowing bed */
  P.push(em(part(box(0.6, 0.5, 0.14).translate(0, 0.5, 1.07), 0xff8a3a)), part(new THREE.TorusGeometry(0.36, 0.08, 4, lo ? 6 : 10, Math.PI).translate(0, 0.74, 1.12), s3));
  for (const sx of [-1, 1]) P.push(part(box(0.13, 0.52, 0.22).translate(sx * 0.37, 0.48, 1.08), s3)); P.push(part(box(0.92, 0.08, 0.24).translate(0, 0.21, 1.13), s3));
  P.push(...fl(flame(0, 0.27, 1.16, 0.34, 0.4, k * 1.7)), ...fl(flame(0, 4.58, 0, 0.55, 0.6, k * 1.7 + 0.9)));
  const s = sp(sparks(0, 4.62, 0, 2.6, 14, k)); if (s) P.push(s);
  return P; }, 4.5, 1.20208);
/** a stone lantern, tall (toro) */
const toro: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), st = 0x9aa0a6, sd = 0x6a7078, moss = 0x5f8a4a, warm = 0xffd98a;
  P.push(gpart(cyl(0.6, 0.7, 0.24, 6).translate(0, 0.12, 0), sd, st, 0, 0.24, 0.2), gpart(cyl(0.44, 0.56, 0.14, 6).translate(0, 0.31, 0), sd, st, 0.24, 0.38, 0.2)); /* kiso */
  if (!lo) for (let i = 0; i < 6; i++) P.push(part(sph(0.13, 6, 4).scale(1, 0.45, 0.7).translate(0, 0.37, 0.43).rotateY(i * Math.PI / 3 + Math.PI / 6), mix(st, 0xffffff, 0.12))); /* carved lotus petals */
  P.push(gpart(cyl(0.17, 0.21, 1.22, lo ? 8 : 12).translate(0, 0.99, 0), sd, st, 0.38, 1.6, 0.15), part(new THREE.TorusGeometry(0.2, 0.035, 4, lo ? 8 : 14).rotateX(Math.PI / 2).translate(0, 0.99, 0), sd)); /* sao with its fushi node */
  P.push(gpart(cyl(0.46, 0.24, 0.22, 6).translate(0, 1.71, 0), sd, st, 1.6, 1.82, 0.2), part(cyl(0.47, 0.47, 0.05, 6).translate(0, 1.845, 0), st)); /* chudai */
  if (!lo) for (let i = 0; i < 6; i++) P.push(part(sph(0.1, 6, 4).scale(1, 0.5, 0.6).translate(0, 1.66, 0.31).rotateY(i * Math.PI / 3 + Math.PI / 6), st));
  const h0 = 1.87, h1 = 2.4, hr = 0.34; /* hibukuro: six corner posts, frames, a glowing core behind shoji bars */
  for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.push(part(box(0.08, h1 - h0, 0.08).translate(Math.sin(a) * hr, (h0 + h1) / 2, Math.cos(a) * hr), st)); }
  P.push(part(cyl(0.4, 0.4, 0.05, 6).translate(0, h0 + 0.02, 0), st), part(cyl(0.4, 0.4, 0.05, 6).translate(0, h1 - 0.02, 0), st));
  P.push(em(part(cyl(0.27, 0.27, h1 - h0 - 0.08, 6).translate(0, (h0 + h1) / 2, 0), warm)));
  if (!lo) for (const f of [1, 2, 4, 5]) { const a = f * Math.PI / 3 + Math.PI / 6; for (const o of [-0.09, 0, 0.09]) P.push(part(box(0.022, h1 - h0 - 0.1, 0.02).translate(o, (h0 + h1) / 2, 0.3).rotateY(a), 0x3a3f46)); }
  P.push(part(cyl(0.84, 0.8, 0.07, 6).translate(0, 2.45, 0), sd), gpart(cyl(0.12, 0.8, 0.36, 6).translate(0, 2.66, 0), sd, mix(sd, st, 0.6), 2.48, 2.84, 0.25)); /* kasa */
  if (!lo) for (let i = 0; i < 6; i++) P.push(part(cone(0.04, 0.13, 5).translate(0, 0.065, 0).rotateX(0.45).translate(0, 2.47, 0.8).rotateY(i * Math.PI / 3), sd)); /* warabite curls */
  P.push(part(cyl(0.1, 0.13, 0.08, 10).translate(0, 2.87, 0), sd), part(sph(0.12, 10, 8).scale(1, 1.25, 1).translate(0, 3.03, 0), st), part(cone(0.04, 0.12, 8).translate(0, 3.21, 0), st)); /* hoju */
  P.push(part(new THREE.SphereGeometry(0.3, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.35, 0.8).translate(0.32, 0.23, 0.22), moss)); if (k % 2) P.push(part(new THREE.SphereGeometry(0.28, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.3, 0.9).translate(-0.18, 2.74, 0.12), moss));
  return P; }, 3.42, 0.7);
/** a broken clock pillar with a tilted ring */
const clockPillar: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), st = 0xa8a294, sd = 0x8a8478, lt = 0xc8c2b0, gold = 0xd8b04a, h = 3.2 + (k % 2) * 0.8;
  P.push(gpart(rbox(1.3, 0.3, 1.3, 0.05).translate(0, 0.15, 0), sd, st, 0, 0.3, 0.2), gpart(rbox(1.0, 0.18, 1.0, 0.04).translate(0, 0.39, 0), sd, lt, 0.3, 0.48, 0.2));
  P.push(part(new THREE.TorusGeometry(0.52, 0.07, 5, lo ? 12 : 22).rotateX(Math.PI / 2).translate(0, 0.53, 0), lt));
  P.push(gpart(cyl(0.45, 0.52, h - 0.55, lo ? 10 : 18).translate(0, 0.5 + (h - 0.55) / 2, 0), sd, lt, 0.5, h, 0.2));
  if (!lo) { for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2; P.push(part(box(0.05, h - 0.95, 0.03).translate(0, 0.5 + (h - 0.55) / 2, 0.475).rotateY(a), mix(sd, 0x000000, 0.12))); }
    for (let i = 0; i < 4; i++) { const a = k + i * 1.6; P.push(part(box(0.28, 0.2 + 0.1 * (i % 2), 0.26).rotateZ(0.25 * (i - 1.5)).rotateY(a).translate(Math.cos(a) * 0.24, h - 0.02, Math.sin(a) * 0.24), st)); } }
  const R = (g: THREE.BufferGeometry) => g.rotateX(Math.PI / 2).rotateX(1.2).rotateZ(0.3).translate(0, 3.0, 0);
  P.push(part(R(new THREE.TorusGeometry(1.1, 0.09, 6, lo ? 28 : 48)), gold));
  if (!lo) P.push(part(R(new THREE.TorusGeometry(0.86, 0.03, 4, 40)), 0xb8903a), part(R(new THREE.TorusGeometry(1.24, 0.025, 4, 48)), 0xb8903a));
  for (let i = 0; i < 12; i++) { const a = i / 12 * Math.PI * 2, q = i % 3 === 0, g = box(q ? 0.12 : 0.07, q ? 0.3 : 0.2, 0.08).rotateZ(a).translate(Math.cos(a + Math.PI / 2) * 0.96, Math.sin(a + Math.PI / 2) * 0.96, 0);
    P.push(q ? em(part(R(g), 0xfff0b0)) : part(R(g), 0xf0d890)); }
  return P; }, 4.11128, 0.91924);
/** a wind vane pylon with two static rings */
const pylonRings: Recipe = fix(k => { const P: THREE.BufferGeometry[] = [], lo = lite(), st = 0x56606b, mt = 0x6a7480, lt = 0x9aa8b8, brass = 0xc8a04a; void k;
  P.push(gpart(cyl(0.6, 0.7, 0.24, 6).translate(0, 0.12, 0), st, mt, 0, 0.24, 0.2), gpart(cyl(0.4, 0.5, 0.18, 6).translate(0, 0.33, 0), mt, lt, 0.24, 0.42, 0.2));
  const r = (y: number) => 0.22 - 0.11 * (y - 0.42) / 3.4; P.push(gpart(cyl(0.11, 0.22, 3.4, 8).translate(0, 2.12, 0), mt, lt, 0.42, 3.82, 0.15));
  for (const y of lo ? [1.6] : [1.0, 1.9, 2.8]) P.push(part(cyl(r(y) + 0.04, r(y) + 0.04, 0.1, 8).translate(0, y, 0), brass));
  if (!lo) { for (let i = 0; i < 4; i++) P.push(part(cyl(0.17 - i * 0.015, 0.17 - i * 0.015, 0.035, 10).translate(0, 3.88 + i * 0.07, 0), 0xd8e4ec));
    for (let i = 0; i < 4; i++) P.push(part(box(0.03, 0.03, 0.8).translate(0, 3.4, 0.45).rotateY(i * Math.PI / 2), brass)); }
  else P.push(part(cyl(0.14, 0.14, 0.2, 8).translate(0, 3.95, 0), 0xd8e4ec));
  P.push(em(part(new THREE.TorusGeometry(0.9, 0.06, 4, lo ? 20 : 36).rotateX(1.3).translate(0, 3.4, 0), 0x7fe3ff)), em(part(new THREE.TorusGeometry(0.6, 0.05, 4, lo ? 16 : 28).rotateX(0.4).translate(0, 3.4, 0), 0x4fb4fe)));
  P.push(part(new THREE.TorusGeometry(0.2, 0.03, 4, 12).rotateX(Math.PI / 2).translate(0, 4.14, 0), brass), em(part(sph(0.22, 12, 8).translate(0, 4.3, 0), 0xf4f8ff)));
  return P; }, 4.52, 0.7);
/* ---- M15: carved rune pillar (Observatory hall): stepped base, fluted shaft with brass bands, a capital and a crystal finial ---- */
const runePillar: Recipe = fix(k => { const lo = lite(); const P: THREE.BufferGeometry[] = []; void k;
  P.push(gpart(box(1.1, 0.3, 1.1).translate(0, 0.15, 0), 0x4a5468, 0x6a7488, 0, 0.3), gpart(box(0.9, 0.25, 0.9).translate(0, 0.42, 0), 0x5a6478, 0x8a94a8, 0.3, 0.55));
  P.push(gpart(cyl(0.3, 0.36, 4.2, 12).translate(0, 2.65, 0), 0x6a7488, 0xb8c2d2, 0.5, 4.8, 0.2));
  for (let f = 0; f < 6; f++) { const a = f / 6 * Math.PI * 2; P.push(part(box(0.06, 3.6, 0.06).translate(Math.cos(a) * 0.33, 2.65, Math.sin(a) * 0.33), 0x5a6478)); }
  for (const y of [1.1, 2.65, 4.2]) P.push(part(new THREE.TorusGeometry(0.36, 0.05, 5, 16).rotateX(Math.PI / 2).translate(0, y, 0), 0xd8b04a));
  P.push(gpart(box(0.9, 0.3, 0.9).translate(0, 4.9, 0), 0x8a94a8, 0xdfe6f0, 4.75, 5.05), em(part(new THREE.OctahedronGeometry(0.28, 0).scale(1, 1.5, 1).translate(0, 5.5, 0), 0x9fd8ff)));
  if (!lo) for (let f = 0; f < 4; f++) for (const y of [1.85, 3.4]) P.push(em(part(box(0.07, 0.34, 0.02).translate(0, y, 0.362).rotateY(f * Math.PI / 2 + Math.PI / 4), 0x9fd8ff)));
  return P; }, 5.92, 0.77782);
/* ---- M9m: Observatory interior ---- */
/** a brass lamp post: stepped stone foot, fluted shaft, scrolled arm, a glass lantern with a warm core */
const lampPost: Recipe = fix(k => { const lo = lite(); const P: THREE.BufferGeometry[] = []; void k;
  P.push(gpart(cyl(0.42, 0.5, 0.22, 10).translate(0, 0.11, 0), 0x5a6478, 0x8a94a8, 0, 0.22), gpart(cyl(0.3, 0.36, 0.2, 10).translate(0, 0.32, 0), 0x6a7488, 0x9aa4b8, 0.22, 0.42));
  P.push(gpart(cyl(0.07, 0.1, 2.6, 8).translate(0, 1.7, 0), 0x8a6a2a, 0xe8c25a, 0.4, 3.0, 0.15));
  for (const y of [0.9, 2.2]) P.push(part(new THREE.TorusGeometry(0.11, 0.03, 5, 12).rotateX(Math.PI / 2).translate(0, y, 0), 0xd8b04a));
  P.push(part(new THREE.TorusGeometry(0.28, 0.03, 5, 12, Math.PI).translate(0.28, 3.0, 0), 0xd8b04a));
  P.push(em(part(cyl(0.2, 0.14, 0.42, 6).translate(0.56, 2.72, 0), 0xffe6a0)), part(cone(0.26, 0.22, 6).translate(0.56, 3.04, 0), 0x8a6a2a), part(sph(0.07).translate(0.56, 3.2, 0), 0xd8b04a));
  if (!lo) for (let i = 0; i < 6; i++) { const a = i * Math.PI / 3; P.push(part(box(0.02, 0.44, 0.02).translate(0.56 + Math.sin(a) * 0.18, 2.72, Math.cos(a) * 0.18), 0x8a6a2a)); }
  return P; }, 3.31, 0.5);
/** a star-globe on a pedestal: carved plinth, brass meridian ring and a night-blue globe with gold star dots */
const starGlobe: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(gpart(rbox(0.8, 0.22, 0.8, 0.06).translate(0, 0.11, 0), 0x5a6478, 0x8a94a8, 0, 0.22), gpart(cyl(0.18, 0.28, 0.9, 8).translate(0, 0.67, 0), 0x6a7488, 0xaab4c8, 0.2, 1.1), gpart(cyl(0.34, 0.22, 0.12, 10).translate(0, 1.16, 0), 0x8a94a8, 0xb8c2d2, 1.1, 1.22));
  P.push(gpart(new THREE.IcosahedronGeometry(0.55, 2).translate(0, 1.78, 0), 0x0c1a3a, 0x2a4a8a, 1.2, 2.35, 0.2));
  P.push(part(new THREE.TorusGeometry(0.66, 0.035, 6, 32).rotateZ(0.41).translate(0, 1.78, 0), 0xd8b04a), part(new THREE.TorusGeometry(0.62, 0.025, 6, 32).rotateX(Math.PI / 2).translate(0, 1.78, 0), 0xb8903a));
  for (let i = 0; i < 9; i++) { const u = (i * 0.618 + k * 0.1) % 1, v = (i * 0.37) % 1, th = u * Math.PI * 2, ph = Math.acos(1 - 2 * v); P.push(part(sph(0.035, 4, 3).translate(Math.sin(ph) * Math.cos(th) * 0.56, 1.78 + Math.cos(ph) * 0.56, Math.sin(ph) * Math.sin(th) * 0.56), 0xffe08a)); }
  return P; };
/** a curved bookcase: two bevelled uprights, four shelves of coloured spines, a brass crest */
const bookcase: Recipe = k => { const P: THREE.BufferGeometry[] = [], wood = 0x5a3a2a, wl = 0x8a6040;
  for (const sx of [-1, 1]) P.push(gpart(rbox(0.16, 2.6, 0.5, 0.04).translate(sx * 0.95, 1.3, 0), wood, wl, 0, 2.6, 0.2));
  P.push(gpart(rbox(2.1, 0.14, 0.56, 0.04).translate(0, 2.65, 0), wood, wl, 2.5, 2.7, 0.1), gpart(rbox(1.9, 2.4, 0.06, 0.02).translate(0, 1.25, -0.22), 0x3a2418, 0x4a3020, 0, 2.5, 0.2));
  const cols = [0x7a2a2a, 0x2a4a7a, 0x3a6a3a, 0xa8823a, 0x5a3a6a, 0x2a6a6a];
  for (let r = 0; r < 4; r++) { const y = 0.1 + r * 0.62; P.push(part(box(1.78, 0.06, 0.44).translate(0, y, 0), wl)); let x = -0.82;
    for (let i = 0; x < 0.8; i++) { const w = 0.08 + ((i * 7 + r * 3 + k) % 5) * 0.025, h = 0.36 + ((i * 5 + r) % 4) * 0.04; P.push(part(box(w, h, 0.32).rotateZ(i % 7 === 3 ? 0.18 : 0).translate(x + w / 2, y + 0.03 + h / 2, 0.02), cols[(i + r + k) % cols.length])); x += w + 0.015; } }
  P.push(part(new THREE.TorusGeometry(0.18, 0.04, 5, 14).translate(0, 2.95, 0.05), 0xd8b04a), part(sph(0.08).translate(0, 2.95, 0.05), 0x7fe3ff)); return P; };
/** the Telescope: a carved stone seat, a brass tripod with feet, a banded tube with dew cap, eyepiece and finder scope */
export function telescopeBody(): THREE.Mesh { const P: THREE.BufferGeometry[] = [];
  P.push(gpart(cyl(0.95, 1.05, 0.22, 20).translate(0, 0.11, 0), 0x6a7488, 0x9aa4b8, 0, 0.22), part(new THREE.TorusGeometry(0.95, 0.04, 5, 32).rotateX(Math.PI / 2).translate(0, 0.22, 0), 0xd8b04a));
  for (let i = 0; i < 3; i++) { const a = i / 3 * Math.PI * 2, fx = Math.cos(a) * 0.62, fz = Math.sin(a) * 0.62 - 0.6, hx = 0, hz = -0.6, h = 1.75;
    const leg = new THREE.CylinderGeometry(0.035, 0.06, 1.0, 6).translate(0, 0.5, 0); const dir = new V(hx - fx, h, hz - fz); const L = dir.length(); leg.scale(1, L, 1);
    leg.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir.normalize())).translate(fx, 0.22, fz); P.push(gpart(leg, 0x6a4a2a, 0x9a6a3a, 0.2, 2.0, 0.1), part(sph(0.07, 6, 4).translate(fx, 0.25, fz), 0xd8b04a)); }
  P.push(part(sph(0.13, 8, 6).translate(0, 1.97, -0.6), 0xb8903a));
  const T = new THREE.Matrix4().makeRotationX(-0.9).setPosition(0, 2.1, -0.6), tp = (g: THREE.BufferGeometry, c: number) => P.push(part(g.applyMatrix4(T), c));
  tp(cyl(0.17, 0.22, 2.3, 16), 0xd8b25a); tp(cyl(0.25, 0.25, 0.32, 16).translate(0, 1.2, 0), 0x2a3448); tp(cyl(0.27, 0.27, 0.05, 16).translate(0, 1.05, 0), 0xd8b04a);
  for (const y of [-0.6, 0.0, 0.6]) tp(new THREE.TorusGeometry(0.205, 0.025, 5, 16).rotateX(Math.PI / 2).translate(0, y, 0), 0x8a6a2a);
  tp(cyl(0.06, 0.06, 0.3, 8).translate(0, -1.28, 0), 0x2a3448); tp(cyl(0.05, 0.05, 0.7, 8).translate(0.27, 0.3, 0), 0xb8903a); tp(box(0.04, 0.12, 0.04).translate(0.2, 0.3, 0), 0x8a6a2a);
  const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, false, { vertexColors: true })); P.forEach(g => g.dispose()); return m; }
/** the Memory Alcove: bevelled pillars with bases and capitals, a carved arch with a jade keystone, a stepped plinth with a lotus */
export function alcoveBody(): THREE.Mesh { const P: THREE.BufferGeometry[] = [], arch = 0xcfd8e6, sh = 0x9aa4b8;
  for (const sx of [-1, 1]) { P.push(gpart(rbox(0.46, 0.22, 0.46, 0.05).translate(sx * 1.1, 0.11, -0.4), sh, arch, 0, 0.22), gpart(rbox(0.3, 2.3, 0.3, 0.06).translate(sx * 1.1, 1.37, -0.4), sh, arch, 0.2, 2.5, 0.2), gpart(rbox(0.44, 0.18, 0.44, 0.05).translate(sx * 1.1, 2.55, -0.4), sh, arch, 2.45, 2.65));
    P.push(part(box(0.06, 1.8, 0.04).translate(sx * 1.1, 1.35, -0.24), 0x4fae58)); }
  P.push(gpart(new THREE.TorusGeometry(1.1, 0.17, 8, 24, Math.PI).translate(0, 2.62, -0.4), sh, arch, 2.6, 3.9, 0.15), part(rbox(0.26, 0.34, 0.32, 0.05).translate(0, 3.72, -0.4), 0x4fae58));
  P.push(gpart(cyl(0.9, 1.0, 0.16, 16).translate(0, 0.08, 0), sh, arch, 0, 0.16), gpart(cyl(0.55, 0.7, 0.5, 12).translate(0, 0.4, 0), sh, arch, 0.15, 0.65, 0.2));
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; P.push(part(sph(0.16, 6, 4).scale(0.5, 0.25, 1.2).rotateX(-0.7).translate(0, 0.72, 0.18).rotateY(a), i % 2 ? 0x4fae58 : 0xf4ecd8)); }
  P.push(part(sph(0.1).translate(0, 0.78, 0), 0xffd86b));
  const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, false, { vertexColors: true })); P.forEach(g => g.dispose()); return m; }
type R = { planet: number; n: number; r: Recipe; scale: number; torusB?: number; top?: boolean; scatter?: boolean; plane?: boolean; face?: boolean; near?: boolean; dmin?: number; col?: number[][]; dirs?: [number, number, number][] };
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
  observatory: [{ planet: 0, n: 4, r: lampPost, scale: 1.0, dirs: [[0.75, 0.3, 0.6], [-0.75, 0.3, 0.6], [0.85, 0.15, -0.5], [-0.85, 0.15, -0.5]], col: [[0, 0, 0.42, 3.2]] },
    { planet: 0, n: 2, r: starGlobe, scale: 1.1, dirs: [[0.1, 0.55, -0.85], [0, -0.35, -0.95]], col: [[0, 0, 0.45, 2.4]] },
    { planet: 0, n: 2, r: bookcase, scale: 1.0, face: true, dirs: [[1, -0.25, 0.05], [-1, -0.25, 0.05]], col: [[-0.6, 0, 0.35, 2.7], [0, 0, 0.35, 2.7], [0.6, 0, 0.35, 2.7]] },
    { planet: 0, n: 4, r: runePillar, scale: 1.0, dirs: [[0.55, 0.45, 0.7], [-0.55, 0.45, 0.7], [0.6, 0.4, -0.7], [-0.6, 0.4, -0.7]], col: [[0, 0, 0.6, 5.6]] }],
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
    let hMax = 0, foot = 0.3; const ms = (rc.r as any).meas as number[] | undefined; if (ms) { hMax = ms[0]; foot = ms[1]; } else for (const g of rc.r(0)) { const q = g.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); hMax = Math.max(hMax, y); if (y < 0.35) foot = Math.max(foot, Math.hypot(q.getX(i), q.getZ(i))); } g.dispose(); }
    foot = Math.min(foot, 2.2); const H = hMax * rc.scale, bowl = pl.def.shape === 'shell', dMin = rc.dmin ?? (bowl ? 7 : Math.max(6.5, 1.7 * H)), dMax = bowl ? 12.5 : dMin + 10; /* in a bowl the floor rises away from the camera, so stay close */
    if (rc.dirs) rc.dirs.forEach((d, k) => { const s = pl.spot({ dir: d }); if (s) cands.push({ s, k }); });
    else for (let k = 0; k < rc.n * (rc.top ? 60 : 30); k++) { let s;
      if (pl.def.shape === 'torus') s = pl.spot({ a: k * 2.399, b: Math.PI / 2 + (k % 2 ? 1 : -1) * (rc.torusB ?? 0.5) });
      else { const z = 0.97 - ((k * 0.6180339 + rc.planet * 0.37) % 1) * 1.94, rr = Math.sqrt(1 - z * z), a = k * 2.399; s = pl.spot({ dir: [Math.cos(a) * rr, z, Math.sin(a) * rr] }); }
      if (!s || (rc.top && s.n.y < 0.85)) continue; /* cylinders and bowls: only the flat floor / top */
      if (rc.plane || (sp && sp.distanceTo(s.p) < 5.5)) continue;
      if (sp && fw && sp.distanceTo(s.p) < 13 && s.p.clone().sub(sp).dot(fw) < 0.3) continue; /* keep the camera side of the spawn open */
      cands.push({ s, k }); }
    const near0 = !!sp && (spawn!.planet === rc.planet || !!rc.near) && !rc.scatter && !rc.dirs;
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
  if (id === 'observatory' && planets[0]) { const R = planets[0].def.size, c = planets[0].c; /* M9m: flush brass meridian and equator inlays on the hall floor (walkable) */
    for (const [rx, rz] of [[Math.PI / 2, 0], [0, 0], [0, Math.PI / 2]]) G.push(part(new THREE.TorusGeometry(R + 0.012, 0.055, 4, 128).rotateX(rx).rotateY(rz).translate(c.x, c.y, c.z), 0xc8a04a));  /* M15: star-chart floor mosaic: latitude inlays and a spiral of jade studs */
    for (const lat of [0.35, 0.62, 0.85]) { const y = R * lat, rr = Math.sqrt(R * R - y * y) + 0.012; G.push(part(new THREE.TorusGeometry(rr, 0.045, 4, 96).rotateX(Math.PI / 2).translate(c.x, c.y + y + 0.006, c.z), lat === 0.62 ? 0x5fd6a0 : 0xc8a04a)); }
    for (let k = 0; k < 40; k++) { const t = k / 40, az = t * Math.PI * 5, pol = 0.12 + t * 0.95, dir = new V(Math.sin(pol) * Math.cos(az), Math.cos(pol), Math.sin(pol) * Math.sin(az));
      const st = new THREE.CylinderGeometry(0.16, 0.16, 0.04, 6); st.translate(0, R + 0.01, 0); st.applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), dir)); st.translate(c.x, c.y, c.z); G.push(part(st, k % 3 ? 0x5fd6a0 : 0xd8b04a)); } }
  if (!G.length) return null; const m = craftBody(G, false); /* NB40: toon body + one unlit glow mesh + one flame mesh (+ sparks on High/Medium) */
  m.userData.noGround = true; m.name = 'worldDressing'; m.raycast = () => {}; wg.add(m); m.updateMatrixWorld(true);
  m.userData.feet = feet; /* M9l: groundPass registers these, so set pieces are part of the grounding check */
  return m;
}
