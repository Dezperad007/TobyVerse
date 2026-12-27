/* M16: Infinite Summerland (Phase 1) and the hidden fifth rune.
   - The Blue Lily-Pad Rune hides behind the Observatory in the Still-Water Garden. Finding it (save.flags.fifthRuneFound) opens
     the Observatory's Star-Relic vault, unlocks the Blue-Lotus shimmer trail (save.flags.lotusTrail, toggleable), a bonus
     memory card, and a one-of-a-kind sunlit portal to Infinite Summerland.
   - Infinite Summerland: one big streamed world (hub plaza + four spokes), the Quest Board (Chapter 1 main story through the
     mission engine + three date-seeded daily quests), Lotus Ring Dash, Lantern Relay and the Maker's Grove sandbox.
   Save: only flags and save.summer (daily progress + sandbox items) are written, and only when the player does something. */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { WorldDef } from './worlds';
import type { MissionDef } from './missions';
import type { Planet } from './planets';
import { makeLabel } from './planets';
import { part } from './propart';
import { lilyPad, lotusParts, naturalRock, mossCushion, cattailReedGeo, steppingStone, sculptedTree, pebbleSkirt, fLite, fMerge } from './floraart';
import { toon, glow, fireflies, GQ } from './gfx';
import { addSolidObj, addSolidStatic } from './solids';
import { runeTablet, runePiece, runeTexture, runeSvg, SCROLL_RUNES, paintRune } from './scrollrunes';
import { save, persist, bestKey } from './save';
import { chime } from './audio';
const V = THREE.Vector3;
const lab = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
export const SUMMER_ID = 'summerland';
export const SUMMER_R = 64;
type D3 = [number, number, number];
const nrm = (v: D3): D3 => { const l = Math.hypot(...v); return [v[0] / l, v[1] / l, v[2] / l]; };
/** landmark directions on the Summerland world (unit vectors from its centre) */
export const SL = {
  plaza: [0, 1, 0] as D3, spawn: nrm([0, 1, 0.13]), portal: nrm([0.06, 1, 0.24]), board: nrm([-0.16, 1, 0.07]), altar: nrm([0.16, 1, -0.06]),
  meadow: nrm([0, 0.72, -0.7]), lagoon: nrm([0.7, 0.72, 0]), terrace: nrm([0, 0.72, 0.7]), grove: nrm([-0.7, 0.72, 0]),
  lookout: nrm([0, 0.6, -0.8]),
};
const between = (a: D3, b: D3, t: number): D3 => nrm([a[0] + (b[0] - a[0]) * t, a[1] + (b[1] - a[1]) * t, a[2] + (b[2] - a[2]) * t]);
const around = (c: D3, r: number, k: number, n: number, ph = 0): D3 => { // a ring of n directions at angular radius r around c
  const C = new V(...c), t = new V().crossVectors(C, Math.abs(C.y) > 0.9 ? new V(1, 0, 0) : new V(0, 1, 0)).normalize(), b = new V().crossVectors(C, t);
  const a = ph + k / n * Math.PI * 2; return C.clone().addScaledVector(t, Math.cos(a) * r).addScaledVector(b, Math.sin(a) * r).normalize().toArray() as D3; };
export const RING_DASH: D3[] = Array.from({ length: 8 }, (_, k) => around(SL.lagoon, 0.13, k, 8, 0.4));
export const RELAY: D3[] = Array.from({ length: 6 }, (_, k) => around(SL.terrace, 0.12, k, 6, 0.2));
const DASH_START = around(SL.lagoon, 0.05, 0, 1, Math.PI), RELAY_START = around(SL.terrace, 0.03, 0, 1, Math.PI);
const MOTES: D3[] = Array.from({ length: 12 }, (_, k) => around(SL.plaza, 0.22 + (k % 3) * 0.12, k, 12, 0.3));

export const SUMMER_WORLD: WorldDef = {
  id: SUMMER_ID, act: 4, name: 'Infinite Summerland', subtitle: 'the open sunlit lands past the fifth rune', sky: 0x3a5a7a, open: true,
  planets: [{ id: 'summer', name: 'Infinite Summerland', shape: 'macro', pos: [0, 0, 0], size: SUMMER_R, amp: 2.4, theme: 'hub', color: 0x7fb85a, decor: { flowers: 46 },
    flats: [{ dir: SL.plaza, r: 0.26 }, { dir: SL.meadow, r: 0.1 }, { dir: SL.lagoon, r: 0.2 }, { dir: SL.terrace, r: 0.18 }, { dir: SL.grove, r: 0.16 }, { dir: SL.lookout, r: 0.07 }] }],
  spawn: { planet: 0, spot: { dir: SL.spawn }, look: { dir: SL.board } },
  orbs: [], glitches: [], nodes: [],
  pads: [
    { planet: 0, spot: { dir: around(SL.meadow, 0.06, 0, 3) }, kind: 'bounce' }, { planet: 0, spot: { dir: around(SL.meadow, 0.06, 1, 3) }, kind: 'bounce' }, { planet: 0, spot: { dir: around(SL.meadow, 0.06, 2, 3) }, kind: 'bounce' },
    { planet: 0, spot: { dir: around(SL.terrace, 0.06, 0, 2, 1.2) }, kind: 'bounce', power: 26 }, { planet: 0, spot: { dir: around(SL.terrace, 0.06, 1, 2, 1.2) }, kind: 'bounce', power: 26 },
  ],
  portals: [{ planet: 0, spot: { dir: SL.portal }, to: 'hub', label: 'Still-Water Garden', color: 0x4fb4fe }],
};
export const SUMMER_MISSIONS: MissionDef[] = [
  { id: 'summer:main', world: SUMMER_ID, title: 'Echoes of the Fifth Leaf', blurb: 'Chapter 1. The fifth rune opened a summer that never ends. Walk its four spokes, then let the four Scroll Runes ring together at the Summerland Altar.', objectives: [
    { kind: 'reach', planet: 0, spot: { dir: SL.lookout }, r: 5, label: 'Climb to the Sunpetal lookout (north)' },
    { kind: 'reach', planet: 0, spot: { dir: SL.lagoon }, r: 6, label: 'Wade into the Azure Lotus Lagoon (east)' },
    { kind: 'reach', planet: 0, spot: { dir: SL.terrace }, r: 6, label: 'Climb the Sky-Lantern Terrace (south)' },
    { kind: 'reach', planet: 0, spot: { dir: SL.grove }, r: 6, label: "Find the Maker's Grove (west)" },
    { kind: 'flag', flag: 'summerAltar', label: 'Spin at the Summerland Altar to resonate the four Scroll Runes' }], reward: { flag: 'summerCh1' } },
];
// ---------- daily quests (three per local day, seeded by the date) ----------
export interface Daily { id: string; label: string; need: number }
const DAILY_POOL: Daily[] = [
  { id: 'dash', label: 'Finish the Lotus Ring Dash', need: 1 }, { id: 'relay', label: 'Light the full Lantern Relay', need: 1 },
  { id: 'chime', label: "Place a chime stone in the Maker's Grove", need: 1 }, { id: 'motes', label: 'Collect 8 summer motes around the plaza', need: 8 },
  { id: 'bounce', label: 'Bounce 5 times on Summerland pads', need: 5 }, { id: 'play', label: 'Play 5 notes on the chime stones', need: 5 },
];
export const today = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export function dailyFor(date: string): Daily[] { let h = 2166136261; for (const c of date) h = Math.imul(h ^ c.charCodeAt(0), 16777619); const pool = DAILY_POOL.slice(), out: Daily[] = [];
  while (out.length < 3) { h = Math.imul(h ^ (h >>> 13), 1274126177) >>> 0; out.push(pool.splice(h % pool.length, 1)[0]); } return out; }
interface SummerSave { daily?: { date: string; prog: Record<string, number> }; items?: { k: 'lantern' | 'chime' | 'pad'; d: D3 }[] }
const S = (): SummerSave => ((save as any).summer ??= {});
const dailyState = () => { const s = S(), d = today(); if (!s.daily || s.daily.date !== d) return { date: d, prog: {} as Record<string, number> }; return s.daily; };

