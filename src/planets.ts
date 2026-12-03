import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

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
  mat: THREE.ShaderMaterial | null = null;
  decor: { mat: THREE.MeshLambertMaterial; tr: THREE.Color; pos: THREE.Vector3 }[] = [];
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
    for (let i = 0; i < pos.count; i += 3) {
      cc.setHex(def.color).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.07);
      for (let k = 0; k < 3; k++) col.set([cc.r, cc.g, cc.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    let m: THREE.Material;
    if (def.hacked && !this.restored) { this.mat = makeHackMaterial(this.shadowC); m = this.mat; }
    else m = new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true });
    this.group.add(new THREE.Mesh(geo, m));
    this.decorate(rnd);
  }

  private place(o: THREE.Object3D, s: Spot, lift: number) {
    const { p, n } = this.spot(s); o.position.copy(p).addScaledVector(n, lift).sub(this.c);
    o.quaternion.setFromUnitVectors(Y, n); this.group.add(o); return p;
  }
  private lambert(hex: number, flat = true) {
    const mat = new THREE.MeshLambertMaterial({ color: hex, flatShading: flat });
    return mat;
  }
  private track(mesh: THREE.Mesh, world: THREE.Vector3) {
    if (this.def.hacked) this.decor.push({ mat: mesh.material as THREE.MeshLambertMaterial, tr: (mesh.material as THREE.MeshLambertMaterial).color.clone(), pos: world.clone() });
  }
  private decorate(rnd: () => number) {
    const { decor, theme } = this.def; if (!decor) return;
    const padGeo = new THREE.CylinderGeometry(1, 1, 0.12, 14);
    for (let i = 0; i < (decor.pads ?? 0); i++) {
      const s = 0.9 + rnd() * 1.4;
      const m = new THREE.Mesh(padGeo, this.lambert(new THREE.Color().setHSL(0.3 + rnd() * 0.06, 0.55, 0.32 + rnd() * 0.1).getHex()));
      m.scale.set(s, 1, s); const wp = this.place(m, this.randomSpot(rnd), 0.03); this.track(m, wp);
      if (i < (decor.flowers ?? 0)) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 6), this.lambert(0xffa8d8));
        f.position.copy(m.position); f.quaternion.copy(m.quaternion); f.translateY(0.35); this.group.add(f); this.track(f, wp);
      }
    }
    const stemGeo = new THREE.CylinderGeometry(0.22, 0.3, 1.0, 8), capGeo = new THREE.SphereGeometry(0.85, 12, 6, 0, Math.PI * 2, 0, Math.PI / 2);
    const caps = [0xff7a5a, 0xf0a0ff, 0xffd060, 0x7ae0ff];
    for (let i = 0; i < (decor.mushrooms ?? 0); i++) {
      const g = new THREE.Group(); const sc = 0.7 + rnd() * 0.9;
      const st = new THREE.Mesh(stemGeo, this.lambert(0xf3ead2)); st.position.y = 0.5; g.add(st);
      const cap = new THREE.Mesh(capGeo, this.lambert(caps[Math.floor(rnd() * caps.length)])); cap.position.y = 0.95; g.add(cap);
      g.scale.setScalar(sc); const wp = this.place(g, this.randomSpot(rnd), -0.05);
      this.track(st, wp); this.track(cap, wp);
    }
    const rockGeo = new THREE.ConeGeometry(0.55, 1.5, 5), tipGeo = new THREE.OctahedronGeometry(0.22);
    for (let i = 0; i < (decor.rocks ?? 0); i++) {
      const g = new THREE.Group(); const sc = 0.6 + rnd() * 1.0;
      const rk = new THREE.Mesh(rockGeo, this.lambert(0x2a1d1a)); rk.position.y = 0.6; rk.rotation.z = (rnd() - 0.5) * 0.4; g.add(rk);
      const tip = new THREE.Mesh(tipGeo, new THREE.MeshBasicMaterial({ color: rnd() > 0.5 ? 0xff7a1a : 0xffc23a })); tip.position.y = 1.45; g.add(tip);
      g.scale.setScalar(sc); const wp = this.place(g, this.randomSpot(rnd), -0.1); this.track(rk, wp);
    }
    void theme;
  }

  startRestore(nodeWorld: THREE.Vector3) { this.nodePos.copy(nodeWorld); this.restoring = true; if (this.mat) this.mat.uniforms.uNode.value.copy(nodeWorld); }
  update(dt: number, time: number) {
    if (this.mat) {
      if (this.restoring) { this.restoreT = Math.min(1, this.restoreT + dt / 2.6); if (this.restoreT >= 1) { this.restoring = false; this.restored = true; } }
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
        float d=distance(vW,uNode); float r=uRestore*45.0;
        float m=uRestore>0.0?1.0-smoothstep(r-3.0,r,d):0.0;
        float edge=smoothstep(2.0,0.0,abs(d-r))*step(0.001,uRestore)*step(uRestore,0.999);
        vec3 col=mix(sh,tr,m)+vec3(0.1,0.9,0.9)*edge*0.7;
        gl_FragColor=vec4(col,1.0);
        #include <colorspace_fragment>
      }`,
  });
}

export function makeLabel(text: string, color = '#ffffff', scale = 4, sub?: string): THREE.Sprite {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128; const g = c.getContext('2d')!;
  g.fillStyle = 'rgba(5,10,25,.7)'; g.beginPath(); g.roundRect(4, 4, 504, 120, 18); g.fill();
  g.fillStyle = color; g.font = 'bold 40px system-ui,sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle';
  g.fillText(text, 256, sub ? 46 : 64);
  if (sub) { g.fillStyle = '#9fb4cc'; g.font = '28px system-ui,sans-serif'; g.fillText(sub, 256, 92); }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace;
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, transparent: true, depthWrite: false })); s.scale.set(scale, scale / 4, 1); return s;
}
