/* NB29 #6: Hasu's garden at the tend-plot. After the hatch, every 30 Lotus Spores collected earn one planting
   (spores are never spent; the tallies stay intact). Stand on the plot and Spin to plant the next of six cosmetic
   plants. Plants unlock leaf-feet styles for Hasu (the Taboshi leaves stay; a style adds a blossom, dew or gold
   trim). Plantings: save.flags "nb29:plant:<i>". The chosen style is a device preference (localStorage). */
import * as THREE from 'three';
import { toon, glow, GQ } from './gfx';
export const PLANTS = ['Moon Lotus', 'Spiral Fern', 'Lantern Cap', 'Sun Petal', 'Jade Crystal', 'Tiny Bonsai'] as const;
export const STYLES = [{ id: 'taboshi', name: 'Taboshi', need: 0 }, { id: 'blossom', name: 'Blossom', need: 2 }, { id: 'dew', name: 'Dew', need: 4 }, { id: 'gold', name: 'Gold Vein', need: 6 }] as const;
export const PER = 30;
export interface GardenEnv { wg(): THREE.Group; plot(): { p: THREE.Vector3; n: THREE.Vector3 } | null; spores(): number; flags(): Record<string, boolean>; mark(k: string): void; player(): THREE.Vector3; say(m: string, ms?: number): void; sfx(k: string): void;
  burst(p: THREE.Vector3, n: THREE.Vector3, c: number, k: number): void; getStyle(): string; setStyle(s: string): void; redress(): void }
