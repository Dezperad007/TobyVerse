import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { planetMaterial, glow, GQ, OCC, sway, toon } from './gfx';

const V = THREE.Vector3;
export type Shape = 'sphere' | 'cube' | 'torus' | 'cylinder';
export interface PlanetDef {
  id: string; name: string; shape: Shape; pos: [number, number, number];
  size: number;            // sphere radius | cube half-edge | torus major radius
  tube?: number;           // torus tube radius
  round?: number;          // cube / cylinder edge rounding
  height?: number;         // cylinder half-height (axis = world Y)
  theme: 'hub' | 'pond' | 'spore' | 'ember'; color: number; hacked?: boolean;
  decor?: { pads?: number; flowers?: number; mushrooms?: number; rocks?: number };
}
/** A place on a planet: `dir` = ray from planet centre (sphere/cube), or `a`/`b` = ring angle / tube angle (torus). */
export interface Spot { dir?: [number, number, number]; a?: number; b?: number }

const hashRnd = (s: string) => { let h = 2166136261; for (const c of s) h = Math.imul(h ^ c.charCodeAt(0), 16777619); let x = (h >>> 0) || 1; return () => (x = (x * 16807) % 2147483647) / 2147483647; };
const Y = new V(0, 1, 0);

export class Planet {
  c: THREE.Vector3; group = new THREE.Group();
  restored: boolean; restoreT = 0; restoring = false; nodePos = new V();
  mat: THREE.ShaderMaterial | null = null; mesh!: THREE.Mesh; flora = new THREE.Group();
  decor: { mat: THREE.MeshToonMaterial; tr: THREE.Color; pos: THREE.Vector3 }[] = [];
  readonly shadowC = new THREE.Color(0x1d1030);
  constructor(public def: PlanetDef, restored: boolean) {
    this.c = new V(...def.pos); this.restored = restored || !def.hacked; this.restoreT = this.restored ? 1 : 0;
    this.group.position.copy(this.c);
    this.build();
  }
  get hackedActive() { return !!this.def.hacked && !this.restored; }

