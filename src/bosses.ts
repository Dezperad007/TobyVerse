import { COMPANION } from './story';
import * as THREE from 'three';
import type { Planet, Spot } from './planets';
import { buildShadower, buildWarden, buildSentinel, buildForge, type Rig, type KeeperKind } from './models';
import { buildSensei } from './sensei';
import { dressRig, toon, PHONE } from './gfx';
import { maskDeco, tollDeco, rootDeco, rimeHeadDeco, rimeSegDeco, smithDeco, eaterDeco, antiDeco, dimmerDeco, cairnDeco, mimicDeco, mimicLidDeco, windDeco, roninDeco, tollkeeperDeco, rootkitDeco, scarabDeco, cubeDeco, bossBoltGeo, buildSporeMinion } from './bossart';
import { animateBossDeco } from './bossart';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
/** M8: in-fight copies get the same dressing as the boss itself (so the real one is never given away) */
const dressed = (r: Rig) => { dressRig(r.g); return r; };
import type { Sfx } from './audio';

const V = THREE.Vector3; const Y = new V(0, 1, 0);
export type BossKind = 'warden' | 'sentinel' | 'forge' | 'shadowMid' | 'shadowFinal' | 'spoof' | 'cairn' | 'mimic' | 'windbreaker' | 'ronin' | 'tollkeeper' | 'rootkit' | 'rimewyrm' | 'scarab' | 'combocube' | 'echosmith' | 'epocheater' | 'antispiral' | 'dimmer' | 'counterfeiter' | 'lasttoll';
export interface BossDef { kind: BossKind; planet: number; spot: Spot; arena: Spot; intro?: string; win?: string; inner?: boolean /* M4: fights inside a hollow body (starts only once you are inside) */ }
export interface Ctx {
  wg: THREE.Group; planets: Planet[]; player: any; input: { x: number; y: number };
  say(s: string, ms?: number): void; transmit(t: string, src?: string, s?: number): void; sfx(n: Sfx): void;
  hurt(from: THREE.Vector3, msg: string): void;
  hazards(): { planet: number; force: number; boss?: boolean; p: THREE.Vector3 }[];
  fogAt(p: THREE.Vector3): boolean;
  barrier(p: THREE.Vector3 | null): void;
  onDefeat(): void; onEscape(): void; onPhase(ph: number): void;
  flyer?(): boolean; // Sensei can Lotus Flutter (companion hatched): one phase-2 pylon floats out of normal jump reach
  onParry?(): void; // M4: a timed spin sent a bolt back (the Parry kata)
  sun?(): number; era?(): number; // M5: Dawnwalk time of day (0 dawn, 1 noon, 2 dusk); Epoch Stone era (0 Blue, 1 Triangle, 2 Earth)
}
interface Bolt { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; life: number; ret?: boolean /* M4: parried, flying home */ }
interface Ring { m: THREE.Mesh; c: THREE.Vector3; nc: THREE.Vector3; ang: number; sp: number; hit: boolean }
interface Mark { m: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3; t: number; msg: string }
interface Minion { g: THREE.Group; p: THREE.Vector3; alive: boolean }
interface Copy { rig: Rig; p: THREE.Vector3; real: boolean; fire: number }
interface Pylon { g: THREE.Group; cage: THREE.Mesh; p: THREE.Vector3; fw: number; down: boolean; high?: boolean }

const B = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const tmp = new V(), tn = new V();
const PARRY_AFTER = 0.5 - 0.28, PARRY_R = 2.4; // spin timer starts at 0.5 s: a spin begun in the last 0.28 s, with the bolt within 2.4 m

export abstract class Boss {
  hp: number; max: number; st = 'idle'; t = 0; idleT = 0; rig!: Rig; p = new V(); n = new V(); pl: Planet;
  vuln = false; lastHit = -1; flash = 0; done = false; escaped = false; phase = 1; tip = ''; started = false; active = false; tag = 'MINI-BOSS'; lastDash = -1; parries = 0;
  bolts: Bolt[] = []; rings: Ring[] = []; marks: Mark[] = []; keeperCd = 0; deflectId = -1;
  abstract readonly title: string;
  constructor(public ctx: Ctx, public def: BossDef, hp: number) {
    this.hp = this.max = hp; this.pl = ctx.planets[def.planet];
  }
  init() { this.rig = this.build(); this.ctx.wg.add(this.rig.g); this.home(); return this; }
  abstract build(): Rig; abstract tick(dt: number): void;
  home() { const s = this.pl.spot(this.def.spot); this.p.copy(s.p); this.n.copy(s.n); this.place(0); }
  reset() { this.hp = this.max; this.st = 'idle'; this.t = 0; this.vuln = false; this.clear(); this.home(); }
  clear() { for (const b of this.bolts) this.ctx.wg.remove(b.m); for (const r of this.rings) this.ctx.wg.remove(r.m); for (const m of this.marks) this.ctx.wg.remove(m.m); this.bolts = []; this.rings = []; this.marks = []; }
  get pp() { return this.ctx.player.p as THREE.Vector3; }
  /** project p onto the planet surface (+lift); writes the normal into n */
  surf(p: THREE.Vector3, lift: number, n = tn) { const d = this.pl.sdf(p, n); p.addScaledVector(n, lift - d); return n; }
  place(lift: number) { this.n.copy(this.surf(this.p, lift)); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.n, this.pp); }
  faceTo(o: THREE.Object3D, n: THREE.Vector3, target: THREE.Vector3) {
    const z = target.clone().sub(o.position); z.addScaledVector(n, -z.dot(n)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(n, -n.z); z.normalize();
    const x = new V().crossVectors(n, z).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n).normalize()));
  }
  moveToward(p: THREE.Vector3, target: THREE.Vector3, speed: number, dt: number, lift: number) {
    const n = this.surf(p, lift, new V()); const d = target.clone().sub(p); d.addScaledVector(n, -d.dot(n));
    const l = d.length(); if (l > 0.05) p.addScaledVector(d, Math.min(l, speed * dt) / l); this.surf(p, lift);
  }
  height() { return this.pl.sdf(this.pp, tmp); }
  onPlanet() { return this.ctx.player.planet === this.def.planet; }
  spinHit(at: THREE.Vector3, r = 3.3) { const pl = this.ctx.player; if (pl.spin > 0 && pl.spinId !== this.lastHit && at.distanceTo(pl.p) < r) { this.lastHit = pl.spinId; return true; } return false; }
  deflect(at: THREE.Vector3, msg: string) { const pl = this.ctx.player; if (pl.spin > 0 && pl.spinId !== this.deflectId && at.distanceTo(pl.p) < 3.3) { this.deflectId = pl.spinId; this.ctx.sfx('shield'); this.ctx.say(msg, 2200); } }
  damage() { this.hp = Math.max(0, this.hp - 1); this.flash = 0.5; this.ctx.sfx(this.hp > 0 ? 'hack' : 'restore'); }
  defeat() { this.st = 'dead'; this.t = 0; this.vuln = false; this.clear(); this.ctx.sfx('purge'); }
  update(dt: number) {
    if (this.done) return;
    this.keeperCd = Math.max(0, this.keeperCd - dt); this.flash = Math.max(0, this.flash - dt);
    if (this.st === 'dead') { this.t += dt; const k = this.t / 1.4; this.rig.g.scale.setScalar(Math.max(0.01, 1 - k)); this.rig.g.rotation.y += dt * 12; if (k >= 1) { this.rig.g.visible = false; this.done = true; this.ctx.onDefeat(); } return; }
    this.idleT += dt;
    const on = this.onPlanet() && this.started;
    if (!on) { if (this.active) { this.active = false; this.clear(); } this.idleAnim(dt); return; }
    this.active = true; this.t += dt; this.tick(dt); this.idleAnim(dt); this.updateFx(dt);
    this.rig.g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && m.color && !m.wireframe) { if (this.flash > 0 && Math.sin(this.flash * 60) > 0) { if (m.userData.c === undefined) m.userData.c = m.color.getHex(); m.color.setHex(0xffffff); } else if (m.userData.c !== undefined) { m.color.setHex(m.userData.c); delete m.userData.c; } } });
  }
  /** NB57: continuous bespoke boss breathing, petal unfurl, plasma/astrolabe ring spin & telegraph flair */
  idleAnim(dt: number) {
    if (!this.rig) return;
    const tele = this.st === 'charge' || this.st === 'eyeOpen' || this.st === 'telegraph' || this.st === 'gaze' || this.vuln;
    animateBossDeco(this.rig.g, this.idleT, this.active, tele);
    if (!this.active) {
      const P = this.rig.parts;
      if (P.shards) P.shards.rotation.y += dt * 1.4;
      if (P.cubes) P.cubes.rotation.y -= dt * 1.6;
      if (P.body && P.body !== this.rig.g) P.body.position.y = (P.body.userData.baseY ?? (P.body.userData.baseY = P.body.position.y)) + Math.sin(this.idleT * 2.2) * 0.08;
    }
  }
  decode(_pos: THREE.Vector3, _r: number): string | null { return null; }
  keeperPulse(_pos: THREE.Vector3, _r: number, _k: KeeperKind): string | null { return null; }
  echoSpin(_at: THREE.Vector3): void { /* M5: an Echo Strike landed here (only the Echo Smith cares) */ }
  // ---- shared attacks ----
  bolt(from: THREE.Vector3, speed: number) {
    const p = from.clone(); const n = this.surf(p, 1.0, new V()); const d = this.pp.clone().sub(p); d.addScaledVector(n, -d.dot(n)).normalize();
    const m = new THREE.Mesh(bossBoltGeo(), B(0xff2bd6)); m.position.copy(p); this.ctx.wg.add(m);
    this.bolts.push({ m, p, v: d.multiplyScalar(speed), life: 4 }); this.ctx.sfx('blip');
  }
  ring(center: THREE.Vector3, sp: number) {
    const nc = center.clone().sub(this.pl.c).normalize(); const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 4, 48), B(0xff2bd6, { transparent: true, opacity: 0.85 }));
    m.quaternion.setFromUnitVectors(new V(0, 0, 1), nc); this.ctx.wg.add(m); this.rings.push({ m, c: center.clone(), nc, ang: 0.5, sp, hit: false });
  }
  mark(at: THREE.Vector3, msg = 'Energy blast!') {
    const p = at.clone(); const n = this.surf(p, 0.08, new V()).clone();
    const m = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 20), B(0xff3048, { side: THREE.DoubleSide, forceSinglePass: true, transparent: true })); m.position.copy(p); m.quaternion.setFromUnitVectors(new V(0, 0, 1), n); this.ctx.wg.add(m);
    this.marks.push({ m, p, n, t: 0, msg });
  }
  updateFx(dt: number) {
    const pc = this.pp.clone().addScaledVector(this.ctx.player.upv ?? this.n, 1.0);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]; const pl = this.ctx.player;
      /* M4 Parry kata: a spin started just before a bolt arrives sends it back at its owner */
      if (!b.ret && pl.spin > PARRY_AFTER && b.p.distanceTo(pc) < PARRY_R) { b.ret = true; b.life = 3; this.parries++; (b.m.material as THREE.MeshBasicMaterial).color.setHex(0x7fffd0); this.ctx.sfx('shield'); this.ctx.onParry?.(); }
      if (b.ret) { const to = tmp.copy(this.p).addScaledVector(this.n, 1.4).sub(b.p); const l = to.length(); b.p.addScaledVector(to, Math.min(1, 16 * dt / Math.max(l, 1e-3))); b.m.position.copy(b.p); b.m.rotation.y += dt * 14; b.life -= dt;
        if (l < 1.7) { b.life = 0; this.returned(); } if (b.life <= 0) { this.ctx.wg.remove(b.m); this.bolts.splice(i, 1); } continue; }
      const slow = this.ctx.fogAt(b.p) ? 0.35 : 1; b.p.addScaledVector(b.v, dt * slow); const n = this.surf(b.p, 1.0, new V()); const sp = b.v.length(); b.v.addScaledVector(n, -b.v.dot(n)).setLength(sp);
      b.m.position.copy(b.p); b.m.rotation.y += dt * 8; b.life -= dt;
      if (b.p.distanceTo(pc) < 1.0) { this.ctx.hurt(b.p, 'Glitch bolt!'); b.life = 0; }
      if (b.life <= 0) { this.ctx.wg.remove(b.m); this.bolts.splice(i, 1); }
    }
    const R = this.pl.def.size;
    for (let i = this.rings.length - 1; i >= 0; i--) {
      const r = this.rings[i]; r.ang += r.sp * dt; const th = r.ang / R;
      if (th >= Math.PI - 0.05) { this.ctx.wg.remove(r.m); this.rings.splice(i, 1); continue; }
      r.m.position.copy(this.pl.c).addScaledVector(r.nc, (R + 0.25) * Math.cos(th)); r.m.scale.setScalar((R + 0.25) * Math.sin(th)); r.m.scale.z = 1;
      if (!r.hit && this.onPlanet()) {
        const np = this.pp.clone().sub(this.pl.c).normalize(); const dp = Math.acos(THREE.MathUtils.clamp(np.dot(r.nc), -1, 1)) * R;
        if (Math.abs(dp - r.ang) < 0.75 && this.height() < 0.7) { r.hit = true; this.ctx.hurt(this.pp.clone().sub(np), 'The ripple caught you — jump over it!'); }
      }
    }
    for (let i = this.marks.length - 1; i >= 0; i--) {
      const m = this.marks[i]; m.t += dt; (m.m.material as THREE.MeshBasicMaterial).opacity = 0.4 + 0.6 * Math.abs(Math.sin(m.t * 12)); m.m.scale.setScalar(1 - Math.min(0.5, m.t * 0.4));
      if (m.t > 1.15) { if (this.pp.distanceTo(m.p) < 1.8 && this.height() < 1.6) this.ctx.hurt(m.p, m.msg); this.ctx.sfx('burn'); this.ctx.wg.remove(m.m); this.marks.splice(i, 1); }
    }
  }
  /** a parried bolt reached its owner (most bosses only flinch; the Tollkeeper and the Ronin Echo take damage) */
  returned() { this.flash = 0.25; this.ctx.sfx('hit'); }
  /** M4 Bushido Dash: the air dash hits like a spin, once per dash */
  dashHit(at: THREE.Vector3, r = 2.8) { const pl = this.ctx.player; if (pl.dashT > 0 && pl.dashId !== this.lastDash && at.distanceTo(pl.p) < r) { this.lastDash = pl.dashId; return true; } return false; }
  breakBolts(pos: THREE.Vector3, r: number) { let n = 0; for (const b of this.bolts) if (b.p.distanceTo(pos) < r) { b.life = 0; n++; } return n; }
  state() { return { kind: this.def.kind, st: this.st, hp: this.hp, max: this.max, phase: this.phase, vuln: this.vuln, done: this.done, escaped: this.escaped, active: this.active, bolts: this.bolts.length, rings: this.rings.length, marks: this.marks.length }; }
}

