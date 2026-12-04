import * as THREE from 'three';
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
  return { g, parts: { base, body, hood, lid, eye, vents, cage } };
}

export type KeeperKind = 'satoby' | 'hush' | 'og';
export const KEEPER_INFO: Record<KeeperKind, { name: string; color: number; css: string; perk: string }> = {
  satoby: { name: 'Satoby', color: 0xd9a520, css: '#ffd86b', perk: 'pulls nearby spores in' },
  hush: { name: 'Hush', color: 0xc8ccd6, css: '#c7cdd6', perk: 'leaves a stillness fog that cools plates and slows bolts' },
  og: { name: 'OG', color: 0x4fb4fe, css: '#7fd0ff', perk: 'longer stuns, and its pulse breaks bolts' },
};
/** A Keeper: round cat-eared body, big starry eyes, small ω mouth (shape read from the official deed art; flat-shaded here). */
export function buildKeeper(kind: KeeperKind): Rig {
  const g = new THREE.Group(), info = KEEPER_INFO[kind];
  const bodyM = kind === 'hush' ? B(info.color, { transparent: true, opacity: 0.82 }) : B(info.color);
  const body = mesh(new THREE.IcosahedronGeometry(0.72, 2), bodyM); body.scale.set(1.1, 0.88, 1); g.add(body);
  for (const sx of [-1, 1]) { const e = mesh(new THREE.ConeGeometry(0.24, 0.42, 4), bodyM, sx * 0.45, 0.62, 0); e.rotation.z = -sx * 0.35; g.add(e); }
  const eyeM = B(0x14204a), hi = B(0xffffff);
  for (const sx of [-1, 1]) { const e = mesh(new THREE.CircleGeometry(0.2, 14), eyeM, sx * 0.28, 0.05, 0.66); g.add(e); const h = mesh(new THREE.CircleGeometry(0.06, 6), hi, sx * 0.28 + 0.06, 0.11, 0.675); g.add(h); }
  const mouth = new THREE.Group(); mouth.position.set(0, -0.2, 0.69); g.add(mouth);
  for (const sx of [-1, 1]) { const a = mesh(new THREE.TorusGeometry(0.06, 0.018, 4, 8, Math.PI), B(0x14204a), sx * 0.06, 0, 0); a.rotation.z = Math.PI; mouth.add(a); }
  if (kind === 'satoby') { const band = mesh(new THREE.TorusGeometry(0.73, 0.05, 4, 20), B(0xffe08a)); band.rotation.x = Math.PI / 2; g.add(band); const gem = mesh(new THREE.OctahedronGeometry(0.12), B(0xfff4c0), 0, 0.42, 0.55); g.add(gem); }
  if (kind === 'hush') for (let i = 0; i < 7; i++) { const s = mesh(new THREE.OctahedronGeometry(0.05), hi); s.position.set(Math.sin(i * 2.3) * 0.55, Math.cos(i * 1.7) * 0.45, 0.45 + (i % 3) * 0.08); g.add(s); }
  if (kind === 'og') { const sh = mesh(new THREE.CircleGeometry(0.22, 12), B(0xbfe6ff), -0.32, 0.38, 0.55); g.add(sh); }
  return { g, parts: { body, mouth } };
}

