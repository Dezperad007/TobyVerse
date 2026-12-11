import { ACT6_MISSIONS } from './act6';
import { shareChip } from './sharehook';
import { ACT7_MISSIONS } from './act7';
import * as THREE from 'three';
import { save, persist, bestKey } from './save';
import type { Spot } from './planets';
import { ACT2_MISSIONS } from './act2';
import { ACT3_MISSIONS } from './act3';
import { ACT4_MISSIONS } from './act4';
import { LANTERNS, STONES, RACE, SG_SHROOMS, SG_RACE, EM_BRAZIERS, EM_SPRINT, RIFT_STONES } from './worlds';
// Mission engine (M1b): data-driven missions with ordered objectives, progress kept in save v3 (missions.prog),
// a HUD line + compass for the tracked objective, a mission board, and autosave on every step forward.
// The live game ships with no missions yet; Act I (M2) fills MISSIONS. Engine tests use the test-bed world.
export type ObjDef =
  | { kind: 'reach'; planet: number; spot: Spot; r?: number; label: string }
  | { kind: 'collect'; orbs: number[]; label: string }   // orb indices in the mission's world
  | { kind: 'flag'; flag: string; label: string }       // any story flag (boss beaten, talked to someone…)
  | { kind: 'spin'; planet: number; spot: Spot; r?: number; label: string }   // spin-attack within r of the spot
  | { kind: 'still'; planet: number; spot: Spot; r?: number; secs: number; label: string } // stand still there for secs
  | { kind: 'race'; planet: number; spots: Spot[]; alt?: number; time: number; label: string; ride?: boolean /* M7: only counts while riding Hasu */ }; // rings in order against the clock
