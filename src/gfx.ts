import * as THREE from 'three';
import { IS_IOS } from './platform';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// TobyVerse graphics layer: quality, sky domes, selective bloom, atmospheres, planet shading, particles,
// blob shadows, outlines and hub ambience. Everything here is visual only (no gameplay state).

export type Quality = 'auto' | 'high' | 'low';
export const GQ = { level: 'high' as 'high' | 'low', setting: 'auto' as Quality };
export const BLOOM = 1, OCC = 2;
export const shared = { uTime: { value: 0 } };
const V = THREE.Vector3;

/** Taboshi green, sampled from the official TABOSHI leaf token art (most common leaf-face pixel). See the plan Page. */
export const TABOSHI = 0x2d8b36, TABOSHI_L = 0x36d654, TABOSHI_D = 0x1b5e22, TABOSHI_DEEP = 0x045304, TABOSHI_PALE = 0xbfe8c3;

export function glow(o: THREE.Object3D, deep = true) { if (deep) o.traverse(c => c.layers.enable(BLOOM)); else o.layers.enable(BLOOM); return o; }
export function glowBright(o: THREE.Object3D, min = 0.35) {
  o.traverse(c => { const m = (c as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (!m || Array.isArray(m) || !m.color) return; const col = m.color; if (Math.max(col.r, col.g, col.b) >= min && (col.r + col.g + col.b) > min * 1.4) c.layers.enable(BLOOM); });
}

// ---------------- noise (GLSL) ----------------
const NOISE = /* glsl */`
float gh(vec3 p){ p=fract(p*0.3183099+vec3(0.71,0.113,0.419)); p*=17.0; return fract(p.x*p.y*p.z*(p.x+p.y+p.z)); }
float gn(vec3 x){ vec3 i=floor(x), f=fract(x); f=f*f*(3.0-2.0*f);
  return mix(mix(mix(gh(i),gh(i+vec3(1,0,0)),f.x),mix(gh(i+vec3(0,1,0)),gh(i+vec3(1,1,0)),f.x),f.y),
             mix(mix(gh(i+vec3(0,0,1)),gh(i+vec3(1,0,1)),f.x),mix(gh(i+vec3(0,1,1)),gh(i+vec3(1,1,1)),f.x),f.y),f.z); }
`;

// ---------------- per-world look ----------------
interface Look { top: number; mid: number; bot: number; nebA: number; nebB: number; stars: number; atm: number; rim: number; sun: number; hemiSky: number; hemiGround: number; fog: number }
const LOOKS: Record<string, Look> = {
  hub:        { top: 0x0a2350, mid: 0x0b1a3a, bot: 0x1a1030, nebA: 0x2a6fb8, nebB: 0xc05a9a, stars: 1.0, atm: 0x7fd0ff, rim: 0x8fd8ff, sun: 0xfff0d6, hemiSky: 0xbfe9ff, hemiGround: 0x2a2050, fog: 0x0a1834 },
  pond:       { top: 0x0d1440, mid: 0x0a0c26, bot: 0x0a2430, nebA: 0x2f8f9a, nebB: 0x6a4fd0, stars: 1.0, atm: 0x6fe0d0, rim: 0x9ff0e0, sun: 0xfff2d0, hemiSky: 0xbff3ff, hemiGround: 0x1a2a48, fog: 0x0b1028 },
  sporegrove: { top: 0x1a0a3a, mid: 0x0d0a24, bot: 0x0a1a2a, nebA: 0x8a3fd0, nebB: 0x2fd0b0, stars: 0.9, atm: 0xc890ff, rim: 0xd0a0ff, sun: 0xf6e6ff, hemiSky: 0xd8c8ff, hemiGround: 0x20143a, fog: 0x100b26 },
  emberreach: { top: 0x2a0806, mid: 0x180604, bot: 0x3a1206, nebA: 0xd0461a, nebB: 0x7a1a3a, stars: 0.6, atm: 0xff8a3a, rim: 0xff9050, sun: 0xffc89a, hemiSky: 0xd8a088, hemiGround: 0x3a1408, fog: 0x1e0805 },
  rift:       { top: 0x24063a, mid: 0x12041c, bot: 0x061a24, nebA: 0xff2bd6, nebB: 0x2bf0ff, stars: 0.8, atm: 0xff5be0, rim: 0xff7be8, sun: 0xffe0f6, hemiSky: 0xffc8f0, hemiGround: 0x1a0828, fog: 0x14051f },
  beyond:     { top: 0x2a1a06, mid: 0x120a1c, bot: 0x0a1030, nebA: 0xffc24a, nebB: 0x6a5aff, stars: 1.2, atm: 0xffd86b, rim: 0xffe09a, sun: 0xfff4d8, hemiSky: 0xfff0c8, hemiGround: 0x241838, fog: 0x140c1e },
};
export const lookOf = (id: string) => LOOKS[id] ?? LOOKS.pond;
/** per-world colour grade: multiply tint, additive shadow lift, god-ray colour / strength, distant-silhouette colours */
interface Grade { tint: [number, number, number]; lift: [number, number, number]; ray: number; rayK: number; sil: number; silGlow: number }
const GRADES: Record<string, Grade> = {
  hub:        { tint: [0.99, 1.0, 1.02], lift: [0.004, 0.008, 0.016], ray: 0xfff0d0, rayK: 0.55, sil: 0x0a1630, silGlow: 0x5fd0ff },
  pond:       { tint: [0.95, 1.0, 1.02], lift: [0.0, 0.010, 0.016], ray: 0xd8fff4, rayK: 0.5, sil: 0x061424, silGlow: 0x5ff0d0 },
  sporegrove: { tint: [0.99, 0.95, 1.03], lift: [0.010, 0.004, 0.018], ray: 0xe8d0ff, rayK: 0.45, sil: 0x120a26, silGlow: 0xc070ff },
  emberreach: { tint: [1.04, 0.96, 0.88], lift: [0.018, 0.005, 0.0], ray: 0xffb070, rayK: 0.6, sil: 0x1a0604, silGlow: 0xff6a20 },
  rift:       { tint: [1.02, 0.94, 1.03], lift: [0.012, 0.0, 0.014], ray: 0xffb8f0, rayK: 0.4, sil: 0x16061e, silGlow: 0xff4be0 },
  beyond:     { tint: [1.03, 0.99, 0.92], lift: [0.012, 0.009, 0.004], ray: 0xffe8b0, rayK: 0.7, sil: 0x1a1020, silGlow: 0xffd070 },
};
export const gradeOf = (id: string) => GRADES[id] ?? GRADES.pond;

// ---------------- planet materials ----------------
export type Theme = 'hub' | 'pond' | 'spore' | 'ember';
const THEME_ID: Record<Theme, number> = { hub: 0, pond: 1, spore: 2, ember: 3 };
const TH_SHIMMER = '0.45';
export const rimColor = { value: new THREE.Color(0x8fd8ff) };
export function planetMaterial(theme: Theme): THREE.MeshLambertMaterial {
  const m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
  const hi = GQ.level === 'high' ? 1 : 0;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uRim = rimColor;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\nvarying vec3 vWP; uniform float uTime; uniform vec3 uRim;\n${NOISE}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        const int TH = ${THEME_ID[theme]};
        vec3 w = vWP;
        if (TH == 0 || TH == 1) { // water shimmer on the pond / garden
          float c = abs(sin(dot(w.xz, vec2(1.1, 0.7)) + uTime * 1.3) * sin(dot(w.yz, vec2(0.8, 1.3)) - uTime * 1.0) * sin(dot(w.xy, vec2(0.6, -0.9)) + uTime * 0.7));
          totalEmissiveRadiance += vec3(0.30, 0.70, 0.75) * pow(c, ${hi ? '5.0' : '7.0'}) * ${TH_SHIMMER};
          ${hi ? `{ // drifting caustic cells + slow ripple rings (water only reads on the bluer, low-lying vertex colours)
            float wet = smoothstep(0.05, 0.25, vColor.b - vColor.r);
            vec3 q = w * 0.55 + vec3(uTime * 0.12, -uTime * 0.08, uTime * 0.1);
            float ca = gn(q) * gn(q * 1.9 + 3.1); float cs = smoothstep(0.18, 0.32, ca) - smoothstep(0.32, 0.5, ca);
            float rg = pow(0.5 + 0.5 * sin(length(w.xz - vec2(3.0, -2.0)) * 1.6 - uTime * 1.8), 12.0) * gn(w * 0.3 + uTime * 0.05);
            totalEmissiveRadiance += vec3(0.35, 0.85, 0.9) * (cs * 0.22 + rg * 0.18) * wet * (TH == 0 ? 0.4 : 1.0);
          }` : ''}
        }
        if (TH == 2) { // mycelium bioluminescence: thin veins with slow travelling pulses
          float n = gn(w * 0.7) ${hi ? '+ 0.5 * gn(w * 1.9)' : ''};
          float vein = 1.0 - smoothstep(0.0, ${hi ? '0.03' : '0.04'}, abs(n - ${hi ? '0.75' : '0.5'}));
          float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 1.6 - length(w) * 0.35 + n * 6.0), 3.0);
          totalEmissiveRadiance += mix(vec3(0.2, 0.95, 0.85), vec3(0.75, 0.45, 1.0), gn(w * 0.07)) * vein * pulse * 0.55;
        }
        if (TH == 3) { // ember: lava cracks that breathe
          vec3 fl = vec3(sin(uTime * 0.11) * 0.6, uTime * 0.09, cos(uTime * 0.07) * 0.6); // slow lava drift
          float n = gn(w * 0.62 + fl) ${hi ? '+ 0.45 * gn(w * 1.7 - fl * 2.0)' : ''};
          float crack = 1.0 - smoothstep(0.0, ${hi ? '0.035' : '0.045'}, abs(n - ${hi ? '0.72' : '0.5'}));
          float breathe = 0.55 + 0.45 * sin(uTime * 1.7 + w.y * 0.4 + n * 5.0);
          vec3 hot = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.78, 0.25), pow(crack, 3.0) * breathe);
          totalEmissiveRadiance += hot * crack * breathe * 1.0 + vec3(0.25, 0.05, 0.0) * smoothstep(0.55, 0.9, n) * 0.25;
        }
      }`)
      .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(abs(dot(normal, normalize(vViewPosition))), 0.0, 1.0), 4.0); outgoingLight += uRim * fr * 0.16; }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'planet' + theme + hi;
  return m;
}

/** fade an atmosphere out as the camera gets close (it only reads from afar; never hazes the planet you stand on) */
export function fadeAtmosphere(a: THREE.Mesh, cam: THREE.Vector3) { const R = a.userData.r as number; const d = cam.distanceTo(a.position); (a.material as THREE.ShaderMaterial).uniforms.uS.value = (a.userData.s as number) * THREE.MathUtils.smoothstep(d, R + 9, R * 2 + 14); a.visible = d > R + 9; }
/** Fresnel atmosphere shell for sphere planets (additive, front faces only, so the camera never sits in haze). */
export function atmosphere(radius: number, color: number, strength = 1): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uS: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uS; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); float a = pow(f, 2.6) * uS; gl_FragColor = vec4(uC * a, a); \n#include <colorspace_fragment>\n }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 4), m); mesh.raycast = () => {}; mesh.renderOrder = 2; mesh.userData.s = strength; mesh.userData.r = radius; return mesh;
}

// ---------------- blob shadow ----------------
let blobTex: THREE.Texture | null = null; // shared; tagged keep
export function blobShadow(size = 1.6): THREE.Mesh {
  if (!blobTex) { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; const gr = g.createRadialGradient(32, 32, 2, 32, 32, 31); gr.addColorStop(0, 'rgba(0,0,0,.72)'); gr.addColorStop(0.3, 'rgba(0,0,0,.5)'); gr.addColorStop(0.62, 'rgba(0,0,0,.2)'); gr.addColorStop(0.85, 'rgba(0,0,0,.06)'); gr.addColorStop(1, 'rgba(0,0,0,0)'); g.fillStyle = gr; g.fillRect(0, 0, 64, 64); blobTex = new THREE.CanvasTexture(c); blobTex.userData.keep = true; }
  const m = new THREE.Mesh(new THREE.PlaneGeometry(size, size), new THREE.MeshBasicMaterial({ map: blobTex, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2, toneMapped: false }));
  m.geometry.rotateX(-Math.PI / 2); m.raycast = () => {}; m.renderOrder = 1; return m;
}
const Yv = new V(0, 1, 0);
export function placeBlob(m: THREE.Mesh, ground: THREE.Vector3, n: THREE.Vector3, height: number, base = 1) {
  const k = THREE.MathUtils.clamp(1 - height / 7, 0.15, 1);
  m.position.copy(ground).addScaledVector(n, 0.06); m.quaternion.setFromUnitVectors(Yv, n);
  m.scale.setScalar(base * (0.55 + 0.45 * k)); (m.material as THREE.MeshBasicMaterial).opacity = 0.85 * k;
}

// ---------------- toon outline (inverted hull; silhouette only) ----------------
export function outline(root: THREE.Object3D, width: number, color = 0x0b0d18, skip?: (o: THREE.Object3D) => boolean) {
  const mat = new THREE.ShaderMaterial({
    uniforms: { uW: { value: width }, uC: { value: new THREE.Color(color) } }, side: THREE.BackSide, toneMapped: false,
    vertexShader: `uniform float uW; void main(){ gl_Position = projectionMatrix * modelViewMatrix * vec4(position + normalize(normal) * uW, 1.0); }`,
    fragmentShader: `uniform vec3 uC; void main(){ gl_FragColor = vec4(uC, 1.0);\n#include <colorspace_fragment>\n }`,
  });
  const list: THREE.Mesh[] = [];
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull || (skip && skip(o))) return; const t = m.geometry.type; if (t === 'ExtrudeGeometry' || t === 'ShapeGeometry' || t === 'CircleGeometry' || t === 'PlaneGeometry' || t === 'TorusGeometry') return; list.push(m); });
  for (const m of list) { const h = new THREE.Mesh(m.geometry, mat); h.userData.hull = true; h.raycast = () => {}; m.add(h); }
  return mat;
}

