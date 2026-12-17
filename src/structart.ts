/* NB40: shared craft helpers for world structures (torii, lanterns, braziers, shrines, pillars...):
 * - living flames (three crossed layers: white-gold core, amber tongue, crimson flicker) in ONE merged additive mesh per owner,
 *   animated on the GPU from shared.uTime (no per-frame CPU work);
 * - rising ember sparks (GPU points, High/Medium only);
 * - emissive parts (lantern windows, glyph inlays, pyramidion caps) split out of a toon body into one unlit bloom mesh;
 * - small geometry helpers (curved, upturned beams; tapered posts; twisted rope; shide paper).
 * Tiering: lite() is true on Low (every phone), which drops decorative sub-parts, uses fewer flame planes/layers and no sparks. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { GQ, shared, glow, toon } from './gfx';


export const lite = () => GQ.level === 'low';
/** mark a painted part as emissive (it renders unlit and blooms) */
export const em = (g: THREE.BufferGeometry) => { g.userData.em = true; return g; };
/** a curved beam (kasagi / shimaki style): x-segmented box whose ends sweep up by lift (sori), slightly deeper at the tips */
export function curvedBeam(len: number, h: number, d: number, lift: number, segs = 16, pow = 2.2) {
  const g = new THREE.BoxGeometry(len, h, d, segs, 1, 1); const q = g.attributes.position;
  for (let i = 0; i < q.count; i++) { const x = q.getX(i), t = Math.min(1, Math.abs(x) / (len / 2)), up = lift * Math.pow(t, pow);
    q.setY(i, q.getY(i) + up + (q.getY(i) > 0 ? 0.25 * h * t * t : 0)); q.setZ(i, q.getZ(i) * (1 + 0.12 * t * t)); }
  g.computeVertexNormals(); return g;
}
/** a twisted straw rope (shimenawa) hanging between a and b with a sag: two interleaved tubes */
export function rope(a: THREE.Vector3, b: THREE.Vector3, sag: number, r: number, segs = 20): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = []; const dir = b.clone().sub(a), L = dir.length();
  for (const ph of [0, Math.PI]) { const pts: THREE.Vector3[] = [];
    for (let i = 0; i <= segs; i++) { const t = i / segs, p = a.clone().lerp(b, t); p.y -= sag * 4 * t * (1 - t); const w = (0.5 + 0.5 * Math.sin(Math.PI * t)) * r * 0.55; const tw = t * L * 9 + ph;
      p.y += Math.sin(tw) * w; p.z += Math.cos(tw) * w; pts.push(p); }
    out.push(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), segs * 2, r * (0.65 + 0.35 * Math.cos(0)), 5)); }
  return out;
}
/** a strip of shide (zigzag paper) hanging from p, facing +z */
export function shide(p: THREE.Vector3, s = 1): THREE.BufferGeometry[] {
  const out: THREE.BufferGeometry[] = []; for (let k = 0; k < 4; k++) out.push(new THREE.BoxGeometry(0.075 * s, 0.11 * s, 0.012).translate(p.x + (k % 2 ? 0.035 : -0.035) * s, p.y - 0.06 * s - k * 0.1 * s, p.z));
  return out;
}

/* ---------------- flames ---------------- */
const FV = 'attribute vec3 aSeed; uniform float uTime; varying vec2 vUv; varying vec3 vS;\n' +
  'void main(){ vUv = uv; vS = aSeed; vec3 up = normalize(normal); vec3 t1 = normalize(cross(up, abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); vec3 t2 = cross(up, t1);\n' +
  ' float h = aSeed.z, y = uv.y, t = uTime * (1.7 + 0.35 * aSeed.y) + aSeed.x * 6.2831;\n' +
  ' vec3 p = position + t1 * (sin(t * 1.9 + y * 2.6) * 0.07 * h * y * y) + t2 * (cos(t * 1.4 + y * 2.1) * 0.05 * h * y * y) + up * ((sin(t * 4.3) * 0.5 + sin(t * 7.1 + 1.3) * 0.5) * 0.07 * h * y);\n' +
  ' gl_Position = projectionMatrix * modelViewMatrix * vec4(p, 1.0); }';