export interface MissionDef { id: string; world: string; title: string; blurb: string; objectives: ObjDef[]; reward?: { flag?: string }; after?: string; side?: boolean; coop?: boolean /* M7: steps only count with a Keeper beside you (O) */ }
const dd = (v: [number, number, number]): Spot => ({ dir: v });
/** Act I: the Pond open world. Two required missions lead the way; side missions add a race and a mystery. */
export const MISSIONS: MissionDef[] = [
  { id: 'pond:lanterns', world: 'pond', title: 'Lily Lanterns', blurb: 'Three lily lanterns went dark around the Pond. Walk up to each one to wake it.', objectives: [
    { kind: 'reach', planet: 0, spot: dd(LANTERNS[0]), r: 3.2, label: 'Wake the sunrise lantern' },
    { kind: 'reach', planet: 0, spot: dd(LANTERNS[1]), r: 3.2, label: 'Wake the reed-side lantern' },
    { kind: 'reach', planet: 0, spot: dd(LANTERNS[2]), r: 3.2, label: 'Wake the deep-water lantern' },
    { kind: 'collect', orbs: [30, 31], label: 'Gather the lantern spores' }], reward: { flag: 'pondLanterns' } },
  { id: 'pond:hollow', world: 'pond', title: 'Into the Hollow Lily', after: 'pond:lanterns', blurb: 'A great lily bud floats past the shore. Ride the glowing current from the water into its open mouth.', objectives: [
    { kind: 'reach', planet: 4, spot: dd([0, -1, 0]), r: 7, label: 'Ride the current into the Hollow Lily' },
    { kind: 'collect', orbs: [24, 25, 26], label: 'Gather the spores inside' }], reward: { flag: 'pondHollow' } },
  { id: 'pond:race', world: 'pond', side: true, title: 'Reed Ring Run', blurb: 'Golden rings trail down from the meadow. Run through all six before time runs out. Hasu helps.', objectives: [
    { kind: 'race', planet: 0, spots: RACE.map(dd), alt: 1.5, time: 34, label: 'Run the rings' },
    { kind: 'collect', orbs: [32], label: 'Take the prize spore' }], reward: { flag: 'pondRace' } },
  { id: 'pond:echo', world: 'pond', side: true, title: 'Echo Stones', blurb: 'Old stones on the low banks hum when someone stands near. Visit all three and listen.', objectives: [
    { kind: 'reach', planet: 0, spot: dd(STONES[0]), r: 3, label: 'Find the low stone' },
    { kind: 'reach', planet: 0, spot: dd(STONES[1]), r: 3, label: 'Find the middle stone' },
    { kind: 'reach', planet: 0, spot: dd(STONES[2]), r: 3, label: 'Find the high stone' },
    { kind: 'collect', orbs: [33], label: 'Take what the stones uncovered' }], reward: { flag: 'pondEcho' } },
  // Sporegrove
  { id: 'sg:updraft', world: 'sporegrove', title: 'Ride the Updraft', blurb: 'A column of glowing spores rises from the Hollow to a turning cap isle. Step into it and let it carry you up.', objectives: [
    { kind: 'reach', planet: 5, spot: dd([0, 1, 0]), r: 6, label: 'Ride the updraft to the Cap Canopy' },
    { kind: 'collect', orbs: [24, 25, 26], label: 'Gather the canopy spores' }], reward: { flag: 'sgUpdraft' } },
  { id: 'sg:race', world: 'sporegrove', side: true, title: 'Spore Spiral Dash', blurb: 'Rings of light spiral down the Hollow. Run all six before they fade.', objectives: [
    { kind: 'race', planet: 0, spots: SG_RACE.map(dd), alt: 1.5, time: 26, label: 'Run the rings' },
    { kind: 'collect', orbs: [27], label: 'Take the prize spore' }], reward: { flag: 'sgRace' } },
  { id: 'sg:chorus', world: 'sporegrove', side: true, title: 'Mushroom Chorus', blurb: 'Three tall toadstools hum different notes. Stand by each one until they all sing together.', objectives: [
    { kind: 'reach', planet: 0, spot: dd(SG_SHROOMS[0]), r: 3, label: 'Wake the first toadstool' },
    { kind: 'reach', planet: 0, spot: dd(SG_SHROOMS[1]), r: 3, label: 'Wake the second toadstool' },
    { kind: 'reach', planet: 0, spot: dd(SG_SHROOMS[2]), r: 3, label: 'Wake the third toadstool' },
    { kind: 'collect', orbs: [28], label: 'Take what the chorus grew' }], reward: { flag: 'sgChorus' } },
  // Emberreach
  { id: 'em:bellows', world: 'emberreach', title: 'Wake the Bellows', blurb: 'The old braziers around the shore went cold. Warm each one so the forge can breathe again.', objectives: [
    { kind: 'reach', planet: 0, spot: dd(EM_BRAZIERS[0]), r: 3, label: 'Light the shore brazier' },
    { kind: 'reach', planet: 0, spot: dd(EM_BRAZIERS[1]), r: 3, label: 'Light the cinder-side brazier' },
    { kind: 'reach', planet: 0, spot: dd(EM_BRAZIERS[2]), r: 3, label: 'Light the deep brazier' },
    { kind: 'collect', orbs: [25, 26], label: 'Gather the warmed spores' }], reward: { flag: 'emBellows' } },
  { id: 'em:sprint', world: 'emberreach', side: true, title: 'Cinder Sprint', blurb: 'Rings hang over the cooling plates. Time your run between the hot pulses.', objectives: [
    { kind: 'race', planet: 0, spots: EM_SPRINT.map(dd), alt: 1.5, time: 26, label: 'Run the rings' },
    { kind: 'collect', orbs: [27], label: 'Take the prize spore' }], reward: { flag: 'emSprint' } },
  { id: 'em:drifter', world: 'emberreach', side: true, title: 'The Slag Drifter', blurb: 'A cooled isle drifts low around the shore with spores stuck to it. Jump aboard as it passes.', objectives: [
    { kind: 'collect', orbs: [22, 23, 24], label: 'Gather the drifter spores' }], reward: { flag: 'emDrifter' } },
  // Mirror Rift
  { id: 'rift:mirror', world: 'rift', side: true, title: 'Reflections', blurb: 'Three mirror stones stand behind the garden. Each shows the garden the right way round for a moment.', objectives: [
    { kind: 'reach', planet: 0, spot: dd(RIFT_STONES[0]), r: 3, label: 'Look into the first stone' },
    { kind: 'reach', planet: 0, spot: dd(RIFT_STONES[1]), r: 3, label: 'Look into the second stone' },
    { kind: 'reach', planet: 0, spot: dd(RIFT_STONES[2]), r: 3, label: 'Look into the third stone' },
    { kind: 'collect', orbs: [5], label: 'Take the true reflection' }], reward: { flag: 'riftMirror' } },
];
/** engine test missions, only in the dev test bed (world 'lab') */
export const DEV_MISSIONS: MissionDef[] = [
  { id: 'lab:first', world: 'lab', title: 'Test Run', blurb: 'Walk, gather, report.', objectives: [
    { kind: 'reach', planet: 0, spot: { dir: [0, 0.2, 1] }, r: 3, label: 'Walk to the marker' },
    { kind: 'collect', orbs: [0, 1], label: 'Gather the spores' },
    { kind: 'flag', flag: 'labReport', label: 'Report in' }], reward: { flag: 'labDone' } },
  { id: 'lab:second', world: 'lab', title: 'Second Run', blurb: 'Unlocked by the first.', after: 'lab:first', objectives: [
    { kind: 'reach', planet: 0, spot: { dir: [0, -1, 0] }, r: 3, label: 'Reach the far side' }] },
];
export interface MissionCtx {
  world(): string; player(): THREE.Vector3; orbGot(i: number): boolean; orbPos(i: number): THREE.Vector3 | null;
  spot(planet: number, s: Spot): THREE.Vector3; camera(): THREE.Camera; say(msg: string): void; sfx(k: 'collect' | 'key'): void;
  spotPN?(planet: number, s: Spot): { p: THREE.Vector3; n: THREE.Vector3 }; group?(): THREE.Object3D; time?(): number; spinning?(): boolean; stillT?(): number; riding?(): boolean; coop?(): boolean;
}
type Race = { key: string; w: string; rings: THREE.Mesh[]; pos: THREE.Vector3[]; i: number; t0: number; o: Extract<ObjDef, { kind: 'race' }> };
const ringGeo = new THREE.TorusGeometry(2.0, 0.16, 8, 32);
const $ = (id: string) => document.getElementById(id)!;
export class Missions {
  defs: MissionDef[]; private hud: HTMLElement; private board: HTMLElement; private last = ''; open = false; ang = 0;
  private t = new THREE.Vector3(); private v = new THREE.Vector3(); private race: Race | null = null;
  constructor(private ctx: MissionCtx, extra: MissionDef[] = []) {
    this.defs = [...MISSIONS, ...ACT2_MISSIONS, ...ACT3_MISSIONS, ...ACT4_MISSIONS, ...ACT6_MISSIONS, ...ACT7_MISSIONS, ...extra];
    this.hud = document.createElement('div'); this.hud.id = 'missionHud'; $('hud').appendChild(this.hud);
    this.board = document.createElement('div'); this.board.id = 'mboard';
    this.board.innerHTML = `<div id="mbBox"><div id="mbTop"><b>Missions</b> <span id="mbWorld"></span><button id="mbClose">CLOSE ✕</button></div><div id="mbList"></div></div>`;
    document.body.appendChild(this.board); $('mbClose').onclick = () => this.close();
    this.board.addEventListener('click', e => { if (e.target === this.board) this.close(); });
  }
  here() { const w = this.ctx.world(); return this.defs.filter(d => d.world === w); }
  available(d: MissionDef) { return !save.missions.done[d.id] && (!d.after || !!save.missions.done[d.after]); }
  prog(d: MissionDef) { return save.missions.prog[d.id] ?? (save.missions.prog[d.id] = d.objectives.map(() => 0)); }
  need(o: ObjDef) { return o.kind === 'collect' ? o.orbs.length : 1; }
  current(d: MissionDef) { const p = this.prog(d); return d.objectives.findIndex((o, i) => (p[i] ?? 0) < this.need(o)); }
  active(): MissionDef | null { const d = this.defs.find(x => x.id === save.missions.active); return d && d.world === this.ctx.world() && !save.missions.done[d.id] ? d : null; }
  track(id: string) { const d = this.defs.find(x => x.id === id); if (!d || !this.available(d)) return false; save.missions.active = id; this.prog(d); persist(); this.render(); return true; }
  /** per-frame: advance the tracked mission, autosave each step, update the HUD line and compass */
  tick() {
    const d = this.active(); if (!d && this.race) this.clearRace(); if (!d) { if (this.last) { this.hud.innerHTML = ''; this.hud.style.display = 'none'; this.last = ''; } return; }
    const p = this.prog(d); let changed = false;
    if (d.coop && !this.ctx.coop?.()) { this.drawHud(); return; } /* M7: a co-op trial waits for a Keeper */
    for (let guard = 0; guard < d.objectives.length; guard++) {
      const i = this.current(d); if (i < 0) break; const o = d.objectives[i]; let v = p[i] ?? 0;
      if (o.kind === 'collect') v = o.orbs.filter(k => this.ctx.orbGot(k)).length;
      else if (o.kind === 'flag') v = save.flags[o.flag] ? 1 : 0;
      else if (o.kind === 'reach' && this.ctx.player().distanceTo(this.ctx.spot(o.planet, o.spot)) < (o.r ?? 3)) v = 1;
      else if (o.kind === 'race') v = this.raceTick(`${d.id}:${i}`, o);
      else if (o.kind === 'spin' && this.ctx.spinning?.() && this.ctx.player().distanceTo(this.ctx.spot(o.planet, o.spot)) < (o.r ?? 3)) v = 1;
      else if (o.kind === 'still' && this.ctx.player().distanceTo(this.ctx.spot(o.planet, o.spot)) < (o.r ?? 3) && (this.ctx.stillT?.() ?? 0) >= o.secs) v = 1;
      if (v !== p[i]) { p[i] = v; changed = true; }
      if (v < this.need(o)) break;
      save.flags[`m:${d.id}:${i}`] = true; /* props (lanterns, stones) light from these step flags */
      this.ctx.say(`✓ ${o.label}`); this.ctx.sfx('collect');
    }
    { const ci = this.current(d); if (this.race && (ci < 0 || d.objectives[ci].kind !== 'race')) this.clearRace(); }
    if (this.current(d) < 0) { save.missions.done[d.id] = true; save.missions.active = ''; if (d.reward?.flag) save.flags[d.reward.flag] = true; this.ctx.say(`Mission complete · ${d.title}`); this.ctx.sfx('key'); changed = true; if (!d.side) this.autoTrack(); }
    if (changed) persist(); // autosave: every objective step lands in the save (and the cloud, when logged in)
    this.drawHud();
  }
  /** compass target for the current objective (reach spot, or the nearest orb still needed) */
  target(): THREE.Vector3 | null {
    const d = this.active(); if (!d) return null; const i = this.current(d); if (i < 0) return null; const o = d.objectives[i];
    if (o.kind === 'reach' || o.kind === 'spin' || o.kind === 'still') return this.t.copy(this.ctx.spot(o.planet, o.spot));
    if (o.kind === 'race') return this.race ? this.t.copy(this.race.pos[this.race.i]) : null;
    if (o.kind === 'collect') { let best: THREE.Vector3 | null = null, bd = 1e9; const me = this.ctx.player();
      for (const k of o.orbs) { if (this.ctx.orbGot(k)) continue; const q = this.ctx.orbPos(k); if (q && q.distanceTo(me) < bd) { bd = q.distanceTo(me); best = q; } }
      return best ? this.t.copy(best) : null; }
    return null;
  }
  private drawHud() {
    const d = this.active(); if (!d) return; const i = this.current(d); const o = i >= 0 ? d.objectives[i] : null; if (!o) return;
    const p = this.prog(d); const rc = o.kind === 'race' ? this.race : null;
    const cnt = o.kind === 'collect' ? ` (${p[i] ?? 0}/${o.orbs.length})` : rc ? ` (ring ${rc.i + 1}/${rc.pos.length}${rc.i > 0 ? ` · ${Math.max(0, Math.ceil(rc.o.time - (this.now() - rc.t0)))} s` : ''})` : ''
    const near = o.kind === 'still' && this.ctx.player().distanceTo(this.ctx.spot(o.planet, o.spot)) < (o.r ?? 3);
    const cnt2 = near && o.kind === 'still' ? ` (${Math.min(o.secs, Math.floor(this.ctx.stillT?.() ?? 0))}/${o.secs} s)` : cnt + (d.coop && !this.ctx.coop?.() ? ' · bring a Keeper (O)' : '') + (o.kind === 'race' && o.ride && !this.ctx.riding?.() ? ' · ride Hasu (R)' : '');
    const tg = this.target(); const m = tg ? Math.round(tg.distanceTo(this.ctx.player())) : -1;
    const html = `<b>${d.title}</b> · ${o.label}${cnt2}${tg ? ` <span class="mArrow">▲</span> <span class="mDist">${m} m</span>` : ''}`;
    if (html !== this.last) { this.hud.innerHTML = html; this.hud.style.display = 'block'; this.last = html; }
    if (tg) { // compass: camera space, straight ahead = up on screen; only the arrow's transform changes per frame
      this.v.copy(tg).applyMatrix4(this.ctx.camera().matrixWorldInverse); this.ang = Math.atan2(this.v.x, -this.v.z);
      (this.hud.querySelector('.mArrow') as HTMLElement).style.transform = `rotate(${this.ang.toFixed(2)}rad)`;
    }
  }
  private now() { return this.ctx.time ? this.ctx.time() : performance.now() / 1000; }
  /** auto-track: on entering a world with nothing tracked there, pick up its first open required mission */
  autoTrack() { if (this.active()) return; const d = this.here().find(x => !x.side && this.available(x)); if (d) this.track(d.id); }
  raceState() { return this.race ? { i: this.race.i, n: this.race.pos.length, t: this.race.i > 0 ? this.now() - this.race.t0 : 0, pos: this.race.pos.map(v => v.toArray()) } : null; }
  private raceTick(key: string, o: Extract<ObjDef, { kind: 'race' }>) {
    const w = this.ctx.world(); let r = this.race;
    if (!r || r.key !== key || r.w !== w || !r.rings[0]?.parent || (!!this.ctx.group && r.rings[0].parent !== this.ctx.group())) { /* a world reload replaces the world group: rings left on the old (detached) group are invisible, so rebuild */ this.clearRace(); r = this.race = this.buildRace(key, w, o); if (!r) return 0; }
    const now = this.now();
    if (o.ride && !this.ctx.riding?.()) { if (r.i > 0) { r.i = 0; this.ctx.say('Hasu has to carry you · back to the first ring'); this.paint(); } return 0; }
    if (r.i > 0 && now - r.t0 > o.time) { r.i = 0; this.ctx.say('Out of time · back to the first ring'); this.paint(); }
    if (this.hits(r.pos[r.i])) {
      if (r.i === 0) r.t0 = now; r.i++; this.ctx.sfx('collect');
      if (r.i >= r.pos.length) { const secs = now - r.t0; let best = 0; /* M8c: finish time, with a best kept on this device only (never in the synced save) */
        try { const k = bestKey(key); best = +(localStorage.getItem(k) || 0); if (!best || secs < best) localStorage.setItem(k, secs.toFixed(2)); } catch { /* private mode */ }
        this.ctx.say(`Finish · ${secs.toFixed(1)} s` + (best && secs >= best ? ` · best ${best.toFixed(1)} s` : best ? ` · new best (was ${best.toFixed(1)} s)` : ''));
        shareChip({ kind: 'race', id: key }, !best || secs < best ? `New best · ${secs.toFixed(1)} s` : `Race record · ${best.toFixed(1)} s`);
        this.clearRace(); return 1; }
      this.paint();
    }
    return 0;
  }
  /** ring hit: within 3.3 m of the ring centre, or passing through the ring's opening (within 2.4 m of its axis plane and inside the hoop) */
  private hits(q: THREE.Vector3) { const me = this.ctx.player(); if (me.distanceTo(q) < 3.3) return true;
    const r = this.race!; const k = r.pos.indexOf(q); const ring = r.rings[k]; if (!ring) return false;
    const n = this.v.copy(new THREE.Vector3(0, 0, 1)).applyQuaternion(ring.getWorldQuaternion(new THREE.Quaternion())); const d = this.t.copy(me).sub(q);
    const along = d.dot(n); if (Math.abs(along) > 2.4) return false; return d.addScaledVector(n, -along).length() < 2.4; }
  private buildRace(key: string, w: string, o: Extract<ObjDef, { kind: 'race' }>): Race | null {
    const g = this.ctx.group?.(); if (!g || !this.ctx.spotPN) return null;
    const pos: THREE.Vector3[] = [], ns: THREE.Vector3[] = [];
    for (const s of o.spots) { const { p, n } = this.ctx.spotPN(o.planet, s); pos.push(p.clone().addScaledVector(n, o.alt ?? 1.5)); ns.push(n.clone()); }
    const rings = pos.map((q, k) => {
      const m = new THREE.Mesh(ringGeo, new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, depthWrite: false }));
      m.position.copy(q); m.up.copy(ns[k]); const nx = pos[k + 1] ?? q.clone().multiplyScalar(2).sub(pos[k - 1] ?? q); m.lookAt(nx); m.name = 'raceRing'; g.add(m); return m;
    });
    const r: Race = { key, w, rings, pos, i: 0, t0: 0, o }; this.race = r; this.paint(); return r;
  }
  private paint() { const r = this.race; if (!r) return; r.rings.forEach((m, k) => { const mt = m.material as THREE.MeshBasicMaterial; m.visible = k >= r.i; mt.color.setHex(k === r.i ? 0xffd86b : 0xbff5e0); mt.opacity = k === r.i ? 1 : 0.35; m.scale.setScalar(k === r.i ? 1.1 : 0.85); }); }
  private clearRace() { if (!this.race) return; for (const m of this.race.rings) { m.parent?.remove(m); (m.material as THREE.Material).dispose(); } this.race = null; }
  openBoard() {
    const list = this.here(); if (!list.length) return false; this.open = true; this.render(); this.board.classList.add('show'); return true;
  }
  close() { this.open = false; this.board.classList.remove('show'); }
  private render() {
    if (!this.open) return; $('mbWorld').textContent = `${this.here().filter(d => save.missions.done[d.id]).length} / ${this.here().length} done`;
    $('mbList').innerHTML = this.here().map(d => { const done = !!save.missions.done[d.id], ok = this.available(d), on = save.missions.active === d.id; const p = this.prog(d);
      const steps = d.objectives.map((o, i) => `<li class="${(p[i] ?? 0) >= this.need(o) ? 'ok' : ''}">${o.label}</li>`).join('');
      return `<article class="${done ? 'done' : ok ? '' : 'locked'}"><h3><small class="mTag${d.side ? ' side' : ''}">${d.side ? 'Side' : 'Required'}</small> ${d.title}${done ? ' ✓' : on ? ' · tracking' : ''}</h3><p>${ok || done ? d.blurb : 'Finish the mission before this one first.'}</p><ul>${steps}</ul>${ok && !done && !on ? `<button data-m="${d.id}">TRACK</button>` : ''}</article>`; }).join('');
    $('mbList').querySelectorAll('button[data-m]').forEach(b => (b as HTMLButtonElement).onclick = () => this.track((b as HTMLElement).dataset.m!));
  }
}
