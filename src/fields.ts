import * as THREE from 'three';
import type { ZoneDef, CurrentDef } from './worlds';
import { shared } from './gfx';
// Gravity zones and currents (M1b). Both are opt-in per world; worlds without them never touch this module's logic.
const V = THREE.Vector3;
interface Seg { a: THREE.Vector3; b: THREE.Vector3; t: THREE.Vector3; len: number; cur: CurrentDef }
export class Fields {
  zones: { def: ZoneDef; c: THREE.Vector3; up: THREE.Vector3 }[] = []; segs: Seg[] = [];
  private tmp = new V(); private cp = new V();
  constructor(zones: ZoneDef[] = [], currents: CurrentDef[] = [], parent?: THREE.Object3D, low = false) {
    for (const z of zones) this.zones.push({ def: z, c: new V(...z.c), up: new V(...z.dir).normalize().negate() });
    for (const cur of currents) for (let i = 0; i + 1 < cur.pts.length; i++) {
      const a = new V(...cur.pts[i]), b = new V(...cur.pts[i + 1]), t = b.clone().sub(a); const len = t.length(); t.divideScalar(len || 1); this.segs.push({ a, b, t, len, cur });
    }
    if (parent && this.segs.length) parent.add(this.motes(low));
  }
  get any() { return this.zones.length > 0 || this.segs.length > 0; }
  /** gravity zone containing p (last listed wins); writes the zone's up */
  zoneUp(p: THREE.Vector3, out: THREE.Vector3): boolean {
    let hit = false;
    for (const z of this.zones) { const d = this.tmp.copy(p).sub(z.c); const h = z.def.half;
      const inside = h ? Math.abs(d.x) <= h[0] && Math.abs(d.y) <= h[1] && Math.abs(d.z) <= h[2] : d.length() <= (z.def.r ?? 0);
      if (inside) { out.copy(z.up); hit = true; } }
    return hit;
  }
  /** strongest current at p: returns its flow direction, strength k (0..1, fades to the edge), speed, lift and the
   *  closest point on its centre line */
  currentAt(p: THREE.Vector3, dir: THREE.Vector3, centre: THREE.Vector3): { k: number; speed: number; lift: number } | null {
    let best: Seg | null = null, bk = 0;
    for (const s of this.segs) { const u = THREE.MathUtils.clamp(this.tmp.copy(p).sub(s.a).dot(s.t), 0, s.len); this.cp.copy(s.a).addScaledVector(s.t, u);
      const d = this.cp.distanceTo(p); if (d >= s.cur.r) continue; const k = 1 - THREE.MathUtils.smoothstep(d, s.cur.r * 0.55, s.cur.r);
      if (k > bk) { bk = k; best = s; centre.copy(this.cp); } }
    if (!best) return null; dir.copy(best.t); return { k: bk, speed: best.cur.speed, lift: best.cur.lift ?? 0.8 };
  }
  /** streaming motes along every current segment (GPU animated, one draw call) */
  private motes(low: boolean): THREE.Points {
    const A: number[] = [], B: number[] = [], P: number[] = [], C: number[] = []; const col = new THREE.Color();
    for (const s of this.segs) { const n = Math.max(6, Math.round(s.len * s.cur.r * (low ? 0.35 : 0.8))); col.setHex(s.cur.color ?? 0x9ff0ff);
      for (let i = 0; i < n; i++) { const o = new V().randomDirection().multiplyScalar(Math.sqrt(Math.random()) * s.cur.r * 0.8);
        A.push(s.a.x + o.x, s.a.y + o.y, s.a.z + o.z); B.push(s.b.x + o.x, s.b.y + o.y, s.b.z + o.z); P.push(Math.random(), s.cur.speed / Math.max(1, s.len)); C.push(col.r, col.g, col.b); } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(A, 3)); g.setAttribute('aB', new THREE.Float32BufferAttribute(B, 3));
    g.setAttribute('aP', new THREE.Float32BufferAttribute(P, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(C, 3));
    const m = new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec3 aB; attribute vec2 aP; attribute vec3 color; uniform float uTime; varying vec3 vC; varying float vA;
        void main(){ float f = fract(aP.x + uTime * aP.y); vec3 p = mix(position, aB, f); vA = smoothstep(0.0, 0.15, f) * smoothstep(1.0, 0.8, f); vC = color;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = 9.0 * 40.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ float r = length(gl_PointCoord - 0.5); if (r > 0.5) discard; float a = smoothstep(0.5, 0.0, r); gl_FragColor = vec4(vC * a * a * vA * 0.8, a * vA);\n#include <colorspace_fragment>\n }` });
    const pts = new THREE.Points(g, m); pts.frustumCulled = false; return pts;
  }
}
