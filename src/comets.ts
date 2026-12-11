/* NB29 #3: Comet challenges on cleared worlds. Once a world's boss is beaten, a comet rests on its home body.
   Touch it to start the next challenge: SPORE RUN (grab 6 comet sparks in 40 s), NO-DAMAGE RUN (6 sparks in 60 s
   without a single hit or burn) or SHADOW RACE (beat a shadow Sensei that flies the same spark route).
   Clears: save.flags "nb29:comet:<world>:<kind>". Best times are device-only (localStorage via bestKey). */
import * as THREE from 'three';
import { toon, glow, GQ } from './gfx';
export const COMET_KINDS = ['spore', 'safe', 'shadow'] as const; export type CometKind = typeof COMET_KINDS[number];
const NAME: Record<CometKind, string> = { spore: 'SPORE RUN', safe: 'NO-DAMAGE RUN', shadow: 'SHADOW RACE' };
const LIMIT: Record<CometKind, number> = { spore: 40, safe: 60, shadow: 34 };
export const SPARKS = 6;
export interface CometEnv { wg(): THREE.Group; world(): string; cleared(): boolean; spots(n: number, extra: THREE.Vector3[]): { p: THREE.Vector3; n: THREE.Vector3 }[]; player(): THREE.Vector3; hit(): number;
  flags(): Record<string, boolean>; mark(k: string): void; best(k: string): number | null; setBest(k: string, v: number): void; say(m: string, ms?: number): void; sfx(k: string): void; burst(p: THREE.Vector3, n: THREE.Vector3, c: number, k: number): void }