// ---------- art helpers ----------
const cyl = (rt: number, rb: number, h: number, s = 12) => new THREE.CylinderGeometry(rt, rb, h, s);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
const body = (P: THREE.BufferGeometry[]) => { const m = new THREE.Mesh(mergeGeometries(P)!, toon(0xffffff, false, { vertexColors: true })); P.forEach(g => g.dispose()); return m; };
const basic = (c: number, o: Partial<THREE.MeshBasicMaterialParameters> = {}) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false, ...o });
/** NB40: a hex roof (concave, upturned at the six corners), double-faced; corners line up with the columns */
function hexRoof(r0: number, r1: number, y0: number, y1: number, lift: number, col: number, under: number, lo: boolean): THREE.BufferGeometry[] {
  const prof: number[][] = []; for (let i = 0; i <= 5; i++) { const t = i / 5; prof.push([r0 + (r1 - r0) * t, y0 + (y1 - y0) * (1 - Math.pow(1 - t, 1.8))]); }
  const mk = (pts: number[][], dy: number, c: number) => { const g = new THREE.LatheGeometry(pts.map(([r, y]) => new THREE.Vector2(r, y + dy)), lo ? 12 : 36, Math.PI / 6); const q = g.attributes.position;
    for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), r = Math.hypot(x, z); if (r < 1e-4) continue; const phi = Math.atan2(x, z) - Math.PI / 6, m = ((phi % (Math.PI / 3)) + Math.PI / 3) % (Math.PI / 3), off = Math.abs(m - Math.PI / 6);
      const hexK = Math.cos(Math.PI / 6) / Math.cos(off), s = Math.max(0, (r - r1) / (r0 - r1)); q.setX(i, x * hexK); q.setZ(i, z * hexK); q.setY(i, q.getY(i) + lift * Math.pow(off / (Math.PI / 6), 2) * s * s); }
    g.computeVertexNormals(); return part(g, c); };
  return [mk(prof, 0, col), mk(prof.slice().reverse(), -0.12, under)];
}
function pavilion(): THREE.Mesh { const P: THREE.BufferGeometry[] = [], lo = GQ.level === 'low'; const jade = 0x5fae8a, jadeD = 0x3f7a62, stone = 0xd8cfb8, gold = 0xd8b04a, roof = 0x3f8a6a, roofD = 0x2a5a48, wood = 0x8a3a2a, blk = 0x1e2a26;
  const C: [number, number][] = []; for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; C.push([Math.sin(a) * 6.2, Math.cos(a) * 6.2]); }
  for (const [x, z] of C) { P.push(part(box(0.9, 0.35, 0.9).translate(x, 0.17, z), stone), part(cyl(0.38, 0.42, 0.12, lo ? 10 : 16).translate(x, 0.41, z), 0xc8bca0));
    P.push(part(cyl(0.36, 0.36, 0.34, lo ? 10 : 16).translate(x, 0.64, z), blk), part(cyl(0.3, 0.34, 3.74, lo ? 10 : 16).translate(x, 2.68, z), jade));
    for (const y of lo ? [1.2] : [0.82, 1.2, 4.3]) P.push(part(new THREE.TorusGeometry(y === 0.82 ? 0.365 : 0.34, 0.05, 5, lo ? 10 : 16).rotateX(Math.PI / 2).translate(x, y, z), gold));
    P.push(part(box(0.8, 0.3, 0.8).translate(x, 4.65, z), stone)); }
  for (let k = 0; k < 6; k++) { const [ax, az] = C[k], [bx, bz] = C[(k + 1) % 6], mx = (ax + bx) / 2, mz = (az + bz) / 2, L = Math.hypot(bx - ax, bz - az), yaw = Math.atan2(bx - ax, bz - az) - Math.PI / 2;
    P.push(part(box(L + 0.5, 0.34, 0.4).rotateY(yaw).translate(mx, 4.92, mz), wood), part(box(L - 0.5, 0.08, 0.14).rotateY(yaw).translate(mx, 4.5, mz), 0x6a2a1e));
    if (!lo) for (let i = 1; i < 16; i++) { const t = i / 16; P.push(part(box(0.035, 0.24, 0.05).translate(ax + (bx - ax) * t, 4.62, az + (bz - az) * t), 0x6a2a1e)); } /* a slim lattice frieze under the beam */ }
  P.push(...hexRoof(7.9, 3.1, 5.05, 6.45, 0.55, roof, roofD, lo), part(cyl(3.0, 3.1, 0.5, lo ? 12 : 24).translate(0, 6.65, 0), jade), part(new THREE.TorusGeometry(3.05, 0.06, 4, lo ? 16 : 36).rotateX(Math.PI / 2).translate(0, 6.85, 0), gold));
  P.push(...hexRoof(4.4, 0.45, 6.9, 8.1, 0.35, roof, roofD, lo));
  P.push(part(cyl(0.12, 0.16, 0.7, 10).translate(0, 8.4, 0), gold), part(new THREE.SphereGeometry(0.42, 12, 10).translate(0, 8.95, 0), gold), part(cone(0.1, 0.5, 8).translate(0, 9.55, 0), gold));
  if (!lo) { for (const y of [8.2, 8.4, 8.6]) P.push(part(new THREE.TorusGeometry(0.2, 0.04, 4, 12).rotateX(Math.PI / 2).translate(0, y, 0), gold));
    for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; for (const [r0, r1, y0, y1, lf] of [[7.9, 3.1, 5.05, 6.45, 0.55], [4.4, 0.45, 6.9, 8.1, 0.35]]) {
        const p0 = new THREE.Vector3(Math.sin(a) * r0, y0 + lf + 0.08, Math.cos(a) * r0), p1 = new THREE.Vector3(Math.sin(a) * r1, y1 + 0.08, Math.cos(a) * r1);
        P.push(part(new THREE.TubeGeometry(new THREE.QuadraticBezierCurve3(p0, new THREE.Vector3((p0.x + p1.x) / 2, (y0 + y1) / 2 + 0.25, (p0.z + p1.z) / 2), p1), 8, 0.09, 5), roofD));
        P.push(part(cone(0.1, 0.42, 6).rotateX(-0.9).rotateY(a).translate(p0.x, p0.y + 0.1, p0.z), gold)); } } }
  return body(P); }
function fountain(): THREE.Group { const g = new THREE.Group(); const P: THREE.BufferGeometry[] = []; const stone = 0xcfc6ae, jade = 0x4f9a7a, gold = 0xe8c060;
  P.push(part(cyl(3.0, 3.2, 0.6, 32).translate(0, 0.3, 0), stone), part(cyl(1.0, 1.3, 1.4, 16).translate(0, 1.0, 0), jade), part(cyl(1.8, 1.4, 0.35, 24).translate(0, 1.8, 0), stone));
  for (let k = 0; k < 10; k++) { const a = k / 10 * Math.PI * 2; P.push(part(new THREE.SphereGeometry(0.55, 8, 6).scale(0.5, 0.35, 1.2).translate(0, 2.35, 0.6).rotateX(-0.5).rotateY(a), gold)); }
  for (let k = 0; k < 6; k++) { const a = (k + 0.5) / 6 * Math.PI * 2; P.push(part(new THREE.SphereGeometry(0.45, 8, 6).scale(0.45, 0.4, 1.0).translate(0, 2.5, 0.35).rotateX(-0.9).rotateY(a), 0xffe08a)); }
  const b = body(P); b.name = 'lotusFountain'; g.add(b);
  const water = new THREE.Mesh(new THREE.CircleGeometry(2.8, 32), basic(0x7fd8ff, { transparent: true, opacity: 0.55, depthWrite: false })); water.rotation.x = -Math.PI / 2; water.position.y = 0.62; water.userData.noGround = true; g.add(water);
  const core = new THREE.Mesh(new THREE.SphereGeometry(0.35, 12, 8), basic(0xfff0a0)); core.position.y = 2.75; g.add(glow(core, false)); return g; }
function lanternPost(warm = 0xffc860): THREE.Group { const g = new THREE.Group(); const P: THREE.BufferGeometry[] = [];
  const lo = GQ.level === 'low', wd = 0x6a5a3a, br = 0xc8a04a;
  P.push(part(box(0.5, 0.2, 0.5).translate(0, 0.1, 0), 0xb8b0a0), part(box(0.36, 0.1, 0.36).translate(0, 0.25, 0), 0xc8c0b0), part(cyl(0.08, 0.1, 2.0, 8).translate(0, 1.2, 0), wd), part(box(0.5, 0.06, 0.5).translate(0, 2.27, 0), wd), part(box(0.5, 0.05, 0.5).translate(0, 2.83, 0), wd));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(box(0.05, 0.56, 0.05).translate(sx * 0.2, 2.55, sz * 0.2), wd));
  if (!lo) { for (const y of [0.6, 1.9]) P.push(part(cyl(0.11, 0.11, 0.05, 8).translate(0, y, 0), br)); for (let f = 0; f < 4; f++) for (const o of [-0.09, 0, 0.09]) P.push(part(box(0.018, 0.46, 0.015).translate(o, 2.55, 0.19).rotateY(f * Math.PI / 2), 0x3a2a1a));
    for (let f = 0; f < 4; f++) P.push(part(box(0.36, 0.018, 0.015).translate(0, 2.55, 0.19).rotateY(f * Math.PI / 2), 0x3a2a1a)); }
  P.push(part(box(0.66, 0.05, 0.66).translate(0, 2.87, 0), 0x6a2a1e), part(new THREE.ConeGeometry(0.47, 0.35, 4).rotateY(Math.PI / 4).translate(0, 3.06, 0), 0x8a3a2a), part(new THREE.SphereGeometry(0.06, 8, 6).translate(0, 3.27, 0), br));
  if (!lo) for (let i = 0; i < 4; i++) P.push(part(new THREE.ConeGeometry(0.03, 0.12, 4).translate(0, 0.06, 0).rotateX(0.8).translate(0, 2.88, 0.46).rotateY(i * Math.PI / 2 + Math.PI / 4), br));
  g.add(body(P)); const lamp = new THREE.Mesh(box(0.36, 0.5, 0.36), basic(warm)); lamp.position.y = 2.55; g.add(glow(lamp, false)); return g; }
