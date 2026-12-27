import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { shadowerDeco, wardenDeco, sentinelDeco, forgeDeco } from './bossart';
// Flat, unlit geometric models for bosses, Shadower and the Keepers (all original designs).
const B = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };

export interface Rig { g: THREE.Group; parts: Record<string, THREE.Object3D> }

/** Shadower: faceted black visor-head, inverted shard cloak, orbiting cubes, magenta/cyan glitch ghosts. */
export function buildShadower(): Rig {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const dark = B(0x0b0b10), mid = B(0x1c1c24), edge = B(0x34343f);
  const head = mesh(new THREE.OctahedronGeometry(0.62), dark, 0, 2.55, 0); head.scale.y = 1.35; body.add(head);
  const visor = mesh(new THREE.BoxGeometry(0.95, 0.11, 0.12), B(0xff2bd6), 0, 2.6, 0.42); body.add(visor);
  const cloak = mesh(new THREE.ConeGeometry(0.95, 2.1, 4), mid, 0, 1.15, 0); cloak.rotation.x = Math.PI; cloak.rotation.y = Math.PI / 4; body.add(cloak);
  const collar = mesh(new THREE.TorusGeometry(0.7, 0.06, 4, 4), edge, 0, 2.05, 0); collar.rotation.x = Math.PI / 2; collar.rotation.z = Math.PI / 4; body.add(collar);
  const shards = new THREE.Group(); shards.position.y = 1.4; body.add(shards);
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.TetrahedronGeometry(0.32), i % 2 ? dark : edge); const a = i / 6 * Math.PI * 2; s.position.set(Math.cos(a) * 1.25, Math.sin(a * 3) * 0.3, Math.sin(a) * 1.25); shards.add(s); }
  const cubes = new THREE.Group(); cubes.position.y = 2.55; body.add(cubes);
  for (let i = 0; i < 8; i++) { const c = mesh(new THREE.BoxGeometry(0.18, 0.18, 0.18), i % 3 ? edge : B(0xff2bd6)); const a = i / 8 * Math.PI * 2; c.position.set(Math.cos(a) * 1.0, 0, Math.sin(a) * 1.0); cubes.add(c); }
  const ghosts: THREE.Object3D[] = [];
  for (const col of [0xff2bd6, 0x2bf0ff]) {
    const gh = new THREE.Group(); const m = B(col, { transparent: true, opacity: 0.45, wireframe: true, depthWrite: false });
    const h = mesh(new THREE.OctahedronGeometry(0.62), m, 0, 2.55, 0); h.scale.y = 1.35; gh.add(h);
    const c = mesh(new THREE.ConeGeometry(0.95, 2.1, 4), m, 0, 1.15, 0); c.rotation.x = Math.PI; c.rotation.y = Math.PI / 4; gh.add(c);
    g.add(gh); ghosts.push(gh);
  }
  body.add(shadowerDeco());
  return { g, parts: { body, head, visor, shards, cubes, ghostA: ghosts[0], ghostB: ghosts[1] } };
}

/** Pond mini-boss: a dark lily-pad construct with a shard eye. */
export function buildWarden(): Rig {
  const g = new THREE.Group();
  const pad = mesh(new THREE.CylinderGeometry(1.7, 1.9, 0.35, 10), B(0x1a1f22), 0, 0.2, 0); g.add(pad);
  const rim = mesh(new THREE.TorusGeometry(1.8, 0.08, 4, 10), B(0xff2bd6), 0, 0.4, 0); rim.rotation.x = Math.PI / 2; g.add(rim);
  const core = mesh(new THREE.OctahedronGeometry(0.85), B(0x0b0b10), 0, 1.3, 0); core.scale.y = 1.3; g.add(core);
  const eye = mesh(new THREE.BoxGeometry(0.9, 0.14, 0.1), B(0xff2bd6), 0, 1.35, 0.62); g.add(eye);
  const shards = new THREE.Group(); shards.position.y = 0.9; g.add(shards);
  for (let i = 0; i < 6; i++) { const s = mesh(new THREE.TetrahedronGeometry(0.28), B(i % 2 ? 0x2a2a33 : 0x2bf0ff)); const a = i / 6 * Math.PI * 2; s.position.set(Math.cos(a) * 2.2, 0, Math.sin(a) * 2.2); shards.add(s); }
  const stars = new THREE.Group(); stars.position.y = 2.6; g.add(stars); stars.visible = false;
  for (let i = 0; i < 3; i++) { const s = mesh(new THREE.OctahedronGeometry(0.18), B(0xffe14a)); const a = i / 3 * Math.PI * 2; s.position.set(Math.cos(a) * 0.7, 0, Math.sin(a) * 0.7); stars.add(s); }
  g.add(wardenDeco());
  return { g, parts: { pad, rim, core, eye, shards, stars } };
}

/** Sporegrove mini-boss: a shadow mushroom sentinel with a hex shield. */
export function buildSentinel(): Rig {
  const g = new THREE.Group();
  const stem = mesh(new THREE.CylinderGeometry(0.45, 0.7, 1.4, 6), B(0x2a2433), 0, 0.7, 0); g.add(stem);
  const cap = mesh(new THREE.SphereGeometry(1.5, 8, 4, 0, Math.PI * 2, 0, Math.PI / 2), B(0x140f1e), 0, 1.3, 0); g.add(cap);
  for (let i = 0; i < 5; i++) { const a = i / 5 * Math.PI * 2; const d = mesh(new THREE.CircleGeometry(0.22, 6), B(0xff2bd6, { side: THREE.DoubleSide })); d.position.set(Math.cos(a) * 0.95, 2.25, Math.sin(a) * 0.95); d.lookAt(Math.cos(a) * 3, 4, Math.sin(a) * 3); g.add(d); }
  const eye = mesh(new THREE.BoxGeometry(0.8, 0.12, 0.1), B(0x2bf0ff), 0, 1.05, 0.62); g.add(eye);
  const shield = mesh(new THREE.IcosahedronGeometry(2.2, 0), B(0xff2bd6, { wireframe: true }), 0, 1.3, 0); g.add(shield);
  g.add(sentinelDeco());
  return { g, parts: { stem, cap, eye, shield } };
}