  /** signed distance to the surface (negative inside); writes outward unit normal to n */
  sdf(p: THREE.Vector3, n: THREE.Vector3): number {
    const { shape, size } = this.def; const dx = p.x - this.c.x, dy = p.y - this.c.y, dz = p.z - this.c.z;
    if (shape === 'sphere') { const l = Math.hypot(dx, dy, dz) || 1e-6; n.set(dx / l, dy / l, dz / l); return l - size; }
    if (shape === 'cube') {
      const r = this.def.round ?? 2, k = size - r;
      const qx = Math.abs(dx) - k, qy = Math.abs(dy) - k, qz = Math.abs(dz) - k;
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), mz = Math.max(qz, 0), len = Math.hypot(mx, my, mz);
      if (len > 1e-6) n.set(Math.sign(dx) * mx / len, Math.sign(dy) * my / len, Math.sign(dz) * mz / len);
      else if (qx >= qy && qx >= qz) n.set(Math.sign(dx) || 1, 0, 0); else if (qy >= qz) n.set(0, Math.sign(dy) || 1, 0); else n.set(0, 0, Math.sign(dz) || 1);
      return len + Math.min(Math.max(qx, qy, qz), 0) - r;
    }
    if (shape === 'cylinder') {
      const r = this.def.round ?? 1.5, L = Math.hypot(dx, dz) || 1e-6, ux = dx / L, uz = dz / L;
      const qx = L - (size - r), qy = Math.abs(dy) - ((this.def.height ?? size) - r);
      const mx = Math.max(qx, 0), my = Math.max(qy, 0), len = Math.hypot(mx, my), sy = Math.sign(dy) || 1;
      if (len > 1e-6) n.set(ux * mx / len, sy * my / len, uz * mx / len);
      else if (qx >= qy) n.set(ux, 0, uz); else n.set(0, sy, 0);
      return len + Math.min(Math.max(qx, qy), 0) - r;
    }
    const L = Math.hypot(dx, dz) || 1e-6, rx = dx / L * size, rz = dz / L * size;
    const vx = dx - rx, vy = dy, vz = dz - rz, l = Math.hypot(vx, vy, vz) || 1e-6;
    n.set(vx / l, vy / l, vz / l); return l - (this.def.tube ?? 3);
  }
  /** surface point + normal for a Spot */
  spot(s: Spot): { p: THREE.Vector3; n: THREE.Vector3 } {
    const n = new V();
    if (this.def.shape === 'torus') {
      const a = s.a ?? 0, b = s.b ?? Math.PI / 2, t = this.def.tube ?? 3;
      const rd = new V(Math.cos(a), 0, Math.sin(a)); n.copy(rd).multiplyScalar(Math.cos(b)).addScaledVector(Y, Math.sin(b));
      return { p: this.c.clone().addScaledVector(rd, this.def.size).addScaledVector(n, t), n };
    }
    const dir = new V(...(s.dir ?? [0, 1, 0])).normalize();
    let lo = 0, hi = this.def.size * 4; const q = new V();
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; q.copy(this.c).addScaledVector(dir, mid); if (this.sdf(q, n) < 0) lo = mid; else hi = mid; }
    q.copy(this.c).addScaledVector(dir, lo); this.sdf(q, n); return { p: q.clone(), n };
  }
  /** allocation-free surface point along a unit direction from the centre (per-frame callers such as glitches) */
  surfaceAt(dir: THREE.Vector3, outP: THREE.Vector3, outN: THREE.Vector3) {
    if (this.def.shape === 'sphere') { outN.copy(dir); outP.copy(this.c).addScaledVector(dir, this.def.size); return; }
    let lo = 0, hi = this.def.size * 4;
    for (let i = 0; i < 40; i++) { const mid = (lo + hi) / 2; outP.copy(this.c).addScaledVector(dir, mid); if (this.sdf(outP, outN) < 0) lo = mid; else hi = mid; }
    outP.copy(this.c).addScaledVector(dir, lo); this.sdf(outP, outN);
  }
  /** allocation-free torus spot (a around the ring, b around the tube) */
  torusAt(a: number, b: number, outP: THREE.Vector3, outN: THREE.Vector3) {
    const t = this.def.tube ?? 3, ca = Math.cos(a), sa = Math.sin(a), cb = Math.cos(b), sb = Math.sin(b);
    outN.set(ca * cb, sb, sa * cb); outP.set(this.c.x + ca * this.def.size, this.c.y, this.c.z + sa * this.def.size).addScaledVector(outN, t);
  }
  randomSpot(r: () => number): Spot {
    if (this.def.shape === 'torus') return { a: r() * Math.PI * 2, b: r() * Math.PI * 2 };
    const v = new V().randomDirection(); return { dir: [v.x, v.y, v.z] };
  }

  private build() {
    const { def } = this; let geo: THREE.BufferGeometry;
    if (def.shape === 'sphere') geo = new THREE.IcosahedronGeometry(def.size, 4);
    else if (def.shape === 'cube') geo = new RoundedBoxGeometry(def.size * 2, def.size * 2, def.size * 2, 5, def.round ?? 2);
    else if (def.shape === 'cylinder') {
      const R = def.size, H = def.height ?? def.size, r = def.round ?? 1.5, pts: THREE.Vector2[] = [new THREE.Vector2(0, -H)];
      for (let i = 0; i <= 5; i++) { const a = -Math.PI / 2 + (i / 5) * Math.PI / 2; pts.push(new THREE.Vector2(R - r + Math.cos(a) * r, -H + r + Math.sin(a) * r)); }
      for (let i = 1; i <= 4; i++) pts.push(new THREE.Vector2(R, -H + r + (i / 5) * (2 * H - 2 * r)));
      for (let i = 0; i <= 5; i++) { const a = (i / 5) * Math.PI / 2; pts.push(new THREE.Vector2(R - r + Math.cos(a) * r, H - r + Math.sin(a) * r)); }
      pts.push(new THREE.Vector2(0, H)); geo = new THREE.LatheGeometry(pts, 28);
    }
    else { geo = new THREE.TorusGeometry(def.size, def.tube ?? 3, 14, 40); geo.rotateX(Math.PI / 2); }
    if (geo.index) geo = geo.toNonIndexed();
    const pos = geo.attributes.position, col = new Float32Array(pos.count * 3), rnd = hashRnd(def.id), cc = new THREE.Color();
    const base = new THREE.Color(def.color), warm = base.clone().offsetHSL(0.03, 0.05, 0.06), cool = base.clone().offsetHSL(-0.04, -0.05, -0.08), q = new V();
    // smooth per-vertex colour (shared vertices get the same colour, so the soft-toon shading stays smooth):
    // low-frequency warm / cool patches + a gentle position-hashed jitter
    const jit = (x: number, y: number, z: number) => { const h = Math.sin(Math.round(x * 2) * 12.9898 + Math.round(y * 2) * 78.233 + Math.round(z * 2) * 37.719) * 43758.5453; return h - Math.floor(h); };
    for (let i = 0; i < pos.count; i += 3) { rnd(); rnd(); } // keep the decor RNG stream (and so every world layout) identical
    for (let i = 0; i < pos.count; i++) {
      q.set(pos.getX(i), pos.getY(i), pos.getZ(i));
      const patch = 0.5 + 0.5 * Math.sin(q.x * 0.21 + Math.sin(q.z * 0.17) * 2.1) * Math.cos(q.y * 0.19 + q.z * 0.07);
      const n2 = 0.5 + 0.5 * Math.sin(q.x * 0.53 + q.y * 0.31) * Math.sin(q.z * 0.47 - q.y * 0.23);
      const j = jit(q.x, q.y, q.z);
      cc.copy(cool).lerp(warm, THREE.MathUtils.smoothstep(patch, 0.2, 0.8)).offsetHSL((j - 0.5) * 0.02, 0, (n2 - 0.5) * 0.06 + (j - 0.5) * 0.03);
      col.set([cc.r, cc.g, cc.b], i * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    let m: THREE.Material;
    if (def.hacked && !this.restored) { this.mat = makeHackMaterial(this.shadowC); m = this.mat; }
    else m = planetMaterial(def.theme);
    this.mesh = new THREE.Mesh(geo, m); this.mesh.layers.enable(OCC);
    this.group.add(this.mesh);
    this.decorate(rnd); if (!this.hackedActive) { this.bake(); this.decor.length = 0; }
    this.flora.visible = !this.hackedActive; this.group.add(this.flora); this.foliage(hashRnd(def.id + ':flora'));
  }

  private place(o: THREE.Object3D, s: Spot, lift: number) {
    const { p, n } = this.spot(s); o.position.copy(p).addScaledVector(n, lift).sub(this.c);
    o.quaternion.setFromUnitVectors(Y, n); this.group.add(o); return p;
  }
  private lambert(hex: number, flat = false) {
    return toon(hex, flat);
  }
  private track(mesh: THREE.Mesh, world: THREE.Vector3) {
    if (this.def.hacked) this.decor.push({ mat: mesh.material as THREE.MeshToonMaterial, tr: (mesh.material as THREE.MeshToonMaterial).color.clone(), pos: world.clone() });
  }
  private decorate(rnd: () => number) {
    const { decor, theme } = this.def; if (!decor) return;
    const padGeo = new THREE.CylinderGeometry(1, 1, 0.12, 14);
    for (let i = 0; i < (decor.pads ?? 0); i++) {
      const s = 0.9 + rnd() * 1.4;
      const m = new THREE.Mesh(padGeo, this.lambert(new THREE.Color().setHSL(0.3 + rnd() * 0.06, 0.55, 0.32 + rnd() * 0.1).getHex()));
      m.scale.set(s, 1, s); m.userData.bake = true; const wp = this.place(m, this.randomSpot(rnd), 0.03); this.track(m, wp);
      if (i < (decor.flowers ?? 0)) { // a lotus: two rings of splayed petals around a gold heart
        const pm = this.lambert(0xffa8d8); pm.emissive.setHex(0x3a1028);
        const f = new THREE.Mesh(lotusGeo(), pm); f.position.copy(m.position); f.quaternion.copy(m.quaternion); f.translateY(0.08); f.rotateY(rnd() * 6.28); f.userData.bake = true; f.userData.sway = 0.4; this.group.add(f); this.track(f, wp);
        const heart = new THREE.Mesh(heartGeo, new THREE.MeshBasicMaterial({ color: 0xffd86b })); heart.position.y = 0.22; heart.userData.bake = true; f.add(heart); glow(heart, false);
      }
    }
    const stemGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), capGeo = new THREE.SphereGeometry(0.85, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const caps = [0xff7a5a, 0xf0a0ff, 0xffd060, 0x7ae0ff];
    for (let i = 0; i < (decor.mushrooms ?? 0); i++) {
      const g = new THREE.Group(); const sc = 0.7 + rnd() * 0.9;
      const st = new THREE.Mesh(stemGeo, this.lambert(0xf3ead2)); st.position.y = 0.5; st.userData.bake = true; g.add(st);
      const cm = this.lambert(caps[Math.floor(rnd() * caps.length)]); cm.emissive.copy(cm.color).multiplyScalar(0.22); cm.userData.emiK = 0.22;
      const cap = new THREE.Mesh(capGeo, cm); cap.position.y = 0.95; cap.userData.bake = true; g.add(cap);
      if (rnd() < 0.6) { const dots = new THREE.Mesh(dotGeo, new THREE.MeshBasicMaterial({ color: 0xfff6d8 })); dots.position.y = 0.95; dots.userData.bake = true; g.add(dots); glow(dots, false); }
      g.scale.setScalar(sc); const wp = this.place(g, this.randomSpot(rnd), -0.05);
      this.track(st, wp); this.track(cap, wp);
    }
    const rockGeo = new THREE.ConeGeometry(0.55, 1.5, 5), tipGeo = new THREE.OctahedronGeometry(0.22);
    for (let i = 0; i < (decor.rocks ?? 0); i++) {
      const g = new THREE.Group(); const sc = 0.6 + rnd() * 1.0;
      const rk = new THREE.Mesh(rockGeo, this.lambert(0x2a1d1a, true)); rk.position.y = 0.6; rk.rotation.z = (rnd() - 0.5) * 0.4; rk.userData.bake = true; g.add(rk);
      const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: rnd() > 0.5 ? 0xff7a1a : 0xffc23a })); tip.position.y = 1.45; tip.userData.bake = true; g.add(tip); glow(tip, false);
      g.scale.setScalar(sc); const wp = this.place(g, this.randomSpot(rnd), -0.1); this.track(rk, wp);
    }
    void theme;
  }

  /** Static decorations (pads, lotus, mushrooms, rocks) collapse into one InstancedMesh per geometry+material kind:
   *  per-object colours become instance colours, glow layers are kept. Hacked planets keep separate meshes because
   *  the restore wave recolours each one. Sporegrove: ~150 decoration draw calls down to ~8. */
  private bake() {
    this.group.updateMatrixWorld(true);
    const inv = new THREE.Matrix4().copy(this.group.matrixWorld).invert();
    const bins = new Map<string, THREE.Mesh[]>();
    this.group.traverse(o => { const m = o as THREE.Mesh; if (!m.isMesh || m === this.mesh || !m.userData.bake) return;
      const mt = m.material as THREE.MeshToonMaterial; const emi = mt.emissive ? (mt.userData.emiK ? 'k' + mt.userData.emiK : mt.emissive.getHex()) : 'b';
      const key = `${m.geometry.uuid}|${mt.type}|${emi}|${m.layers.mask}`; (bins.get(key) ?? bins.set(key, []).get(key)!).push(m); });
    const m4 = new THREE.Matrix4(), c = new THREE.Color();
    for (const list of bins.values()) {
      const src = list[0], sm = src.material as THREE.MeshToonMaterial;
      const mat = sm.clone(); mat.color.setHex(0xffffff);
      const k = sm.userData.emiK as number | undefined;
      if (k) { mat.emissive.setHex(0); mat.onBeforeCompile = sh => { sh.fragmentShader = sh.fragmentShader.replace('#include <emissivemap_fragment>', `#include <emissivemap_fragment>\n#ifdef USE_INSTANCING_COLOR\n totalEmissiveRadiance += vColor * ${k.toFixed(3)};\n#endif`); }; mat.customProgramCacheKey = () => 'emiK' + k; }
      if (src.userData.sway) sway(mat, src.userData.sway, 0.12, 0.35);
      const im = new THREE.InstancedMesh(src.geometry, mat, list.length); im.layers.mask = src.layers.mask; im.raycast = () => {};
      list.forEach((m, i) => { im.setMatrixAt(i, m4.multiplyMatrices(inv, m.matrixWorld)); im.setColorAt(i, c.copy((m.material as THREE.MeshBasicMaterial).color)); });
      im.computeBoundingSphere(); this.group.add(im);
      for (const m of list) { (m.material as THREE.Material).dispose(); m.removeFromParent(); }
    }
    // drop the now-empty helper groups
    for (const ch of [...this.group.children]) if ((ch as THREE.Group).isGroup && ch !== this.flora && ch.children.length === 0) ch.removeFromParent();
  }

  /** instanced ground cover: grass tufts, reeds, pebbles, glow-mushrooms, basalt and ember crystals (one draw call per kind) */
  private foliage(rnd: () => number) {
    const d = this.def, hi = GQ.level === 'high';
    const scale = d.shape === 'torus' ? d.size * (d.tube ?? 3) / 3 : d.shape === 'cube' ? d.size * 1.6 : d.size;
    const k = (n: number) => Math.round(n * scale * (hi ? 1 : 0.5));
    const q = new THREE.Quaternion(), qy = new THREE.Quaternion(), m4 = new THREE.Matrix4(), sv = new V(), pv = new V();
    const add = (geo: THREE.BufferGeometry, mat: THREE.Material, n: number, lift: number, s0: number, s1: number, cols?: number[], bright = false) => {
      if (n <= 0) return; const im = new THREE.InstancedMesh(geo, mat, n); im.raycast = () => {};
      const c = new THREE.Color();
      for (let i = 0; i < n; i++) {
        const { p, n: nn } = this.spot(this.randomSpot(rnd)); q.setFromUnitVectors(Y, nn); qy.setFromAxisAngle(Y, rnd() * Math.PI * 2); q.multiply(qy);
        const s = s0 + rnd() * (s1 - s0); pv.copy(p).addScaledVector(nn, lift).sub(this.c); m4.compose(pv, q, sv.set(s, s * (0.8 + rnd() * 0.5), s)); im.setMatrixAt(i, m4);
        if (cols) { im.setColorAt(i, c.setHex(cols[Math.floor(rnd() * cols.length)]).offsetHSL(0, 0, (rnd() - 0.5) * 0.08)); }
      }
      im.computeBoundingSphere(); if (bright) glow(im, false); this.flora.add(im);
    };
    const lam = (hex: number, emi = 0, flat = false) => { const m = toon(hex, flat); if (emi) m.emissive.setHex(hex).multiplyScalar(emi); return m; };
    if (d.theme === 'hub' || d.theme === 'pond') {
      add(tuftGeo(), sway(lam(0xffffff), 0.2, 0.4, 0.55), k(5), -0.05, 0.7, 1.3, d.theme === 'hub' ? [0x5fbf7a, 0x3f9a5a, 0x7fd08a] : [0x4aa86a, 0x6fc07a, 0x3a8a5a]);
      add(pebbleGeo, lam(0xffffff, 0, true), k(1.4), -0.08, 0.5, 1.1, [0x8892a4, 0x9aa4b4, 0x6a7384]);
      if (d.theme === 'pond') add(reedGeo(), sway(lam(0xffffff), 0.09, 0.5, 0.45), k(1.2), -0.05, 0.8, 1.2, [0x6a8a4a, 0x7a9a5a]);
    } else if (d.theme === 'spore') {
      add(tuftGeo(), sway(lam(0xffffff), 0.2, 0.4, 0.55), k(3), -0.05, 0.6, 1.1, [0x7a5ad0, 0x5a8ad0, 0x9a6ad8]);
      add(glowShroomGeo(), sway(new THREE.MeshBasicMaterial({ color: 0xffffff }), 0.3, 0.2, 0.3), k(2.2), -0.04, 0.6, 1.2, [0x5ff0e0, 0xff8ad8, 0xb6a0ff, 0x8affb0], true);
    } else if (d.theme === 'ember') {
      add(basaltGeo, lam(0xffffff, 0, true), k(2.4), -0.2, 0.5, 1.3, [0x2a1a16, 0x3a2420, 0x1e1412]);
      add(crystalGeo, new THREE.MeshBasicMaterial({ color: 0xffffff }), k(1.2), 0.05, 0.6, 1.2, [0xff7a1a, 0xffb03a, 0xff4a1a], true);
    }
  }
  startRestore(nodeWorld: THREE.Vector3) { this.nodePos.copy(nodeWorld); this.restoring = true; if (this.mat) this.mat.uniforms.uNode.value.copy(nodeWorld); }
  update(dt: number, time: number) {
    if (this.mat) {
      if (this.restoring) { this.restoreT = Math.min(1, this.restoreT + dt / 2.6); if (this.restoreT >= 1) { this.restoring = false; this.restored = true; } }
      if (this.restoreT > 0.6 && !this.flora.visible) this.flora.visible = true;
      this.mat.uniforms.uTime.value = time; this.mat.uniforms.uRestore.value = this.restoreT; this.mat.uniforms.uGlitch.value = 1 - this.restoreT;
    }
    if (this.decor.length) {
      const r = this.restoreT * 45, flick = 0.7 + 0.3 * (Math.sin(time * 60) > -0.2 ? 1 : 0);
      for (const d of this.decor) {
        const m = this.restoring || this.restored ? 1 - THREE.MathUtils.smoothstep(d.pos.distanceTo(this.nodePos), r - 3, r) : 0;
        d.mat.color.copy(this.shadowC).multiplyScalar(flick * 1.4).lerp(d.tr, m);
      }
    }
  }
}