// ---------------- World 1: Ripple Warden ----------------
export class Warden extends Boss {
  readonly title = 'Ripple Warden';
  build() { return buildWarden(); }
  tick(dt: number) {
    const P = this.rig.parts; P.shards.rotation.y += dt * (this.st === 'dizzy' ? 0.5 : 3); P.stars.visible = this.st === 'dizzy'; P.stars.rotation.y += dt * 5;
    let lift = 0;
    if (this.st === 'idle') { this.st = 'chase'; this.t = 0; }
    if (this.st === 'chase') {
      this.tip = 'Dodge it. It will rise and slam.';
      this.moveToward(this.p, this.pp, 3.0 + (this.max - this.hp) * 0.9, dt, 0);
      if (this.p.distanceTo(this.pp) < 1.9) this.ctx.hurt(this.p, 'The Warden rams you!');
      if (this.t > 3.2) { this.st = 'tele'; this.t = 0; }
    } else if (this.st === 'tele') {
      this.tip = 'It rises — get ready to JUMP the ripple!'; lift = Math.min(1.2, this.t * 2); this.flash = Math.sin(this.t * 30) > 0 ? 0.05 : 0;
      if (this.t > 0.95) { this.ring(this.p.clone(), 7 + (this.max - this.hp) * 1.6); this.ctx.sfx('purge'); this.st = 'dizzy'; this.t = 0; }
    } else if (this.st === 'dizzy') {
      this.tip = 'DIZZY — spin it now!'; this.vuln = true;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Direct hit! ${this.hp} left.`, 2000); this.st = 'recover'; this.t = 0; }
      else if (this.t > 3.2) { this.vuln = false; this.st = 'chase'; this.t = 0; }
    } else if (this.st === 'recover') { this.tip = ''; if (this.t > 0.8) { this.st = 'chase'; this.t = 0; } }
    if (!this.vuln) this.deflect(this.p, 'It shrugs off the spin. Hit it while it is dizzy after the slam.');
    this.place(lift);
  }
  keeperPulse(pos: THREE.Vector3, r: number) {
    if (this.keeperCd > 0 || pos.distanceTo(this.p) > r + 1.5 || (this.st !== 'chase' && this.st !== 'tele')) return null;
    this.keeperCd = 7; this.st = 'dizzy'; this.t = 0; return 'Keeper knocked the Warden dizzy!';
  }
}

// ---------------- World 2: Mycelium Sentinel (torus) ----------------
export class Sentinel extends Boss {
  readonly title = 'Mycelium Sentinel';
  a = 0; shieldT = 0; minions: Minion[] = []; volleyT = 0;
  build() { this.a = this.def.spot.a ?? 0; return buildSentinel(); }
  // (fields above are initialised before init() runs, so build() may set them)
  home() { const s = this.pl.spot({ a: this.a, b: Math.PI / 2 }); this.p.copy(s.p); this.n.copy(s.n); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.n, this.pp); }
  reset() { super.reset(); this.shieldT = 0; this.minions.forEach(m => this.ctx.wg.remove(m.g)); this.minions = []; }
  clear() { super.clear(); }
  tick(dt: number) {
    this.shieldT = Math.max(0, this.shieldT - dt); this.vuln = this.shieldT > 0; this.volleyT += dt;
    const P = this.rig.parts; P.shield.visible = !this.vuln || (this.shieldT < 1.2 && Math.sin(this.t * 30) > 0); P.shield.rotation.y += dt; P.cap.rotation.y += dt * 0.6;
    const c = this.pl.c, ap = Math.atan2(this.pp.z - c.z, this.pp.x - c.x); let da = ap - this.a; da = Math.atan2(Math.sin(da), Math.cos(da));
    const speed = (this.vuln ? 0.6 : 2.4 + (this.max - this.hp) * 0.7) / this.pl.def.size;
    this.a += Math.sign(da) * Math.min(Math.abs(da), speed * dt);
    const s = this.pl.spot({ a: this.a, b: Math.PI / 2 }); this.p.copy(s.p); this.n.copy(s.n); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.n, this.pp);
    this.tip = this.vuln ? `SHIELD DOWN ${this.shieldT.toFixed(1)}s — spin it!` : 'Shielded. Pulse Decode (F) within 10 m to drop it. Watch for red spore marks.';
    if (this.volleyT > 4.4 - (this.max - this.hp) * 0.7) { this.volleyT = 0; const tg = new V().crossVectors(this.ctx.player.upv ?? Y, Y); if (tg.lengthSq() < 0.01) tg.set(1, 0, 0); tg.normalize();
      this.mark(this.pp, 'Spore bomb!'); this.mark(this.pp.clone().addScaledVector(tg, 2.6), 'Spore bomb!'); this.mark(this.pp.clone().addScaledVector(tg, -2.6), 'Spore bomb!'); }
    if (this.p.distanceTo(this.pp) < 2.2 && !this.vuln) this.ctx.hurt(this.p, 'The Sentinel shoves you off!');
    if (this.vuln && (this.spinHit(this.p) || this.dashHit(this.p))) {
      this.damage(); this.shieldT = 0; if (this.hp <= 0) { this.minions.forEach(m => this.ctx.wg.remove(m.g)); this.minions = []; return this.defeat(); }
      this.ctx.say(`Hit! ${this.hp} left — it spat out a spore minion.`, 2400); this.spawnMinion();
    } else if (!this.vuln) this.deflect(this.p, 'The hex shield bounces your spin. Decode first.');
    for (const m of this.minions) if (m.alive) {
      this.moveToward(m.p, this.pp, 3.4, dt, 0.6); m.g.position.copy(m.p); m.g.rotation.y += dt * 6;
      if (this.spinHit(m.p, 2.6) || (this.ctx.player.spin > 0 && m.p.distanceTo(this.pp) < 2.6)) { m.alive = false; m.g.visible = false; this.ctx.sfx('purge'); }
      else if (m.p.distanceTo(this.pp) < 1.3) { this.ctx.hurt(m.p, 'Spore minion!'); }
    }
  }
  spawnMinion() { const g = buildSporeMinion(); dressRig(g); const p = this.p.clone(); this.surf(p, 0.6); g.position.copy(p); this.ctx.wg.add(g); this.minions.push({ g, p, alive: true }); }
  decode(pos: THREE.Vector3, r: number) { if (pos.distanceTo(this.p) > r) return null; this.shieldT = 6; return 'Sentinel shield down'; }
  keeperPulse(pos: THREE.Vector3, r: number) {
    let n = 0; for (const m of this.marks) if (m.p.distanceTo(pos) < r + 1.5) { m.t = -99; this.ctx.wg.remove(m.m); n++; } this.marks = this.marks.filter(m => m.t > -50);
    for (const m of this.minions) if (m.alive && m.p.distanceTo(pos) < r) { m.alive = false; m.g.visible = false; n++; }
    return n ? `Keeper defused ${n} spore ${n > 1 ? 'threats' : 'threat'}!` : null;
  }
  state() { return { ...super.state(), shieldT: this.shieldT, minions: this.minions.filter(m => m.alive).length }; }
}

// ---------------- World 3: Forge Warden (patience) ----------------
export class Forge extends Boss {
  readonly title = 'Forge Warden';
  caged = true; seen = false; eye = 0; grace = 0;
  build() { return buildForge(); }
  setPlates(f: number) { for (const h of this.ctx.hazards()) if (h.boss) h.force = f; }
  reset() { super.reset(); this.setPlates(0); }
  moving() { const pl = this.ctx.player; return Math.hypot(this.ctx.input.x, this.ctx.input.y) > 0.1 || pl.spin > 0 || !pl.grounded && pl.v.length() > 3; }
  tick(dt: number) {
    const P = this.rig.parts; const open = this.st === 'gaze' ? 1 : this.st === 'eyeOpen' ? this.t / 0.9 : 0;
    this.eye += (open - this.eye) * Math.min(1, dt * 10); P.lid.position.y = 1.7 + this.eye * 0.45; (P.eye as THREE.Mesh).scale.setScalar(0.3 + this.eye * 0.7);
    P.cage.visible = this.caged || (this.st === 'vent' && this.t > 3.2 && Math.sin(this.t * 30) > 0); P.cage.rotation.y += dt * 1.2;
    ((P.vents.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(this.st === 'vent' ? 0xffd23a : 0xff6a1a);
    const sp = 1 + (this.max - this.hp) * 0.25;
    switch (this.st) {
      case 'idle': this.st = 'rest'; this.t = 0; break;
      case 'rest': this.tip = 'Its eye is about to open…'; this.setPlates(-1); this.caged = true; if (this.t > 1.4 / sp) { this.st = 'eyeOpen'; this.t = 0; } break;
      case 'eyeOpen': this.tip = 'THE EYE OPENS — stand still. Do not move.'; if (this.t > 0.9) { this.st = 'gaze'; this.t = 0; this.seen = false; this.ctx.sfx('tx'); } break;
      case 'gaze': this.tip = 'Be still…'; if (this.t > 0.15 && !this.seen && this.moving()) { this.seen = true; this.ctx.hurt(this.p, 'It saw you move. Patience.'); } if (this.t > 2.2) { this.st = 'warn'; this.t = 0; } break;
      case 'warn': this.tip = 'The plates are about to burn — step onto dark crust!'; this.setPlates(2); if (this.t > 1.0) { this.st = 'slam'; this.t = 0; this.ctx.sfx('burn'); } break;
      case 'slam': this.tip = 'Plates burning!'; this.setPlates(1); if (this.t > 2.0 / Math.sqrt(sp)) { this.st = 'vent'; this.t = 0; } break;
      case 'vent': this.tip = this.caged ? 'VENTING — pulse Decode (F) to drop its cage, then spin!' : 'Cage down — SPIN IT!'; this.setPlates(-1); this.vuln = !this.caged;
        if (this.vuln && (this.spinHit(this.p) || this.dashHit(this.p))) { this.damage(); this.vuln = false; this.caged = true; this.grace = 1.6; if (this.hp <= 0) { this.setPlates(0); return this.defeat(); } this.ctx.say(`Hit! ${this.hp} left. It gets faster.`, 2200); this.st = 'rest'; this.t = 0; }
        else if (this.t > 4.6) { this.vuln = false; this.caged = true; this.st = 'rest'; this.t = 0; } break;
    }
    if (!this.vuln) this.deflect(this.p, this.st === 'vent' ? 'Caged. Decode first.' : 'Wait for it to vent.');
    this.grace = Math.max(0, this.grace - dt);
    if (this.p.distanceTo(this.pp) < 1.8 && !this.vuln && this.st !== 'gaze' && this.grace <= 0) this.ctx.hurt(this.p, 'The anvil is searing hot! Step back after you hit it.');
    this.place(0);
  }
  decode(pos: THREE.Vector3, r: number) { if (pos.distanceTo(this.p) > r || this.st !== 'vent' || !this.caged) return null; this.caged = false; return 'forge cage down'; }
  keeperPulse(pos: THREE.Vector3, r: number) { if (this.keeperCd > 0 || pos.distanceTo(this.p) > r + 2 || (this.st !== 'gaze' && this.st !== 'eyeOpen')) return null; this.keeperCd = 8; this.st = 'warn'; this.t = 0; return 'Keeper shut the forge eye!'; }
}

// ---------------- Shadower (mid-game rift + final, past the Gates) ----------------
/** M8: a carved Gate Race arch (stone pillars, an upswept lintel, a spiral keystone), one merged geometry per material */
let archGeo: { stone: THREE.BufferGeometry; dark: THREE.BufferGeometry } | null = null;
function carvedArch(): THREE.Group {
  if (!archGeo) { const st: THREE.BufferGeometry[] = [], dk: THREE.BufferGeometry[] = [];
    const add = (arr: THREE.BufferGeometry[], g: THREE.BufferGeometry, x: number, y: number, z = 0, rz = 0) => { if (rz) g.rotateZ(rz); g.translate(x, y, z); arr.push(g.index ? g.toNonIndexed() : g); };
    for (const x of [-1.55, 1.55]) { add(st, new THREE.CylinderGeometry(0.2, 0.25, 2.9, 8), x, 1.45); add(dk, new THREE.BoxGeometry(0.62, 0.22, 0.62), x, 0.11); add(dk, new THREE.BoxGeometry(0.52, 0.16, 0.52), x, 2.96);
      for (let k = 0; k < 3; k++) add(dk, new THREE.TorusGeometry(0.235, 0.035, 4, 12).rotateX(Math.PI / 2), x, 0.75 + k * 0.7); }
    add(st, new THREE.BoxGeometry(3.9, 0.26, 0.42), 0, 3.12); add(st, new THREE.BoxGeometry(0.42, 0.2, 0.44), -2.02, 3.22, 0, 0.35); add(st, new THREE.BoxGeometry(0.42, 0.2, 0.44), 2.02, 3.22, 0, -0.35);
    add(dk, new THREE.BoxGeometry(3.3, 0.14, 0.34), 0, 2.78); add(st, new THREE.CylinderGeometry(0.34, 0.34, 0.16, 6).rotateX(Math.PI / 2), 0, 3.12, 0.22);
    add(dk, new THREE.TorusGeometry(0.2, 0.04, 4, 14, Math.PI * 1.6), 0, 3.12, 0.31);
    add(st, new THREE.CylinderGeometry(1.15, 1.35, 0.18, 14), 0, 0.09);
    const strip = (a: THREE.BufferGeometry[]) => mergeGeometries(a.map(g => { for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; }))!;
    archGeo = { stone: strip(st), dark: strip(dk) }; }
  const g = new THREE.Group(); g.add(new THREE.Mesh(archGeo.stone, toon(0x8a8296))); g.add(new THREE.Mesh(archGeo.dark, toon(0x4a4258))); return g;
}
export class Shadower extends Boss {
  static FLOAT = 6.2; // high pylon lift (m): normal jump apex ≈ 2.5 m can't reach, flutter ≈ 7 m can
  readonly title = 'Shadower';
  copies: Copy[] = []; lungeDir = new V(); pylons: Pylon[] = []; still = 0; circle: THREE.Mesh | null = null; circleP = new V(); signs: THREE.Group | null = null; shieldT = 0; hitsP1 = 0; noiseT = 0; plateFlip = 0;
  /* M6 Gate Race (the final's new phase 1): relight a ring of five gates on the Veil while two copies close them */
  gates: { g: THREE.Group; ring: THREE.Mesh; p: THREE.Vector3; lit: boolean }[] = []; racers: { rig: Rig; p: THREE.Vector3; cd: number; out: number }[] = []; raceT = 0;
  static RACE: [number, number, number][] = [0, 1, 2, 3, 4].map(k => [Math.cos(k * 1.2566 + 0.3), -0.42, Math.sin(k * 1.2566 + 0.3)] as [number, number, number]);
  get final() { return this.def.kind === 'shadowFinal'; }
  /** phase numbers: the final has the Gate Race first, so copies / crown / patience are phases 2-4 there (1-3 in the Mirror Rift) */
  P(n: number) { return this.final ? n + 1 : n; }
  build() { return buildShadower(); } /* dressed in game.ts */
  reset() { // a reset keeps the phase (fair checkpoint)
    this.clear(); this.killCopies(); this.st = 'idle'; this.t = 0; this.vuln = false; this.still = 0; this.ctx.barrier(null); if (this.circle) { this.ctx.wg.remove(this.circle); this.circle = null; }
    if (this.final && this.phase === 1) { this.hp = this.max; this.gates.forEach(gt => this.lightGate(gt, false)); this.racers.forEach((r, i) => this.racerHome(r, i)); }
    if (this.phase === this.P(1)) { this.hp = this.max - (this.final ? 1 : 0); this.hitsP1 = 0; } if (this.phase === this.P(2)) this.pylons.forEach(p => { p.down = false; p.g.visible = true; p.fw = 0; });
    this.home();
    if (this.final && this.phase === 1) this.st = 'race';
    else if (this.phase === this.P(2)) this.st = 'crown'; else if (this.phase === this.P(3)) { this.st = 'noise'; this.plateFlip = 0; for (const h of this.ctx.hazards()) if (h.boss) h.force = -1; }
  }
  killCopies() { for (const c of this.copies) if (!c.real) this.ctx.wg.remove(c.rig.g); this.copies = []; }
  nCopies() { return this.final ? 4 : 3; }
  split() {
    this.killCopies(); const up = this.ctx.player.upv ?? Y; const t1 = new V().crossVectors(up, Math.abs(up.y) < 0.9 ? Y : new V(1, 0, 0)).normalize(), t2 = new V().crossVectors(up, t1);
    const n = this.nCopies(), real = Math.floor(Math.random() * n), off = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = off + i / n * Math.PI * 2; const p = this.pp.clone().addScaledVector(t1, Math.cos(a) * 6.5).addScaledVector(t2, Math.sin(a) * 6.5); this.surf(p, 1.0);
      const rig = i === real ? this.rig : dressed(buildShadower()); if (i !== real) this.ctx.wg.add(rig.g); rig.g.visible = true;
      this.copies.push({ rig, p, real: i === real, fire: 1.0 + i * 0.45 });
    }
    this.p.copy(this.copies[real].p); this.st = 'volley'; this.t = 0; this.ctx.sfx('hack');
  }
  realCopy() { return this.copies.find(c => c.real); }
  glitchFx(rig: Rig, k: number) { const a = rig.parts.ghostA, b = rig.parts.ghostB; const j = Math.sin(this.t * 47) > 0.3 ? k : 0; a.position.set(j * 0.25, 0, 0); b.position.set(-j * 0.25, j * 0.1, 0); a.visible = b.visible = Math.sin(this.t * 23) > -0.5; rig.parts.cubes.rotation.y += 0.05; rig.parts.shards.rotation.y -= 0.03; }
  tick(dt: number) {
    this.shieldT = Math.max(0, this.shieldT - dt);
    const visor = (this.rig.parts.visor as THREE.Mesh).material as THREE.MeshBasicMaterial;
    visor.color.setHex(this.vuln ? 0x2bf0ff : 0xff2bd6);
    const bs = (this.final ? 10 : 8.5);
    switch (this.st) {
      case 'idle': if (this.final && this.phase === 1) { this.buildRace(); this.st = 'race'; } else this.split(); break;
      case 'race': this.race(dt); break;
      case 'volley': {
        this.tip = 'Which one is real? Pulse Decode (F) near them to collapse the superposition.'; this.vuln = false;
        for (const c of this.copies) { c.fire -= dt; this.surf(c.p, 1.0); c.rig.g.position.copy(c.p); this.faceTo(c.rig.g, this.surf(c.p.clone(), 0, new V()).clone(), this.pp); this.glitchFx(c.rig, 1);
          if (c.fire <= 0) { c.fire = this.final ? 1.4 : 1.8; this.bolt(c.p, bs); } this.deflect(c.p, 'Your spin passes through. Decode to find the real one.'); }
        if (this.t > 7) this.startLunge(); break;
      }
      case 'observed': {
        this.tip = `OBSERVED ${Math.max(0, 4 - this.t).toFixed(1)}s — spin him!`; this.vuln = true; this.surf(this.p, 0.4); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.n.copy(this.surf(this.p.clone(), 0, new V())), this.pp); this.glitchFx(this.rig, 0.3);
        if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.vuln = false; this.hitsP1++;
          if (!this.final && this.hitsP1 >= 2) { this.st = 'escape'; this.t = 0; this.clear(); return; }
          if (this.final && this.hitsP1 >= 2) { this.toPhase2(); return; }
          this.ctx.say('Hit! He scatters again…', 2000); this.st = 'recover'; this.t = 0; }
        else if (this.t > 4) this.startLunge(); break;
      }
      case 'lunge': {
        this.vuln = false; this.glitchFx(this.rig, 2);
        if (this.t < 0.7) { this.tip = 'He is lining up a lunge — sidestep!'; this.flash = Math.sin(this.t * 40) > 0 ? 0.05 : 0; }
        else { this.p.addScaledVector(this.lungeDir, 15 * dt); this.surf(this.p, 0.6); this.rig.g.position.copy(this.p); if (this.p.distanceTo(this.pp) < 1.7) this.ctx.hurt(this.p, 'Shadower lunges through you!'); }
        if (this.t > 1.6) { this.st = 'recover'; this.t = 0; } break;
      }
      case 'recover': this.tip = ''; this.glitchFx(this.rig, 1); if (this.t > 0.9) this.split(); break;
      case 'escape': {
        this.tip = 'He is glitching out…'; this.glitchFx(this.rig, 4); this.rig.g.scale.set(1 + Math.sin(this.t * 50) * 0.3, 1 - this.t * 0.4, 1); this.vuln = false;
        if (this.t > 1.8) { this.rig.g.visible = false; this.done = true; this.escaped = true; this.ctx.onEscape(); } break;
      }
      // ---- final phase 2: firewall crown ----
      case 'crown': {
        const alive = this.pylons.filter(p => !p.down);
        this.tip = `Firewall pylons: ${3 - alive.length}/3 down. Decode a pylon, then spin it. Jump the ripples.` + (alive.some(p => p.high) ? ` The high one: ride ${COMPANION} and flutter up.` : '');
        const top = this.pl.spot({ dir: [0, 1, 0] }); this.p.copy(top.p).addScaledVector(top.n, 7 + Math.sin(this.t * 2) * 0.4); this.rig.g.position.copy(this.p); this.glitchFx(this.rig, 1);
        if (this.t > 4.2) { this.t = 0; this.ring(top.p.clone(), 8.5); this.ctx.sfx('purge'); }
        if (Math.floor(this.t * 10) === 22 && this.bolts.length < 3) this.bolt(this.pl.spot({ dir: [this.pp.x - this.pl.c.x + 0.01, 3, this.pp.z - this.pl.c.z] }).p, 9);
        for (const py of this.pylons) { if (py.down) continue; py.fw = Math.max(0, py.fw - dt); py.cage.visible = py.fw <= 0 || (py.fw < 1.5 && Math.sin(this.t * 30) > 0); py.cage.rotation.y += dt * 2;
          if (py.fw > 0 && this.spinHit(py.p, 3.4)) { py.down = true; py.g.visible = false; this.ctx.sfx('restore'); this.ctx.say(`Pylon down! ${this.pylons.filter(p => !p.down).length} left.`, 2000); }
          else if (py.fw <= 0) this.deflect(py.p, 'Firewall up. Decode the pylon first.'); }
        if (this.pylons.every(p => p.down)) { this.st = 'crash'; this.t = 0; this.clear(); this.ctx.sfx('hit'); }
        break;
      }
      case 'crash': {
        const top = this.pl.spot({ dir: [0, 1, 0] }); const k = Math.min(1, this.t * 2.5); this.p.copy(top.p).addScaledVector(top.n, 7 * (1 - k) + 0.2); this.rig.g.position.copy(this.p);
        this.vuln = k >= 1; this.tip = this.vuln ? `HE FELL — spin him! ${Math.max(0, 5.5 - this.t).toFixed(1)}s` : ''; this.glitchFx(this.rig, 2);
        if (this.vuln && (this.spinHit(this.p) || this.dashHit(this.p))) { this.damage(); this.toPhase3(); }
        else if (this.t > 5.5) { this.st = 'crown'; this.t = 0; const p = this.pylons[0]; p.down = false; p.g.visible = true; p.fw = 0; this.ctx.say('He recovered and rebuilt a pylon!', 2500); }
        break;
      }
      // ---- final phase 3: patience ----
      case 'noise': {
        this.tip = `He floods the Veil with noise. Survive ${Math.max(0, 5 - this.t).toFixed(1)}s — mind the plates.`; this.vuln = false;
        const orbit = this.t * 0.6; const top = this.pl.c.clone().add(new V(Math.cos(orbit) * 8, 9, Math.sin(orbit) * 8)); this.p.copy(top); this.rig.g.position.copy(this.p); this.glitchFx(this.rig, 1.5);
        this.plateFlip += dt; const half = Math.floor(this.plateFlip / 1.6) % 2; let i = 0; for (const h of this.ctx.hazards()) if (h.boss) { const ph = (this.plateFlip % 1.6) / 1.6; h.force = (i++ % 2) === half ? (ph > 0.6 ? 1 : 2) : -1; }
        this.noiseT += dt; if (this.noiseT > 1.6) { this.noiseT = 0; this.bolt(this.pl.spot({ dir: [this.pp.x - this.pl.c.x + 1, 2, this.pp.z - this.pl.c.z] }).p, 7.5); }
        if (this.t > 5) { this.st = 'circle'; this.t = 0; this.still = 0; for (const h of this.ctx.hazards()) if (h.boss) h.force = -1;
          this.circleP.copy(this.pp); this.surf(this.circleP, 0.06); const n = this.surf(this.circleP.clone(), 0, new V()).clone();
          this.circle = new THREE.Mesh(new THREE.RingGeometry(1.8, 2.3, 40), B(0xffd86b, { side: THREE.DoubleSide, forceSinglePass: true, transparent: true, opacity: 0.6 })); this.circle.position.copy(this.circleP); this.circle.quaternion.setFromUnitVectors(new V(0, 0, 1), n); this.ctx.wg.add(this.circle);
          this.ctx.barrier(this.circleP.clone()); this.ctx.transmit('stand in the gold ring. be still. the keepers hold the noise.', undefined, 5); }
        break;
      }
      case 'circle': {
        const inside = this.pp.distanceTo(this.circleP) < 2.3; const pl = this.ctx.player; const still = inside && pl.grounded && Math.hypot(this.ctx.input.x, this.ctx.input.y) < 0.05 && pl.spin <= 0;
        this.still = still ? this.still + dt : Math.max(0, this.still - dt * 1.5); if (this.circle) (this.circle.material as THREE.MeshBasicMaterial).opacity = 0.35 + 0.6 * this.still / 3;
        this.tip = inside ? `Stillness ${this.still.toFixed(1)} / 3.0s — do not move.` : 'Walk into the gold ring and be still.';
        this.noiseT += dt; if (this.noiseT > 1.4) { this.noiseT = 0; this.bolt(this.pl.spot({ dir: [this.pp.x - this.pl.c.x + 1, 2, this.pp.z - this.pl.c.z] }).p, 7.5); }
        this.breakBolts(this.circleP, 3.2); // the Keepers' barrier eats bolts near the ring
        this.glitchFx(this.rig, 1.5);
        if (this.still >= 3) { this.st = 'aligned'; this.t = 0; this.shieldT = 0; this.clear(); this.ctx.barrier(null); if (this.circle) { this.ctx.wg.remove(this.circle); this.circle = null; }
          const p = this.circleP.clone(); const n = this.surf(p, 0, new V()).clone(); const tg = new V().crossVectors(n, Y); if (tg.lengthSq() < 0.01) tg.set(1, 0, 0); tg.normalize(); this.p.copy(p).addScaledVector(tg, 4); this.surf(this.p, 0.3);
          this.signs = new THREE.Group(); [0xfa2323, 0xb2e9b4, 0x4fb4fe, 0xffffff].forEach((c, i) => { const m = new THREE.Mesh(i === 0 ? new THREE.ConeGeometry(0.35, 0.55, 3) : i === 1 ? new THREE.SphereGeometry(0.3, 8, 6) : i === 2 ? new THREE.SphereGeometry(0.28, 10, 8) : new THREE.TorusGeometry(0.3, 0.08, 6, 16), B(c)); m.position.set(Math.cos(i * 1.57) * 1.8, 1.6, Math.sin(i * 1.57) * 1.8); this.signs!.add(m); });
          this.rig.g.add(this.signs); this.ctx.say('The four signs align around him. Decode the noise off him, then spin!', 4000); this.ctx.sfx('learn'); }
        break;
      }
      case 'aligned': {
        this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.surf(this.p.clone(), 0, new V()).clone(), this.pp); if (this.signs) this.signs.rotation.y += dt * 2;
        this.vuln = this.shieldT > 0; this.tip = this.vuln ? 'Noise stripped — SPIN HIM!' : 'Pinned by the four signs. Pulse Decode (F) to strip his noise.';
        this.rig.parts.ghostA.visible = this.rig.parts.ghostB.visible = !this.vuln;
        if (this.vuln && (this.spinHit(this.p) || this.dashHit(this.p))) { this.damage(); if (this.signs) this.rig.g.remove(this.signs); return this.defeat(); }
        if (!this.vuln) this.deflect(this.p, 'Still wrapped in noise. Decode first.');
        if (this.t > 12) { if (this.signs) this.rig.g.remove(this.signs); this.st = 'noise'; this.t = 0; this.ctx.say('He shook off the signs. Again — survive, then be still.', 3000); }
        break;
      }
    }
  }
  startLunge() { this.killCopies(); this.copies = []; this.rig.g.visible = true; const d = this.pp.clone().sub(this.p); const n = this.surf(this.p.clone(), 0, new V()); d.addScaledVector(n, -d.dot(n)).normalize(); this.lungeDir.copy(d); this.st = 'lunge'; this.t = 0; }
  toPhase2() {
    this.phase = this.P(2); this.ctx.onPhase(this.phase); this.killCopies(); this.copies = []; this.rig.g.visible = true; this.st = 'crown'; this.t = 0; this.clear();
    if (!this.pylons.length) for (const d of [[1, 0.15, 0], [-0.5, 0.15, 0.87], [-0.5, 0.15, -0.87]] as [number, number, number][]) {
      const lift = d[0] === 1 && this.ctx.flyer?.() ? Shadower.FLOAT : 0; // the high pylon: only reachable with the Lotus Flutter
      const s = this.pl.spot({ dir: d }); const g = new THREE.Group(); g.position.copy(s.p).addScaledVector(s.n, lift); g.quaternion.setFromUnitVectors(Y, s.n);
      if (lift) { const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, lift, 5), B(0xff2bd6, { transparent: true, opacity: 0.35 })); beam.position.y = -lift / 2; g.add(beam);
        const lotus = new THREE.Mesh(new THREE.TorusGeometry(1.1, 0.07, 4, 16), B(0x5fbf9a)); lotus.rotation.x = Math.PI / 2; lotus.position.y = -lift + 0.1; g.add(lotus); }
      const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.7), B(0xff2bd6)); core.position.y = 1.6; g.add(core);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.45, 1.4, 6), B(0x1a1a22)); col.position.y = 0.7; g.add(col);
      const cage = new THREE.Mesh(new THREE.CylinderGeometry(1.4, 1.4, 3.2, 6, 2, true), B(0xff3048, { wireframe: true })); cage.position.y = 1.6; g.add(cage);
      this.ctx.wg.add(g); this.pylons.push({ g, cage, p: s.p.clone().addScaledVector(s.n, 1.2 + lift), fw: 0, down: false, high: lift > 0 });
    }
  }
  toPhase3() { this.phase = this.P(3); this.ctx.onPhase(this.phase); this.st = 'noise'; this.t = 0; this.plateFlip = 0; this.vuln = false; }
  // ---- final phase 1 (M6): the Gate Race ----
  buildRace() {
    if (this.gates.length) return;
    for (const dir of Shadower.RACE) { const s = this.pl.spot({ dir }); const g = new THREE.Group(); g.position.copy(s.p); g.quaternion.setFromUnitVectors(Y, s.n);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.09, 6, 32), B(0x3a3448)); ring.position.y = 1.55; g.add(ring); /* the lit inlay */
      g.add(carvedArch());
      this.ctx.wg.add(g); this.gates.push({ g, ring, p: s.p.clone().addScaledVector(s.n, 1), lit: false }); }
    for (let i = 0; i < 2; i++) { const rig = dressed(buildShadower()); rig.g.scale.setScalar(0.8); this.ctx.wg.add(rig.g); const r = { rig, p: new V(), cd: 0, out: 0 }; this.racerHome(r, i); this.racers.push(r); }
  }
  racerHome(r: { p: THREE.Vector3; cd: number; out: number; rig: Rig }, i: number) { r.p.copy(this.pl.spot({ dir: [i ? -0.6 : 0.6, -0.95, i ? 0.4 : -0.4] }).p); r.cd = 1.5; r.out = 0; r.rig.g.visible = true; }
  lightGate(gt: { ring: THREE.Mesh; lit: boolean }, on: boolean) { gt.lit = on; ((gt.ring.material) as THREE.MeshBasicMaterial).color.setHex(on ? 0xffd86b : 0x3a3448); }
  clearRace() { for (const gt of this.gates) this.ctx.wg.remove(gt.g); for (const r of this.racers) this.ctx.wg.remove(r.rig.g); this.gates = []; this.racers = []; }
  race(dt: number) {
    const lit = this.gates.filter(g => g.lit).length; this.vuln = false;
    this.tip = `Gate Race: ${lit}/5 gates lit. Spin beside a dark gate to light it; spin a copy to stop it closing them.`;
    const bot = this.pl.spot({ dir: [0, -1, 0] }); this.p.copy(bot.p).addScaledVector(bot.n, 6.5 + Math.sin(this.t * 2) * 0.4); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, bot.n, this.pp); this.glitchFx(this.rig, 1);
    this.raceT += dt; if (this.raceT > 6.5) { this.raceT = 0; this.ring(bot.p.clone(), 7.5); this.ctx.sfx('purge'); }
    for (const gt of this.gates) { gt.ring.rotation.z += dt * (gt.lit ? 2 : 0.3);
      if (!gt.lit && this.spinHit(gt.p, 2.9)) { this.lightGate(gt, true); this.ctx.sfx('restore'); } }
    for (const r of this.racers) {
      if (r.out > 0) { r.out -= dt; if (r.out <= 0) { r.rig.g.visible = true; r.cd = 1; } continue; }
      this.surf(r.p, 1.0); r.rig.g.position.copy(r.p); this.faceTo(r.rig.g, this.surf(r.p.clone(), 0, new V()).clone(), this.pp); this.glitchFx(r.rig, 1);
      if (this.spinHit(r.p, 3.0)) { r.out = 4; r.rig.g.visible = false; this.ctx.sfx('hit'); this.ctx.say('Copy scattered!', 1200); continue; }
      r.cd -= dt; if (r.cd > 0) continue;
      let best: typeof this.gates[number] | null = null, bd = 1e9; for (const gt of this.gates) if (gt.lit) { const dd = gt.p.distanceTo(r.p); if (dd < bd) { bd = dd; best = gt; } }
      if (best) { this.moveToward(r.p, best.p, 2.6, dt, 1.0); if (bd < 1.5) { this.lightGate(best, false); r.cd = 1.6; this.ctx.sfx('hack'); this.ctx.say('A copy closed a gate!', 1500); } }
    }
    if (this.gates.length && this.gates.every(g => g.lit)) { this.damage(); this.clearRace(); this.phase = 2; this.ctx.onPhase(2); this.st = 'idle'; this.t = 0; this.clear(); }
  }
  defeat() { super.defeat(); this.clearRace(); }
  decode(pos: THREE.Vector3, r: number) {
    if (this.st === 'volley' && this.copies.some(c => c.p.distanceTo(pos) < r)) { const real = this.realCopy()!; this.p.copy(real.p); this.killCopies(); this.copies = []; this.rig.g.visible = true; this.st = 'observed'; this.t = 0; return 'superposition collapsed'; }
    if (this.st === 'crown') { let n = 0; for (const p of this.pylons) if (!p.down && p.p.distanceTo(pos) < r) { p.fw = 8; n++; } return n ? `${n} pylon firewall${n > 1 ? 's' : ''} down` : null; }
    if (this.st === 'aligned' && pos.distanceTo(this.p) < r) { this.shieldT = 7; return 'noise stripped'; }
    return null;
  }
  keeperPulse(pos: THREE.Vector3, r: number, k: KeeperKind) {
    const broke = this.breakBolts(pos, k === 'og' ? 4.5 : 2.5);
    if (this.st === 'volley') { const fake = this.copies.find(c => !c.real && c.p.distanceTo(pos) < r + 1); if (fake) { this.ctx.wg.remove(fake.rig.g); this.copies = this.copies.filter(c => c !== fake); return 'Keeper popped a fake Shadower!'; } }
    return broke ? `Keeper broke ${broke} bolt${broke > 1 ? 's' : ''}!` : null;
  }
  state() { return { ...super.state(), gatesLit: this.gates.filter(g => g.lit).length, gateP: this.gates.map(g => g.p.toArray()), racers: this.racers.filter(r => r.out <= 0).length, copies: this.copies.length, pylons: this.pylons.filter(p => !p.down).length, still: +this.still.toFixed(2), hitsP1: this.hitsP1, shieldT: this.shieldT }; }
}

// ---------------- Act II: Spoof (Drift Lake) — Shadower's mimic copies where you were a moment ago ----------------
interface Plate { m: THREE.Mesh; p: THREE.Vector3; armed: number }
export class Spoof extends Boss {
  readonly title = 'Spoof';
  trail: { t: number; p: THREE.Vector3 }[] = []; plates: Plate[] = []; stunT = 0; boltT = 0; clock = 0;
  get delay() { return [0.7, 0.85, 1.0][Math.max(0, Math.min(2, this.hp - 1))]; }
  build() {
    const r = dressed(buildShadower()); r.g.scale.setScalar(0.85);
    r.g.traverse(o => { const m = o as THREE.Mesh; const mt = m.material as THREE.MeshBasicMaterial | undefined; if (!mt || !mt.color) return;
      const c = mt.clone(); if (c.color.getHex() === 0xff2bd6) c.color.setHex(0x5ff0ff); else c.color.lerp(new THREE.Color(0x7a5aff), 0.45); m.material = c; });
    return r;
  }
  init() { super.init(); this.makePlates(); return this; }
  makePlates() {
    const dirs: [number, number, number][] = [[1, 0.55, 0], [-1, 0.55, 0], [0, 0.55, 1], [0, 0.55, -1]];
    for (const d of dirs) { const s = this.pl.spot({ dir: d }); const m = new THREE.Mesh(new THREE.CylinderGeometry(1.25, 1.25, 0.12, 20), B(0x3a3a6a, { transparent: true, opacity: 0.9 }));
      m.position.copy(s.p).addScaledVector(s.n, 0.06); m.quaternion.setFromUnitVectors(Y, s.n); this.ctx.wg.add(m); this.plates.push({ m, p: s.p.clone(), armed: 0 }); }
  }
  reset() { super.reset(); this.trail = []; this.stunT = 0; this.boltT = 0; for (const pl of this.plates) pl.armed = 0; }
  defeat() { super.defeat(); for (const pl of this.plates) this.ctx.wg.remove(pl.m); this.plates = []; }
  tick(dt: number) {
    this.clock += dt; this.stunT = Math.max(0, this.stunT - dt); this.boltT += dt;
    this.trail.push({ t: this.clock, p: this.pp.clone() }); while (this.trail.length > 2 && this.trail[1].t < this.clock - 1.2) this.trail.shift();
    for (const pl of this.plates) { if (pl.armed > 0) pl.armed = Math.max(0, pl.armed - dt); if (this.pp.distanceTo(pl.p) < (PHONE ? 1.9 : 1.6) && this.height() < 0.8) pl.armed = 5.5; /* M8c: wider arm radius on touch */
      (pl.m.material as THREE.MeshBasicMaterial).color.setHex(pl.armed > 0 ? (pl.armed < 1.2 && Math.sin(this.t * 30) > 0 ? 0x3a3a6a : 0x5ff0ff) : 0x3a3a6a); }
    this.vuln = this.stunT > 0;
    if (this.vuln) {
      this.tip = `STUNNED ${this.stunT.toFixed(1)}s — spin it!`;
      if (this.spinHit(this.p)) { this.damage(); this.stunT = 0; this.vuln = false; if (this.hp <= 0) return this.defeat();
        this.ctx.say(`Hit! ${this.hp} left — it copies you faster now.`, 2400); this.trail = []; this.home(); }
    } else {
      this.tip = 'It walks where you were a moment ago. Step on a plate to arm it, then lead Spoof across.';
      const want = this.trail.find(e => e.t >= this.clock - this.delay)?.p ?? this.pp;
      this.moveToward(this.p, want, 9, dt, 0);
      for (const pl of this.plates) if (pl.armed > 0 && this.p.distanceTo(pl.p) < (PHONE ? 1.8 : 1.55)) { pl.armed = 0; this.stunT = PHONE ? 3.3 : 3.0; /* M8c: a little more time to reach it */ this.ctx.sfx('shield'); this.ctx.say('Spoof stepped on an armed plate — stunned!', 2000); break; }
      if (this.p.distanceTo(this.pp) < 1.4) this.ctx.hurt(this.p, 'Spoof caught up with you!');
      if (this.hp < this.max && this.boltT > 4.5) { this.boltT = 0; this.bolt(this.p, 7); }
      this.deflect(this.p, 'Your reflection dodges. Stun it on an armed plate first.');
    }
    this.place(this.vuln ? 0.15 * Math.abs(Math.sin(this.t * 8)) : 0);
    if (this.vuln) this.rig.g.rotateY(dt * 4);
  }
  state() { return { ...super.state(), armed: this.plates.filter(p => p.armed > 0).length, stunT: +this.stunT.toFixed(2), delay: this.delay }; }
}


// ======================= M4: the Act II world bosses and the Act III lieutenants =======================
const mesh = (g: THREE.BufferGeometry, m: THREE.Material, x = 0, y = 0, z = 0) => { const o = new THREE.Mesh(g, m); o.position.set(x, y, z); return o; };
/** a tangent frame on the surface at p (normal n): two unit vectors spanning the ground plane */
const frame = (n: THREE.Vector3) => { const a = Math.abs(n.y) < 0.9 ? new V(0, 1, 0) : new V(1, 0, 0); const u = new V().crossVectors(n, a).normalize(); return { u, w: new V().crossVectors(n, u) }; };

// ---------------- Act II · Waystone Belt: the Cairnbreaker (stones orbit its rim; knock them off, then hit its crown from above) ----------------
interface Orbiter { m: THREE.Mesh; a: number; down: boolean; hit: number }
export class Cairnbreaker extends Boss {
  readonly title = 'The Cairnbreaker';
  stones: Orbiter[] = []; slamT = 0; openT = 0;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.BoxGeometry(1.7, 3.0, 1.1), B(0x5a5248), 0, 1.5, 0));
    body.add(mesh(new THREE.BoxGeometry(1.76, 0.18, 1.16), B(0xff2bd6), 0, 2.1, 0));
    body.add(mesh(new THREE.BoxGeometry(0.5, 0.14, 0.05), B(0x2bf0ff), 0, 2.55, 0.57));
    const crown = mesh(new THREE.OctahedronGeometry(0.55), B(0x7fe3ff), 0, 3.5, 0); body.add(crown); body.add(cairnDeco());
    return { g, parts: { body, crown } }; }
  init() { super.init(); for (let k = 0; k < 3; k++) { const m = mesh(new THREE.DodecahedronGeometry(0.6, 0), B(k === 1 ? 0x6a6252 : 0x7a7062)); this.ctx.wg.add(m); this.stones.push({ m, a: k * 2.09, down: false, hit: -1 }); } return this; }
  reset() { super.reset(); this.slamT = 0; this.openT = 0; for (const s of this.stones) { s.down = false; s.m.visible = true; } }
  defeat() { super.defeat(); for (const s of this.stones) this.ctx.wg.remove(s.m); this.stones = []; }
  get crownP() { return this.p.clone().addScaledVector(this.n, 3.5); }
  tick(dt: number) {
    const pl = this.ctx.player; const { u, w } = frame(this.n); this.slamT += dt;
    this.rig.parts.crown.rotation.y += dt * 2;
    for (const s of this.stones) { s.a += dt * (1.4 + (this.max - this.hp) * 0.3); s.m.position.copy(this.p).addScaledVector(u, Math.cos(s.a) * 2.7).addScaledVector(w, Math.sin(s.a) * 2.7).addScaledVector(this.n, 1.3); s.m.rotation.x += dt * 3;
      if (!s.down && pl.spin > 0 && pl.spinId !== s.hit && s.m.position.distanceTo(pl.p) < 2.4) { s.hit = pl.spinId; s.down = true; s.m.visible = false; this.ctx.sfx('hack'); const left = this.stones.filter(x => !x.down).length; this.ctx.say(left ? `A cairn stone flies off! ${left} left.` : 'Its rim is bare — get above its crown and spin!', 2200); } }
    const open = this.stones.every(s => s.down); this.vuln = open;
    if (open) { this.openT += dt; this.tip = `Crown open ${Math.max(0, 7 - this.openT).toFixed(1)}s — jump or flutter above it, then spin!`;
      const above = this.height() > 0.9 || this.dashHit(this.crownP, 3.2);
      if (above && (this.spinHit(this.crownP, 3.3) || pl.dashT > 0)) { this.damage(); this.openT = 0; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Crown cracked! ${this.hp} left — it rebuilds its rim.`, 2400); for (const s of this.stones) { s.down = false; s.m.visible = true; } }
      else if (this.openT > 7) { this.openT = 0; for (const s of this.stones) { s.down = false; s.m.visible = true; } this.ctx.say('The stones fly back to its rim.', 1800); }
    } else {
      this.tip = 'Spin the orbiting stones off its rim. Jump its slam ripples.';
      this.moveToward(this.p, this.pp, 2.2 + (this.max - this.hp) * 0.6, dt, 0);
      if (this.slamT > 5.5 - (this.max - this.hp) * 0.8) { this.slamT = 0; this.ring(this.p.clone(), 6 + (this.max - this.hp) * 1.5); this.ctx.sfx('purge'); }
      if (this.p.distanceTo(this.pp) < 1.6 && this.height() < 1.2) this.ctx.hurt(this.p, 'The Cairnbreaker shoulders you aside!');
      this.deflect(this.p, 'Solid stone. Knock the orbiting stones off first.');
    }
    this.place(0);
  }
  state() { return { ...super.state(), stonesUp: this.stones.filter(s => !s.down).length, open: this.vuln }; }
}