/** Emberreach mini-boss: an anvil-hooded forge warden with one eye that opens. */
export function buildForge(): Rig {
  const g = new THREE.Group();
  const base = mesh(new THREE.BoxGeometry(2.2, 0.8, 1.6), B(0x1b1412), 0, 0.4, 0); g.add(base);
  const body = mesh(new THREE.BoxGeometry(1.4, 1.4, 1.2), B(0x2a1c18), 0, 1.5, 0); g.add(body);
  const hood = mesh(new THREE.ConeGeometry(1.1, 1.3, 4), B(0x120c0b), 0, 2.85, 0); hood.rotation.y = Math.PI / 4; g.add(hood);
  const lid = mesh(new THREE.BoxGeometry(0.9, 0.5, 0.1), B(0x120c0b), 0, 1.7, 0.62); g.add(lid);
  const eye = mesh(new THREE.CircleGeometry(0.34, 16), B(0xffd23a), 0, 1.7, 0.61); g.add(eye);
  const vents = new THREE.Group(); g.add(vents);
  for (const sx of [-1, 1]) { const v = mesh(new THREE.BoxGeometry(0.2, 0.7, 0.9), B(0xff6a1a), sx * 0.75, 1.5, 0); vents.add(v); }
  const cage = mesh(new THREE.CylinderGeometry(1.8, 1.8, 3.4, 6, 3, true), B(0xff3048, { wireframe: true }), 0, 1.7, 0); g.add(cage);
  g.add(forgeDeco());
  return { g, parts: { base, body, hood, lid, eye, vents, cage } };
}

export type KeeperKind = 'satoby' | 'hush' | 'og';
export const KEEPER_INFO: Record<KeeperKind, { name: string; color: number; css: string; perk: string }> = {
  satoby: { name: 'Satoby', color: 0xd9a520, css: '#ffd86b', perk: 'pulls nearby spores in' },
  hush: { name: 'Hush', color: 0xc8ccd6, css: '#c7cdd6', perk: 'leaves a stillness fog that cools plates and slows bolts' },
  og: { name: 'OG', color: 0x4fb4fe, css: '#7fd0ff', perk: 'longer stuns, and its pulse breaks bolts' },
};
/** A Keeper: round cat-eared body, big starry eyes, small ω mouth (shape read from the official deed art).
 *  Polish pass: smooth body with a baked light/shade gradient, rounded ears with an inner tone, glossy eyes that blink,
 *  blush, paws and a curled tail; animateKeeper() gives each one an idle (bob, breathe, ear twitch, tail sway, blink). */
