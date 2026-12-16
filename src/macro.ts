import * as THREE from 'three';
// Macro planets (M1b): big terrain spheres streamed as cube-sphere chunks with 3 LODs, horizon + frustum culling,
// a per-frame build budget and an LRU geometry cache. The collision height (height()) is the same function the
// chunks are built from, so what you see is what you stand on.
const V = THREE.Vector3;
const hash = (x: number, y: number, z: number, s: number) => { let h = Math.imul(x, 374761393) + Math.imul(y, 668265263) + Math.imul(z, 2147483647) + Math.imul(s, 1274126177); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296; };
function vnoise(x: number, y: number, z: number, s: number) {
  const ix = Math.floor(x), iy = Math.floor(y), iz = Math.floor(z); let fx = x - ix, fy = y - iy, fz = z - iz;
  fx = fx * fx * (3 - 2 * fx); fy = fy * fy * (3 - 2 * fy); fz = fz * fz * (3 - 2 * fz);
  const l = (a: number, b: number, t: number) => a + (b - a) * t;
  return l(l(l(hash(ix, iy, iz, s), hash(ix + 1, iy, iz, s), fx), l(hash(ix, iy + 1, iz, s), hash(ix + 1, iy + 1, iz, s), fx), fy),
           l(l(hash(ix, iy, iz + 1, s), hash(ix + 1, iy, iz + 1, s), fx), l(hash(ix, iy + 1, iz + 1, s), hash(ix + 1, iy + 1, iz + 1, s), fx), fy), fz);
}
export interface MacroOpts { R: number; amp: number; seed: number; color: number; low: boolean; flats?: { dir: [number, number, number]; r: number }[] }
const FACES: [THREE.Vector3, THREE.Vector3, THREE.Vector3][] = [
  [new V(1, 0, 0), new V(0, 0, -1), new V(0, 1, 0)], [new V(-1, 0, 0), new V(0, 0, 1), new V(0, 1, 0)],
  [new V(0, 1, 0), new V(1, 0, 0), new V(0, 0, -1)], [new V(0, -1, 0), new V(1, 0, 0), new V(0, 0, 1)],
  [new V(0, 0, 1), new V(1, 0, 0), new V(0, 1, 0)], [new V(0, 0, -1), new V(-1, 0, 0), new V(0, 1, 0)]];