interface Run { kind: CometKind; t: number; got: number; sparks: { m: THREE.Object3D; p: THREE.Vector3; n: THREE.Vector3; got: boolean }[]; hit0: number; ghost: THREE.Group | null; route: THREE.Vector3[]; gk: number }
export class Comets {
  comet: THREE.Group | null = null; cp: THREE.Vector3 | null = null; cn: THREE.Vector3 | null = null; run: Run | null = null; last: { kind: CometKind; win: boolean; t: number; why?: string } | null = null; cool = 0;
  private hud: HTMLDivElement;
  constructor(private e: CometEnv) { this.hud = document.createElement('div'); this.hud.id = 'cometHud'; this.hud.setAttribute('role', 'status'); document.body.appendChild(this.hud); }
  build() {
    this.end(null); this.comet = null; this.cp = null; if (!this.e.cleared()) return; const s = this.e.spots(1, [])[0]; if (!s) return;
    const g = new THREE.Group(); g.name = 'nb29comet'; g.position.copy(s.p).addScaledVector(s.n, 1.3); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.n);
    const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.45, GQ.level === 'low' ? 0 : 1), new THREE.MeshBasicMaterial({ color: 0xbfe8ff })); glow(core); g.add(core);
    const tail = new THREE.Mesh(new THREE.ConeGeometry(0.42, 2.2, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0x7fc8ff, transparent: true, opacity: 0.45, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide }));
    tail.rotation.z = Math.PI / 2; tail.position.x = 1.25; glow(tail); g.add(tail);
    const base = new THREE.Mesh(new THREE.TorusGeometry(0.8, 0.07, 6, 24), toon(0x3a4a6a)); base.rotation.x = Math.PI / 2; base.position.y = -1.2; g.add(base);
    this.e.wg().add(g); this.comet = g; this.cp = s.p.clone(); this.cn = s.n.clone();
  }
  next(): CometKind { const w = this.e.world(), f = this.e.flags(); return COMET_KINDS.find(k => !f[`nb29:comet:${w}:${k}`]) ?? COMET_KINDS[(Object.keys(f).length) % 3]; }
  start(kind: CometKind = this.next()) {
    if (this.run || !this.cp) return false; const sp = this.e.spots(SPARKS, [this.cp]); if (sp.length < 3) return false;
    const sparks = sp.map(s => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.34), new THREE.MeshBasicMaterial({ color: kind === 'safe' ? 0x9dffb0 : kind === 'shadow' ? 0xd7a8ff : 0xffe28a })); m.name = 'nb29spark'; m.position.copy(s.p).addScaledVector(s.n, 1.0); glow(m); this.e.wg().add(m); return { m, p: m.position.clone(), n: s.n.clone(), got: false }; });
    let ghost: THREE.Group | null = null; const route = [this.cp.clone().addScaledVector(this.cn!, 1), ...sparks.map(s => s.p.clone())];
    if (kind === 'shadow') { ghost = new THREE.Group(); ghost.name = 'nb29shadow'; const mat = toon(0x231436); const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.32, 0.6, 4, 10), mat); body.position.y = 0.65; ghost.add(body);
      const head = new THREE.Mesh(new THREE.SphereGeometry(0.36, 12, 10), mat); head.position.y = 1.35; ghost.add(head); for (const x of [-0.13, 0.13]) { const eye = new THREE.Mesh(new THREE.SphereGeometry(0.06, 6, 4), new THREE.MeshBasicMaterial({ color: 0xff4be0 })); eye.position.set(x, 1.4, 0.31); glow(eye); ghost.add(eye); }
      ghost.position.copy(route[0]); this.e.wg().add(ghost); }
    this.run = { kind, t: 0, got: 0, sparks, hit0: this.e.hit(), ghost, route, gk: 0 }; this.e.sfx('launch');
    this.e.say(`${NAME[kind]}! ${kind === 'shadow' ? 'Grab all 6 sparks before your shadow does.' : kind === 'safe' ? 'Grab all 6 sparks. One hit and it is over.' : `Grab all 6 sparks in ${LIMIT[kind]} s.`}`, 3500); this.paint(); return true;
  }
  private end(win: boolean | null, why = '') {
    const r = this.run; if (r) { for (const s of r.sparks) this.e.wg().remove(s.m); if (r.ghost) this.e.wg().remove(r.ghost); this.run = null; this.cool = 2.5; if (this.comet) this.comet.visible = true;
      if (win !== null) { this.last = { kind: r.kind, win, t: r.t, why }; const w = this.e.world();
        if (win) { this.e.mark(`nb29:comet:${w}:${r.kind}`); const k = `comet.${w}.${r.kind}`, b = this.e.best(k); const nb = b === null || r.t < b; if (nb) this.e.setBest(k, +r.t.toFixed(2)); this.e.sfx('key'); this.e.say(`${NAME[r.kind]} cleared in ${r.t.toFixed(1)} s${nb ? ' · new best!' : ` · best ${b!.toFixed(1)} s`}`, 4000); }
        else { this.e.sfx('hit'); this.e.say(`${NAME[r.kind]} failed${why ? ': ' + why : ''}. Touch the comet to try again.`, 3500); } } }
    this.paint();
  }
  private paint() { const r = this.run; document.body.classList.toggle('comet', !!r); if (!r) { this.hud.textContent = ''; return; }
    const left = Math.max(0, LIMIT[r.kind] - r.t); this.hud.textContent = `☄ ${NAME[r.kind]} · ${r.got}/${r.sparks.length}${r.kind === 'shadow' ? ` · shadow ${Math.min(r.sparks.length, r.gk)}/${r.sparks.length}` : ''} · ${left.toFixed(1)} s`; }
  tick(dt: number, time: number) {
    if (this.comet) { this.comet.children[0].rotation.y += dt * 1.4; this.comet.position.addScaledVector(this.cn!, Math.sin(time * 2) * 0.004); }
    this.cool = Math.max(0, this.cool - dt); const pp = this.e.player();
    if (!this.run) { if (this.comet && this.cool <= 0 && this.comet.position.distanceTo(pp) < 2.0) this.start(); return; }
    const r = this.run; r.t += dt; if (this.comet) this.comet.visible = false;
    for (const s of r.sparks) { s.m.rotation.y += dt * 2; if (!s.got && s.p.distanceTo(pp) < 1.5) { s.got = true; s.m.visible = false; r.got++; this.e.burst(s.p, s.n, 0xfff0c8, GQ.level === 'low' ? 6 : 14); this.e.sfx('collect'); } }
    if (r.ghost) { const spd = (() => { let L = 0; for (let i = 1; i < r.route.length; i++) L += r.route[i].distanceTo(r.route[i - 1]); return L / (LIMIT.shadow * 0.92); })();
      let mv = spd * dt; while (mv > 0 && r.gk < r.route.length - 1) { const tgt = r.route[r.gk + 1], d = r.ghost.position.distanceTo(tgt); if (d <= mv) { r.ghost.position.copy(tgt); r.gk++; mv -= d; } else { r.ghost.position.addScaledVector(tgt.clone().sub(r.ghost.position).normalize(), mv); mv = 0; } } }
    if (r.got >= r.sparks.length) { this.end(true); return; }
    if (r.kind === 'safe' && this.e.hit() > r.hit0) { this.end(false, 'you took a hit'); return; }
    if (r.kind === 'shadow' && r.gk >= r.route.length - 1) { this.end(false, 'your shadow got there first'); return; }
    if (r.t > LIMIT[r.kind]) { this.end(false, 'out of time'); return; }
    this.paint();
  }
  cancel() { if (this.run) this.end(null); }
  state() { return { comet: this.cp?.toArray() ?? null, run: this.run ? { kind: this.run.kind, t: this.run.t, got: this.run.got, n: this.run.sparks.length, sparks: this.run.sparks.map(s => ({ p: s.p.toArray(), got: s.got })), gk: this.run.gk } : null, last: this.last, next: this.cp ? this.next() : null }; }
}