const KEEPER_TONES: Record<KeeperKind, { light: number; dark: number; inner: number; eye: number; iris: number }> = {
  satoby: { light: 0xffe27a, dark: 0x9a6e0c, inner: 0xffcf8a, eye: 0x14204a, iris: 0x3a5ab8 },
  hush: { light: 0xf4f6fb, dark: 0x8a90a0, inner: 0xe6d9ef, eye: 0x1a2142, iris: 0x6a7fc8 },
  og: { light: 0xa8dcff, dark: 0x1f6fb8, inner: 0xd2ecff, eye: 0x10204e, iris: 0x2f8fe6 },
};
export function buildKeeper(kind: KeeperKind): Rig {
  const g = new THREE.Group(), info = KEEPER_INFO[kind], tn = KEEPER_TONES[kind];
  const rig = new THREE.Group(); g.add(rig); // idle motion moves this, the game moves g
  const ghost = kind === 'hush' ? { transparent: true, opacity: 0.86 } : {};
  const bodyM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xffffff, ...ghost });
  const body = mesh(shade(new THREE.SphereGeometry(0.72, 30, 20), tn.light, info.color, tn.dark, 0.28, 0.72), bodyM); body.scale.set(1.1, 0.88, 1); rig.add(body);
  const earM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xffffff, ...ghost }), innerM = B(tn.inner, { toneMapped: false, ...ghost });
  const ears: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) { const ear = new THREE.Group(); ear.position.set(sx * 0.43, 0.5, 0); ear.rotation.z = -sx * 0.38; rig.add(ear);
    const e = mesh(shade(new THREE.ConeGeometry(0.25, 0.46, 16), tn.light, info.color, tn.dark, 0.15, 0.6), earM, 0, 0.16, 0); ear.add(e);
    const ie = mesh(new THREE.ConeGeometry(0.14, 0.3, 12), innerM, 0, 0.12, 0.11); ie.scale.z = 0.35; ear.add(ie); ears.push(ear); }
  const eyeM = B(tn.eye, { toneMapped: false }), irisM = B(tn.iris, { toneMapped: false }), hi = B(0xffffff, { toneMapped: false });
  const eyes: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) { const eg = new THREE.Group(); eg.position.set(sx * 0.29, 0.04, 0.675); eg.rotation.y = sx * 0.32; /* just in front of the smooth body surface */ rig.add(eg);
    const e = mesh(new THREE.CircleGeometry(0.21, 24), eyeM); e.scale.y = 1.12; eg.add(e);
    const ir = mesh(new THREE.CircleGeometry(0.12, 20), irisM, 0, -0.07, 0.004); ir.scale.y = 0.7; eg.add(ir);
    eg.add(mesh(new THREE.CircleGeometry(0.07, 12), hi, 0.07, 0.08, 0.008), mesh(new THREE.CircleGeometry(0.032, 8), hi, -0.07, -0.09, 0.008));
    eyes.push(eg); }
  const blushM = B(0xff8fae, { transparent: true, opacity: 0.45, toneMapped: false, depthWrite: false });
  for (const sx of [-1, 1]) { const c = mesh(new THREE.CircleGeometry(0.1, 14), blushM, sx * 0.5, -0.14, 0.555); c.rotation.y = sx * 0.7; c.scale.y = 0.6; rig.add(c); }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.2, 0.69); rig.add(mouth);
  for (const sx of [-1, 1]) { const a = mesh(new THREE.TorusGeometry(0.06, 0.018, 6, 12, Math.PI), B(tn.eye, { toneMapped: false }), sx * 0.06, 0, 0); a.rotation.z = Math.PI; mouth.add(a); }
  const pawM = new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xffffff, ...ghost });
  for (const sx of [-1, 1]) { const pw = mesh(shade(new THREE.SphereGeometry(0.17, 14, 10), tn.light, info.color, tn.dark, 0.3, 0.7), pawM, sx * 0.3, -0.6, 0.3); pw.scale.set(1.1, 0.6, 1.3); rig.add(pw); }
  const tail = new THREE.Group(); tail.position.set(0, -0.3, -0.66); rig.add(tail);
  const tl = mesh(new THREE.TorusGeometry(0.2, 0.07, 8, 16, Math.PI * 1.3), B(info.color, { toneMapped: false, ...ghost })); tl.rotation.y = Math.PI / 2; tail.add(tl);
  const extra: THREE.Object3D[] = [];
  if (kind === 'satoby') { const band = mesh(new THREE.TorusGeometry(0.62, 0.045, 8, 48), B(0xffe08a, { toneMapped: false }), 0, -0.36, 0); band.rotation.x = Math.PI / 2; band.scale.set(1.1, 1, 1); rig.add(band); /* a belly sash, clear of the eyes */
    const gem = mesh(new THREE.OctahedronGeometry(0.12), B(0xfff4c0, { toneMapped: false }), 0, 0.44, 0.55); rig.add(gem); extra.push(gem); }
  if (kind === 'hush') { const sp = new THREE.Group(); rig.add(sp); extra.push(sp);
    for (let i = 0; i < 9; i++) { const a = i / 9 * Math.PI * 2; const st = mesh(new THREE.OctahedronGeometry(0.045 + (i % 3) * 0.012), hi, Math.cos(a) * 0.95, Math.sin(i * 1.7) * 0.35, Math.sin(a) * 0.95); sp.add(st); } }
  if (kind === 'og') { const shine = mesh(new THREE.CircleGeometry(0.2, 16), B(0xe6f6ff, { transparent: true, opacity: 0.75, toneMapped: false }), -0.34, 0.36, 0.54); shine.rotation.y = -0.5; shine.scale.y = 0.7; rig.add(shine);
    const tuft = mesh(new THREE.ConeGeometry(0.06, 0.22, 8), B(tn.light, { toneMapped: false }), 0, 0.68, 0.05); rig.add(tuft); extra.push(tuft); }
  if (GQ.level === 'high') {
    const runeCol = kind === 'satoby' ? 0xffe47a : kind === 'hush' ? 0x7ef4ff : 0x58f89a;
    const runeRing = mesh(new THREE.TorusGeometry(0.62, 0.022, 4, 24), B(runeCol, { transparent: true, opacity: 0.78, depthWrite: false }), 0, 0.05, 0);
    runeRing.rotation.x = Math.PI / 2 + 0.22; runeRing.userData.noOutline = true; (extra[0] ?? rig).add(runeRing);
  }
  return { g, parts: { body, mouth, rig, earL: ears[0], earR: ears[1], eyeL: eyes[0], eyeR: eyes[1], tail, extra: extra[0] ?? rig } };
}
/** idle: a soft bob and breath, ear twitches, tail sway, a blink every few seconds, and the kind's accent in motion */
export function animateKeeper(r: Rig, t: number, kind: KeeperKind) {
  const P = r.parts as Record<string, THREE.Object3D>; if (!P.rig) return; const ph = kind === 'hush' ? 1.3 : kind === 'og' ? 2.6 : 0;
  // NB57: livelier figure-8 hover, expressive pitch/roll tilt, breathing squash-stretch & aura pulse
  P.rig.position.set(Math.sin(t * 1.35 + ph) * 0.07, Math.sin(t * 2.7 + ph) * 0.085, Math.cos(t * 1.35 + ph) * 0.04);
  P.rig.rotation.set(Math.sin(t * 1.7 + ph) * 0.06, Math.sin(t * 0.9 + ph) * 0.08, Math.sin(t * 1.35 + ph) * 0.085);
  P.body.scale.set(1.1 + Math.sin(t * 3.4 + ph) * 0.028, 0.88 + Math.sin(t * 3.4 + ph + 1.6) * 0.032, 1);
  const tw = Math.max(0, Math.sin(t * 0.95 + ph * 2)) ** 10; P.earL.rotation.x = -tw * 0.42; P.earR.rotation.x = -(Math.max(0, Math.sin(t * 0.95 + ph * 2 + 0.35)) ** 10) * 0.42;
  P.tail.rotation.z = Math.sin(t * 3.1 + ph) * 0.44;
  const bl = (t + ph) % 3.5, blink = bl < 0.14 ? 0.12 + Math.abs(bl - 0.07) / 0.07 * 0.88 : 1; P.eyeL.scale.y = P.eyeR.scale.y = blink;
  if (kind === 'satoby') { P.extra.rotation.y = t * 2.1; P.extra.position.y = 0.44 + Math.sin(t * 3.6) * 0.045; const sc = 1 + Math.sin(t * 4.2) * 0.08; P.extra.scale.setScalar(sc); }
  else if (kind === 'hush') { P.extra.rotation.y = t * 0.9; P.extra.scale.setScalar(1 + Math.sin(t * 3.4) * 0.06); }
  else { P.extra.rotation.z = Math.sin(t * 4.4) * 0.32; P.extra.scale.setScalar(1 + Math.sin(t * 3.8) * 0.06); }
}