// ---------- Phase 5: the seed companion (original design; name is a placeholder — see COMPANION in story.ts) ----------
// Colour: mostly Taboshi green (sampled from the TABOSHI leaf art; source noted on the plan Page), with light / dark
// tones for shading and small accents. Unlit + not tone-mapped, so the dominant green shows as the exact hex.
import { TABOSHI, TABOSHI_L, TABOSHI_D, TABOSHI_DEEP, TABOSHI_PALE } from './gfx';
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
/** Taboshi-green egg-shaped hopper with crescent eyes, a pale lotus-petal saddle and a bright leaf crest. ~1.3 m tall. */
export function buildCompanion(): Rig {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  const dark = T(TABOSHI_D), ink = T(INK);
  const egg = mesh(shade(new THREE.SphereGeometry(0.62, 22, 14), 0x4fae58, TABOSHI, TABOSHI_D, 0.3, 0.78), SHADE(0x4fae58, TABOSHI, TABOSHI_D), 0, 0.78, 0); egg.scale.set(1, 1.12, 1.05); body.add(egg);
  const belly = mesh(shade(new THREE.SphereGeometry(0.5, 16, 10), 0xe2f6e0, TABOSHI_PALE, 0x8fcf96, 0.35, 0.8), SHADE(0xe2f6e0, TABOSHI_PALE, 0x8fcf96), 0, 0.66, 0.2); belly.scale.set(0.9, 1, 0.7); body.add(belly);
  // leaf-vein accent down the back (the Taboshi leaf's bright midrib)
  const vein = mesh(new THREE.TorusGeometry(0.66, 0.025, 4, 24, Math.PI * 0.9), T(TABOSHI_L), 0, 0.82, -0.02); vein.rotation.y = Math.PI / 2; vein.rotation.z = -Math.PI * 0.3; vein.scale.set(1, 1.1, 1.05); body.add(vein);
  // crescent eyes (smile-shaped arcs), low on the face like Sensei's
  const eyes: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) { const e = mesh(new THREE.TorusGeometry(0.11, 0.032, 4, 12, Math.PI), ink, sx * 0.22, 0.98, 0.6); e.rotation.z = Math.PI; body.add(e); eyes.push(e); }
  for (const sx of [-1, 1]) { const ch = mesh(new THREE.CircleGeometry(0.07, 10), T(0x9fe0a6, { transparent: true, opacity: 0.8 }), sx * 0.34, 0.86, 0.585); ch.rotation.y = sx * 0.5; body.add(ch); } // soft cheek light
  const mouth = mesh(new THREE.TorusGeometry(0.14, 0.022, 4, 12, Math.PI), ink, 0, 0.8, 0.64); mouth.rotation.z = Math.PI; body.add(mouth);
  // lotus saddle: pale petals edged in bright Taboshi
  const saddle = new THREE.Group(); saddle.position.y = 1.32; body.add(saddle);
  for (let i = 0; i < 8; i++) { const a = i / 8 * Math.PI * 2; const p = mesh(new THREE.ConeGeometry(0.16, 0.5, 4), T(i % 2 ? CREAM : TABOSHI_L), Math.cos(a) * 0.32, 0.02, Math.sin(a) * 0.32); p.rotation.z = -Math.cos(a) * 1.1; p.rotation.x = Math.sin(a) * 1.1; saddle.add(p); }
  saddle.add(mesh(new THREE.CylinderGeometry(0.34, 0.38, 0.08, 12), T(CREAM)));
  saddle.add(mesh(new THREE.TorusGeometry(0.36, 0.025, 4, 20), T(TABOSHI_D), 0, 0.04, 0)).rotation.x = Math.PI / 2;
  // leaf crest at the back: a little Taboshi leaf
  const crest = mesh(new THREE.SphereGeometry(0.22, 10, 6), T(TABOSHI_L), 0, 1.38, -0.42); crest.scale.set(0.35, 1, 1.4); crest.rotation.x = -0.6; body.add(crest);
  const rib = mesh(new THREE.BoxGeometry(0.02, 0.04, 0.5), T(TABOSHI_DEEP), 0, 1.4, -0.42); rib.rotation.x = -0.6; body.add(rib);
  // short legs + feet
  const legs: THREE.Object3D[] = [];
  for (const sx of [-1, 1]) { const l = new THREE.Group(); l.position.set(sx * 0.3, 0.3, 0.05); l.add(mesh(new THREE.CylinderGeometry(0.1, 0.12, 0.3, 6), dark, 0, -0.15, 0)); l.add(mesh(new THREE.BoxGeometry(0.26, 0.08, 0.36), T(TABOSHI_DEEP), 0, -0.3, 0.06)); body.add(l); legs.push(l); }
  const tail = mesh(new THREE.ConeGeometry(0.12, 0.35, 4), T(TABOSHI), 0, 0.55, -0.66); tail.rotation.x = -1.9; body.add(tail);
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
