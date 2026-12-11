/* NB29 #5: Orbit-slingshot gravity rings. From Act II (Door II open) a gravity ring floats above the hub garden.
   Jump into it and it catches you; a bright window pulses (0.45-0.8 s). Press Jump in the window for a PERFECT
   slingshot: a strong curved fling around the planet and the hidden Sling Star. Early/late = a weaker fling.
   Do nothing and the ring drops you after 1.4 s. Star: save.flags "nb29:sling:<world>". */
import * as THREE from 'three';
import { glow, GQ } from './gfx';
export const WIN0 = 0.45, WIN1 = 0.8, HOLD = 1.4;
export interface SlingEnv { wg(): THREE.Group; world(): string; open(): boolean; spot(): { p: THREE.Vector3; n: THREE.Vector3 } | null; planetC(): THREE.Vector3; flags(): Record<string, boolean>; mark(k: string): void; say(m: string, ms?: number): void; sfx(k: string): void; burst(p: THREE.Vector3, n: THREE.Vector3, c: number, k: number): void }
export class Sling {
  ring: THREE.Group | null = null; c: THREE.Vector3 | null = null; n: THREE.Vector3 | null = null; hold = -1; cool = 0; last: { perfect: boolean; t: number } | null = null; flings = 0;
  private glowM: THREE.MeshBasicMaterial | null = null;
  constructor(private e: SlingEnv) {}
  build() { this.ring = null; this.c = null; this.hold = -1; if (!this.e.open()) return; const s = this.e.spot(); if (!s) return;
    const g = new THREE.Group(); g.name = 'nb29sling'; this.c = s.p.clone().addScaledVector(s.n, 3.2); this.n = s.n.clone(); g.position.copy(this.c); g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.n.clone().cross(new THREE.Vector3(0, 1, 0)).lengthSq() > 0.01 ? s.n.clone().cross(new THREE.Vector3(0, 1, 0)).normalize() : new THREE.Vector3(1, 0, 0));
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.12, 8, GQ.level === 'low' ? 24 : 48), new THREE.MeshBasicMaterial({ color: 0x9fd8ff })); glow(ring); g.add(ring);
    const inner = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.05, 6, GQ.level === 'low' ? 20 : 40), new THREE.MeshBasicMaterial({ color: 0x3a5a8a })); g.add(inner); this.glowM = inner.material as THREE.MeshBasicMaterial;
    this.e.wg().add(g); this.ring = g; }
  /** after physics each frame: catch, hold, release. Returns true while it holds the player (caller freezes them at the centre) */
  tick(dt: number, time: number, p: THREE.Vector3, v: THREE.Vector3, grounded: boolean, jumpEdge: boolean, face: THREE.Vector3): boolean {
    if (!this.ring || !this.c) return false; this.ring.rotation.z += dt * 0.6; this.cool = Math.max(0, this.cool - dt);
    if (this.hold < 0) { if (this.cool <= 0 && !grounded && p.distanceTo(this.c) < 1.7) { this.hold = 0; this.e.sfx('blip'); } else { this.glowM!.color.setHex(0x3a5a8a); return false; } }
    this.hold += dt; const inWin = this.hold >= WIN0 && this.hold <= WIN1; this.glowM!.color.setHex(inWin ? 0xfff0a0 : 0x6a8aff);
    p.copy(this.c); v.set(0, 0, 0);
    if (jumpEdge && this.hold > 0.05) { this.fling(inWin, p, v, face); return false; }
    if (this.hold > HOLD) { this.hold = -1; this.cool = 1.2; this.e.say('The ring let go. Press Jump while it glows gold.', 2500); return false; }
    return true;
  }
  private fling(perfect: boolean, p: THREE.Vector3, v: THREE.Vector3, face: THREE.Vector3) {
    const n = p.clone().sub(this.e.planetC()).normalize(); const t = face.clone().addScaledVector(n, -face.dot(n)); if (t.lengthSq() < 1e-4) t.set(1, 0, 0).addScaledVector(n, -n.x); t.normalize();
    v.copy(t).multiplyScalar(perfect ? 17 : 10).addScaledVector(n, perfect ? 13 : 8); this.hold = -1; this.cool = 1.5; this.flings++; this.last = { perfect, t: this.flings };
    this.e.sfx('launch'); this.e.burst(p, n, perfect ? 0xffe28a : 0x9fd8ff, perfect ? 26 : 10);
    if (perfect) { const k = 'nb29:sling:' + this.e.world(); if (!this.e.flags()[k]) { this.e.mark(k); this.e.say('PERFECT slingshot! You found the hidden Sling Star.', 4000); this.e.sfx('key'); } else this.e.say('Perfect slingshot!', 1800); }
    else this.e.say('Slingshot! Release while the ring glows gold for a perfect fling.', 2600);
  }
  state() { return { c: this.c?.toArray() ?? null, hold: this.hold, last: this.last, flings: this.flings }; }
}