function makeHackMaterial(shadow: THREE.Color) {
  return new THREE.ShaderMaterial({
    vertexColors: true,
    uniforms: { uTime: { value: 0 }, uRestore: { value: 0 }, uGlitch: { value: 1 }, uNode: { value: new V() }, uShadow: { value: shadow }, uLight: { value: new V(0.5, 0.8, 0.4) } },
    vertexShader: `
      uniform float uTime; uniform float uGlitch; varying vec3 vW; varying vec3 vC;
      float h1(float x){return fract(sin(x*91.345)*43758.5453);}
      void main(){ vC=color; vec4 wp=modelMatrix*vec4(position,1.0);
        float band=step(0.93,h1(floor(wp.y*1.5+uTime*7.0)));
        wp.x+=band*0.5*uGlitch*(h1(floor(uTime*10.0))-0.5)*2.0; vW=wp.xyz;
        gl_Position=projectionMatrix*viewMatrix*wp; }`,
    fragmentShader: `
      uniform float uTime; uniform float uRestore; uniform float uGlitch; uniform vec3 uNode; uniform vec3 uShadow; uniform vec3 uLight;
      varying vec3 vW; varying vec3 vC;
      float h2(vec2 p){return fract(sin(dot(p,vec2(127.1,311.7)))*43758.5453);}
      void main(){
        vec3 n=normalize(cross(dFdx(vW),dFdy(vW))); if(dot(n,cameraPosition-vW)<0.0) n=-n;
        float lit=0.4+0.6*max(dot(n,normalize(uLight)),0.0);
        vec3 tr=vC*lit*1.15;
        vec3 sh=uShadow*(0.6+0.8*lit); float cell=h2(floor(vW.xz*0.8)+floor(vW.y*0.8)); sh+=vec3(0.12,0.0,0.18)*cell;
        float scan=step(0.92,fract(vW.y*2.5-uTime*1.5)); sh+=vec3(0.9,0.1,0.8)*scan*0.45;
        float blk=step(0.985,h2(vec2(floor(vW.x*0.7+vW.z*0.7),floor(uTime*9.0)))); sh=mix(sh,vec3(0.05,0.9,0.9)*0.8,blk*uGlitch);
        sh*=0.75+0.25*step(0.4,h2(vec2(floor(uTime*14.0),1.0)));
        float d=distance(vW,uNode); float wob=(h2(floor(vW.xz*1.3)+floor(vW.y*1.3))-0.5)*1.6+sin(atan(vW.z-uNode.z,vW.x-uNode.x)*7.0+uTime*3.0)*0.8;
        float r=uRestore*45.0; float dd=d+wob*step(0.001,uRestore)*step(uRestore,0.999);
        float m=uRestore>0.0?1.0-smoothstep(r-3.0,r,dd):0.0;
        float live=step(0.001,uRestore)*step(uRestore,0.999);
        float x=r-dd; // >0 behind the front (restored side)
        float lead=smoothstep(1.6,0.0,abs(x+0.6))*live;            // cyan leading edge
        float mid=smoothstep(2.2,0.0,abs(x-2.2))*live;             // Taboshi green band
        float tail=smoothstep(3.5,0.0,abs(x-5.5))*live;            // warm gold afterglow
        float bloom=exp(-max(x,0.0)*0.12)*m*live;                  // freshly restored ground is briefly over-saturated
        vec3 trs=mix(tr,tr*1.35+vec3(0.04,0.06,0.0),bloom);
        vec3 col=mix(sh,trs,m)+vec3(0.15,0.95,1.0)*lead*0.85+vec3(0.21,0.84,0.33)*mid*0.55+vec3(1.0,0.78,0.3)*tail*0.25;
        gl_FragColor=vec4(col,1.0);
        #include <colorspace_fragment>
      }`,
  });
}

