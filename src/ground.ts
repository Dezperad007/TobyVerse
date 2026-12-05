/* M9: grounding. Every object placed on a world sits flush: its footprint is sunk below the curved (or any-shape)
 * surface, wide flat parts (pond discs, plates, leaves) are draped over it, and solid bases get a soft contact
 * shadow and a lumpy moss / dirt collar (two instanced draws per static world, two per moving body that carries any).
 * groundCheck() re-measures every grounded footprint against the planet surface (the automated check). */
import * as THREE from 'three';
import type { Planet } from './planets';
import { blobTexture, toon } from './gfx';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

const V = THREE.Vector3; const Y = new V(0, 1, 0);
export interface Grounded { o: THREE.Object3D; pl: Planet; pts: THREE.Vector3[]; drape: { m: THREE.Mesh; pts: THREE.Vector3[]; h: number[] }[]; sink: number }
export const grounded: Grounded[] = [];
export const groundSkipped: { name: string; why: string; gap?: number }[] = [];
const EMBED = 0.04;

let collarG: THREE.BufferGeometry | null = null, shadowG: THREE.BufferGeometry | null = null;
function collarGeo() {
  if (collarG) return collarG;
  const prof = [[0.86, 0.16], [0.96, 0.2], [1.06, 0.15], [1.16, 0.06], [1.26, -0.02], [1.3, -0.12], [0.8, -0.12]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, 22); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), y = p.getY(i); const k = 1 + 0.07 * Math.sin(a * 7) + 0.04 * Math.sin(a * 13 + 1.3);
    p.setXYZ(i, x * k, y > 0 ? y * (0.75 + 0.5 * (0.5 + 0.5 * Math.sin(a * 5 + 0.7))) : y, z * k); }
  g.computeVertexNormals(); g.userData.keep = true; return (collarG = g);
}
/** a lumpy moss / dirt collar hugging a base of radius r: from just inside the base out to r + 0.4 */
function collarRing(r: number, seed: number) {
  const h = Math.min(0.32, 0.13 + r * 0.05), ri = Math.max(0.05, r * 0.92), ro = r + 0.3 + Math.min(0.25, r * 0.06);
  const prof = [[ri, h], [r + 0.04, h * 1.1], [r + (ro - r) * 0.45, h * 0.6], [ro, 0.0], [ro + 0.04, -0.12], [ri, -0.12]].map(([x, y]) => new THREE.Vector2(x, y));
  const g = new THREE.LatheGeometry(prof, Math.max(16, Math.min(40, Math.round(r * 10)))); const p = g.attributes.position;
  for (let i = 0; i < p.count; i++) { const x = p.getX(i), z = p.getZ(i), a = Math.atan2(z, x), y = p.getY(i), L = Math.hypot(x, z) || 1; const lump = 0.06 * Math.sin(a * 7 + seed) + 0.04 * Math.sin(a * 13 + seed * 1.7);
    const nr = L + (L > ri + 0.01 ? lump : 0); p.setXYZ(i, x / L * nr, y > 0 ? y * (0.7 + 0.6 * (0.5 + 0.5 * Math.sin(a * 5 + seed * 0.7))) : y, z / L * nr); }
  const ng = g.toNonIndexed(); g.dispose(); ng.deleteAttribute('uv'); return ng;
}
function shadowGeo() { if (!shadowG) { shadowG = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2); shadowG.userData.keep = true; } return shadowG; }

const _w = new V(), _n = new V(), _m4 = new THREE.Matrix4(), _inv = new THREE.Matrix4();
function nearestPl(planets: Planet[], p: THREE.Vector3, n: THREE.Vector3, era?: number) {
  let best: Planet | null = null, bd = 1e9; for (const pl of planets) { if (pl.def.era !== undefined && era !== undefined && pl.def.era !== era) continue; const d = pl.sdf(p, _n); if (Math.abs(d) < Math.abs(bd)) { bd = d; best = pl; n.copy(_n); } }
  return { pl: best, d: bd };
}
/** vertices of every solid mesh under o, in o's frame (sampled) */
function meshVerts(o: THREE.Object3D, m: THREE.Mesh, cap = 500) {
  _inv.copy(o.matrixWorld).invert(); _m4.multiplyMatrices(_inv, m.matrixWorld);
  const p = m.geometry.attributes.position as THREE.BufferAttribute; const out: THREE.Vector3[] = []; const step = Math.max(1, Math.floor(p.count / cap));
  for (let i = 0; i < p.count; i += step) out.push(new V().fromBufferAttribute(p, i).applyMatrix4(_m4)); return out;
}
const solidMesh = (m: THREE.Object3D) => { const mm = m as THREE.Mesh; if (!mm.isMesh || (mm as any).isInstancedMesh || m.userData.noGround) return false;
  const mt = mm.material as THREE.Material; if (Array.isArray(mt)) return false; return !(mt.transparent && (mt.blending === THREE.AdditiveBlending || (mt as any).opacity < 0.5)) && !(mt as any).wireframe; };