// ---------------- Act II · Mossmere: the Kiribako Mimic (hides among crates; bait its lunge, then spin it while it is stuck) ----------------
export class KiribakoMimic extends Boss {
  readonly title = 'The Kiribako Mimic';
  crates: { m: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3 }[] = []; at = 0; lungeDir = new V(); revealT = 0; hideT = 0;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), B(0x8a6a44), 0, 0.6, 0));
    const lid = mesh(new THREE.BoxGeometry(1.6, 0.25, 1.6), B(0x6a5034), 0, 1.3, 0); lid.add(mimicLidDeco()); body.add(lid);
    for (let k = 0; k < 5; k++) body.add(mesh(new THREE.ConeGeometry(0.1, 0.25, 4), B(0xfff4e0), -0.6 + k * 0.3, 1.08, 0.72)).rotation.x = Math.PI;
    const eye = mesh(new THREE.SphereGeometry(0.16, 8, 6), B(0xff2bd6), 0, 1.0, 0.76); body.add(eye); body.add(mimicDeco());
    return { g, parts: { body, lid, eye } }; }
  init() { super.init(); for (const d of [[1, 0.35, 0], [-1, 0.35, 0], [0, 0.35, 1], [0, 0.35, -1]] as [number, number, number][]) { const s = this.pl.spot({ dir: d }); const m = mesh(new THREE.BoxGeometry(1.5, 1.2, 1.5), B(0x8a6a44)); m.position.copy(s.p).addScaledVector(s.n, 0.6); m.quaternion.setFromUnitVectors(Y, s.n); this.ctx.wg.add(m); this.crates.push({ m, p: s.p.clone(), n: s.n.clone() }); }
    this.hideAt(0); return this; }
  hideAt(i: number) { this.at = i; this.crates.forEach((c, k) => c.m.visible = k !== i); this.p.copy(this.crates[i].p); this.st = 'hide'; this.t = 0; }
  reset() { super.reset(); this.hideAt(0); }
  defeat() { super.defeat(); for (const c of this.crates) this.ctx.wg.remove(c.m); this.crates = []; }
  decode(pos: THREE.Vector3, r: number) { if (this.st === 'hide' && pos.distanceTo(this.p) < r + 6) { this.revealT = 4; return 'Decode shows the glitching crate!'; } return null; }
  tick(dt: number) {
    this.revealT = Math.max(0, this.revealT - dt); const P = this.rig.parts;
    (P.eye as THREE.Mesh).visible = this.st !== 'hide' || this.revealT > 0 || Math.sin(this.t * 9) > 0.92;
    if (this.st === 'hide') { this.tip = 'One crate is the Mimic. Get close to bait it (Decode shows which).'; this.vuln = false; P.lid.position.y = 1.3;
      this.rig.g.rotation.z = this.revealT > 0 ? Math.sin(this.t * 40) * 0.05 : 0;
      if (this.p.distanceTo(this.pp) < 4.6 && this.t > 0.8) { this.st = 'tele'; this.t = 0; this.ctx.sfx('blip'); }
      else if (this.t > 7) this.hideAt((this.at + 1 + Math.floor(this.t) % 3) % this.crates.length);
      this.deflect(this.p, 'Just a crate…? Wait for it to show itself.');
    } else if (this.st === 'tele') { this.tip = 'It opens its lid — sidestep the lunge!'; P.lid.position.y = 1.3 + Math.abs(Math.sin(this.t * 20)) * 0.4;
      if (this.t > 0.6) { this.st = 'lunge'; this.t = 0; this.lungeDir.copy(this.pp).sub(this.p); this.lungeDir.addScaledVector(this.n, -this.lungeDir.dot(this.n)).normalize(); }
    } else if (this.st === 'lunge') { const tg = this.p.clone().addScaledVector(this.lungeDir, 3); this.moveToward(this.p, tg, 13, dt, 0);
      if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'CHOMP! The Mimic bit you!');
      if (this.t > 0.6) { this.st = 'stuck'; this.t = 0; this.ctx.sfx('shield'); this.ctx.say('It bit the moss and its lid is stuck — spin it!', 2000); }
    } else if (this.st === 'stuck') { this.vuln = true; this.tip = `STUCK ${Math.max(0, 2.8 - this.t).toFixed(1)}s — spin it!`; P.lid.position.y = 1.7;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Got it! ${this.hp} left — it hides again.`, 2200); this.hideAt((this.at + 2) % this.crates.length); }
      else if (this.t > 2.8) { this.vuln = false; this.hideAt((this.at + 1) % this.crates.length); }
    }
    this.place(this.st === 'stuck' ? 0.1 * Math.abs(Math.sin(this.t * 10)) : 0);
  }
  state() { return { ...super.state(), at: this.at, revealed: this.revealT > 0 }; }
}

// ---------------- Act II · Windsong Terraces: the Windbreaker (an aerial kite-ray; spin it when it banks low) ----------------
export class Windbreaker extends Boss {
  readonly title = 'The Windbreaker';
  a = 0; h = 6.5; boltT = 0; bankT = 0; centre = new V();
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const wing = mesh(new THREE.ConeGeometry(2.2, 0.35, 4), B(0x3a2a4a), 0, 0.5, 0); wing.scale.set(1.3, 1, 0.75); wing.rotation.y = Math.PI / 4; body.add(wing);
    body.add(mesh(new THREE.BoxGeometry(3.4, 0.08, 0.12), B(0xff2bd6), 0, 0.72, 0));
    const tail = mesh(new THREE.ConeGeometry(0.12, 2.6, 4), B(0x2a1a3a), 0, 0.5, -2.1); tail.rotation.x = -Math.PI / 2; body.add(tail);
    body.add(mesh(new THREE.SphereGeometry(0.22, 8, 6), B(0x2bf0ff), 0, 0.8, 0.9)); body.add(windDeco());
    return { g, parts: { body, tail } }; }
  init() { super.init(); this.centre.copy(this.pl.spot({ dir: [0, 1, 0] }).p); return this; }
  reset() { super.reset(); this.a = 0; this.h = 6.5; this.boltT = 0; this.bankT = 0; }
  tick(dt: number) {
    this.bankT += dt; this.boltT += dt; const { u, w } = frame(new V(0, 1, 0));
    const period = 7 - (this.max - this.hp) * 0.6, bank = this.bankT > period;
    this.h += ((bank ? 1.7 : 6.5) - this.h) * Math.min(1, dt * (bank ? 3 : 1.5)); this.vuln = bank && this.h < 2.6;
    this.a += dt * (bank ? 0.55 : 0.8 + (this.max - this.hp) * 0.15);
    this.p.copy(this.centre).addScaledVector(u, Math.cos(this.a) * 6.5).addScaledVector(w, Math.sin(this.a) * 6.5);
    this.n.copy(this.surf(this.p, this.h)); this.rig.g.position.copy(this.p);
    const fwd = new V().addScaledVector(u, -Math.sin(this.a)).addScaledVector(w, Math.cos(this.a)); this.faceTo(this.rig.g, this.n, this.p.clone().add(fwd)); this.rig.g.rotateZ(bank ? -0.5 : -0.2);
    if (bank) { this.tip = 'It banks low — jump and spin it!';
      if (this.spinHit(this.p, 3.4) || this.dashHit(this.p, 3.4)) { this.damage(); this.bankT = 0; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Hit! ${this.hp} left — it climbs back into the wind.`, 2200); }
      if (this.bankT > period + 2.8) this.bankT = 0;
    } else { this.tip = 'It circles high. Dodge its bolts and wait for it to bank (ride the updrafts to reach it).';
      if (this.boltT > 2.2) { this.boltT = 0; this.bolt(this.p, 7 + (this.max - this.hp)); } }
    if (!this.vuln) this.deflect(this.p, 'The wind carries it away from your spin. Wait for it to bank.');
  }
  state() { return { ...super.state(), h: +this.h.toFixed(2), banking: this.bankT > 7 - (this.max - this.hp) * 0.6 }; }
}