// ---------- Phase 5: the seed companion (original design; name is a placeholder — see COMPANION in story.ts) ----------
// Colour: mostly Taboshi green (sampled from the TABOSHI leaf art; source noted on the plan Page), with light / dark
// tones for shading and small accents. Unlit + not tone-mapped, so the dominant green shows as the exact hex.
import { TABOSHI, TABOSHI_L, TABOSHI_D, TABOSHI_DEEP, TABOSHI_PALE, GQ } from './gfx';
import { SUIT } from './sensei';
const T = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
const CREAM = 0xf1f8e8, INK = 0x0e2412;
/** paint a geometry with a vertical light→base→dark gradient (fake shading that keeps the base hex dominant) */
function shade(g: THREE.BufferGeometry, light: number, base: number, dark: number, lo = 0.25, hi = 0.8) {
  g.computeBoundingBox(); const bb = g.boundingBox!, pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const L = new THREE.Color(light), B0 = new THREE.Color(base), D = new THREE.Color(dark), c = new THREE.Color();
  for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y);
    if (t < lo) c.copy(D).lerp(B0, t / lo); else if (t > hi) c.copy(B0).lerp(L, (t - hi) / (1 - hi)); else c.copy(B0); col.set([c.r, c.g, c.b], i * 3); }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}
const SHADE = (light: number, base: number, dark: number) => new THREE.MeshBasicMaterial({ vertexColors: true, toneMapped: false, color: 0xffffff, userData: { base, light, dark } });
// ---------- M10: Hasu's glossy "clear-coat" material ----------
// The old Hasu was flat unlit colour. This is a cheap camera-relative-lit shader (the same key light and jade rim as Sensei's
// suit, so Hasu reads the same on every world): soft wrap shading with cool tinted shadow (the lit side is the exact green),
// a crisp clear-coat highlight plus a broad satin lobe, a studio-sky reflection that strengthens at grazing angles, a warm
// translucent leaf glow along the shadow terminator, and a breathing jade fresnel rim in step with Sensei's glow lines.
// High: all of that. Low: shading + highlight + rim only (no reflection / translucency), still not flat.
export const HASU_Q = { value: 1 };
const HASU_RIM = { value: new THREE.Color(0x8fe6c0) };
const HASU_VS = `varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec2 vU;
  void main(){
    #ifdef USE_COLOR
      vC = color;
    #else
      vC = vec3(1.0);
    #endif
    vU = uv; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; gl_Position = projectionMatrix * mv; }`;
const HASU_FS = `uniform vec3 uC; uniform vec3 uRim; uniform float uGloss, uSheen, uOp, uSoft, uHi, uTime;
  varying vec3 vN; varying vec3 vV; varying vec3 vC; varying vec2 vU;
  void main(){
    vec3 N = normalize(vN), V = normalize(vV); if (!gl_FrontFacing) N = -N;
    vec3 base = uC * vC; vec3 L = normalize(vec3(-0.35, 0.75, 0.55)); float d = dot(N, L);
    float lit = smoothstep(-0.30, 0.55, d);
    vec3 col = base * mix(vec3(0.68, 0.76, 0.88), vec3(1.0), lit);
    float nv = clamp(dot(N, V), 0.0, 1.0), fr = pow(1.0 - nv, 3.0);
    vec3 H = normalize(L + V); float nh = max(dot(N, H), 0.0), sp = pow(nh, 56.0);
    col += vec3(1.0, 0.99, 0.95) * (smoothstep(0.40, 0.62, sp) * 0.42 + sp * 0.2) * uGloss;
    col += mix(vec3(0.6, 0.95, 0.75), vec3(1.0), 0.3) * pow(nh, 9.0) * 0.10 * uGloss;
    if (uHi > 0.5) {
      vec3 R = reflect(-V, N);
      vec3 env = mix(vec3(0.10, 0.20, 0.16), vec3(0.62, 0.86, 0.78), smoothstep(-0.3, 0.9, R.y));
      col += env * (0.04 + 0.30 * pow(1.0 - nv, 4.0)) * uGloss;
      col += vec3(0.9, 1.0, 0.95) * smoothstep(0.80, 0.93, dot(R, normalize(vec3(0.45, 0.55, 0.70)))) * 0.14 * uGloss;
      col += mix(base * base, vec3(0.45, 1.0, 0.65), 0.28) * smoothstep(-0.28, 0.12, d) * (1.0 - smoothstep(0.12, 0.58, d)) * 0.72 * uSheen; // NB58: richer jade subsurface terminator glow
    }
    col += mix(base, vec3(1.0), 0.6) * pow(1.0 - nv, 2.0) * 0.22 * uSheen;
    col += uRim * fr * (0.36 + 0.08 * sin(uTime * 2.4)) * (0.55 + 0.45 * lit);
    float a = uOp; if (uSoft > 0.5) a *= smoothstep(0.5, 0.18, length(vU - 0.5));
    gl_FragColor = vec4(col, a);
    #include <colorspace_fragment>
  }`;