function questBoard(): THREE.Group { const g = new THREE.Group(); const P: THREE.BufferGeometry[] = []; const wood = 0x7a5232, roof = 0x3f8a6a;
  P.push(part(box(0.7, 0.3, 2.6).translate(0, 0.15, 0), 0xcfc6ae), part(box(0.22, 2.6, 0.22).translate(0, 1.4, -1.1), wood), part(box(0.22, 2.6, 0.22).translate(0, 1.4, 1.1), wood), part(box(0.16, 1.5, 2.3).translate(0, 1.75, 0), 0x9a7048));
  P.push(part(box(1.3, 0.14, 3.0).translate(0, 2.8, 0).rotateZ(0), roof), part(new THREE.ConeGeometry(1.0, 0.5, 4).scale(1, 1, 1.9).rotateY(Math.PI / 4).translate(0, 3.1, 0), roof));
  const b = body(P); b.name = 'questBoardShrine'; g.add(b);
  const cv = document.createElement('canvas'); cv.width = 256; cv.height = 192; const c = cv.getContext('2d')!; c.fillStyle = '#efe0bc'; c.fillRect(0, 0, 256, 192); c.fillStyle = '#4a2e14'; c.font = '700 30px Fredoka, sans-serif'; c.textAlign = 'center'; c.fillText('QUEST BOARD', 128, 40);
  c.font = '500 19px Fredoka, sans-serif'; ['Chapter 1 · main story', 'Daily quests · 3 a day', 'Lotus Ring Dash · east', 'Lantern Relay · south'].forEach((t, i) => c.fillText(t, 128, 80 + i * 28));
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace;
  for (const sd of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(2.1, 1.35), basic(0xffffff, { map: t })); p.position.set(sd * 0.09, 1.75, 0); p.rotation.y = sd * Math.PI / 2; g.add(p); }
  return g; }
function altar(): THREE.Group { const g = new THREE.Group(); const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(2.2, 2.4, 0.3, 8).translate(0, 0.15, 0), 0xb8b0a0), part(cyl(1.6, 1.8, 0.3, 8).translate(0, 0.45, 0), 0xd8cfb8), part(cyl(0.7, 0.8, 1.0, 8).translate(0, 1.1, 0), 0x5fae8a), part(cyl(0.95, 0.8, 0.2, 8).translate(0, 1.7, 0), 0xd8b04a));
  if (GQ.level !== 'low') { for (let k = 0; k < 8; k++) P.push(part(new THREE.SphereGeometry(0.34, 8, 5).scale(0.55, 0.3, 1.1).rotateX(-0.35).translate(0, 0.66, 1.5).rotateY(k * Math.PI / 4 + Math.PI / 8), k % 2 ? 0xe8dcc0 : 0xd8b04a));
    for (const [y, r] of [[0.3, 2.3], [0.6, 1.7], [1.6, 0.86]]) P.push(part(new THREE.TorusGeometry(r, 0.04, 4, 32).rotateX(Math.PI / 2).rotateY(Math.PI / 8).translate(0, y, 0), 0xd8b04a)); }
  const b = body(P); b.name = 'summerAltar'; g.add(b);
  SCROLL_RUNES.forEach((r, k) => { const t = runeTablet(r.id, true, GQ.level !== 'high'); t.scale.setScalar(0.75); const a = k / 4 * Math.PI * 2 + Math.PI / 4; t.position.set(Math.sin(a) * 3.1, 0, Math.cos(a) * 3.1); t.rotation.y = a; g.add(t); });
  const lily = runePiece('lily', { lite: GQ.level !== 'high' }); lily.scale.setScalar(0.7); lily.position.y = 2.45; lily.userData.noGround = true; g.add(lily); (lily.userData as any).baseY = 2.45; /* NB26: the lily rune piece hovers over the altar */
  return g; }
function shrineStep(k: number): THREE.Mesh { const P: THREE.BufferGeometry[] = []; const st = [0xc8bca0, 0xb0a488, 0xd8cfb8];
  for (let i = 0; i < 3; i++) P.push(part(box(3 - i * 0.8, 0.5, 3 - i * 0.8).translate(0, 0.25 + i * 0.5, 0), st[i]));
  /* NB40: a small hokora on the top step: plinth, posts, plank walls, glowing shoji doors behind a lattice, a gabled copper roof with chigi and katsuogi, a shimenawa with shide and an offering box */
  const lo = GQ.level === 'low', wd = 0x7a5232, wdD = 0x5a3a22, rf = 0x3f8a6a, rfD = 0x2a5a48, gold = 0xd8b04a; void k; const E: THREE.BufferGeometry[] = [];
  P.push(part(box(1.1, 0.12, 0.9).translate(0, 1.56, 0), 0xa89c80), part(box(0.9, 0.06, 0.7).translate(0, 1.65, 0), wdD));
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(box(0.07, 0.72, 0.07).translate(sx * 0.4, 2.02, sz * 0.3), wd));
  P.push(part(box(0.8, 0.64, 0.04).translate(0, 2.0, -0.3), wd), part(box(0.04, 0.64, 0.56).translate(-0.4, 2.0, 0), wd), part(box(0.04, 0.64, 0.56).translate(0.4, 2.0, 0), wd), part(box(0.9, 0.08, 0.7).translate(0, 2.36, 0), wdD));
  E.push(part(box(0.7, 0.56, 0.02).translate(0, 2.0, 0.29), 0xffe6b0));
  if (!lo) { for (const x of [-0.23, -0.115, 0, 0.115, 0.23]) P.push(part(box(0.018, 0.56, 0.02).translate(x, 2.0, 0.31), 0x3a2418)); for (const y of [1.86, 2.0, 2.14]) P.push(part(box(0.7, 0.018, 0.02).translate(0, y, 0.31), 0x3a2418)); }
  else P.push(part(box(0.02, 0.56, 0.02).translate(0, 2.0, 0.31), 0x3a2418));
  for (const sz of [-1, 1]) { const T = new THREE.Matrix4().makeRotationX(sz * 0.55).setPosition(0, 2.6, sz * 0.24); P.push(part(new THREE.BoxGeometry(1.2, 0.06, 0.62).applyMatrix4(T), rf)); }
  P.push(part(new THREE.BoxGeometry(1.24, 0.08, 0.1).translate(0, 2.78, 0), rfD));
  for (const sx of [-1, 1]) for (const s of [-1, 1]) P.push(part(new THREE.BoxGeometry(0.03, 0.3, 0.06).translate(0, 0.15, 0).rotateX(s * 0.55).translate(sx * 0.6, 2.7, 0), 0x5a3a22)); /* chigi */
  if (!lo) for (const x of [-0.3, 0, 0.3]) P.push(part(new THREE.CylinderGeometry(0.045, 0.045, 0.2, 8).rotateX(Math.PI / 2).translate(x, 2.86, 0), gold)); /* katsuogi */
  const ra = new THREE.Vector3(-0.42, 2.32, 0.34), rb = new THREE.Vector3(0.42, 2.32, 0.34);
  P.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ra, new THREE.Vector3(0, 2.22, 0.36), rb]), 10, 0.03, 5), 0xd8c890));
  for (const x of [-0.2, 0.2]) for (let i = 0; i < 3; i++) P.push(part(new THREE.BoxGeometry(0.05, 0.07, 0.01).translate(x + (i % 2 ? 0.025 : -0.025), 2.19 - i * 0.07, 0.37), 0xf6f4ec));
  P.push(part(new THREE.BoxGeometry(0.32, 0.18, 0.2).translate(0, 1.71 - 0.12, 0.62), wdD), part(new THREE.BoxGeometry(0.34, 0.03, 0.22).translate(0, 1.69, 0.62), gold));
  const m = body(P); m.name = 'skyShrine'; const e = new THREE.Mesh(mergeGeometries(E)!, basic(0xffffff, { vertexColors: true })); E.forEach(g => g.dispose()); glow(e, false); e.userData.noGround = true; m.add(e); return m; }
function tree(k: number): THREE.Mesh {
  const leaf = k % 2 ? 0x56ae46 : 0x6ec454;
  const blossom = k % 3 === 0 ? 0xffd6e6 : 0xfff0a4;
  const P = sculptedTree(leaf, k + 7, { height: 2.35, trunkR: 0.32, barkLo: 0x422b1c, barkHi: 0x825e3e, blossomHex: blossom, lo: fLite() });
  const m = body(P); m.name = 'groveTree'; return m; }
function lotusPool(r: number): THREE.Group { const g = new THREE.Group(), lo = fLite(); const P: THREE.BufferGeometry[] = [];
  const n = lo ? 12 : 16;
  for (let k = 0; k < n; k++) { const a = (k / n) * Math.PI * 2 + 0.05 * Math.sin(k * 3.1), rr = r + 0.08 * Math.sin(k * 2.3);
    const sz = 0.38 + 0.1 * ((k * 7) % 3) / 2;
    P.push(naturalRock(sz, k + 3, { detail: lo ? 0 : 1, sy: 0.44, baseCol: k % 2 ? 0x7a7468 : 0x6a645a, topCol: k % 2 ? 0xd2cab6 : 0xbcb4a2 }).translate(Math.sin(a) * rr, 0.12, Math.cos(a) * rr));
    if (!lo && k % 4 === 0) for (const m of mossCushion(0.28, 0.11, k + 1, 0x2c6634, 0x68b454, true)) P.push(m.translate(Math.sin(a) * (rr + 0.18), 0.08, Math.cos(a) * (rr + 0.18)));
  }
  if (!lo) for (let c = 0; c < 3; c++) { const a = c * 2.1 + 0.5; const rd = cattailReedGeo(true).scale(0.62, 0.62, 0.62).rotateY(a).translate(Math.sin(a) * (r + 0.25), 0.02, Math.cos(a) * (r + 0.25)); P.push(rd); }
  // Floating notched lilypads on the water surface
  for (let k = 0; k < 5; k++) { const a = k * 2.4, rad = r * (0.46 + 0.1 * (k % 2));
    P.push(lilyPad(0.52 + 0.08 * (k % 2), 0.045, 0.28, { segs: lo ? 10 : 14, rings: 2, lip: 0.025 }).rotateY(a + 1).translate(Math.sin(a) * rad, 0.08, Math.cos(a) * rad)); }
  const rim = body(P); rim.name = 'poolRim'; g.add(rim);
  const w = new THREE.Mesh(new THREE.CircleGeometry(r - 0.16, 32), basic(0x5fc8f0, { transparent: true, opacity: 0.62, depthWrite: false })); w.rotation.x = -Math.PI / 2; w.position.y = 0.06; w.userData.noGround = true; g.add(w);
  // Real multi-petal glowing blue/blush lotus blossoms on the floating pads
  const E: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 5; k++) { const a = k * 2.4, rad = r * (0.46 + 0.1 * (k % 2));
    const blue = k % 2 === 1;
    for (const lp of lotusParts(0.56, { baseCol: blue ? 0x3a82c8 : 0xc06698, midCol: blue ? 0x62aee8 : 0xde8cb8, tipCol: blue ? 0xb4dcff : 0xf4cee2, coreCol: 0xf2c850, withCore: true }))
      E.push(lp.rotateY(a).translate(Math.sin(a) * rad, 0.125, Math.cos(a) * rad)); }
  const fls = new THREE.Mesh(fMerge(E), basic(0xffffff, { vertexColors: true })); fls.userData.noGround = true; g.add(glow(fls, false));
  return g; }