// ---------------- Act II · Seven Reeds: the Ronin Echo (a hacked copy of Sensei; it parries any attack you repeat) ----------------
export class RoninEcho extends Boss {
  readonly title = 'The Ronin Echo';
  lastKind = ''; side = 1; boltT = 0; spinA = 0;
  build() { const s = buildSensei(); const g = new THREE.Group(); s.root.scale.setScalar(2.1 / 7.32 * 1.05); g.add(s.root);
    s.root.traverse(o => { const m = o as THREE.Mesh; const mt = m.material as THREE.MeshBasicMaterial | undefined; if (!mt || !(mt as any).color) return; const c = (mt as any).clone(); c.color.lerp(new THREE.Color(0x6a4aff), 0.5); m.material = c; });
    g.add(roninDeco());
    return { g, parts: { body: s.root } }; }
  reset() { super.reset(); this.lastKind = ''; this.boltT = 0; }
  hitBy(kind: string) {
    if (kind === this.lastKind) { this.ctx.sfx('shield'); this.ctx.say(`The Echo parries — it has seen that ${kind === 'spin' ? 'spin' : kind === 'dash' ? 'dash' : 'trick'}. Vary your kata!`, 2600); this.st = 'stance'; this.t = 0; this.vuln = false; return; }
    this.lastKind = kind; this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat();
    this.ctx.say(`Hit! ${this.hp} left. It will parry a ${kind} next time.`, 2600); this.st = 'stance'; this.t = 0;
  }
  returned() { super.returned(); if (this.st !== 'dead') this.hitBy('parry'); }
  tick(dt: number) {
    this.boltT += dt; this.spinA *= Math.exp(-dt * 4); this.rig.parts.body.rotation.y = this.spinA;
    if (this.st === 'idle') { this.st = 'stance'; this.t = 0; }
    if (this.st === 'stance') { this.tip = 'Spin, Bushido Dash, or Parry its pulse — it parries whatever you just used.'; this.vuln = false;
      const { u, w } = frame(this.n); const off = this.p.clone().sub(this.pp); off.addScaledVector(this.n, -off.dot(this.n));
      const want = this.pp.clone().addScaledVector(off.lengthSq() > 1e-3 ? off.normalize() : u, 5.5).addScaledVector(off.clone().cross(this.n).normalize(), this.side * 2); this.moveToward(this.p, want, 5, dt, 0); void w;
      if (this.boltT > 3.2 && this.t > 0.8) { this.boltT = 0; this.bolt(this.p, 6.5); this.spinA = 6; }
      if (this.t > 2.2) { this.st = 'dash'; this.t = 0; this.side = -this.side; }
    } else if (this.st === 'dash') { this.tip = 'It dashes — jump over or sidestep!'; this.moveToward(this.p, this.pp, 15, dt, 0);
      if (this.p.distanceTo(this.pp) < 1.3) { this.ctx.hurt(this.p, 'The Echo’s dash strikes you!'); this.st = 'recover'; this.t = 0; }
      if (this.t > 0.45) { this.st = 'recover'; this.t = 0; }
    } else if (this.st === 'recover') { this.vuln = true; this.tip = `Open ${Math.max(0, 1.8 - this.t).toFixed(1)}s — strike with a different kata than last time!`;
      if (this.dashHit(this.p)) this.hitBy('dash'); else if (this.spinHit(this.p)) this.hitBy('spin');
      else if (this.t > 1.8) { this.st = 'stance'; this.t = 0; this.vuln = false; }
    }
    if (!this.vuln) this.deflect(this.p, 'It turns your spin aside. Strike while it recovers from its dash.');
    this.place(0);
  }
  state() { return { ...super.state(), lastKind: this.lastKind }; }
}

