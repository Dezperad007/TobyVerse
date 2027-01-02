import * as THREE from 'three';
import { IS_IOS } from './platform';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
// TobyVerse graphics layer: quality, sky domes, selective bloom, atmospheres, planet shading, particles,
// blob shadows, outlines and hub ambience. Everything here is visual only (no gameplay state).

export type Quality = 'auto' | 'high' | 'medium' | 'low';
/** level drives what gets built (High vs Low assets); mid = Medium: High assets + post, without the costliest extras (AO, hero shadows, edge fringe) and a lower pixel budget */
export const GQ = { level: 'high' as 'high' | 'low', setting: 'auto' as Quality, mid: false };
export const BLOOM = 1, OCC = 2;
/** touch devices: High skips the costliest per-pixel extras (flare stars, dust lanes, noisy water glints) */
export const PHONE = typeof matchMedia === 'function' && matchMedia('(pointer: coarse)').matches;
export const shared = { uTime: { value: 0 } };
/** NB37: the costliest High extras (screen-space AO, real hero shadows, lens fringe) run only on full High on desktop */
export const richFx = () => GQ.level === 'high' && !GQ.mid && !PHONE;
/** NB37: mark a rig as a real-shadow caster (solid meshes only; outlines, glows and transparent bits never cast) */
export function castShadows(root: THREE.Object3D) { root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh) return; const mt = m.material as THREE.Material; if (!mt || Array.isArray(mt) || mt.transparent || mt.side === THREE.BackSide || (mt as any).isShaderMaterial || m.layers.isEnabled(BLOOM)) return; m.castShadow = true; }); return root; }
const V = THREE.Vector3;

/** Taboshi green, sampled from the official TABOSHI leaf token art (most common leaf-face pixel). See the plan Page. */
export const TABOSHI = 0x2d8b36, TABOSHI_L = 0x36d654, TABOSHI_D = 0x1b5e22, TABOSHI_DEEP = 0x045304, TABOSHI_PALE = 0xbfe8c3;

// ---------------- soft toon shading (Galaxy-style: broad lit face, a soft mid band, a lifted shadow) ----------------
let rampTex: THREE.DataTexture | null = null;
/** shared 3-band soft toon ramp (indexed by half-Lambert); shadows never go black so colours stay readable */
export function ramp(): THREE.DataTexture {
  if (rampTex) return rampTex; const N = 64, d = new Uint8Array(N * 4);
  const ss = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  for (let i = 0; i < N; i++) { const x = i / (N - 1); const v = 0.30 + 0.36 * ss(0.44, 0.54, x) + 0.34 * ss(0.70, 0.80, x); d.fill(Math.round(v * 255), i * 4, i * 4 + 3); d[i * 4 + 3] = 255; }
  rampTex = new THREE.DataTexture(d, N, 1, THREE.RGBAFormat); rampTex.magFilter = rampTex.minFilter = THREE.LinearFilter; rampTex.generateMipmaps = false; rampTex.needsUpdate = true; rampTex.userData.keep = true; return rampTex;
}
/** soft-toon lit material (replaces flat Lambert on props, decor and foliage) */
export function toon(hex: number, flat = false, extra: THREE.MeshToonMaterialParameters = {}) { const m = new THREE.MeshToonMaterial({ color: hex, gradientMap: ramp(), ...extra }); (m as any).flatShading = flat; return m; }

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
float cellEdge(vec3 p){ vec3 i=floor(p), f=fract(p); float d1=8.0, d2=8.0;
  for(int x=-1;x<=1;x++) for(int y=-1;y<=1;y++) for(int z=-1;z<=1;z++){ vec3 o=vec3(float(x),float(y),float(z)); vec3 r=o+vec3(gh(i+o),gh(i+o+19.1),gh(i+o+47.3))*0.8-f; float d=dot(r,r); if(d<d1){d2=d1;d1=d;}else if(d<d2){d2=d;} }
  return sqrt(d2)-sqrt(d1); }