const FF = 'uniform float uTime; varying vec2 vUv; varying vec3 vS;\n' +
  'float hs(vec2 p){ return fract(sin(dot(p, vec2(127.1, 311.7))) * 43758.5453); }\n' +
  'float ns(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(hs(i), hs(i + vec2(1.0, 0.0)), f.x), mix(hs(i + vec2(0.0, 1.0)), hs(i + vec2(1.0, 1.0)), f.x), f.y); }\n' +
  'void main(){ float y = vUv.y, L = vS.y, t = uTime * (1.5 + 0.3 * L) + vS.x * 17.0;\n' +
  ' float n = ns(vec2(vUv.x * 3.0 + vS.x * 5.0, y * 3.5 - t * 2.4)), n2 = ns(vec2(vUv.x * 7.0 - vS.x, y * 8.0 - t * 4.0));\n' +
  ' float x = abs((vUv.x - 0.5) * 2.0 + (n - 0.5) * 0.55 * y);\n' +
  ' float w = pow(max(0.0, 1.0 - y), 0.75) * smoothstep(0.0, 0.16, y) * (0.92 + 0.12 * sin(t * 3.3));\n' +
  ' float a = smoothstep(w, w * 0.3, x) * smoothstep(1.0, 0.5 + 0.3 * n2, y + 0.15 * (n - 0.5));\n' +
  ' vec3 core = vec3(1.0, 0.96, 0.8), mid = vec3(1.0, 0.6, 0.18), outer = vec3(0.92, 0.2, 0.08);\n' +
  ' vec3 c = L < 0.5 ? mix(core, mid, y * 0.9) : L < 1.5 ? mix(mid, outer, y) : mix(outer, vec3(0.45, 0.06, 0.04), y);\n' +
  ' float k = (L < 0.5 ? 1.15 : L < 1.5 ? 0.85 : 0.6) * (0.85 + 0.25 * n2);\n' +
  ' if (a * k < 0.01) discard; gl_FragColor = vec4(c * a * k, 1.0); }';
let flameMat: THREE.ShaderMaterial | null = null;
export function flameMaterial() {
  if (!flameMat) flameMat = new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime }, vertexShader: FV, fragmentShader: FF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false });
  return flameMat;
}
/** one flame at (x, y, z): h tall, w wide; three layers (outer crimson, amber tongue, white-gold core) of crossed planes; local up is +y */
export function flame(x: number, y: number, z: number, h: number, w: number, seed: number): THREE.BufferGeometry[] {
  const lo = lite(), out: THREE.BufferGeometry[] = []; const planes = lo ? 2 : 3, layers = lo ? [1, 0] : [2, 1, 0];
  for (const L of layers) { const sh = L === 2 ? 1.0 : L === 1 ? 0.82 : 0.55, sw = L === 2 ? 1.0 : L === 1 ? 0.7 : 0.42;
    for (let k = 0; k < planes; k++) { const g = new THREE.PlaneGeometry(w * sw, h * sh, 1, lo ? 3 : 5).translate(0, h * sh / 2, 0).rotateY(k * Math.PI / planes + seed);
      g.translate(x, y, z); const n = g.attributes.position.count, nn = new Float32Array(n * 3), sd = new Float32Array(n * 3);
      for (let i = 0; i < n; i++) { nn[i * 3 + 1] = 1; sd[i * 3] = seed + k * 0.13; sd[i * 3 + 1] = L; sd[i * 3 + 2] = h * sh; }
      g.setAttribute('normal', new THREE.BufferAttribute(nn, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 3)); out.push(g); } }
  return out;
}
export function flameMesh(parts: THREE.BufferGeometry[], name = 'structFlame'): THREE.Mesh | null {
  if (!parts.length) return null; const m = new THREE.Mesh(mergeGeometries(parts)!, flameMaterial()); parts.forEach(g => g.dispose());
  m.name = name; m.userData.noGround = true; m.raycast = () => {}; m.frustumCulled = true; m.renderOrder = 3; return m; /* not on the bloom layer: additive fire already reads hot, bloom on top blew it out */
}