// ---------------- Act III · Toll Road: the Tollkeeper (Shadower's lieutenant; only its own bolts, parried back, break its lock) ----------------
export class Tollkeeper extends Boss {
  readonly title = 'The Tollkeeper';
  volleyT = 0; markT = 0; shots = 0;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.BoxGeometry(1.8, 2.2, 1.4), B(0x3a3a48), 0, 1.1, 0));
    body.add(mesh(new THREE.BoxGeometry(1.0, 0.6, 0.08), B(0xff6a2a), 0, 1.7, 0.72));
    const arm = mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), B(0xffd23a), 1.4, 1.9, 0); body.add(arm);
    for (const sx of [-0.6, 0.6]) body.add(mesh(new THREE.CylinderGeometry(0.22, 0.22, 0.3, 8), B(0x1a1a22), sx, 0.15, 0.5)).rotation.z = Math.PI / 2;
    body.add(mesh(new THREE.OctahedronGeometry(0.3), B(0xff2bd6), 0, 2.55, 0)); body.add(tollkeeperDeco());
    return { g, parts: { body, arm } }; }
  init() { super.init(); this.tag = 'LIEUTENANT'; return this; }
  reset() { super.reset(); this.volleyT = 0; this.markT = 0; this.shots = 0; }
  bolt(from: THREE.Vector3, speed: number) { super.bolt(from, speed); const b = this.bolts[this.bolts.length - 1]; (b.m.material as THREE.MeshBasicMaterial).color.setHex(0xffc23a); b.m.scale.setScalar(1.35); b.life = 5; }
  returned() { super.returned(); if (this.st === 'dead') return; this.damage(); if (this.hp <= 0) return this.defeat(); this.ctx.say(`Toll returned! The lock cracks — ${this.hp} left.`, 2400); }
  tick(dt: number) {
    this.volleyT += dt; this.markT += dt; this.rig.parts.arm.rotation.z = Math.sin(this.t * 3) * 0.4;
    this.tip = 'Its armor is toll-proof. Spin just as a gold toll bolt reaches you to Parry it back!';
    this.moveToward(this.p, this.pp, 1.6, dt, 0);
    if (this.volleyT > 2.6 - (this.max - this.hp) * 0.3) { this.volleyT = 0; this.bolt(this.p, 5.5 + (this.max - this.hp) * 0.6); this.shots++; }
    if (this.markT > 4.5) { this.markT = 0; this.mark(this.pp, 'Toll blast!'); }
    if (this.p.distanceTo(this.pp) < 1.7) this.ctx.hurt(this.p, 'The toll arm swats you!');
    this.deflect(this.p, 'CLANK. Toll-proof armor — parry a gold bolt back instead.');
    this.vuln = this.bolts.some(b => b.ret); this.place(0);
  }
  state() { return { ...super.state(), shots: this.shots, parries: this.parries }; }
}

// ---------------- Act III · Rootwalker Heart: Rootkit (hijacked the nerves; spin the lit nerve to root it, then spin it) ----------------
export class Rootkit extends Boss {
  readonly title = 'Rootkit';
  nerves: { m: THREE.Mesh; p: THREE.Vector3; hit: number }[] = []; lit = 0; rootT = 0; markT = 0; boltT = 0;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.IcosahedronGeometry(0.9, 0), B(0x2a1a12), 0, 1.0, 0));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const t = mesh(new THREE.ConeGeometry(0.16, 1.6, 4), B(k % 2 ? 0x4a2a1a : 0xff2bd6), Math.cos(a) * 0.9, 0.6, Math.sin(a) * 0.9); t.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); body.add(t); }
    body.add(mesh(new THREE.BoxGeometry(0.7, 0.1, 0.05), B(0x2bf0ff), 0, 1.25, 0.86)); body.add(rootkitDeco());
    return { g, parts: { body } }; }
  init() { super.init(); this.tag = 'LIEUTENANT';
    for (const d of [[1, 0.25, 0], [-0.5, 0.25, 0.86], [-0.5, 0.25, -0.86]] as [number, number, number][]) { const s = this.pl.spot({ dir: d }); const m = mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 6), B(0x5a3a2a)); m.position.copy(s.p).addScaledVector(s.n, 0.7); m.quaternion.setFromUnitVectors(Y, s.n); this.ctx.wg.add(m); this.nerves.push({ m, p: s.p.clone(), hit: -1 }); }
    this.paintNerves(); return this; }
  paintNerves() { this.nerves.forEach((nv, k) => (nv.m.material as THREE.MeshBasicMaterial).color.setHex(k === this.lit && this.rootT <= 0 ? 0x7fffd0 : 0x5a3a2a)); }
  reset() { super.reset(); this.lit = 0; this.rootT = 0; this.markT = 0; this.boltT = 0; this.paintNerves(); }
  defeat() { super.defeat(); for (const nv of this.nerves) this.ctx.wg.remove(nv.m); this.nerves = []; }
  tick(dt: number) {
    const pl = this.ctx.player; this.markT += dt; this.boltT += dt; this.rootT = Math.max(0, this.rootT - dt); this.rig.parts.body.rotation.y += dt * (this.rootT > 0 ? 0.4 : 2.5);
    const nv = this.nerves[this.lit];
    if (nv && this.rootT <= 0 && pl.spin > 0 && pl.spinId !== nv.hit && nv.p.distanceTo(pl.p) < 2.6) { nv.hit = pl.spinId; this.rootT = 3.8; this.ctx.sfx('restore'); this.ctx.say('The nerve is yours — Rootkit is rooted in place. Spin it!', 2400); this.paintNerves(); }
    this.vuln = this.rootT > 0;
    if (this.vuln) { this.tip = `ROOTED ${this.rootT.toFixed(1)}s — spin Rootkit!`;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.rootT = 0; this.lit = (this.lit + 1) % this.nerves.length; this.paintNerves(); if (this.hp <= 0) return this.defeat(); this.ctx.say(`Rootkit loses its grip! ${this.hp} left — another nerve lights up.`, 2600); }
      if (this.rootT <= 0) this.paintNerves();
    } else { this.tip = 'Spin the glowing nerve to take it back (tether across the Heart if you are far).';
      this.moveToward(this.p, this.pp, 2.4 + (this.max - this.hp) * 0.5, dt, 0);
      if (this.markT > 2.6) { this.markT = 0; this.mark(this.pp, 'Root snare!'); }
      if (this.hp < this.max && this.boltT > 3.5) { this.boltT = 0; this.bolt(this.p, 7); }
      if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'Root tendrils lash you!');
      this.deflect(this.p, 'The tendrils shield it. Take back the glowing nerve first.'); }
    this.place(this.vuln ? 0.1 * Math.abs(Math.sin(this.t * 9)) : 0);
  }
  state() { return { ...super.state(), lit: this.lit, rooted: this.rootT > 0 }; }
}

// ======================= M5: the Act III world bosses and the Act IV bosses =======================
const PHASE_NAMES = ['dawn', 'noon', 'dusk'];
/** a glowing mark on a body's surface (pits, spiral marks, star posts) */
const surfMark = (pl: Planet, dir: [number, number, number], col: number, wg: THREE.Group, r = 1.3) => {
  const s = pl.spot({ dir }); const m = new THREE.Mesh(new THREE.RingGeometry(r * 0.7, r, 24), B(col, { side: THREE.DoubleSide, transparent: true, opacity: 0.7, forceSinglePass: true }));
  m.position.copy(s.p).addScaledVector(s.n, 0.1); m.quaternion.setFromUnitVectors(new V(0, 0, 1), s.n); wg.add(m); return { m, p: s.p.clone(), n: s.n.clone() };
};