interface Chunk { f: number; i: number; j: number; dir: THREE.Vector3; ang: number; mesh: THREE.Mesh; lod: number; want: number }
export class MacroTerrain {
  group = new THREE.Group(); chunks: Chunk[] = []; N: number; res: number[];
  private cache = new Map<string, THREE.BufferGeometry>(); private cap: number; private freq: number;
  stats = { visible: 0, built: 0, cached: 0, calls: 0 };
  private flats: { d: THREE.Vector3; c0: number; c1: number }[] = [];
  private base: THREE.Color; private cool: THREE.Color; private warm: THREE.Color; private wet: THREE.Color;
  constructor(public o: MacroOpts, public mat: THREE.Material) {
    this.N = o.R < 100 ? 4 : o.low ? 6 : 8; // chunk density follows size (a 52 m planet needs 96 chunks, not 384)
    this.flats = (o.flats ?? []).map(f => ({ d: new V(...f.dir).normalize(), c0: Math.cos(f.r), c1: Math.cos(f.r * 1.6) })); this.res = o.low ? [20, 10, 5] : [32, 16, 8]; this.cap = o.low ? 150 : 260; this.freq = 1 / 38;
    this.base = new THREE.Color(o.color); this.warm = this.base.clone().offsetHSL(0.03, 0.05, 0.1); this.cool = this.base.clone().offsetHSL(-0.04, -0.05, -0.1); this.wet = new THREE.Color(0x2f7fae);
    const span = 2 / this.N;
    for (let f = 0; f < 6; f++) for (let i = 0; i < this.N; i++) for (let j = 0; j < this.N; j++) {
      const [n, u, v] = FACES[f]; const uc = -1 + (i + 0.5) * span, vc = -1 + (j + 0.5) * span;
      const dir = n.clone().addScaledVector(u, uc).addScaledVector(v, vc).normalize();
      const corner = n.clone().addScaledVector(u, uc + span / 2).addScaledVector(v, vc + span / 2).normalize();
      const mesh = new THREE.Mesh(undefined, mat); mesh.visible = false; mesh.layers.enable(2); mesh.raycast = () => {}; mesh.receiveShadow = true; /* NB37 */ this.group.add(mesh);
      this.chunks.push({ f, i, j, dir, ang: Math.acos(Math.min(1, dir.dot(corner))), mesh, lod: -1, want: -1 });
    }
  }
  /** terrain height above R along a unit direction (fixed octaves: identical on every quality tier) */
  height(d: THREE.Vector3): number {
    const R = this.o.R, s = this.o.seed; let x = d.x * R * this.freq, y = d.y * R * this.freq, z = d.z * R * this.freq, a = 0.5, h = 0, w = 0;
    for (let k = 0; k < 4; k++) { h += a * vnoise(x, y, z, s + k); w += a; x *= 2.03; y *= 2.03; z *= 2.03; a *= 0.5; }
    const t = h / w; let m = 1; for (const f of this.flats) { const k = d.dot(f.d); if (k > f.c1) m = Math.min(m, 1 - THREE.MathUtils.smoothstep(k, f.c1, f.c0)); } // clearings: the ground eases flat
    return this.o.amp * (t * 2 - 1) * (0.6 + 0.4 * t) * m;
  }
  private nt1 = new V(); private nt2 = new V(); private nd = new V(); private np0 = new V(); private np1 = new V(); private np2 = new V();
  /** M17: the true terrain normal at unit direction d (height h already known): a fixed 0.5 m finite difference on the sphere itself,
   *  so two chunks that share an edge (or a cube-face border, or a skirt) always agree exactly */
  normalAt(d: THREE.Vector3, h: number, out: THREE.Vector3) {
    const R = this.o.R, e = 0.5 / R, t1 = this.nt1, t2 = this.nt2;
    t1.set(0, 1, 0).cross(d); if (t1.lengthSq() < 1e-6) t1.set(1, 0, 0).cross(d); t1.normalize(); t2.crossVectors(d, t1);
    const p0 = this.np0.copy(d).multiplyScalar(R + h);
    const d1 = this.nd.copy(d).addScaledVector(t1, e).normalize(); const p1 = this.np1.copy(d1).multiplyScalar(R + this.height(d1));
    const d2 = this.nd.copy(d).addScaledVector(t2, e).normalize(); const p2 = this.np2.copy(d2).multiplyScalar(R + this.height(d2));
    out.crossVectors(p1.sub(p0), p2.sub(p0)).normalize(); if (out.dot(d) < 0) out.negate(); return out;
  }
  private build(c: Chunk, lod: number): THREE.BufferGeometry {
    const key = `${c.f}:${c.i}:${c.j}:${lod}`; const hit = this.cache.get(key); if (hit) { this.cache.delete(key); this.cache.set(key, hit); return hit; }
    const n = this.res[lod], span = 2 / this.N, [F, U, Vv] = FACES[c.f]; const R = this.o.R, amp = this.o.amp;
    const P: number[] = [], C: number[] = [], I: number[] = [], Nn: number[] = []; const d = new V(), col = new THREE.Color(), nn = new V();
    const u0 = -1 + c.i * span, v0 = -1 + c.j * span;
    const vert = (a: number, b: number, drop: number) => { d.copy(F).addScaledVector(U, u0 + a * span).addScaledVector(Vv, v0 + b * span).normalize(); const h = this.height(d); const r = R + h - drop;
      P.push(d.x * r, d.y * r, d.z * r); this.normalAt(d, h, nn); Nn.push(nn.x, nn.y, nn.z); const t = (h / amp) * 0.5 + 0.5; col.copy(this.cool).lerp(this.warm, THREE.MathUtils.smoothstep(t, 0.25, 0.85)); if (t < 0.3) col.lerp(this.wet, THREE.MathUtils.smoothstep(0.3 - t, 0, 0.12) * 0.8);
      C.push(col.r, col.g, col.b); };
    for (let b = 0; b <= n; b++) for (let a = 0; a <= n; a++) vert(a / n, b / n, 0);
    const row = n + 1; for (let b = 0; b < n; b++) for (let a = 0; a < n; a++) { const k = b * row + a; I.push(k, k + 1, k + row, k + 1, k + row + 1, k + row); }
    // skirts: a lowered copy of each edge so neighbouring LODs never show cracks
    const sk = amp * 0.5 + 1, edges: [number, number][][] = [[], [], [], []];
    for (let t = 0; t <= n; t++) { edges[0].push([t, 0]); edges[1].push([n, t]); edges[2].push([n - t, n]); edges[3].push([0, n - t]); }
    for (const e of edges) { const s0 = P.length / 3; for (const [a, b] of e) vert(a / n, b / n, sk);
      for (let t = 0; t < e.length - 1; t++) { const k0 = e[t][1] * row + e[t][0], k1 = e[t + 1][1] * row + e[t + 1][0]; I.push(k0, s0 + t, k1, k1, s0 + t, s0 + t + 1); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3)); g.setIndex(I);
    /* M17: analytic surface normals (same function on every chunk, LOD and skirt), so chunk and cube-face borders no longer show a crease */
    g.setAttribute('normal', new THREE.Float32BufferAttribute(Nn, 3)); g.computeBoundingSphere(); this.stats.built++;
    this.cache.set(key, g); if (this.cache.size > this.cap) for (const [k, old] of this.cache) { if (this.cache.size <= this.cap) break; if (!this.inUse(old)) { old.dispose(); this.cache.delete(k); } }
    return g;
  }
  private inUse(g: THREE.BufferGeometry) { return this.chunks.some(c => c.mesh.geometry === g); }
  /** choose visible chunks + LODs for a camera (world position, planet centre) and build within a time budget */
  update(cam: THREE.Vector3, centre: THREE.Vector3, budgetMs?: number) {
    const rel = cam.clone().sub(centre); const dist = Math.max(rel.length(), this.o.R * 0.5), cd = rel.clone().divideScalar(rel.length() || 1);
    const Rm = this.o.R - this.o.amp, horizon = Math.acos(Math.min(1, Rm / Math.max(dist, Rm + 0.01))) + Math.acos(Math.min(1, Rm / (this.o.R + this.o.amp)));
    const alt = Math.max(1, dist - this.o.R), todo: { c: Chunk; lod: number; d: number }[] = []; let vis = 0;
    for (const c of this.chunks) {
      const ang = Math.acos(THREE.MathUtils.clamp(c.dir.dot(cd), -1, 1)); const visible = ang - c.ang <= horizon;
      if (!visible) { c.mesh.visible = false; c.want = -1; continue; }
      const arc = Math.max(0, ang - c.ang) * this.o.R, dd = Math.hypot(arc, alt), size = c.ang * 2 * this.o.R;
      const lod = dd < size * 1.2 ? 0 : dd < size * 3 ? 1 : 2; c.want = lod; vis++;
      if (c.lod !== lod) todo.push({ c, lod, d: dd });
      if (c.lod >= 0) c.mesh.visible = true;
    }
    todo.sort((a, b) => a.d - b.d); const t0 = performance.now(), budget = budgetMs ?? (this.o.low ? 2.5 : 4);
    for (const t of todo) { if (t.c.lod >= 0 && performance.now() - t0 > budget) break; // missing chunks always get at least their coarse LOD
      const lod = t.c.lod < 0 && performance.now() - t0 > budget ? 2 : t.lod; t.c.mesh.geometry = this.build(t.c, lod); t.c.lod = lod; t.c.mesh.visible = true; }
    this.stats.visible = vis; this.stats.cached = this.cache.size; this.stats.calls = this.chunks.filter(c => c.mesh.visible).length;
  }
  dispose() { for (const g of this.cache.values()) g.dispose(); this.cache.clear(); }
}