`;

// ---------------- per-world look ----------------
interface Look { top: number; mid: number; bot: number; nebA: number; nebB: number; stars: number; atm: number; rim: number; sun: number; hemiSky: number; hemiGround: number; fog: number }
const LOOKS: Record<string, Look> = {
  summerland: { top: 0x3a6aa8, mid: 0x7aa8c8, bot: 0xf0c880, nebA: 0xffd890, nebB: 0x7fc8ff, stars: 0.25, atm: 0xffe8b0, rim: 0xfff0c8, sun: 0xfff6d8, hemiSky: 0xfff4dc, hemiGround: 0x4a6a3a, fog: 0x8ab0c8 },
  hub:        { top: 0x0a2350, mid: 0x0b1a3a, bot: 0x1a1030, nebA: 0x2a6fb8, nebB: 0xc05a9a, stars: 1.0, atm: 0x7fd0ff, rim: 0x8fd8ff, sun: 0xfff0d6, hemiSky: 0xbfe9ff, hemiGround: 0x2a2050, fog: 0x0a1834 },
  pond:       { top: 0x0d1440, mid: 0x0a0c26, bot: 0x0a2430, nebA: 0x2f8f9a, nebB: 0x6a4fd0, stars: 1.0, atm: 0x6fe0d0, rim: 0x9ff0e0, sun: 0xfff2d0, hemiSky: 0xbff3ff, hemiGround: 0x1a2a48, fog: 0x0b1028 },
  sporegrove: { top: 0x1a0a3a, mid: 0x0d0a24, bot: 0x0a1a2a, nebA: 0x8a3fd0, nebB: 0x2fd0b0, stars: 0.9, atm: 0xc890ff, rim: 0xd0a0ff, sun: 0xf6e6ff, hemiSky: 0xd8c8ff, hemiGround: 0x20143a, fog: 0x100b26 },
  emberreach: { top: 0x2a0806, mid: 0x180604, bot: 0x3a1206, nebA: 0xd0461a, nebB: 0x7a1a3a, stars: 0.6, atm: 0xff8a3a, rim: 0xff9050, sun: 0xffc89a, hemiSky: 0xd8a088, hemiGround: 0x3a1408, fog: 0x1e0805 },
  waystone:   { top: 0x2a1c0a, mid: 0x14100c, bot: 0x0a1a1e, nebA: 0xd8a040, nebB: 0x2a9a8a, stars: 0.8, atm: 0xffd890, rim: 0xffe0a0, sun: 0xffe8c0, hemiSky: 0xf0e0c0, hemiGround: 0x1e1a16, fog: 0x161208 },
  mossmere:   { top: 0x041e2a, mid: 0x04121a, bot: 0x062418, nebA: 0x1fb8c8, nebB: 0x2a6a3a, stars: 1.2, atm: 0x6ff0e0, rim: 0x8ff8e8, sun: 0xd8fff4, hemiSky: 0x9ff0e0, hemiGround: 0x0a2418, fog: 0x041418 },
  meadow:     { top: 0x3a2a58, mid: 0x5a3a4a, bot: 0x8a6a4a, nebA: 0xffc87a, nebB: 0xc08ad8, stars: 0.4, atm: 0xffe0b0, rim: 0xfff0c8, sun: 0xfff4d0, hemiSky: 0xfff0d8, hemiGround: 0x4a3a30, fog: 0x2a2030 },
  reeds:      { top: 0x1a1a1c, mid: 0x101012, bot: 0x22221e, nebA: 0x6a6a66, nebB: 0x2d8b36, stars: 0.5, atm: 0xe8e4d8, rim: 0xf0ece0, sun: 0xfff8e8, hemiSky: 0xe8e8e0, hemiGround: 0x1a1a18, fog: 0x121212 },
  drift:      { top: 0x2a1a4a, mid: 0x1a1430, bot: 0x0a2a3a, nebA: 0xb08ae8, nebB: 0x2fc8c0, stars: 1.0, atm: 0xb8a0ff, rim: 0xc8b8ff, sun: 0xffe8f0, hemiSky: 0xd8d0ff, hemiGround: 0x142838, fog: 0x141228 },
  rift:       { top: 0x24063a, mid: 0x12041c, bot: 0x061a24, nebA: 0xff2bd6, nebB: 0x2bf0ff, stars: 0.8, atm: 0xff5be0, rim: 0xff7be8, sun: 0xffe0f6, hemiSky: 0xffc8f0, hemiGround: 0x1a0828, fog: 0x14051f },
  beyond:     { top: 0x2a1a06, mid: 0x120a1c, bot: 0x0a1030, nebA: 0xffc24a, nebB: 0x6a5aff, stars: 1.2, atm: 0xffd86b, rim: 0xffe09a, sun: 0xfff4d8, hemiSky: 0xfff0c8, hemiGround: 0x241838, fog: 0x140c1e },
  frostveil:  { top: 0x0e1a30, mid: 0x0a1222, bot: 0x1a2a3a, nebA: 0x9ad0ff, nebB: 0xd8e8ff, stars: 1.1, atm: 0xd8f0ff, rim: 0x8ff8e8, sun: 0xd8fff4, hemiSky: 0x9ff0e0, hemiGround: 0x0a2418, fog: 0x041418 },
  sunfield:   { top: 0x4a2a18, mid: 0x6a3a1a, bot: 0x9a6a3a, nebA: 0xffb060, nebB: 0xff7a4a, stars: 0.3, atm: 0xffd090, rim: 0xfff0c8, sun: 0xfff4d0, hemiSky: 0xfff0d8, hemiGround: 0x4a3a30, fog: 0x2a2030 },
  vault:      { top: 0x061a14, mid: 0x04100c, bot: 0x0a2018, nebA: 0x2fd0a0, nebB: 0xffd86b, stars: 0.9, atm: 0x7fffd0, rim: 0x8ff8e8, sun: 0xd8fff4, hemiSky: 0x9ff0e0, hemiGround: 0x0a2418, fog: 0x041418 },
  echoes:     { top: 0x1a0a06, mid: 0x0e0608, bot: 0x0a1428, nebA: 0xff7a2a, nebB: 0x6ab0ff, stars: 0.8, atm: 0xffa860, rim: 0x9ad0ff, sun: 0xffe0c0, hemiSky: 0xffd0a0, hemiGround: 0x1a0c14, fog: 0x120808 },
  epoch:      { top: 0x0a1a3a, mid: 0x0c1020, bot: 0x2a2010, nebA: 0x4a8aff, nebB: 0x6adf8a, stars: 1.2, atm: 0xbfd8ff, rim: 0xe8f0ff, sun: 0xfff4d8, hemiSky: 0xd8e8ff, hemiGround: 0x1a1a24, fog: 0x0a0c18 },
  current:    { top: 0x041a2a, mid: 0x06101c, bot: 0x0a2a3a, nebA: 0x2bf0ff, nebB: 0x8a6aff, stars: 1.0, atm: 0x7ff0ff, rim: 0x9ff8ff, sun: 0xe0ffff, hemiSky: 0xc8f8ff, hemiGround: 0x061420, fog: 0x04101a },
  nebula:     { top: 0x14062a, mid: 0x0a041a, bot: 0x1a0a30, nebA: 0xb05aff, nebB: 0xff7ae0, stars: 1.6, atm: 0xd8b0ff, rim: 0xf0d8ff, sun: 0xfff0ff, hemiSky: 0xe8d0ff, hemiGround: 0x100620, fog: 0x0a0418 },
  deeds:      { top: 0x1a1430, mid: 0x0e0a1c, bot: 0x2a1a28, nebA: 0xffc890, nebB: 0xb08aff, stars: 1.1, atm: 0xffe0b0, rim: 0xfff0d0, sun: 0xfff0d8, hemiSky: 0xffe8c8, hemiGround: 0x18101c, fog: 0x100c18 },
  continent:  { top: 0x10304a, mid: 0x0c1a24, bot: 0x2a3a1a, nebA: 0x8aff9a, nebB: 0xffd86b, stars: 0.9, atm: 0xc8ffd8, rim: 0xf0ffe0, sun: 0xfff4c8, hemiSky: 0xe0ffe8, hemiGround: 0x142014, fog: 0x0c1a18 },
  toll:       { top: 0x1a0608, mid: 0x100406, bot: 0x0a0a14, nebA: 0xffb020, nebB: 0xff2b5a, stars: 0.6, atm: 0xffc04a, rim: 0xff7be8, sun: 0xffe0f6, hemiSky: 0xffc8f0, hemiGround: 0x1a0828, fog: 0x14051f },
  root:       { top: 0x0a1a0a, mid: 0x061006, bot: 0x14200a, nebA: 0x5fd65a, nebB: 0xc8a04a, stars: 0.8, atm: 0x9aff8a, rim: 0x9ff0e0, sun: 0xfff2d0, hemiSky: 0xbff3ff, hemiGround: 0x1a2a48, fog: 0x0b1028 },
};
/** distant sky planets drawn analytically in the sky shader: [direction, angular radius, light / dark colour, ring] + a small moon */
interface SkyP { d: [number, number, number]; r: number; a: number; b: number; ring: number; m: [number, number, number]; mr: number; mc: number }
const SKYP: Record<string, SkyP> = {
  summerland: { d: [0.55, 0.35, -0.76], r: 0.2, a: 0xfff4c0, b: 0xffc060, ring: 0, m: [-0.6, 0.45, 0.66], mr: 0.05, mc: 0xbfe0ff },
  hub:        { d: [-0.6, 0.35, -0.72], r: 0.16, a: 0xf2c48a, b: 0xc0703a, ring: 1, m: [0.75, 0.15, -0.6], mr: 0.045, mc: 0xbfd8ff },
  pond:       { d: [-0.7, 0.25, 0.65], r: 0.13, a: 0x7fe8d8, b: 0x3a7aa8, ring: 0, m: [0.2, 0.3, -0.93], mr: 0.05, mc: 0xffe0b0 },
  sporegrove: { d: [0.65, 0.3, -0.7], r: 0.15, a: 0xd09aff, b: 0x6a3ab0, ring: 1, m: [-0.6, 0.5, 0.6], mr: 0.04, mc: 0x9ff0d0 },
  emberreach: { d: [-0.5, 0.2, -0.85], r: 0.18, a: 0xff9a4a, b: 0x8a2a10, ring: 0, m: [0.8, 0.35, -0.45], mr: 0.05, mc: 0xffd0a0 },
  waystone:   { d: [0.4, 0.3, -0.86], r: 0.2, a: 0x5a5a66, b: 0x1a1a22, ring: 1, m: [-0.7, 0.45, 0.5], mr: 0.05, mc: 0xffe0a0 },
  mossmere:   { d: [-0.55, 0.4, -0.73], r: 0.12, a: 0x7ff0d8, b: 0x1a5a4a, ring: 0, m: [0.7, 0.5, 0.5], mr: 0.07, mc: 0xe8fff8 },
  meadow:     { d: [0.6, 0.2, 0.77], r: 0.22, a: 0xffe0a0, b: 0xd08a4a, ring: 0, m: [-0.5, 0.6, -0.6], mr: 0.035, mc: 0xffffff },
  reeds:      { d: [-0.3, 0.35, -0.89], r: 0.17, a: 0xe8e4d8, b: 0x6a6a66, ring: 0, m: [0.75, 0.3, 0.6], mr: 0.04, mc: 0x9fe0a6 },
  drift:      { d: [0.5, 0.25, -0.83], r: 0.14, a: 0xd8c8ff, b: 0x5a4a9a, ring: 1, m: [-0.6, 0.35, 0.72], mr: 0.06, mc: 0xfff0f8 },
  rift:       { d: [0.3, 0.25, -0.92], r: 0.14, a: 0xff7be8, b: 0x3ad0ff, ring: 1, m: [-0.8, 0.4, 0.4], mr: 0.04, mc: 0xffffff },
  beyond:     { d: [-0.45, 0.45, -0.77], r: 0.2, a: 0xffe09a, b: 0xb07a3a, ring: 1, m: [0.85, 0.25, 0.45], mr: 0.06, mc: 0xc8c0ff },
  frostveil:  { d: [-0.55, 0.4, -0.73], r: 0.12, a: 0xe8f4ff, b: 0x7a9ac0, ring: 1, m: [0.7, 0.5, 0.5], mr: 0.07, mc: 0xe8fff8 },
  sunfield:   { d: [0.6, 0.2, 0.77], r: 0.26, a: 0xfff0b0, b: 0xffa040, ring: 0, m: [-0.5, 0.6, -0.6], mr: 0.035, mc: 0xffffff },
  vault:      { d: [-0.55, 0.4, -0.73], r: 0.12, a: 0xffd86b, b: 0x2a6a4a, ring: 0, m: [0.7, 0.5, 0.5], mr: 0.07, mc: 0xe8fff8 },
  echoes:     { d: [-0.5, 0.35, -0.79], r: 0.2, a: 0xffb060, b: 0xff5a2a, ring: 0, m: [0.7, 0.5, 0.5], mr: 0.05, mc: 0x9ad0ff },
  epoch:      { d: [0.6, 0.4, 0.69], r: 0.14, a: 0xe8f0ff, b: 0x4a8aff, ring: 1, m: [-0.6, 0.5, -0.6], mr: 0.06, mc: 0x8aff9a },
  current:    { d: [-0.55, 0.45, 0.7], r: 0.12, a: 0xc8ffff, b: 0x2bb0ff, ring: 1, m: [0.6, 0.6, -0.5], mr: 0.05, mc: 0xffffff },
  nebula:     { d: [0.5, 0.5, -0.7], r: 0.1, a: 0xffe0ff, b: 0xb05aff, ring: 1, m: [-0.6, 0.4, 0.7], mr: 0.08, mc: 0xffd8f0 },
  deeds:      { d: [0.55, 0.4, -0.73], r: 0.15, a: 0xfff0d0, b: 0xffb060, ring: 0, m: [-0.6, 0.5, 0.6], mr: 0.06, mc: 0xd8c8ff },
  continent:  { d: [-0.6, 0.3, -0.74], r: 0.2, a: 0xfff4c8, b: 0xffc860, ring: 1, m: [0.6, 0.55, 0.55], mr: 0.05, mc: 0xe0ffe8 },
  toll:       { d: [0.3, 0.25, -0.92], r: 0.14, a: 0xffc04a, b: 0x6a1a10, ring: 1, m: [-0.8, 0.4, 0.4], mr: 0.04, mc: 0xffffff },
  root:       { d: [-0.7, 0.25, 0.65], r: 0.13, a: 0xb8ff9a, b: 0x3a6a2a, ring: 1, m: [0.2, 0.3, -0.93], mr: 0.05, mc: 0xffe0b0 },
};
export const lookOf = (id: string) => LOOKS[id] ?? LOOKS.pond;
/** per-world colour grade: multiply tint, additive shadow lift, god-ray colour / strength, distant-silhouette colours */
interface Grade { tint: [number, number, number]; lift: [number, number, number]; ray: number; rayK: number; sil: number; silGlow: number; exp?: number }
const GRADES: Record<string, Grade> = {
  summerland: { tint: [1.05, 1.02, 0.95], lift: [0.018, 0.014, 0.008], ray: 0xfff0c0, rayK: 0.75, sil: 0x4a6a5a, silGlow: 0xffd890, exp: 0.94 },
  hub:        { tint: [0.99, 1.0, 1.02], lift: [0.004, 0.008, 0.016], ray: 0xfff0d0, rayK: 0.55, sil: 0x0a1630, silGlow: 0x5fd0ff, exp: 0.97 },
  pond:       { tint: [0.95, 1.0, 1.02], lift: [0.0, 0.010, 0.016], ray: 0xd8fff4, rayK: 0.5, sil: 0x061424, silGlow: 0x5ff0d0 },
  sporegrove: { tint: [0.99, 0.95, 1.03], lift: [0.010, 0.004, 0.018], ray: 0xe8d0ff, rayK: 0.45, sil: 0x120a26, silGlow: 0xc070ff },
  emberreach: { tint: [1.04, 0.96, 0.88], lift: [0.018, 0.005, 0.0], ray: 0xffb070, rayK: 0.6, sil: 0x1a0604, silGlow: 0xff6a20 },
  waystone:   { tint: [1.03, 1.0, 0.94], lift: [0.012, 0.010, 0.006], ray: 0xffe0a0, rayK: 0.6, sil: 0x1a140a, silGlow: 0x3ad0c0 },
  mossmere:   { tint: [0.94, 1.01, 1.03], lift: [0.0, 0.012, 0.014], ray: 0xa8fff0, rayK: 0.4, sil: 0x041814, silGlow: 0x4ff0d8 },
  meadow:     { tint: [1.04, 1.0, 0.95], lift: [0.016, 0.012, 0.008], ray: 0xfff0c8, rayK: 0.7, sil: 0x3a2a3a, silGlow: 0xffd890, exp: 0.93 },
  reeds:      { tint: [0.97, 0.98, 0.96], lift: [0.010, 0.010, 0.010], ray: 0xfff8e8, rayK: 0.5, sil: 0x0e0e0e, silGlow: 0x36d654, exp: 0.86 },
  drift:      { tint: [0.98, 0.97, 1.04], lift: [0.008, 0.006, 0.018], ray: 0xe0d0ff, rayK: 0.5, sil: 0x100c24, silGlow: 0x8fe0ff },
  rift:       { tint: [1.02, 0.94, 1.03], lift: [0.012, 0.0, 0.014], ray: 0xffb8f0, rayK: 0.4, sil: 0x16061e, silGlow: 0xff4be0 },
  beyond:     { tint: [1.03, 0.99, 0.92], lift: [0.012, 0.009, 0.004], ray: 0xffe8b0, rayK: 0.7, sil: 0x1a1020, silGlow: 0xffd070 },
  frostveil:  { tint: [0.96, 1.0, 1.05], lift: [0.0, 0.012, 0.014], ray: 0xe8f4ff, rayK: 0.4, sil: 0x041814, silGlow: 0x4ff0d8, exp: 0.9 },
  sunfield:   { tint: [1.06, 1.0, 0.92], lift: [0.016, 0.012, 0.008], ray: 0xffd890, rayK: 0.7, sil: 0x3a2a3a, silGlow: 0xffd890, exp: 0.84 },
  vault:      { tint: [0.97, 1.02, 0.99], lift: [0.0, 0.012, 0.014], ray: 0xd8ffe8, rayK: 0.4, sil: 0x041814, silGlow: 0x4ff0d8, exp: 0.88 },
  echoes:     { tint: [1.05, 0.99, 0.96], lift: [0.014, 0.006, 0.01], ray: 0xffc890, rayK: 0.6, sil: 0x200a10, silGlow: 0xff8a4a },
  epoch:      { tint: [0.98, 1.0, 1.04], lift: [0.004, 0.008, 0.016], ray: 0xd8e8ff, rayK: 0.5, sil: 0x0a1020, silGlow: 0x8ab0ff },
  current:    { tint: [0.96, 1.02, 1.05], lift: [0.0, 0.012, 0.016], ray: 0xc8ffff, rayK: 0.5, sil: 0x041420, silGlow: 0x4ff0ff },
  nebula:     { tint: [1.02, 0.97, 1.05], lift: [0.012, 0.004, 0.018], ray: 0xf0d8ff, rayK: 0.45, sil: 0x140620, silGlow: 0xd08aff },
  deeds:      { tint: [1.04, 1.0, 0.98], lift: [0.012, 0.008, 0.012], ray: 0xffe0b0, rayK: 0.55, sil: 0x140c1c, silGlow: 0xffc890 },
  continent:  { tint: [1.0, 1.03, 0.98], lift: [0.006, 0.012, 0.006], ray: 0xf0ffd8, rayK: 0.55, sil: 0x0c1a10, silGlow: 0xa8ffb0, exp: 0.95 },
  toll:       { tint: [1.04, 0.97, 0.93], lift: [0.012, 0.0, 0.014], ray: 0xffc870, rayK: 0.4, sil: 0x16061e, silGlow: 0xff4be0 },
  root:       { tint: [0.98, 1.03, 0.95], lift: [0.0, 0.010, 0.016], ray: 0xe0ffc8, rayK: 0.5, sil: 0x061424, silGlow: 0x5ff0d0 },
};
export const gradeOf = (id: string) => GRADES[id] ?? GRADES.pond;

// ---------------- planet materials ----------------
export type Theme = 'hub' | 'pond' | 'spore' | 'ember';
const THEME_ID: Record<Theme, number> = { hub: 0, pond: 1, spore: 2, ember: 3 };
const TH_SHIMMER = '0.45';
export const rimColor = { value: new THREE.Color(0x8fd8ff) };
export function planetMaterial(theme: Theme): THREE.MeshToonMaterial {
  // smooth-shaded soft toon (Galaxy look) with the per-theme emissive effects, a lit-side band rim and water glints
  const m = new THREE.MeshToonMaterial({ vertexColors: true, gradientMap: ramp() });
  const hi = GQ.level === 'high' ? 1 : 0, rich = hi && !PHONE;
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = shared.uTime; sh.uniforms.uRim = rimColor;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vWP;')
      .replace('#include <project_vertex>', '#include <project_vertex>\nvWP = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', `#include <common>\n#define TH ${THEME_ID[theme]}\nvarying vec3 vWP; uniform float uTime; uniform vec3 uRim;\n${NOISE}`)
      .replace('#include <color_fragment>', `#include <color_fragment>
      { /* M15: multi-scale surface detail (biome-specific) so walkable ground reads crafted, not flat */
        vec3 w = vWP; float d1 = gn(w * 1.7), d2 = gn(w * 4.3 + 11.0);
        float det = (d1 - 0.5) * 0.16 ${hi ? '+ (d2 - 0.5) * 0.10 + (gn(w * 11.0 + 3.0) - 0.5) * 0.06' : ''};
        #if TH == 0 || TH == 1
          float tuft = smoothstep(0.62, 0.8, d2) * (1.0 - smoothstep(0.05, 0.25, vColor.b - vColor.r)); diffuseColor.rgb += vec3(0.05, 0.10, 0.03) * tuft;
          ${rich ? 'float flag = (1.0 - smoothstep(0.04, 0.12, cellEdge(w * 0.55))) * smoothstep(0.55, 0.75, gn(w * 0.18 + 2.0)); det -= flag * 0.12;' : ''} /* M17: organic 3D stone cells (the old xz grid drew straight seams across the sphere) */
        #elif TH == 2
          det += smoothstep(0.7, 0.85, d1) * 0.08;
        #else
          ${hi ? 'vec3 cw = fract(w * 0.7) - 0.5; float cell = 1.0 - smoothstep(0.32, 0.5, max(abs(cw.x), max(abs(cw.y), abs(cw.z)))); det -= (1.0 - cell) * 0.08;' : ''}
        #endif
        diffuseColor.rgb *= 1.0 + det;
      }`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
      ${hi ? `{ /* M15 High: procedural bump from world-space noise (tactile ground, no textures) */
        vec3 w = vWP * 2.2; float e = 0.15; float h0 = gn(w), hx = gn(w + vec3(e, 0.0, 0.0)), hy = gn(w + vec3(0.0, e, 0.0)), hz = gn(w + vec3(0.0, 0.0, e));
        vec3 gW = vec3(hx - h0, hy - h0, hz - h0) / e; vec3 gV = (viewMatrix * vec4(gW, 0.0)).xyz; gV -= normal * dot(gV, normal);
        normal = normalize(normal - gV * 0.30);
      }` : ''}`)
      .replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>
      {
        vec3 w = vWP;
        if (TH == 0 || TH == 1) { // water shimmer on the pond / garden
          float c = abs(sin(dot(w.xz, vec2(1.1, 0.7)) + uTime * 1.3) * sin(dot(w.yz, vec2(0.8, 1.3)) - uTime * 1.0) * sin(dot(w.xy, vec2(0.6, -0.9)) + uTime * 0.7));
          totalEmissiveRadiance += vec3(0.30, 0.70, 0.75) * pow(c, ${hi ? '5.0' : '7.0'}) * ${TH_SHIMMER};
          ${hi ? `{ // drifting caustic cells + slow ripple rings (water only reads on the bluer, low-lying vertex colours)
            float wet = smoothstep(0.05, 0.25, vColor.b - vColor.r);
            vec3 q = w * 0.55 + vec3(uTime * 0.12, -uTime * 0.08, uTime * 0.1);
            float ca = gn(q) * gn(q * 1.9 + 3.1); float cs = smoothstep(0.18, 0.32, ca) - smoothstep(0.32, 0.5, ca);
            float rg = pow(0.5 + 0.5 * sin(length(w.xz - vec2(3.0, -2.0)) * 1.6 - uTime * 1.8), 12.0) * gn(w * 0.3 + uTime * 0.05);
            float foam = smoothstep(0.02, 0.10, vColor.b - vColor.r) * (1.0 - smoothstep(0.11, 0.26, vColor.b - vColor.r));
            float fWave = smoothstep(0.35, 0.72, gn(w * 2.1 + vec3(uTime * 0.35, 0.0, -uTime * 0.28)));
            float spk = pow(max(cs, 0.0), 1.5) * 0.48;
            totalEmissiveRadiance += (vec3(0.32, 0.86, 0.96) * (cs * 0.38 + rg * 0.28) + vec3(0.72, 0.97, 1.0) * spk) * wet * (TH == 0 ? 0.62 : 0.95) + vec3(0.75, 0.96, 1.0) * foam * fWave * (TH == 0 ? 0.32 : 0.46); /* NB58: shoreline foam + layered caustics */
          }` : ''}
        }
        if (TH == 2) { // mycelium bioluminescence: thin veins with slow travelling pulses
          float n = gn(w * 0.7) ${hi ? '+ 0.5 * gn(w * 1.9)' : ''};
          float vein = 1.0 - smoothstep(0.0, ${hi ? '0.03' : '0.04'}, abs(n - ${hi ? '0.75' : '0.5'}));
          float pulse = 0.35 + 0.65 * pow(0.5 + 0.5 * sin(uTime * 1.6 - length(w) * 0.35 + n * 6.0), 3.0);
          totalEmissiveRadiance += mix(vec3(0.18, 0.98, 0.88), vec3(0.82, 0.42, 1.0), gn(w * 0.09)) * vein * pulse * 0.72;
        }
        if (TH == 3) { // ember: lava cracks that breathe
          vec3 fl = vec3(sin(uTime * 0.11) * 0.6, uTime * 0.09, cos(uTime * 0.07) * 0.6); // slow lava drift
          float n = gn(w * 0.62 + fl) ${hi ? '+ 0.45 * gn(w * 1.7 - fl * 2.0)' : ''};
          float crack = 1.0 - smoothstep(0.0, ${hi ? '0.035' : '0.045'}, abs(n - ${hi ? '0.72' : '0.5'}));
          float breathe = 0.55 + 0.45 * sin(uTime * 1.7 + w.y * 0.4 + n * 5.0);
          vec3 hot = mix(vec3(1.0, 0.30, 0.05), vec3(1.0, 0.78, 0.25), pow(crack, 3.0) * breathe);
          totalEmissiveRadiance += hot * crack * breathe * 1.0 + vec3(0.25, 0.05, 0.0) * smoothstep(0.55, 0.9, n) * 0.25;
          ${hi ? `{ /* NB27b: broad molten rivers that flow (advected noise), brighter cores, slow pulses running along them */
            vec3 fq = w * 0.22 + vec3(0.0, -uTime * 0.05, uTime * 0.035); float rv = gn(fq) + 0.35 * gn(fq * 2.7 + vec3(uTime * 0.08, 0.0, 0.0));
            float river = 1.0 - smoothstep(0.0, 0.075, abs(rv - 0.68));
            float flow = 0.6 + 0.4 * sin(dot(w, vec3(0.5, 0.3, 0.4)) * 1.3 - uTime * 2.2 + rv * 9.0);
            totalEmissiveRadiance += mix(vec3(1.0, 0.34, 0.04), vec3(1.0, 0.92, 0.48), pow(river, 3.2)) * river * flow * 1.5;
            diffuseColor.rgb *= 0.88 * (1.0 - river * 0.65); }` : ''} /* Low: off */
        }
      }`)
      .replace('#include <opaque_fragment>', `{
        vec3 vv = normalize(vViewPosition); float fr = 1.0 - clamp(abs(dot(normal, vv)), 0.0, 1.0);
        float lit = 0.5;
        #if NUM_DIR_LIGHTS > 0
        vec3 Ld = directionalLights[0].direction; lit = clamp(dot(normal, Ld) * 0.5 + 0.5, 0.0, 1.0);
        #else
        vec3 Ld = vec3(0.0, 1.0, 0.0);
        #endif
        // crisp cartoon rim: a band at the silhouette, brighter on the sun side
        outgoingLight += uRim * smoothstep(0.48, 0.94, fr) * (0.20 + 0.38 * lit);
        ${hi ? `/* NB63 High: richer obsidian-cool shadow depth + subtle sunlit micro-specular pop */
        outgoingLight = mix(outgoingLight, outgoingLight * vec3(0.84, 0.88, 1.08), (1.0 - lit) * 0.28);
        float spH = pow(max(dot(normal, normalize(Ld + vv)), 0.0), 42.0);
        outgoingLight += uRim * spH * 0.11 * lit;` : ''}
        #if TH <= 1
        { // water: noise-broken sun glints + a broad sheen on the bluer low-lying colours
          float wet = smoothstep(0.05, 0.25, vColor.b - vColor.r);
          /* NB37: finer, twinkling sun sparkles (the old ones were big white flakes) along a soft sun path; tinted by the world's sun */
          vec3 q = vWP * 6.2 + vec3(uTime * 0.9, uTime * 0.2, -uTime * 0.7);
          ${rich ? 'vec3 n2 = normalize(normal + (vec3(gn(q), gn(q + 5.2), gn(q + 9.7)) - 0.5) * 0.42);' : 'vec3 n2 = normalize(normal + vec3(sin(q.x * 1.7 + q.z), sin(q.z * 1.3 - q.y * 0.7), cos(q.y * 1.1 + q.x * 0.9)) * 0.12);'}
          vec3 H = normalize(Ld + vv); float g = pow(max(dot(n2, H), 0.0), 260.0);
          float tw = 0.55 + 0.45 * sin(uTime * 7.0 + dot(vWP, vec3(13.1, 7.7, 11.3)));
          float glint = smoothstep(0.25, 0.8, g) * tw * ${rich ? 'smoothstep(0.3, 0.65, gn(q * 1.3 + 4.0))' : '0.6'};
          float sheen = pow(max(dot(normal, H), 0.0), ${rich ? '18.0' : '10.0'});
          #if NUM_DIR_LIGHTS > 0
          vec3 sunC = directionalLights[0].color / max(0.001, max(directionalLights[0].color.r, max(directionalLights[0].color.g, directionalLights[0].color.b)));
          #else
          vec3 sunC = vec3(1.0, 0.96, 0.88);
          #endif
          outgoingLight += (mix(vec3(1.0), sunC, 0.35) * glint * ${rich ? '0.75' : '0.45'} + mix(vec3(0.5, 0.8, 0.95), sunC, 0.4) * sheen * ${rich ? '0.16' : '0.08'}) * wet;
          /* NB27b: fresnel sky reflection on open water (grazing angles pick up the sky colour), plus slow wave bands */
          ${hi ? `float wf = pow(fr, 2.4); outgoingLight = mix(outgoingLight, mix(vec3(0.42, 0.72, 0.95), uRim, 0.35), wf * 0.32 * wet);` : ''}
          ${hi ? 'outgoingLight += vec3(0.25, 0.55, 0.65) * pow(0.5 + 0.5 * sin(dot(vWP, vec3(0.9, 0.4, 0.7)) * 1.4 - uTime * 1.2 + gn(vWP * 0.4) * 4.0), 8.0) * 0.12 * wet;' : ''}
        }
        #endif
      }\n#include <opaque_fragment>`);
  };
  m.customProgramCacheKey = () => 'planet3' + theme + hi + (rich ? 'r' : '');
  return m;
}

