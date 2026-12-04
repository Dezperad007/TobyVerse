import { COMPANION } from './story';
import * as THREE from 'three';
import type { Planet, Spot } from './planets';
import { buildShadower, buildWarden, buildSentinel, buildForge, type Rig, type KeeperKind } from './models';
import type { Sfx } from './audio';

const V = THREE.Vector3; const Y = new V(0, 1, 0);
export type BossKind = 'warden' | 'sentinel' | 'forge' | 'shadowMid' | 'shadowFinal' | 'spoof';
export interface BossDef { kind: BossKind; planet: number; spot: Spot; arena: Spot; intro?: string; win?: string }
export interface Ctx {
  wg: THREE.Group; planets: Planet[]; player: any; input: { x: number; y: number };
  say(s: string, ms?: number): void; transmit(t: string, src?: string, s?: number): void; sfx(n: Sfx): void;
  hurt(from: THREE.Vector3, msg: string): void;
  hazards(): { planet: number; force: number; boss?: boolean; p: THREE.Vector3 }[];
  fogAt(p: THREE.Vector3): boolean;
  barrier(p: THREE.Vector3 | null): void;
  onDefeat(): void; onEscape(): void; onPhase(ph: number): void;
  flyer?(): boolean; // Sensei can Lotus Flutter (companion hatched): one phase-2 pylon floats out of normal jump reach
}
interface Bolt { m: THREE.Mesh; p: THREE.Vector3; v: THREE.Vector3; life: number }
interface Ring { m: THREE.Mesh; c: THREE.Vector3; nc: THREE.Vector3; ang: number; sp: number; hit: boolean }
interface Mark { m: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3; t: number }
interface Minion { g: THREE.Group; p: THREE.Vector3; alive: boolean }
interface Copy { rig: Rig; p: THREE.Vector3; real: boolean; fire: number }
interface Pylon { g: THREE.Group; cage: THREE.Mesh; p: THREE.Vector3; fw: number; down: boolean; high?: boolean }

const B = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, ...o });
const tmp = new V(), tn = new V();