function hanging(col: number, r = 0.45): THREE.Group { const g = new THREE.Group(); const m = new THREE.Mesh(new THREE.SphereGeometry(r, 12, 10), basic(col)); g.add(glow(m, false));
  const cap = new THREE.Mesh(cyl(r * 0.5, r * 0.6, 0.12, 10), toon(0x8a3a2a)); cap.position.y = r * 0.95; g.add(cap); g.userData.noGround = true; return g; }
export function sandboxPiece(k: 'lantern' | 'chime' | 'pad'): THREE.Group {
  if (k === 'lantern') { const g = lanternPost(0xffd27a); g.name = 'sbLantern'; g.scale.setScalar(0.8); return g; }
  const g = new THREE.Group();
  if (k === 'chime') { const P: THREE.BufferGeometry[] = [naturalRock(0.52, 5.2, { detail: fLite() ? 0 : 1, sx: 0.82, sy: 1.18, sz: 0.82, baseCol: 0x5a7080, topCol: 0xb2ccd8 }).translate(0, 0.55, 0), ...pebbleSkirt(0.52, 4, 2.1, 0x7a92a2, 0x9ab2c0, fLite())]; g.add(body(P));
    const band = new THREE.Mesh(new THREE.TorusGeometry(0.42, 0.05, 6, 18), basic(0x9fe8ff)); band.rotation.x = Math.PI / 2; band.position.y = 0.7; g.add(glow(band, false)); g.name = 'sbChime'; }
  else { const m = new THREE.Mesh(cyl(0.9, 1.0, 0.22, 16), toon(0xffa23a)); m.position.y = 0.11; g.add(m); const r = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.07, 6, 20), basic(0xfff0a0)); r.rotation.x = Math.PI / 2; r.position.y = 0.24; g.add(glow(r, false)); g.name = 'sbPad'; }
  return g; }

// ---------- the hidden fifth rune (Still-Water Garden) ----------
/** M17: the Fifth-Leaf Sanctuary sits on the empty far side of the garden (the south pole, opposite the Observatory, Gate Stones and
 *  world portals): the stone lotus altar with the Blue Lily-Pad Rune, and beside it the ground where the Summerland arch rises */
export const FIFTH_DIR: D3 = nrm([0.04, -0.97, 0.24]);
export const SANCT_PORTAL_DIR: D3 = nrm([-0.04, -0.97, -0.22]);
export const FIFTH_HINT = 'Awaken all four runes to rouse the Fifth Leaf';
/** state: 'dormant' (fewer than four runes awake), 'ready' (claimable), 'awake' (claimed: stays on its altar, glowing) */
export function fifthPerch(state: 'dormant' | 'ready' | 'awake'): THREE.Group {
  const g = new THREE.Group(); g.name = 'fifthRunePerch'; const P: THREE.BufferGeometry[] = [];
  P.push(part(cyl(1.25, 1.4, 0.24, 16).translate(0, 0.12, 0), 0x8a94a6), part(cyl(0.95, 1.05, 0.2, 16).translate(0, 0.34, 0), 0xa8b2c2));
  P.push(part(cyl(0.55, 0.7, 0.3, 10).translate(0, 0.55, 0), 0x9aa4b4), part(cyl(0.25, 0.35, 0.6, 8).translate(0, 1.0, 0), 0x7a8498));
  for (let k = 0; k < 8; k++) P.push(part(new THREE.SphereGeometry(0.3, 6, 4).scale(0.5, 0.3, 1).translate(0, 1.35, 0.3).rotateX(-0.6).rotateY(k / 8 * Math.PI * 2), 0xb8c8d8));
  for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + Math.PI / 4; P.push(part(box(0.22, 0.9, 0.22).translate(Math.cos(a) * 1.15, 0.65, Math.sin(a) * 1.15), 0x7a8498), part(box(0.3, 0.1, 0.3).translate(Math.cos(a) * 1.15, 1.13, Math.sin(a) * 1.15), 0xd8b04a)); }
  const b = body(P); b.name = 'fifthPerchBody'; g.add(b);
  const rune = new THREE.Group(); rune.name = 'fifthRune'; rune.position.y = 1.95; rune.userData.noGround = true;
  const piece = runePiece('lily', { lite: GQ.level !== 'high', animate: false }); piece.scale.setScalar(0.62); rune.add(piece); /* NB26: the carved lily-pad rune piece */
  let disc = piece.children.find(c => c.name === 'runeGlyph') as THREE.Mesh; { const m = (disc.material as THREE.MeshBasicMaterial).clone(); piece.traverse(c => { if (c.name === 'runeGlyph') (c as THREE.Mesh).material = m; }); disc = disc as THREE.Mesh; }
  const halo = new THREE.Mesh(new THREE.RingGeometry(0.42, 0.5, 28), basic(0x6fb8ff, { side: THREE.DoubleSide })); rune.add(halo);
  const aura = new THREE.Mesh(new THREE.RingGeometry(0.56, 0.62, 32), basic(0xffd86b, { side: THREE.DoubleSide, transparent: true, opacity: 0.55, depthWrite: false })); aura.name = 'fifthAura'; rune.add(aura);
  for (let k = 0; k < 4; k++) { const sp = new THREE.Mesh(new THREE.SphereGeometry(0.07, 6, 4), basic(k % 2 ? 0xffd86b : 0x9fd8ff)); sp.name = 'fifthMote'; rune.add(sp); }
  g.add(rune); g.userData.rune = rune; g.userData.halo = halo; g.userData.aura = aura; g.userData.disc = disc;
  setFifthState(g, state); return g;
}
export function setFifthState(g: THREE.Group, state: 'dormant' | 'ready' | 'awake') {
  g.userData.state = state; const halo = g.userData.halo as THREE.Mesh, aura = g.userData.aura as THREE.Mesh, disc = g.userData.disc as THREE.Mesh;
  (disc.material as THREE.MeshBasicMaterial).color.setHex(state === 'dormant' ? 0x55657a : 0xa8e4ff);
  (halo.material as THREE.MeshBasicMaterial).color.setHex(state === 'dormant' ? 0x2a3a52 : state === 'awake' ? 0xbfe6ff : 0x6fb8ff);
  aura.visible = state === 'awake'; for (const c of (g.userData.rune as THREE.Group).children) if (c.name === 'fifthMote') c.visible = state === 'awake';
  if (state !== 'dormant') { glow(halo, false); if (state === 'awake') glow(aura, false); }
}
/** per-frame idle motion of the rune on its altar */
export function tickFifth(g: THREE.Group, t: number, dt: number) {
  const r = g.userData.rune as THREE.Group, st = g.userData.state; const sp = st === 'dormant' ? 0.25 : st === 'awake' ? 0.7 : 1.2;
  r.rotation.y += dt * sp; r.position.y = (st === 'dormant' ? 1.7 : 1.95) + Math.sin(t * (st === 'dormant' ? 0.8 : 1.6)) * (st === 'dormant' ? 0.03 : 0.08);
  if (st === 'awake') { const a = g.userData.aura as THREE.Mesh; a.scale.setScalar(1 + Math.sin(t * 1.3) * 0.06); let k = 0;
    for (const c of r.children) if (c.name === 'fifthMote') { const ang = t * 0.9 + k * Math.PI / 2; c.position.set(Math.cos(ang) * 0.75, Math.sin(t * 1.7 + k) * 0.18, Math.sin(ang) * 0.75); k++; } }
}
/** the sanctuary floor: a paved lotus ring under the altar and the Summerland arch */
export function sanctuaryFloor(r: number, Rs: number): THREE.Group { const g = new THREE.Group(); g.name = 'fifthSanctuary'; const P: THREE.BufferGeometry[] = [];
  /* M17: a thin paved cap that follows the planet's curve (no floating rim) */
  const th = r / Rs, y = (x: number) => Math.sqrt(Math.max(0, Rs * Rs - x * x)) - Rs;
  P.push(part(new THREE.SphereGeometry(Rs + 0.08, 56, 8, 0, Math.PI * 2, 0, th).translate(0, -Rs, 0), 0x6f7a8c));
  const tr = r - 0.35; P.push(part(new THREE.TorusGeometry(tr, 0.07, 5, 56).rotateX(Math.PI / 2).translate(0, y(tr) + 0.1, 0), 0xd8b04a));
  for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2, rr = r * 0.62; P.push(part(new THREE.SphereGeometry(0.5, 6, 4).scale(0.45, 0.12, 1).translate(0, y(rr) + 0.1, rr).rotateY(a), 0x5a8fc0)); }
  g.add(body(P)); return g; }