/** a part of a mesh (a pad's ring) moves with its parent: never drape it on its own */
const underMesh = (m: THREE.Object3D, o: THREE.Object3D) => { for (let q = m.parent; q && q !== o.parent; q = q.parent) if ((q as THREE.Mesh).isMesh) return true; return false; };
export interface GroundOpts { exclude: Set<THREE.Object3D>; extra?: Set<THREE.Object3D>; low: boolean; era?: number; only?: THREE.Object3D[] }
/** ground every placed object directly under wg; returns stats */
export function groundPass(wg: THREE.Group, planets: Planet[], opts: GroundOpts) {
  if (!opts.only) { grounded.length = 0; groundSkipped.length = 0; } wg.updateMatrixWorld(true);
  if (!opts.only) for (const c of wg.children) for (const f of (c.userData.feet ?? []) as { pl: Planet; pts: THREE.Vector3[] }[]) addFootprint(c, f.pl, f.pts);
  type Inst = { pl: Planet; p: THREE.Vector3; n: THREE.Vector3; r: number; collar: boolean };
  const inst: Inst[] = [];
  for (const o of opts.only ?? [...wg.children]) {
    if (opts.exclude.has(o) || o.userData.noGround || !o.visible && !o.userData.groundHidden) continue;
    const meshes: THREE.Mesh[] = []; o.traverse(c => { if (solidMesh(c) && c.visible) meshes.push(c as THREE.Mesh); }); if (!meshes.length) continue;
    const org = o.getWorldPosition(new V()), n = new V(); const { pl, d } = nearestPl(planets, org, n, opts.era); if (!pl) continue;
    const isExtra = !!opts.extra?.has(o); if (Math.abs(d) > (isExtra ? 2.6 : 0.5)) continue;
    const up = Y.clone().applyQuaternion(o.getWorldQuaternion(new THREE.Quaternion())); if (up.dot(n) < 0.9) continue;
    const solid: THREE.Vector3[] = []; const flats: THREE.Mesh[] = [];
    for (const m of meshes) { const vs = meshVerts(o, m); let y0 = 1e9, y1 = -1e9, r = 0; for (const v of vs) { y0 = Math.min(y0, v.y); y1 = Math.max(y1, v.y); r = Math.max(r, Math.hypot(v.x, v.z)); }
      if (y1 - y0 < 0.2 && r > 0.85 && y0 < 0.35 - (isExtra ? d : 0) && !underMesh(m, o)) flats.push(m); else for (const v of vs) solid.push(v); }
    let sink = 0; let foot: THREE.Vector3[] = [];
    if (solid.length) {
      let minY = 1e9; for (const v of solid) minY = Math.min(minY, v.y);
      const groundY = isExtra ? -d : 0; if (minY - groundY > 0.6) { groundSkipped.push({ name: o.name || o.type, why: 'raised', gap: minY - groundY }); if (!flats.length) continue; }
      else { foot = solid.filter(v => v.y < minY + 0.07);
        const gapOf = () => { let gp = -1e9; for (const v of foot) { _w.copy(v).applyMatrix4(o.matrixWorld); gp = Math.max(gp, pl.sdf(_w, _n)); } return gp; };
        let gap = gapOf();
        if (gap > 0.9) { groundSkipped.push({ name: o.name || o.type, why: 'far', gap }); foot = []; }
        else for (let it = 0; it < 6 && gap > -EMBED; it++) { /* tight curvature (torus tubes, rounded rims): the footprint's normals fan out, so step until it is under */
          const st = gap + EMBED * 1.25; sink += st; o.position.addScaledVector(n, -st); o.updateMatrixWorld(true); gap = gapOf(); } }
    }
    const dr: Grounded['drape'] = [];
    for (const m of flats) { // bend the flat part over the surface, keeping its height above the ground
      const g = m.geometry.clone(); m.geometry = g; const p = g.attributes.position as THREE.BufferAttribute;
      _inv.copy(o.matrixWorld).invert(); const toO = new THREE.Matrix4().multiplyMatrices(_inv, m.matrixWorld), fromO = toO.clone().invert();
      const h0 = isExtra ? d : 0; const pts: THREE.Vector3[] = [], hs: number[] = [];
      const toW = new THREE.Matrix4().copy(m.matrixWorld), fromW = toW.clone().invert(), wn = new V();
      for (let i = 0; i < p.count; i++) { const v = new V().fromBufferAttribute(p, i).applyMatrix4(toO); const hgt = v.y + h0 + (foot.length ? 0 : 0);
        const w = new V().fromBufferAttribute(p, i).applyMatrix4(toW); for (let k = 0; k < 4; k++) { const e = pl.sdf(w, wn) - hgt; w.addScaledVector(wn, -e); } /* project along the true normal */
        const back = w.clone().applyMatrix4(fromW); p.setXYZ(i, back.x, back.y, back.z);
        if (i % Math.max(1, Math.floor(p.count / 40)) === 0) { pts.push(w.clone().applyMatrix4(_inv)); hs.push(hgt); } }
      p.needsUpdate = true; g.computeVertexNormals(); g.computeBoundingSphere(); g.computeBoundingBox(); dr.push({ m, pts, h: hs });
    }
    const pts: THREE.Vector3[] = []; if (foot.length) { const st = Math.max(1, Math.floor(foot.length / 48)); for (let i = 0; i < foot.length; i += st) pts.push(foot[i].clone()); }
    grounded.push({ o, pl, pts, drape: dr, sink });
    if (foot.length && !o.userData.noSkirt && !opts.only) { let r = 0; const sec = new Set<number>(); for (const v of foot) r = Math.max(r, Math.hypot(v.x, v.z));
      for (const v of foot) if (Math.hypot(v.x, v.z) > r * 0.5) sec.add(Math.floor((Math.atan2(v.z, v.x) / (Math.PI * 2) + 1) * 8) % 8);
      if (r > 0.25 && r < 4.5) { const gn = new V(); const dd = pl.sdf(org, gn); const sp = org.clone().addScaledVector(gn, -dd);
        inst.push({ pl, p: sp.clone(), n: gn.clone(), r, collar: sec.size >= 6 && !o.userData.noCollar }); } }
  }
  // contact shadows + collars, draped over the surface and merged: static bodies share one pair in wg; moving bodies get their own in their group
  const bins = new Map<Planet | null, Inst[]>(); for (const it of inst) { const k = it.pl.moving ? it.pl : null; (bins.get(k) ?? bins.set(k, []).get(k)!).push(it); }
  const q = new THREE.Quaternion(), m4 = new THREE.Matrix4(), c = new THREE.Color(); let draws = 0;
  const drapeTo = (g: THREE.BufferGeometry, pl: Planet, w2p: THREE.Matrix4, lift: number) => { const p = g.attributes.position as THREE.BufferAttribute, w = new V(), wn = new V();
    for (let i = 0; i < p.count; i++) { w.fromBufferAttribute(p, i); const h = (g.userData.h as Float32Array)[i] + lift; for (let k = 0; k < 4; k++) { const e = pl.sdf(w, wn) - h; w.addScaledVector(wn, -e); } w.applyMatrix4(w2p); p.setXYZ(i, w.x, w.y, w.z); }
    g.computeVertexNormals(); return g; };
  const place = (g: THREE.BufferGeometry, it: Inst, yaw: number) => { const p = g.attributes.position as THREE.BufferAttribute, h = new Float32Array(p.count); for (let i = 0; i < p.count; i++) h[i] = p.getY(i);
    g.userData.h = h; q.setFromUnitVectors(Y, it.n).multiply(new THREE.Quaternion().setFromAxisAngle(Y, yaw)); m4.compose(it.p, q, new V(1, 1, 1)); g.applyMatrix4(m4); return g; };
  for (const [mov, list] of bins) {
    const parent = mov ? mov.group : wg; parent.updateMatrixWorld(true); const w2p = new THREE.Matrix4().copy(parent.matrixWorld).invert();
    const sh: THREE.BufferGeometry[] = [], co: THREE.BufferGeometry[] = [];
    list.forEach((it, i) => { const k = it.r * 2.6 + 0.8; const sg = place(new THREE.PlaneGeometry(k, k, 6, 6).rotateX(-Math.PI / 2), it, 0); sh.push(drapeTo(sg, it.pl, w2p, 0.03));
      if (!it.collar) return; const cg = place(collarRing(it.r, i), it, i * 2.39); const cl = new Float32Array(cg.attributes.position.count * 3);
      c.setHex(it.pl.def.color).offsetHSL(0.02, -0.12, -0.12).lerp(new THREE.Color(it.pl.def.theme === 'ember' ? 0x2a1a14 : it.pl.def.theme === 'spore' ? 0x3a2a52 : 0x3d5a34), 0.55);
      const hh = cg.userData.h as Float32Array; for (let j = 0; j < hh.length; j++) { const t = 0.8 + 0.35 * Math.min(1, Math.max(0, hh[j] / 0.25)); cl.set([c.r * t, c.g * t, c.b * t], j * 3); }
      cg.setAttribute('color', new THREE.BufferAttribute(cl, 3)); co.push(drapeTo(cg, it.pl, w2p, 0)); });
    if (sh.length) { const g = mergeGeometries(sh)!; sh.forEach(x => x.dispose()); const sm = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ map: blobTexture(), transparent: true, depthWrite: false, opacity: 0.5, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }));
      sm.raycast = () => {}; sm.renderOrder = 1; sm.userData.noGround = true; sm.name = 'groundShadows'; parent.add(sm); draws++; }
    if (co.length) { const g = mergeGeometries(co)!; co.forEach(x => x.dispose()); const cm = new THREE.Mesh(g, toon(0xffffff, false, { vertexColors: true })); cm.raycast = () => {}; cm.userData.noGround = true; cm.name = 'groundCollars'; parent.add(cm); draws++; }
  }
  return { n: grounded.length, skipped: groundSkipped.length, draws };
}
/** how far the surface drops below the tangent plane at distance R from p (max over 8 directions) */
function sagAt(pl: Planet, p: THREE.Vector3, n: THREE.Vector3, R: number) {
  const t = new V().crossVectors(n, Math.abs(n.y) < 0.9 ? Y : new V(1, 0, 0)).normalize(), b = new V().crossVectors(n, t); let s = 0;
  for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; _w.copy(p).addScaledVector(t, Math.cos(a) * R).addScaledVector(b, Math.sin(a) * R); s = Math.max(s, pl.sdf(_w, _n)); } return Math.min(s, 0.6);
}
/** the automated check: largest footprint gap (world units, >0 = floating) for every grounded object */
export function groundCheck(eps = 0.03) {
  let worst = -1e9, worstName = ''; const bad: { name: string; gap: number }[] = [];
  for (const g of grounded) { g.o.updateMatrixWorld(true); let gap = -1e9, kind = 'foot';
    for (const v of g.pts) { _w.copy(v).applyMatrix4(g.o.matrixWorld); gap = Math.max(gap, g.pl.sdf(_w, _n)); }
    for (const d of g.drape) d.pts.forEach((v, i) => { _w.copy(v).applyMatrix4(g.o.matrixWorld); const e = g.pl.sdf(_w, _n) - d.h[i]; if (e > gap) { gap = e; kind = 'drape:' + (d.m.geometry.type) + ':' + i; } });
    const nm = g.o.name || (g.o.children[0]?.type ?? g.o.type) + '@' + g.o.position.toArray().map(x => x.toFixed(1)).join(',');
    if (gap > worst) { worst = gap; worstName = nm; } if (gap > eps) bad.push({ name: nm + ' ' + kind + ' ' + g.pl.def.shape + (g.pl.moving ? ' moving' : ''), gap }); }
  return { n: grounded.length, worst, worstName, bad, skipped: groundSkipped.slice() };
}
/** M9l: register an already-placed merged object's footprint (world points) so groundCheck measures it too */
export function addFootprint(o: THREE.Object3D, pl: Planet, pts: THREE.Vector3[]) { o.updateMatrixWorld(true); const inv = o.matrixWorld.clone().invert(); grounded.push({ o, pl, pts: pts.map(p => p.clone().applyMatrix4(inv)), drape: [] } as any); }
/** M9f: ground one object that was added after the world was built (mission spawns, daily blooms): sink + drape + checked */
export function groundLate(o: THREE.Object3D, wg: THREE.Group, planets: Planet[], era?: number) {
  return groundPass(wg, planets, { exclude: new Set(), low: true, era, only: [o] });
}
