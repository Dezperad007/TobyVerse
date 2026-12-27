/* M8 Phase C: the Sacred Pond Observatory. An enterable domed hall off the Still-Water Garden that wakes with Rune I.
   Inside: a living Orrery (every discovered world orbits as a small glowing planet in its own palette, the rest are dark),
   a Telescope seat (world picker, lens view, info card, Warp that respects the portal locks), a Star Chart ceiling
   (constellations for each guardian beaten and each secret found; the whole sky lights at 100%), a Memory Alcove (replay
   scenes and sat0 transmissions) and, after the true ending, one far star. Everything here is derived from the save and
   never written to it; the wake scene is a device-local seen flag. */
import * as THREE from 'three';
import { telescopeBody, alcoveBody } from './worlddress';
import type { WorldDef } from './worlds';
import type { MissionDef } from './missions';
import { toon, gradeOf, shared } from './gfx';
import { SCRIPTS, TX, epilogueLines, type Line } from './story';
import { buildSilhouette } from './models';
import { shareButtonHtml, wireShare, shareOpen } from './sharehook';
import { buildTelescopeWorld } from './obsart';
import { CUTSCENE_BY_ID, isCutsceneId, shareMemoryClip, copyMemoryLore, fetchMemoryClip, postMemoryToX } from './cutscenes';

export const OBS_ID = 'observatory';
export const OBS_WAKE_KEY = 'tobyverse.obsWake';
export const obsWakeSeen = () => { try { return !!localStorage.getItem(OBS_WAKE_KEY); } catch { return false; } };
export const markObsWake = () => { try { localStorage.setItem(OBS_WAKE_KEY, '1'); } catch { /* private mode: it may play again */ } };

export interface ObsCtx {
  worlds: Record<string, WorldDef>;
  save: { gates: Record<string, boolean>; flags: Record<string, unknown>; spores: Record<string, number[]>; decode?: boolean; missions: { done: Record<string, boolean> } };
  known(id: string): boolean; lock(id: string): string | null; bossBeaten(id: string): boolean; gateOpen(id: string): boolean;
  current(): string; go(id: string): void; play(lines: Line[], cb?: () => void): void; dlgActive(): boolean;
  cam(from: THREE.Vector3 | null, to?: THREE.Vector3, up?: THREE.Vector3): void; camera(): THREE.Camera;
  player(): THREE.Vector3; stillT(): number; say(msg: string, ms?: number): void; sfx(k: string): void;
  label(text: string, sub?: string): THREE.Object3D; glowTex: THREE.Texture; missions: MissionDef[];
  secrets(): { kind: string; on: boolean }[]; elder(): boolean;
  cutscenes?: { list(): { id: string; title: string; kicker: string; mode: 'video' | '3d'; on: boolean; loreTitle?: string; lore?: string }[]; play(id: string, cb?: () => void): boolean; active(): boolean };
}
const V = THREE.Vector3;
const $ = (id: string) => document.getElementById(id)!;
const esc = (s: string) => s.replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]!));
const ROMAN = ['', 'I', 'II', 'III', 'IV'];

/** every world the orrery can show, in act order (never the garden, the hall itself, test beds or unbuilt doors) */
export function orreryWorlds(W: Record<string, WorldDef>): WorldDef[] {
  return Object.values(W).filter(w => !w.dev && !w.soon && w.id !== 'hub' && w.id !== OBS_ID && w.id !== 'act4' && w.planets.length > 0)
    .sort((a, b) => (a.act ?? 1) - (b.act ?? 1));
}