/** CanvasRenderingContext2D.roundRect is missing before Safari 16 / iOS 16: draw the path by hand there */
function rrect(g: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, r: number) {
  if (typeof (g as any).roundRect === 'function') { (g as any).roundRect(x, y, w, h, r); return; }
  g.moveTo(x + r, y); g.arcTo(x + w, y, x + w, y + h, r); g.arcTo(x + w, y + h, x, y + h, r); g.arcTo(x, y + h, x, y, r); g.arcTo(x, y, x + w, y, r); g.closePath();
}
export function makeLabel(text: string, color = '#ffffff', scale = 4, sub?: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(5,10,25,.7)'; g.beginPath(); rrect(g, 4, 4, 504, 120, 18); g.fill();
  g.fillStyle = color; g.font = 'bold 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, sub ? 46 : 64);
  if (sub) { g.fillStyle = '#9fb4cc'; g.font = '28px system-ui,sans-serif'; g.fillText(sub, 256, 92); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false, toneMapped: false })); s.scale.set(scale, scale / 4, 1); return s;
}

// ---------- shared decoration geometry (built once, kept across world switches) ----------
function memo(f: () => THREE.BufferGeometry) { let g: THREE.BufferGeometry | null = null; return () => { if (!g) { g = f(); g.userData.keep = true; } return g; }; }
const heartGeo = new THREE.SphereGeometry(0.13, 8, 6);
const dotGeo = (() => { const parts: THREE.BufferGeometry[] = []; for (let i = 0; i < 6; i++) { const a = i / 6 * Math.PI * 2, r = 0.45 + (i % 2) * 0.2; const g = new THREE.SphereGeometry(0.07, 5, 4); g.translate(Math.cos(a) * r, Math.sqrt(Math.max(0, 0.72 - r * r)), Math.sin(a) * r); parts.push(g); } return mergeGeometries(parts)!; })();
let _lotus: THREE.BufferGeometry | null = null;
function lotusGeo() {
  if (_lotus) return _lotus; const parts: THREE.BufferGeometry[] = [];
  for (const [n, r, tilt, h, off] of [[7, 0.2, 1.05, 0.5, 0], [6, 0.1, 0.55, 0.42, 0.45]] as [number, number, number, number, number][])
    for (let i = 0; i < n; i++) { const g = new THREE.ConeGeometry(0.13, h, 4); g.translate(0, h / 2, 0); g.scale(1, 1, 0.45); g.rotateX(tilt); g.rotateY(i / n * Math.PI * 2 + off); g.translate(Math.sin(i / n * Math.PI * 2 + off) * r, 0.05, Math.cos(i / n * Math.PI * 2 + off) * r); parts.push(g.toNonIndexed()); }
  _lotus = mergeGeometries(parts)!; _lotus.userData.keep = true; return _lotus;
}
const tuftGeo = memo(function () { const parts: THREE.BufferGeometry[] = []; for (let i = 0; i < 4; i++) { const h = 0.45 + i * 0.09; const g = new THREE.ConeGeometry(0.06, h, 3); g.translate(0, h / 2, 0); g.rotateZ((i - 1.5) * 0.28); g.rotateY(i * 1.7); g.translate((i - 1.5) * 0.05, 0, (i % 2) * 0.06); parts.push(g.toNonIndexed()); } return mergeGeometries(parts)!; });
const reedGeo = memo(function () { const a = new THREE.CylinderGeometry(0.025, 0.035, 1.5, 4); a.translate(0, 0.75, 0); const b = new THREE.CylinderGeometry(0.07, 0.07, 0.32, 5); b.translate(0, 1.42, 0); const c = a.clone(); c.rotateZ(0.18); c.translate(0.14, 0, 0.05); return mergeGeometries([a.toNonIndexed(), b.toNonIndexed(), c.toNonIndexed()])!; });
const pebbleGeo = new THREE.DodecahedronGeometry(0.22); pebbleGeo.scale(1, 0.6, 1);
const glowShroomGeo = memo(function () { const st = new THREE.CylinderGeometry(0.04, 0.06, 0.3, 5); st.translate(0, 0.15, 0); const cap = new THREE.SphereGeometry(0.16, 7, 4, 0, Math.PI * 2, 0, Math.PI / 2); cap.translate(0, 0.28, 0); return mergeGeometries([st.toNonIndexed(), cap.toNonIndexed()])!; });
const basaltGeo = new THREE.CylinderGeometry(0.28, 0.34, 0.9, 6); basaltGeo.translate(0, 0.35, 0);
const crystalGeo = new THREE.OctahedronGeometry(0.16); crystalGeo.scale(0.7, 1.6, 0.7); crystalGeo.translate(0, 0.2, 0);
[heartGeo, dotGeo, pebbleGeo, basaltGeo, crystalGeo].forEach(g => { g.userData.keep = true; });
