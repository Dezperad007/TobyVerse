/* M15 graphics pass: solid-geometry guarantee, carved portal arches with a layered vortex, floating crystal shards (NB30: no longer rune pieces). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { part } from './propart';
import { runeTick } from './scrollrunes';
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
/** NB34: where the flanking lantern for side sx stands (x, y shift, z): beside the column on flat ground; on a tube the arch is only as wide as the tube lets it be, so the lamps stand on the cradle slab, in front of and behind the columns */
export const portalLamp = (sx: number, seated: boolean): [number, number, number] => seated ? [sx * 1.95, -0.28, sx * 0.98] : [sx * 2.75, 0, 0.25];
/** NB34: seat = a ring planet's tube (arch-local units: the tube's minor radius and how far the plinth is sunk): the arch gets a stone cradle slab whose underside is the tube's own curve, so the plinth never overhangs the edge */
export function portalArch(col: number, locked: boolean, seed: number, seat?: { tube: number; sink: number }): THREE.Mesh {
  const P: THREE.BufferGeometry[] = [], lo = GQ.level === 'low'; const stone = locked ? 0x5a6070 : 0x8a92a6, dark = locked ? 0x3a3f4a : 0x5a6276, lite = locked ? 0x70788a : 0xb4bccc;
  const bronze = locked ? 0x6a6458 : 0xc89a4a, gem = locked ? 0x4a5060 : col; const G = -1.85;
  // stepped plinth across the whole arch
  P.push(part(box(4.9, 0.22, 1.5).translate(0, G + 0.08, 0), dark), part(box(4.5, 0.18, 1.2).translate(0, G + 0.27, 0), stone));
  for (const sx of [-1, 1]) { const x = sx * 1.95;
    P.push(part(box(0.86, 0.34, 0.86).translate(x, G + 0.52, 0), lite), part(box(0.74, 0.1, 0.74).translate(x, G + 0.74, 0), bronze));
    P.push(part(cyl(0.27, 0.31, 2.05, lo ? 12 : 20).translate(x, G + 1.8, 0), stone));
    P.push(part(new THREE.LatheGeometry([[0.001, G + 0.78], [0.4, G + 0.78], [0.39, G + 0.85], [0.33, G + 0.93], [0.001, G + 0.93]].map(([r, y]) => new THREE.Vector2(r, y)), lo ? 10 : 18).translate(x, 0, 0), lite)); /* NB40: a moulded column base */
    P.push(part(box(0.92, 0.1, 0.52).translate(x, G + 2.78, 0), dark)); /* corbel under the capital */
    if (!lo) for (let f = 0; f < 10; f++) { const a = f / 10 * Math.PI * 2 + 0.31; if (Math.abs(Math.cos(a)) > 0.85) continue; P.push(part(box(0.04, 1.1, 0.03).translate(0, G + 1.8, 0.29).rotateY(a).translate(x, 0, 0), dark)); } /* flutes (the rune faces stay clear) */
    for (const y of [G + 1.05, G + 2.55]) P.push(part(new THREE.TorusGeometry(0.3, 0.05, 5, 14).rotateX(Math.PI / 2).translate(x, y, 0), bronze));
    P.push(part(box(0.72, 0.22, 0.72).translate(x, G + 2.92, 0), lite));
    // flanking lantern on the outer face
    const [lx, ly, lz] = portalLamp(sx, !!seat); P.push(part(cyl(0.1, 0.14, 0.9, 6).translate(lx, G + 0.75 + ly, lz), dark), part(box(0.34, 0.06, 0.34).translate(lx, G + 1.22 + ly, lz), bronze), part(new THREE.ConeGeometry(0.26, 0.24, 4).rotateY(Math.PI / 4).translate(lx, G + 1.72 + ly, lz), bronze));
    /* NB40: the lantern's fire box (four posts and a top frame around the flame), an eave under the roof and a finial */
    for (const ax of [-1, 1]) for (const az of [-1, 1]) P.push(part(box(0.035, 0.36, 0.035).translate(lx + ax * 0.13, G + 1.43 + ly, lz + az * 0.13), dark));
    P.push(part(box(0.34, 0.04, 0.34).translate(lx, G + 1.62 + ly, lz), bronze), part(box(0.42, 0.03, 0.42).translate(lx, G + 1.615 + ly, lz), dark), part(new THREE.SphereGeometry(0.05, 6, 4).translate(lx, G + 1.88 + ly, lz), bronze));
    if (!lo) for (let i = 0; i < 4; i++) P.push(part(new THREE.ConeGeometry(0.025, 0.1, 4).translate(0, 0.05, 0).rotateX(0.8).translate(0, G + 1.6 + ly, 0.28).rotateY(i * Math.PI / 2 + Math.PI / 4).translate(lx, 0, lz), bronze));
  }
  // the arch over the ring, with carved voussoir bands and a keystone emblem
  const AY = G + 3.03; if (!lo) P.push(part(new THREE.TorusGeometry(1.64, 0.05, 4, 28, Math.PI).translate(0, AY, 0.26), dark), part(new THREE.TorusGeometry(1.64, 0.05, 4, 28, Math.PI).translate(0, AY, -0.26), dark)); P.push(part(new THREE.TorusGeometry(1.95, 0.3, 8, 28, Math.PI).translate(0, AY, 0), stone), part(new THREE.TorusGeometry(1.95, 0.08, 5, 28, Math.PI).translate(0, AY, 0.3), bronze), part(new THREE.TorusGeometry(1.95, 0.08, 5, 28, Math.PI).translate(0, AY, -0.3), bronze));
  for (let k = 1; k < 8; k++) { const a = k / 8 * Math.PI; P.push(part(box(0.1, 0.66, 0.66).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 1.95, AY + Math.sin(a) * 1.95, 0), dark)); }
  P.push(part(box(0.62, 0.74, 0.74).translate(0, AY + 1.95, 0), lite), part(new THREE.OctahedronGeometry(0.26, 0).scale(0.8, 1.2, 0.5).translate(0, AY + 1.95, 0.4), gem), part(new THREE.OctahedronGeometry(0.26, 0).scale(0.8, 1.2, 0.5).translate(0, AY + 1.95, -0.4), gem));
  if (seat) { /* NB34: the cradle: a slab under the plinth, cut to the tube's curve (and 0.3 below it), so both ends sit on the flanks instead of hanging past them */
    const hw = 2.45, top = G + 0.04, ys = (x: number) => G + seat.sink - seat.tube + Math.sqrt(Math.max(0, seat.tube * seat.tube - x * x)); const sh = new THREE.Shape(); sh.moveTo(-hw, top); sh.lineTo(hw, top);
    for (let i = 0; i <= 16; i++) { const x = hw - 2 * hw * i / 16; sh.lineTo(x, ys(x) - 0.3); } sh.closePath();
    P.push(part(new THREE.ExtrudeGeometry(sh, { depth: 2.4, bevelEnabled: false, steps: 1 }).translate(0, 0, -1.2), stone));
    for (const sz of [-1, 1]) P.push(part(box(4.7, 0.05, 0.06).translate(0, top + 0.01, sz * 1.19), bronze)); /* a thin bronze edge on the slab's two long sides */
  }
  // rubble at the foot (flat ground only)
  if (!seat) for (let k = 0; k < 4; k++) { const a = seed * 2.3 + k * 1.7, r = 0.12 + 0.05 * (k % 2); P.push(part(new THREE.DodecahedronGeometry(r, 0).scale(1.2, 0.6, 1).translate((k < 2 ? -1 : 1) * (2.3 + 0.2 * Math.sin(a)), G + 0.06, 0.65 * Math.cos(a)), k % 2 ? dark : stone)); }
  const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, true, { vertexColors: true })); P.forEach(g => g.dispose());
  m.name = 'portalArch'; m.userData.solidArch = true; return m;
}
/** glowing parts of the arch (runes on the column faces, lantern flames, keystone gems): one additive-free bright mesh on the bloom layer */
export function portalRunes(col: number, seated = false): THREE.Mesh {
  const P: THREE.BufferGeometry[] = []; const G = -1.85;
  for (const sx of [-1, 1]) { const x = sx * 1.95; for (let k = 0; k < 3; k++) P.push(new THREE.BoxGeometry(0.1, 0.24, 0.03).rotateZ(k % 2 ? 0.5 : -0.5).translate(x, G + 1.35 + k * 0.4, 0.29), new THREE.BoxGeometry(0.1, 0.24, 0.03).rotateZ(k % 2 ? 0.5 : -0.5).translate(x, G + 1.35 + k * 0.4, -0.29));
    { const [lx, ly, lz] = portalLamp(sx, seated); P.push(new THREE.OctahedronGeometry(0.12, 0).translate(lx, G + 1.45 + ly, lz)); } }
  for (const g of P) { if (g.index) { /* noop */ } }
  const clean = P.map(g => { const n = g.index ? g.toNonIndexed() : g; for (const k of Object.keys(n.attributes)) if (k !== 'position' && k !== 'normal') n.deleteAttribute(k); return n; });
  const m = new THREE.Mesh(mergeGeometries(clean)!, new THREE.MeshBasicMaterial({ color: new THREE.Color(col).lerp(new THREE.Color(0xffffff), 0.35) })); m.name = 'portalRunes'; glow(m, false); return m;
}
/** the luminous inner vortex: two counter-turning spiral layers (additive, behind the solid frame by depth) */
export function portalVortex(col: number, locked: boolean): THREE.Mesh {
  /* NB37: the gate is a window into a swirling tunnel (deep, dark centre, arms twisting into depth, stars streaming toward a far light, a bright lip)
     instead of stacked additive glows, which washed out to a white disc under High bloom. Locked gates stay a dim, still-grey veil. */
  const mat = new THREE.ShaderMaterial({ uniforms: { uC: { value: new THREE.Color(col) }, uTime: shared.uTime, uK: { value: locked ? 0.35 : 1.0 }, uL: { value: locked ? 1 : 0 } },
    transparent: true, depthWrite: false, side: THREE.DoubleSide, toneMapped: false,
    vertexShader: `varying vec2 vU; void main(){ vU = position.xy / 1.4; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
    fragmentShader: `uniform vec3 uC; uniform float uTime, uK, uL; varying vec2 vU;
      float hh(vec2 p){ return fract(sin(dot(p, vec2(41.3, 289.1))) * 45758.5453); }
      void main(){ float r = length(vU); if (r > 1.0) discard; float a = atan(vU.y, vU.x); float sp = uTime * (1.0 - uL * 0.85);
      float d = 1.0 / (r + 0.18); float tw = a + d * 1.9 - sp * 1.3;
      float arms = pow(0.5 + 0.5 * sin(tw * 3.0), 2.5), fine = pow(0.5 + 0.5 * sin(-a * 5.0 + d * 3.2 - sp * 2.1), 6.0);
      vec3 deep = uC * 0.10 + vec3(0.012, 0.006, 0.03);
      vec3 c = mix(deep, uC * 1.05, arms * (0.18 + 0.82 * r)) + mix(uC, vec3(1.0), 0.5) * fine * 0.25 * r;
      vec2 sc = vec2(floor(a * 9.549 * 2.0), floor(d * 6.0 + sp * 3.0)); float st = step(0.93, hh(sc)) * smoothstep(0.15, 0.6, r);
      c += mix(uC, vec3(1.0), 0.7) * st * 0.8;
      c += mix(uC, vec3(1.0), 0.65) * exp(-r * r * 22.0) * 0.9; /* the far light */
      c += mix(uC, vec3(1.0), 0.35) * smoothstep(0.8, 0.985, r) * 0.95; /* the lip */
      if (uL > 0.5) c = mix(vec3(dot(c, vec3(0.3, 0.5, 0.2))), c, 0.25);
      float al = (0.9 - 0.25 * (1.0 - r) * uL) * (1.0 - smoothstep(0.975, 1.0, r));
      gl_FragColor = vec4(c * uK, al * mix(1.0, 0.55, uL)); }` });
  const m = new THREE.Mesh(new THREE.CircleGeometry(1.4, 40), mat); m.name = 'portalVortex'; return m;
}

/* NB30: floating crystal shards and drifting motes (were carved rune pieces since NB26, which read as collectible runes).
   A main shard with two smaller ones, tinted with the world's rim colour; no glyphs, rune shapes or labels. Same spots, count, bob and spin. */
let moteTex: THREE.Texture | null = null;
function moteMap() { if (moteTex) return moteTex; const cv = document.createElement('canvas'); cv.width = cv.height = 32; const c = cv.getContext('2d')!;
  const gr = c.createRadialGradient(16, 16, 0, 16, 16, 16); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.5)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 32, 32);
  moteTex = new THREE.CanvasTexture(cv); return moteTex; }
function crystalShard(col: number, k: number) {
  const g = new THREE.Group(); const base = new THREE.Color(col); const hsl = { h: 0, s: 0, l: 0 }; base.getHSL(hsl);
  const tint = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s * 1.1 + 0.15), Math.min(0.58, hsl.l * 0.8));
  const lite = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s + 0.1), Math.min(0.74, hsl.l * 0.95 + 0.08));
  const glowC = new THREE.Color().setHSL(hsl.h, Math.min(1, hsl.s + 0.2), 0.66);
  const body = toon(0xffffff, true, { vertexColors: true });
  /* hexagonal crystal: pointed tip, straight prism sides, tapered root */
  const crystal = (r: number, len: number, c: THREE.Color) => { const geo = new THREE.CylinderGeometry(r * 0.05, r, len * 0.34, 6, 1).translate(0, len * 0.83, 0);
    const mid = new THREE.CylinderGeometry(r, r, len * 0.62, 6, 1).translate(0, len * 0.35, 0); const root = new THREE.CylinderGeometry(r, r * 0.25, len * 0.3, 6, 1).translate(0, -len * 0.11, 0);
    for (const x of [geo, mid, root]) x.rotateX(Math.PI); /* root up, point down: a hanging shard */
    const mg = mergeGeometries([geo, mid, root].map(x => { const n = x.index ? x.toNonIndexed() : x; for (const q of Object.keys(n.attributes)) if (q !== 'position' && q !== 'normal') n.deleteAttribute(q); return n; }))!;
    const n = mg.attributes.position.count, a = new Float32Array(n * 3), P = mg.attributes.position;
    for (let i = 0; i < n; i++) { const f = 1.0 - 0.38 * THREE.MathUtils.clamp((P.getY(i) + len * 0.26) / len, 0, 1); const facet = 0.86 + 0.14 * ((i / 6 | 0) % 2); a.set([c.r * f * facet, c.g * f * facet, c.b * f * facet], i * 3); }
    mg.setAttribute('color', new THREE.BufferAttribute(a, 3)); return mg; };
  const P = [part(crystal(0.3, 1.5, tint), 0xffffff),
    part(crystal(0.18, 0.95, lite).rotateZ(-0.5).translate(0.3, -0.32, 0.06), 0xffffff),
    part(crystal(0.15, 0.8, lite).rotateZ(0.55).rotateX(0.25).translate(-0.28, -0.34, -0.05), 0xffffff)];
  const m = new THREE.Mesh(mergeGeometries(P)!, body); P.forEach(x => x.dispose()); m.name = 'crystalShard'; g.add(m);
  if (GQ.level === 'high') {
    const n = 10, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2 + k, r = 0.62 + (i % 3) * 0.12; pos.set([Math.cos(a) * r, Math.sin(i * 2.7) * 0.6, Math.sin(a) * r], i * 3); }
    const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: glowC, size: 0.09, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, map: moteMap() }));
    motes.name = 'crystalMotes'; motes.layers.enable(BLOOM); g.add(motes); }
  return g;
}
const floaters: { o: THREE.Object3D; base: THREE.Vector3; n: THREE.Vector3; ph: number; sp: number }[] = [];
export function clearMystic() { floaters.length = 0; }
export function runeStones(wg: THREE.Group, c: THREE.Vector3, R: number, count: number, col: number, seed: number, avoid: THREE.Vector3[]) {
  const h = (x: number) => { const s = Math.sin(x * 127.1 + seed * 311.7) * 43758.5453; return s - Math.floor(s); };
  let placed = 0;
  for (let i = 0; i < count * 4 && placed < count; i++) { const z = h(i) * 2 - 1, a = h(i + 50) * Math.PI * 2, r = Math.sqrt(1 - z * z); const n = new V(Math.cos(a) * r, z, Math.sin(a) * r);
    const base = c.clone().addScaledVector(n, R + 3.2 + h(i + 9) * 2.2); if (avoid.some(p => p.distanceTo(base) < 4.5)) continue;
    const g = crystalShard(col, placed); g.scale.setScalar(0.62 * (0.95 + h(i + 7) * 0.45) / 0.95);
    g.position.copy(base); g.quaternion.setFromUnitVectors(new V(0, 1, 0), n); g.rotateY(h(i + 3) * 6.28); g.name = 'runeStone'; /* internal name kept: the NB27 worlds check skips these floaters by it */
    wg.add(g); floaters.push({ o: g, base, n, ph: h(i + 11) * 6.28, sp: 0.5 + h(i + 13) * 0.5 }); placed++; }
  return placed;
}
export function mysticTick(t: number) {
  for (const f of floaters) { f.o.position.copy(f.base).addScaledVector(f.n, Math.sin(t * f.sp + f.ph) * 0.35); f.o.rotateOnAxis(Yax, 0.012 * f.sp);
    const mo = f.o.getObjectByName('crystalMotes'); if (mo) mo.rotation.y = t * 0.6 * f.sp + f.ph; }
  runeTick(t);
}
const Yax = new V(0, 1, 0);
