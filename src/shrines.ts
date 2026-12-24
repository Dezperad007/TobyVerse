/* NB29 #4: Rune lore shrines in the hub. Four plinths in a circle around a small Quantum Spiral mosaic. A rune
   the player has earned slots into its shrine on approach, plays a short lore scene, and lights a quarter of the
   spiral. Progress: save.flags "nb29:shrine:<rune>". Rune ownership comes from the game's derived rune checks. */
import * as THREE from 'three';
import { runeTablet, SCROLL_RUNES, type RuneId } from './scrollrunes';
import { glow, GQ } from './gfx';
import { shrineGemGeo } from './itemart';
import type { Line } from './story';
export const SHRINE_LORE: Partial<Record<RuneId, Line[]>> = {
  toby: [{ who: 'narrator', text: 'TOBY, the first rune. Family: the pond that raised every toad who ever looked up at the stars.' }, { who: 'sensei', text: 'We never walked alone. Every step on the Spiral was taken together.' }, { who: 'narrator', text: 'The first quarter of the Quantum Spiral wakes.' }],
  taboshi: [{ who: 'narrator', text: 'TABOSHI, the second rune. Growth: a single leaf that became a whole garden.' }, { who: 'hasu', text: 'Leaf feet, little steps, bigger every season!' }, { who: 'narrator', text: 'The second quarter of the Quantum Spiral wakes.' }],
  patience: [{ who: 'narrator', text: 'PATIENCE, the third rune. Loyalty: the calm that waits for the dark crust before crossing the fire.' }, { who: 'sensei', text: 'The hack was loud. Patience was louder.' }, { who: 'narrator', text: 'The third quarter of the Quantum Spiral wakes.' }],
  satoswap: [{ who: 'narrator', text: 'SATOSWAP, the fourth rune. Liquidity: what flows freely cannot be counterfeited.' }, { who: 'sat0', text: 'transmission // four of four. the spiral is whole. look past the garden for a fifth leaf.' }, { who: 'narrator', text: 'The Quantum Spiral is complete.' }],
};
export interface ShrEnv { wg(): THREE.Group; spot(avoid: THREE.Vector3[]): { p: THREE.Vector3; n: THREE.Vector3 } | null; ground(dir: THREE.Vector3): { p: THREE.Vector3; n: THREE.Vector3 } | null; planetC(): THREE.Vector3;
  owned(id: RuneId): boolean; flags(): Record<string, boolean>; mark(k: string): void; play(l: Line[], cb?: () => void): void; busy(): boolean; player(): THREE.Vector3; say(m: string, ms?: number): void; sfx(k: string): void; addSolid(o: THREE.Object3D): void }
interface Shrine { id: RuneId; g: THREE.Group; p: THREE.Vector3; lit: boolean; tablet: THREE.Group | null; hintT: number }
export class Shrines {
  list: Shrine[] = []; center: THREE.Vector3 | null = null; spiral: THREE.Mesh[] = []; plays = 0;
  constructor(private e: ShrEnv) {}
  build(avoid: THREE.Vector3[]) {
    this.list = []; this.spiral = []; this.center = null; const c = this.e.spot(avoid); if (!c) return; this.center = c.p.clone();
    const n = c.n, C = this.e.planetC(), t = new THREE.Vector3(1, 0, 0).cross(n); if (t.lengthSq() < 0.01) t.set(0, 0, 1).cross(n); t.normalize(); const b = n.clone().cross(t);
    const R = 3.4, f = this.e.flags();
    SCROLL_RUNES.forEach((r, i) => { const a = i / 4 * Math.PI * 2 + Math.PI / 4; const dir = c.p.clone().addScaledVector(t, Math.cos(a) * R).addScaledVector(b, Math.sin(a) * R).sub(C).normalize(); const s = this.e.ground(dir); if (!s) return;
      const lit = !!f['nb29:shrine:' + r.id]; const g = new THREE.Group(); g.name = 'nb29shrine'; g.position.copy(s.p); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), s.n);
      const sh: Shrine = { id: r.id, g, p: s.p.clone(), lit, tablet: null, hintT: -99 }; this.setTablet(sh); this.e.wg().add(g); this.e.addSolid(g); this.list.push(sh); });
    /* the spiral mosaic: 32 studs on a golden-angle spiral, a quarter per rune */
    const N = GQ.level === 'low' ? 24 : 32, geo = shrineGemGeo();
    for (let i = 0; i < N; i++) { const k = i / N, a = k * Math.PI * 5.5, r = 0.25 + k * 1.9; const dir = c.p.clone().addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r).sub(C).normalize(); const s = this.e.ground(dir); if (!s) continue;
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x2a3a40 })); m.name = 'nb29spiral'; m.position.copy(s.p).addScaledVector(s.n, 0.05); m.userData.q = Math.min(3, Math.floor(k * 4)); this.e.wg().add(m); this.spiral.push(m); }
    this.paintSpiral();
  }
  private setTablet(sh: Shrine) {
    if (sh.tablet) { sh.g.remove(sh.tablet); } const owned = this.e.owned(sh.id);
    const tb = runeTablet(sh.id, sh.lit, GQ.level === 'low', true); tb.name = 'nb29tablet:' + sh.id; /* not "scrollRune:" so the Observatory's plaque checks stay untouched */
    if (!sh.lit) tb.traverse(o => { if (o !== tb && o.position.y >= 0.9 && o.parent === tb) o.visible = owned; });
    sh.g.add(tb); sh.tablet = tb;
  }
  private paintSpiral() { const lit = SCROLL_RUNES.map(r => !!this.e.flags()['nb29:shrine:' + r.id]); for (const m of this.spiral) { const on = lit[m.userData.q]; (m.material as THREE.MeshBasicMaterial).color.setHex(on ? [0x7fb4ff, 0x7dffa0, 0xff8a6a, 0x6ff0e8][m.userData.q] : 0x2a3a40); if (on) glow(m, false); } }
  litCount() { return this.list.filter(s => s.lit).length; }
  tick(time: number, paused: boolean) {
    if (paused || this.e.busy()) return; const pp = this.e.player();
    for (const s of this.list) { if (s.lit) continue; const d = s.p.distanceTo(pp); if (d > 2.6) continue;
      if (!this.e.owned(s.id)) { if (time - s.hintT > 10) { s.hintT = time; const r = SCROLL_RUNES.find(x => x.id === s.id)!; this.e.say(`An empty shrine for ${r.name} (${r.virtue}). Earn the rune and return.`, 3500); } continue; }
      s.lit = true; this.plays++; this.e.mark('nb29:shrine:' + s.id); this.e.sfx('key'); this.setTablet(s); this.paintSpiral();
      this.e.play(SHRINE_LORE[s.id] ?? []); break; }
  }
  state() { return { center: this.center?.toArray() ?? null, shrines: this.list.map(s => ({ id: s.id, p: s.p.toArray(), lit: s.lit, owned: this.e.owned(s.id) })), spiralLit: this.spiral.filter(m => (m.material as THREE.MeshBasicMaterial).color.getHex() !== 0x2a3a40).length, spiral: this.spiral.length, plays: this.plays }; }
}
