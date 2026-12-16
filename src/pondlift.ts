/* NB30: the Pond Lift. Once Rune III is collected ("the Pond ascends"), the hub's mirror pond rises on a living water
   column. Step into the column at its base and a bubble carries Sensei and Hasu up to the Mirror of the Pond on top.
   The mirror shows the nearest secrets still unfound (Sky Lotus, Bloom Buds, the Sling Star, comet challenges,
   worlds still waiting to be purified) as a toast plus a journal line, with a panoramic view from above the garden.
   Jump (or walk off the rim) to float gently down. Before Rune III the pond is quiet and gives a hint.
   Flags: "nb30:lift" (first ride), "nb30:mirror" (first look in the mirror). */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { glow, toon, GQ, shared } from './gfx';
export const TOP = 3.45, RISE = 2.6, FALL_V = -2.4;
export interface LiftEnv { scene(): THREE.Scene; rune3(): boolean; secrets(): string[]; flags(): Record<string, boolean>; mark(k: string): void;
  say(m: string, ms?: number): void; sfx(k: string): void; burst(p: THREE.Vector3, n: THREE.Vector3, c: number, k: number): void; learn(id: string): void }
const V = THREE.Vector3;
const vert = `varying vec3 vP; varying vec3 vN; varying vec3 vW; void main(){ vP = position; vN = normalize(normalMatrix * normal); vec4 w = modelViewMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * w; }`;
const colFrag = `uniform float uTime, uLow; varying vec3 vP; varying vec3 vN; varying vec3 vW;
  void main(){ float a = atan(vP.x, vP.z); float y = vP.y;
    float sw = a * 3.0 + y * 1.6 - uTime * 1.4;
    float flow = 0.5 + 0.5 * sin(sw * 2.0 + sin(a * 5.0 - uTime * 0.7));
    float lines = pow(0.5 + 0.5 * sin(sw * 3.0), 6.0);
    float caus = 0.0; if (uLow < 0.5) { float c1 = sin(a * 9.0 + y * 3.0 - uTime * 2.1), c2 = sin(a * 6.0 - y * 4.2 + uTime * 1.6 + sin(a * 3.0)); caus = pow(1.0 - abs(c1 * c2), 5.0); }
    float fres = pow(1.0 - abs(dot(normalize(vN), normalize(-vW))), 2.2);
    float ends = smoothstep(0.0, 0.25, y) * (1.0 - smoothstep(3.05, 3.3, y)) * 0.85 + 0.15;
    vec3 deep = vec3(0.08, 0.36, 0.74), bright = vec3(0.55, 0.86, 1.0);
    vec3 c = mix(deep, bright, flow * 0.4 + lines * 0.45 + caus * 0.5) + bright * fres * 0.7;
    float al = (0.30 + flow * 0.10 + lines * 0.20 + caus * 0.22 + fres * 0.42) * ends; if (uLow < 0.5) al *= 0.66; /* NB37: High stacks two layers + caustics; dimmer so the Mirror and Sensei read through it */
    gl_FragColor = vec4(c, al); }`;
const topFrag = `uniform float uTime, uLow; varying vec3 vP;
  void main(){ float r = length(vP.xy); float a = atan(vP.y, vP.x);
    float rip = 0.5 + 0.5 * sin(r * 7.0 - uTime * 2.4 + sin(a * 4.0 + uTime) * 0.6);
    float caus = uLow < 0.5 ? pow(1.0 - abs(sin(vP.x * 3.1 + uTime * 1.3) * sin(vP.y * 2.7 - uTime * 1.1)), 4.0) : 0.0;
    float rim = smoothstep(2.3, 3.0, r);
    vec3 c = mix(vec3(0.26, 0.58, 0.90), vec3(0.85, 0.96, 1.0), rip * 0.35 + caus * 0.45 + rim * 0.5);
    gl_FragColor = vec4(c, 0.94); }`;
