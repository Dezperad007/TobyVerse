/* M9l: cheap solid colliders for large static objects: surface-aligned vertical cylinders (base point, up axis, radius, height).
 * Response is push-out plus removing only the into-wall velocity, so bodies slide around them (no sticking, no jitter).
 * Object-attached solids follow their object (props on moving planets); merged set pieces register static ones.
 * Scatter (grass, flowers, pebbles, cairns, ferns) is never registered, so it stays walk-through. */
import * as THREE from 'three';
export interface Solid { name: string; o: THREE.Object3D | null; off: THREE.Vector3; p: THREE.Vector3; a: THREE.Vector3; r: number; r0: number; h: number; h0: number }
export const solids: Solid[] = [];
const _d = new THREE.Vector3(), _r = new THREE.Vector3(), _m = new THREE.Vector3(), _e = new THREE.Matrix4();
let guard: { p: THREE.Vector3; r: number }[] | null = null;
export function clearSolids() { solids.length = 0; guard = null; }
/** a solid that follows an object; off/r/h are in the object's local frame (scaled with it) */
export function addSolidObj(o: THREE.Object3D, r: number, h: number, name: string, offX = 0, offZ = 0) {
  const s: Solid = { name, o, off: new THREE.Vector3(offX, 0, offZ), p: new THREE.Vector3(), a: new THREE.Vector3(0, 1, 0), r, r0: r, h, h0: h }; solids.push(s); refreshOne(s); if (guard) protectList([s], guard); return s;
}
export function addSolidStatic(p: THREE.Vector3, a: THREE.Vector3, r: number, h: number, name: string) {
  const s: Solid = { name, o: null, off: new THREE.Vector3(), p: p.clone(), a: a.clone().normalize(), r, r0: r, h, h0: h }; solids.push(s); if (guard) protectList([s], guard); return s;
}
/** register an object from its geometry bounds (local frame): radius = k x the larger half-extent, capped */
export function addSolidBounds(o: THREE.Object3D, name: string, k = 0.85, cap = 4, hMax = 8) {
  const b = new THREE.Box3(); o.updateWorldMatrix(true, true); _e.copy(o.matrixWorld).invert();
  o.traverse(c => { const m = c as THREE.Mesh; if (!m.isMesh || !m.geometry || (m.material as THREE.Material)?.transparent) return; if (!m.geometry.boundingBox) m.geometry.computeBoundingBox();
    const bb = m.geometry.boundingBox!.clone().applyMatrix4(new THREE.Matrix4().multiplyMatrices(_e, m.matrixWorld)); b.union(bb); });
  if (b.isEmpty()) return null; const sx = b.max.x - b.min.x, sz = b.max.z - b.min.z, r = Math.min(cap, k * Math.max(sx, sz) / 2), h = Math.min(hMax, Math.max(0.5, b.max.y));
  return addSolidObj(o, r, h, name, (b.max.x + b.min.x) / 2, (b.max.z + b.min.z) / 2);
}
function refreshOne(s: Solid) { if (!s.o) return; s.o.updateWorldMatrix(true, false); const e = s.o.matrixWorld.elements; const sc = Math.hypot(e[4], e[5], e[6]) || 1; s.a.set(e[4], e[5], e[6]).divideScalar(sc); s.p.copy(s.off).applyMatrix4(s.o.matrixWorld); s.h = s.h0 * sc; (s as any).k = sc; }
export function refreshSolids() { for (const s of solids) if (s.o && s.r0 > 0) { const e = s.o.matrixWorld.elements; const sc = Math.hypot(e[4], e[5], e[6]) || 1; s.a.set(e[4], e[5], e[6]).divideScalar(sc); s.p.copy(s.off).applyMatrix4(s.o.matrixWorld); s.h = s.h0 * sc; (s as any).k = sc; } }
/** shrink (or drop) any solid that would crowd a protected point (portal, pad, orb, spawn, node): the point keeps clearance `pr` beyond the body radius */
export function protectSolids(pts: { p: THREE.Vector3; r: number }[], body = 0.45) { guard = pts; protectList(solids, pts, body); }
/** solids added after the guard is set (late builds) are trimmed on arrival */
function protectList(list: Solid[], pts: { p: THREE.Vector3; r: number }[], body = 0.45) {
  for (const s of list) { const k = s.o ? ((s as any).k ?? 1) : 1; s.r = s.o ? s.r0 * k : s.r; if (s.r <= 0) continue; for (const q of pts) { _d.copy(q.p).sub(s.p); const al = _d.dot(s.a); if (al < -1.5 || al > s.h + 1.5) continue;
      const dr = _r.copy(_d).addScaledVector(s.a, -al).length(), room = dr - q.r - body; if (room < s.r) { s.r = Math.max(0, room); } }
    if (s.r < 0.25) s.r = 0; if (s.o) s.r0 = s.r / k; }
}
/** push a body (radius rad) out of every solid and remove only the into-wall part of its velocity (slide along) */
export function collide(pos: THREE.Vector3, vel: THREE.Vector3 | null, rad = 0.45): boolean {
  let hit = false;
  for (const s of solids) { const r = s.o ? s.r0 * ((s as any).k ?? 1) : s.r; if (r <= 0) continue; _d.copy(pos).sub(s.p); const al = _d.dot(s.a); if (al < -0.6 || al > s.h + 0.1) continue;
    _r.copy(_d).addScaledVector(s.a, -al); const dist = _r.length(), min = r + rad; if (dist >= min) continue;
    if (dist < 1e-4) { _r.set(1, 0, 0).addScaledVector(s.a, -s.a.x); if (_r.lengthSq() < 1e-6) _r.set(0, 0, 1); } _m.copy(_r).normalize();
    pos.addScaledVector(_m, min - dist); if (vel) { const vn = vel.dot(_m); if (vn < 0) vel.addScaledVector(_m, -vn); } hit = true; }
  return hit;
}
/** test hook: a plain snapshot */
export function solidList() { return solids.map(s => ({ name: s.name, p: s.p.toArray(), a: s.a.toArray(), r: s.o ? s.r0 * ((s as any).k ?? 1) : s.r, h: s.h })); }