// ---------- the Summerland portal's own archway (built around the normal portal ring in the garden) ----------
export function summerArch(): THREE.Group { const g = new THREE.Group(); g.name = 'summerArch'; const P: THREE.BufferGeometry[] = []; const gold = 0xe8c060, ivory = 0xf0e6c8;
  const lo = GQ.level === 'low';
  for (const sd of [-1, 1]) { const x = sd * 2.15; P.push(part(cyl(0.24, 0.3, 3.9, lo ? 10 : 18).translate(x, 0.1, 0), ivory), part(new THREE.TorusGeometry(0.3, 0.06, 5, 12).rotateX(Math.PI / 2).translate(x, -0.6, 0), gold), part(box(0.7, 0.3, 0.7).translate(x, -1.7, 0), gold));
    P.push(part(new THREE.LatheGeometry([[0.001, -1.55], [0.42, -1.55], [0.4, -1.42], [0.33, -1.3], [0.001, -1.3]].map(([r, y]) => new THREE.Vector2(r, y)), lo ? 10 : 18).translate(x, 0, 0), gold), part(cyl(0.34, 0.34, 0.16, lo ? 10 : 18).translate(x, 1.98, 0), gold));
    if (!lo) { P.push(part(new THREE.TorusGeometry(0.27, 0.04, 5, 14).rotateX(Math.PI / 2).translate(x, 1.0, 0), gold)); for (let i = 0; i < 10; i++) { const a = i / 10 * Math.PI * 2; P.push(part(box(0.035, 2.6, 0.03).translate(0, 0.2, 0.275).rotateY(a).translate(x, 0, 0), 0xe0d4b0)); } } }
  P.push(part(new THREE.TorusGeometry(2.15, 0.2, 8, lo ? 30 : 48, Math.PI).translate(0, 2.05, 0), gold), part(new THREE.TorusGeometry(1.86, 0.08, 5, lo ? 24 : 40, Math.PI).translate(0, 2.05, 0), ivory));
  if (!lo) { for (let i = 1; i < 12; i++) { const a = i / 12 * Math.PI; P.push(part(box(0.035, 0.42, 0.42).rotateZ(a - Math.PI / 2).translate(Math.cos(a) * 2.15, 2.05 + Math.sin(a) * 2.15, 0), 0xb08830)); }
    for (const a of [0.55, Math.PI - 0.55]) { const x = Math.cos(a) * 1.86, y = 2.05 + Math.sin(a) * 1.86; P.push(part(cyl(0.008, 0.008, 0.5, 3).translate(x, y - 0.3, 0), 0xb03a2a), part(new THREE.SphereGeometry(0.11, 10, 8).translate(x, y - 0.6, 0), gold), part(box(0.16, 0.015, 0.02).translate(x, y - 0.63, 0.1), 0x3a2a10)); } } /* suzu bells */
  g.add(body(P));
  const key = new THREE.Mesh(new THREE.CircleGeometry(0.42, 24), basic(0xffffff, { map: runeTexture('lily', false), side: THREE.DoubleSide })); key.position.set(0, 4.25, 0.05); g.add(key);
  const petals = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(new Float32Array(Array.from({ length: 120 }, (_, i) => [Math.sin(i * 2.3) * 2.2, (i % 40) / 40 * 4 - 1.6, Math.cos(i * 1.7) * 0.6]).flat()), 3)),
    new THREE.PointsMaterial({ color: 0xffd86b, size: 0.14, transparent: true, opacity: 0.9, depthWrite: false, blending: THREE.AdditiveBlending }));
  petals.name = 'summerPetals'; g.add(petals); g.userData.petals = petals; return g; }

// ---------- Observatory Star-Relic vault ----------
export const VAULT_DIR: D3 = nrm([0, 0.55, -0.85]);
export function relicVault(open: boolean): THREE.Group {
  const g = new THREE.Group(); g.name = 'starRelicVault'; const P: THREE.BufferGeometry[] = []; const st = 0x8a94a8, lite = 0xb8c2d2, brass = 0xd8b04a;
  for (const sd of [-1, 1]) P.push(part(box(0.5, 3.0, 0.6).translate(sd * 1.4, 1.5, -0.4), lite), part(box(0.7, 0.3, 0.8).translate(sd * 1.4, 0.15, -0.4), st));
  P.push(part(box(3.4, 0.5, 0.8).translate(0, 3.2, -0.4), lite), part(box(2.4, 3.0, 0.2).translate(0, 1.5, -0.9), 0x2a3448), part(cyl(0.8, 0.9, 0.5, 12).translate(0, 0.25, 0), st), part(new THREE.TorusGeometry(0.85, 0.06, 5, 20).rotateX(Math.PI / 2).translate(0, 0.52, 0), brass));
  if (!open) P.push(part(box(2.4, 2.9, 0.3).translate(0, 1.5, -0.2), 0x6a7488));
  const b = body(P); b.name = 'vaultBody'; g.add(b);
  if (!open) { const mark = new THREE.Mesh(new THREE.CircleGeometry(0.3, 20), basic(0x2a4a6a, { map: runeTexture('lily', false) })); mark.position.set(0, 1.8, -0.04); g.add(mark); return g; }
  const relic = new THREE.Group(); relic.name = 'starRelic'; relic.position.y = 1.7; relic.userData.noGround = true;
  for (let k = 0; k < 8; k++) { const p = new THREE.Mesh(new THREE.SphereGeometry(0.3, 8, 6).scale(0.4, 0.25, 1), basic(k % 2 ? 0x6fb8ff : 0x3a72b0)); p.position.set(0, 0, 0.28); const h = new THREE.Group(); h.add(p); h.rotation.set(-0.5, k / 8 * Math.PI * 2, 0); relic.add(h); }
  const star = new THREE.Mesh(new THREE.OctahedronGeometry(0.22, 0), basic(0xfff0b0)); star.position.y = 0.25; relic.add(star); glow(relic, true); g.add(relic); g.userData.relic = relic;
  return g;
}
export const VAULT_TEXT = 'Star-Relic inscription: “four runes are four seasons of one pond. the fifth is the lily pad that holds them up. stand on it and the summer never ends.”';

// ---------- Blue-Lotus shimmer trail (Sensei and Hasu) ----------
/* M17 refine: smaller soft round motes, ~0.45 peak opacity, a third of the spawn rate, a per-mote fade, kept low and behind the heels,
   and off the bloom layer so it never flares on High */
let moteTex: THREE.Texture | null = null;
function softMote() { if (moteTex) return moteTex; const c = document.createElement('canvas'); c.width = c.height = 32; const x = c.getContext('2d')!; const gr = x.createRadialGradient(16, 16, 0, 16, 16, 16);
  gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.5, 'rgba(255,255,255,.92)'); gr.addColorStop(0.78, 'rgba(255,255,255,.45)'); gr.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = gr; x.fillRect(0, 0, 32, 32);
  moteTex = new THREE.CanvasTexture(c); moteTex.userData.keep = true; return moteTex; }