// ---------------- particles ----------------
export interface Emit { p: THREE.Vector3; n?: THREE.Vector3; count: number; color: number | THREE.Color; speed?: number; spread?: number; life?: number; size?: number; grav?: number; drag?: number; ring?: boolean; dir?: THREE.Vector3; jitter?: number }
export class Particles {
  N: number; pos: Float32Array; col: Float32Array; siz: Float32Array; alp: Float32Array; vel: Float32Array; life: Float32Array; max: Float32Array; gv: Float32Array; drag: Float32Array; s0: Float32Array;
  geo = new THREE.BufferGeometry(); points: THREE.Points; next = 0; live = 0;
  constructor(N: number) {
    this.N = N; const f = (k: number) => new Float32Array(N * k);
    this.pos = f(3); this.col = f(3); this.siz = f(1); this.alp = f(1); this.vel = f(3); this.life = f(1); this.max = f(1); this.gv = f(3); this.drag = f(1); this.s0 = f(1);
    this.geo.setAttribute('position', new THREE.BufferAttribute(this.pos, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('color', new THREE.BufferAttribute(this.col, 3).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('size', new THREE.BufferAttribute(this.siz, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.setAttribute('alpha', new THREE.BufferAttribute(this.alp, 1).setUsage(THREE.DynamicDrawUsage));
    this.geo.boundingSphere = new THREE.Sphere(new V(), 1e5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute float size; attribute float alpha; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale;
        void main(){ vC = color; vA = alpha; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = size * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard; float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(vC * a * vA, a * vA);\n#include <colorspace_fragment>\n }`,
    });
    this.points = new THREE.Points(this.geo, mat); this.points.frustumCulled = false; this.points.renderOrder = 5;
    this.alp.fill(0);
  }
  emit(e: Emit) {
    const c = e.color instanceof THREE.Color ? e.color : _ec.set(e.color);
    const n = e.n ?? Yv, sp = e.speed ?? 3, spread = e.spread ?? 1, life = e.life ?? 0.7, size = e.size ?? 0.35, g = e.grav ?? 0, dr = e.drag ?? 2;
    const count = Math.max(1, Math.round(e.count * (GQ.level === 'high' ? 1 : 0.5))); this.points.visible = true;
    const t = _et, b = _eb, d = _ed;
    t.crossVectors(n, Math.abs(n.y) < 0.9 ? Yv : Xv).normalize(); b.crossVectors(n, t);
    for (let k = 0; k < count; k++) {
      const i = this.next; this.next = (this.next + 1) % this.N;
      if (e.ring) { const a = Math.random() * Math.PI * 2; d.copy(t).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).addScaledVector(n, (Math.random() - 0.3) * spread * 0.4); }
      else if (e.dir) { d.copy(e.dir).add(_er.randomDirection().multiplyScalar(spread * 0.5)); }
      else { d.randomDirection(); if (d.dot(n) < 0) d.addScaledVector(n, -2 * d.dot(n)); d.lerp(n, 1 - spread).normalize(); }
      const s = sp * (0.55 + Math.random() * 0.6);
      const j = e.jitter ?? 0.15;
      this.pos[i * 3] = e.p.x + (Math.random() - 0.5) * j; this.pos[i * 3 + 1] = e.p.y + (Math.random() - 0.5) * j; this.pos[i * 3 + 2] = e.p.z + (Math.random() - 0.5) * j;
      this.vel[i * 3] = d.x * s; this.vel[i * 3 + 1] = d.y * s; this.vel[i * 3 + 2] = d.z * s;
      this.gv[i * 3] = -n.x * g; this.gv[i * 3 + 1] = -n.y * g; this.gv[i * 3 + 2] = -n.z * g;
      const hue = 0.92 + Math.random() * 0.16;
      this.col[i * 3] = Math.min(1, c.r * hue); this.col[i * 3 + 1] = Math.min(1, c.g * hue); this.col[i * 3 + 2] = Math.min(1, c.b * hue);
      this.max[i] = this.life[i] = life * (0.7 + Math.random() * 0.6); this.s0[i] = size * (0.6 + Math.random() * 0.8); this.drag[i] = dr; this.alp[i] = 1; this.siz[i] = this.s0[i];
    }
  }
  update(dt: number) {
    let live = 0;
    for (let i = 0; i < this.N; i++) {
      if (this.life[i] <= 0) { if (this.alp[i] !== 0) { this.alp[i] = 0; } continue; }
      live++; this.life[i] -= dt; const k = Math.max(0, this.life[i] / this.max[i]); const dd = Math.exp(-this.drag[i] * dt);
      for (let a = 0; a < 3; a++) { const j = i * 3 + a; this.vel[j] = this.vel[j] * dd + this.gv[j] * dt; this.pos[j] += this.vel[j] * dt; }
      this.alp[i] = k < 0.3 ? k / 0.3 : 1; this.siz[i] = this.s0[i] * (0.4 + 0.6 * Math.sqrt(k));
      if (this.life[i] <= 0) this.alp[i] = 0;
    }
    // idle pool: no upload and no draw call (the last frame of a burst still uploads its zeroed alphas)
    const was = this.live; this.live = live; this.points.visible = live > 0 || was > 0;
    if (live === 0 && was === 0) return;
    for (const nm of ATTRS) (this.geo.attributes[nm] as THREE.BufferAttribute).needsUpdate = true;
  }
  clear() { this.life.fill(0); this.alp.fill(0); }
}

const _ec = new THREE.Color(), _et = new V(), _eb = new V(), _ed = new V(), _er = new V(), Xv = new V(1, 0, 0);
const ATTRS = ['position', 'color', 'size', 'alpha'];
// ---------------- fireflies (GPU-animated) ----------------
export function fireflies(center: THREE.Vector3, r0: number, r1: number, n: number, color: number): THREE.Points {
  const pos = new Float32Array(n * 3), ph = new Float32Array(n);
  for (let i = 0; i < n; i++) { const d = new V().randomDirection(); if (d.y < -0.2) d.y = -d.y; const r = r0 + Math.random() * (r1 - r0); pos.set([center.x + d.x * r, center.y + d.y * r, center.z + d.z * r], i * 3); ph[i] = Math.random() * 100; }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime, uC: { value: new THREE.Color(color) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute float phase; uniform float uTime; varying float vA; void main(){ vec3 p = position + vec3(sin(uTime*0.6+phase), sin(uTime*0.8+phase*1.3)*0.6, cos(uTime*0.5+phase*0.7)) * 0.9;
      vec4 mv = modelViewMatrix * vec4(p,1.0); vA = pow(0.5+0.5*sin(uTime*2.3+phase*3.1), 4.0); gl_PointSize = (14.0 + 10.0*vA) * 40.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; varying float vA; void main(){ float r = length(gl_PointCoord-0.5); if (r>0.5) discard; float a = smoothstep(0.5,0.0,r); a*=a; gl_FragColor = vec4(uC*a*(0.25+vA), a);\n#include <colorspace_fragment>\n }`,
  });
  const p = new THREE.Points(g, m); p.frustumCulled = false; return p;
}

// ---------------- wind sway + contact darkening (vertex shader, instanced foliage / lotus) ----------------
/** Bends geometry above its local origin (grass, reeds, lotus) with a per-instance phase, and darkens the base so
 *  ground cover reads as sitting IN the ground (a cheap AO-style contact). Chains any existing onBeforeCompile. */
export function sway(mat: THREE.Material, amp: number, aoH = 0.35, aoK = 0.5) {
  const prev = mat.onBeforeCompile, prevKey = mat.customProgramCacheKey?.bind(mat);
  mat.onBeforeCompile = (sh, r) => {
    prev?.call(mat, sh, r);
    sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uTime; varying float vSwH;')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      {
        #ifdef USE_INSTANCING
        vec3 ip = instanceMatrix[3].xyz;
        #else
        vec3 ip = modelMatrix[3].xyz;
        #endif
        float hh = max(position.y, 0.0); vSwH = hh;
        float ph = dot(ip, vec3(0.37, 0.21, 0.29));
        float gust = 0.6 + 0.4 * sin(uTime * 0.45 + ip.x * 0.05);
        float w = (sin(uTime * 1.7 + ph) + 0.35 * sin(uTime * 3.3 + ph * 1.7)) * gust;
        transformed.x += w * ${amp.toFixed(3)} * hh * hh;
        transformed.z += cos(uTime * 1.3 + ph * 0.8) * ${(amp * 0.55).toFixed(3)} * hh * hh * gust;
      }`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSwH;')
      .replace('#include <opaque_fragment>', `outgoingLight *= mix(${(1 - aoK).toFixed(3)}, 1.0, smoothstep(0.0, ${aoH.toFixed(3)}, vSwH));\n#include <opaque_fragment>`);
  };
  mat.customProgramCacheKey = () => (prevKey ? prevKey() : '') + `sway${amp}|${aoH}|${aoK}`;
  return mat;
}

// ---------------- fresnel rim light for hero characters ----------------
export const heroRim = { value: new THREE.Color(0x8fd8ff) };
/** adds a soft view-dependent rim (tinted by the world's rim light) to the lit materials under root */
export function rimLight(root: THREE.Object3D, k = 0.35, pow = 3.0, skip?: (m: THREE.Mesh) => boolean) {
  const done = new Set<THREE.Material>();
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull || (skip && skip(m))) return;
    const t = m.geometry.type; if (t === 'ExtrudeGeometry' || t === 'ShapeGeometry' || t === 'PlaneGeometry' || t === 'CircleGeometry') return;
    const mats = Array.isArray(m.material) ? m.material : [m.material];
    for (const mt of mats) { if (done.has(mt) || (mt as THREE.ShaderMaterial).isShaderMaterial || mt.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue; done.add(mt);
      mt.onBeforeCompile = sh => { sh.uniforms.uHeroRim = heroRim;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vRimN; varying vec3 vRimV;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvRimN = normalize(normalMatrix * normal); vRimV = -mvPosition.xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHeroRim; varying vec3 vRimN; varying vec3 vRimV;')
          .replace('#include <opaque_fragment>', `{ float fr = pow(1.0 - clamp(abs(dot(normalize(vRimN), normalize(vRimV))), 0.0, 1.0), ${pow.toFixed(1)}); outgoingLight += uHeroRim * fr * ${k.toFixed(3)}; }\n#include <opaque_fragment>`); };
      mt.customProgramCacheKey = () => 'heroRim' + k + pow; mt.needsUpdate = true; }
  });
}


// ---------------- glitch enemy skin: crawling scanlines, dead-pixel sparkle and a white hit flash ----------------
export function glitchSkin(mat: THREE.Material, flash: { value: number }) {
  mat.onBeforeCompile = sh => { sh.uniforms.uTime = shared.uTime; sh.uniforms.uFlash = flash;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGP;').replace('#include <project_vertex>', '#include <project_vertex>\nvGP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uTime, uFlash; varying vec3 vGP;')
      .replace('#include <opaque_fragment>', `{ float sc = step(0.5, fract(vGP.y * 5.0 - uTime * 3.5)); outgoingLight *= 0.72 + 0.4 * sc;
        float px = step(0.9, fract(sin(dot(floor(vGP * 7.0), vec3(12.9898, 78.233, 37.719)) + floor(uTime * 11.0)) * 43758.5453));
        outgoingLight += vec3(0.55, 1.0, 1.0) * px * 0.55; outgoingLight = mix(outgoingLight, vec3(1.0), clamp(uFlash, 0.0, 1.0)); }
#include <opaque_fragment>`); };
  mat.customProgramCacheKey = () => 'glitchSkin'; return mat;
}

// ---------------- distant world silhouettes (one merged draw call per world) ----------------
function skylineGeo(id: string): THREE.BufferGeometry | null {
  const parts: THREE.BufferGeometry[] = []; let seed = 7; for (const ch of id) seed = (seed * 31 + ch.charCodeAt(0)) >>> 0;
  const rnd = () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
  const R = 380, up = new V(0, 1, 0), q = new THREE.Quaternion(), m4 = new THREE.Matrix4();
  // place a piece at a sky direction (az, el) at distance R, standing "up" along world Y, facing the centre
  const put = (g: THREE.BufferGeometry, az: number, el: number, s: number, tilt = 0) => {
    const d = new V(Math.cos(el) * Math.sin(az), Math.sin(el), Math.cos(el) * Math.cos(az));
    const pos = d.clone().multiplyScalar(R); q.setFromEuler(new THREE.Euler(tilt, az, 0, 'YXZ'));
    m4.compose(pos, q, new V(s, s, s)); g.applyMatrix4(m4); parts.push(g);
  };
  const isle = (az: number, el: number, s: number, top: (k: number) => void) => { // floating island: inverted rock cone + flat top
    const rock = new THREE.ConeGeometry(9, 14, 7); rock.rotateX(Math.PI); rock.translate(0, -7, 0); put(rock, az, el, s);
    const cap = new THREE.CylinderGeometry(9.5, 9, 1.6, 7); cap.translate(0, 0.8, 0); put(cap, az, el, s); top(s);
  };
  const ring = (n: number, f: (az: number, i: number) => void) => { for (let i = 0; i < n; i++) f((i + rnd() * 0.6) / n * Math.PI * 2, i); };
  void up;
  if (id === 'hub') ring(9, az => { const el = -0.05 + rnd() * 0.3, s = 0.9 + rnd() * 0.9; isle(az, el, s, () => {
      for (let t = 0; t < 3; t++) { const tr = new THREE.ConeGeometry(2.2, 7, 5); tr.translate((rnd() - 0.5) * 12, 4.5, (rnd() - 0.5) * 6); put(tr, az, el, s); }
      if (rnd() > 0.45) { for (let k = 0; k < 3; k++) { const roof = new THREE.ConeGeometry(4.5 - k * 1.1, 2.2, 4); roof.rotateY(Math.PI / 4); roof.translate(3, 3 + k * 3, 0); put(roof, az, el, s); const body = new THREE.BoxGeometry(4 - k, 1.8, 4 - k); body.translate(3, 1.9 + k * 3, 0); put(body, az, el, s); } } }); });
  else if (id === 'pond') ring(12, az => { const el = -0.12 + rnd() * 0.22, s = 1 + rnd() * 1.4;
      const pad = new THREE.CylinderGeometry(14, 14, 0.8, 12, 1, false, 0.3, Math.PI * 2 - 0.6); put(pad, az, el, s, 0.25);
      for (let r = 0; r < 4; r++) { const reed = new THREE.CylinderGeometry(0.35, 0.5, 18 + rnd() * 14, 4); reed.translate((rnd() - 0.5) * 22, 12, (rnd() - 0.5) * 4); put(reed, az, el, s); const cat = new THREE.CapsuleGeometry(0.9, 3, 2, 5); cat.translate((rnd() - 0.5) * 22, 26, 0); put(cat, az, el, s); }
      if (rnd() > 0.5) { const bud = new THREE.ConeGeometry(4, 9, 6); bud.translate(0, 5, 0); put(bud, az, el, s); } });
  else if (id === 'sporegrove') ring(11, az => { const el = -0.1 + rnd() * 0.3, s = 1 + rnd() * 1.6; const h = 16 + rnd() * 26;
      const st = new THREE.CylinderGeometry(1.6, 2.6, h, 6); st.translate(0, h / 2, 0); put(st, az, el, s);
      const cap = new THREE.SphereGeometry(10 + rnd() * 6, 9, 5, 0, Math.PI * 2, 0, Math.PI / 2); cap.scale(1, 0.55, 1); cap.translate(0, h, 0); put(cap, az, el, s);
      if (rnd() > 0.4) { const s2 = new THREE.CylinderGeometry(0.8, 1.2, h * 0.5, 5); s2.translate(9, h * 0.25, 2); put(s2, az, el, s); const c2 = new THREE.SphereGeometry(5, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2); c2.scale(1, 0.6, 1); c2.translate(9, h * 0.5, 2); put(c2, az, el, s); } });
  else if (id === 'emberreach') ring(13, az => { const el = -0.15 + rnd() * 0.2, s = 1 + rnd() * 1.5; const h = 22 + rnd() * 40;
      const sp = new THREE.ConeGeometry(5 + rnd() * 5, h, 5); sp.translate(0, h / 2, 0); put(sp, az, el, s);
      const sp2 = new THREE.ConeGeometry(3, h * 0.6, 4); sp2.translate(7, h * 0.3, 1); put(sp2, az, el, s);
      if (rnd() > 0.55) { const vol = new THREE.CylinderGeometry(5, 16, 18, 8, 1, true); vol.translate(-14, 9, 0); put(vol, az, el, s); } });
  else if (id === 'rift') ring(14, az => { const el = -0.3 + rnd() * 0.7, s = 1 + rnd() * 1.4;
      const sh = new THREE.TetrahedronGeometry(8 + rnd() * 8); sh.scale(0.35, 1.6, 1); sh.rotateZ(rnd() * 3); put(sh, az, el, s, rnd()); });
  else if (id === 'beyond') ring(8, az => { const el = -0.08 + rnd() * 0.25, s = 1.2 + rnd() * 1.2;
      for (const x of [-9, 9]) { const pl = new THREE.CylinderGeometry(1.6, 2, 30, 6); pl.translate(x, 15, 0); put(pl, az, el, s); }
      const lin = new THREE.BoxGeometry(24, 2.6, 3); lin.translate(0, 31, 0); put(lin, az, el, s); const lin2 = new THREE.BoxGeometry(20, 1.4, 2.4); lin2.translate(0, 27, 0); put(lin2, az, el, s);
      const step = new THREE.BoxGeometry(26, 2, 8); step.translate(0, -1, 0); put(step, az, el, s); });
  if (!parts.length) return null;
  const clean = parts.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position') n.deleteAttribute(k); return n; });
  return mergeGeometries(clean);
}
export function skyline(id: string, base: number, glowC: number, fogC: number): THREE.Mesh | null {
  const g = skylineGeo(id); if (!g) return null; g.computeBoundingSphere();
  const m = new THREE.ShaderMaterial({
    uniforms: { uBase: { value: new THREE.Color(base) }, uGlow: { value: new THREE.Color(glowC) }, uFog: { value: new THREE.Color(fogC) }, uTime: shared.uTime },
    depthWrite: false, fog: false, toneMapped: false,
    vertexShader: `varying vec3 vP; void main(){ vP = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uBase, uGlow, uFog; uniform float uTime; varying vec3 vP; void main(){ vec3 d = normalize(vP);
      float hz = smoothstep(-0.25, 0.35, d.y); vec3 c = mix(uFog, uBase, 0.55 + 0.35 * hz);
      float edge = smoothstep(0.0, 1.0, fract(vP.y * 0.02));
      c += uGlow * (0.10 + 0.08 * sin(uTime * 0.6 + vP.x * 0.02)) * edge;
      gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n }`,
  });
  const mesh = new THREE.Mesh(g, m); mesh.frustumCulled = false; mesh.renderOrder = -9; mesh.raycast = () => {}; return mesh;
}

// ---------------- fake god rays: an additive fan of shafts around the sun (one draw call) ----------------
function raysGeo(n: number): THREE.BufferGeometry {
  const pos: number[] = [], ak: number[] = [], idx: number[] = []; let v = 0;
  const quad = (a: number[], b: number[], c: number[], d: number[], ka: number[], kb: number[], kc: number[], kd: number[]) => { pos.push(...a, ...b, ...c, ...d); ak.push(...ka, ...kb, ...kc, ...kd); idx.push(v, v + 1, v + 2, v, v + 2, v + 3); v += 4; };
  // centre glow (local frame: sun at +z, shafts spread in xy)
  quad([-60, -60, 400], [60, -60, 400], [60, 60, 400], [-60, 60, 400], [-1, -1, -1], [1, -1, -1], [1, 1, -1], [-1, 1, -1]);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + Math.sin(i * 7.3) * 0.25, L = 230 + 120 * Math.abs(Math.sin(i * 3.7)), w0 = 5, w1 = 26 + 18 * Math.abs(Math.cos(i * 2.1));
    const dx = Math.cos(a), dy = Math.sin(a), px = -dy, py = dx;
    const P = (t: number, s: number) => { const r = t * L, w = (w0 + (w1 - w0) * t) * s; const x = dx * r + px * w, y = dy * r + py * w; const z = Math.sqrt(Math.max(1, 400 * 400 - x * x - y * y)); return [x, y, z]; };
    quad(P(0, -1), P(0, 1), P(1, 1), P(1, -1), [0, -1, i], [0, 1, i], [1, 1, i], [1, -1, i]);
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('aK', new THREE.Float32BufferAttribute(ak, 3)); g.setIndex(idx); return g;
}

// ---------------- screen grade: per-world tint + vignette + film grain (multiply), lift (additive, high only) ----------------
function gradeMats() {
  const vs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
  const mul = new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color(1, 1, 1) }, uVig: { value: 0.38 }, uGrain: { value: 0 }, uAsp: { value: 1.7 }, uTime: shared.uTime },
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: vs,
    fragmentShader: `uniform vec3 uTint; uniform float uVig, uGrain, uAsp, uTime; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 q = (vUv - 0.5) * vec2(uAsp, 1.0); float r = length(q) / (0.5 * sqrt(uAsp * uAsp + 1.0));
        float vig = 1.0 - uVig * smoothstep(0.38, 1.05, r);
        float g = 1.0 + uGrain * (h(gl_FragCoord.xy + fract(uTime * 7.13) * 917.0) - 0.5);
        gl_FragColor = vec4(uTint * vig * g, 1.0); }` });
  const add = new THREE.ShaderMaterial({ uniforms: { uLift: { value: new THREE.Color(0, 0, 0) } },
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, blending: THREE.AdditiveBlending,
    vertexShader: vs, fragmentShader: `uniform vec3 uLift; varying vec2 vUv; void main(){ float v = 1.0 - smoothstep(0.0, 0.85, length(vUv - 0.5)); gl_FragColor = vec4(uLift * (0.6 + 0.4 * v), 1.0); }` });
  return { mul, add };
}