interface HOpts { vc?: boolean; gloss?: number; sheen?: number; opacity?: number; soft?: boolean; transparent?: boolean }
/** Hasu surface: `gloss` = clear-coat strength, `sheen` = satin / translucent edge strength */
export function hasuMat(color: number, o: HOpts = {}) {
  const op = o.opacity ?? 1, tr = op < 1 || !!o.soft || !!o.transparent;
  return new THREE.ShaderMaterial({ vertexColors: !!o.vc, transparent: tr, depthWrite: !tr, toneMapped: false, vertexShader: HASU_VS, fragmentShader: HASU_FS,
    uniforms: { uC: { value: new THREE.Color(color) }, uRim: HASU_RIM, uGloss: { value: o.gloss ?? 0.8 }, uSheen: { value: o.sheen ?? 0.35 }, uOp: { value: op }, uSoft: { value: o.soft ? 1 : 0 }, uHi: HASU_Q, uTime: SUIT.uTime } });
}
/** A soft tapered ink stroke along a shallow smile (middle lower than the ends). Thickest at the mid; the ends come to a point. */
function inkStroke(halfW: number, arch: number, midR: number, segs = 24, radial = 8) {
  const endR = midR * 0.14;
  const at = (t: number) => {
    const u = 1 - t;
    // quadratic through (-halfW, 0), control (0, -2*arch), (halfW, 0) so the midpoint sits at y = -arch
    return new THREE.Vector3(u * u * -halfW + t * t * halfW, 2 * u * t * -2 * arch, 0);
  };
  const rad = (t: number) => endR + (midR - endR) * Math.sin(Math.PI * t);
  const pts: THREE.Vector3[] = [], tans: THREE.Vector3[] = [];
  for (let i = 0; i <= segs; i++) {
    const t = i / segs, p = at(t), q = at(Math.min(1, t + 0.5 / segs));
    pts.push(p); tans.push(q.clone().sub(p).normalize());
  }
  let n = new THREE.Vector3(0, 0, 1);
  const pos: number[] = [], nor: number[] = [], idx: number[] = [];
  for (let i = 0; i <= segs; i++) {
    const tan = tans[i];
    let bin = new THREE.Vector3().crossVectors(tan, n);
    if (bin.lengthSq() < 1e-8) bin.crossVectors(tan, new THREE.Vector3(0, 1, 0));
    bin.normalize(); n = new THREE.Vector3().crossVectors(bin, tan).normalize();
    const r = rad(i / segs);
    for (let j = 0; j < radial; j++) {
      const a = j / radial * Math.PI * 2;
      const dir = n.clone().multiplyScalar(Math.cos(a)).addScaledVector(bin, Math.sin(a));
      pos.push(...pts[i].clone().addScaledVector(dir, r).toArray()); nor.push(...dir.toArray());
    }
  }
  for (let i = 0; i < segs; i++) for (let j = 0; j < radial; j++) {
    const a = i * radial + j, b = i * radial + (j + 1) % radial, c = a + radial, d = b + radial;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3));
  g.setIndex(idx); return g;
}
/** matte ink: unlit, no sheen, no outline hull, no hero rim */
function inkMat() {
  const m = new THREE.MeshBasicMaterial({ color: INK, toneMapped: false });
  m.userData.ink = true; m.onBeforeCompile = () => {}; return m;
}
function taboshiLeafGeo(len = 0.42, wid = 0.26, thick = 0.03) {
  const Lt = 24, Ls = 18;
  const width = (t: number) => {
    // official ovate Taboshi silhouette: modest stem, widest around 0.4, a sharp but not collapsed tip
    const rise = 0.28 + 0.72 * Math.sin(Math.min(1, t / 0.18) * Math.PI / 2);
    const shape = Math.sin(Math.PI * Math.pow(Math.min(1, t * 1.01), 0.72));
    const tip = 0.1 + 0.9 * (1 - Math.pow(t, 2.8));
    return 0.5 * wid * Math.max(0.16, shape * rise * tip);
  };
  const yOf = (t: number, s: number, side: number) => {
    const cup = 0.018 * s * s, curl = 0.1 * t * t;
    const th = thick * (0.45 + 0.55 * (1 - t * 0.45) * (1 - s * s * 0.35));
    const ridge = Math.exp(-s * s * 22) * 0.014 * (1 - t * 0.35); // midrib follows the curl
    return cup + curl + (side > 0 ? ridge : ridge * 0.15) + side * th;
  };
  const pos: number[] = [], col: number[] = [], idx: number[] = [];
  const topC = new THREE.Color(TABOSHI), lit = new THREE.Color(TABOSHI_L), botC = new THREE.Color(TABOSHI_D), ribC = new THREE.Color(TABOSHI_D), c = new THREE.Color();
  const point = (t: number, s: number, side: number) => new THREE.Vector3(s * width(t), yOf(t, s, side), (t - 0.16) * len);
  for (const side of [1, -1]) {
    for (let i = 0; i <= Lt; i++) for (let j = 0; j <= Ls; j++) {
      const t = i / Lt, s = j / Ls * 2 - 1, p = point(t, s, side);
      pos.push(p.x, p.y, p.z);
      if (side > 0) { c.copy(topC).lerp(lit, 0.16 * (1 - t) * (1 - s * s)); c.lerp(ribC, Math.exp(-s * s * 18) * 0.7); }
      else c.copy(botC);
      col.push(c.r, c.g, c.b);
    }
  }
  const ring = Ls + 1, surf = (Lt + 1) * ring;
  for (let i = 0; i < Lt; i++) for (let j = 0; j < Ls; j++) {
    const a = i * ring + j, b = a + 1, cI = a + ring, d = cI + 1;
    idx.push(a, cI, b, b, cI, d);
    idx.push(surf + a, surf + b, surf + cI, surf + b, surf + d, surf + cI);
  }
  for (let i = 0; i < Lt; i++) {
    const L0 = i * ring, L1 = L0 + ring, R0 = L0 + Ls, R1 = L1 + Ls;
    idx.push(L0, surf + L0, L1, L1, surf + L0, surf + L1);
    idx.push(R0, R1, surf + R0, R1, surf + R1, surf + R0);
  }
  for (let j = 0; j < Ls; j++) {
    const s0 = j, s1 = j + 1, t0 = Lt * ring + j, t1 = t0 + 1;
    idx.push(s0, s1, surf + s0, s1, surf + s1, surf + s0);
    idx.push(t0, surf + t0, t1, t1, surf + t0, surf + t1);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3));
  g.setIndex(idx); g.computeVertexNormals();
  return g;
}