export class LotusTrail {
  pts: THREE.Points; private pos: Float32Array; private vel: Float32Array; private life: Float32Array; private base: Float32Array; private col: Float32Array; private alpha: Float32Array; private i = 0; private acc = 0; readonly N = 110; readonly LIFE = 2.2;
  private mat: THREE.ShaderMaterial;
  constructor(scene: THREE.Scene) {
    this.pos = new Float32Array(this.N * 3); this.vel = new Float32Array(this.N * 3); this.life = new Float32Array(this.N); this.col = new Float32Array(this.N * 3); this.base = new Float32Array(this.N * 3); this.alpha = new Float32Array(this.N); const c = new THREE.Color();
    /* NB31: clearer Blue-Lotus trail. Mostly blue lotus motes with a few warm ones, drawn with normal blending so they read on bright lava too */
    for (let i = 0; i < this.N; i++) { c.setHex(i % 4 ? 0x6fb6ff : 0xffe2a0); this.base.set([c.r, c.g, c.b], i * 3); this.pos[i * 3 + 1] = -9999; }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(this.pos, 3)); g.setAttribute('color', new THREE.BufferAttribute(this.col, 3)); g.setAttribute('aAlpha', new THREE.BufferAttribute(this.alpha, 1));
    this.mat = new THREE.ShaderMaterial({ vertexColors: true, uniforms: { uSize: { value: 0.62 }, uScale: { value: 400 }, uTex: { value: softMote() } }, transparent: true, depthWrite: false, toneMapped: false,
      vertexShader: 'attribute float aAlpha; varying float vA; varying vec3 vC; uniform float uSize; uniform float uScale; void main(){ vA = aAlpha; vC = color; vec4 mv = modelViewMatrix * vec4(position, 1.0); gl_PointSize = uSize * uScale / max(0.1, -mv.z); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform sampler2D uTex; varying float vA; varying vec3 vC; void main(){ float m = texture2D(uTex, gl_PointCoord).a; if (m < 0.02 || vA <= 0.0) discard; float core = smoothstep(0.45, 0.95, m); vec3 c = mix(vC, vec3(0.80, 0.91, 1.0), core * 0.35); gl_FragColor = vec4(c, m * vA); \n#include <colorspace_fragment> }' });
    this.pts = new THREE.Points(g, this.mat); this.pts.onBeforeRender = r => { this.mat.uniforms.uScale.value = r.getRenderTarget() ? r.getRenderTarget()!.height * 0.5 : (r.domElement.height * 0.5); };
    this.pts.frustumCulled = false; this.pts.name = 'lotusTrail'; scene.add(this.pts);
  }
  tick(dt: number, on: boolean, emitters: THREE.Vector3[], up: THREE.Vector3, speed: number, vel?: THREE.Vector3) {
    this.pts.visible = on; if (!on) return; this.acc += dt * (6 + Math.min(speed, 8) * 1.8);
    const back = new V(); if (vel && speed > 0.3) back.copy(vel).addScaledVector(up, -vel.dot(up)).normalize().multiplyScalar(-0.45);
    while (this.acc > 1) { this.acc -= 1; for (const e of emitters) { const k = this.i++ % this.N; const a = Math.random() * 6.283, r = 0.12 + Math.random() * 0.26, h = 0.06 + Math.random() * 0.45;
      this.pos.set([e.x + back.x + Math.cos(a) * r + up.x * h, e.y + back.y + up.y * h, e.z + back.z + Math.sin(a) * r + up.z * h], k * 3);
      this.vel.set([up.x * 0.25 + (Math.random() - 0.5) * 0.12, up.y * 0.25 + (Math.random() - 0.5) * 0.12, up.z * 0.25 + (Math.random() - 0.5) * 0.12], k * 3); this.life[k] = this.LIFE; } }
    for (let k = 0; k < this.N; k++) { if (this.life[k] <= 0) { this.alpha[k] = 0; continue; } this.life[k] -= dt; if (this.life[k] <= 0) { this.pos[k * 3 + 1] = -9999; this.alpha[k] = 0; continue; }
      const t = this.life[k] / this.LIFE; this.alpha[k] = Math.min(1, (1 - t) * 6) * Math.min(1, t * 1.6) * 0.9; for (let j = 0; j < 3; j++) { this.pos[k * 3 + j] += this.vel[k * 3 + j] * dt; this.col[k * 3 + j] = this.base[k * 3 + j]; } }
    (this.pts.geometry.attributes.position as THREE.BufferAttribute).needsUpdate = true; (this.pts.geometry.attributes.color as THREE.BufferAttribute).needsUpdate = true; (this.pts.geometry.attributes.aAlpha as THREE.BufferAttribute).needsUpdate = true;
  }
}