/** the scenes the Memory Alcove can replay, each unlocked by the flag the game already set when it first played */
export function memoryScenes(ctx: ObsCtx): { key: string; title: string; on: boolean; lines: () => Line[] }[] {
  const f = ctx.save.flags, S: { key: string; title: string; on: boolean; lines: () => Line[] }[] = [];
  const add = (key: string, title: string, on: boolean, lines?: () => Line[]) => { if (SCRIPTS[key] || lines) S.push({ key, title, on, lines: lines ?? (() => SCRIPTS[key]) }); };
  add('prologue', 'The Still-Water Garden · Prologue', !!f.prologue);
  add('sat0Wake', 'The relay wakes · sat0', !!ctx.save.decode);
  add('obsWake', 'The Observatory wakes', obsWakeSeen());
  add('seedFound', 'The Seed', !!f.seedFound); add('hatch', `Hasu hatches`, !!f.hatched);
  for (const w of orreryWorlds(ctx.worlds)) {
    if (w.enterScript) add(w.enterScript, `${w.name} · Arrival`, !!f['enter:' + w.id]);
    if (w.id === 'rift') add('riftAmbush', 'The Mirror Rift · Ambush', !!f.riftAmbush);
    if (w.boss?.intro) add(w.boss.intro, `${w.name} · The Guardian`, !!f['bossIntro:' + w.id]);
    if (w.boss?.win) add(w.boss.win, `${w.name} · Victory`, ctx.bossBeaten(w.id));
    if (w.keyScript) add(w.keyScript, `${w.name} · ${w.keyName ?? 'Gate Stone'}`, w.id === 'beyond' ? !!(f['key:beyond'] || f['key:rune4'] || f.rune4) : !!f['key:' + w.id]);
  }
  add('origin', 'Hasu, Elder · the Still Sky', ctx.elder());
  add('tenthOpen', 'The Tenth Gate opens', !!f.tenthSeen);
  for (const k of ['satoby', 'hush', 'og']) add('camp_' + k, `By the fire · ${k === 'og' ? 'OG' : k[0].toUpperCase() + k.slice(1)}`, !!f['camp:' + k]);
  for (let k = 0; k < 4; k++) add('plate' + k, `Ripple Stone · Act ${ROMAN[k + 1]}`, !!f['plate' + k]);
  add('signsAll', 'The Six Signs', !!f.signsAll);
  add('fifthRune', 'The Fifth Rune · the Blue Lily Pad', !!f.fifthRuneFound); /* M16: bonus memory */
  add('chestOpen', 'The Jade Chest', !!f.epilogue);
  add('epilogue', 'The Stone Is Warm', !!f.epilogue, () => epilogueLines(f as Record<string, boolean>));
  return S;
}
/** sat0's transmissions, unlocked by the Gate where they were first heard */
export function memoryTx(ctx: ObsCtx): { key: string; text: string; on: boolean }[] {
  const g = ctx.save.gates, T = TX as Record<string, string>;
  const on: Record<string, boolean> = { cubeLand: !!g.pond, firewallDown: !!g.pond, firewallUp: !!g.pond, shielded: !!g.pond, restored: !!g.pond, cipherNear: !!ctx.save.decode, sporeRune: !!g.sporegrove, forgeLand: !!g.emberreach, forgeDone: !!g.emberreach, burned: !!g.emberreach };
  return Object.keys(T).map(k => ({ key: k, text: T[k], on: !!on[k] }));
}

/** a deterministic constellation: 3 to 5 stars around a direction on the dome, joined as a chain */
function constellation(k: number, n: number, R: number) {
  const ga = Math.PI * (3 - Math.sqrt(5)), y = 0.18 + 0.8 * ((k + 0.5) / n), r = Math.sqrt(1 - y * y), a = k * ga;
  const c = new V(Math.cos(a) * r, y, Math.sin(a) * r).normalize();
  const t1 = new V().crossVectors(c, new V(0, 1, 0.001)).normalize(), t2 = new V().crossVectors(c, t1).normalize();
  const h = (x: number) => { const s = Math.sin(x * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s); };
  const m = 3 + Math.floor(h(1) * 3), pts: THREE.Vector3[] = [];
  for (let i = 0; i < m; i++) { const ang = h(i + 2) * Math.PI * 2, rad = 0.035 + 0.06 * h(i + 9); pts.push(c.clone().addScaledVector(t1, Math.cos(ang) * rad).addScaledVector(t2, Math.sin(ang) * rad).normalize().multiplyScalar(R)); }
  pts.sort((p, q) => Math.atan2(p.dot(t2), p.dot(t1)) - Math.atan2(q.dot(t2), q.dot(t1)));
  return { c, pts };
}
const KIND_COL: Record<string, number> = { boss: 0xffd86b, grain: 0x5fe6a0, sign: 0x9fd8ff, plate: 0xffb0e0 };