/** Taboshi-green egg-shaped hopper with crescent eyes, a pale lotus-petal saddle and a bright leaf crest. ~1.3 m tall. */
export function buildCompanion(fledge = false, grown = false, elder = false): Rig {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  HASU_Q.value = GQ.level === 'high' ? 1 : 0;
  const T = (c: number, o: HOpts = {}) => hasuMat(c, o), SH = (l: number, b: number, d: number, o: HOpts = {}) => hasuMat(0xffffff, { vc: true, ...o });
  const dark = T(TABOSHI_D, { gloss: 0.5 }), ink = inkMat();
  const egg = mesh(shade(new THREE.SphereGeometry(0.62, 44, 30), 0x4fae58, TABOSHI, TABOSHI_D, 0.3, 0.78), SH(0x4fae58, TABOSHI, TABOSHI_D, { gloss: 1.0, sheen: 0.45 }), 0, 0.78, 0); egg.scale.set(1, 1.12, 1.05); body.add(egg);
  const belly = mesh(shade(new THREE.SphereGeometry(0.5, 32, 22), 0xe2f6e0, TABOSHI_PALE, 0x8fcf96, 0.35, 0.8), SH(0xe2f6e0, TABOSHI_PALE, 0x8fcf96, { gloss: 0.45, sheen: 0.7 }), 0, 0.66, 0.2); belly.scale.set(0.9, 1, 0.7); body.add(belly);
  // leaf-vein accent down the back (the Taboshi leaf's bright midrib)
  const vein = mesh(new THREE.TorusGeometry(0.66, 0.025, 8, 56, Math.PI * 0.9), T(TABOSHI_L, { gloss: 1.0 }), 0, 0.82, -0.02); vein.rotation.y = Math.PI / 2; vein.rotation.z = -Math.PI * 0.3; vein.scale.set(1, 1.1, 1.05); body.add(vein);
  // closed eyes and a little smile: shallow tapered matte-dark strokes (the old thin lines, slightly refined). No tube gloss.
  const eyes: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) { const e = mesh(inkStroke(0.10, 0.036, 0.0125), ink, sx * 0.215, 0.97, 0.62); e.userData.ink = true; body.add(e); eyes.push(e); }
  for (const sx of [-1, 1]) { const ch = mesh(new THREE.CircleGeometry(0.09, 20), T(0xc4f5b8, { soft: true, opacity: 0.95, gloss: 0, sheen: 0 }), sx * 0.33, 0.86, 0.59); ch.rotation.y = sx * 0.5; body.add(ch); } // soft cheek blush
  const mouth = mesh(inkStroke(0.125, 0.042, 0.011), ink, 0, 0.80, 0.655); mouth.userData.ink = true; body.add(mouth);
  // lotus saddle: pale petals edged in bright Taboshi
  const saddle = new THREE.Group(); saddle.position.y = 1.32; body.add(saddle);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = mesh(new THREE.ConeGeometry(0.16, 0.5, 10), T(i % 2 ? CREAM : TABOSHI_L, { gloss: 0.75, sheen: 0.6 }), Math.cos(a) * 0.32, 0.02, Math.sin(a) * 0.32); p.scale.z = 0.6; p.rotation.z = -Math.cos(a) * 1.1; p.rotation.x = Math.sin(a) * 1.1; saddle.add(p); }
  saddle.add(mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.08, 32), T(CREAM, { gloss: 0.8, sheen: 0.5 })));
  saddle.add(mesh(new THREE.TorusGeometry(0.36, 0.025, 8, 40), T(TABOSHI_D, { gloss: 0.9 }), 0, 0.04, 0)).rotation.x = Math.PI / 2;
  // leaf crest at the back: a little Taboshi leaf
  const crest = mesh(new THREE.SphereGeometry(0.22, 24, 14), T(TABOSHI_L, { gloss: 0.95, sheen: 0.8 }), 0, 1.38, -0.42); crest.scale.set(0.35, 1, 1.4); crest.rotation.x = -0.6; body.add(crest);
  const rib = mesh(new THREE.BoxGeometry(0.02, 0.04, 0.5), T(TABOSHI_DEEP), 0, 1.4, -0.42); rib.rotation.x = -0.6; body.add(rib);
  // short legs + Taboshi-leaf feet (pointed tip forward, midrib, a slight curl; same gloss as the body). The existing walk cycle rotates these groups.
  const legs: THREE.Object3D[] = [];
  const leafM = SH(TABOSHI_L, TABOSHI, TABOSHI_D, { gloss: 0.85, sheen: 0.45 });
  for (const sx of [-1, 1]) {
    const l = new THREE.Group(); l.position.set(sx * 0.3, 0.3, 0.05);
    const ankle = mesh(new THREE.CylinderGeometry(0.055, 0.08, 0.2, 16), dark, 0, -0.12, 0);
    ankle.userData.noOutline = true; l.add(ankle); // petiole, hidden in the outline of the leaf
    const foot = mesh(taboshiLeafGeo(0.42, 0.26, 0.03), leafM, 0, -0.27, 0.05); foot.name = 'hasuFoot'; /* NB29 #6: the garden's leaf-feet styles decorate these */
    foot.rotation.y = sx * 0.18; foot.rotation.x = -0.08;
    l.add(foot); body.add(l); legs.push(l);
  }
  const tail = mesh(new THREE.ConeGeometry(0.12, 0.35, 14), T(TABOSHI, { gloss: 0.9, sheen: 0.4 }), 0, 0.55, -0.66); tail.rotation.x = -1.9; body.add(tail);
  if (fledge || grown) for (const sx of [-1, 1]) { // M3 Fledgling: two small leaf wings in bright Taboshi; the body stays Taboshi green
    const w = mesh(new THREE.SphereGeometry(0.3, 22, 14), T(TABOSHI_L, { gloss: 0.9, sheen: 0.8 }), sx * 0.62, 1.0, -0.18); w.scale.set(0.18, 0.7, 1.35); w.rotation.set(-0.35, sx * 0.25, sx * 0.55); w.name = 'wing'; body.add(w);
    if (grown) w.scale.set(0.22, 0.95, 1.9); // M4 Hasu Grown: broad leaf wings
    const mid = mesh(new THREE.BoxGeometry(0.02, 0.03, 0.6), T(TABOSHI_DEEP), sx * 0.65, 1.0, -0.18); mid.rotation.set(-0.35, sx * 0.25, sx * 0.55); body.add(mid);
  }
  if (grown) { // M4 Hasu Grown: a three-leaf crown and a sturdier (wider, not taller: the saddle height is unchanged) body
    for (let i = -1; i <= 1; i++) { const l = mesh(new THREE.SphereGeometry(0.16, 16, 10), T(i ? TABOSHI_L : TABOSHI, { gloss: 0.9, sheen: 0.8 }), i * 0.16, 1.5 - Math.abs(i) * 0.05, -0.28); l.scale.set(0.35, 1.25, 0.6); l.rotation.set(-0.3, 0, -i * 0.5); l.name = 'crown'; body.add(l); }
    body.scale.set(1.12, 1, 1.1);
  }
  if (elder) { // M6 Hasu Elder: two more crown leaves, long wingtips and a quiet veil ring over the crown. The body stays Taboshi green (#2D8B36)
    for (const sx of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.15, 16, 10), T(TABOSHI_L, { gloss: 0.9, sheen: 0.8 }), sx * 0.3, 1.42, -0.3); l.scale.set(0.32, 1.1, 0.55); l.rotation.set(-0.3, 0, -sx * 0.9); l.name = 'crown'; body.add(l);
      const tip = mesh(new THREE.SphereGeometry(0.22, 16, 10), T(TABOSHI_PALE, { gloss: 0.8, sheen: 0.7 }), sx * 1.05, 1.18, -0.42); tip.scale.set(0.16, 0.5, 1.2); tip.rotation.set(-0.3, sx * 0.3, sx * 0.8); tip.name = 'wing'; body.add(tip); }
    const veil = mesh(new THREE.TorusGeometry(0.42, 0.03, 8, 48), T(TABOSHI_PALE, { opacity: 0.75, gloss: 0.6, sheen: 0.8 }), 0, 1.82, -0.28); veil.rotation.x = Math.PI / 2; veil.name = 'veil'; body.add(veil);
  }
  return { g, parts: { body, egg, saddle, crest, legL: legs[0], legR: legs[1], eyeL: eyes[0], eyeR: eyes[1] } };
}
/** Tend-plot growth stage model. 1 seed · 2 sprout · 3 closed bud · 4 Taboshi pod in a lotus · 5 opened (hatched). */
export function buildSeedStage(stage: number): THREE.Group {
  const g = new THREE.Group(); const jade = T(TABOSHI), jd = T(TABOSHI_D), lt = T(TABOSHI_L), pale = T(CREAM), stem = T(TABOSHI_DEEP);
  const seed = () => { const s = mesh(shade(new THREE.SphereGeometry(0.28, 14, 10), 0x4fae58, TABOSHI, TABOSHI_D), SHADE(0x4fae58, TABOSHI, TABOSHI_D)); s.scale.set(0.8, 1.15, 0.8); return s; };
  if (stage <= 1) { const s = seed(); s.position.y = 0.32; g.add(s); return g; }
  if (stage === 2) { const s = seed(); s.position.y = 0.25; g.add(s); g.add(mesh(new THREE.CylinderGeometry(0.04, 0.05, 0.7, 5), stem, 0, 0.65, 0));
    for (const sx of [-1, 1]) { const l = mesh(new THREE.SphereGeometry(0.2, 8, 5), sx > 0 ? jade : lt, sx * 0.18, 0.98, 0); l.scale.set(1.3, 0.25, 0.7); l.rotation.z = sx * 0.4; g.add(l); } return g; }
  g.add(mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.1, 6), stem, 0, 0.55, 0));
  const petals = (n: number, r: number, open: number, y: number, col: THREE.Material) => { for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const p = mesh(new THREE.ConeGeometry(0.2, 0.75, 4), col, Math.cos(a) * r, y, Math.sin(a) * r); p.rotation.z = -Math.cos(a) * open; p.rotation.x = Math.sin(a) * open; g.add(p); } };
  if (stage === 3) { petals(6, 0.12, 0.25, 1.45, jd); petals(6, 0.08, 0.1, 1.55, jade); return g; }
  if (stage === 4) { petals(8, 0.4, 1.0, 1.35, jd); const pod = mesh(shade(new THREE.SphereGeometry(0.45, 16, 12), 0x4fae58, TABOSHI, TABOSHI_D), SHADE(0x4fae58, TABOSHI, TABOSHI_D), 0, 1.6, 0); pod.scale.y = 1.2; g.add(pod);
    const band = mesh(new THREE.TorusGeometry(0.46, 0.03, 4, 20), lt, 0, 1.6, 0); band.rotation.x = Math.PI / 2; g.add(band); band.layers.enable(1); g.add(mesh(new THREE.TorusGeometry(0.47, 0.015, 4, 20), pale, 0, 1.75, 0)).rotation.x = Math.PI / 2; return g; }
  petals(8, 0.5, 1.35, 1.25, jd); petals(8, 0.3, 0.9, 1.3, jade); // opened lotus, empty — Hasu hatched
  return g;
}

