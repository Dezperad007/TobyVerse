/* M15 graphics pass: solid-geometry guarantee, carved portal arches with a layered vortex, floating rune stones. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { runeTexture, SCROLL_RUNES } from './scrollrunes';
import { toon, OCC, BLOOM, GQ, shared, glow } from './gfx';
const V = THREE.Vector3;

/** true when a material is meant to read as a solid surface (not glass, glow, water film, sprite or line) */
export function isSolidMat(m: THREE.Material): boolean {
  const a = m as THREE.MeshBasicMaterial;
  return !a.transparent && a.opacity >= 1 && a.blending === THREE.NormalBlending && !(a as any).wireframe;
}
/** M15: every opaque mesh in the world occludes the selective-bloom pass (before, only planet meshes did, so any glow behind a
 *  stone pillar, monument, plinth or the Observatory bloomed straight through it on High) and keeps full depth. */
export function solidify(root: THREE.Object3D): number {
  let n = 0;
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || (o as any).isSprite || m.userData.hull) return;
    const mats = Array.isArray(m.material) ? m.material : [m.material]; if (!mats.length || !mats.every(isSolidMat)) return;
    for (const mt of mats) { if (!mt.depthWrite || !mt.depthTest) { mt.depthWrite = true; mt.depthTest = true; } }
    m.layers.enable(OCC); m.userData.solidVis = true; n++; });
  return n;
}
/** test hook: every solid-looking mesh (toon / standard / basic opaque) under root, and any that would let things show through */
export function solidAudit(root: THREE.Object3D) {
  const bad: { name: string; type: string; transparent: boolean; opacity: number; depthWrite: boolean; depthTest: boolean; occ: boolean }[] = []; let solid = 0, arch = 0;
  root.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m.userData.hull) return; const mats = Array.isArray(m.material) ? m.material : [m.material];
    const archi = m.userData.solidArch === true; if (archi) arch++;
    for (const mt of mats) { const isToon = (mt as any).isMeshToonMaterial || (mt as any).isMeshStandardMaterial || (mt as any).isMeshLambertMaterial;
      if (!isToon && !archi) continue; if (m.userData.glass || mt.userData.ghost) continue; solid++;
      const occ = m.layers.isEnabled(OCC);
      if (mt.transparent || mt.opacity !== 1 || !mt.depthWrite || !mt.depthTest || (GQ.level === 'high' && !occ && !m.layers.isEnabled(BLOOM)))
        bad.push({ name: m.name || m.geometry.type, type: mt.type, transparent: mt.transparent, opacity: mt.opacity, depthWrite: mt.depthWrite, depthTest: mt.depthTest, occ }); } });
  return { solid, arch, bad };
}

const cyl = (rt: number, rb: number, h: number, s = 10) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
/** M15: a carved stone arch around a portal ring (ring radius 1.5, ground at y = -1.85 in the portal's frame) */
export function portalArch(col: number, locked: boolean, seed: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const stone = locked ? 0x5a6070 : 0x8a92a6, dark = locked ? 0x3a3f4a : 0x5a6276, lite = locked ? 0x70788a : 0xb4bccc;
  const bronze = locked ? 0x6a6458 : 0xc89a4a, gem = locked ? 0x4a5060 : col; const G = -1.85;
  // stepped plinth across the whole arch
  P.push(part(box(4.9, 0.22, 1.5).translate(0, G + 0.08, 0), dark), part(box(4.5, 0.18, 1.2).translate(0, G + 0.27, 0), stone));
  for (const sx of [-1, 1]) { const x = sx * 1.95;
    P.push(part(box(0.86, 0.34, 0.86).translate(x, G + 0.52, 0), lite), part(box(0.74, 0.1, 0.74).translate(x, G + 0.74, 0), bronze));
    P.push(part(cyl(0.27, 0.31, 2.05, 12).translate(x, G + 1.8, 0), stone));
    for (const y of [G + 1.05, G + 2.55]) P.push(part(new THREE.TorusGeometry(0.3, 0.05, 5, 14).rotateX(Math.PI / 2).translate(x, y, 0), bronze));
    P.push(part(box(0.72, 0.22, 0.72).translate(x, G + 2.92, 0), lite));
    // flanking lantern on the outer face
    const lx = sx * 2.75; P.push(part(cyl(0.1, 0.14, 0.9, 6).translate(lx, G + 0.75, 0.25), dark), part(box(0.34, 0.06, 0.34).translate(lx, G + 1.22, 0.25), bronze), part(new THREE.ConeGeometry(0.26, 0.24, 4).rotateY(Math.PI / 4).translate(lx, G + 1.72, 0.25), bronze));
  }
  // the arch over the ring, with carved voussoir bands and a keystone emblem
  const AY = G + 3.03; P.push(part(new THREE.TorusGeometry(1.95, 0.3, 8, 28, Math.PI).translate(0, AY, 0), stone), part(new THREE.TorusGeometry(1.95, 0.08, 5, 28, Math.PI).translate(0, AY, 0.3), bronze), part(new THREE.TorusGeometry(1.95, 0.08, 5, 28, Math.PI).translate(0, AY, -0.3), bronze));
  for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; P.push(part(box(0.1, 0.66, 0.66).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 1.95, AY + Math.sin(a) * 1.95, 0), dark)); }
  P.push(part(box(0.62, 0.74, 0.74).translate(0, AY + 1.95, 0), lite), part(new THREE.OctahedronGeometry(0.26, 0).scale(0.8, 1.2, 0.5).translate(0, AY + 1.95, 0.4), gem), part(new THREE.OctahedronGeometry(0.26, 0).scale(0.8, 1.2, 0.5).translate(0, AY + 1.95, -0.4), gem));
  // rubble at the foot
  for (let k = 0; k < 4; k++) { const a = seed * 2.3 + k * 1.7, r = 0.12 + 0.05 * (k % 2); P.push(part(new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.6, 1).translate((k < 2 ? -1 : 1) * (2.3 + 0.2 * Math.sin(a)), G + 0.06, 0.65 * Math.cos(a)), k % 2 ? dark : stone)); }
  const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, true, { vertexColors: true })); P.forEach(g => g.dispose());
  m.name = 'portalArch'; m.userData.solidArch = true; return m;
}
/** glowing parts of the arch (runes on the column faces, lantern flames, keystone gems): one additive-free bright mesh on the bloom layer */
export function portalRunes(col: number): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const G = -1.85;
  for (const sx of [-1, 1]) { const x = sx * 1.95; for (let k = 0; k < 3; k++) P.push(new THREE.BoxGeometry(0.1, 0.24, 0.03).rotateZ(k % 2 ? 0.5 : -0.5).translate(x, G + 1.35 + k * 0.4, 0.29), new THREE.BoxGeometry(0.1, 0.24, 0.03).rotateZ(k % 2 ? 0.5 : -0.5).translate(x, G + 1.35 + k * 0.4, -0.29));
    P.push(new THREE.OctahedronGeometry(0.12, 0).translate(sx * 2.75, G + 1.45, 0.25)); }
  for (const g of P) { if (g.index) { /* noop */ } }
  const clean = P.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  const m = new THREE.Mesh(mergeGeometries(clean)!, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.35) })); m.name = 'portalRunes'; glow(m, false); return m;
}
/** the luminous inner vortex: two counter-turning spiral layers (additive, behind the solid frame by depth) */
export function portalVortex(col: number, locked: boolean): THREE.Mesh {
  const mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(col) }, uTime: shared.uTime, uK: { value: locked ? 0.2 : 0.7 } },
    transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `varying vec2 vU; void main(){ vU = position.xy / 1.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uC; uniform float uTime, uK; varying vec2 vU; void main(){ float r = length(vU); if (r > 1.0) discard; float a = atan(vU.y, vU.x);
      float s1 = 0.5 + 0.5 * sin(a * 3.0 + r * 9.0 - uTime * 2.2), s2 = 0.5 + 0.5 * sin(-a * 5.0 + r * 14.0 - uTime * 1.3);
      float core = exp(-r * r * 5.0), edge = smoothstep(0.7, 0.98, r) * (1.0 - smoothstep(0.98, 1.0, r));
      vec3 c = uC * (pow(s1, 3.0) * 0.55 * (1.0 - r) + pow(s2, 4.0) * 0.3 * r + edge * 0.6) + mix(uC, vec3(1.0), 0.4) * core * 0.3;
      gl_FragColor = vec4(c * uK, 1.0); }` });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), mat); m.name = 'portalVortex'; return m;
}