/** fade an atmosphere out as the camera gets close (it only reads from afar; never hazes the planet you stand on) */
export function fadeAtmosphere(a: THREE.Mesh, cam: THREE.Vector3) { const R = a.userData.r as number; const d = cam.distanceTo(a.position); (a.material as THREE.ShaderMaterial).uniforms.uS.value = (a.userData.s as number) * THREE.MathUtils.smoothstep(d, R + 9, R * 2 + 14); a.visible = d > R + 9; }
/** Fresnel atmosphere shell for sphere planets (additive, front faces only, so the camera never sits in haze). */
export function atmosphere(radius: number, color: number, strength = 1): THREE.Mesh {
  const m = new THREE.ShaderMaterial({
    uniforms: { uC: { value: new THREE.Color(color) }, uS: { value: 0 } },
    vertexShader: `varying vec3 vN; varying vec3 vV; void main(){ vec4 mv = modelViewMatrix * vec4(position,1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform vec3 uC; uniform float uS; varying vec3 vN; varying vec3 vV; void main(){ float f = 1.0 - clamp(dot(normalize(vN), normalize(vV)), 0.0, 1.0); ${GQ.level === 'high' ? 'float f2 = f * f, f4 = f2 * f2; float a = (pow(f, 2.2) * 0.85 + f4 * f2 * f * 0.9) * uS * 1.2; vec3 c = mix(uC, vec3(1.0), f4 * f4 * f * 0.45); gl_FragColor = vec4(c * a, a);' : 'float a = pow(f, 2.6) * uS; gl_FragColor = vec4(uC * a, a);'} /* NB27b: broad halo + bright limb */ \n#include <colorspace_fragment>\n }`,
    transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, toneMapped: false,
  });
  const mesh = new THREE.Mesh(new THREE.IcosahedronGeometry(radius, 4), m); mesh.raycast = () => {}; mesh.renderOrder = 2; mesh.userData.s = strength; mesh.userData.r = radius; return mesh;
}

// ---------------- blob shadow ----------------
let blobTex: THREE.Texture | null = null; // shared; tagged keep
export function blobTexture() { if (!blobTex) blobShadow(1).geometry.dispose(); return blobTex!; }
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
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull || m.userData.ink || m.userData.noOutline || (skip && skip(o))) return; const t = m.geometry.type; if (t === 'ExtrudeGeometry' || t === 'ShapeGeometry' || t === 'CircleGeometry' || t === 'PlaneGeometry' || t === 'TorusGeometry') return; list.push(m); });
  for (const m of list) { const h = new THREE.Mesh(m.geometry, mat); h.userData.hull = true; h.raycast = () => {}; m.add(h); }
  return mat;
}

// ---------------- particles ----------------
export interface Emit { p: THREE.Vector3; n?: THREE.Vector3; count: number; color: number | THREE.Color; speed?: number; spread?: number; life?: number; size?: number; grav?: number; drag?: number; ring?: boolean; dir?: THREE.Vector3; jitter?: number }
/** GPU particles: motion is analytic in the vertex shader (drag + gravity closed form), so the CPU only writes the
 *  slots an emit touches (partial buffer uploads) and nothing at all while bursts fly. Same emit() API as before. */
