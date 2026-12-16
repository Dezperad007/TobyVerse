/* NB29 #1: Hasu abilities that grow with the acts, plus secret spots on earlier planets.
   - Fledgling (Act II, driftLotus): Leaf Glide (existing hold-Jump glide) now catches green updraft columns.
   - Grown (Act III, rootGrown): Bloom Pound: Spin in mid-air while riding slams down; the landing blooms and
     opens sealed Bloom Buds within reach.
   - Elder (Act IV): Lotus Bubble: while riding, Hasu skims liquid hazards (lava/acid pools) without harm.
   Secret spots: a sealed Bloom Bud on each Act I world and a Sky Lotus above the pond's updraft. Progress lives
   in save.flags ("nb29:bud:<world>", "nb29:sky:<world>"), so it merges and syncs like every other story flag. */
import * as THREE from 'three';
import { toon, glow, outline, GQ } from './gfx';
export const BUD_WORLDS = ['pond', 'sporegrove', 'emberreach'] as const;
export const SKY_WORLDS = ['pond', 'mossmere'] as const;
export interface AbEnv {
  wg(): THREE.Group; world(): string; planet0(): { c: THREE.Vector3; def: { shape: string; size: number }; spot(s: { dir: [number, number, number] }): { p: THREE.Vector3; n: THREE.Vector3 } } | null;
  avoid(): THREE.Vector3[]; surface(p: THREE.Vector3, n: THREE.Vector3): void; player(): THREE.Vector3; flags(): Record<string, boolean>; mark(k: string): void;
  say(m: string, ms?: number): void; sfx(k: string): void; burst(p: THREE.Vector3, n: THREE.Vector3, color: number, count: number, ring?: boolean): void;
  grown(): boolean; fledge(): boolean; riding(): boolean; gliding(): boolean;
}
interface Bud { key: string; g: THREE.Group; petals: THREE.Object3D[]; star: THREE.Object3D; p: THREE.Vector3; n: THREE.Vector3; open: boolean; t: number; hintT: number; beam?: THREE.Mesh }
interface Sky { key: string; col: THREE.Mesh; star: THREE.Group; base: THREE.Vector3; n: THREE.Vector3; top: THREE.Vector3; got: boolean; hintT: number }
const fib = (i: number, N: number): [number, number, number] => { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; return [Math.cos(a) * r, y, Math.sin(a) * r]; };
export class Abilities {
  buds: Bud[] = []; skies: Sky[] = []; pounds = 0; lifts = 0; private told: Record<string, boolean> = {};
  constructor(private e: AbEnv) {}
  /** the clearest of N surface spots on the home body (far from spores, pads, portals, solids) */
  private clear(skip: THREE.Vector3[], N = 72): { p: THREE.Vector3; n: THREE.Vector3 } | null {
    const pl = this.e.planet0(); if (!pl || pl.def.shape !== 'sphere') return null;
    const av = this.e.avoid().concat(skip); let best: { p: THREE.Vector3; n: THREE.Vector3 } | null = null, bs = -1;
    for (let i = 0; i < N; i++) { const s = pl.spot({ dir: fib(i, N) }); this.e.surface(s.p, s.n); let m = 1e9; for (const a of av) m = Math.min(m, a.distanceTo(s.p)); if (m > bs) { bs = m; best = s; } }
    return best;
  }
  build() {
    this.buds = []; this.skies = []; const w = this.e.world(), f = this.e.flags();
    if ((BUD_WORLDS as readonly string[]).includes(w)) { const s = this.clear([]); if (s) this.buds.push(this.makeBud('nb29:bud:' + w, s.p, s.n, !!f['nb29:bud:' + w])); }
    if ((SKY_WORLDS as readonly string[]).includes(w)) { const s = this.clear(this.buds.map(b => b.p)); if (s) this.skies.push(this.makeSky('nb29:sky:' + w, s.p, s.n, !!f['nb29:sky:' + w])); }
  }
  private makeBud(key: string, p: THREE.Vector3, n: THREE.Vector3, open: boolean): Bud {
    const g = new THREE.Group(); g.name = 'nb29bud'; g.position.copy(p); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n);
    const stem = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.14, 0.7, 6), toon(0x2d8b36)); stem.position.y = 0.35; g.add(stem);
    const pm = toon(0xff8fc8), petals: THREE.Object3D[] = [];
    for (let i = 0; i < 6; i++) { const piv = new THREE.Group(); piv.position.y = 0.7; piv.rotation.y = i * Math.PI / 3; const pt = new THREE.Mesh(new THREE.SphereGeometry(0.42, 10, 8), pm); pt.scale.set(0.45, 1, 0.22); pt.position.set(0, 0.42, 0.12); piv.add(pt); g.add(piv); petals.push(piv); }
    const lf = new THREE.Mesh(new THREE.CircleGeometry(0.9, 14), toon(0x3faa52)); lf.rotation.x = -Math.PI / 2; lf.position.y = 0.04; g.add(lf);
    const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: 0xffd86b })); star.position.y = 1.1; star.visible = false; glow(star); g.add(star);
    outline(g, 0.02, 0x2a0a1c, o => o === star);
    /* NB37: once the Mirror of the Pond has been read (it names the sealed buds), each unopened bud sends up a faint pink light so it can be found from afar */
    let beam: THREE.Mesh | undefined; if (!open && this.e.flags()['nb30:mirror']) { const H = 11; beam = new THREE.Mesh(new THREE.CylinderGeometry(0.16, 0.42, H, GQ.level === 'low' ? 8 : 14, 1, true), new THREE.MeshBasicMaterial({ color: 0xff9fd0, transparent: true, opacity: 0.2, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
      beam.name = 'nb37budHint'; beam.position.y = H / 2 + 0.6; beam.renderOrder = 2; g.add(beam); }
    this.e.wg().add(g); const b: Bud = { key, g, petals, star, p: p.clone(), n: n.clone(), open, t: open ? 1 : 0, hintT: -99, beam }; this.pose(b); return b;
  }
  private makeSky(key: string, p: THREE.Vector3, n: THREE.Vector3, got: boolean): Sky {
    const H = 15, col = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 2.2, H, GQ.level === 'low' ? 10 : 20, 1, true), new THREE.MeshBasicMaterial({ color: 0x8dffb0, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending }));
    col.name = 'nb29updraft'; col.position.copy(p).addScaledVector(n, H / 2); col.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), n); this.e.wg().add(col);
    const top = p.clone().addScaledVector(n, H + 1.2); const star = new THREE.Group(); star.name = 'nb29sky'; star.position.copy(top);
    const core = new THREE.Mesh(new THREE.OctahedronGeometry(0.45), new THREE.MeshBasicMaterial({ color: 0xffd86b })); star.add(core); glow(core);
    const lotus = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.08, 6, 20), new THREE.MeshBasicMaterial({ color: 0x9dffb0 })); lotus.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), n); star.add(lotus); glow(lotus);
    star.visible = !got; this.e.wg().add(star); return { key, col, star, base: p.clone(), n: n.clone(), top, got, hintT: -99 };
  }
  private pose(b: Bud) { const k = b.t; b.petals.forEach(pv => { pv.children[0].rotation.x = 0.12 + k * 1.15; }); b.star.visible = k > 0.6 && !this.e.flags()[b.key + ':got']; }
  /** Bloom Pound landed at p: open buds in reach; returns how many opened */
  pound(p: THREE.Vector3, n: THREE.Vector3, low: boolean) {
    this.pounds++; this.e.burst(p, n, 0xff9fd0, low ? 14 : 30, true); this.e.burst(p, n, 0x9dffb0, low ? 8 : 18, false); this.e.sfx('restore');
    let o = 0; for (const b of this.buds) if (!b.open && b.p.distanceTo(p) < 4.2) { b.open = true; o++; if (b.beam) { b.beam.visible = false; } this.e.mark(b.key); this.e.mark(b.key + ':got'); this.e.burst(b.p, b.n, 0xffd86b, low ? 12 : 26, false); this.e.sfx('key');
      this.e.say(`Bloom Bud opened · Bloom Stars ${this.count()} / ${BUD_WORLDS.length + SKY_WORLDS.length}`, 3500); }
    return o;
  }
  count() { const f = this.e.flags(); return BUD_WORLDS.filter(w => f['nb29:bud:' + w]).length + SKY_WORLDS.filter(w => f['nb29:sky:' + w]).length; }
  /** per frame: updraft lift (returns the new vertical speed), hints, bud animation, Sky Lotus pickup */
  tick(dt: number, time: number, vn: number, paused: boolean): number {
    const pp = this.e.player();
    for (const b of this.buds) { if (b.open && b.t < 1) { b.t = Math.min(1, b.t + dt * 1.6); this.pose(b); } b.star.rotation.y += dt * 1.5; if (b.beam?.visible) (b.beam.material as THREE.MeshBasicMaterial).opacity = 0.14 + 0.08 * Math.sin(time * 2.2) * Math.min(1, b.p.distanceTo(pp) / 10);
      if (!b.open && !paused && b.p.distanceTo(pp) < 3.2 && time - b.hintT > 12) { b.hintT = time; this.e.say(this.e.grown() ? 'A sealed Bloom Bud. Ride Hasu, jump above it, let go of the stick and Spin to Bloom Pound it open.' : 'A sealed Bloom Bud. It will only open for a grown Hasu\u2019s Bloom Pound.', 4200); } }
    for (const s of this.skies) { if (s.got) continue; s.star.rotation.y += dt; (s.col.material as THREE.MeshBasicMaterial).opacity = 0.12 + 0.06 * Math.sin(time * 3);
      const rel = pp.clone().sub(s.base), h = rel.dot(s.n), side = rel.addScaledVector(s.n, -h).length();
      if (!paused && side < 2.2 && h > -0.5 && h < 16) {
        if (this.e.fledge() && this.e.riding() && this.e.gliding()) { vn = Math.max(vn, 6.5); this.lifts += dt; if (!this.told.lift) { this.told.lift = true; this.e.mark('nb29:lift'); this.e.say('Updraft! Keep holding Jump to rise on Hasu\u2019s leaves.', 3000); } }
        else if (h < 2 && time - s.hintT > 12) { s.hintT = time; this.e.say(this.e.fledge() ? 'An updraft. Ride Hasu, double-jump, then hold Jump to glide into it.' : 'A warm updraft rises here. Hasu\u2019s leaves might catch it one day.', 4200); } }
      if (!paused && pp.distanceTo(s.top) < 1.8) { s.got = true; s.star.visible = false; this.e.mark(s.key); this.e.burst(s.top, s.n, 0xffd86b, 24, true); this.e.sfx('key'); this.e.say(`Sky Lotus found · Bloom Stars ${this.count()} / ${BUD_WORLDS.length + SKY_WORLDS.length}`, 3500); } }
    return vn;
  }
  state() { return { buds: this.buds.map(b => ({ key: b.key, p: b.p.toArray(), n: b.n.toArray(), open: b.open, hint: !!b.beam?.visible })), skies: this.skies.map(s => ({ key: s.key, base: s.base.toArray(), n: s.n.toArray(), top: s.top.toArray(), got: s.got })), pounds: this.pounds, lifts: this.lifts, count: this.count() }; }
}