/** M8: the far silhouette as a painted card: one camera-facing sprite painted on a canvas (dusk haze, a dark faceless toad,
 *  a thin warm rim and mist across its feet). Two paintings, facing the ring and turned away; the turn swaps them.
 *  It is never reachable and never shows a face. */
function paintSil(back: boolean): THREE.CanvasTexture {
  const S = 512, c = document.createElement('canvas'); c.width = c.height = S; const x = c.getContext('2d')!;
  const hz = x.createRadialGradient(S / 2, S * 0.56, 20, S / 2, S * 0.56, S * 0.5); hz.addColorStop(0, 'rgba(120,70,90,0.42)'); hz.addColorStop(0.55, 'rgba(60,34,60,0.18)'); hz.addColorStop(1, 'rgba(20,10,30,0)');
  x.fillStyle = hz; x.fillRect(0, 0, S, S);
  const body = () => { x.beginPath();
    if (!back) { // seated, head up, facing out: two eye bumps over a broad head, forelegs planted
      x.moveTo(96, 452); x.bezierCurveTo(70, 380, 104, 300, 168, 272); x.bezierCurveTo(150, 236, 166, 186, 196, 168);
      x.bezierCurveTo(194, 132, 236, 120, 248, 150); x.quadraticCurveTo(256, 140, 264, 150); x.bezierCurveTo(276, 120, 318, 132, 316, 168);
      x.bezierCurveTo(346, 186, 362, 236, 344, 272); x.bezierCurveTo(408, 300, 442, 380, 416, 452); x.lineTo(338, 452); x.lineTo(334, 380); x.lineTo(306, 452);
      x.lineTo(206, 452); x.lineTo(178, 380); x.lineTo(174, 452); x.closePath();
    } else { // turned away: the rounded back, a low spine ridge and haunches, the head sunk forward out of sight
      x.moveTo(90, 452); x.bezierCurveTo(60, 370, 110, 280, 190, 250); x.bezierCurveTo(206, 210, 240, 196, 256, 204);
      x.bezierCurveTo(272, 196, 306, 210, 322, 250); x.bezierCurveTo(402, 280, 452, 370, 422, 452); x.closePath(); } };
  x.save(); x.shadowColor = 'rgba(255,190,120,0.85)'; x.shadowBlur = 26; body(); x.fillStyle = '#07060c'; x.fill(); x.restore();
  const sh = x.createLinearGradient(0, 130, 0, 452); sh.addColorStop(0, '#1a1220'); sh.addColorStop(0.45, '#0a0810'); sh.addColorStop(1, '#040308');
  body(); x.fillStyle = sh; x.fill();
  x.save(); body(); x.clip(); x.globalCompositeOperation = 'lighter'; // a thin warm rim along the lit (upper left) edge
  x.lineWidth = 7; x.strokeStyle = 'rgba(255,196,130,0.5)'; x.translate(5, 5); body(); x.stroke();
  x.globalCompositeOperation = 'source-over'; x.lineWidth = 2; x.strokeStyle = 'rgba(40,26,46,0.55)';
  for (let i = 0; i < 14; i++) { const y = 220 + i * 16; x.beginPath(); x.moveTo(110 + (i * 37) % 60, y); x.bezierCurveTo(200, y - 10, 300, y + 8, 410 - (i * 23) % 50, y - 4); x.stroke(); } // brush texture
  x.restore();
  for (let i = 0; i < 9; i++) { const y = 418 + i * 9, w = 0.12 + (i % 3) * 0.05; const m = x.createLinearGradient(40, 0, S - 40, 0); // mist over the feet
    m.addColorStop(0, 'rgba(90,60,90,0)'); m.addColorStop(0.5, `rgba(120,86,110,${w})`); m.addColorStop(1, 'rgba(90,60,90,0)'); x.fillStyle = m; x.fillRect(40, y, S - 80, 7); }
  const fade = x.createLinearGradient(0, 452, 0, S); fade.addColorStop(0, 'rgba(0,0,0,0)'); fade.addColorStop(1, 'rgba(0,0,0,1)');
  x.globalCompositeOperation = 'destination-out'; x.fillStyle = fade; x.fillRect(0, 452, S, S - 452); x.globalCompositeOperation = 'source-over';
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 2; return t;
}
export function buildSilhouette(): THREE.Group {
  const g = new THREE.Group(); const front = paintSil(false), back = paintSil(true);
  const card = new THREE.Sprite(new THREE.SpriteMaterial({ map: front, transparent: true, depthWrite: false, fog: false, opacity: 1, toneMapped: false }));
  card.scale.set(4.4, 4.4, 1); card.position.set(0, 1.45, 0); g.add(card);
  const tex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const gr = x.createRadialGradient(32, 32, 4, 32, 32, 32); gr.addColorStop(0, 'rgba(255,216,140,0.55)'); gr.addColorStop(1, 'rgba(255,216,140,0)'); x.fillStyle = gr; x.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: tex, transparent: true, depthWrite: false, fog: false, opacity: 0.5 })); halo.scale.setScalar(5.5); halo.position.set(0, 1.4, -0.6); halo.renderOrder = -1; g.add(halo);
  card.renderOrder = 0; g.userData.body = card; g.userData.halo = halo; g.userData.front = front; g.userData.back = back; return g;
}