function canvasTex(draw: (c: CanvasRenderingContext2D) => void, s = 32) { const cv = document.createElement('canvas'); cv.width = cv.height = s; draw(cv.getContext('2d')!); return new THREE.CanvasTexture(cv); }
let petalTex: THREE.Texture | null = null, softTex: THREE.Texture | null = null;
const petalMap = () => petalTex ??= canvasTex(c => { c.fillStyle = '#ffd6ec'; c.beginPath(); c.ellipse(16, 16, 7, 13, 0, 0, Math.PI * 2); c.fill(); c.fillStyle = '#fff4fa'; c.beginPath(); c.ellipse(16, 19, 3.5, 7, 0, 0, Math.PI * 2); c.fill(); });
const softMap = () => softTex ??= canvasTex(c => { const gr = c.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(190,235,255,.9)'); gr.addColorStop(0.5, 'rgba(140,210,255,.35)'); gr.addColorStop(1, 'rgba(120,200,255,0)'); c.fillStyle = gr; c.fillRect(0, 0, 64, 64); }, 64);

export class PondLift {
  mg: THREE.Group | null = null; base: THREE.Vector3 | null = null; n: THREE.Vector3 | null = null; active = false;
  mode: 'idle' | 'rise' | 'top' | 'fall' = 'idle'; t = 0; rides = 0; looks = 0; lastHints: string[] = [];
  private bubble: THREE.Mesh | null = null; private anim: THREE.Object3D[] = []; private hintT = -99; private cool = 0;
  private petals: THREE.Points | null = null; private petA: Float32Array | null = null;
  constructor(private e: LiftEnv) {}
  /** called from loadWorld for the hub mirror-pond group */
  build(mg: THREE.Group, rune3: boolean) {
    this.mg = mg; this.mode = 'idle'; this.anim = []; this.petals = null; this.active = rune3; this.cool = 0; this.hideBubble();
    mg.updateMatrixWorld(true); this.base = mg.getWorldPosition(new V()); this.n = new V(0, 1, 0).applyQuaternion(mg.getWorldQuaternion(new THREE.Quaternion())).normalize();
    if (!rune3) return;
    const low = GQ.level === 'low'; const U = () => ({ uTime: shared.uTime, uLow: { value: low ? 1 : 0 } });
    const col = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 3.3, low ? 24 : 48, 1, true), new THREE.ShaderMaterial({ uniforms: U(), vertexShader: vert, fragmentShader: colFrag, transparent: true, depthWrite: false, side: THREE.FrontSide }));
    col.position.y = 1.65; col.name = 'pondLiftColumn'; mg.add(col);
    if (!low) { const inner = new THREE.Mesh(new THREE.CylinderGeometry(2.2, 2.4, 3.2, 32, 1, true), new THREE.ShaderMaterial({ uniforms: U(), vertexShader: vert, fragmentShader: colFrag, transparent: true, depthWrite: false, side: THREE.FrontSide }));
      inner.position.y = 1.6; inner.name = 'pondLiftInner'; mg.add(inner); this.anim.push(inner); }
    const ring = new THREE.Mesh(new THREE.RingGeometry(3.25, 4.1, low ? 32 : 64), new THREE.MeshBasicMaterial({ color: 0xa8e4ff, transparent: true, opacity: 0.3, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    ring.rotation.x = -Math.PI / 2; ring.position.y = 0.08; ring.name = 'pondLiftRipple'; mg.add(ring);
    for (let k = 0; k < (low ? 1 : 3); k++) { const rr = new THREE.Mesh(new THREE.RingGeometry(3.3, 3.37, low ? 32 : 64), new THREE.MeshBasicMaterial({ color: 0xe0f6ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide }));
      rr.rotation.x = -Math.PI / 2; rr.position.y = 0.09; rr.userData.k = k; rr.name = 'pondLiftWave'; mg.add(rr); this.anim.push(rr); }
    // the Mirror of the Pond: a shimmering pool ringed by lotus petals, on a slim lotus-leaf rim
    const top = new THREE.Mesh(new THREE.CircleGeometry(3.0, low ? 32 : 64), new THREE.ShaderMaterial({ uniforms: U(), vertexShader: vert, fragmentShader: topFrag, transparent: true, side: THREE.DoubleSide }));
    top.rotation.x = -Math.PI / 2; top.position.y = 3.41; top.name = 'pondMirror'; mg.add(top);
    const rimN = low ? 10 : 16, P: THREE.BufferGeometry[] = [];
    for (let k = 0; k < rimN; k++) { const a = k / rimN * Math.PI * 2; P.push(new THREE.SphereGeometry(0.34, 6, 4).scale(0.5, 0.16, 1.1).rotateY(Math.PI / 2 - a).translate(Math.cos(a) * 3.08, 3.43, Math.sin(a) * 3.08)); }
    P.push(new THREE.TorusGeometry(3.02, 0.07, 6, low ? 32 : 64).rotateX(Math.PI / 2).translate(0, 3.4, 0));
    const rim = new THREE.Mesh(mergeGeometries(P.map(g => { const x = g.index ? g.toNonIndexed() : g; for (const q of Object.keys(x.attributes)) if (q !== 'position' && q !== 'normal') x.deleteAttribute(q); return x; }))!, toon(0xf2a8cc));
    P.forEach(g => g.dispose()); rim.name = 'pondMirrorRim'; mg.add(rim);
    const under = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 2.6, 0.18, low ? 24 : 48), toon(0x3f8f6a)); under.position.y = 3.3; under.name = 'pondMirrorLeaf'; mg.add(under);
    // rising bubbles / lotus petals inside the column
    const N = low ? 14 : 36, pos = new Float32Array(N * 3); this.petA = new Float32Array(N * 3);
    for (let i = 0; i < N; i++) { this.petA.set([i * 2.399, 0.6 + (i % 5) * 0.45, (i * 0.618) % 1], i * 3); }
    this.petals = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ map: petalMap(), size: low ? 0.26 : 0.3, transparent: true, opacity: 0.9, depthWrite: false }));
    this.petals.name = 'pondLiftPetals'; this.petals.frustumCulled = false; mg.add(this.petals);
    // soft glow around the column
    const gl = new THREE.Sprite(new THREE.SpriteMaterial({ map: softMap(), blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: low ? 0.35 : 0.5 }));
    gl.scale.set(11, 8, 1); gl.position.y = 1.9; gl.name = 'pondLiftGlow'; mg.add(gl);
  }
  private hideBubble() { if (this.bubble) { this.bubble.parent?.remove(this.bubble); this.bubble = null; } }
  private showBubble(p: THREE.Vector3) { if (this.bubble) return; const b = new THREE.Mesh(new THREE.SphereGeometry(1.35, GQ.level === 'low' ? 16 : 28, GQ.level === 'low' ? 12 : 20),
      new THREE.ShaderMaterial({ uniforms: { uTime: shared.uTime }, transparent: true, depthWrite: false,
        vertexShader: `varying vec3 vN; varying vec3 vW; void main(){ vN = normalize(normalMatrix * normal); vec4 w = modelViewMatrix * vec4(position, 1.0); vW = w.xyz; gl_Position = projectionMatrix * w; }`,
        fragmentShader: `uniform float uTime; varying vec3 vN; varying vec3 vW; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(-vW))), 2.0); float sh = 0.5 + 0.5 * sin(vN.y * 9.0 + uTime * 2.0 + vN.x * 5.0);
          vec3 c = mix(vec3(0.65, 0.9, 1.0), vec3(1.0, 0.85, 0.95), sh * 0.5); gl_FragColor = vec4(c, 0.08 + f * 0.55); } ` }));
    b.name = 'pondLiftBubble'; glow(b, false); this.e.scene().add(b); this.bubble = b; b.position.copy(p); }
  private height(p: THREE.Vector3) { return p.clone().sub(this.base!).dot(this.n!); }
  private radial(p: THREE.Vector3) { const d = p.clone().sub(this.base!); return d.addScaledVector(this.n!, -d.dot(this.n!)).length(); }
  private setH(p: THREE.Vector3, h: number) { const d = p.clone().sub(this.base!); const r = d.addScaledVector(this.n!, -d.dot(this.n!)); p.copy(this.base!).add(r).addScaledVector(this.n!, h); }
  private centre(p: THREE.Vector3, k: number) { const d = p.clone().sub(this.base!); const r = d.addScaledVector(this.n!, -d.dot(this.n!)); p.addScaledVector(r, -k); }
  /** after physics. jumpEdge = jump pressed this frame. Returns true while the lift controls the player. */
  tick(dt: number, time: number, p: THREE.Vector3, v: THREE.Vector3, grounded: boolean, jumpEdge: boolean): boolean {
    if (!this.mg || !this.base) return false; this.cool = Math.max(0, this.cool - dt);
    this.animate(dt, time);
    const h = this.height(p), r = this.radial(p);
    if (!this.active) { if (r < 4.2 && h < 2 && time - this.hintT > 25) { this.hintT = time; this.e.say('The mirror pond is still. When Rune III is earned, the Pond ascends and its water can lift you.', 4200); } return false; }
    if (this.mode === 'idle') {
      if (this.cool <= 0 && r < 2.5 && h < 1.3 && h > -0.6) { this.mode = 'rise'; this.t = 0; this.rides++; this.showBubble(p); this.e.sfx('blip');
        if (!this.e.flags()['nb30:lift']) { this.e.mark('nb30:lift'); this.e.learn('nb30lift'); } }
      else { if (r < 5 && r > 2.5 && h < 1.5 && time - this.hintT > 20) { this.hintT = time; this.e.say('Step into the rising water: the Pond Lift carries you to the Mirror of the Pond.', 3600); } return false; }
    }
    if (this.mode === 'rise') {
      this.t += dt; const k = Math.min(1, this.t / RISE), e = k * k * (3 - 2 * k);
      this.centre(p, Math.min(1, 3 * dt)); this.setH(p, 0.02 + e * (TOP - 0.02)); v.set(0, 0, 0);
      if (this.bubble) { this.bubble.position.copy(p).addScaledVector(this.n!, 0.8); this.bubble.scale.setScalar(1 + 0.04 * Math.sin(time * 5)); }
      if (k >= 1) { this.mode = 'top'; this.hideBubble(); this.e.burst(p, this.n!, 0xbfe8ff, 18); this.look(); }
      return true;
    }
    if (this.mode === 'top') {
      if (h < TOP - 0.05 && h > TOP - 1.2 && r < 3.0 && v.dot(this.n!) <= 0.01) { this.setH(p, TOP); v.addScaledVector(this.n!, -v.dot(this.n!)); }
      const off = r > 3.0 || h < TOP - 1.2 || h > TOP + 2.5;
      if (jumpEdge || off) { this.mode = 'fall'; this.cool = 1.5; this.e.say('Float gently down.', 1800); if (jumpEdge) { v.addScaledVector(this.n!, 3.2); } return false; }
      if (v.dot(this.n!) < 0) v.addScaledVector(this.n!, -v.dot(this.n!));
      return true;
    }
    // fall: gentle descent inside or near the column, until the ground
    if (r < 4.2 && h > 0.15) { const vn = v.dot(this.n!); if (vn < FALL_V) v.addScaledVector(this.n!, FALL_V - vn); }
    if (grounded || h < 0.1) { this.mode = 'idle'; this.cool = 1.0; }
    return false;
  }
  private look() {
    this.looks++; const s = this.e.secrets(); this.lastHints = s;
    const msg = s.length ? `The Mirror of the Pond shimmers: ${s.slice(0, 3).join(' · ')}` : 'The Mirror of the Pond is clear: every secret it knows is found. Enjoy the view of the Spiral.';
    this.e.say(msg, 7000); this.e.sfx('key'); if (!this.e.flags()['nb30:mirror']) { this.e.mark('nb30:mirror'); this.e.learn('nb30mirror'); }
  }
  private animate(dt: number, time: number) {
    for (const o of this.anim) { if (o.name === 'pondLiftInner') o.rotation.y = time * 0.5; else if (o.name === 'pondLiftWave') { const k = ((time * 0.45 + o.userData.k / 3) % 1); o.scale.setScalar(1 + k * 0.22); (o as THREE.Mesh).material && (((o as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = 0.55 * (1 - k)); } }
    if (this.petals && this.petA) { const pos = this.petals.geometry.attributes.position as THREE.BufferAttribute; const N = pos.count;
      for (let i = 0; i < N; i++) { const a0 = this.petA[i * 3], rr = this.petA[i * 3 + 1], ph = this.petA[i * 3 + 2]; const y = ((ph + time * (0.12 + 0.05 * (i % 3))) % 1) * 3.3; const a = a0 + time * 0.6 + y * 0.8;
        pos.setXYZ(i, Math.cos(a) * rr, y, Math.sin(a) * rr); } pos.needsUpdate = true; }
  }
  onTop() { return this.mode === 'top'; }
  state() { return { built: !!this.mg, active: this.active, mode: this.mode, rides: this.rides, looks: this.looks, hints: this.lastHints, base: this.base?.toArray() ?? null, n: this.n?.toArray() ?? null,
    bubble: !!this.bubble, parts: this.mg ? this.mg.children.map(c => c.name).filter(Boolean) : [] }; }
}