// ---------- Summerland runtime ----------
export interface SummerCtx {
  wg(): THREE.Group; planet(): Planet; player: { p: THREE.Vector3; v: THREE.Vector3; grounded: boolean }; up(): THREE.Vector3;
  say(m: string, ms?: number): void; sfx(k: string): void; time(): number; spinning(): boolean; mainStep(): number; label(t: string, c?: string, s?: number, sub?: string): THREE.Sprite;
}
const PENTA = [392, 440, 523.25, 587.33, 659.25, 783.99, 880];
const $ = (id: string) => document.getElementById(id);
export class Summerland {
  private items: { k: 'lantern' | 'chime' | 'pad'; d: D3; g: THREE.Group; near?: boolean }[] = [];
  private motes: { g: THREE.Object3D; p: THREE.Vector3; got: boolean }[] = [];
  private dash: { rings: THREE.Mesh[]; pos: THREE.Vector3[]; i: number; t0: number; count: number; on: boolean } | null = null;
  private relay: { l: { g: THREE.Group; p: THREE.Vector3; lit: boolean; m: THREE.MeshBasicMaterial }[]; t0: number; on: boolean } | null = null;
  private altarG: THREE.Group | null = null; private altarP = new V(); private boardP = new V(); private dashStart = new V(); private relayStart = new V();
  private hint = ''; private bounceCd = 0; open = false; private ui: HTMLElement; private btn: HTMLElement; private sb: HTMLElement; altarT = -1; lastDaily = '';
  constructor(private ctx: SummerCtx) {
    this.ui = document.createElement('div'); this.ui.id = 'sumBoard'; this.ui.innerHTML = '<div class="sbBox"><div class="sbTop"><b>Quest Board</b><span>Infinite Summerland</span><button id="sbClose">CLOSE ✕</button></div><div id="sbList"></div></div>'; document.body.appendChild(this.ui);
    this.ui.addEventListener('click', e => { if (e.target === this.ui || (e.target as HTMLElement).id === 'sbClose') this.close(); });
    this.btn = document.createElement('button'); this.btn.id = 'sumBtn'; this.btn.textContent = 'Quest Board'; this.btn.onclick = () => this.openBoard(); document.body.appendChild(this.btn);
    this.sb = document.createElement('div'); this.sb.id = 'sumSandbox'; this.sb.innerHTML = '<b>Maker’s Grove</b><button data-k="lantern">+ Lantern</button><button data-k="chime">+ Chime</button><button data-k="pad">+ Bounce pad</button><button data-k="move">Move nearest</button><button data-k="clear">Clear nearest</button>'; document.body.appendChild(this.sb);
    this.sb.addEventListener('click', e => { const k = (e.target as HTMLElement).dataset?.k; if (k) this.sandbox(k); });
  }
  /** build everything for the world (called before grounding so every piece sits flush) */
  build() {
    const wg = this.ctx.wg(), pl = this.ctx.planet(); this.items = []; this.motes = []; this.dash = null; this.relay = null; this.altarT = -1;
    const place = (o: THREE.Object3D, d: D3, lift = 0, face?: D3) => { const { p, n } = pl.spot({ dir: d }); o.position.copy(p).addScaledVector(n, lift); o.quaternion.setFromUnitVectors(new V(0, 1, 0), n);
      if (face) { const t = pl.spot({ dir: face }).p.sub(p); t.addScaledVector(n, -t.dot(n)); if (t.lengthSq() > 1e-4) { t.normalize(); const x = new V().crossVectors(n, t).normalize(); o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n))); } }
      wg.add(o); return { p, n }; };
    const solid = (o: THREE.Object3D, r: number, h: number, name: string) => { o.updateMatrixWorld(true); addSolidObj(o, r, h, name); };
    // central plaza: paving, pavilion, golden lotus fountain, lanterns, Quest Board, altar
    { const pav = new THREE.Mesh(new THREE.CircleGeometry(11, 48), toon(0xd8cfb0)); pav.rotation.x = -Math.PI / 2; const pg = new THREE.Group(); pg.add(pav); pav.position.y = 0.05; pg.name = 'plazaPaving'; place(pg, SL.plaza);
      const ring = new THREE.Mesh(new THREE.RingGeometry(9.6, 10.4, 48), toon(0x5fae8a)); ring.rotation.x = -Math.PI / 2; const rg = new THREE.Group(); rg.add(ring); ring.position.y = 0.07; place(rg, SL.plaza); }
    { const f = fountain(); const { p } = place(f, SL.plaza); void p; solid(f, 3.0, 3.0, 'summer:fountain'); }
    { const pv = pavilion(); const g = new THREE.Group(); g.add(pv); g.name = 'summerPavilion'; place(g, SL.plaza); g.updateMatrixWorld(true);
      for (let k = 0; k < 6; k++) { const a = k / 6 * Math.PI * 2 + Math.PI / 6; addSolidObj(g, 0.5, 4.8, 'summer:pillar', Math.sin(a) * 6.2, Math.cos(a) * 6.2); } }
    for (let k = 0; k < 8; k++) { const ld = around(SL.plaza, 0.2, k, 8, 0.2); if ([SL.altar, SL.portal, SL.board].some(c => new V(...c).angleTo(new V(...ld)) < 0.085)) continue; /* NB27: keep 5+ m clear of the altar, board and return portal */ const l = lanternPost(); l.name = 'plazaLantern'; place(l, ld); solid(l, 0.3, 3, 'summer:lantern'); }
    { const b = questBoard(); const { p } = place(b, SL.board, 0, SL.spawn); this.boardP.copy(p); solid(b, 0.6, 3, 'summer:board'); b.add(lab(this.ctx.label('Quest Board', '#ffe8a0', 3.4, 'walk up · B'), 0, 4.2, 0)); }
    { const a = altar(); const { p } = place(a, SL.altar, 0, SL.plaza); this.altarP.copy(p); this.altarG = a; solid(a, 1.6, 2, 'summer:altar'); a.add(lab(this.ctx.label('Summerland Altar', '#bfe8ff', 3.4, 'the four Scroll Runes'), 0, 3.6, 0)); }
    // spoke signposts + path stones
    const spokes: [D3, string, string][] = [[SL.meadow, 'Sunpetal Meadow', 'north · bounce pads + lookout'], [SL.lagoon, 'Azure Lotus Lagoon', 'east · Lotus Ring Dash'], [SL.terrace, 'Sky-Lantern Terrace', 'south · Lantern Relay'], [SL.grove, "Maker's Grove", 'west · sandbox']];
    for (const [d, name, sub] of spokes) { const s = lanternPost(0xfff0c0); s.name = 'spokePost'; place(s, between(SL.plaza, d, 0.42)); solid(s, 0.3, 3, 'summer:post'); s.add(lab(this.ctx.label(name, '#fff0c0', 3.6, sub), 0, 3.8, 0));
      const pts = Array.from({ length: 18 }, (_, k) => pl.spot({ dir: between(SL.plaza, d, 0.3 + k * 0.035) })); const P: THREE.BufferGeometry[] = [];
      pts.forEach((s2, i) => { const g = steppingStone(0.53, 0.12, i, 0x989080, i % 3 ? 0xd8d0b8 : 0xc2baa4); g.applyMatrix4(new THREE.Matrix4().compose(s2.p.clone().addScaledVector(s2.n, -0.04), new THREE.Quaternion().setFromUnitVectors(new V(0, 1, 0), s2.n), new V(1, 1, 1))); P.push(g); });
      const m = body(P); m.userData.noGround = true; m.name = 'summerPath'; wg.add(m); }
    // Sunpetal Meadow: lookout, fireflies, flower knolls
    { const P: THREE.BufferGeometry[] = []; P.push(part(cyl(2.2, 2.5, 0.5, 10).translate(0, 0.25, 0), 0xcfc6ae)); for (let k = 0; k < 10; k++) { if (k === 0) continue; const a = k / 10 * Math.PI * 2; P.push(part(cyl(0.09, 0.09, 1.0, 6).translate(Math.sin(a) * 2.2, 1.0, Math.cos(a) * 2.2), 0x7a5232)); }
      P.push(part(new THREE.TorusGeometry(2.2, 0.07, 5, 30, Math.PI * 1.8).rotateX(Math.PI / 2).rotateY(Math.PI / 2 + 0.3).translate(0, 1.5, 0), 0x7a5232), part(cyl(0.12, 0.16, 1.4, 8).translate(0.9, 1.2, -0.6), 0xd8b04a), part(cyl(0.2, 0.14, 0.9, 10).rotateX(1.1).translate(0.9, 2.0, -0.9), 0xd8b04a));
      const m = body(P); const g = new THREE.Group(); g.add(m); g.name = 'sunpetalLookout'; place(g, SL.lookout, 0, SL.plaza); g.add(lab(this.ctx.label('Sunpetal Lookout', '#fff0c0', 3.2, 'the whole summer below'), 0, 3.4, 0)); }
    { const ff = fireflies(pl.spot({ dir: SL.meadow }).p.addScaledVector(new V(...SL.meadow), 2), 2, 9, GQ.level === 'high' ? 70 : 30, 0xfff0a0, 0.3); ff.userData.noGround = true; wg.add(ff); }
    for (let k = 0; k < 7; k++) { const td = around(SL.meadow, 0.17, k, 7, 0.5); if (new V(...td).angleTo(new V(...SL.lookout)) < 0.08) continue; /* NB27: no tree in the lookout */ const t = tree(k); t.scale.setScalar(0.8); place(t, td); solid(t, 0.4, 3, 'summer:tree'); }
    // Azure Lotus Lagoon: pools, stepping stones, ring dash start
    for (let k = 0; k < 3; k++) { const pool = lotusPool(2.6 + k * 0.4); pool.name = 'lotusPool'; place(pool, around(SL.lagoon, 0.1, k, 3, 0)); } /* NB27: pools ring the lagoon clear of the Ring Dash start pad */
    { const s = sandboxPiece('pad'); s.name = 'dashStart'; s.children.forEach(c => { if ((c as THREE.Mesh).material) ((c as THREE.Mesh).material as any).color?.setHex?.(c === s.children[0] ? 0x5fc8f0 : 0xfff0a0); });
      const { p } = place(s, DASH_START); this.dashStart.copy(p); s.add(lab(this.ctx.label('Lotus Ring Dash', '#bfe8ff', 3.4, 'step on to start · 8 rings'), 0, 2.6, 0)); }
    // Sky-Lantern Terrace: stepped shrines, relay start
    for (let k = 0; k < 4; k++) { const sh = shrineStep(k); const g = new THREE.Group(); g.add(sh); g.name = 'skyShrine'; place(g, around(SL.terrace, 0.16, k, 4, 0.4)); solid(g, 1.3, 3.2, 'summer:shrine'); }
    { const s = sandboxPiece('pad'); s.name = 'relayStart'; const { p } = place(s, RELAY_START); this.relayStart.copy(p); s.add(lab(this.ctx.label('Lantern Relay', '#ffe0a0', 3.4, 'step on to start · light all six'), 0, 2.6, 0)); }
    { const l = RELAY.map(d => { const g = hanging(0x5a4a3a); const { p, n } = place(g, d, 2.2); void n; g.name = 'relayLantern'; return { g, p: p.clone().addScaledVector(n, 2.2), lit: false, m: (g.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial }; }); this.relay = { l, t0: 0, on: false }; }
    // Maker's Grove: tree ring and the saved sandbox pieces
    for (let k = 0; k < 9; k++) { const t = tree(k + 3); place(t, around(SL.grove, 0.15, k, 9, 0.1)); solid(t, 0.4, 3, 'summer:tree'); }
    for (const it of S().items ?? []) this.addItem(it.k, it.d, false);
    // summer motes (session only; the daily quest counts them)
    for (const d of MOTES) { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.22), basic(0xffe08a)); const g = new THREE.Group(); g.add(glow(m, false)); g.userData.noGround = true; const { p, n } = place(g, d, 1.2); this.motes.push({ g, p: p.clone().addScaledVector(n, 1.2), got: false }); }
  }
  private addItem(k: 'lantern' | 'chime' | 'pad', d: D3, fresh: boolean) {
    const pl = this.ctx.planet(), wg = this.ctx.wg(); const g = sandboxPiece(k); const { p, n } = pl.spot({ dir: d }); g.position.copy(p).addScaledVector(n, -0.03); g.quaternion.setFromUnitVectors(new V(0, 1, 0), n); g.userData.noGround = !fresh ? false : true; wg.add(g);
    if (k !== 'pad') addSolidObj(g, k === 'lantern' ? 0.3 : 0.45, 1.5, 'summer:sandbox'); this.items.push({ k, d, g });
  }
  private sandbox(k: string) {
    const pl = this.ctx.planet(), me = this.ctx.player.p; const s = S(); s.items ??= [];
    const nearest = () => { let bi = -1, bd = 1e9; this.items.forEach((it, i) => { const d = it.g.position.distanceTo(me); if (d < bd) { bd = d; bi = i; } }); return bd < 6 ? bi : -1; };
    const dirHere = (): D3 => { const f = new V(...this.ctx.up().toArray()); const fw = me.clone().addScaledVector(f, 0).sub(pl.c).normalize(); const t = new V().crossVectors(fw, new V(0, 1, 0)); if (t.lengthSq() < 1e-4) t.set(1, 0, 0); return fw.addScaledVector(t.normalize(), 1.6 / SUMMER_R).normalize().toArray() as D3; };
    if (k === 'lantern' || k === 'chime' || k === 'pad') { if (s.items.length >= 24) { this.ctx.say('The grove holds 24 pieces · clear one first'); return; } const d = dirHere(); this.addItem(k, d, true); s.items.push({ k, d }); persist(); this.ctx.sfx('collect'); if (k === 'chime') { this.daily('chime'); chime(PENTA[s.items.length % PENTA.length]); } this.ctx.say(`Placed a ${k === 'pad' ? 'bounce pad' : k === 'chime' ? 'chime stone' : 'summer lantern'}`, 1800); return; }
    const i = nearest(); if (i < 0) { this.ctx.say('Nothing placed near you yet', 1800); return; }
    const it = this.items[i]; it.g.removeFromParent(); this.items.splice(i, 1); const si = s.items.findIndex(x => x.d.join() === it.d.join() && x.k === it.k); if (si >= 0) s.items.splice(si, 1);
    if (k === 'move') { const d = dirHere(); this.addItem(it.k, d, true); s.items.push({ k: it.k, d }); this.ctx.say('Moved it here', 1500); } else this.ctx.say('Cleared', 1500);
    persist(); this.ctx.sfx('blip');
  }
  /** daily quest progress (persisted only when it changes) */
  daily(id: string, add = 1) {
    const list = dailyFor(today()); const q = list.find(x => x.id === id); if (!q) return; const s = S(); const st = dailyState(); const v = st.prog[id] ?? 0; if (v >= q.need) return;
    st.prog[id] = Math.min(q.need, v + add); s.daily = st; persist();
    if (st.prog[id] >= q.need) { chime(784); chime(1046.5, 0.12); this.ctx.say(`✦ Daily quest complete · ${q.label}`, 3500); this.ctx.sfx('key');
      if (list.every(x => (st.prog[x.id] ?? 0) >= x.need)) setTimeout(() => this.ctx.say('All three daily quests done · the summer glows a little brighter today ✦', 5000), 1800); }
    if (this.open) this.render();
  }
  get dailyList() { const st = dailyState(); return dailyFor(today()).map(q => ({ ...q, prog: st.prog[q.id] ?? 0 })); }
  openBoard() { this.open = true; this.render(); this.ui.classList.add('show'); return true; }
  close() { this.open = false; this.ui.classList.remove('show'); }
  private render() {
    const step = this.ctx.mainStep(); const labels = SUMMER_MISSIONS[0].objectives.map(o => o.label); const done = !!save.flags.summerCh1;
    let h = `<h4>${runeSvg('lily', 18)} Main Story · Chapter 1</h4><article class="main"><h3>Echoes of the Fifth Leaf${done ? ' ✓' : ''}</h3><p>${SUMMER_MISSIONS[0].blurb}</p><ol>${labels.map((l, i) => `<li class="${done || i < step ? 'ok' : i === step ? 'cur' : ''}">${l}</li>`).join('')}</ol></article>`;
    h += `<h4>Daily Quests · ${today()}</h4><div class="daily">${this.dailyList.map(q => `<div class="dq${q.prog >= q.need ? ' ok' : ''}"><span>${q.label}</span><b>${q.prog >= q.need ? '✓' : `${q.prog}/${q.need}`}</b></div>`).join('')}</div>`;
    let best = 0; try { best = +(localStorage.getItem(bestKey('summer:ringdash')) || 0); } catch { /* */ }
    h += `<h4>Games</h4><div class="daily"><div class="dq"><span>Lotus Ring Dash (east lagoon)</span><b>${best ? `best ${best.toFixed(1)} s` : 'no time yet'}</b></div><div class="dq"><span>Lantern Relay (south terrace)</span><b>${save.flags.summerRelay ? 'lit ✓' : 'not yet'}</b></div><div class="dq"><span>Maker's Grove sandbox (west)</span><b>${(S().items ?? []).length} placed</b></div></div>`;
    const L = $('sbList'); if (L) L.innerHTML = h;
  }
  startDash() { const pl = this.ctx.planet(), wg = this.ctx.wg(); this.endDash();
    const pos = RING_DASH.map(d => { const { p, n } = pl.spot({ dir: d }); return p.addScaledVector(n, 1.6); });
    const rings = pos.map((p, k) => { const m = new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.14, 8, 28), basic(k === 0 ? 0xffd86b : 0x9fe8ff, { transparent: true, opacity: 0.9 })); m.position.copy(p); const n = p.clone().sub(pl.c).normalize(); m.up.copy(n); m.lookAt(pos[(k + 1) % pos.length]); m.userData.noGround = true; m.name = 'dashRing'; wg.add(glow(m, false)); return m; });
    this.dash = { rings, pos, i: 0, t0: this.ctx.time() + 3, count: 3, on: true }; this.ctx.say('Lotus Ring Dash · 3…', 1000); chime(523.25); }
  private endDash() { if (this.dash) for (const r of this.dash.rings) r.removeFromParent(); this.dash = null; }
  startRelay() { if (!this.relay) return; for (const l of this.relay.l) { l.lit = false; l.m.color.setHex(0x5a4a3a); } this.relay.on = true; this.relay.t0 = this.ctx.time(); this.ctx.say('Lantern Relay · light all six lanterns in 45 s!', 3000); chime(587.33); }
  get state() { return { dash: this.dash ? { i: this.dash.i, n: this.dash.pos.length, on: this.dash.on, count: this.dash.count, pos: this.dash.pos.map(p => p.toArray()) } : null, relay: this.relay ? { on: this.relay.on, lit: this.relay.l.filter(l => l.lit).length, pos: this.relay.l.map(l => l.p.toArray()) } : null,
    items: this.items.map(i => ({ k: i.k, p: i.g.position.toArray() })), board: this.open, altar: this.altarP.toArray(), boardP: this.boardP.toArray(), dashStart: this.dashStart.toArray(), relayStart: this.relayStart.toArray(), motes: this.motes.filter(m => !m.got).length, daily: this.dailyList }; }
  tick(dt: number, active: boolean) {
    this.btn.style.display = 'none'; this.sb.style.display = 'none'; if (!active) { if (this.open) this.close(); this.endDash(); return; }
    const me = this.ctx.player.p, t = this.ctx.time();
    if (me.distanceTo(this.boardP) < 4.2) { this.btn.style.display = 'block'; if (this.hint !== 'board') { this.hint = 'board'; } } else if (this.hint === 'board') this.hint = '';
    if (me.distanceTo(this.ctx.planet().spot({ dir: SL.grove }).p) < 16) this.sb.style.display = 'flex';
    // motes
    for (const m of this.motes) { if (m.got) continue; m.g.rotation.y += dt * 2; if (me.distanceTo(m.p) < 1.6) { m.got = true; m.g.visible = false; this.ctx.sfx('collect'); this.daily('motes'); } }
    // altar: resonate once the four spokes are walked
    if (this.altarG) { const near = me.distanceTo(this.altarP) < 4.2; const ready = this.ctx.mainStep() >= 4;
      if (near && ready && !save.flags.summerAltar && this.ctx.spinning()) { save.flags.summerAltar = true; persist(); this.altarT = t; [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => setTimeout(() => chime(f), i * 220)); this.ctx.say('The four Scroll Runes ring together · TOBY · TABOSHI · PATIENCE · SATOSWAP', 6000); }
      else if (near && !ready && this.hint !== 'altar') { this.hint = 'altar'; this.ctx.say('The altar is quiet. Walk all four spokes of the summer first.', 3500); } else if (!near && this.hint === 'altar') this.hint = '';
      if (save.flags.summerAltar) this.altarG.children.forEach((c, i) => { if (c.name.startsWith('scrollRune')) c.position.y = 0.25 + Math.sin(t * 1.5 + i) * 0.15; }); }
    // bounce pads count for the daily
    this.bounceCd -= dt; if (this.bounceCd <= 0 && this.ctx.player.v.dot(this.ctx.up()) > 15) { this.bounceCd = 1; this.daily('bounce'); }
    // sandbox: chime stones sing, placed pads bounce
    for (const it of this.items) { const d = it.g.position.distanceTo(me);
      if (it.k === 'chime') { const near = d < 1.4; if (near && !it.near) { const idx = Math.abs(Math.round(it.g.position.x * 3 + it.g.position.z * 5)) % PENTA.length; chime(PENTA[idx]); this.daily('play'); } it.near = near; }
      if (it.k === 'pad' && d < 1.1 && this.ctx.player.grounded) { this.ctx.player.v.addScaledVector(this.ctx.up(), 18); this.ctx.player.grounded = false; this.ctx.sfx('launch'); } }
    // ring dash
    if (!this.dash && me.distanceTo(this.dashStart) < 1.3) this.startDash();
    if (this.dash) { const D = this.dash;
      if (D.count > 0) { const left = Math.ceil(D.t0 - t); if (left < D.count) { D.count = left; if (left > 0) { this.ctx.say(`Lotus Ring Dash · ${left}…`, 900); chime(523.25); } else { this.ctx.say('GO!', 900); chime(1046.5); } } }
      else { if (t - D.t0 > 60) { this.ctx.say('Out of time · step on the start pad to try again', 3000); this.endDash(); }
        else if (me.distanceTo(D.pos[D.i]) < 2.6) { chime(PENTA[D.i % PENTA.length] * 1.5); D.rings[D.i].visible = false; D.i++;
          if (D.i >= D.pos.length) { const secs = t - D.t0; let best = 0; try { const k = bestKey('summer:ringdash'); best = +(localStorage.getItem(k) || 0); if (!best || secs < best) localStorage.setItem(k, secs.toFixed(2)); } catch { /* */ }
            this.ctx.say(`Lotus Ring Dash · ${secs.toFixed(1)} s` + (!best || secs < best ? ' · new best!' : ` · best ${best.toFixed(1)} s`), 5000); this.ctx.sfx('key'); this.daily('dash'); this.endDash(); }
          else (D.rings[D.i].material as THREE.MeshBasicMaterial).color.setHex(0xffd86b); } } }
    // lantern relay
    if (this.relay) { const R = this.relay;
      if (!R.on && me.distanceTo(this.relayStart) < 1.3) this.startRelay();
      if (R.on) { if (t - R.t0 > 45) { R.on = false; this.ctx.say('The lanterns dim · step on the relay pad to try again', 3000); for (const l of R.l) { l.lit = false; l.m.color.setHex(0x5a4a3a); } }
        for (const l of R.l) if (!l.lit && me.distanceTo(l.p) < 2.6) { l.lit = true; l.m.color.setHex(0xffc860); chime(PENTA[R.l.filter(x => x.lit).length % PENTA.length]); }
        if (R.on && R.l.every(l => l.lit)) { R.on = false; save.flags.summerRelay = true; persist(); this.ctx.say(`Lantern Relay lit in ${(t - R.t0).toFixed(1)} s ✦`, 4000); this.ctx.sfx('key'); this.daily('relay'); } }
      for (const l of R.l) l.g.position.addScaledVector(this.ctx.up(), Math.sin(t * 1.4 + l.p.x) * 0.002); }
  }
}
/** paint the four scroll runes + fifth in a circle (share-card art) */
export function paintRuneCircle(c: CanvasRenderingContext2D, x: number, y: number, r: number, s: number, fifth = false) {
  SCROLL_RUNES.forEach((ru, i) => { const a = -Math.PI / 2 + i * Math.PI / 2; c.save(); c.fillStyle = 'rgba(241,227,194,.92)'; c.beginPath(); c.arc(x + Math.cos(a) * r, y + Math.sin(a) * r, s * 0.62, 0, Math.PI * 2); c.fill(); c.restore(); paintRune(c, ru.id, x + Math.cos(a) * r, y + Math.sin(a) * r, s); });
  if (fifth) { c.save(); c.fillStyle = 'rgba(241,227,194,.95)'; c.beginPath(); c.arc(x, y, s * 0.72, 0, Math.PI * 2); c.fill(); c.restore(); paintRune(c, 'lily', x, y, s * 1.2); }
}
export { addSolidStatic };
