/* NB29 #2: Purifying corrupted worlds after their boss. When a boss (or a hack node) restores a hacked planet,
   a few corrupted patches linger on it. Walking over a patch heals it: a green ring of color spreads out from
   Sensei and a lotus sprouts. Healing every patch purifies the planet ("nb29:pure:<world>:<planet>" in
   save.flags, so it merges/syncs like any story flag). The hub's Purity Pool lights one lotus lamp per
   purified planet. */
import * as THREE from 'three';
import { toon, glow, GQ } from './gfx';
export const PATCHES = 4;
export interface PurEnv {
  wg(): THREE.Group; world(): string; planets(): { c: THREE.Vector3; def: { id: string; shape: string; size: number; hacked?: boolean }; restored: boolean; spot(s: { dir: [number, number, number] }): { p: THREE.Vector3; n: THREE.Vector3 } }[];
  restoredSave(world: string, planet: string): boolean; avoid(): THREE.Vector3[]; surface(p: THREE.Vector3, n: THREE.Vector3): void;
  player(): THREE.Vector3; grounded(): boolean; up(): THREE.Vector3; flags(): Record<string, boolean>; mark(k: string): void; say(m: string, ms?: number): void; sfx(k: string): void;
  burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, ring?: boolean): void; allPure(): number; hubSpot(): { p: THREE.Vector3; n: THREE.Vector3 } | null;
}
interface Patch { key: string; pk: string; g: THREE.Group; goo: THREE.Mesh; lotus: THREE.Object3D; p: THREE.Vector3; n: THREE.Vector3; healed: boolean; t: number }
interface Ring { m: THREE.Mesh; t: number }
const fib = (i: number, N: number): [number, number, number] => { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
const Y = new THREE.Vector3(0, 1, 0);
export class Purify {
  patches: Patch[] = []; rings: Ring[] = []; pool: THREE.Group | null = null; lamps: THREE.Mesh[] = []; heals = 0;
  constructor(private e: PurEnv) {}
  private sig = ''; private sigT = 0;
  build(keep = false) {
    if (!keep) { this.patches = []; this.rings = []; this.pool = null; this.lamps = []; }
    const w = this.e.world(), f = this.e.flags(); this.sig = this.restoredSig();
    if (w === 'hub' && !keep) this.buildPool();
    this.e.planets().forEach(pl => {
      if (!pl.def.hacked || pl.def.shape !== 'sphere' || !this.e.restoredSave(w, pl.def.id)) return;
      const pk = `nb29:pure:${w}:${pl.def.id}`; if (f[pk] || this.patches.some(q => q.pk === pk)) return;
      const av = this.e.avoid(); const N = 48; const picks: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
      const cand = Array.from({ length: N }, (_, i) => { const s = pl.spot({ dir: fib(i, N) }); this.e.surface(s.p, s.n); let m = 1e9; for (const a of av) m = Math.min(m, a.distanceTo(s.p)); return { ...s, m }; }).filter(c => c.m > 2.2);
      while (picks.length < PATCHES && cand.length) { let bi = 0, bs = -1; cand.forEach((c, i) => { let m = picks.length ? 1e9 : c.m; for (const q of picks) m = Math.min(m, q.p.distanceTo(c.p)); if (m > bs) { bs = m; bi = i; } }); picks.push(cand.splice(bi, 1)[0]); }
      picks.forEach((s, i) => { const key = `${pk}:${i}`; this.patches.push(this.makePatch(key, pk, s.p, s.n, !!f[key])); });
    });
  }
  private makePatch(key: string, pk: string, p: THREE.Vector3, n: THREE.Vector3, healed: boolean): Patch {
    const g = new THREE.Group(); g.name = 'nb29patch'; g.position.copy(p).addScaledVector(n, 0.03); g.quaternion.setFromUnitVectors(Y, n);
    const goo = new THREE.Mesh(new THREE.CircleGeometry(1.1, GQ.level === 'low' ? 10 : 18), new THREE.MeshBasicMaterial({ color: 0xff2bd6, transparent: true, opacity: 0.75, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }));
    goo.rotation.x = -Math.PI / 2; g.add(goo); glow(goo);
    const lotus = new THREE.Group(); const pm = toon(0x8fffb0); for (let i = 0; i < 5; i++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.22, 8, 6), pm); pt.scale.set(0.5, 0.35, 1); const a = i / 5 * Math.PI * 2; pt.position.set(Math.cos(a) * 0.2, 0.12, Math.sin(a) * 0.2); pt.rotation.y = -a; lotus.add(pt); }
    const core = new THREE.Mesh(new THREE.SphereGeometry(0.1, 8, 6), toon(0xffd86b)); core.position.y = 0.16; lotus.add(core); g.add(lotus);
    goo.visible = !healed; lotus.scale.setScalar(healed ? 1 : 0.001); this.e.wg().add(g);
    return { key, pk, g, goo, lotus, p: p.clone(), n: n.clone(), healed, t: healed ? 1 : 0 };
  }
  private buildPool() {
    const s = this.e.hubSpot(); if (!s) return; const g = new THREE.Group(); g.name = 'nb29pool'; g.position.copy(s.p).addScaledVector(s.n, 0.04); g.quaternion.setFromUnitVectors(Y, s.n);
    const water = new THREE.Mesh(new THREE.CircleGeometry(1.5, 24), toon(0x3a9ad0)); water.rotation.x = -Math.PI / 2; g.add(water);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.55, 0.12, 6, 28), toon(0xd8d0b8)); rim.rotation.x = -Math.PI / 2; g.add(rim);
    const n = 16, lit = this.e.allPure();
    for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2; const m = new THREE.Mesh(new THREE.SphereGeometry(0.11, 8, 6), new THREE.MeshBasicMaterial({ color: i < lit ? 0x9dffb0 : 0x334a3c })); m.position.set(Math.cos(a) * 1.15, 0.1, Math.sin(a) * 1.15); if (i < lit) glow(m); g.add(m); this.lamps.push(m); }
    this.e.wg().add(g); this.pool = g;
  }
  private ring(p: THREE.Vector3, n: THREE.Vector3) {
    const m = new THREE.Mesh(new THREE.RingGeometry(0.8, 1.1, GQ.level === 'low' ? 16 : 40), new THREE.MeshBasicMaterial({ color: 0x7dffa0, transparent: true, opacity: 0.8, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    m.position.copy(p).addScaledVector(n, 0.08); m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); glow(m); this.e.wg().add(m); this.rings.push({ m, t: 0 });
  }
  private restoredSig() { const w = this.e.world(); return this.e.planets().filter(pl => pl.def.hacked && this.e.restoredSave(w, pl.def.id)).map(pl => pl.def.id).join(','); }
  tick(dt: number, paused: boolean) {
    const pp = this.e.player();
    this.sigT += dt; if (this.sigT > 1) { this.sigT = 0; const sg = this.restoredSig(); if (sg !== this.sig) { this.sig = sg; setTimeout(() => this.build(true), 2800); } } /* a boss just restored a planet: patches appear once the restore wave finishes */
    for (const r of this.rings) { r.t += dt; const k = r.t / 1.3; r.m.scale.setScalar(1 + k * 7); (r.m.material as THREE.MeshBasicMaterial).opacity = Math.max(0, 0.8 * (1 - k)); if (k >= 1) { this.e.wg().remove(r.m); r.m.geometry.dispose(); (r.m.material as THREE.Material).dispose(); } }
    this.rings = this.rings.filter(r => r.t < 1.3);
    for (const c of this.patches) {
      if (c.healed) { if (c.t < 1) { c.t = Math.min(1, c.t + dt * 1.8); c.lotus.scale.setScalar(Math.max(0.001, c.t)); (c.goo.material as THREE.MeshBasicMaterial).opacity = 0.75 * (1 - c.t); c.goo.scale.setScalar(1 - 0.6 * c.t); if (c.t >= 1) c.goo.visible = false; } continue; }
      (c.goo.material as THREE.MeshBasicMaterial).opacity = 0.55 + 0.2 * Math.sin(performance.now() / 180 + c.p.x);
      if (!paused && this.e.grounded() && c.p.distanceTo(pp) < 1.5) this.heal(c);
    }
  }
  heal(c: Patch) {
    c.healed = true; this.heals++; this.e.mark(c.key); this.ring(this.e.player(), this.e.up()); this.e.burst(c.p, c.n, 0x9dffb0, GQ.level === 'low' ? 8 : 18, true); this.e.sfx('restore');
    const left = this.patches.filter(q => q.pk === c.pk && !q.healed).length;
    if (left === 0) { this.e.mark(c.pk); this.e.say('Planet purified! Its light now shines in the hub\u2019s Purity Pool.', 4200); this.e.sfx('key'); }
    else this.e.say(`Corruption healed · ${PATCHES - left} / ${PATCHES}`, 2000);
  }
  state() { return { patches: this.patches.map(c => ({ key: c.key, p: c.p.toArray(), n: c.n.toArray(), healed: c.healed })), pool: this.pool ? { p: this.pool.position.toArray(), lit: this.lamps.filter(m => (m.material as THREE.MeshBasicMaterial).color.getHex() === 0x9dffb0).length } : null, heals: this.heals, pure: this.e.allPure() }; }
}