// ---------------- the graphics manager ----------------
export class Gfx {
  sky: THREE.Mesh; skyMat: THREE.ShaderMaterial; near: THREE.Points; fx: Particles;
  hemi: THREE.HemisphereLight; sun: THREE.DirectionalLight; rimL: THREE.DirectionalLight;
  private rt1!: THREE.WebGLRenderTarget; private rt1b!: THREE.WebGLRenderTarget; private rt2!: THREE.WebGLRenderTarget; private rt2b!: THREE.WebGLRenderTarget;
  private quad: THREE.Mesh; private qScene = new THREE.Scene(); private qCam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
  private blurM: THREE.ShaderMaterial; private compM: THREE.ShaderMaterial; private occM = new THREE.MeshBasicMaterial({ colorWrite: false });
  private fpsT = 0; private fpsN = 0; private slow = 0; fps = 60; calls = 0; tris = 0; private clear = new THREE.Color(0x0a0818);
  onLevel?: (l: 'high' | 'low') => void;
  rays: THREE.Mesh; private raysMat: THREE.ShaderMaterial; silhouette: THREE.Mesh | null = null;
  private gMul: THREE.ShaderMaterial; private gAdd: THREE.ShaderMaterial;
  constructor(public renderer: THREE.WebGLRenderer, public scene: THREE.Scene, public camera: THREE.PerspectiveCamera, setting: Quality) {
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.info.autoReset = false;
    GQ.setting = setting; GQ.level = setting === 'low' ? 'low' : setting === 'high' ? 'high' : Gfx.guess();
    // lights: hemisphere fill + warm key + cool rim from behind
    this.hemi = new THREE.HemisphereLight(0xbfe9ff, 0x2a2050, 1.1); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d0, 2.0); this.sun.position.set(30, 50, 20); scene.add(this.sun);
    this.rimL = new THREE.DirectionalLight(0x8fd8ff, 0.9); this.rimL.position.set(-40, 10, -35); scene.add(this.rimL);
    // lights live on every layer so the bloom / occlusion passes see the same light state as the main pass
    // (otherwise every lit material in the glow layer flips programs twice per frame)
    for (const l of [this.hemi, this.sun, this.rimL]) l.layers.enableAll();
    // sky dome (follows the camera)
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uStar: { value: 1 }, uTime: shared.uTime, uHi: { value: 1 } },
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop, uMid, uBot, uA, uB; uniform float uStar, uTime, uHi; varying vec3 vD; ${NOISE}
        float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ if (float(i) > 1.0 + 2.0*uHi) break; s += a * gn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        void main(){ vec3 d = normalize(vD); float h = d.y;
          vec3 col = mix(uBot, uMid, smoothstep(-0.7, 0.05, h)); col = mix(col, uTop, smoothstep(0.05, 0.95, h));
          float n = fbm(d * 2.3 + vec3(0.0, uTime * 0.004, 0.0)); float n2 = fbm(d * 3.7 + vec3(11.3, 2.0, -uTime * 0.003));
          float band = smoothstep(0.7, 0.0, abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))));
          col += uA * smoothstep(0.42, 0.85, n) * (0.35 + 0.65 * band) * 0.6 + uB * smoothstep(0.5, 0.92, n2) * 0.38;
          col += uA * 0.06 * band;
          vec3 sp = d * 150.0; vec3 c = floor(sp); float r = gh(c);
          if (r > 1.0 - 0.012 * uStar) { vec3 o = vec3(gh(c+1.3), gh(c+2.7), gh(c+5.1)); float dd = length(fract(sp) - o * 0.6 - 0.2); float tw = 0.6 + 0.4 * sin(uTime * (1.5 + r * 7.0) + r * 60.0);
            col += mix(vec3(1.0), mix(uA, uB, o.x) + 0.5, 0.35) * smoothstep(0.16, 0.0, dd) * tw * 1.3; }
          gl_FragColor = vec4(col, 1.0);\n#include <colorspace_fragment>\n }`,
    });
    this.sky = new THREE.Mesh(new THREE.SphereGeometry(500, 32, 16), this.skyMat); this.sky.renderOrder = -10; this.sky.frustumCulled = false; this.sky.raycast = () => {}; scene.add(this.sky);
    // near star dust layer for parallax against the dome
    { const n = 420, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const v = new V().randomDirection().multiplyScalar(150 + Math.random() * 110); a.set([v.x, v.y, v.z], i * 3); }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
      this.near = new THREE.Points(g, new THREE.PointsMaterial({ color: 0xcfe6ff, size: 1.6, sizeAttenuation: false, fog: false, transparent: true, opacity: 0.55, toneMapped: false })); scene.add(this.near); }
    this.fx = new Particles(GQ.level === 'high' ? 1400 : 700); scene.add(this.fx.points);
    // bloom pipeline
    // The bloom targets are flagged like XR targets so the glowing materials compile to the SAME program (sRGB output +
    // tone mapping) as the main pass; otherwise three.js re-resolves every bloom material's program twice per frame.
    // half-float targets need EXT_color_buffer_half_float / _float (missing on some older iOS / Android GPUs) → 8-bit fallback
    const ext = renderer.extensions; const rtType = ext.has('EXT_color_buffer_half_float') || ext.has('EXT_color_buffer_float') ? THREE.HalfFloatType : THREE.UnsignedByteType;
    const mkRT = (depth: boolean) => { const rt = new THREE.WebGLRenderTarget(4, 4, { type: rtType, depthBuffer: depth, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
      (rt as any).isXRRenderTarget = true; rt.texture.colorSpace = THREE.SRGBColorSpace; return rt; };
    this.rt1 = mkRT(true); this.rt1b = mkRT(false); this.rt2 = mkRT(false); this.rt2b = mkRT(false);
    this.blurM = new THREE.ShaderMaterial({ uniforms: { tMap: { value: null }, uDir: { value: new THREE.Vector2() } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tMap; uniform vec2 uDir; varying vec2 vUv; void main(){ vec3 s = texture2D(tMap, vUv).rgb * 0.227;
        s += (texture2D(tMap, vUv + uDir * 1.385).rgb + texture2D(tMap, vUv - uDir * 1.385).rgb) * 0.316;
        s += (texture2D(tMap, vUv + uDir * 3.231).rgb + texture2D(tMap, vUv - uDir * 3.231).rgb) * 0.070; gl_FragColor = vec4(s, 1.0); }` });
    this.compM = new THREE.ShaderMaterial({ uniforms: { tA: { value: null }, tB: { value: null }, uK: { value: 1.0 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`,
      fragmentShader: `uniform sampler2D tA, tB; uniform float uK; varying vec2 vUv; void main(){ vec3 c = pow(max(texture2D(tA, vUv).rgb, 0.0), vec3(2.2)) * 0.6 + pow(max(texture2D(tB, vUv).rgb, 0.0), vec3(2.2)) * 0.9; c = c / (1.0 + c * 0.5); gl_FragColor = vec4(c * uK, 1.0);\n#include <colorspace_fragment>\n }` });
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2), this.blurM); this.quad.frustumCulled = false; this.qScene.add(this.quad);
    // light shafts around the key light's direction (follow the camera like the sky; planets occlude them by depth)
    this.raysMat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(0xfff0d0) }, uK: { value: 0.5 }, uTime: shared.uTime },
      transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false, side: THREE.DoubleSide, forceSinglePass: true,
      vertexShader: `attribute vec3 aK; varying vec3 vK; void main(){ vK = aK; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform vec3 uC; uniform float uK, uTime; varying vec3 vK; void main(){ float a;
        if (vK.z < 0.0) { float r = length(vK.xy); a = exp(-r * r * 9.0) * 1.1 + exp(-r * 3.5) * 0.25; }
        else { float t = vK.x; float s = abs(vK.y); a = pow(1.0 - t, 1.7) * pow(1.0 - s, 1.6) * smoothstep(0.0, 0.08, t);
          a *= 0.25 + 0.2 * sin(uTime * 0.35 + vK.z * 1.9) + 0.12 * sin(uTime * 0.9 + vK.z * 3.7); a = max(a, 0.0); }
        vec3 c = uC * a * uK; gl_FragColor = vec4(c, 1.0);\n#include <colorspace_fragment>\n }` });
    this.rays = new THREE.Mesh(raysGeo(11), this.raysMat); this.rays.frustumCulled = false; this.rays.renderOrder = -8; this.rays.raycast = () => {};
    this.rays.quaternion.setFromUnitVectors(new V(0, 0, 1), this.sun.position.clone().normalize()); scene.add(this.rays);
    const gm = gradeMats(); this.gMul = gm.mul; this.gAdd = gm.add;
    this.applyLevel();
  }
  /** starting level for Auto (FPS monitoring can still step it down). iOS reports neither memory nor a real core
   *  count (Safari always says 4 cores, the GPU string is just "Apple GPU"), so iPhones are judged by screen size:
   *  ≤736 pt long side = iPhone SE / 6s–8 Plus class (A9–A11, 2–3 GB RAM) → low; notch / Dynamic Island iPhones → high. */
  static guess(): 'high' | 'low' {
    const coarse = matchMedia?.('(pointer: coarse)').matches; const mem = (navigator as any).deviceMemory ?? 8; const cores = navigator.hardwareConcurrency ?? 8;
    if (IS_IOS) { const long = Math.max(screen.width, screen.height); return /iPhone|iPod/.test(navigator.userAgent) && long <= 736 ? 'low' : 'high'; }
    return coarse && (mem <= 4 || cores <= 4) ? 'low' : 'high';
  }
  setSetting(s: Quality) { GQ.setting = s; const lv = s === 'auto' ? GQ.level : s; this.slow = 0; if (lv !== GQ.level) { GQ.level = lv; this.applyLevel(); } }
  applyLevel() {
    const hi = GQ.level === 'high';
    this.skyMat.uniforms.uHi.value = hi ? 1 : 0; this.rays.visible = hi; this.gMul.uniforms.uGrain.value = hi ? 0.07 : 0; this.resize(); this.onLevel?.(GQ.level);
  }
  /** pixel ratio: capped per quality (phones 1.5 on high, iPhone DPR 3 never renders at 3) and by a pixel budget,
   *  so big / high-DPR screens don't shade more than ~2.4 MP (high) or ~1.2 MP (low) */
  static dpr(hi: boolean) {
    const mobile = matchMedia?.('(pointer: coarse)').matches, d = window.devicePixelRatio || 1;
    const base = hi ? Math.min(d, mobile ? 1.5 : 2) : Math.min(d, 1);
    const css = Math.max(1, innerWidth * innerHeight), cap = Math.sqrt((hi ? 2.4e6 : 1.2e6) / css);
    return Math.max(Math.min(1, d), Math.min(base, cap));
  }
  resize() {
    const want = Gfx.dpr(GQ.level === 'high'); if (Math.abs(this.renderer.getPixelRatio() - want) > 1e-3) this.renderer.setPixelRatio(want);
    const s = new THREE.Vector2(); this.renderer.getDrawingBufferSize(s);
    const w1 = Math.max(4, Math.round(s.x / 4)), h1 = Math.max(4, Math.round(s.y / 4));
    this.rt1.setSize(w1, h1); this.rt1b.setSize(w1, h1); this.rt2.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1)); this.rt2b.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1));
    (this.fx.points.material as THREE.ShaderMaterial).uniforms.uScale.value = s.y * 0.6;
  }
  setWorld(id: string, sky: number) {
    const L = lookOf(id); const u = this.skyMat.uniforms;
    u.uTop.value.setHex(L.top); u.uMid.value.setHex(L.mid); u.uBot.value.setHex(L.bot); u.uA.value.setHex(L.nebA); u.uB.value.setHex(L.nebB); u.uStar.value = L.stars;
    this.hemi.color.setHex(L.hemiSky); this.hemi.groundColor.setHex(L.hemiGround); this.sun.color.setHex(L.sun); this.rimL.color.setHex(L.rim); rimColor.value.setHex(L.rim); heroRim.value.setHex(L.rim);
    this.clear.setHex(sky); this.scene.background = null; if (this.scene.fog) (this.scene.fog as THREE.Fog).color.setHex(L.fog);
    this.fx.clear();
    const Gd = gradeOf(id); this.gMul.uniforms.uTint.value.setRGB(...Gd.tint); this.gAdd.uniforms.uLift.value.setRGB(...Gd.lift);
    this.raysMat.uniforms.uC.value.setHex(Gd.ray); this.raysMat.uniforms.uK.value = Gd.rayK;
    if (this.silhouette) { this.silhouette.removeFromParent(); this.silhouette.geometry.dispose(); (this.silhouette.material as THREE.Material).dispose(); this.silhouette = null; }
    this.silhouette = skyline(id, Gd.sil, Gd.silGlow, L.mid); if (this.silhouette) this.scene.add(this.silhouette);
  }
  frame(dt: number) {
    shared.uTime.value += dt; this.fx.update(dt);
    this.sky.position.copy(this.camera.position); this.rays.position.copy(this.camera.position); if (this.silhouette) this.silhouette.position.copy(this.camera.position); this.near.position.copy(this.camera.position).multiplyScalar(0.85);
    // FPS-based auto quality (only ever steps down within a session)
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 2) { this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0;
      if (GQ.setting === 'auto' && GQ.level === 'high') { this.slow = this.fps < 40 ? this.slow + 1 : 0; if (this.slow >= 2 && !(window as any).__noAutoQ) { GQ.level = 'low'; this.applyLevel(); } } }
  }
  render() {
    const r = this.renderer; r.info.reset();
    r.setClearColor(this.clear, 1); r.render(this.scene, this.camera);
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    if (GQ.level !== 'high') { this.grade(false); this.calls = r.info.render.calls; return; }
    const cam = this.camera, mask = cam.layers.mask, fog = this.scene.fog;
    r.setRenderTarget(this.rt1); r.setClearColor(0x000000, 1); r.clear(true, true, true);
    const ac = r.autoClear; r.autoClear = false;
    cam.layers.set(OCC); this.scene.overrideMaterial = this.occM; r.render(this.scene, cam); this.scene.overrideMaterial = null;
    cam.layers.set(BLOOM); r.render(this.scene, cam); cam.layers.mask = mask; void fog;
    const pass = (src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, dx: number, dy: number) => { this.quad.material = this.blurM; this.blurM.uniforms.tMap.value = src.texture; this.blurM.uniforms.uDir.value.set(dx / src.width, dy / src.height); r.setRenderTarget(dst); r.render(this.qScene, this.qCam); };
    pass(this.rt1, this.rt1b, 1, 0); pass(this.rt1b, this.rt1, 0, 1);
    pass(this.rt1, this.rt2, 1.5, 0); pass(this.rt2, this.rt2b, 0, 1.5);
    pass(this.rt2b, this.rt2, 2.5, 0); pass(this.rt2, this.rt2b, 0, 2.5);
    r.setRenderTarget(null); this.quad.material = this.compM; this.compM.uniforms.tA.value = this.rt1.texture; this.compM.uniforms.tB.value = this.rt2b.texture;
    r.render(this.qScene, this.qCam); r.autoClear = ac;
    this.grade(true);
    this.calls = r.info.render.calls;
  }
  /** final screen grade on the default framebuffer: tint × vignette × grain (one quad), plus a shadow lift on high */
  private grade(hi: boolean) {
    const r = this.renderer, ac = r.autoClear; r.autoClear = false; r.setRenderTarget(null);
    const s = this.gMul.uniforms.uAsp; s.value = this.camera.aspect;
    this.quad.material = this.gMul; r.render(this.qScene, this.qCam);
    if (hi) { this.quad.material = this.gAdd; r.render(this.qScene, this.qCam); }
    r.autoClear = ac;
  }
}
