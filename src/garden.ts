/* NB29 #6: Hasu's garden at the tend-plot. After the hatch, every 30 Lotus Spores collected earn one planting
   (spores are never spent; the tallies stay intact). Stand on the plot and Spin to plant the next of six cosmetic
   plants. Plants unlock leaf-feet styles for Hasu (the Taboshi leaves stay; a style adds a blossom, dew or gold
   trim). Plantings: save.flags "nb29:plant:<i>". The chosen style is a device preference (localStorage). */
import * as THREE from 'three';
import { toon, glow, GQ } from './gfx';
import { fClean, lilyPad, lotusParts, lotusPetal, fernRosette, naturalRock, crystalClusterGeo, mossCushion, fMerge, fGrad, fPart, fLite } from './floraart';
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
/** merge that tolerates helpers which keep a uv attribute */
const gm = (P: THREE.BufferGeometry[]) => fMerge(P.map(g => { const c = fClean(g); c.deleteAttribute('uv'); if (!c.attributes.color) { const n = c.attributes.position.count, a = new Float32Array(n * 3).fill(1); c.setAttribute('color', new THREE.BufferAttribute(a, 3)); } g.dispose(); return c; }));
function plantMesh(i: number): THREE.Object3D {
  const g = new THREE.Group(), lo = fLite();
  const vcToon = () => toon(0xffffff, false, { vertexColors: true });
  const dew = (P: THREE.BufferGeometry[], n: number, r: number, y: number, c0 = 0x7fd8e8, c1 = 0xe8ffff) => { for (let k = 0; k < n; k++) { const a = k * 2.399 + i; P.push(fGrad(new THREE.SphereGeometry(0.022, lo ? 5 : 6, 4).translate(Math.cos(a) * r, y + 0.02 * (k % 2), Math.sin(a) * r), c0, c1, y - 0.02, y + 0.04, 0.05)); } };
  const soilRing = (P: THREE.BufferGeometry[], r = 0.26) => { for (const m of mossCushion(r, 0.05, i + 3, 0x2a5e30, 0x62ac4e, true)) P.push(m.translate(0, 0.0, 0));
    const n = lo ? 4 : 7; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + i; P.push(naturalRock(0.045, k + i, { detail: 0, sy: 0.5, baseCol: 0x5a6270, topCol: 0xa0aaba }).translate(Math.cos(a) * (r + 0.12), 0.015, Math.sin(a) * (r + 0.12))); } };
  const leaf = (len: number, w: number, a: number, tilt: number, x: number, y: number, z: number, c0 = 0x2f7a3a, c1 = 0x9fe08a) => lotusPetal(len, w, 0.025, tilt, c0, c1, lo ? 2 : 3).rotateY(a).translate(x, y, z);
  if (i === 0) { // Moon Lotus: notched veined pad, curved stem, three tiers of lavender petals, golden stamens & dew beads
    const P: THREE.BufferGeometry[] = [lilyPad(0.36, 0.03, 0.28, { segs: lo ? 10 : 14, rings: 2, lip: 0.02, veins: lo ? 5 : 8 }), fGrad(new THREE.CylinderGeometry(0.03, 0.045, 0.5, 6).translate(0, 0.25, 0), 0x245c30, 0x54a852, 0, 0.5, 0.15)];
    for (const lp of lotusParts(0.56, { baseCol: 0x8a6fe0, midCol: 0xd0bcff, tipCol: 0xf8f4ff, coreCol: 0xffe484, withCore: true })) P.push(lp.translate(0, 0.48, 0));
    if (!lo) { const n = 6; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + 0.5; P.push(lotusPetal(0.3, 0.14, 0.05, -0.2, 0x7a5fd0, 0xe6dcff, 3).rotateY(a).translate(0, 0.49, 0)); } }
    for (const sx of [-1, 1]) P.push(leaf(0.22, 0.09, sx * 1.2, -0.7, sx * 0.04, 0.12, 0.03));
    dew(P, lo ? 2 : 4, 0.24, 0.035);
    g.add(new THREE.Mesh(gm(P), vcToon()));
  } else if (i === 1) { // Spiral Fern: arching botanical fern rosette from a mossy pebble nest, with fiddlehead curls & dew
    const P: THREE.BufferGeometry[] = [...fernRosette(0.45, 3, lo)]; soilRing(P, 0.2);
    const n = lo ? 2 : 4; for (let k = 0; k < n; k++) { const a = k / n * Math.PI * 2 + 0.4; P.push(fGrad(new THREE.TorusGeometry(0.035, 0.013, 4, lo ? 6 : 8).rotateY(a).translate(Math.cos(a) * 0.08, 0.2, Math.sin(a) * 0.08), 0x3f8a3a, 0xb0ec8a, 0.16, 0.24, 0.1)); }
    dew(P, lo ? 2 : 4, 0.3, 0.06);
    g.add(new THREE.Mesh(gm(P), vcToon()));
  } else if (i === 2) { // Lantern Cap: flared ringed stem, glowing amber parasol with pale spots, tiny moss & pebble bed
    const P: THREE.BufferGeometry[] = [fGrad(new THREE.CylinderGeometry(0.04, 0.075, 0.36, 7).translate(0, 0.18, 0), 0xbca88e, 0xf6ebd8, 0, 0.36, 0.2),
      fGrad(new THREE.TorusGeometry(0.06, 0.014, 4, lo ? 6 : 9).rotateX(Math.PI / 2).translate(0, 0.27, 0), 0xd8c8a8, 0xfff4e0, 0.25, 0.29, 0.05)];
    soilRing(P, 0.16);
    for (const sx of [-1, 1]) P.push(leaf(0.16, 0.07, sx * 0.9 + 0.4, -0.8, 0, 0.0, 0));
    g.add(new THREE.Mesh(gm(P), vcToon()));
    const capP: THREE.BufferGeometry[] = [new THREE.SphereGeometry(0.26, lo ? 10 : 14, lo ? 6 : 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.72, 1)];
    const cap = new THREE.Mesh(gm(capP), new THREE.MeshBasicMaterial({ color: 0xffb44c }));
    cap.position.y = 0.35; glow(cap); g.add(cap);
    const sp: THREE.BufferGeometry[] = []; const ns = lo ? 4 : 7;
    for (let k = 0; k < ns; k++) { const a = k * 2.399, rr = 0.08 + 0.13 * ((k * 0.618) % 1); const yy = 0.35 + 0.72 * Math.sqrt(Math.max(0, 0.0676 - rr * rr)) + 0.006; sp.push(new THREE.SphereGeometry(0.028, 5, 3).scale(1, 0.4, 1).translate(Math.cos(a) * rr, yy, Math.sin(a) * rr)); }
    sp.push(new THREE.TorusGeometry(0.25, 0.012, 4, lo ? 10 : 16).rotateX(Math.PI / 2).translate(0, 0.352, 0));
    const spots = new THREE.Mesh(gm(sp), new THREE.MeshBasicMaterial({ color: 0xfff0c0 })); glow(spots, false); g.add(spots);
  } else if (i === 3) { // Sun Petal: tall stem with leaf pair, two rings of golden petals, seed disc with spiral seeds
    const P: THREE.BufferGeometry[] = [fGrad(new THREE.CylinderGeometry(0.032, 0.05, 0.72, 6).translate(0, 0.36, 0), 0x245a2a, 0x529c46, 0, 0.72, 0.15)];
    for (const sx of [-1, 1]) P.push(leaf(0.26, 0.11, sx > 0 ? 0.3 : Math.PI + 0.3, -0.55, 0, 0.3 + sx * 0.08, 0, 0x2a6a30, 0x7cc85a));
    soilRing(P, 0.15);
    const disc = fGrad(new THREE.CylinderGeometry(0.14, 0.15, 0.05, 12).rotateX(0.5).translate(0, 0.73, 0.02), 0x3a2210, 0x6a4424, 0.68, 0.8, 0.1); P.push(disc);
    const np = lo ? 10 : 14;
    for (let k = 0; k < np; k++) { const a = (k / np) * Math.PI * 2; P.push(lotusPetal(0.25, 0.085, 0.02, -0.1, 0xe8981a, 0xffe45a, 2).rotateY(a).rotateX(0.5).translate(0, 0.73, 0.02)); }
    if (!lo) for (let k = 0; k < 10; k++) { const a = (k / 10) * Math.PI * 2 + 0.3; P.push(lotusPetal(0.17, 0.07, 0.02, -0.35, 0xd07a10, 0xffd24a, 2).rotateY(a).rotateX(0.5).translate(0, 0.735, 0.025)); }
    const nsd = lo ? 5 : 9; for (let k = 0; k < nsd; k++) { const a = k * 2.399, rr = 0.03 + 0.08 * Math.sqrt(k / nsd); P.push(fPart(new THREE.SphereGeometry(0.014, 4, 3).translate(Math.cos(a) * rr, 0.768, 0.045 - Math.sin(a) * rr * 0.88), 0x1e140a)); }
    g.add(new THREE.Mesh(gm(P), vcToon()));
  } else if (i === 4) { // Jade Crystal: glowing jade cluster seated on a mineral rock ringed with moss, pebbles & tiny shards
    const P: THREE.BufferGeometry[] = [naturalRock(0.19, 2.3, { detail: 0, sy: 0.48, baseCol: 0x3e4852, topCol: 0x7a8896 }).translate(0, 0.06, 0)];
    soilRing(P, 0.2);
    g.add(new THREE.Mesh(gm(P), vcToon()));
    const cp: THREE.BufferGeometry[] = [crystalClusterGeo(lo).clone().scale(1.35, 1.35, 1.35)];
    if (!lo) for (let k = 0; k < 3; k++) { const a = k * 2.1 + 0.5; cp.push(new THREE.OctahedronGeometry(0.05, 0).scale(0.7, 1.8, 0.7).rotateZ(0.3 * (k - 1)).translate(Math.cos(a) * 0.2, 0.06, Math.sin(a) * 0.2)); }
    const c = new THREE.Mesh(gm(cp), new THREE.MeshBasicMaterial({ color: 0x7dffc0, vertexColors: false }));
    c.position.y = 0.08; glow(c); g.add(c);
  } else { // Tiny Bonsai: glazed footed pot with rim, moss soil, gnarled trunk with branch, layered foliage pads & tiny blossoms
    const P: THREE.BufferGeometry[] = [
      fGrad(new THREE.CylinderGeometry(0.2, 0.15, 0.14, lo ? 8 : 12).translate(0, 0.08, 0), 0x5a3420, 0x9c6642, 0.01, 0.15, 0.2),
      fGrad(new THREE.TorusGeometry(0.2, 0.018, 4, lo ? 8 : 14).rotateX(Math.PI / 2).translate(0, 0.15, 0), 0x7a4a2a, 0xc08a5a, 0.13, 0.17, 0.05),
      fPart(new THREE.CylinderGeometry(0.16, 0.17, 0.02, 8).translate(0, 0.01, 0), 0x4a2c1a),
      ...mossCushion(0.16, 0.05, 1, 0x265a2e, 0x5ca84c, true).map(m => m.translate(0, 0.14, 0)),
      fGrad(new THREE.CylinderGeometry(0.032, 0.055, 0.34, 6).rotateZ(-0.22).translate(0.03, 0.28, 0), 0x3e281a, 0x745036, 0.14, 0.46, 0.2),
      fGrad(new THREE.CylinderGeometry(0.016, 0.026, 0.18, 5).rotateZ(0.9).translate(-0.06, 0.34, 0.04), 0x3e281a, 0x6a4a30, 0.3, 0.4, 0.2),
      fGrad(new THREE.IcosahedronGeometry(0.22, lo ? 0 : 1).scale(1.15, 0.55, 1).translate(0.1, 0.44, 0), 0x1e5628, 0x6ec052, 0.32, 0.56, 0.3),
      fGrad(new THREE.IcosahedronGeometry(0.14, lo ? 0 : 1).scale(1.1, 0.52, 1).translate(-0.08, 0.38, 0.06), 0x1e5628, 0x62b44c, 0.3, 0.46, 0.3),
      fGrad(new THREE.IcosahedronGeometry(0.11, lo ? 0 : 1).scale(1.1, 0.5, 1).translate(0.02, 0.52, -0.05), 0x245e2a, 0x7ccc5a, 0.46, 0.58, 0.3),
    ];
    const nb = lo ? 2 : 5; for (let k = 0; k < nb; k++) { const a = k * 2.399; P.push(fPart(new THREE.SphereGeometry(0.02, 5, 3).translate(0.1 + Math.cos(a) * 0.16, 0.5, Math.sin(a) * 0.14), k % 2 ? 0xffb0d8 : 0xfff0f6)); }
    g.add(new THREE.Mesh(gm(P), vcToon()));
  }
  return g;
}
