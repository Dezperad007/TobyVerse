/* NB29 #6: Hasu's garden at the tend-plot. After the hatch, every 30 Lotus Spores collected earn one planting
   (spores are never spent; the tallies stay intact). Stand on the plot and Spin to plant the next of six cosmetic
   plants. Plants unlock leaf-feet styles for Hasu (the Taboshi leaves stay; a style adds a blossom, dew or gold
   trim). Plantings: save.flags "nb29:plant:<i>". The chosen style is a device preference (localStorage). */
import * as THREE from 'three';
import { toon, glow, GQ } from './gfx';
import { lilyPad, lotusParts, lotusPetal, fernRosette, naturalRock, crystalClusterGeo, mossCushion, fMerge, fGrad, fPart, fLite } from './floraart';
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
  const g = new THREE.Group(), lo = fLite();
  const vcToon = () => toon(0xffffff, false, { vertexColors: true });
  if (i === 0) { // Moon-Lotus: notched mini pad, curved stem & layered lavender lotus
    const P: THREE.BufferGeometry[] = [lilyPad(0.34, 0.03, 0.28, { segs: 12, rings: 2, lip: 0.02 }), fGrad(new THREE.CylinderGeometry(0.03, 0.045, 0.5, 6).translate(0, 0.25, 0), 0x245c30, 0x54a852, 0, 0.5, 0.15)];
    for (const lp of lotusParts(0.52, { baseCol: 0x9c82e8, midCol: 0xd0bcff, tipCol: 0xf8f4ff, coreCol: 0xffe484, withCore: true })) P.push(lp.translate(0, 0.48, 0));
    g.add(new THREE.Mesh(fMerge(P), vcToon()));
  } else if (i === 1) { // Spiral Fern: arching botanical fern rosette
    g.add(new THREE.Mesh(fMerge(fernRosette(0.45, 3, lo)), vcToon()));
  } else if (i === 2) { // Lantern Mushroom: flared stem + glowing amber parasol cap with spots
    const st = fGrad(new THREE.CylinderGeometry(0.04, 0.07, 0.36, 7).translate(0, 0.18, 0), 0xbca88e, 0xf6ebd8, 0, 0.36, 0.2);
    g.add(new THREE.Mesh(st, vcToon()));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 7, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1), new THREE.MeshBasicMaterial({ color: 0xffb44c }));
    cap.position.y = 0.35; glow(cap); g.add(cap);
  } else if (i === 3) { // Sunflower: tall stem, golden petal ring & dark seed disc
    const P: THREE.BufferGeometry[] = [fGrad(new THREE.CylinderGeometry(0.032, 0.05, 0.72, 6).translate(0, 0.36, 0), 0x245a2a, 0x529c46, 0, 0.72, 0.15)];
    const disc = fPart(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 12).rotateX(0.5).translate(0, 0.73, 0.02), 0x4a2e18); P.push(disc);
    for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2;
      P.push(lotusPetal(0.24, 0.09, 0.02, -0.1, 0xe8981a, 0xffe45a, 2).rotateY(a).rotateX(0.5).translate(0, 0.73, 0.02)); }
    g.add(new THREE.Mesh(fMerge(P), vcToon()));
  } else if (i === 4) { // Crystal Sprout: glowing jade crystal cluster seated on a small mineral rock
    g.add(new THREE.Mesh(naturalRock(0.18, 2.3, { detail: 0, sy: 0.48, baseCol: 0x3e4852, topCol: 0x7a8896 }).translate(0, 0.06, 0), vcToon()));
    const c = new THREE.Mesh(crystalClusterGeo(lo).clone().scale(1.35, 1.35, 1.35), new THREE.MeshBasicMaterial({ color: 0x7dffc0, vertexColors: true }));
    c.position.y = 0.08; glow(c); g.add(c);
  } else { // Bonsai: glazed pot, moss soil, gnarled trunk & layered sculpted foliage pads
    const P: THREE.BufferGeometry[] = [
      fGrad(new THREE.CylinderGeometry(0.2, 0.15, 0.15, 10).translate(0, 0.075, 0), 0x623a22, 0x9c6642, 0, 0.15, 0.2),
      ...mossCushion(0.16, 0.05, 1, 0x265a2e, 0x5ca84c, true).map(m => m.translate(0, 0.14, 0)),
      fGrad(new THREE.CylinderGeometry(0.032, 0.055, 0.34, 6).rotateZ(-0.22).translate(0.03, 0.28, 0), 0x3e281a, 0x745036, 0.14, 0.46, 0.2),
      fGrad(new THREE.IcosahedronGeometry(0.22, 1).scale(1.15, 0.55, 1).translate(0.1, 0.44, 0), 0x1e5628, 0x6ec052, 0.32, 0.56, 0.3),
      fGrad(new THREE.IcosahedronGeometry(0.14, 1).scale(1.1, 0.52, 1).translate(-0.08, 0.38, 0.06), 0x1e5628, 0x62b44c, 0.3, 0.46, 0.3),
    ];
    g.add(new THREE.Mesh(fMerge(P), vcToon()));
  }
  return g;
}