export class Garden {
  group: THREE.Group | null = null; plants: THREE.Object3D[] = [];
  constructor(private e: GardenEnv) {}
  planted() { const f = this.e.flags(); let n = 0; while (n < PLANTS.length && f['nb29:plant:' + n]) n++; return n; }
  allowance() { return Math.min(PLANTS.length, Math.floor(this.e.spores() / PER)); }
  unlocked() { const n = this.planted(); return STYLES.filter(s => n >= s.need); }
  build() {
    this.group = null; this.plants = []; const s = this.e.plot(); if (!s) return;
    const g = new THREE.Group(); g.name = 'nb29garden'; g.position.copy(s.p); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.n); this.e.wg().add(g); this.group = g;
    for (let i = 0; i < this.planted(); i++) this.addPlant(i, false);
  }
  private addPlant(i: number, fresh: boolean) {
    if (!this.group) return; const a = i / PLANTS.length * Math.PI * 2 + 0.3, R = 2.15; const o = plantMesh(i); o.position.set(Math.cos(a) * R, 0, Math.sin(a) * R); o.name = 'nb29plant'; if (fresh) o.scale.setScalar(0.05); this.group.add(o); this.plants.push(o);
  }
  near() { const s = this.e.plot(); return !!s && s.p.distanceTo(this.e.player()) < 2.6; }
  /** a Spin started: on the plot it plants, or cycles leaf-feet styles once nothing is left to plant */
  spin(): boolean {
    if (!this.group || !this.near()) return false; const n = this.planted(), al = this.allowance();
    if (n < al) { this.e.mark('nb29:plant:' + n); this.addPlant(n, true); const s = this.e.plot()!; this.e.burst(s.p, s.n, 0x9dffb0, GQ.level === 'low' ? 8 : 18); this.e.sfx('restore');
      const st = STYLES.find(x => x.need === n + 1); this.e.say(`Planted a ${PLANTS[n]} (${n + 1}/${PLANTS.length}).${st ? ` New leaf-feet style: ${st.name}! Spin here again to try it.` : ''}`, 4200); return true; }
    const un = this.unlocked(); if (un.length > 1) { const cur = this.e.getStyle(); const i = Math.max(0, un.findIndex(x => x.id === cur)); const nx = un[(i + 1) % un.length]; this.e.setStyle(nx.id); this.e.redress(); this.e.sfx('blip'); this.e.say(`Hasu's leaf feet: ${nx.name}`, 2200); return true; }
    if (n < PLANTS.length) { this.e.say(`Hasu's garden: the next planting needs ${PER * (n + 1)} Lotus Spores (you have ${this.e.spores()}).`, 3200); return true; }
    return false;
  }
  tick(dt: number) { for (const o of this.plants) if (o.scale.x < 1) o.scale.setScalar(Math.min(1, o.scale.x + dt * 1.5)); }
  /** decorate Hasu's leaf feet for the chosen style (the leaves themselves are never changed) */
  dress(rig: THREE.Object3D) {
    const st = this.e.getStyle(); const ok = this.unlocked().some(s => s.id === st) ? st : 'taboshi';
    rig.traverse(o => { if (o.name !== 'hasuFoot') return; for (const c of [...o.children]) if (c.name === 'nb29feet') o.remove(c); if (ok === 'taboshi') return;
      const d = new THREE.Group(); d.name = 'nb29feet';
      if (ok === 'blossom') { const pm = toon(0xff9fd0); for (let k = 0; k < 5; k++) { const pt = new THREE.Mesh(new THREE.SphereGeometry(0.05, 6, 4), pm); const a = k / 5 * Math.PI * 2; pt.position.set(Math.cos(a) * 0.05, 0.03, Math.sin(a) * 0.05); d.add(pt); } const c = new THREE.Mesh(new THREE.SphereGeometry(0.035, 6, 4), toon(0xffd86b)); c.position.y = 0.04; d.add(c); }
      else if (ok === 'dew') { const m = new THREE.Mesh(new THREE.SphereGeometry(0.06, 8, 6), new THREE.MeshBasicMaterial({ color: 0xbff4ff })); m.position.y = 0.04; glow(m); d.add(m); }
      else { const m = new THREE.Mesh(new THREE.TorusGeometry(0.12, 0.012, 4, 16), new THREE.MeshBasicMaterial({ color: 0xffd86b })); m.rotation.x = Math.PI / 2; m.position.y = 0.025; glow(m); d.add(m); }
      d.position.set(0, 0.01, 0.05); o.add(d); });
  }
  state() { return { built: !!this.group, planted: this.planted(), allowance: this.allowance(), plants: this.plants.length, styles: this.unlocked().map(s => s.id), style: this.e.getStyle() }; }
}
function plantMesh(i: number): THREE.Object3D {
  const g = new THREE.Group(); const stem = (h: number, c = 0x2d8b36) => { const m = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.05, h, 5), toon(c)); m.position.y = h / 2; g.add(m); return m; };
  if (i === 0) { stem(0.5); const pm = toon(0xd8c8ff); for (let k = 0; k < 6; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.16, 8, 6), pm); p.scale.set(0.45, 0.3, 1); const a = k / 6 * Math.PI * 2; p.position.set(Math.cos(a) * 0.15, 0.55, Math.sin(a) * 0.15); p.rotation.y = -a; g.add(p); } }
  else if (i === 1) { for (let k = 0; k < 5; k++) { const f = new THREE.Mesh(new THREE.TorusGeometry(0.18, 0.03, 4, 10, Math.PI * 1.4), toon(0x3faa52)); f.position.y = 0.25; f.rotation.set(Math.PI / 2 - 0.5, k / 5 * Math.PI * 2, 0); g.add(f); } }
  else if (i === 2) { stem(0.35, 0xe8dcc0); const cap = new THREE.Mesh(new THREE.SphereGeometry(0.25, 10, 6, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffb04a })); cap.position.y = 0.35; glow(cap); g.add(cap); }
  else if (i === 3) { stem(0.7); const c = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 12), toon(0xffcf3a)); c.position.y = 0.72; c.rotation.x = 0.5; g.add(c); }
  else if (i === 4) { const c = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), new THREE.MeshBasicMaterial({ color: 0x7dffc0 })); c.scale.y = 1.8; c.position.y = 0.4; glow(c); g.add(c); }
  else { stem(0.3, 0x6a4a2a); const top = new THREE.Mesh(new THREE.SphereGeometry(0.26, 8, 6), toon(0x3a8a3a)); top.scale.y = 0.6; top.position.set(0.08, 0.38, 0); g.add(top); const pot = new THREE.Mesh(new THREE.CylinderGeometry(0.18, 0.14, 0.14, 8), toon(0x8a5a3a)); pot.position.y = 0.07; g.add(pot); }
  return g;
}