export class Particles {
  N: number; private p0: Float32Array; private v0: Float32Array; private g0: Float32Array; private tl: Float32Array; private col: Float32Array;
  geo = new THREE.BufferGeometry(); points: THREE.Points; next = 0; live = 0; private t = 0; private dead = 0; private dirty: [number, number][] = [];
  private uT = { value: 0 };
  constructor(N: number) {
    this.N = N; const f = (k: number) => new Float32Array(N * k);
    this.p0 = f(3); this.v0 = f(3); this.g0 = f(3); this.tl = f(4); this.col = f(3);
    for (let i = 0; i < N; i++) this.tl[i * 4] = -1e6; // never born
    const at = (a: Float32Array, k: number) => new THREE.BufferAttribute(a, k).setUsage(THREE.DynamicDrawUsage);
    this.geo.setAttribute('position', at(this.p0, 3)); this.geo.setAttribute('aV', at(this.v0, 3)); this.geo.setAttribute('aG', at(this.g0, 3));
    this.geo.setAttribute('aT', at(this.tl, 4)); this.geo.setAttribute('color', at(this.col, 3));
    this.geo.boundingSphere = new THREE.Sphere(new V(), 1e5);
    const mat = new THREE.ShaderMaterial({
      uniforms: { uScale: { value: 400 }, uT: this.uT }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: `attribute vec3 aV; attribute vec3 aG; attribute vec4 aT; attribute vec3 color; varying vec3 vC; varying float vA; uniform float uScale, uT;
        void main(){ float age = uT - aT.x, life = aT.y; vC = color;
          if (age < 0.0 || age >= life) { vA = 0.0; gl_PointSize = 0.0; gl_Position = vec4(2.0, 2.0, 2.0, 1.0); return; }
          float d = aT.w; vec3 p;
          if (d < 1e-3) p = position + aV * age + 0.5 * aG * age * age;
          else { float f = (1.0 - exp(-d * age)) / d; p = position + aV * f + aG * ((age - f) / d); }
          float k = 1.0 - age / life; vA = k < 0.3 ? k / 0.3 : 1.0;
          vec4 mv = modelViewMatrix * vec4(p, 1.0); gl_PointSize = aT.z * (0.4 + 0.6 * sqrt(k)) * uScale / max(0.5, -mv.z); gl_Position = projectionMatrix * mv; }`,
      fragmentShader: `varying vec3 vC; varying float vA; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5 || vA <= 0.0) discard; float a = smoothstep(0.5, 0.0, r); a *= a; gl_FragColor = vec4(vC * a * vA, a * vA);\n#include <colorspace_fragment>\n }`,
    });
    this.points = new THREE.Points(this.geo, mat); this.points.frustumCulled = false; this.points.renderOrder = 5; this.points.visible = false;
  }
  emit(e: Emit) {
    const c = e.color instanceof THREE.Color ? e.color : _ec.set(e.color);
    const n = e.n ?? Yv, sp = e.speed ?? 3, spread = e.spread ?? 1, life = e.life ?? 0.7, size = e.size ?? 0.35, g = e.grav ?? 0, dr = e.drag ?? 2;
    const count = Math.min(this.N, Math.max(1, Math.round(e.count * (GQ.level === 'high' ? 1 : 0.5)))); this.points.visible = true;
    const t = _et, b = _eb, d = _ed;
    t.crossVectors(n, Math.abs(n.y) < 0.9 ? Yv : Xv).normalize(); b.crossVectors(n, t);
    const first = this.next;
    for (let k = 0; k < count; k++) {
      const i = this.next; this.next = (this.next + 1) % this.N;
      if (e.ring) { const a = Math.random() * Math.PI * 2; d.copy(t).multiplyScalar(Math.cos(a)).addScaledVector(b, Math.sin(a)).addScaledVector(n, (Math.random() - 0.3) * spread * 0.4); }
      else if (e.dir) { d.copy(e.dir).add(_er.randomDirection().multiplyScalar(spread * 0.5)); }
      else { d.randomDirection(); if (d.dot(n) < 0) d.addScaledVector(n, -2 * d.dot(n)); d.lerp(n, 1 - spread).normalize(); }
      const s = sp * (0.55 + Math.random() * 0.6), j = e.jitter ?? 0.15;
      this.p0[i * 3] = e.p.x + (Math.random() - 0.5) * j; this.p0[i * 3 + 1] = e.p.y + (Math.random() - 0.5) * j; this.p0[i * 3 + 2] = e.p.z + (Math.random() - 0.5) * j;
      this.v0[i * 3] = d.x * s; this.v0[i * 3 + 1] = d.y * s; this.v0[i * 3 + 2] = d.z * s;
      this.g0[i * 3] = -n.x * g; this.g0[i * 3 + 1] = -n.y * g; this.g0[i * 3 + 2] = -n.z * g;
      const hue = 0.92 + Math.random() * 0.16;
      this.col[i * 3] = Math.min(1, c.r * hue); this.col[i * 3 + 1] = Math.min(1, c.g * hue); this.col[i * 3 + 2] = Math.min(1, c.b * hue);
      const L = life * (0.7 + Math.random() * 0.6);
      this.tl[i * 4] = this.t; this.tl[i * 4 + 1] = L; this.tl[i * 4 + 2] = size * (0.6 + Math.random() * 0.8); this.tl[i * 4 + 3] = dr;
      this.dead = Math.max(this.dead, this.t + L);
    }
    if (first + count <= this.N) this.dirty.push([first, count]); else { this.dirty.push([first, this.N - first]); this.dirty.push([0, first + count - this.N]); }
  }
  update(dt: number) {
    this.t += dt; this.uT.value = this.t; const alive = this.t < this.dead; this.live = alive ? 1 : 0; this.points.visible = alive;
    if (!this.dirty.length) return;
    const A = this.geo.attributes, K: [string, number][] = [['position', 3], ['aV', 3], ['aG', 3], ['aT', 4], ['color', 3]];
    for (const [nm, k] of K) { const at = A[nm] as THREE.BufferAttribute; at.clearUpdateRanges(); for (const [s0, c] of this.dirty) at.addUpdateRange(s0 * k, c * k); at.needsUpdate = true; }
    this.dirty.length = 0;
  }
  clear() { this.dead = 0; for (let i = 0; i < this.N; i++) this.tl[i * 4] = -1e6; this.dirty = [[0, this.N]]; this.points.visible = false; }
}

const _sunD = new V();
const _ec = new THREE.Color(), _et = new V(), _eb = new V(), _ed = new V(), _er = new V(), Xv = new V(1, 0, 0);
// ---------------- fireflies + star bits (GPU-animated) ----------------
const STARBITS = [0xffe14a, 0xff7ac8, 0x6fd3ff, 0x8cff7a, 0xc89aff, 0xffffff];
/** drifting glow motes, a share of them drawn as multicolour twinkling 4-point star bits */
export function fireflies(center: THREE.Vector3, r0: number, r1: number, n: number, color: number, bits = 0.4): THREE.Points {
  const pos = new Float32Array(n * 3), ph = new Float32Array(n), col = new Float32Array(n * 3), kind = new Float32Array(n), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const d = new V().randomDirection(); if (d.y < -0.2) d.y = -d.y; const r = r0 + Math.random() * (r1 - r0); pos.set([center.x + d.x * r, center.y + d.y * r, center.z + d.z * r], i * 3); ph[i] = Math.random() * 100;
    const star = Math.random() < bits; kind[i] = star ? 1 : 0; c.setHex(star ? STARBITS[Math.floor(Math.random() * STARBITS.length)] : color); col.set([c.r, c.g, c.b], i * 3); }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(pos, 3)); g.setAttribute('phase', new THREE.BufferAttribute(ph, 1));
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('kind', new THREE.BufferAttribute(kind, 1));
  const m = new THREE.ShaderMaterial({
    uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false,
    vertexShader: `attribute float phase; attribute float kind; attribute vec3 color; uniform float uTime; varying float vA; varying vec3 vC; varying float vK; varying float vR;
      void main(){ vec3 p = position + vec3(sin(uTime*0.6+phase), sin(uTime*0.8+phase*1.3)*0.6, cos(uTime*0.5+phase*0.7)) * 0.9;
      vC = color; vK = kind; vR = uTime * (0.6 + fract(phase) * 0.8) + phase;
      vec4 mv = modelViewMatrix * vec4(p,1.0); vA = pow(0.5+0.5*sin(uTime*2.3+phase*3.1), 4.0);
      gl_PointSize = (kind > 0.5 ? (${GQ.level === 'high' && !PHONE ? '26.0 + 12.0*vA' : '15.0 + 9.0*vA'}) : (14.0 + 10.0*vA)) * 40.0 / max(1.0, -mv.z); gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `varying float vA; varying vec3 vC; varying float vK; varying float vR; void main(){ vec2 d = gl_PointCoord - 0.5; float r = length(d); if (r > 0.5) discard;
      float a;
      if (vK > 0.5) { float cs = cos(vR), sn = sin(vR); vec2 q = abs(mat2(cs, -sn, sn, cs) * d);
        float arm = max(exp(-q.x * 26.0) * exp(-q.y * 5.0), exp(-q.y * 26.0) * exp(-q.x * 5.0)); a = clamp(arm * 1.2 + exp(-r * r * 90.0), 0.0, 1.0) * smoothstep(0.5, 0.3, r);
        gl_FragColor = vec4(mix(vC, vec3(1.0), exp(-r * r * 160.0)) * a * (0.55 + 0.6 * vA), a); }
      else { a = smoothstep(0.5,0.0,r); a*=a; gl_FragColor = vec4(vC*a*(0.25+vA), a); }
      \n#include <colorspace_fragment>\n }`,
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
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull || m.userData.ink || m.userData.noOutline || (skip && skip(m))) return;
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


// ---------------- M8: boss shading. Boss rigs were flat MeshBasic colours; this gives their solid parts the soft-toon light,
// cool shadow and rim of the rest of the cast, in place (the material objects stay the same, so fights that recolour or
// flash them keep working). Bright, saturated "glow" parts and see-through shields stay unlit.
/** M8: the counterfeit-isle shimmer. Wraps a planet material (keeping its own patch) with drifting violet scan bands, an
 *  iridescent sheen and rare sliced glitches. u.value 1 = counterfeit, 0 = seam shut (looks like the plain material). */
export function counterfeitShimmer(m: THREE.Material, u: { value: number }): THREE.Material {
  const c = m.clone(); const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  c.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.uniforms.uShim = u; sh.uniforms.uTime = shared.uTime;
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uShim; uniform float uTime;\nfloat shH(float x){return fract(sin(x*91.345)*43758.5453);}')
      .replace('#include <begin_vertex>', `#include <begin_vertex>
      { float sl = step(0.955, shH(floor(position.y * 3.0) + floor(uTime * 7.0))); transformed.x += uShim * sl * (shH(floor(uTime * 11.0)) - 0.5) * 0.7; }`);
    const hasWP = sh.fragmentShader.includes('varying vec3 vWP');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform float uShim;' + (sh.fragmentShader.includes('uniform float uTime') ? '' : ' uniform float uTime;'))
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { vec2 sp = gl_FragCoord.xy; float y = ${hasWP ? 'vWP.y * 2.2' : 'sp.y * 0.03'};
        float band = smoothstep(0.80, 0.86, fract(y - uTime * 1.3)) * (1.0 - smoothstep(0.92, 0.98, fract(y - uTime * 1.3)));
        float fine = step(0.5, fract(sp.y * 0.5)) * 0.06;
        vec3 iri = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + y * 0.15 + uTime * 0.25));
        vec3 c0 = gl_FragColor.rgb;
        gl_FragColor.rgb = mix(c0, c0 * (0.88 + 0.24 * iri) + vec3(0.55, 0.35, 0.9) * band * 0.4 - fine, uShim); }`); };
  c.customProgramCacheKey = () => key() + '|shim'; return c;
}
/** M8c: ghost isles read as "remembered": translucent, a pale rim and a slow breathing veil (still solid ground, still one draw each) */
export function rememberedShader(m: THREE.Material): THREE.Material {
  const c = m.clone(); const prev = m.onBeforeCompile, key = m.customProgramCacheKey.bind(m);
  c.transparent = true; c.depthWrite = true; c.userData.ghost = true; /* intentional: remembered isles are translucent by design (M15 audit exempt) */
  c.onBeforeCompile = (sh, r) => { prev.call(m, sh, r); sh.uniforms.uTime = shared.uTime;
    const hasWP = sh.fragmentShader.includes('varying vec3 vWP'), hasN = sh.fragmentShader.includes('vNormal');
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>' + (sh.fragmentShader.includes('uniform float uTime') ? '' : '\nuniform float uTime;'))
      .replace('#include <dithering_fragment>', `#include <dithering_fragment>
      { float rim = ${hasN ? 'pow(1.0 - abs(normalize(vNormal).z), 2.2)' : '0.3'};
        float veil = 0.5 + 0.5 * sin(${hasWP ? 'vWP.y * 1.7 + vWP.x * 0.6' : 'gl_FragCoord.y * 0.02'} - uTime * 0.9);
        vec3 pale = vec3(0.72, 0.84, 1.0);
        gl_FragColor.rgb = mix(gl_FragColor.rgb, pale, 0.35 + 0.15 * veil) + pale * rim * 0.55;
        gl_FragColor.a = clamp(0.5 + 0.12 * veil + 0.38 * rim, 0.0, 1.0); }`); };
  c.customProgramCacheKey = () => key() + '|ghost'; return c;
}
export function bossShade(root: THREE.Object3D) {
  const done = new Set<THREE.Material>();
  const hiQ = GQ.level === 'high';
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull) return;
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as THREE.MeshBasicMaterial[]) {
      if (done.has(mt) || !(mt as any).isMeshBasicMaterial || mt.wireframe || (mt.transparent && mt.opacity < 0.9) || mt.vertexColors) continue;
      if (mt.onBeforeCompile !== THREE.Material.prototype.onBeforeCompile) continue; const c = mt.color, hi = Math.max(c.r, c.g, c.b), lo = Math.min(c.r, c.g, c.b);
      if (hi >= 0.72 && hi - lo >= 0.36) continue; done.add(mt);
      mt.onBeforeCompile = sh => { sh.uniforms.uHeroRim = heroRim;
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vBN; varying vec3 vBV;')
          .replace('#include <project_vertex>', '#include <project_vertex>\nvBN = normalize(normalMatrix * normal); vBV = -mvPosition.xyz;');
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nuniform vec3 uHeroRim; varying vec3 vBN; varying vec3 vBV;')
          .replace('#include <opaque_fragment>', `{ vec3 n = normalize(vBN), v = normalize(vBV);
            vec3 L1 = normalize(vec3(0.36, 0.80, 0.48));
            float l = dot(n, L1);
            float band = smoothstep(-0.08, 0.10, l) * 0.68 + smoothstep(0.48, 0.64, l) * 0.32;
            vec3 hv = normalize(L1 + v);
            float spec = smoothstep(0.84, 0.94, max(dot(n, hv), 0.0)) * ${hiQ ? '0.36' : '0.24'};
            float fr = pow(1.0 - clamp(abs(dot(n, v)), 0.0, 1.0), ${hiQ ? '2.2' : '2.5'});
            outgoingLight = mix(outgoingLight * vec3(0.28, 0.27, 0.48), outgoingLight * 1.22, band) + vec3(spec * 1.22) * mix(vec3(1.0), uHeroRim, 0.38);
            ${hiQ ? 'vec3 iri = 0.5 + 0.5 * cos(6.2831 * (vec3(0.0, 0.33, 0.67) + fr * 0.65 + n.y * 0.25)); outgoingLight += mix(uHeroRim, iri, 0.32) * fr * 0.68;' : 'outgoingLight += uHeroRim * fr * 0.50;'} }
#include <opaque_fragment>`); };
      mt.customProgramCacheKey = () => 'bossShade57_' + (hiQ ? 'h' : 'l'); mt.needsUpdate = true; } });
}