/* floating rune stones and drifting motes: a few per world, bobbing slowly (one draw each) */
const floaters: { o: THREE.Object3D; base: THREE.Vector3; n: THREE.Vector3; ph: number; sp: number }[] = [];
export function clearMystic() { floaters.length = 0; }
export function runeStones(wg: THREE.Group, c: THREE.Vector3, R: number, count: number, col: number, seed: number, avoid: THREE.Vector3[]) {
  const geoS = new THREE.OctahedronGeometry(0.34, 0); geoS.scale(0.75, 1.35, 0.45);
  const matS = toon(0x6a7488, true); const runeM = new THREE.MeshBasicMaterial({ color: col }); const runeG = new THREE.BoxGeometry(0.07, 0.34, 0.06);
  const h = (x: number) => { const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  const faceG = new THREE.PlaneGeometry(0.34, 0.34); const faceMats = SCROLL_RUNES.map(r => new THREE.MeshBasicMaterial({ map: runeTexture(r.id, false), toneMapped: false }));
  let placed = 0;
  for (let i = 0; i < count * 4 && placed < count; i++) { const z = h(i) * 2 - 1, a = h(i + 50) * Math.PI * 2, r = Math.sqrt(1 - z * z); const n = new V(Math.cos(a) * r, z, Math.sin(a) * r);
    const base = c.clone().addScaledVector(n, R + 3.2 + h(i + 9) * 2.2); if (avoid.some(p => p.distanceTo(base) < 4.5)) continue;
    const g = new THREE.Group(); const s = new THREE.Mesh(geoS, matS); g.add(s); const rn = new THREE.Mesh(runeG, runeM); rn.position.z = 0.17; rn.visible = false; g.add(rn); /* M16: each stone carries one Scroll Rune plate */
    { const fm = faceMats[placed % 4]; for (const sd of [1, -1]) { const f = new THREE.Mesh(faceG, fm); f.position.z = sd * 0.16; if (sd < 0) f.rotation.y = Math.PI; f.name = 'scrollRuneFace'; g.add(f); } }
    g.position.copy(base); g.quaternion.setFromUnitVectors(new V(0, 1, 0), n); g.rotateY(h(i + 3) * 6.28); g.scale.setScalar(0.9 + h(i + 7) * 0.7); g.name = 'runeStone';
    wg.add(g); floaters.push({ o: g, base, n, ph: h(i + 11) * 6.28, sp: 0.5 + h(i + 13) * 0.5 }); placed++; }
  return placed;
}
export function mysticTick(t: number) {
  for (const f of floaters) { f.o.position.copy(f.base).addScaledVector(f.n, Math.sin(t * f.sp + f.ph) * 0.35); f.o.rotateOnAxis(Yax, 0.004 * f.sp); }
}
const Yax = new V(0, 1, 0);