export abstract class Boss {
  hp: number; max: number; st = 'idle'; t = 0; rig!: Rig; p = new V(); n = new V(); pl: Planet;
  vuln = false; lastHit = -1; flash = 0; done = false; escaped = false; phase = 1; tip = ''; started = false; active = false;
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
    const on = this.onPlanet() && this.started;
    if (!on) { if (this.active) { this.active = false; this.clear(); } return; }
    this.active = true; this.t += dt; this.tick(dt); this.updateFx(dt);
    this.rig.g.traverse(o => { const m = (o as THREE.Mesh).material as THREE.MeshBasicMaterial | undefined; if (m && m.color && !m.wireframe) { if (this.flash > 0 && Math.sin(this.flash * 60) > 0) { if (m.userData.c === undefined) m.userData.c = m.color.getHex(); m.color.setHex(0xffffff); } else if (m.userData.c !== undefined) { m.color.setHex(m.userData.c); delete m.userData.c; } } });
  }
  decode(_pos: THREE.Vector3, _r: number): string | null { return null; }
  keeperPulse(_pos: THREE.Vector3, _r: number, _k: KeeperKind): string | null { return null; }
  // ---- shared attacks ----
  bolt(from: THREE.Vector3, speed: number) {
    const p = from.clone(); const n = this.surf(p, 1.0, new V()); const d = this.pp.clone().sub(p); d.addScaledVector(n, -d.dot(n)).normalize();
    const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), B(0xff2bd6)); m.position.copy(p); this.ctx.wg.add(m);
    this.bolts.push({ m, p, v: d.multiplyScalar(speed), life: 4 }); this.ctx.sfx('blip');
  }
  ring(center: THREE.Vector3, sp: number) {
    const nc = center.clone().sub(this.pl.c).normalize(); const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.16, 4, 48), B(0xff2bd6, { transparent: true, opacity: 0.85 }));
    m.quaternion.setFromUnitVectors(new V(0, 0, 1), nc); this.ctx.wg.add(m); this.rings.push({ m, c: center.clone(), nc, ang: 0.5, sp, hit: false });
  }
  mark(at: THREE.Vector3) {
    const p = at.clone(); const n = this.surf(p, 0.08, new V()).clone();
    const m = new THREE.Mesh(new THREE.RingGeometry(1.2, 1.6, 20), B(0xff3048, { side: THREE.DoubleSide, forceSinglePass: true, transparent: true })); m.position.copy(p); m.quaternion.setFromUnitVectors(new V(0, 0, 1), n); this.ctx.wg.add(m);
    this.marks.push({ m, p, n, t: 0 });
  }
  updateFx(dt: number) {
    const pc = this.pp.clone().addScaledVector(this.ctx.player.upv ?? this.n, 1.0);
    for (let i = this.bolts.length - 1; i >= 0; i--) {
      const b = this.bolts[i]; const slow = this.ctx.fogAt(b.p) ? 0.35 : 1; b.p.addScaledVector(b.v, dt * slow); const n = this.surf(b.p, 1.0, new V()); const sp = b.v.length(); b.v.addScaledVector(n, -b.v.dot(n)).setLength(sp);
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
      if (m.t > 1.15) { if (this.pp.distanceTo(m.p) < 1.8 && this.height() < 1.6) this.ctx.hurt(m.p, 'Spore bomb!'); this.ctx.sfx('burn'); this.ctx.wg.remove(m.m); this.marks.splice(i, 1); }
    }
  }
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
      if (this.t > 0.85) { this.ring(this.p.clone(), 7 + (this.max - this.hp) * 1.6); this.ctx.sfx('purge'); this.st = 'dizzy'; this.t = 0; }
    } else if (this.st === 'dizzy') {
      this.tip = 'DIZZY — spin it now!'; this.vuln = true;
      if (this.spinHit(this.p)) { this.damage(); this.vuln = false; if (this.hp <= 0) return this.defeat(); this.ctx.say(`Direct hit! ${this.hp} left.`, 2000); this.st = 'recover'; this.t = 0; }
      else if (this.t > 2.6) { this.vuln = false; this.st = 'chase'; this.t = 0; }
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
      this.mark(this.pp); this.mark(this.pp.clone().addScaledVector(tg, 2.6)); this.mark(this.pp.clone().addScaledVector(tg, -2.6)); }
    if (this.p.distanceTo(this.pp) < 2.2 && !this.vuln) this.ctx.hurt(this.p, 'The Sentinel shoves you off!');
    if (this.vuln && this.spinHit(this.p)) {
      this.damage(); this.shieldT = 0; if (this.hp <= 0) { this.minions.forEach(m => this.ctx.wg.remove(m.g)); this.minions = []; return this.defeat(); }
      this.ctx.say(`Hit! ${this.hp} left — it spat out a spore minion.`, 2400); this.spawnMinion();
    } else if (!this.vuln) this.deflect(this.p, 'The hex shield bounces your spin. Decode first.');
    for (const m of this.minions) if (m.alive) {
      this.moveToward(m.p, this.pp, 3.4, dt, 0.6); m.g.position.copy(m.p); m.g.rotation.y += dt * 6;
      if (this.spinHit(m.p, 2.6) || (this.ctx.player.spin > 0 && m.p.distanceTo(this.pp) < 2.6)) { m.alive = false; m.g.visible = false; this.ctx.sfx('purge'); }
      else if (m.p.distanceTo(this.pp) < 1.3) { this.ctx.hurt(m.p, 'Spore minion!'); }
    }
  }
  spawnMinion() { const g = new THREE.Group(); for (let i = 0; i < 5; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.35, 0.35, 0.35), B(i % 2 ? 0xff2bd6 : 0x1a1a22)); b.position.set(Math.random() - 0.5, Math.random() - 0.5, Math.random() - 0.5); g.add(b); } const p = this.p.clone(); this.surf(p, 0.6); g.position.copy(p); this.ctx.wg.add(g); this.minions.push({ g, p, alive: true }); }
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
      case 'gaze': this.tip = 'Be still…'; if (!this.seen && this.moving()) { this.seen = true; this.ctx.hurt(this.p, 'It saw you move. Patience.'); } if (this.t > 2.2) { this.st = 'warn'; this.t = 0; } break;
      case 'warn': this.tip = 'The plates are about to burn — step onto dark crust!'; this.setPlates(2); if (this.t > 1.0) { this.st = 'slam'; this.t = 0; this.ctx.sfx('burn'); } break;
      case 'slam': this.tip = 'Plates burning!'; this.setPlates(1); if (this.t > 2.0 / Math.sqrt(sp)) { this.st = 'vent'; this.t = 0; } break;
      case 'vent': this.tip = this.caged ? 'VENTING — pulse Decode (F) to drop its cage, then spin!' : 'Cage down — SPIN IT!'; this.setPlates(-1); this.vuln = !this.caged;
        if (this.vuln && this.spinHit(this.p)) { this.damage(); this.vuln = false; this.caged = true; this.grace = 1.6; if (this.hp <= 0) { this.setPlates(0); return this.defeat(); } this.ctx.say(`Hit! ${this.hp} left. It gets faster.`, 2200); this.st = 'rest'; this.t = 0; }
        else if (this.t > 4.2) { this.vuln = false; this.caged = true; this.st = 'rest'; this.t = 0; } break;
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
export class Shadower extends Boss {
  static FLOAT = 6.2; // high pylon lift (m): normal jump apex ≈ 2.5 m can't reach, flutter ≈ 7 m can
  readonly title = 'Shadower';
  copies: Copy[] = []; lungeDir = new V(); pylons: Pylon[] = []; still = 0; circle: THREE.Mesh | null = null; circleP = new V(); signs: THREE.Group | null = null; shieldT = 0; hitsP1 = 0; noiseT = 0; plateFlip = 0;
  get final() { return this.def.kind === 'shadowFinal'; }
  build() { return buildShadower(); }
  reset() { // a reset keeps the phase (fair checkpoint)
    this.clear(); this.killCopies(); this.st = 'idle'; this.t = 0; this.vuln = false; this.still = 0; this.ctx.barrier(null); if (this.circle) { this.ctx.wg.remove(this.circle); this.circle = null; }
    if (this.phase === 1) { this.hp = this.max; this.hitsP1 = 0; } if (this.phase === 2) this.pylons.forEach(p => { p.down = false; p.g.visible = true; p.fw = 0; });
    this.home();
    if (this.phase === 2) this.st = 'crown'; else if (this.phase === 3) { this.st = 'noise'; this.plateFlip = 0; for (const h of this.ctx.hazards()) if (h.boss) h.force = -1; }
  }
  killCopies() { for (const c of this.copies) if (!c.real) this.ctx.wg.remove(c.rig.g); this.copies = []; }
  nCopies() { return this.final ? 4 : 3; }
  split() {
    this.killCopies(); const up = this.ctx.player.upv ?? Y; const t1 = new V().crossVectors(up, Math.abs(up.y) < 0.9 ? Y : new V(1, 0, 0)).normalize(), t2 = new V().crossVectors(up, t1);
    const n = this.nCopies(), real = Math.floor(Math.random() * n), off = Math.random() * 6.28;
    for (let i = 0; i < n; i++) {
      const a = off + i / n * Math.PI * 2; const p = this.pp.clone().addScaledVector(t1, Math.cos(a) * 6.5).addScaledVector(t2, Math.sin(a) * 6.5); this.surf(p, 1.0);
      const rig = i === real ? this.rig : buildShadower(); if (i !== real) this.ctx.wg.add(rig.g); rig.g.visible = true;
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
      case 'idle': this.split(); break;
      case 'volley': {
        this.tip = 'Which one is real? Pulse Decode (F) near them to collapse the superposition.'; this.vuln = false;
        for (const c of this.copies) { c.fire -= dt; this.surf(c.p, 1.0); c.rig.g.position.copy(c.p); this.faceTo(c.rig.g, this.surf(c.p.clone(), 0, new V()).clone(), this.pp); this.glitchFx(c.rig, 1);
          if (c.fire <= 0) { c.fire = this.final ? 1.4 : 1.8; this.bolt(c.p, bs); } this.deflect(c.p, 'Your spin passes through. Decode to find the real one.'); }
        if (this.t > 7) this.startLunge(); break;
      }
      case 'observed': {
        this.tip = `OBSERVED ${Math.max(0, 4 - this.t).toFixed(1)}s — spin him!`; this.vuln = true; this.surf(this.p, 0.4); this.rig.g.position.copy(this.p); this.faceTo(this.rig.g, this.n.copy(this.surf(this.p.clone(), 0, new V())), this.pp); this.glitchFx(this.rig, 0.3);
        if (this.spinHit(this.p)) { this.damage(); this.vuln = false; this.hitsP1++;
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
        if (this.vuln && this.spinHit(this.p)) { this.damage(); this.toPhase3(); }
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
        if (this.vuln && this.spinHit(this.p)) { this.damage(); if (this.signs) this.rig.g.remove(this.signs); return this.defeat(); }
        if (!this.vuln) this.deflect(this.p, 'Still wrapped in noise. Decode first.');
        if (this.t > 12) { if (this.signs) this.rig.g.remove(this.signs); this.st = 'noise'; this.t = 0; this.ctx.say('He shook off the signs. Again — survive, then be still.', 3000); }
        break;
      }
    }
  }
  startLunge() { this.killCopies(); this.copies = []; this.rig.g.visible = true; const d = this.pp.clone().sub(this.p); const n = this.surf(this.p.clone(), 0, new V()); d.addScaledVector(n, -d.dot(n)).normalize(); this.lungeDir.copy(d); this.st = 'lunge'; this.t = 0; }
  toPhase2() {
    this.phase = 2; this.ctx.onPhase(2); this.killCopies(); this.copies = []; this.rig.g.visible = true; this.st = 'crown'; this.t = 0; this.clear();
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
  toPhase3() { this.phase = 3; this.ctx.onPhase(3); this.st = 'noise'; this.t = 0; this.plateFlip = 0; this.vuln = false; }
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
  state() { return { ...super.state(), copies: this.copies.length, pylons: this.pylons.filter(p => !p.down).length, still: +this.still.toFixed(2), hitsP1: this.hitsP1, shieldT: this.shieldT }; }
}

// ---------------- Act II: Spoof (Drift Lake) — Shadower's mimic copies where you were a moment ago ----------------
interface Plate { m: THREE.Mesh; p: THREE.Vector3; armed: number }
export class Spoof extends Boss {
  readonly title = 'Spoof';
  trail: { t: number; p: THREE.Vector3 }[] = []; plates: Plate[] = []; stunT = 0; boltT = 0; clock = 0;
  get delay() { return [0.7, 0.85, 1.0][Math.max(0, Math.min(2, this.hp - 1))]; }
  build() {
    const r = buildShadower(); r.g.scale.setScalar(0.85);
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
    for (const pl of this.plates) { if (pl.armed > 0) pl.armed = Math.max(0, pl.armed - dt); if (this.pp.distanceTo(pl.p) < 1.5 && this.height() < 0.8) pl.armed = 5;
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
      for (const pl of this.plates) if (pl.armed > 0 && this.p.distanceTo(pl.p) < 1.4) { pl.armed = 0; this.stunT = 2.6; this.ctx.sfx('shield'); this.ctx.say('Spoof stepped on an armed plate — stunned!', 2000); break; }
      if (this.p.distanceTo(this.pp) < 1.4) this.ctx.hurt(this.p, 'Spoof caught up with you!');
      if (this.hp < this.max && this.boltT > 4.5) { this.boltT = 0; this.bolt(this.p, 7); }
      this.deflect(this.p, 'Your reflection dodges. Stun it on an armed plate first.');
    }
    this.place(this.vuln ? 0.15 * Math.abs(Math.sin(this.t * 8)) : 0);
    if (this.vuln) this.rig.g.rotateY(dt * 4);
  }
  state() { return { ...super.state(), armed: this.plates.filter(p => p.armed > 0).length, stunT: +this.stunT.toFixed(2), delay: this.delay }; }
}

export function makeBoss(ctx: Ctx, def: BossDef): Boss {
  switch (def.kind) {
    case 'warden': return new Warden(ctx, def, 3).init();
    case 'sentinel': return new Sentinel(ctx, def, 3).init();
    case 'forge': return new Forge(ctx, def, 3).init();
    case 'shadowMid': return new Shadower(ctx, def, 3).init();
    case 'shadowFinal': return new Shadower(ctx, def, 4).init();
    case 'spoof': return new Spoof(ctx, def, 3).init();
  }
}