/** M8+NB57: the full boss dressing, once per rig: sculpted obsidian-iridescent toon shading, ink outline (High), bloom on glow parts, crisp Fresnel rim */
export function dressRig(g: THREE.Object3D) { if (g.userData.dressed) return g; g.userData.dressed = true; bossShade(g);
  if (GQ.level === 'high') outline(g, 0.03, 0x0b0d18, o => ((o as THREE.Mesh).material as THREE.Material)?.transparent === true);
  glowBright(g, 0.52); rimLight(g, GQ.level === 'high' ? 0.56 : 0.42, 2.3); return g; }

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
  /* M8: every world has its own silhouette set (Acts II–IV used to borrow the Act I sets) */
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
  // ---- M8: Act II–IV skylines ----
  const Cy = (rt: number, rb: number, h: number, n = 6, x = 0, z = 0, y = 0) => { const g = new THREE.CylinderGeometry(rt, rb, h, n); g.translate(x, y + h / 2, z); return g; };
  const Co = (r: number, h: number, n = 5, x = 0, z = 0, y = 0) => { const g = new THREE.ConeGeometry(r, h, n); g.translate(x, y + h / 2, z); return g; };
  const Bx = (w: number, h: number, d: number, x = 0, y = 0, z = 0) => { const g = new THREE.BoxGeometry(w, h, d); g.translate(x, y + h / 2, z); return g; };
  if (id === 'waystone') ring(10, az => { const el = -0.08 + rnd() * 0.2, s = 1 + rnd() * 1.2; /* standing stones and cairns on low hills */
      const hill = new THREE.SphereGeometry(18, 9, 4, 0, Math.PI * 2, 0, Math.PI / 2); hill.scale(1, 0.35, 0.6); put(hill, az, el, s);
      for (let k = 0; k < 3; k++) { const h = 10 + rnd() * 12; const st = Bx(3.2, h, 2, (k - 1) * 8, 2); st.rotateZ((rnd() - 0.5) * 0.15); put(st, az, el, s); }
      if (rnd() > 0.5) { put(Bx(20, 2.4, 2.4, 0, 22), az, el, s); } });
  else if (id === 'mossmere') ring(11, az => { const el = -0.1 + rnd() * 0.2, s = 1 + rnd() * 1.3; /* mossy hummocks and drooping willows */
      const hm = new THREE.SphereGeometry(12 + rnd() * 6, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2); hm.scale(1, 0.5, 0.7); put(hm, az, el, s);
      const tr = Cy(1.2, 1.8, 20, 5, 4, 0, 4); put(tr, az, el, s); const crown = new THREE.SphereGeometry(9, 8, 5); crown.scale(1, 0.75, 0.8); crown.translate(4, 27, 0); put(crown, az, el, s);
      for (let k = 0; k < 4; k++) put(Cy(0.5, 0.2, 12, 3, -2 + k * 4, 2, 15), az, el, s); });
  else if (id === 'meadow') ring(9, az => { const el = -0.1 + rnd() * 0.18, s = 1.1 + rnd() * 1.2; /* rolling hills and windmills */
      const hl = new THREE.SphereGeometry(26, 10, 4, 0, Math.PI * 2, 0, Math.PI / 2); hl.scale(1, 0.3, 0.5); put(hl, az, el, s);
      if (rnd() > 0.35) { put(Cy(1.6, 3, 18, 6, 6, 0, 6), az, el, s); put(Co(3.4, 4, 6, 6, 0, 24), az, el, s);
        for (let b = 0; b < 4; b++) { const bl = new THREE.BoxGeometry(1.2, 13, 0.4); bl.translate(0, 6.5, 0); bl.rotateZ(b * Math.PI / 2 + rnd()); bl.translate(6, 22, 3.2); put(bl, az, el, s); } } });
  else if (id === 'reeds') ring(13, az => { const el = -0.12 + rnd() * 0.2, s = 1 + rnd() * 1.3; /* bamboo stands and a torii */
      for (let k = 0; k < 5; k++) { const h = 24 + rnd() * 26; put(Cy(0.8, 1, h, 5, (rnd() - 0.5) * 20, (rnd() - 0.5) * 4), az, el, s); put(Co(3, 6, 3, (rnd() - 0.5) * 20, 0, h * 0.8), az, el, s); }
      if (rnd() > 0.6) { for (const x of [-7, 7]) put(Cy(1, 1.2, 18, 6, x), az, el, s); put(Bx(22, 1.8, 2, 0, 18), az, el, s); put(Bx(18, 1, 1.4, 0, 14.5), az, el, s); } });
  else if (id === 'drift') ring(12, az => { const el = -0.14 + rnd() * 0.24, s = 1 + rnd() * 1.4; /* far lily rafts with floating lanterns */
      put(new THREE.CylinderGeometry(12, 12, 0.8, 12, 1, false, 0.4, Math.PI * 2 - 0.8), az, el, s, 0.2);
      for (let k = 0; k < 3; k++) { const ln = Bx(2.4, 3.4, 2.4, (rnd() - 0.5) * 18, 8 + rnd() * 16, (rnd() - 0.5) * 4); put(ln, az, el, s); } });
  else if (id === 'frostveil') ring(12, az => { const el = -0.15 + rnd() * 0.2, s = 1 + rnd() * 1.6; const h = 30 + rnd() * 44; /* ice peaks with snow shoulders */
      put(Co(14 + rnd() * 8, h, 6), az, el, s); put(Co(7, h * 0.55, 5, 13, 2), az, el, s); put(Co(9, h * 0.4, 5, -14, -1), az, el, s); });
  else if (id === 'sunfield') ring(10, az => { const el = -0.12 + rnd() * 0.16, s = 1.1 + rnd() * 1.3; /* mesas and sun obelisks */
      const h = 12 + rnd() * 14; put(Cy(15, 18, h, 7), az, el, s); put(Cy(9, 12, h * 0.6, 6, 0, 0, h), az, el, s);
      if (rnd() > 0.45) { put(Cy(1, 2, 34, 4, 22), az, el, s); put(Co(2, 4, 4, 22, 0, 34), az, el, s); } });
  else if (id === 'vault') ring(9, az => { const el = -0.05 + rnd() * 0.3, s = 1 + rnd() * 1.2; /* stacked turning cubes */
      let y = 0; for (let k = 0; k < 3 + Math.floor(rnd() * 3); k++) { const w = 14 - k * 2.2; const bx = Bx(w, w, w, (rnd() - 0.5) * 4, y); bx.rotateY(k * 0.4); put(bx, az, el, s); y += w; } });
  else if (id === 'toll') ring(10, az => { const el = -0.08 + rnd() * 0.2, s = 1 + rnd() * 1.2; /* toll gates and arched bridges */
      for (const x of [-10, 10]) { put(Bx(5, 20, 5, x), az, el, s); put(Co(4.2, 5, 4, x, 0, 20), az, el, s); }
      put(Bx(16, 3, 3, 0, 14), az, el, s); const arch = new THREE.TorusGeometry(14, 1.6, 4, 10, Math.PI); arch.translate(0, -6, 0); put(arch, az, el - 0.04, s); });
  else if (id === 'root') ring(8, az => { const el = -0.1 + rnd() * 0.2, s = 1.2 + rnd() * 1.3; /* giant trees with arching roots */
      put(Cy(3, 5, 34, 6), az, el, s); const cr = new THREE.SphereGeometry(16, 9, 6); cr.scale(1, 0.7, 0.8); cr.translate(0, 40, 0); put(cr, az, el, s);
      for (let k = 0; k < 3; k++) { const rt = new THREE.TorusGeometry(8, 1.4, 4, 8, Math.PI); rt.rotateY(k * 1.1); put(rt, az, el, s); } });
  else if (id === 'echoes') ring(11, az => { const el = -0.1 + rnd() * 0.2, s = 1 + rnd() * 1.3; /* forge halls and chimneys */
      put(Bx(22, 10, 10), az, el, s); put(Co(13, 6, 4, 0, 0, 10), az, el, s);
      for (let k = 0; k < 2; k++) put(Cy(1.8, 2.4, 20 + rnd() * 18, 6, -7 + k * 12, 1), az, el, s); });
  else if (id === 'epoch') ring(9, az => { const el = -0.06 + rnd() * 0.3, s = 1 + rnd() * 1.4; /* monoliths circled by era rings */
      put(Bx(6, 34 + rnd() * 16, 3), az, el, s); const rg = new THREE.TorusGeometry(10, 0.8, 4, 16); rg.rotateX(Math.PI / 2 + (rnd() - 0.5) * 0.6); rg.translate(0, 20, 0); put(rg, az, el, s); });
  else if (id === 'current') ring(12, az => { const el = -0.14 + rnd() * 0.3, s = 1 + rnd() * 1.4; /* curling waves and spiral spouts */
      const wv = new THREE.TorusGeometry(10, 2.4, 5, 12, Math.PI * 1.3); wv.rotateZ(-0.3); put(wv, az, el, s);
      if (rnd() > 0.5) { for (let k = 0; k < 4; k++) put(Cy(2.6 - k * 0.5, 3 - k * 0.5, 7, 6, k * 1.2, 0, k * 7), az, el, s); } });
  else if (id === 'nebula') ring(14, az => { const el = -0.2 + rnd() * 0.6, s = 1 + rnd() * 1.4; /* crystal spires */
      for (let k = 0; k < 3; k++) { const h = 14 + rnd() * 26; const c = new THREE.OctahedronGeometry(1); c.scale(3 + rnd() * 2, h / 2, 3); c.rotateZ((rnd() - 0.5) * 0.5); c.translate((k - 1) * 7, h / 2, 0); put(c, az, el, s); } });
  else if (id === 'deeds') ring(10, az => { const el = -0.02 + rnd() * 0.34, s = 0.9 + rnd() * 1.1; /* far deed isles flying banners */
      isle(az, el, s, () => { put(Cy(0.5, 0.5, 16, 4, 2, 0, 1), az, el, s); const fl = new THREE.BoxGeometry(7, 4, 0.4); fl.translate(5.6, 14, 0); put(fl, az, el, s);
        if (rnd() > 0.5) { put(Bx(6, 5, 6, -4, 1), az, el, s); put(Co(5, 3.5, 4, -4, 0, 6), az, el, s); } }); });
  else if (id === 'continent') ring(12, az => { const el = -0.1 + rnd() * 0.16, s = 1.2 + rnd() * 1.4; const h = 18 + rnd() * 26; /* far ranges with Gate pylons */
      put(Co(22 + rnd() * 10, h, 7), az, el, s); put(Co(12, h * 0.7, 6, 18, 3), az, el, s);
      if (rnd() > 0.5) { put(Cy(1.4, 2, 30, 4, -20), az, el, s); const hd = new THREE.OctahedronGeometry(2.6); hd.translate(-20, 33, 0); put(hd, az, el, s); } });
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
  const mul = new THREE.ShaderMaterial({ uniforms: { uTint: { value: new THREE.Color(1, 1, 1) }, uVig: { value: 0.38 }, uGrain: { value: 0 }, uAsp: { value: 1.7 }, uTime: shared.uTime, uCor: { value: 0 } },
    depthTest: false, depthWrite: false, transparent: true, toneMapped: false, premultipliedAlpha: true,
    blending: THREE.CustomBlending, blendEquation: THREE.AddEquation, blendSrc: THREE.ZeroFactor, blendDst: THREE.SrcColorFactor,
    vertexShader: vs,
    fragmentShader: `uniform vec3 uTint; uniform float uVig, uGrain, uAsp, uTime, uCor; varying vec2 vUv;
      float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
      void main(){ vec2 q = (vUv - 0.5) * vec2(uAsp, 1.0); float r = length(q) / (0.5 * sqrt(uAsp * uAsp + 1.0));
        float vig = 1.0 - uVig * smoothstep(0.38, 1.05, r);
        float g = 1.0 + uGrain * (h(gl_FragCoord.xy + fract(uTime * 7.13) * 917.0) - 0.5);
        vec3 c = uTint * vig * g;
        if (uCor > 0.001) { float sl = 0.5 + 0.5 * sin(gl_FragCoord.y * 1.7 + uTime * 30.0); c *= 1.0 - uCor * 0.07 * sl; c *= mix(vec3(1.0), vec3(1.06, 0.86, 1.1), uCor * smoothstep(0.45, 1.05, r)); } /* NB27: corrupted ground, cheap tier: scanlines + violet edge */
        gl_FragColor = vec4(c, 1.0); }` });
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
  private fpsT = 0; private fpsN = 0; private slow = 0; private good = 0; private downs = 0; private ft: number[] = []; private lastT = 0; private winT = 0; p95 = 0; fps = 60;
  private sceneRT: THREE.WebGLRenderTarget | null = null; private brightM!: THREE.ShaderMaterial; private finalM!: THREE.ShaderMaterial; post = false; calls = 0; tris = 0; private clear = new THREE.Color(0x0a0818);
  onLevel?: (l: 'high' | 'low') => void;
  rays: THREE.Mesh; private raysMat: THREE.ShaderMaterial; silhouette: THREE.Mesh | null = null;
  private gMul: THREE.ShaderMaterial; private gAdd: THREE.ShaderMaterial;
  constructor(public renderer: THREE.WebGLRenderer, public scene: THREE.Scene, public camera: THREE.PerspectiveCamera, setting: Quality) {
    renderer.toneMapping = THREE.NeutralToneMapping; renderer.toneMappingExposure = 1.05; renderer.outputColorSpace = THREE.SRGBColorSpace;
    renderer.info.autoReset = false;
    GQ.setting = setting; { const g0 = setting === 'auto' ? Gfx.guess() : setting; GQ.level = g0 === 'low' ? 'low' : 'high'; GQ.mid = g0 === 'medium'; }
    renderer.shadowMap.type = THREE.PCFSoftShadowMap; renderer.shadowMap.autoUpdate = false; renderer.shadowMap.enabled = false;
    // lights: hemisphere fill + warm key + cool rim from behind
    this.hemi = new THREE.HemisphereLight(0xbfe9ff, 0x2a2050, 0.85); scene.add(this.hemi);
    this.sun = new THREE.DirectionalLight(0xfff2d0, 1.45); this.sun.position.set(30, 50, 20); scene.add(this.sun); scene.add(this.sun.target);
    { /* NB37: real hero shadows (full High, desktop): a small 1024 shadow box that follows the hero; only rigs marked by castShadows() draw into it */
      const sh = this.sun.shadow, c = sh.camera as THREE.OrthographicCamera; sh.mapSize.set(1024, 1024); c.left = -6.5; c.right = 6.5; c.top = 6.5; c.bottom = -6.5; c.near = 20; c.far = 75; sh.bias = -0.0008; sh.normalBias = 0.04; (sh as any).intensity = 0.62; c.updateProjectionMatrix(); }
    this.rimL = new THREE.DirectionalLight(0x8fd8ff, 0.9); this.rimL.position.set(-40, 10, -35); scene.add(this.rimL);
    // lights live on every layer so the bloom / occlusion passes see the same light state as the main pass
    // (otherwise every lit material in the glow layer flips programs twice per frame)
    for (const l of [this.hemi, this.sun, this.rimL]) l.layers.enableAll();
    // sky dome (follows the camera)
    this.skyMat = new THREE.ShaderMaterial({
      uniforms: { uTop: { value: new THREE.Color() }, uMid: { value: new THREE.Color() }, uBot: { value: new THREE.Color() }, uA: { value: new THREE.Color() }, uB: { value: new THREE.Color() }, uStar: { value: 1 }, uTime: shared.uTime, uHi: { value: 1 }, uRich: { value: 1 },
        uSun: { value: new V(30, 50, 20).normalize() }, uSunC: { value: new THREE.Color(0xfff0d6) },
        uP1: { value: new THREE.Vector4(0, 1, 0, 0.1) }, uP1a: { value: new THREE.Color() }, uP1b: { value: new THREE.Color() }, uRing: { value: 0 },
        uP2: { value: new THREE.Vector4(1, 0, 0, 0.04) }, uP2c: { value: new THREE.Color() },
        uGal: { value: new THREE.Vector4(0, 0.5, -1, 0.22) }, uGalT: { value: 0.4 }, uUp: { value: new V(0, 1, 0) }, uAtm: { value: new THREE.Color() }, uHz: { value: 0.2 } }, /* NB27b: spiral galaxy + local horizon glow */
      side: THREE.BackSide, depthWrite: false, depthTest: false, fog: false, toneMapped: false,
      vertexShader: `varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position,1.0); }`,
      fragmentShader: `uniform vec3 uTop, uMid, uBot, uA, uB, uSun, uSunC, uP1a, uP1b, uP2c, uUp, uAtm; uniform vec4 uP1, uP2, uGal; uniform float uStar, uTime, uHi, uRich, uRing, uGalT, uHz; varying vec3 vD; ${NOISE}
        // NB27b: a distant two-armed spiral galaxy (analytic: log-spiral arms, bulge, star knots; same on both tiers apart from the knots)
        void galaxy(inout vec3 col, vec3 d, vec4 G){ vec3 C = normalize(G.xyz); float b = dot(d, C); if (b < 0.6) return;
          vec3 t1 = normalize(cross(C, vec3(0.0, 1.0, 0.0001))), t2 = cross(C, t1); vec2 q = vec2(dot(d, t1), dot(d, t2)) / G.w;
          float ct = cos(uGalT), st = sin(uGalT); q = vec2(q.x * ct - q.y * st, q.x * st + q.y * ct); q.y /= 0.42; /* tilt: an ellipse on the sky */
          float r = length(q); if (r > 1.25) return; float th = atan(q.y, q.x);
          float arm = 0.5 + 0.5 * cos(2.0 * (th - log(max(r, 0.02)) * 2.6) - uTime * 0.01);
          float disk = exp(-r * 3.2) * (1.0 - smoothstep(0.85, 1.2, r));
          float knots = uRich > 0.5 ? smoothstep(0.62, 0.9, gn(vec3(q * 9.0, 1.7))) * pow(arm, 3.0) : 0.0;
          vec3 armC = mix(uB, uA, smoothstep(0.1, 0.7, r)) + 0.25;
          col += armC * disk * (0.12 + 0.75 * pow(arm, 2.2)) * 0.62 + vec3(1.0, 0.92, 0.8) * (exp(-r * r * 90.0) * 0.9 + exp(-r * 9.0) * 0.25) + vec3(0.85, 0.9, 1.0) * knots * disk * 0.6;
          if (uRich > 0.5) col *= 1.0 - 0.35 * smoothstep(0.55, 0.9, 1.0 - arm) * disk * smoothstep(0.08, 0.3, r); /* dust between the arms */
        }
        float fbm(vec3 p){ float s = 0.0, a = 0.5; for (int i = 0; i < 4; i++){ if (float(i) > 1.0 + 2.0*uHi) break; s += a * gn(p); p = p * 2.03 + 7.1; a *= 0.5; } return s; }
        // analytic distant planet: toon-lit banded sphere, rim + halo, optional ring plane (sorted against the sphere)
        void planet(inout vec3 col, vec3 d, vec4 P, vec3 ca, vec3 cb, float ring, float bands){
          vec3 C = P.xyz; float b = dot(d, C); if (b < cos(min(P.w * 2.2, 1.4))) return; float R = sin(P.w);
          float disc = b * b - (1.0 - R * R); float ang = acos(clamp(b, -1.0, 1.0)), edge = ang - P.w;
          vec3 pc = col; float a = 0.0, ts = 1e9;
          if (disc > 0.0) { ts = b - sqrt(disc); vec3 n = normalize(d * ts - C);
            float l = dot(n, uSun); float t = smoothstep(-0.06, 0.06, l) * 0.62 + smoothstep(0.42, 0.54, l) * 0.38;
            vec3 ax = normalize(vec3(0.25, 1.0, 0.15)); float lat = dot(n, ax);
            float bd = uRich > 0.5 ? (bands > 0.5 ? 0.5 + 0.5 * sin(lat * 13.0 + gn(n * 3.0) * 3.0) : smoothstep(0.45, 0.7, gn(n * 4.0 + 2.0))) : (bands > 0.5 ? 0.5 + 0.5 * sin(lat * 13.0 + n.x * 2.0) : 0.5 + 0.5 * sin(n.x * 5.0 + n.z * 3.0));
            vec3 base = mix(ca, cb, bd * 0.75);
            float fr = 1.0 - clamp(dot(n, -d), 0.0, 1.0);
            pc = base * (0.16 + 0.88 * t) + mix(ca, vec3(1.0), 0.5) * smoothstep(0.55, 1.0, fr) * (0.18 + 0.55 * max(l, 0.0));
            a = smoothstep(0.0, R * R * 0.04, disc); }
          if (ring > 0.5 && uHi > 0.5) { vec3 N = normalize(vec3(0.25, 1.0, 0.15)); float dn = dot(d, N);
            if (abs(dn) > 1e-4) { float tr = dot(C, N) / dn; if (tr > 0.0 && (tr < ts || a < 0.5)) { float rr = length(d * tr - C) / R;
              float rb = 0.55 + 0.45 * sin(rr * 38.0) * sin(rr * 11.0 + 1.0); float ra = smoothstep(1.35, 1.45, rr) * smoothstep(2.3, 2.15, rr) * rb * 0.85;
              pc = mix(pc, mix(cb, ca, 0.65) * 0.95, ra); a = max(a, ra); } } }
          col = mix(col, pc, a) + mix(ca, vec3(1.0), 0.3) * exp(-max(edge, 0.0) / (P.w * 0.2)) * 0.3 * step(0.0, edge) * (1.0 - a);
        }
        void main(){ vec3 d = normalize(vD); float h = d.y;
          vec3 col = mix(uBot, uMid, smoothstep(-0.7, 0.05, h)); col = mix(col, uTop, smoothstep(0.05, 0.95, h));
          float n = fbm(d * 2.3 + vec3(0.0, uTime * 0.004, 0.0)); float n2 = fbm(d * 3.7 + vec3(11.3, 2.0, -uTime * 0.003));
          float bx = abs(dot(d, normalize(vec3(0.3, 0.55, -0.78)))); float band = smoothstep(0.7, 0.0, bx), core = smoothstep(0.28, 0.0, bx);
          col += uA * smoothstep(0.40, 0.85, n) * (0.35 + 0.65 * band) * 0.92 + uB * smoothstep(0.48, 0.92, n2) * 0.62;
          { /* NB27b: a third, domain-warped layer of filaments (High), a cheap broad glow on Low */
            if (uRich > 0.5) { float w3 = fbm(d * 1.5 + vec3(n, n2, n * n2) * 2.2 + 4.7); float fil = smoothstep(0.52, 0.62, w3) * (1.0 - smoothstep(0.62, 0.8, w3));
              col += mix(uB, uA, n) * fil * 0.68 + mix(uA, uB, 0.5) * smoothstep(0.45, 0.8, w3) * 0.22;
              col *= 1.0 - smoothstep(0.55, 0.75, gn(d * 5.0 + 9.0)) * smoothstep(0.35, 0.6, n) * 0.35; }
          }
          // galactic band: a luminous core with dark dust lanes (dust lanes on High)
          col += mix(uA, vec3(1.0, 0.95, 0.9), 0.35) * (0.06 * band + 0.16 * core * core);
          if (uRich > 0.5) { float du = core > 0.0 ? smoothstep(0.30, 0.62, gn(d * 7.0 + 3.3) * 0.65 + gn(d * 15.0) * 0.35) : 0.0; col *= 1.0 - du * core * 0.55; }
          // dense star field, denser inside the band
          vec3 sp = d * 150.0; vec3 c = floor(sp); float r = gh(c);
          if (r > 1.0 - 0.012 * uStar * (1.0 + 2.2 * band)) { vec3 o = vec3(gh(c+1.3), gh(c+2.7), gh(c+5.1)); float dd = length(fract(sp) - o * 0.6 - 0.2); float tw = 0.6 + 0.4 * sin(uTime * (1.5 + r * 7.0) + r * 60.0);
            col += mix(vec3(1.0), mix(uA, uB, o.x) + 0.5, 0.35) * smoothstep(0.16, 0.0, dd) * tw * 1.3; }
          // bright coloured stars with 4-point flares (High)
          if (uRich > 0.5) { vec3 sp2 = d * 34.0; vec3 c2 = floor(sp2); float r2 = gh(c2 + 17.0);
            if (r2 > 1.0 - 0.05 * uStar) { vec3 o2 = vec3(gh(c2+3.1), gh(c2+4.7), gh(c2+8.3)); vec3 q = fract(sp2) - (o2 * 0.5 + 0.25);
              vec3 t1 = normalize(cross(d, vec3(0.0, 1.0, 0.0001))), t2 = cross(d, t1); float x = abs(dot(q, t1)), y = abs(dot(q, t2)), rr = length(vec2(x, y));
              float tw = 0.65 + 0.35 * sin(uTime * (0.8 + r2 * 3.0) + r2 * 40.0);
              float fl = (exp(-x * 90.0) * exp(-y * 9.0) + exp(-y * 90.0) * exp(-x * 9.0)) * 0.8 + exp(-rr * rr * 2200.0) * 1.6; vec3 aq = abs(q); fl *= 1.0 - smoothstep(0.12, 0.23, max(aq.x, max(aq.y, aq.z))); /* M9: flare arms fade out inside their star cell (they were cut off square at the cell edge) */
              vec3 sc = mix(vec3(0.7, 0.85, 1.0), vec3(1.0, 0.85, 0.6), o2.y); col += mix(sc, uA + 0.4, 0.25) * fl * tw; } }
          // sun corona
          float sd = max(dot(d, uSun), 0.0); col += uHi > 0.5 ? uSunC * (pow(sd, 900.0) * 1.4 + pow(sd, 60.0) * 0.22 + pow(sd, 8.0) * 0.05) : uSunC * pow(sd, 60.0) * 0.3;
          if (uHi > 0.5) galaxy(col, d, uGal); /* Low: off (keeps the sky pass as cheap as before) */
          if (uRich > 0.5) { /* NB58: sweeping cosmic aurora ribbons & deep-space star shimmer (High desktop only) */
            float an = (gn(d * 1.5 + vec3(0.0, uTime * 0.02, 0.0)) - 0.5) * 0.36; float ah = smoothstep(-0.08, 0.35, h + an) * (1.0 - smoothstep(0.55, 0.92, h + an * 0.8)); /* NB60: noise-warped envelope so the ribbon band never has a straight horizontal edge */
            float aw = sin(d.x * 5.2 + d.z * 3.8 + uTime * 0.18 + gn(d * 2.4 + vec3(0.0, uTime * 0.05, 0.0)) * 3.2);
            float rib = pow(max(0.0, 1.0 - abs(aw) * 1.65), 3.0) * ah;
            col += mix(uA, uB, 0.5 + 0.5 * sin(d.z * 3.0 - uTime * 0.12)) * rib * 0.36;
          }
          if (uHi > 0.5) { float hu = dot(d, normalize(uUp)); float dh = hu + 0.18; col += uAtm * (exp(-dh * dh * 1.6) * 0.22) * uHz * smoothstep(-0.95, -0.25, hu); } /* NB27b: soft local horizon glow in the planet's atmosphere colour; NB38: smoothstep, not step: the hard cut at hu -0.35 left a visible curved seam across the sky; NB60: broad C-infinity Gaussian wash instead of the exp(-abs(hu + 0.04)) cusp, whose sharp peak drew a faint straight line across the sky that followed the camera */
          planet(col, d, uP1, uP1a, uP1b, uRing, 1.0);
          planet(col, d, uP2, uP2c, uP2c * 0.55, 0.0, 0.0);
          col += (fract(sin(dot(gl_FragCoord.xy, vec2(12.9898, 78.233))) * 43758.5453) - 0.5) * 0.0045; /* NB37: dither the gradients */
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
    // High post v2: the scene renders into a multisampled half-float target, then ONE final pass does bloom + grade
    // phones keep the direct (canvas-MSAA) High path: a full-res half-float MSAA target is costly on mobile tile GPUs
    if (rtType === THREE.HalfFloatType && !matchMedia?.('(pointer: coarse)').matches) {
      const ms = Math.min(4, (renderer.capabilities as any).maxSamples ?? 0);
      this.sceneRT = new THREE.WebGLRenderTarget(4, 4, { type: THREE.HalfFloatType, depthBuffer: true, samples: ms, magFilter: THREE.LinearFilter, minFilter: THREE.LinearFilter });
      (this.sceneRT as any).isXRRenderTarget = true; this.sceneRT.texture.colorSpace = THREE.SRGBColorSpace; this.post = true;
      /* NB37: the resolved depth feeds the screen-space ambient occlusion in the final pass (full High only) */
      try { const dt = new THREE.DepthTexture(4, 4); dt.type = THREE.UnsignedIntType; this.sceneRT.depthTexture = dt; } catch { /* no depth texture: AO stays off */ }
    }
    const qvs = `varying vec2 vUv; void main(){ vUv = uv; gl_Position = vec4(position.xy, 0.0, 1.0); }`;
    // soft glow from the brightest parts of the frame (on top of the selective bloom layer)
    this.brightM = new THREE.ShaderMaterial({ uniforms: { tMap: { value: null }, uPx: { value: new THREE.Vector2() }, uTh: { value: 0.78 }, uK: { value: 0.56 } }, depthTest: false, depthWrite: false, transparent: true, blending: THREE.AdditiveBlending, toneMapped: false,
      vertexShader: qvs, fragmentShader: `uniform sampler2D tMap; uniform vec2 uPx; uniform float uTh, uK; varying vec2 vUv;
        vec3 bp(vec2 o){ vec3 c = texture2D(tMap, vUv + o * uPx).rgb; float l = max(c.r, max(c.g, c.b)); return c * smoothstep(uTh, 1.0, l); }
        void main(){ vec3 s = (bp(vec2(-1.0, -1.0)) + bp(vec2(1.0, -1.0)) + bp(vec2(-1.0, 1.0)) + bp(vec2(1.0, 1.0))) * 0.25; gl_FragColor = vec4(s * uK, 1.0); }` });
    this.finalM = new THREE.ShaderMaterial({ uniforms: { tScene: { value: null }, tA: { value: null }, tB: { value: null }, uTint: { value: new THREE.Color(1, 1, 1) }, uLift: { value: new THREE.Color(0, 0, 0) },
        uVig: { value: 0.38 }, uGrain: { value: 0.06 }, uAsp: { value: 1.7 }, uTime: shared.uTime, uSat: { value: 1.08 }, uCon: { value: 0.1 }, uCor: { value: 0 }, uHaze: { value: 0 },
        tDepth: { value: null }, uAO: { value: 0 }, uCA: { value: 0 }, uNear: { value: 0.1 }, uFar: { value: 1000 }, uProjY: { value: 1.7 }, uHiT: { value: new THREE.Color(1, 1, 1) }, uLoT: { value: new THREE.Color(0.3, 0.6, 1) }, uAir: { value: new THREE.Color(0.2, 0.3, 0.5) }, uAirK: { value: 0 } }, depthTest: false, depthWrite: false, toneMapped: false,
      vertexShader: qvs, fragmentShader: `uniform sampler2D tScene, tA, tB, tDepth; uniform vec3 uTint, uLift, uHiT, uLoT, uAir; uniform float uVig, uGrain, uAsp, uTime, uSat, uCon, uCor, uHaze, uAO, uCA, uNear, uFar, uProjY, uAirK; varying vec2 vUv;
        float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); }
        float lz(vec2 uv){ float z = texture2D(tDepth, uv).r * 2.0 - 1.0; return 2.0 * uNear * uFar / (uFar + uNear - z * (uFar - uNear)); }
        /* NB37: ambient occlusion from depth only. 1/z is linear across any flat surface in screen space, so the second difference of 1/z
           across opposite taps is ~0 on open ground (no grazing-angle self shadowing) and positive in creases and where props meet the ground.
           Taps that jump far in front (an object passing in front) or behind (sky) are rejected, so silhouettes never get dark halos. */
        float ssao(){ float d0 = texture2D(tDepth, vUv).r; if (d0 > 0.99995) return 0.0; float z0 = lz(vUv); float w0 = 1.0 / z0;
          float rad = clamp(0.75 * uProjY / z0, 0.004, 0.06); float rot = h(gl_FragCoord.xy) * 6.2832; float occ = 0.0;
          for (int i = 0; i < 6; i++) { float a = rot + float(i) * 0.5236; float rr = rad * (0.45 + 0.55 * fract(float(i) * 0.618 + 0.3)); vec2 o = vec2(cos(a) / uAsp, sin(a)) * rr;
            float z1 = lz(vUv + o), z2 = lz(vUv - o); float c = (1.0 / z1 + 1.0 / z2 - 2.0 * w0) / w0;
            float keep = (1.0 - smoothstep(0.9, 2.2, z0 - z1)) * (1.0 - smoothstep(0.9, 2.2, z0 - z2));
            occ += clamp(c * 9.0, 0.0, 1.0) * keep; }
          return occ / 6.0 * (1.0 - smoothstep(30.0, 70.0, z0)); }
        void main(){ vec2 hv = vUv; if (uHaze > 0.001) { float hk = uHaze * (1.0 - smoothstep(0.0, 0.75, vUv.y)); hv += vec2(sin(vUv.y * 90.0 - uTime * 5.0) * 0.0016, cos(vUv.x * 70.0 + uTime * 4.0) * 0.0011) * hk; } /* NB27b: heat shimmer (Emberreach, High) */
          vec3 s = clamp(texture2D(tScene, hv).rgb, 0.0, 1.0); // display-encoded (tone mapped) scene
          if (uCA > 0.5 && uCor < 0.001) { vec2 cd = vUv - 0.5; vec2 ck = cd * dot(cd, cd) * 0.006; s.r = clamp(texture2D(tScene, hv + ck).r, 0.0, 1.0); s.b = clamp(texture2D(tScene, hv - ck).b, 0.0, 1.0); } /* NB37: faint lens fringe at the far corners only */
          if (uAO > 0.5) { float ao = ssao(); s *= 1.0 - ao * 0.42; }
          if (uAirK > 0.001 && texture2D(tDepth, vUv).r < 0.99995) { float za = lz(vUv); s = mix(s, uAir, smoothstep(38.0, 260.0, za) * uAirK); } /* NB37: aerial perspective, far planets sink into the sky colour */
          if (uCor > 0.001) { /* NB27: corrupted worlds: chromatic split toward the edges, rare sliding glitch bands, scanlines */
            float band = step(0.965, fract(sin(floor(vUv.y * 38.0 + floor(uTime * 6.0) * 7.0) * 91.7) * 43758.5)); vec2 uv = vUv + vec2(band * 0.012 * uCor * sin(uTime * 40.0), 0.0);
            vec2 off = (vUv - 0.5) * 0.009 * uCor + vec2(0.0015 * uCor, 0.0);
            s = clamp(vec3(texture2D(tScene, uv + off).r, texture2D(tScene, uv).g, texture2D(tScene, uv - off).b), 0.0, 1.0);
            s *= 1.0 - uCor * 0.06 * (0.5 + 0.5 * sin(gl_FragCoord.y * 1.7 + uTime * 30.0)); }
          vec3 b = pow(max(texture2D(tA, vUv).rgb, 0.0), vec3(2.2)) * 0.6 + pow(max(texture2D(tB, vUv).rgb, 0.0), vec3(2.2)) * 0.9; b = b / (1.0 + b * 0.5);
          b = pow(b, vec3(1.0 / 2.2));
          float sl = dot(s, vec3(0.2126, 0.7152, 0.0722)); b *= 1.0 - 0.55 * smoothstep(0.56, 0.98, sl); /* NB37: bloom eases off over already-bright areas, so lit glass and sunlit sand keep their detail */
          vec3 o = s + b * (1.0 - s * 0.6); // between add and screen: glows bloom without blowing out
          float l = dot(o, vec3(0.2126, 0.7152, 0.0722)); o = mix(vec3(l), o, uSat);
          o = clamp(o, 0.0, 1.0); o = mix(o, o * o * (3.0 - 2.0 * o), uCon);
          vec2 q = (vUv - 0.5) * vec2(uAsp, 1.0); float r = length(q) / (0.5 * sqrt(uAsp * uAsp + 1.0));
          float vig = 1.0 - uVig * smoothstep(0.38, 1.05, r); float g = 1.0 + uGrain * (h(gl_FragCoord.xy + fract(uTime * 7.13) * 917.0) - 0.5);
          { float lo = dot(o, vec3(0.2126, 0.7152, 0.0722)); /* NB37 split tone: the world's glow colour seeps into the shadows, its sun colour into the highlights */
            o = mix(o, o * mix(vec3(1.0), uLoT * 1.6 + 0.35, 0.10), 1.0 - smoothstep(0.05, 0.45, lo)); o = mix(o, o * mix(vec3(1.0), uHiT * 0.5 + 0.55, 0.22), smoothstep(0.55, 0.95, lo)); }
          o = o * uTint * vig * g + uLift * (0.6 + 0.4 * (1.0 - smoothstep(0.0, 0.85, length(vUv - 0.5))));
          if (uCor > 0.001) o += uCor * vec3(0.10, 0.0, 0.08) * smoothstep(0.55, 1.1, r);
          o += (h(gl_FragCoord.xy * 0.731 + fract(uTime) * 61.0) - 0.5) / 255.0; /* NB37: dither, no banding in the sky gradients */
          gl_FragColor = vec4(o, 1.0); }` });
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
        if (vK.z < 0.0) { float r = length(vK.xy); a = (exp(-r * r * 9.0) * 1.1 + exp(-r * 3.5) * 0.25) * (1.0 - smoothstep(0.55, 0.98, r)); /* M9: fades to exactly 0 before the quad edge (no glare box) */ }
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
  static guess(): 'high' | 'medium' | 'low' {
    /* NB37: phones and tablets (touch-first, and every iPhone / iPad) start on Low so play stays smooth; they can still pick Medium / High in the menu.
       Small desktops (<= 4 GB or <= 4 cores, e.g. entry Chromebooks) start on Medium; FPS monitoring still steps any desktop down or back up. */
    const coarse = matchMedia?.('(pointer: coarse)').matches; const mem = (navigator as any).deviceMemory ?? 8; const cores = navigator.hardwareConcurrency ?? 8;
    if (coarse || IS_IOS) return 'low';
    return mem <= 4 || cores <= 4 ? 'medium' : 'high';
  }
  setSetting(s: Quality) { GQ.setting = s; this.slow = 0; this.good = 0; const lv = s === 'auto' ? GQ.level : s === 'low' ? 'low' : 'high', mid = s === 'auto' ? GQ.mid : s === 'medium';
    if (lv !== GQ.level || mid !== GQ.mid) { GQ.level = lv; GQ.mid = mid; this.applyLevel(); } }
  applyLevel() {
    const hi = GQ.level === 'high';
    this.skyMat.uniforms.uHi.value = hi ? 1 : 0; this.skyMat.uniforms.uRich.value = hi && !PHONE ? 1 : 0; this.rays.visible = hi; this.gMul.uniforms.uGrain.value = hi ? 0.07 : 0;
    const rich = richFx(); this.renderer.shadowMap.enabled = rich; this.sun.castShadow = rich; this.finalM.uniforms.uAO.value = rich && this.sceneRT?.depthTexture ? 1 : 0; this.finalM.uniforms.uCA.value = rich ? 1 : 0; this.finalM.uniforms.uAirK.value = this.sceneRT?.depthTexture ? 0.16 : 0;
    this.resize(); this.onLevel?.(GQ.level);
  }
  /** pixel ratio: capped per quality (phones 1.35 on high, iPhone DPR 3 never renders at 3) and by a pixel budget,
   *  so big / high-DPR screens don't shade more than ~2.4 MP (high) or ~1.2 MP (low) */
  static dpr(hi: boolean, mid = false) {
    const mobile = matchMedia?.('(pointer: coarse)').matches, d = window.devicePixelRatio || 1;
    const base = hi ? Math.min(d, mobile ? (mid ? 1.15 : 1.35) : (mid ? 1.25 : 2)) : Math.min(d, 1); // phones 1.35 on high (M1b trim: ~19% fewer pixels than 1.5, edges still crisp); Medium trims again
    const css = Math.max(1, innerWidth * innerHeight), cap = Math.sqrt((hi ? (mid ? 1.6e6 : 2.4e6) : 1.2e6) / css);
    return Math.max(Math.min(1, d), Math.min(base, cap));
  }
  resize() {
    const want = Gfx.dpr(GQ.level === 'high', GQ.mid); if (Math.abs(this.renderer.getPixelRatio() - want) > 1e-3) this.renderer.setPixelRatio(want);
    const s = new THREE.Vector2(); this.renderer.getDrawingBufferSize(s);
    const w1 = Math.max(4, Math.round(s.x / 4)), h1 = Math.max(4, Math.round(s.y / 4));
    this.sceneRT?.setSize(s.x, s.y); this.brightM.uniforms.uPx.value.set(1 / s.x, 1 / s.y);
    this.rt1.setSize(w1, h1); this.rt1b.setSize(w1, h1); this.rt2.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1)); this.rt2b.setSize(Math.max(2, w1 >> 1), Math.max(2, h1 >> 1));
    (this.fx.points.material as THREE.ShaderMaterial).uniforms.uScale.value = s.y * 0.6;
  }
  setWorld(id: string, sky: number) {
    const L = lookOf(id); const u = this.skyMat.uniforms;
    { const P = SKYP[id] ?? SKYP.pond; const d = new V(...P.d).normalize(), m = new V(...P.m).normalize(); u.uP1.value.set(d.x, d.y, d.z, P.r); u.uP1a.value.setHex(P.a); u.uP1b.value.setHex(P.b); u.uRing.value = P.ring;
      u.uP2.value.set(m.x, m.y, m.z, P.mr); u.uP2c.value.setHex(P.mc); u.uSunC.value.setHex(L.sun); }
    u.uTop.value.setHex(L.top); u.uMid.value.setHex(L.mid); u.uBot.value.setHex(L.bot); u.uA.value.setHex(L.nebA); u.uB.value.setHex(L.nebB); u.uStar.value = L.stars;
    { let h = 0; for (const ch of id) h = (h * 31 + ch.charCodeAt(0)) >>> 0; const P = SKYP[id] ?? SKYP.pond; const pd = new V(...P.d).normalize();
      const gd = new V(Math.sin(h * 0.37) , 0.35 + 0.3 * Math.sin(h * 0.11), Math.cos(h * 0.37)).normalize(); if (gd.dot(pd) > 0.8) gd.negate().setY(Math.abs(gd.y) + 0.2).normalize();
      u.uGal.value.set(gd.x, gd.y, gd.z, 0.26 + (h % 7) * 0.012); u.uGalT.value = (h % 13) * 0.24; u.uAtm.value.setHex(L.atm); u.uHz.value = L.stars < 0.5 ? 0.12 : 0.2; }
    this.hemi.color.setHex(L.hemiSky); this.hemi.groundColor.setHex(L.hemiGround); this.sun.color.setHex(L.sun); this.rimL.color.setHex(L.rim); rimColor.value.setHex(L.rim); heroRim.value.setHex(L.rim);
    this.clear.setHex(sky); this.scene.background = null; if (this.scene.fog) (this.scene.fog as THREE.Fog).color.setHex(L.fog);
    this.fx.clear();
    this.heatK = -1; const Gd = gradeOf(id); this.gradeNow = Gd; this.gMul.uniforms.uTint.value.setRGB(...Gd.tint); this.gAdd.uniforms.uLift.value.setRGB(...Gd.lift); this.finalM.uniforms.uTint.value.setRGB(...Gd.tint); this.finalM.uniforms.uLift.value.setRGB(...Gd.lift);
    this.raysMat.uniforms.uC.value.setHex(Gd.ray); this.raysMat.uniforms.uK.value = Gd.rayK; this.renderer.toneMappingExposure = 1.05 * (Gd.exp ?? 1); /* NB37: bright worlds (Sunfield, Reeds, Vault, Frostveil…) sit a little lower so their highlights keep detail */
    this.finalM.uniforms.uHiT.value.setHex(Gd.ray); this.finalM.uniforms.uLoT.value.setHex(Gd.silGlow); this.finalM.uniforms.uAir.value.setHex(L.mid);
    if (this.silhouette) { this.silhouette.removeFromParent(); this.silhouette.geometry.dispose(); (this.silhouette.material as THREE.Material).dispose(); this.silhouette = null; }
    this.silhouette = skyline(id, Gd.sil, Gd.silGlow, L.mid); if (this.silhouette) this.scene.add(this.silhouette);
  }
  private gradeNow: Grade | null = null; private heatK = -1;
  /** M8 Archipelago heat gradient: k 0..1 warms the world grade (tint toward ember, a little red-gold shadow lift) as you near the Deed Forge */
  private cor = 0;
  /** NB27: 0..1 corruption grade (Mirror Rift, hacked planets until restored); eased so it fades in and out as you walk between planets */
  corrupt(k: number, dt: number) { this.cor += (k - this.cor) * Math.min(1, dt * 1.8); const c = this.cor < 0.002 ? 0 : this.cor; this.finalM.uniforms.uCor.value = c; this.gMul.uniforms.uCor.value = c; }
  /** NB27b: heat shimmer strength (High post only) */
  haze(k: number) { this.finalM.uniforms.uHaze.value = k; }
  heat(k: number) {
    const G = this.gradeNow; if (!G || Math.abs(k - this.heatK) < 0.004) return; this.heatK = k;
    const t = [G.tint[0] * (1 + 0.07 * k), G.tint[1] * (1 - 0.01 * k), G.tint[2] * (1 - 0.11 * k)] as const, l = [G.lift[0] + 0.022 * k, G.lift[1] + 0.007 * k, G.lift[2]] as const;
    this.gMul.uniforms.uTint.value.setRGB(...t); this.finalM.uniforms.uTint.value.setRGB(...t); this.gAdd.uniforms.uLift.value.setRGB(...l); this.finalM.uniforms.uLift.value.setRGB(...l);
  }
  get heatLevel() { return this.heatK; }
  /** M4 Dawnwalk Bowl sundial: re-tint the sky for dawn (0) / noon (1) / dusk (2) */
  dayPhase(ph: number) { const u = this.skyMat.uniforms; const P = [[0x3a2a4a, 0x8a5a5a, 0xffb08a], [0x4a7ab8, 0x8ab8e0, 0xfff0c8], [0x2a1030, 0x7a2a3a, 0xff7a3a]][ph % 3];
    u.uTop.value.setHex(P[0]); u.uMid.value.setHex(P[1]); u.uSunC.value.setHex(P[2]); this.sun.color.setHex(P[2]); }
  frame(dt: number) {
    shared.uTime.value += dt; this.fx.update(dt);
    this.sky.position.copy(this.camera.position); (this.skyMat.uniforms.uUp.value as THREE.Vector3).copy(this.camera.up); this.rays.position.copy(this.camera.position); if (this.silhouette) this.silhouette.position.copy(this.camera.position); this.near.position.copy(this.camera.position).multiplyScalar(0.85);
    // Auto quality: p95 frame time over 3 s windows with hysteresis. Steps down after two slow windows (p95 > 25 ms,
    // i.e. under ~40 fps); desktops may step back up once after three fast windows (p95 < 14 ms). Phones only step down.
    const now = performance.now(), fdt = this.lastT ? now - this.lastT : 16.7; this.lastT = now;
    if (fdt < 250) { this.ft.push(fdt); this.winT += fdt; } // ignore tab-switch gaps
    this.fpsT += dt; this.fpsN++;
    if (this.fpsT >= 2) { this.fps = this.fpsN / this.fpsT; this.fpsT = 0; this.fpsN = 0; }
    if (this.winT >= 3000) {
      const a = this.ft.sort((x, y) => x - y); this.p95 = a[Math.min(a.length - 1, Math.floor(a.length * 0.95))] ?? 0; this.ft = []; this.winT = 0;
      if (GQ.setting === 'auto' && !(window as any).__noAutoQ) {
        /* NB37 ladder: High -> Medium -> Low on two slow windows; desktops climb back one rung after three fast windows (at most twice per session) */
        const desk = !matchMedia?.('(pointer: coarse)').matches;
        if (GQ.level === 'high') { this.slow = this.p95 > 25 ? this.slow + 1 : 0; this.good = this.p95 < 12 ? this.good + 1 : 0;
          if (this.slow >= 2) { this.slow = 0; this.good = 0; this.downs++; if (!GQ.mid) GQ.mid = true; else { GQ.level = 'low'; GQ.mid = false; } this.applyLevel(); }
          else if (GQ.mid && desk && this.downs < 2 && this.good >= 3) { this.good = 0; GQ.mid = false; this.applyLevel(); } }
        else { this.good = this.p95 < 14 ? this.good + 1 : 0;
          if (desk && this.downs < 2 && this.good >= 3) { this.good = 0; GQ.level = 'high'; GQ.mid = true; this.applyLevel(); } }
      }
    }
  }
  /** NB37: keep the hero shadow box centred on the hero (light direction never changes) */
  focus(p: THREE.Vector3) { if (!this.sun.castShadow) return; const d = _sunD.copy(this.sun.position).sub(this.sun.target.position).normalize(); this.sun.target.position.copy(p); this.sun.position.copy(p).addScaledVector(d, 45); this.sun.target.updateMatrixWorld(); }
  render() {
    const r = this.renderer; r.info.reset(); if (r.shadowMap.enabled) r.shadowMap.needsUpdate = true; /* drawn once, by the main pass only */
    const post = this.post && GQ.level === 'high' && this.sceneRT;
    if (post) { r.setRenderTarget(this.sceneRT); r.setClearColor(this.clear, 1); r.clear(true, true, true); r.render(this.scene, this.camera); }
    else { r.setClearColor(this.clear, 1); r.render(this.scene, this.camera); }
    this.calls = r.info.render.calls; this.tris = r.info.render.triangles;
    if (GQ.level !== 'high') { this.grade(false); this.calls = r.info.render.calls; return; }
    const cam = this.camera, mask = cam.layers.mask, fog = this.scene.fog;
    r.setRenderTarget(this.rt1); r.setClearColor(0x000000, 1); r.clear(true, true, true);
    const ac = r.autoClear; r.autoClear = false;
    cam.layers.set(OCC); this.scene.overrideMaterial = this.occM; r.render(this.scene, cam); this.scene.overrideMaterial = null;
    cam.layers.set(BLOOM); r.render(this.scene, cam); cam.layers.mask = mask; void fog;
    if (post) { this.quad.material = this.brightM; this.brightM.uniforms.tMap.value = this.sceneRT!.texture; r.render(this.qScene, this.qCam); }
    const pass = (src: THREE.WebGLRenderTarget, dst: THREE.WebGLRenderTarget, dx: number, dy: number) => { this.quad.material = this.blurM; this.blurM.uniforms.tMap.value = src.texture; this.blurM.uniforms.uDir.value.set(dx / src.width, dy / src.height); r.setRenderTarget(dst); r.render(this.qScene, this.qCam); };
    pass(this.rt1, this.rt1b, 1, 0); pass(this.rt1b, this.rt1, 0, 1);
    pass(this.rt1, this.rt2, 1.5, 0); pass(this.rt2, this.rt2b, 0, 1.5);
    pass(this.rt2b, this.rt2, 2.5, 0); pass(this.rt2, this.rt2b, 0, 2.5);
    if (post) { const f = this.finalM.uniforms; f.tScene.value = this.sceneRT!.texture; f.tA.value = this.rt1.texture; f.tB.value = this.rt2b.texture; f.uAsp.value = this.camera.aspect;
      f.tDepth.value = this.sceneRT!.depthTexture ?? null; f.uNear.value = this.camera.near; f.uFar.value = this.camera.far; f.uProjY.value = this.camera.projectionMatrix.elements[5] * 0.5; if (!f.tDepth.value) { f.uAO.value = 0; f.uAirK.value = 0; }
      r.setRenderTarget(null); this.quad.material = this.finalM; r.render(this.qScene, this.qCam); r.autoClear = ac; this.calls = r.info.render.calls; return; }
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