/* ---------------- ember sparks ---------------- */
const SV = 'attribute vec3 aSeed; uniform float uTime; uniform float uPx; varying float vA;\n' +
  'void main(){ vec3 up = normalize(normal); vec3 t1 = normalize(cross(up, abs(up.y) < 0.9 ? vec3(0.0, 1.0, 0.0) : vec3(1.0, 0.0, 0.0))); vec3 t2 = cross(up, t1);\n' +
  ' float life = fract(uTime * aSeed.y + aSeed.x); float sw = aSeed.x * 40.0 + life * 5.0;\n' +
  ' vec3 p = position + up * (life * aSeed.z) + (t1 * sin(sw) + t2 * cos(sw * 0.8)) * (0.12 + 0.25 * life) * life;\n' +
  ' vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_Position = projectionMatrix * mv; vA = (1.0 - life) * smoothstep(0.0, 0.08, life);\n' +
  ' gl_PointSize = min(7.0, (0.035 + 0.045 * (1.0 - life)) * uPx / max(0.5, -mv.z)); }';
const SF = 'varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = dot(d, d); if (r > 0.25) discard; float a = vA * (1.0 - r * 4.0);\n' +
  ' gl_FragColor = vec4(mix(vec3(1.0, 0.35, 0.08), vec3(1.0, 0.85, 0.45), a) * a, 1.0); }';
let sparkMat: THREE.ShaderMaterial | null = null;
/** n sparks rising from (x, y, z) up to h; local up +y */
export function sparks(x: number, y: number, z: number, h: number, n: number, seed: number) {
  if (lite()) return null; const pos = new Float32Array(n * 3), nor = new Float32Array(n * 3), sd = new Float32Array(n * 3);
  for (let i = 0; i < n; i++) { const a = (seed + i) * 2.399, r = 0.18 * ((i * 0.618) % 1); pos.set([x + Math.cos(a) * r, y, z + Math.sin(a) * r], i * 3); nor.set([0, 1, 0], i * 3); sd.set([((seed * 0.37 + i * 0.6180339) % 1), 0.22 + 0.2 * ((i * 0.37) % 1), h * (0.7 + 0.5 * ((i * 0.71) % 1))], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.BufferAttribute(nor, 3)); g.setAttribute('aSeed', new THREE.BufferAttribute(sd, 3));
  return g;
}
export function sparkPoints(parts: (THREE.BufferGeometry | null)[], name = 'structSparks'): THREE.Points | null {
  const P = parts.filter(Boolean) as THREE.BufferGeometry[]; if (!P.length) return null;
  if (!sparkMat) sparkMat = new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime, uPx: { value: 640 * Math.min(2, typeof devicePixelRatio === 'number' ? devicePixelRatio : 1) } }, vertexShader: SV, fragmentShader: SF, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false });
  const m = new THREE.Points(mergeGeometries(P)!, sparkMat); P.forEach(g => g.dispose()); m.name = name; m.userData.noGround = true; m.raycast = () => {}; m.frustumCulled = false; m.renderOrder = 3; return m;
}

/* ---------------- bodies ---------------- */
const emMat = () => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false });
/** split painted parts into the toon body (one draw) plus an unlit emissive child (one draw, blooms), and attach flames/sparks given as tagged parts */
export function craftBody(P: THREE.BufferGeometry[], flat = false): THREE.Mesh {
  const solid = P.filter(g => !g.userData.em && !g.userData.fl && !g.userData.sp), lit = P.filter(g => g.userData.em), fl = P.filter(g => g.userData.fl), sp = P.filter(g => g.userData.sp);
  const m = new THREE.Mesh(mergeGeometries(solid)!, toon(0xffffff, flat, { vertexColors: true })); solid.forEach(g => g.dispose());
  if (lit.length) { const e = new THREE.Mesh(mergeGeometries(lit)!, emMat()); lit.forEach(g => g.dispose()); e.name = 'structGlow'; e.userData.noGround = true; e.raycast = () => {}; glow(e, false); m.add(e); }
  const f = flameMesh(fl); if (f) m.add(f); const s = sparkPoints(sp); if (s) m.add(s);
  return m;
}
/** tag helpers for craftBody */
export const fl = (G: THREE.BufferGeometry[]) => { G.forEach(g => g.userData.fl = true); return G; };
export const sp = (g: THREE.BufferGeometry | null) => { if (g) g.userData.sp = true; return g; };
/** a paint helper that keeps a hex but nudges it lighter/darker (for carved trim contrast) */
export const shadeHex = (hex: number, k: number) => { const c = new THREE.Color(hex); if (k > 0) c.lerp(new THREE.Color(0xffffff), k); else c.multiplyScalar(1 + k); return c.getHex(); };