// ---------------- Act III · Silverfog Peaks: the Rimewyrm (Decode cracks its frost plates, then spin the head) ----------------
export class Rimewyrm extends Boss {
  readonly title = 'The Rimewyrm';
  a = Math.PI; exposeT = 0; boltT = 0; segs: THREE.Mesh[] = [];
  build() { const g = new THREE.Group(), head = new THREE.Group(); g.add(head);
    head.add(mesh(new THREE.ConeGeometry(0.9, 2.2, 6), B(0xcfe8ff), 0, 1.0, 0.4)).rotation.x = Math.PI / 2;
    for (const sx of [-0.35, 0.35]) head.add(mesh(new THREE.OctahedronGeometry(0.16), B(0xff2bd6), sx, 1.35, 1.1));
    head.add(mesh(new THREE.TorusGeometry(0.7, 0.08, 4, 12), B(0x7fe3ff), 0, 1.0, -0.4)); head.add(rimeHeadDeco()); /* M8c5 */
    return { g, parts: { head } }; }
  init() { super.init(); this.tag = 'WORLD BOSS';
    for (let k = 0; k < 6; k++) { const m = mesh(new THREE.IcosahedronGeometry(0.85 - k * 0.08, 0), B(k % 2 ? 0xa8d0f0 : 0x7fe3ff)); m.add(rimeSegDeco(0.85 - k * 0.08)); this.ctx.wg.add(m); this.segs.push(m); }
    this.layBody(); return this; }
  ringAngle(p: THREE.Vector3) { return Math.atan2(p.z - this.pl.c.z, p.x - this.pl.c.x); }
  at(a: number, lift: number, out: THREE.Vector3) { const s = this.pl.spot({ a, b: Math.PI / 2 }); out.copy(s.p).addScaledVector(s.n, lift); return s.n; }
  layBody() { const nn = new V(); this.segs.forEach((m, k) => { const n = this.at(this.a - (k + 1) * 0.16, 0.7, m.position); nn.copy(n); m.quaternion.setFromUnitVectors(Y, nn); /* M8c5: fins stand up off the ground */ (m.material as THREE.MeshBasicMaterial).color.setHex(this.exposeT > 0 ? (k % 2 ? 0x3a6a8a : 0x2a4a6a) : (k % 2 ? 0xa8d0f0 : 0x7fe3ff)); }); }
  idleAnim(dt: number) { super.idleAnim(dt); if (this.segs.length) this.layBody(); if (this.rig?.parts?.head) this.rig.parts.head.rotation.z = Math.sin(this.idleT * 2.6) * 0.08; }
  home() { const s = this.pl.spot({ a: this.a, b: Math.PI / 2 }); this.p.copy(s.p); this.n.copy(s.n); if (this.rig) { this.rig.g.position.copy(this.p); } }
  reset() { super.reset(); this.a = Math.PI; this.exposeT = 0; this.boltT = 0; this.layBody(); }
  defeat() { super.defeat(); for (const m of this.segs) this.ctx.wg.remove(m); this.segs = []; }
  decode(pos: THREE.Vector3, r: number) { if (pos.distanceTo(this.p) > r && !this.segs.some(m => m.position.distanceTo(pos) < r)) return null; this.exposeT = 5; this.layBody(); return 'Frost plates cracked — spin the Rimewyrm’s head!'; }
  tick(dt: number) {
    this.exposeT = Math.max(0, this.exposeT - dt); this.boltT += dt; this.vuln = this.exposeT > 0;
    const pa = this.ringAngle(this.pp); let da = Math.atan2(Math.sin(pa - this.a), Math.cos(pa - this.a));
    const w = (this.vuln ? 0.18 : 0.42 + (this.max - this.hp) * 0.1); this.a += Math.sign(da) * Math.min(Math.abs(da), w * dt);
    this.n.copy(this.at(this.a, 0, this.p)); this.rig.g.position.copy(this.p); const ahead = this.at(this.a + Math.sign(da || 1) * 0.2, 0, tmp.clone()); this.faceTo(this.rig.g, this.n, ahead);
    this.rig.parts.head.position.y = Math.sin(this.t * 4) * 0.15; this.layBody();
    if (this.vuln) { this.tip = `PLATES CRACKED ${this.exposeT.toFixed(1)}s — spin its head!`;
      if (this.spinHit(this.p, 3.4) || this.dashHit(this.p)) { this.damage(); this.exposeT = 0; this.layBody(); if (this.hp <= 0) return this.defeat(); this.ctx.say(`The Rimewyrm recoils! ${this.hp} left — its frost grows back.`, 2400); } }
    else { this.tip = 'Its frost plates shrug off spins. Pulse Decode (F) near it to crack them.';
      if (this.p.distanceTo(this.pp) < 1.8) this.ctx.hurt(this.p, 'The Rimewyrm bites!');
      if (this.hp < this.max && this.boltT > 3) { this.boltT = 0; this.bolt(this.p, 6); }
      this.deflect(this.p, 'The frost plates turn your spin. Decode first.'); }
  }
  state() { return { ...super.state(), exposed: this.exposeT > 0, a: this.a }; }
}

// ---------------- Act III · Dawnwalk Bowl: the Dune Scarab Queen (she surfaces under the pit of the hour you set) ----------------
export class ScarabQueen extends Boss {
  readonly title = 'The Dune Scarab Queen';
  want = 2; outT = 0; riseT = 0; markT = 0; pits: { m: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3 }[] = [];
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const shell = mesh(new THREE.SphereGeometry(1.2, 14, 10), B(0x6a4a1a), 0, 0.8, 0); shell.scale.set(1, 0.6, 1.4); body.add(shell);
    body.add(mesh(new THREE.BoxGeometry(0.08, 0.5, 2.6), B(0xffc860), 0, 1.45, 0));
    for (const sx of [-1, 1]) for (const z of [-0.6, 0, 0.6]) body.add(mesh(new THREE.BoxGeometry(0.9, 0.1, 0.12), B(0x3a2a0a), sx * 1.1, 0.4, z)).rotation.z = sx * 0.5;
    body.add(mesh(new THREE.OctahedronGeometry(0.28), B(0xff2bd6), 0, 1.0, 1.55)); body.add(scarabDeco());
    return { g, parts: { body } }; }
  init() { super.init(); this.tag = 'WORLD BOSS'; const cols = [0xffa8c8, 0xfff4c0, 0xff8a4a];
    ([[1, 0.3, 0.2], [-0.6, 0.35, 0.75], [-0.4, 0.3, -0.85]] as [number, number, number][]).forEach((dv, k) => this.pits.push(surfMark(this.pl, dv, cols[k], this.ctx.wg, 1.6)));
    this.pickWant(); return this; }
  pickWant() { const s = this.ctx.sun?.() ?? 0; this.want = (s + 1 + (this.hp % 2)) % 3; this.pits.forEach((pt, k) => (pt.m.material as THREE.MeshBasicMaterial).opacity = k === this.want ? 0.95 : 0.35); }
  reset() { super.reset(); this.outT = 0; this.riseT = 0; this.markT = 0; this.pickWant(); }
  defeat() { super.defeat(); for (const pt of this.pits) this.ctx.wg.remove(pt.m); this.pits = []; }
  tick(dt: number) {
    const sun = this.ctx.sun?.() ?? 0; this.rig.parts.body.rotation.y += dt * (this.outT > 0 ? 0.6 : 3);
    if (this.outT > 0) { this.outT -= dt; this.vuln = true; this.tip = `SHE IS OUT ${this.outT.toFixed(1)}s — spin her out of the pit!`;
      if (this.spinHit(this.p, 3.4) || this.dashHit(this.p)) { this.damage(); this.outT = 0; this.vuln = false; if (this.hp <= 0) return this.defeat(); this.pickWant(); this.ctx.say(`The Queen dives back under! ${this.hp} left. She waits under the ${PHASE_NAMES[this.want]} pit now.`, 3200); }
      else if (this.outT <= 0) { this.vuln = false; this.pickWant(); this.ctx.say(`She burrows again — under the ${PHASE_NAMES[this.want]} pit.`, 2600); }
      this.place(0); return; }
    this.vuln = false;
    if (this.riseT > 0) { this.riseT -= dt; this.tip = 'The sand trembles…'; if (this.riseT <= 0) { this.p.copy(this.pits[this.want].p); this.outT = 3.6; this.ctx.sfx('purge'); } this.place(-0.6 + (0.8 - this.riseT)); return; }
    this.tip = `She waits under the ${PHASE_NAMES[this.want]} pit. Spin the little sundial until it is ${PHASE_NAMES[this.want]}.`;
    if (sun === this.want) { this.riseT = 0.8; return; }
    this.markT += dt; if (this.markT > 2.4) { this.markT = 0; this.mark(this.pp, 'Sunburst trap!'); }
    this.moveToward(this.p, this.pp, 2.6, dt, 0); if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'Sand bursts under you!');
    this.place(-1.3);
  }
  state() { return { ...super.state(), want: this.want, out: this.outT > 0 }; }
}