export class Observatory {
  open = false; private mode: 'list' | 'view' | 'mem' | 'hide' = 'list'; private ui: HTMLElement; private box: HTMLElement;
  private g = new THREE.Group(); private orb!: THREE.InstancedMesh; private glows!: THREE.Points; private ow: WorldDef[] = [];
  private scope = new V(); private alcove = new V(); private armed = { scope: true, alcove: true }; private kind: 'scope' | 'alcove' = 'scope';
  private stage: THREE.Group | null = null; private stageAt = new V(0, 16, -5); private eye = new V(); private look = new V(); private eyeT = new V(); private lookT = new V(); private flying = false;
  private dome!: THREE.ShaderMaterial; private far: THREE.Group | null = null; private farT = -1; private t = 0; private sel = ''; private low = false;
  private dummy = new THREE.Object3D(); private col = new THREE.Color(); private litN = 0; private allN = 0;
  constructor(private ctx: ObsCtx) {
    this.ui = document.createElement('div'); this.ui.id = 'obs';
    this.ui.innerHTML = `<div id="obsBox"><div id="obsTop"><b id="obsTitle">Telescope</b> <span id="obsSub"></span><button id="obsClose">CLOSE ✕</button></div><div id="obsList"></div></div>`;
    document.body.appendChild(this.ui); this.box = $('obsBox');
    $('obsClose').onclick = () => this.close(); this.ui.addEventListener('click', e => { if (e.target === this.ui && this.mode !== 'view') this.close(); });
    window.addEventListener('keydown', e => { if (this.open && e.code === 'Escape' && !shareOpen()) { e.stopPropagation(); if (this.mode === 'view') this.showList(); else this.close(); } }, true);
  }
  /** the starry, slowly turning ceiling; at 100% it fills with light */
  private domeMat() {
    return new THREE.ShaderMaterial({ side: THREE.BackSide, depthWrite: false, fog: false, uniforms: { uTime: shared.uTime, uAll: { value: 0 }, uLit: { value: 0 } },
      vertexShader: `varying vec3 vD; void main(){ vD = normalize(position); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }`,
      fragmentShader: `uniform float uTime, uAll, uLit; varying vec3 vD;
        float h(vec3 p){ p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
        void main(){ float y = vD.y; vec3 c = mix(vec3(0.02, 0.05, 0.11), vec3(0.06, 0.04, 0.16), smoothstep(-0.2, 0.9, y));
          vec3 q = floor(vD * 160.0); float s = step(0.992, h(q)) * (0.5 + 0.5 * sin(uTime * 2.0 + h(q + 3.0) * 40.0)); c += vec3(0.55, 0.65, 0.9) * s * 0.6;
          float rib = smoothstep(0.03, 0.0, abs(fract(atan(vD.z, vD.x) / 6.2831 * 12.0) - 0.5) - 0.47) * smoothstep(0.1, 0.5, y); c += vec3(0.20, 0.35, 0.30) * rib * 0.35; /* the dome's ribs */
          float ring = smoothstep(0.02, 0.0, abs(y - 0.12)); c += vec3(0.3, 0.6, 0.45) * ring * 0.5;
          float au = sin(vD.x * 5.0 + uTime * 0.3) * 0.5 + 0.5; au *= smoothstep(0.2, 0.8, y) * (0.6 + 0.4 * sin(vD.z * 7.0 - uTime * 0.4));
          c += mix(vec3(0.0), vec3(0.15, 0.55, 0.35) * au + vec3(0.25, 0.2, 0.05), uAll) + vec3(0.02, 0.05, 0.04) * uLit;
          gl_FragColor = vec4(c, 1.0); }` });
  }
  build(wg: THREE.Group, hall: { c: THREE.Vector3; spot(s: { dir: [number, number, number] }): { p: THREE.Vector3; n: THREE.Vector3 } }, low: boolean) {
    this.low = low; this.g = new THREE.Group(); wg.add(this.g); this.t = 0; this.close(true); this.armed = { scope: true, alcove: true };
    const C = hall.c, R = 40;
    this.dome = this.domeMat(); const dm = new THREE.Mesh(new THREE.SphereGeometry(R, low ? 24 : 40, low ? 12 : 20), this.dome); dm.position.copy(C); dm.renderOrder = -2; dm.frustumCulled = false; this.g.add(dm);
    // Star Chart: one line set and one point set, lit per constellation
    const sec = this.ctx.secrets(); this.allN = sec.length; this.litN = sec.filter(s => s.on).length;
    const lp: number[] = [], lc: number[] = [], pp: number[] = [], pc: number[] = [];
    sec.forEach((s, k) => { const { pts } = constellation(k, sec.length, R - 0.6); const col = new THREE.Color(s.on ? KIND_COL[s.kind] ?? 0xffffff : 0x1c2640);
      for (let i = 0; i < pts.length; i++) { const p = pts[i].clone().add(C); pp.push(p.x, p.y, p.z); pc.push(col.r, col.g, col.b);
        if (i) { const q = pts[i - 1].clone().add(C); lp.push(q.x, q.y, q.z, p.x, p.y, p.z); const k2 = s.on ? 0.55 : 0.6; lc.push(col.r * k2, col.g * k2, col.b * k2, col.r * k2, col.g * k2, col.b * k2); } } });
    const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setAttribute('color', new THREE.Float32BufferAttribute(lc, 3));
    const lines = new THREE.LineSegments(lg, new THREE.LineBasicMaterial({ vertexColors: true, transparent: true, opacity: 0.9, depthWrite: false, fog: false, toneMapped: false })); lines.frustumCulled = false; this.g.add(lines);
    const pg = new THREE.BufferGeometry(); pg.setAttribute('position', new THREE.Float32BufferAttribute(pp, 3)); pg.setAttribute('color', new THREE.Float32BufferAttribute(pc, 3));
    const stars = new THREE.Points(pg, new THREE.PointsMaterial({ size: 1.6, map: this.ctx.glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); stars.frustumCulled = false; this.g.add(stars);
    this.dome.uniforms.uLit.value = this.allN ? this.litN / this.allN : 0; this.dome.uniforms.uAll.value = this.allN && this.litN >= this.allN ? 1 : 0;
    // the Orrery: one instanced draw for the worlds, one point set for their glow, one line set for the orbits
    this.ow = orreryWorlds(this.ctx.worlds); const n = this.ow.length;
    this.orb = new THREE.InstancedMesh(new THREE.SphereGeometry(0.5, 16, 12), new THREE.MeshBasicMaterial({ toneMapped: false, fog: false }), n); this.orb.frustumCulled = false; this.g.add(this.orb);
    const gp = new THREE.BufferGeometry(); gp.setAttribute('position', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3)); gp.setAttribute('color', new THREE.Float32BufferAttribute(new Float32Array(n * 3), 3));
    this.glows = new THREE.Points(gp, new THREE.PointsMaterial({ size: 2.6, map: this.ctx.glowTex, vertexColors: true, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, fog: false, toneMapped: false })); this.glows.frustumCulled = false; this.g.add(this.glows);
    const op: number[] = []; for (let a = 1; a <= 4; a++) { const rr = this.orbitR(a), M = this.orbitM(a); for (let i = 0; i < 64; i++) { for (const j of [i, i + 1]) { const t = j / 64 * Math.PI * 2; const p = new V(Math.cos(t) * rr, 0, Math.sin(t) * rr).applyMatrix4(M).add(C); op.push(p.x, p.y, p.z); } } }
    const og = new THREE.BufferGeometry(); og.setAttribute('position', new THREE.Float32BufferAttribute(op, 3));
    const orbits = new THREE.LineSegments(og, new THREE.LineBasicMaterial({ color: 0x3a6a8a, transparent: true, opacity: 0.35, depthWrite: false, fog: false })); orbits.frustumCulled = false; this.g.add(orbits);
    this.ow.forEach((w, i) => { const on = this.ctx.known(w.id); this.col.setHex(on ? w.planets[0].color : 0x0c0e16); if (on) this.col.offsetHSL(0, 0.1, 0.12); this.orb.setColorAt(i, this.col);
      const gc = on ? new THREE.Color(gradeOf(w.id).silGlow).multiplyScalar(0.75) : new THREE.Color(0, 0, 0); gp.attributes.color.setXYZ(i, gc.r, gc.g, gc.b); });
    this.orb.instanceColor!.needsUpdate = true; gp.attributes.color.needsUpdate = true;
    // the Telescope seat and the Memory Alcove
    const place = (o: THREE.Object3D, dir: [number, number, number]) => { const { p, n } = hall.spot({ dir }); o.position.copy(p); o.quaternion.setFromUnitVectors(new V(0, 1, 0), n); this.g.add(o); return p; };
    const ts = new THREE.Group(); const brass = toon(0xd8b25a), wood = toon(0x6a4a3a), stone = toon(0x9aa4b8);
    ts.add(telescopeBody()); void brass; void wood; /* M9m: carved seat, brass tripod with feet, banded tube with dew cap, eyepiece and finder */
    { const l = this.ctx.label('Telescope', 'stand still to look'); l.position.set(0, 3.9, 0); ts.add(l); }
    this.scope.copy(place(ts, [0.55, 0.8, -0.25]));
    const al = new THREE.Group(); const arch = toon(0xcfd8e6), jade = toon(0x4fae58);
    al.add(alcoveBody()); void arch; void jade; void stone; /* M9m: bevelled pillars with bases and capitals, carved arch with a jade keystone, stepped plinth and lotus */
    { const l = this.ctx.label('Memory Alcove', 'stand still to remember'); l.position.set(0, 3.7, 0); al.add(l); }
    this.alcove.copy(place(al, [-0.6, 0.78, -0.2]));
    this.stageAt.copy(C).add(new V(0, 21, -5));
  }
  private orbitR(a: number) { return 12.5 + (a - 1) * 3.2; }
  private orbitM(a: number) { return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler([0.08, 0.22, -0.18, 0.3][a - 1], a * 0.9, [0.12, -0.1, 0.2, -0.16][a - 1])); }
  get state() { return { open: this.open, mode: this.mode, sel: this.sel, worlds: this.ow.length, known: this.ow.filter(w => this.ctx.known(w.id)).length, lit: this.litN, all: this.allN, far: this.farT >= 0, sky: this.dome?.uniforms.uAll.value ?? 0 }; }
  tick(dt: number, hallC: THREE.Vector3) {
    this.t += dt; const T = this.t;
    if (this.orb) { const byAct: Record<number, WorldDef[]> = {}; this.ow.forEach(w => (byAct[w.act ?? 1] ??= []).push(w));
      const gp = this.glows.geometry.attributes.position as THREE.BufferAttribute; let i = 0;
      for (const w of this.ow) { const a = Math.min(4, w.act ?? 1), list = byAct[w.act ?? 1], j = list.indexOf(w), rr = this.orbitR(a);
        const ang = j / list.length * Math.PI * 2 + T * (0.11 - a * 0.018); const p = new V(Math.cos(ang) * rr, 0, Math.sin(ang) * rr).applyMatrix4(this.orbitM(a)).add(hallC);
        const s = this.ctx.known(w.id) ? 0.7 + Math.min(0.5, w.planets.length * 0.04) : 0.55; this.dummy.position.copy(p); this.dummy.scale.setScalar(s); this.dummy.rotation.y = T * 0.5; this.dummy.updateMatrix(); this.orb.setMatrixAt(i, this.dummy.matrix); gp.setXYZ(i, p.x, p.y, p.z); i++; }
      this.orb.instanceMatrix.needsUpdate = true; gp.needsUpdate = true; }
    if (this.stage) { if (this.stage.userData.tick) this.stage.userData.tick(T); else this.stage.rotation.y += dt * 0.25; }
    if (this.far && this.farT >= 0) { this.farT += dt; const card = this.far.userData.body as THREE.Sprite, mat = card.material as THREE.SpriteMaterial;
      const want = this.farT > 2.4 ? this.far.userData.back : this.far.userData.front; if (mat.map !== want) { mat.map = want; mat.needsUpdate = true; }
      mat.opacity = this.farT < 2.4 ? 1 : Math.max(0.25, 1 - (this.farT - 2.4) / 6); (this.far.userData.halo.material as THREE.SpriteMaterial).opacity = 0.5 * mat.opacity; }
    if (this.flying || this.mode === 'view' || this.farT >= 0) { const k = 1 - Math.exp(-dt * 2.4); this.eye.lerp(this.eyeT, k); this.look.lerp(this.lookT, k); this.ctx.cam(this.eye, this.look, new V(0, 1, 0)); }
    if (this.open || this.ctx.dlgActive()) return;
    const p = this.ctx.player(), ds = p.distanceTo(this.scope), da = p.distanceTo(this.alcove);
    if (ds > 2.6) this.armed.scope = true; if (da > 2.6) this.armed.alcove = true;
    if (this.ctx.stillT() > 0.8) { if (ds < 1.9 && this.armed.scope) { this.armed.scope = false; this.openScope(); } else if (da < 1.9 && this.armed.alcove) { this.armed.alcove = false; this.openAlcove(); } }
  }
  private show(mode: 'list' | 'view' | 'mem') { this.mode = mode; this.open = true; this.ui.className = 'show' + (mode === 'view' ? ' view' : ''); document.body.classList.add('obsui'); }
  openScope() { this.kind = 'scope'; this.ctx.sfx('learn'); this.showList(); }
  openAlcove() { this.kind = 'alcove'; this.ctx.sfx('learn'); this.showMem(); }
  private flyTo(eye: THREE.Vector3, look: THREE.Vector3) { const c = this.ctx.camera(); if (!this.flying) { this.eye.copy(c.position); this.look.copy(c.position).add(new V(0, 0, -1).applyQuaternion(c.quaternion).multiplyScalar(10)); } this.eyeT.copy(eye); this.lookT.copy(look); this.flying = true; }
  showList() {
    this.clearStage(); this.flying = false; this.ctx.cam(null); this.sel = '';
    $('obsTitle').textContent = 'Telescope'; const known = this.ow.filter(w => this.ctx.known(w.id)).length; $('obsSub').textContent = `${known} of ${this.ow.length} worlds in view`;
    const acts = [1, 2, 3, 4]; let h = '';
    for (const a of acts) { const ws = this.ow.filter(w => Math.min(4, w.act ?? 1) === a); if (!ws.length) continue; h += `<h4>Act ${ROMAN[a]}</h4><div class="obsRow">`;
      for (const w of ws) h += this.ctx.known(w.id) ? `<button data-w="${w.id}">${esc(w.name)}${this.ctx.gateOpen(w.id) ? ' <i>◆</i>' : ''}</button>` : `<button class="dark" disabled>— unknown —</button>`;
      h += '</div>'; }
    if (this.ctx.save.flags.epilogue) h += `<h4>Beyond the skybridge</h4><div class="obsRow"><button data-far="1">A far star</button></div>`;
    $('obsList').innerHTML = h; $('obsList').querySelectorAll<HTMLButtonElement>('button[data-w]').forEach(b => b.onclick = () => this.view(b.dataset.w!));
    $('obsList').querySelector<HTMLButtonElement>('button[data-far]')?.addEventListener('click', () => this.farStar());
    this.show('list');
  }
  /** the lens view: a living miniature of the chosen world (its real bodies, sizes and colours), turning, with an info card */
  view(id: string) {
    const w = this.ctx.worlds[id]; if (!w || !this.ctx.known(id)) return; this.sel = id; this.clearStage();
    /* NB44: a detailed miniature diorama of the chosen world (its real bodies dressed with its landmarks, flora and light) */
    const st = buildTelescopeWorld(w, this.low); st.position.copy(this.stageAt); this.g.add(st); this.stage = st;
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ctx.glowTex, color: gradeOf(id).silGlow, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.5 })); halo.scale.setScalar(9); halo.position.copy(this.stageAt); halo.renderOrder = -1; this.g.add(halo); st.userData.halo = halo;
    this.flyTo(this.stageAt.clone().add(new V(0, 1.6, 7.5)), this.stageAt.clone().add(new V(0, -0.6, 0)));
    const got = (this.ctx.save.spores[id] || []).length, tot = w.orbs.filter(o => o.kind === 'spore').length;
    const gate = w.keyName ? (this.ctx.gateOpen(id) ? `${w.keyName} · found` : `${w.keyName} · not yet`) : '';
    const ms = this.ctx.missions.filter(d => d.world === id && !this.ctx.save.missions.done[d.id] && (!d.after || this.ctx.save.missions.done[d.after]));
    const lock = this.ctx.lock(id), here = this.ctx.current() === id;
    $('obsTitle').textContent = w.name; $('obsSub').textContent = w.subtitle;
    $('obsList').innerHTML = `<div class="obsCard"><p><b>Gate</b> ${esc(gate || (this.ctx.gateOpen(id) ? 'open' : '—'))}</p><p><b>Lotus Spores</b> ${got} / ${tot}</p>`
      + `<p><b>Open missions</b> ${ms.length ? ms.slice(0, 3).map(d => esc(d.title)).join(' · ') + (ms.length > 3 ? ` · +${ms.length - 3} more` : '') : 'none'}</p></div>`
      + `<div class="obsRow">${lock ? `<button disabled>${esc(lock.length > 40 ? 'Sealed' : lock)}</button>` : here ? '' : `<button data-warp="${id}">WARP ✦</button>`}<button data-back="1">BACK</button>${shareButtonHtml({ kind: 'world', id }, 'SHARE')}</div>`;
    wireShare($('obsList'));
    $('obsList').querySelector<HTMLButtonElement>('[data-warp]')?.addEventListener('click', () => this.warp(id));
    $('obsList').querySelector<HTMLButtonElement>('[data-back]')!.onclick = () => this.showList();
    this.show('view');
  }
  warp(id: string) { if (!this.ctx.known(id) || this.ctx.lock(id)) return; this.close(); this.ctx.say(`Warping to ${this.ctx.worlds[id].name}…`, 1500); this.ctx.go(id); }
  /** after the true ending: one far star, where the silhouette was last seen. It turns away */
  farStar() {
    if (!this.ctx.save.flags.epilogue) return; this.clearStage(); this.sel = 'far';
    const dir = new V(-0.55, 0.42, -0.72).normalize(), P = dir.clone().multiplyScalar(34).add(this.stageAt.clone().sub(new V(0, 21, -5)));
    const f = buildSilhouette(); f.scale.setScalar(1.1); f.position.copy(P); this.g.add(f); { const st = new THREE.Sprite(new THREE.SpriteMaterial({ map: this.ctx.glowTex, color: 0xffd8a0, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, fog: false })); st.scale.set(9, 3.2, 1); st.position.set(0, -0.1, -0.4); st.renderOrder = -1; f.add(st); } /* the far star it stands on */ this.far = f; this.farT = 0;
    this.flyTo(P.clone().addScaledVector(dir, -24).add(new V(0, 0.4, 0)), P.clone().add(new V(0, 1.6, 0)));
    this.mode = 'hide'; this.ui.className = ''; this.ctx.play([{ who: 'narrator', text: 'A far star, out past the skybridge. Something small and dark stands on it, the one that watched every Gate open.' }, { who: 'narrator', text: 'It turns away, and does not look back.' }], () => setTimeout(() => this.showList(), 1200));
  }
  showMem() {
    this.clearStage(); this.flying = false; this.ctx.cam(null);
    const cs = this.ctx.cutscenes?.list() ?? [];
    const sc = memoryScenes(this.ctx), tx = memoryTx(this.ctx);
    const on = cs.filter(c => c.on).length + sc.filter(s => s.on).length + tx.filter(t => t.on).length;
    const tot = cs.length + sc.length + tx.length;
    $('obsTitle').textContent = 'Memory Alcove'; $('obsSub').textContent = `${on} of ${tot} remembered`;
    const scOff = sc.filter(s => !s.on).length, txOff = tx.filter(t => !t.on).length;
    let h = '';
    if (cs.length) {
      h += '<h4>Milestone Cutscenes</h4><div class="obsMem">';
      cs.forEach(c => {
        const ico = c.mode === 'video' ? '🎬 ' : '✦ ';
        const def = isCutsceneId(c.id) ? CUTSCENE_BY_ID[c.id] : null;
        if (c.on && def) {
          /* NB46: each unlocked memory is a lore relic with Play / Share Clip / Copy Lore */
          h += `<article class="memRelic" data-mem="${esc(c.id)}">`
            + `<header class="memHead"><span class="memName">${ico}${esc(c.title)}</span><span class="memLoreTitle">${esc(def.loreTitle)}</span></header>`
            + `<p class="memLore" data-lore="${esc(c.id)}">${esc(def.lore)}</p>`
            + `<div class="memActs">`
            + `<button type="button" class="memPlay" data-c="${esc(c.id)}" aria-label="Play ${esc(c.title)}">▶ Play</button>`
            + `<button type="button" class="memShare" data-shareclip="${esc(c.id)}" aria-label="Share clip of ${esc(c.title)}">↗ Share Clip</button>`
            + `<button type="button" class="memCopy" data-copylore="${esc(c.id)}" aria-label="Copy lore of ${esc(c.title)}">⧉ Copy Lore</button>`
            + `<button type="button" class="memX" data-postx="${esc(c.id)}" aria-label="Post ${esc(c.title)} on X">𝕏 Post on X</button>`
            + `</div></article>`;
        } else if (c.on) h += `<button data-c="${esc(c.id)}">${ico}${esc(c.title)}</button>`;
        else h += `<button class="dark" disabled>🔒 ${esc(c.title)} · locked</button>`;
      });
      h += '</div>';
    }
    h += '<h4>Scenes</h4><div class="obsMem">'; sc.forEach((s, i) => { if (s.on) h += `<span class="memPair"><button data-s="${i}">${esc(s.title)}</button>${shareButtonHtml({ kind: 'memory', id: s.key })}</span>`; }); if (scOff) h += `<button class="dark" disabled>${scOff} not yet remembered</button>`;
    h += '</div><h4>sat0 transmissions</h4><div class="obsMem">'; tx.forEach((t, i) => { if (t.on) h += `<span class="memPair"><button data-t="${i}">🌀 ${esc(t.text.split('\n')[0].slice(0, 38))}</button>${shareButtonHtml({ kind: 'memory', id: 'tx-' + t.key })}</span>`; }); if (txOff) h += `<button class="dark" disabled>${txOff} still static</button>`; h += '</div>';
    $('obsList').innerHTML = h; wireShare($('obsList'));
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-c]').forEach(b => b.onclick = () => {
      const id = b.dataset.c!;
      this.mode = 'hide'; this.ui.className = '';
      this.ctx.cutscenes?.play(id, () => this.showMem());
    });
    const warm = (id: string) => { if (isCutsceneId(id)) fetchMemoryClip(id).catch(() => { /* fetched again on tap */ }); };
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-shareclip]').forEach(b => {
      const id = b.dataset.shareclip!;
      b.addEventListener('pointerdown', () => warm(id), { passive: true });
      b.onclick = e => {
        e.preventDefault(); e.stopPropagation();
        if (!isCutsceneId(id) || b.disabled) return;
        b.disabled = true;
        shareMemoryClip(id, (m, ms) => this.ctx.say(m, ms)).finally(() => { b.disabled = false; });
      };
    });
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-copylore]').forEach(b => b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const id = b.dataset.copylore!;
      if (isCutsceneId(id)) copyMemoryLore(id, (m, ms) => this.ctx.say(m, ms));
    });
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-postx]').forEach(b => {
      b.addEventListener('pointerdown', () => warm(b.dataset.postx!), { passive: true });
      b.onclick = e => {
      e.preventDefault(); e.stopPropagation();
      const id = b.dataset.postx!;
      if (!isCutsceneId(id) || b.disabled) return;
      b.disabled = true;
      postMemoryToX(id, (m, ms) => this.ctx.say(m, ms)).finally(() => { b.disabled = false; });
      };
    });
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-s]').forEach(b => b.onclick = () => { const s = sc[+b.dataset.s!]; this.replay(s.lines()); });
    $('obsList').querySelectorAll<HTMLButtonElement>('button[data-t]').forEach(b => b.onclick = () => { const t = tx[+b.dataset.t!]; this.replay([{ who: 'sat0', text: t.text }]); });
    this.show('mem');
  }
  private replay(lines: Line[]) { if (!lines?.length) return; this.mode = 'hide'; this.ui.className = ''; this.ctx.play(lines, () => this.showMem()); }
  private clearStage() {
    if (this.stage) { this.stage.userData.halo?.removeFromParent(); this.stage.removeFromParent(); this.stage.traverse(o => { const m = o as THREE.Mesh; if ((o as THREE.Sprite).isSprite) return; /* sprites share one geometry */ if (m.geometry) m.geometry.dispose(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; if (mt) (Array.isArray(mt) ? mt : [mt]).forEach(x => x.dispose()); }); this.stage = null; }
    if (this.far) { this.far.removeFromParent(); this.far = null; } this.farT = -1;
  }
  close(silent = false) {
    this.open = false; this.mode = 'list'; this.ui.className = ''; document.body.classList.remove('obsui'); this.clearStage(); this.flying = false; this.sel = '';
    if (!silent) this.ctx.cam(null);
  }
  get busy() { return this.open || this.mode === 'hide'; }
}
