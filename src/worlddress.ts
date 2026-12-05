/* M9j per-world dressing: small merged set pieces (one draw per world) placed clear of everything already built */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { toon } from './gfx';
import type { Planet } from './planets';
const V = THREE.Vector3;
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.6 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); g.rotateY(seed); return g; };
type Recipe = (k: number) => THREE.BufferGeometry[];
/** a stacked cairn of three to five flat stones with a moss cap */
const cairn: Recipe = k => { const P: THREE.BufferGeometry[] = []; let y = 0; const n = 3 + (k % 3);
  for (let i = 0; i < n; i++) { const r = 0.42 - i * 0.07, h = r * 0.55; P.push(part(rock(r, k * 7 + i).translate(0.04 * Math.sin(i * 2 + k), y + h * 0.5, 0.04 * Math.cos(i * 3 + k)), i % 2 ? 0x8a8f98 : 0x9aa0a8)); y += h * 0.85; }
  P.push(part(new THREE.SphereGeometry(0.12, 6, 4).scale(1, 0.5, 1).translate(0, y, 0), 0x5f8a4a)); return P; };
/** a fern clump with a mossy boulder (Mossmere) */
const fern: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  for (let i = 0; i < 6; i++) { const f = new THREE.ConeGeometry(0.12, 1.1, 4).scale(1, 1, 0.3).translate(0, 0.5, 0).rotateZ(0.55 + 0.1 * (i % 3)).rotateY(i * 1.05 + k); P.push(part(f, i % 2 ? 0x3f8f4e : 0x4f9a5a)); }
  if (k % 2 === 0) { P.push(part(rock(0.5, k).translate(0.7, 0.18, 0.2), 0x6a7a70), part(new THREE.SphereGeometry(0.42, 8, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1.1, 0.45, 1).translate(0.7, 0.32, 0.2), 0x4f8a4a)); }
  return P; };
/** a broken column drum and a fallen capital (the Gate Court) */
const ruin: Recipe = k => { const P: THREE.BufferGeometry[] = [];
  P.push(part(new THREE.CylinderGeometry(0.32, 0.34, 0.6 + (k % 3) * 0.35, 8).translate(0, 0.3 + (k % 3) * 0.17, 0), 0xa8a294), part(new THREE.BoxGeometry(0.8, 0.14, 0.8).translate(0, 0.07, 0), 0x8a8478));
  P.push(part(new THREE.BoxGeometry(0.5, 0.18, 0.5).rotateY(0.5).rotateZ(0.3).translate(0.75, 0.12, 0.3), 0xa8a294), part(new THREE.SphereGeometry(0.16, 6, 4).scale(1.2, 0.5, 1).translate(-0.35, 0.05, 0.4), 0x5f8a4a)); return P; };
const RECIPES: Record<string, { planet: number; n: number; r: Recipe; scale: number; torusB?: number }[]> = {
  waystone: [{ planet: 0, n: 10, r: cairn, scale: 2.0, torusB: 0.5 }],
  mossmere: [{ planet: 0, n: 12, r: fern, scale: 2.0 }],
  beyond: [{ planet: 0, n: 9, r: ruin, scale: 2.2 }],
};
export function dressWorld(id: string, planets: Planet[], wg: THREE.Group): THREE.Mesh | null {
  const list = RECIPES[id]; if (!list) return null; const G: THREE.BufferGeometry[] = [], dm = new THREE.Object3D();
  wg.updateMatrixWorld(true); const busy: THREE.Vector3[] = []; for (const o of wg.children) busy.push(o.getWorldPosition(new V()));
  for (const rc of list) { const pl = planets[rc.planet]; if (!pl) continue; let placed = 0;
    for (let k = 0; k < rc.n * 4 && placed < rc.n; k++) { let s;
      if (pl.def.shape === 'torus') s = pl.spot({ a: k * 2.399, b: Math.PI / 2 + (k % 2 ? 1 : -1) * (rc.torusB ?? 0.5) });
      else { const z = 0.97 - ((k * 0.618) % 1) * 1.94, rr = Math.sqrt(1 - z * z), a = k * 2.399; s = pl.spot({ dir: [Math.cos(a) * rr, z, Math.sin(a) * rr] }); }
      if (!s || busy.some(b => b.distanceTo(s.p) < 3.2)) continue;
      dm.position.copy(s.p).addScaledVector(s.n, -0.06); dm.quaternion.setFromUnitVectors(new V(0, 1, 0), s.n); dm.rotateY(k * 1.7); dm.scale.setScalar(rc.scale); dm.updateMatrix();
      for (const g of rc.r(k)) G.push(g.applyMatrix4(dm.matrix)); busy.push(s.p.clone()); placed++; } }
  if (!G.length) return null; const m = new THREE.Mesh(mergeGeometries(G)!, toon(0xffffff, true, { vertexColors: true })); G.forEach(g => g.dispose());
  m.userData.noGround = true; m.name = 'worldDressing'; m.raycast = () => {}; wg.add(m); return m;
}