// ---------------- Act III · Patience Vault: the Combination Cube (stand still so the lock turns slowly; spin its gold core) ----------------
export class ComboCube extends Boss {
  readonly title = 'The Combination Cube';
  turnT = 0; face = 0; coreT = 0; boltT = 0; turns = 0;
  build() { const g = new THREE.Group(), cube = new THREE.Group(); g.add(cube); cube.position.y = 2.2;
    cube.add(mesh(new THREE.BoxGeometry(2.4, 2.4, 2.4), B(0x2a6a4a)));
    const core = mesh(new THREE.BoxGeometry(1.2, 1.2, 0.1), B(0xffd86b), 0, 0, 1.25); core.name = 'core'; cube.add(core);
    for (let k = 0; k < 4; k++) { const dial = mesh(new THREE.TorusGeometry(0.45, 0.07, 4, 12), B(0x7fe3a8)); const a = k * Math.PI / 2; dial.position.set(Math.sin(a) * 1.25, 0, Math.cos(a) * 1.25); dial.rotation.y = a; if (k) cube.add(dial); } cube.add(cubeDeco());
    return { g, parts: { cube, core } }; }
  init() { super.init(); this.tag = 'WORLD BOSS'; return this; }
  reset() { super.reset(); this.turnT = 0; this.face = 0; this.coreT = 0; this.boltT = 0; this.turns = 0; }
  tick(dt: number) {
    const per = 0.75 - (this.max - this.hp) * 0.1; this.turnT += dt; this.boltT += dt; this.coreT = Math.max(0, this.coreT - dt);
    if (this.turnT > per) { this.turnT = 0; this.turns++; this.face = (this.turns % 4 === 0) ? 0 : 1 + (this.turns % 3); if (this.face === 0) this.coreT = 0.4; }
    /* face 0 shows the gold core toward the court's arena side; the cube's yaw eases toward the current face */
    const cube = this.rig.parts.cube; const goal = this.face * Math.PI / 2; cube.rotation.y += Math.atan2(Math.sin(goal - cube.rotation.y), Math.cos(goal - cube.rotation.y)) * Math.min(1, dt * 14); cube.rotation.x = Math.sin(this.t * 2) * 0.1;
    this.vuln = this.coreT > 0;
    if (this.vuln) { this.tip = 'THE CORE FACES YOU — spin!';
      if (this.spinHit(this.p, 3.8) || this.dashHit(this.p, 3.4)) { this.damage(); this.coreT = 0; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Combination ${this.max - this.hp} of ${this.max} cracked! The lock turns faster.`, 2600); } }
    else { this.tip = 'Too fast to read. Stand still: the Stillness Field slows the lock. Spin when its gold core faces you.';
      this.deflect(this.p, 'The lock spins your spin aside. Wait for the gold core.');
      if (this.boltT > 3.2) { this.boltT = 0; this.bolt(this.p, 5); } }
    this.moveToward(this.p, this.pp, 0.8, dt, 0); this.place(0);
  }
  state() { return { ...super.state(), core: this.coreT > 0, turns: this.turns }; }
}

// ---------------- Act IV · Forge of Echoes: the Echo Smith (Warden, Sentinel, then Forge Warden attacks; the last needs you and your echo) ----------------
export class EchoSmith extends Boss {
  readonly title = 'The Echo Smith';
  sub = 'chase'; shieldT = 0; boltT = 0; clock = 0; pHit = -9; eHit = -9;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.CylinderGeometry(0.9, 1.2, 1.8, 8), B(0x3a2a24), 0, 0.9, 0));
    const ham = mesh(new THREE.BoxGeometry(0.5, 0.5, 1.2), B(0xffa04a), 1.0, 1.9, 0); body.add(ham);
    body.add(mesh(new THREE.SphereGeometry(0.42, 10, 8), B(0x7fb8ff, { transparent: true, opacity: 0.8 }), 0, 2.1, 0));
    const eye = mesh(new THREE.SphereGeometry(0.2, 8, 6), B(0xff2bd6), 0, 2.15, 0.38); body.add(eye);
    const shield = mesh(new THREE.IcosahedronGeometry(1.7, 0), new THREE.MeshBasicMaterial({ color: 0x7fb8ff, wireframe: true })); shield.position.y = 1.1; shield.visible = false; body.add(shield); body.add(smithDeco()); /* M8c5 */
    return { g, parts: { body, ham, eye, shield } }; }
  init() { super.init(); this.tag = 'WORLD BOSS'; return this; }
  reset() { super.reset(); this.sub = 'chase'; this.shieldT = 0; this.boltT = 0; this.pHit = this.eHit = -9; }
  get stage() { return this.max - this.hp; } // 0 Warden, 1 Sentinel, 2 Forge Warden
  decode(pos: THREE.Vector3, r: number) { if (this.stage !== 1 || pos.distanceTo(this.p) > r) return null; this.shieldT = 6; return 'Echo shield down — spin the Smith!'; }
  echoSpin(at: THREE.Vector3) { if (at.distanceTo(this.p) < 3.6) { this.eHit = this.clock; this.ctx.sfx('hit'); } }
  hit() { this.damage(); this.vuln = false; this.sub = 'chase'; this.t = 0; if (this.hp <= 0) return this.defeat();
    this.ctx.say(this.hp === 2 ? 'It remembers another fight — a hex shield. Decode (F), then spin!' : 'The Forge Warden’s eye opens. Be still. Then strike with your echo, together.', 3600); }
  tick(dt: number) {
    this.clock += dt; this.boltT += dt; this.shieldT = Math.max(0, this.shieldT - dt); const P = this.rig.parts; P.ham.rotation.z = Math.sin(this.t * 6) * 0.6;
    let lift = 0; const st = this.stage;
    if (st === 0) { // Ripple Warden: chase, rise, ripple (jump it), dizzy
      if (this.sub === 'chase') { this.tip = 'An echo of the Ripple Warden. Dodge, jump its ripple, then spin it while it is dizzy.'; this.moveToward(this.p, this.pp, 3.2, dt, 0); if (this.p.distanceTo(this.pp) < 1.8) this.ctx.hurt(this.p, 'The Smith rams you!'); if (this.t > 3) { this.sub = 'tele'; this.t = 0; } }
      else if (this.sub === 'tele') { this.tip = 'It rises — JUMP the ripple!'; lift = Math.min(1.2, this.t * 2); if (this.t > 0.85) { this.ring(this.p.clone(), 7); this.ctx.sfx('purge'); this.sub = 'dizzy'; this.t = 0; } }
      else if (this.sub === 'dizzy') { this.tip = 'DIZZY — spin it!'; this.vuln = true; if (this.spinHit(this.p) || this.dashHit(this.p)) return this.hit(); if (this.t > 2.8) { this.vuln = false; this.sub = 'chase'; this.t = 0; } }
    } else if (st === 1) { // Mycelium Sentinel: hex shield, bolts
      P.shield.visible = this.shieldT <= 0; this.vuln = this.shieldT > 0;
      this.tip = this.vuln ? `SHIELD DOWN ${this.shieldT.toFixed(1)}s — spin it!` : 'An echo of the Mycelium Sentinel. Pulse Decode (F) near it to drop the hex shield.';
      this.moveToward(this.p, this.pp, this.vuln ? 1.2 : 2.2, dt, 0); if (this.boltT > 2.4) { this.boltT = 0; this.bolt(this.p, 6.5); }
      if (this.vuln && (this.spinHit(this.p) || this.dashHit(this.p))) { P.shield.visible = false; return this.hit(); }
    } else { // Forge Warden: the eye (be still), then the vent: a double strike, you and your echo together
      P.shield.visible = false;
      if (this.sub === 'chase' || this.sub === 'eye') { this.sub = 'eye'; this.tip = 'THE EYE IS OPEN — be still.'; ((P.eye as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0xff2bd6);
        if (this.t > 0.6 && this.ctx.player.v.lengthSq() > 1.2 && this.ctx.player.grounded) { this.ctx.hurt(this.p, 'It saw you move. Patience.'); this.t = 0; }
        if (this.t > 2.6) { this.sub = 'vent'; this.t = 0; } }
      else if (this.sub === 'vent') { this.vuln = true; ((P.eye as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(0x3a2a24);
        this.tip = 'VENTING — spin, then spin again as your echo strikes: both at once!';
        if (this.spinHit(this.p, 3.6)) this.pHit = this.clock;
        if (Math.abs(this.pHit - this.eHit) < 0.5 && this.pHit > 0) { this.pHit = this.eHit = -9; return this.hit(); }
        if (this.t > 5.5) { this.vuln = false; this.sub = 'eye'; this.t = 0; } }
    }
    if (!this.vuln) this.deflect(this.p, 'The echo shrugs it off. Watch which old fight it remembers.');
    this.place(lift);
  }
  state() { return { ...super.state(), stage: this.stage, sub: this.sub, shieldT: this.shieldT }; }
}

// ---------------- Act IV · Epoch Stone: the Epoch Eater (it eats an era; shift to the era it just ate and it is exposed) ----------------
export class EpochEater extends Boss {
  readonly title = 'The Epoch Eater';
  boltT = 0; markT = 0; ORDER = [1, 2, 0];
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    body.add(mesh(new THREE.DodecahedronGeometry(1.2, 0), B(0x2a2a3a), 0, 1.3, 0));
    const jaw = mesh(new THREE.TorusGeometry(1.0, 0.18, 4, 3), B(0xff2bd6), 0, 1.3, 0.6); body.add(jaw);
    const glyph = mesh(new THREE.OctahedronGeometry(0.4), B(0x4f8cff), 0, 2.7, 0); body.add(glyph); body.add(eaterDeco()); /* M8c5 */
    return { g, parts: { body, jaw, glyph } }; }
  init() { super.init(); this.tag = 'WORLD BOSS'; return this; }
  reset() { super.reset(); this.boltT = 0; this.markT = 0; }
  get eaten() { return this.ORDER[Math.min(2, this.max - this.hp)]; }
  tick(dt: number) {
    const era = this.ctx.era?.() ?? 0, E = ['Blue', 'Triangle', 'Earth'], C = [0x4f8cff, 0xff6a4a, 0x5fd67a];
    ((this.rig.parts.glyph as THREE.Mesh).material as THREE.MeshBasicMaterial).color.setHex(C[this.eaten]); this.rig.parts.body.rotation.y += dt * (this.vuln ? 0.5 : 2);
    this.vuln = era === this.eaten; this.boltT += dt; this.markT += dt;
    if (this.vuln) { this.tip = `It is stuck in the ${E[this.eaten]} era it ate — spin it!`;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat(); this.ctx.say(`The Epoch Eater spits the era back out! ${this.hp} left — now it eats the ${E[this.eaten]} era.`, 3200); } }
    else { this.tip = `It ate the ${E[this.eaten]} era. Spin the era stone on the dais until it is ${E[this.eaten]}.`;
      this.moveToward(this.p, this.pp, 2.4, dt, 0); if (this.boltT > 2.6) { this.boltT = 0; this.bolt(this.p, 6); }
      if (this.markT > 3.4) { this.markT = 0; this.mark(this.pp, 'Temporal blast!'); }
      if (this.p.distanceTo(this.pp) < 1.6) this.ctx.hurt(this.p, 'It bites a year off you!');
      this.deflect(this.p, 'Your spin passes through — it is in another era. Match the era it ate.'); }
    this.place(0.2 * Math.sin(this.t * 3));
  }
  state() { return { ...super.state(), eaten: this.eaten }; }
}

// ---------------- Act IV · Spiral Current: the Anti-Spiral (your Decode pushes here: shove it onto the lit spiral mark) ----------------
export class AntiSpiral extends Boss {
  readonly title = 'The Anti-Spiral';
  marks2: { m: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3 }[] = []; lit = 0; pushT = 0; pushV = new V(); stuckT = 0; boltT = 0;
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body); body.position.y = 1.4;
    for (let k = 0; k < 3; k++) { const r = mesh(new THREE.TorusGeometry(0.6 + k * 0.35, 0.08, 4, 20), B(k % 2 ? 0xffffff : 0xff2bd6)); r.rotation.x = Math.PI / 2 + k * 0.3; body.add(r); }
    body.add(mesh(new THREE.IcosahedronGeometry(0.4, 0), B(0x1a1a3a))); body.add(antiDeco()); /* M8c5 */
    return { g, parts: { body } }; }
  init() { super.init(); this.tag = 'WORLD BOSS';
    ([[0.9, 0.3, 0.3], [-0.5, 0.35, 0.8], [-0.4, 0.4, -0.85]] as [number, number, number][]).forEach(dv => this.marks2.push(surfMark(this.pl, dv, 0x9ff0ff, this.ctx.wg, 1.5)));
    this.paint(); return this; }
  paint() { this.marks2.forEach((mk, k) => (mk.m.material as THREE.MeshBasicMaterial).opacity = k === this.lit ? 0.95 : 0.15); }
  reset() { super.reset(); this.lit = 0; this.pushT = 0; this.stuckT = 0; this.boltT = 0; this.paint(); }
  defeat() { super.defeat(); for (const mk of this.marks2) this.ctx.wg.remove(mk.m); this.marks2 = []; }
  decode(pos: THREE.Vector3, r: number) { if (this.stuckT > 0 || pos.distanceTo(this.p) > r) return null;
    const away = this.p.clone().sub(pos); away.addScaledVector(this.n, -away.dot(this.n)); if (away.lengthSq() < 1e-4) away.copy(frame(this.n).u); this.pushV.copy(away.normalize()).multiplyScalar(14); this.pushT = 0.55;
    return 'Inverted! Your Decode shoves the Anti-Spiral away — push it onto the glowing mark.'; }
  tick(dt: number) {
    this.rig.parts.body.rotation.y -= dt * (this.stuckT > 0 ? 0.6 : 5); this.boltT += dt; this.stuckT = Math.max(0, this.stuckT - dt);
    const mk = this.marks2[this.lit];
    if (this.pushT > 0) { this.pushT -= dt; this.p.addScaledVector(this.pushV, dt); this.surf(this.p, 0); if (mk && this.p.distanceTo(mk.p) < 2.6) { this.pushT = 0; this.p.copy(mk.p); this.stuckT = 4.5; this.ctx.sfx('restore'); this.ctx.say('Caught on the mark — it spins the right way, slowly. Spin its core!', 2600); } }
    this.vuln = this.stuckT > 0;
    if (this.vuln) { this.tip = `STUCK ON THE MARK ${this.stuckT.toFixed(1)}s — spin its core!`;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.stuckT = 0; this.lit = (this.lit + 1) % this.marks2.length; this.paint(); if (this.hp <= 0) return this.defeat(); this.ctx.say(`The spiral shudders! ${this.hp} left — another mark lights up.`, 2600); } }
    else { this.tip = 'It turns backward, and so does your Decode: a pulse pushes it. Shove it onto the glowing mark.';
      if (this.pushT <= 0) this.moveToward(this.p, this.pp, 1.8, dt, 0); if (this.boltT > 2.8) { this.boltT = 0; this.bolt(this.p, 6); }
      if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'The counter-spiral throws you!');
      this.deflect(this.p, 'It spins your spin backward. Push it onto the mark first.'); }
    this.place(0);
  }
  state() { return { ...super.state(), lit: this.lit, stuck: this.stuckT > 0, markP: this.marks2[this.lit]?.p.toArray() }; }
}

// ---------------- Act IV · Rune Nebula: the Dimmer (relight the stars in the order he snuffed them, then spin him) ----------------
export class Dimmer extends Boss {
  readonly title = 'The Dimmer';
  posts: { m: THREE.Mesh; p: THREE.Vector3; hit: number }[] = []; seq: number[] = []; got = 0; showT = 0; exposeT = 0; boltT = 0; mode = 'show';
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const cloak = mesh(new THREE.ConeGeometry(1.0, 2.4, 7), B(0x1a0a2a), 0, 1.2, 0); body.add(cloak);
    body.add(mesh(new THREE.SphereGeometry(0.4, 10, 8), B(0x2a1a3a), 0, 2.5, 0));
    const lamp = mesh(new THREE.OctahedronGeometry(0.22), B(0xff2bd6), 0, 2.55, 0.35); body.add(lamp); body.add(dimmerDeco()); /* M8c5 */
    return { g, parts: { body, lamp } }; }
  init() { super.init(); this.tag = 'WORLD BOSS';
    for (const dv of [[1, 0.25, 0], [0, 0.25, 1], [-1, 0.25, 0], [0, 0.25, -1]] as [number, number, number][]) { const s = this.pl.spot({ dir: dv }); const m = mesh(new THREE.OctahedronGeometry(0.55), B(0x2a2a3a)); m.position.copy(s.p).addScaledVector(s.n, 1.2); this.ctx.wg.add(m); this.posts.push({ m, p: s.p.clone(), hit: -1 }); }
    this.newRound(); return this; }
  newRound() { const len = 2 + (this.max - this.hp); this.seq = []; let last = -1; for (let k = 0; k < len; k++) { let i = (k * 3 + this.hp + 1) % 4; if (i === last) i = (i + 1) % 4; this.seq.push(i); last = i; } this.got = 0; this.showT = 0; this.mode = 'show'; this.paint(-1); }
  paint(hl: number) { this.posts.forEach((pt, k) => (pt.m.material as THREE.MeshBasicMaterial).color.setHex(k === hl ? 0xfff4c0 : this.mode === 'play' && this.seq.slice(0, this.got).includes(k) ? 0xd8b0ff : 0x2a2a3a)); }
  reset() { super.reset(); this.exposeT = 0; this.boltT = 0; this.newRound(); }
  defeat() { super.defeat(); for (const pt of this.posts) this.ctx.wg.remove(pt.m); this.posts = []; }
  tick(dt: number) {
    const pl = this.ctx.player; this.boltT += dt; this.rig.parts.body.rotation.y += dt;
    if (this.mode === 'show') { this.showT += dt; const k = Math.floor(this.showT / 0.8); this.tip = 'Watch the order he snuffs the stars…';
      this.paint(k < this.seq.length && this.showT % 0.8 < 0.6 ? this.seq[k] : -1); if (k >= this.seq.length + 1) { this.mode = 'play'; this.paint(-1); } }
    else if (this.mode === 'play') { this.tip = `Relight the stars in the same order (${this.got}/${this.seq.length}): spin beside each one.`;
      if (pl.spin > 0) for (let i = 0; i < this.posts.length; i++) { const pt = this.posts[i]; if (pt.hit === pl.spinId || pt.p.distanceTo(pl.p) > 2.6) continue; pt.hit = pl.spinId;
        if (i === this.seq[this.got]) { this.got++; this.ctx.sfx('learn'); this.paint(-1); if (this.got >= this.seq.length) { this.mode = 'exposed'; this.exposeT = 4.5; this.ctx.say('The constellation burns again — the Dimmer is exposed!', 2400); } }
        else { this.ctx.sfx('shield'); this.ctx.say('Wrong star. Watch again.', 1800); this.newRound(); } }
      if (this.boltT > 3.2) { this.boltT = 0; this.bolt(this.p, 5.5); } }
    else { this.exposeT -= dt; this.vuln = true; this.tip = `EXPOSED ${Math.max(0, this.exposeT).toFixed(1)}s — spin the Dimmer!`;
      if (this.spinHit(this.p) || this.dashHit(this.p)) { this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat(); this.ctx.say(`He snuffs them again! ${this.hp} left — a longer pattern.`, 2600); this.newRound(); }
      else if (this.exposeT <= 0) { this.vuln = false; this.newRound(); } }
    if (this.mode !== 'exposed') { this.vuln = false; this.moveToward(this.p, this.pp, 1.4, dt, 0); if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'The dark brushes you!'); this.deflect(this.p, 'He is hidden in the dark. Relight his stars first.'); }
    this.place(0.3 + 0.2 * Math.sin(this.t * 2));
  }
  state() { return { ...super.state(), mode: this.mode, seq: this.seq, got: this.got }; }
}

// ======================= M6: the open-world bosses =======================
/** a robed figure with a pale mask (the Counterfeiter, and its forged copies: they look the same until Decode) */
function buildMask(): Rig {
  const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
  body.add(mesh(new THREE.ConeGeometry(0.95, 2.2, 8), B(0x2a2034), 0, 1.1, 0));
  const face = mesh(new THREE.SphereGeometry(0.62, 14, 10), B(0xf0e6cc), 0, 2.45, 0.12); face.scale.set(1, 1.25, 0.55); body.add(face);
  for (const sx of [-0.2, 0.2]) body.add(mesh(new THREE.BoxGeometry(0.22, 0.05, 0.05), B(0x140c18), sx, 2.55, 0.46));
  const halo = mesh(new THREE.TorusGeometry(0.95, 0.06, 6, 24), B(0xb08a3a), 0, 2.45, -0.25); body.add(halo);
  const seam = mesh(new THREE.BoxGeometry(0.04, 1.2, 0.04), B(0xff2bd6), 0.05, 2.45, 0.47); seam.visible = false; body.add(seam); body.add(maskDeco()); /* M8c5: appended last, so face stays children[1] */
  return { g, parts: { body, face, halo, seam } };
}
const paint = (o: THREE.Object3D, c: number) => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial; if (m.userData.c !== undefined) m.userData.c = c; else m.color.setHex(c); };
interface Mk { rig: Rig; p: THREE.Vector3; real: boolean; out: number }
// ---------------- Archipelago of Deeds: the Counterfeiter (three masks; Decode shows the true face, spin it) ----------------
export class Counterfeiter extends Boss {
  readonly title = 'The Counterfeiter';
  masks: Mk[] = []; trueT = 0; markT = 0; boltT = 0; spinA = 0; c = new V(); /* the masks circle a point that drifts after you */
  build() { return buildMask(); } /* dressed in game.ts */
  init() { super.init(); this.tag = 'FORGER';
    for (let i = 0; i < 2; i++) { const rig = dressed(buildMask()); this.ctx.wg.add(rig.g); this.masks.push({ rig, p: new V(), real: false, out: 0 }); }
    this.masks.push({ rig: this.rig, p: this.p, real: true, out: 0 }); this.c.copy(this.p); return this; }
  reset() { super.reset(); this.c.copy(this.p); this.trueT = 0; this.markT = 0; this.boltT = 0; for (const m of this.masks) { m.out = 0; m.rig.g.visible = true; } this.paintAll(); }
  defeat() { super.defeat(); for (const m of this.masks) if (!m.real) this.ctx.wg.remove(m.rig.g); }
  paintAll() { for (const m of this.masks) { paint(m.rig.parts.face, this.trueT > 0 && m.real ? 0xffd86b : 0xf0e6cc); m.rig.parts.seam.visible = this.trueT > 0 && !m.real; } }
  shuffle() { const k = Math.floor(Math.random() * 3); const real = this.masks.find(m => m.real)!, other = this.masks[k]; if (other !== real) { const t = other.rig; other.rig = real.rig; real.rig = t; const tp = other.p.clone(); other.p.copy(real.p); real.p.copy(tp); } }
  tick(dt: number) {
    this.trueT = Math.max(0, this.trueT - dt); this.markT += dt; this.boltT += dt; this.spinA += dt * (0.35 + (this.max - this.hp) * 0.12);
    const up = this.ctx.player.upv ?? Y; const t1 = new V().crossVectors(up, Math.abs(up.y) < 0.9 ? Y : new V(1, 0, 0)).normalize(), t2 = new V().crossVectors(up, t1);
    this.moveToward(this.c, this.pp, 1.3 + (this.max - this.hp) * 0.3, dt, 0);
    this.masks.forEach((m, i) => { const a = this.spinA + i * 2.094; m.p.copy(this.c).addScaledVector(t1, Math.cos(a) * 4).addScaledVector(t2, Math.sin(a) * 4); const n = this.surf(m.p, 0).clone();
      m.rig.g.position.copy(m.p); this.faceTo(m.rig.g, n, this.pp);
      if (m.out > 0) { m.out -= dt; m.rig.g.visible = m.out <= 0; return; }
      if (this.spinHit(m.p, 2.9)) {
        if (m.real && this.trueT > 0) { this.damage(); this.trueT = 0; if (this.hp <= 0) return this.defeat(); this.ctx.say(`The true face cracks! ${this.hp} left — the masks trade places.`, 2600); this.shuffle(); }
        else if (m.real) { this.ctx.sfx('shield'); this.ctx.say('Which face is real? Pulse Decode (F) to see it.', 2200); }
        else { m.out = 3; m.rig.g.visible = false; this.ctx.sfx('hit'); this.mark(this.pp, 'False floor!'); this.ctx.say('A forgery! It shatters and forges a false floor under you — move!', 2400); }
      } });
    if (this.done || this.st === 'dead') return;
    this.p.copy(this.masks.find(m => m.real)!.p);
    this.vuln = this.trueT > 0; this.paintAll();
    this.tip = this.vuln ? `TRUE FACE ${this.trueT.toFixed(1)}s — spin the gold mask!` : 'Three masks, one real. Pulse Decode (F) near them to see the true face.';
    if (this.markT > 3.2 && this.ctx.player.grounded) { this.markT = 0; this.mark(this.pp, 'False floor!'); } /* never forge a floor under someone still landing */
    if (this.hp < this.max && this.boltT > 2.8) { this.boltT = 0; const f = this.masks.find(m => !m.real && m.out <= 0); if (f) this.bolt(f.p, 7); }
  }
  decode(pos: THREE.Vector3, r: number) { if (!this.masks.some(m => m.p.distanceTo(pos) < r + 3)) return null; this.trueT = 4.5; this.paintAll(); return 'true face shown'; }
  state() { return { ...super.state(), trueT: +this.trueT.toFixed(2), realP: this.masks.find(m => m.real)!.p.toArray(), fakes: this.masks.filter(m => !m.real && m.out <= 0).length }; }
}
// ---------------- The Continent: the Last Toll (four lieutenant echoes; Shadower's voice reads the toll) ----------------
export const TOLL_LINES = [
  'Toll one: your shadow. Even your footsteps pay me.',
  'Toll two: your strength. Every blow you strike comes back to me.',
  'Toll three: your roots. Whatever grows here grows on my land.',
  'Toll four: your face. Who are you, without my mark on you?',
];
export class LastToll extends Boss {
  readonly title = 'The Last Toll';
  stage = 0; forms: THREE.Group[] = []; trail: { t: number; p: THREE.Vector3 }[] = []; clock = 0; still = 0; frozenT = 0; volleyT = 0; markT = 0;
  nerves: { m: THREE.Mesh; p: THREE.Vector3; hit: number }[] = []; lit = 0; rootT = 0; masks: Mk[] = []; trueT = 0; spinA = 0; c = new V();
  build() { const g = new THREE.Group(), body = new THREE.Group(); g.add(body);
    const spoof = dressed(buildShadower()); spoof.g.scale.setScalar(0.85); spoof.g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && m.color) { m.transparent = true; m.opacity = 0.75; } });
    const toll = new THREE.Group(); toll.add(mesh(new THREE.BoxGeometry(1.8, 2.2, 1.4), B(0x3a3a48), 0, 1.1, 0)); toll.add(mesh(new THREE.BoxGeometry(1.0, 0.6, 0.08), B(0xff6a2a), 0, 1.7, 0.72)); toll.add(mesh(new THREE.BoxGeometry(2.6, 0.16, 0.16), B(0xffd23a), 1.4, 1.9, 0)); toll.add(tollDeco());
    const root = new THREE.Group(); root.add(mesh(new THREE.IcosahedronGeometry(0.9, 0), B(0x2a1a12), 0, 1.0, 0)); for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2; const t = mesh(new THREE.ConeGeometry(0.16, 1.6, 4), B(k % 2 ? 0x4a2a1a : 0xff2bd6), Math.cos(a) * 0.9, 0.6, Math.sin(a) * 0.9); t.rotation.set(Math.sin(a) * 0.9, 0, -Math.cos(a) * 0.9); root.add(t); } root.add(rootDeco());
    const mk = dressed(buildMask()).g;
    this.forms = [spoof.g, toll, root, mk]; this.forms.forEach((f, i) => { f.visible = i === 0; body.add(f); });
    return { g, parts: { body, face: (mk.children[0] as THREE.Group).children[1] } }; }
  init() { super.init(); this.tag = 'LIEUTENANTS';
    for (const d of [[1, 0.3, 0], [-0.5, 0.3, 0.86], [-0.5, 0.3, -0.86]] as [number, number, number][]) { const s = this.pl.spot({ dir: d }); const m = mesh(new THREE.CylinderGeometry(0.35, 0.5, 1.4, 6), B(0x5a3a2a)); m.position.copy(s.p).addScaledVector(s.n, 0.7); m.quaternion.setFromUnitVectors(Y, s.n); m.visible = false; this.ctx.wg.add(m); this.nerves.push({ m, p: s.p.clone(), hit: -1 }); }
    for (let i = 0; i < 2; i++) { const rig = dressed(buildMask()); rig.g.visible = false; this.ctx.wg.add(rig.g); this.masks.push({ rig, p: new V(), real: false, out: 0 }); }
    return this; }
  setStage(k: number) { this.stage = k; this.t = 0; this.c.copy(this.p); this.still = 0; this.frozenT = 0; this.rootT = 0; this.trueT = 0; this.trail = []; this.clear();
    this.forms.forEach((f, i) => f.visible = i === k); this.nerves.forEach(n => n.m.visible = k === 2); this.masks.forEach(m => { m.rig.g.visible = k === 3; m.out = 0; }); this.paintNerves();
    if (k < TOLL_LINES.length) this.ctx.say(`Shadower’s voice: “${TOLL_LINES[k]}”`, 5000); }
  reset() { super.reset(); this.setStage(0); }
  defeat() { super.defeat(); for (const n of this.nerves) this.ctx.wg.remove(n.m); for (const m of this.masks) this.ctx.wg.remove(m.rig.g); this.nerves = []; this.masks = []; }
  paintNerves() { this.nerves.forEach((nv, k) => (nv.m.material as THREE.MeshBasicMaterial).color.setHex(k === this.lit && this.rootT <= 0 ? 0x7fffd0 : 0x5a3a2a)); }
  next(msg: string) { this.damage(); if (this.hp <= 0) return this.defeat(); this.ctx.say(msg, 2400); this.setStage(this.stage + 1); }
  returned() { super.returned(); if (this.stage === 1 && this.st !== 'dead') this.next('Toll returned! The Tollkeeper’s echo breaks.'); }
  tick(dt: number) {
    if (this.t < dt * 1.5 && this.stage === 0 && !this.trail.length) this.ctx.say(`Shadower’s voice: “${TOLL_LINES[0]}”`, 5000);
    const pl = this.ctx.player; this.clock += dt; this.markT += dt; this.volleyT += dt;
    switch (this.stage) {
      case 0: { // Spoof's echo walks where you walked; give it nothing to copy
        this.trail.push({ t: this.clock, p: this.pp.clone() }); while (this.trail.length > 2 && this.trail[1].t < this.clock - 1.0) this.trail.shift();
        const still = pl.grounded && Math.hypot(this.ctx.input.x, this.ctx.input.y) < 0.05 && pl.spin <= 0;
        this.frozenT = Math.max(0, this.frozenT - dt);
        if (this.frozenT <= 0) { this.still = still ? this.still + dt : 0; if (this.still >= 1.5) { this.frozenT = 3.2; this.still = 0; this.ctx.sfx('learn'); this.ctx.say('Nothing to copy. The echo freezes — spin it!', 2200); }
          if (this.still < 0.25) { const tgt = this.trail[0]?.p ?? this.pp; this.moveToward(this.p, tgt, 6, dt, 0); if (this.p.distanceTo(this.pp) < 1.4) this.ctx.hurt(this.p, 'Your own echo walks through you!'); } } /* still: nothing to copy, it stops */
        this.vuln = this.frozenT > 0; this.tip = this.vuln ? `FROZEN ${this.frozenT.toFixed(1)}s — spin the echo!` : `It copies your steps. Stand still to give it nothing (${this.still.toFixed(1)} / 1.5s).`;
        if (this.vuln && this.spinHit(this.p)) return this.next('The Spoof echo breaks.');
        if (!this.vuln) this.deflect(this.p, 'It copies your spin. Be still first.');
        this.place(0); break; }
      case 1: { // the Tollkeeper's echo: parry the toll back
        this.tip = 'Toll-proof armor. Spin just as a gold toll bolt reaches you to send it back!';
        this.moveToward(this.p, this.pp, 1.5, dt, 0);
        if (this.volleyT > 2.3) { this.volleyT = 0; this.bolt(this.p, 6); const b = this.bolts[this.bolts.length - 1]; (b.m.material as THREE.MeshBasicMaterial).color.setHex(0xffc23a); b.m.scale.setScalar(1.35); b.life = 5; }
        if (this.p.distanceTo(this.pp) < 1.7) this.ctx.hurt(this.p, 'The toll arm swats you!');
        this.deflect(this.p, 'CLANK. Parry a gold bolt back instead.'); this.vuln = this.bolts.some(b => b.ret); this.place(0); break; }
      case 2: { // Rootkit's echo: take back the glowing nerve
        this.rootT = Math.max(0, this.rootT - dt); const nv = this.nerves[this.lit];
        if (nv && this.rootT <= 0 && pl.spin > 0 && pl.spinId !== nv.hit && nv.p.distanceTo(pl.p) < 2.6) { nv.hit = pl.spinId; this.rootT = 3.8; this.ctx.sfx('restore'); this.ctx.say('The nerve is yours. The echo is rooted — spin it!', 2200); this.paintNerves(); }
        this.vuln = this.rootT > 0;
        if (this.vuln) { this.tip = `ROOTED ${this.rootT.toFixed(1)}s — spin the echo!`; if (this.spinHit(this.p) || this.dashHit(this.p)) { this.lit = (this.lit + 1) % 3; return this.next('The Rootkit echo lets go.'); } if (this.rootT <= 0) this.paintNerves(); }
        else { this.tip = 'Spin the glowing nerve to take it back.'; this.moveToward(this.p, this.pp, 2.4, dt, 0); if (this.markT > 2.8) { this.markT = 0; this.mark(this.pp, 'Root snare!'); } if (this.p.distanceTo(this.pp) < 1.5) this.ctx.hurt(this.p, 'Root tendrils lash you!'); this.deflect(this.p, 'Take back the glowing nerve first.'); }
        this.place(0); break; }
      case 3: { // the Counterfeiter's echo: three faces, one real
        this.trueT = Math.max(0, this.trueT - dt); this.spinA += dt * 0.5;
        const up = pl.upv ?? Y; const t1 = new V().crossVectors(up, Math.abs(up.y) < 0.9 ? Y : new V(1, 0, 0)).normalize(), t2 = new V().crossVectors(up, t1);
        const all: { g: THREE.Object3D; p: THREE.Vector3; real: boolean; m?: Mk }[] = [{ g: this.rig.g, p: this.p, real: true }, ...this.masks.map(m => ({ g: m.rig.g, p: m.p, real: false, m }))];
        this.moveToward(this.c, this.pp, 1.4, dt, 0);
        all.forEach((m, i) => { const a = this.spinA + i * 2.094; m.p.copy(this.c).addScaledVector(t1, Math.cos(a) * 4).addScaledVector(t2, Math.sin(a) * 4); const n = this.surf(m.p, 0).clone(); m.g.position.copy(m.p); this.faceTo(m.g, n, this.pp);
          if (m.m && m.m.out > 0) { m.m.out -= dt; m.g.visible = m.m.out <= 0; } });
        paint(this.rig.parts.face, this.trueT > 0 ? 0xffd86b : 0xf0e6cc); this.vuln = this.trueT > 0;
        this.tip = this.vuln ? `TRUE FACE ${this.trueT.toFixed(1)}s — spin the gold mask!` : 'Three faces. Pulse Decode (F) to see the real one.';
        if (this.vuln && this.spinHit(this.p, 2.9)) return this.next('The last echo falls.');
        for (const m of this.masks) if (m.out <= 0 && this.spinHit(m.p, 2.9)) { m.out = 3; m.rig.g.visible = false; this.ctx.sfx('hit'); this.mark(this.pp, 'False floor!'); }
        if (!this.vuln) this.deflect(this.p, 'Which face is real? Decode first.');
        if (this.markT > 3.4) { this.markT = 0; this.mark(this.pp, 'Toll blast!'); }
        break; }
    }
  }
  decode(pos: THREE.Vector3, r: number) { if (this.stage !== 3 || pos.distanceTo(this.p) > r + 4) return null; this.trueT = 4.5; return 'true face shown'; }
  state() { return { ...super.state(), stage: this.stage, frozen: this.frozenT > 0, rooted: this.rootT > 0, lit: this.lit, nerveP: this.nerves[this.lit]?.p.toArray(), trueT: +this.trueT.toFixed(2) }; }
}

export function makeBoss(ctx: Ctx, def: BossDef): Boss {
  switch (def.kind) {
    case 'warden': return new Warden(ctx, def, 3).init();
    case 'sentinel': return new Sentinel(ctx, def, 3).init();
    case 'forge': return new Forge(ctx, def, 3).init();
    case 'shadowMid': return new Shadower(ctx, def, 3).init();
    case 'shadowFinal': return new Shadower(ctx, def, 5).init(); /* M6: Gate Race + copies (2) + crown + patience */
    case 'spoof': return new Spoof(ctx, def, 3).init();
    case 'cairn': return new Cairnbreaker(ctx, def, 3).init();
    case 'mimic': return new KiribakoMimic(ctx, def, 3).init();
    case 'windbreaker': return new Windbreaker(ctx, def, 3).init();
    case 'ronin': return new RoninEcho(ctx, def, 3).init();
    case 'tollkeeper': return new Tollkeeper(ctx, def, 3).init();
    case 'rootkit': return new Rootkit(ctx, def, 3).init();
    case 'rimewyrm': return new Rimewyrm(ctx, def, 3).init();
    case 'scarab': return new ScarabQueen(ctx, def, 3).init();
    case 'combocube': return new ComboCube(ctx, def, 3).init();
    case 'echosmith': return new EchoSmith(ctx, def, 3).init();
    case 'epocheater': return new EpochEater(ctx, def, 3).init();
    case 'antispiral': return new AntiSpiral(ctx, def, 3).init();
    case 'dimmer': return new Dimmer(ctx, def, 3).init();
    case 'counterfeiter': return new Counterfeiter(ctx, def, 3).init();
    case 'lasttoll': return new LastToll(ctx, def, 4).init();
  }
}
