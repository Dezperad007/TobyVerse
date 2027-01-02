/* M16: the four Scroll Runes (TOBY, SATOSWAP, PATIENCE, TABOSHI) and the hidden fifth, the Blue Lily-Pad Rune, painted to match
   the Tobyworld scroll: ink-stamp symbols on parchment. One painter feeds the 3D tablets, the HUD icons and the share art. */
import * as THREE from 'three';
export type RuneId = 'toby' | 'satoswap' | 'patience' | 'taboshi' | 'lily';
export interface RuneInfo { id: RuneId; name: string; virtue: string; jp: string; color: string; roman: string }
/** Rune I..IV in story order (Rune3: "rune two: TABOSHI sprouted"; Act III is Patience), then the hidden fifth */
export const SCROLL_RUNES: RuneInfo[] = [
  { id: 'toby', name: 'TOBY', virtue: 'Family', jp: 'ファミリー', color: '#3B5B8A', roman: 'I' },
  { id: 'taboshi', name: 'TABOSHI', virtue: 'Growth', jp: 'グロース', color: '#1D4E2B', roman: 'II' },
  { id: 'patience', name: 'PATIENCE', virtue: 'Loyalty', jp: 'ロイヤリティ', color: '#9C2A1A', roman: 'III' },
  { id: 'satoswap', name: 'SATOSWAP', virtue: 'Liquidity', jp: 'リュウドウセイ', color: '#1B5A5E', roman: 'IV' },
];
export const LILY_RUNE: RuneInfo = { id: 'lily', name: 'BLUE LILY-PAD RUNE', virtue: 'the hidden fifth', jp: '', color: '#3A72B0', roman: 'V' };
export const GOLD = '#D8B982';
export const runeInfo = (id: RuneId) => id === 'lily' ? LILY_RUNE : SCROLL_RUNES.find(r => r.id === id)!;
export const runeByRoman = (r: string) => SCROLL_RUNES.find(x => x.roman === r)!;
/** Map any world's floating rune/key pickup to its corresponding Scroll Rune piece */
export function worldRuneId(worldId: string, act?: number): RuneId {
  if (worldId === 'pond') return 'toby';
  if (worldId === 'sporegrove') return 'taboshi';
  if (worldId === 'emberreach') return 'patience';
  if (worldId === 'beyond') return 'satoswap';
  if (act === 2) return 'taboshi';
  if (act === 3) return 'patience';
  if (act === 4) return 'satoswap';
  return 'toby';
}

/** draw one symbol centred at (x, y) inside a box of size s (ink-stamp look: solid fill, slightly rough edge) */
export function paintRune(c: CanvasRenderingContext2D, id: RuneId, x: number, y: number, s: number) {
  const col = runeInfo(id).color; c.save(); c.translate(x, y); const r = s * 0.42; c.lineJoin = 'round'; c.lineCap = 'round';
  const blot = (path: () => void) => { c.fillStyle = col; c.beginPath(); path(); c.fill(); };
  if (id === 'toby') { // plump crouching toad: rounded body, two eye bumps, flat base
    blot(() => { c.moveTo(-r * 0.98, r * 0.62); c.bezierCurveTo(-r * 1.08, -r * 0.05, -r * 0.8, -r * 0.42, -r * 0.5, -r * 0.5);
      c.arc(-r * 0.42, -r * 0.62, r * 0.26, Math.PI * 0.95, Math.PI * 0.05 + Math.PI * 2, false);
      c.quadraticCurveTo(0, -r * 0.5, r * 0.16, -r * 0.6); c.arc(r * 0.42, -r * 0.62, r * 0.26, Math.PI * 0.95, Math.PI * 0.05 + Math.PI * 2, false);
      c.bezierCurveTo(r * 0.85, -r * 0.4, r * 1.08, -r * 0.05, r * 0.98, r * 0.62); c.closePath(); });
  } else if (id === 'satoswap') { // teal disc with a spiral carved inward clockwise
    blot(() => c.arc(0, 0, r, 0, Math.PI * 2)); c.strokeStyle = GOLD; c.lineWidth = s * 0.05; c.beginPath();
    for (let a = 0; a <= Math.PI * 5.2; a += 0.08) { const rr = r * 0.82 * (1 - a / (Math.PI * 5.6)); c.lineTo(Math.cos(a) * rr, Math.sin(a) * rr); } c.stroke();
  } else if (id === 'patience') { // crimson triangle with a nested gold triangle outline
    const tri = (k: number) => { c.moveTo(0, -r * k); c.lineTo(r * 0.95 * k, r * 0.72 * k); c.lineTo(-r * 0.95 * k, r * 0.72 * k); c.closePath(); };
    blot(() => tri(1.1)); c.strokeStyle = GOLD; c.lineWidth = s * 0.045; c.beginPath(); tri(0.62); c.stroke();
  } else if (id === 'taboshi') { // forest disc with a twin-leaf sprout rising from the bottom
    blot(() => c.arc(0, 0, r, 0, Math.PI * 2)); c.strokeStyle = GOLD; c.fillStyle = GOLD; c.lineWidth = s * 0.045;
    c.beginPath(); c.moveTo(0, r * 0.78); c.lineTo(0, -r * 0.05); c.stroke();
    for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(0, -r * 0.02); c.quadraticCurveTo(sd * r * 0.18, -r * 0.62, sd * r * 0.62, -r * 0.5); c.quadraticCurveTo(sd * r * 0.5, -r * 0.05, 0, -r * 0.02); c.fill(); }
  } else { // blue lily pad: solid disc with a horizontal notch cut in from the left edge
    blot(() => { c.arc(0, 0, r, Math.PI + 0.16, Math.PI - 0.16 + Math.PI * 2, false); c.lineTo(-r * 0.05, r * 0.03); c.lineTo(-r * 0.05, -r * 0.03); c.closePath(); });
    c.strokeStyle = 'rgba(255,255,255,.35)'; c.lineWidth = s * 0.02; c.beginPath(); c.arc(0, 0, r * 0.6, -1.2, 0.9); c.stroke();
  }
  // ink grain
  c.globalCompositeOperation = 'destination-out'; let h = id.length * 977; for (let i = 0; i < 70; i++) { h = (h * 16807) % 2147483647; const px = ((h % 1000) / 500 - 1) * r, py = (((h / 1000 | 0) % 1000) / 500 - 1) * r; c.fillStyle = 'rgba(0,0,0,.16)'; c.fillRect(px, py, s * 0.012, s * 0.012); }
  c.restore();
}
const TEX = new Map<string, THREE.CanvasTexture>();
/** parchment plate with the symbol (and optionally its name), cached; userData.keep so world switches never free it */
export function runeTexture(id: RuneId, label = true): THREE.CanvasTexture {
  const k = id + (label ? ':l' : ''); const hit = TEX.get(k); if (hit) return hit;
  const W = 256, H = label ? 320 : 256; const cv = document.createElement('canvas'); cv.width = W; cv.height = H; const c = cv.getContext('2d')!;
  const g = c.createLinearGradient(0, 0, 0, H); g.addColorStop(0, '#f1e3c2'); g.addColorStop(1, '#dcc597'); c.fillStyle = g; c.fillRect(0, 0, W, H);
  c.strokeStyle = 'rgba(110,80,40,.55)'; c.lineWidth = 6; c.strokeRect(8, 8, W - 16, H - 16);
  paintRune(c, id, W / 2, 128, 210);
  if (label) { const R = runeInfo(id); c.fillStyle = '#3a2a18'; c.textAlign = 'center'; c.font = `700 ${R.name.length > 9 ? 24 : 34}px Fredoka, sans-serif`; c.fillText(id === 'lily' ? 'BLUE LILY-PAD' : R.name, W / 2, 268); c.font = '500 20px Fredoka, sans-serif'; c.fillStyle = '#6a4a28'; c.fillText(R.virtue, W / 2, 298); }
  const t = new THREE.CanvasTexture(cv); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; t.userData.keep = true; TEX.set(k, t); return t;
}
/* NB26: each rune is its own carved 3D piece (no more parchment plates): a beveled stone or crystal body with a unique silhouette,
   the rune's symbol as raised glowing inlay on both faces, a gold frame inlay, a slow spin and bob, and (High only) a soft halo and
   drifting motes. Low builds fewer curve segments, no halo and no motes, and never adds lights. */
type PieceStyle = { body: number; glyph: number; frame: number; shape: () => THREE.Shape; glyphs: () => THREE.Shape[]; depth: number; extra?: (g: THREE.Group, lite: boolean, lit: boolean) => void };
const sh = (pts: [number, number][]) => { const s = new THREE.Shape(); pts.forEach(([x, y], i) => i ? s.lineTo(x, y) : s.moveTo(x, y)); s.closePath(); return s; };
const tri = (k: number, cy = 0) => sh([[0, 0.62 * k + cy], [0.58 * k, -0.44 * k + cy], [-0.58 * k, -0.44 * k + cy]]);
const triPath = (k: number, cy = 0) => { const p = new THREE.Path(); p.moveTo(0, 0.62 * k + cy); p.lineTo(-0.58 * k, -0.44 * k + cy); p.lineTo(0.58 * k, -0.44 * k + cy); p.closePath(); return p; };
/** a frame band that follows the body outline: the outline scaled to `outer` with the outline scaled to `inner` cut out */
function frameOf(shape: THREE.Shape, outer: number, inner: number, cy = 0): THREE.Shape {
  const pts = shape.getPoints(24); const o = new THREE.Shape(pts.map(p => new THREE.Vector2(p.x * outer, (p.y - cy) * outer + cy)));
  const h = new THREE.Path(pts.slice().reverse().map(p => new THREE.Vector2(p.x * inner, (p.y - cy) * inner + cy))); o.holes.push(h); return o;
}
function strip(f: (t: number) => [number, number], w: number, n: number): THREE.Shape { // a band of width w along a curve
  const A: THREE.Vector2[] = [], B: THREE.Vector2[] = [];
  for (let i = 0; i <= n; i++) { const t = i / n, [x, y] = f(t), [x2, y2] = f(Math.min(1, t + 1e-3)), [x0, y0] = f(Math.max(0, t - 1e-3)); let dx = x2 - x0, dy = y2 - y0; const L = Math.hypot(dx, dy) || 1; dx /= L; dy /= L;
    A.push(new THREE.Vector2(x - dy * w / 2, y + dx * w / 2)); B.push(new THREE.Vector2(x + dy * w / 2, y - dx * w / 2)); }
  return new THREE.Shape([...A, ...B.reverse()]);
}
const R0 = 0.4; // glyph radius
const STYLES: Record<RuneId, PieceStyle> = {
  toby: { body: 0x3d5a86, glyph: 0x58aef0, frame: 0xd8b982, depth: 0.16, // arched slate monolith with the crouching toad
    shape: () => { const s = new THREE.Shape(); s.moveTo(-0.42, -0.62); s.lineTo(0.42, -0.62); s.lineTo(0.42, 0.22); s.absarc(0, 0.22, 0.42, 0, Math.PI, false); s.lineTo(-0.42, -0.62); return s; },
    glyphs: () => { const r = R0 * 0.85, s = new THREE.Shape(); s.moveTo(-r * 0.98, -r * 0.62); s.bezierCurveTo(-r * 1.08, r * 0.05, -r * 0.8, r * 0.42, -r * 0.5, r * 0.5);
      s.absarc(-r * 0.42, r * 0.62, r * 0.26, Math.PI * 1.05, -Math.PI * 0.05, true); s.quadraticCurveTo(0, r * 0.5, r * 0.16, r * 0.6);
      s.absarc(r * 0.42, r * 0.62, r * 0.26, Math.PI * 1.05, -Math.PI * 0.05, true); s.bezierCurveTo(r * 0.85, r * 0.4, r * 1.08, r * 0.05, r * 0.98, -r * 0.62); s.closePath();
      const smile = new THREE.Path(); smile.absarc(0, r * 0.12, r * 0.42, -0.35 * Math.PI, -0.65 * Math.PI, true); smile.absarc(0, r * 0.2, r * 0.36, -0.68 * Math.PI, -0.32 * Math.PI, false); smile.closePath(); s.holes.push(smile); return [s]; } }, /* crescent smile cut through the toad */
  taboshi: { body: 0x2a7a48, glyph: 0x86e870, frame: 0xd8b982, depth: 0.2, // jade leaf crystal with the twin-leaf sprout
    shape: () => { const s = new THREE.Shape(); s.moveTo(0, -0.72); s.quadraticCurveTo(0.62, -0.1, 0, 0.72); s.quadraticCurveTo(-0.62, -0.1, 0, -0.72); return s; },
    glyphs: () => { const r = R0 * 0.9; const out = [sh([[-r * 0.05, -r * 0.8], [r * 0.05, -r * 0.8], [r * 0.05, 0], [-r * 0.05, 0]])];
      for (const sd of [-1, 1]) { const s = new THREE.Shape(); s.moveTo(0, r * 0.02); s.quadraticCurveTo(sd * r * 0.18, r * 0.62, sd * r * 0.62, r * 0.5); s.quadraticCurveTo(sd * r * 0.5, r * 0.05, 0, r * 0.02); out.push(s); } return out; } },
  patience: { body: 0x8a2a1c, glyph: 0xf0a04a, frame: 0xd8b982, depth: 0.22, // crimson triangular stele with the nested triangle
    shape: () => tri(1.2, -0.05),
    glyphs: () => { const o = tri(0.62, -0.08); o.holes.push(triPath(0.46, -0.08)); return [o, tri(0.18, -0.08)]; } },
  satoswap: { body: 0x1f6468, glyph: 0x48e0cc, frame: 0xd8b982, depth: 0.18, // teal coin-disc with the inward spiral
    shape: () => { const s = new THREE.Shape(); s.absarc(0, 0, 0.6, 0, Math.PI * 2, false); return s; },
    glyphs: () => [strip(t => { const a = t * Math.PI * 5.2, rr = R0 * 0.95 * (1 - a / (Math.PI * 5.6)); return [Math.cos(a) * rr, Math.sin(a) * rr]; }, 0.05, 140)] },
  lily: { body: 0x33639e, glyph: 0x78c4f0, frame: 0xd8b982, depth: 0.16, // the notched lily-pad disc
    shape: () => { const s = new THREE.Shape(); s.absarc(0, 0, 0.6, Math.PI + 0.18, Math.PI - 0.18 + Math.PI * 2, false); s.lineTo(-0.04, -0.03); s.lineTo(-0.04, 0.03); s.closePath(); return s; },
    glyphs: () => [strip(t => { const a = -1.2 + t * 2.1; return [Math.cos(a) * R0 * 0.62, Math.sin(a) * R0 * 0.62]; }, 0.045, 40), ...[0, 1, 2].map(k => { const s = new THREE.Shape(); s.absarc(R0 * (0.15 + k * 0.17) - 0.18, -R0 * 0.25 + k * 0.08, 0.035, 0, Math.PI * 2, false); return s; })] },
};
/* NB32: the flat (2D) version of a rune PIECE, drawn from the very same STYLES the 3D pieces are built from (one source of truth):
   the carved body silhouette in its stone colour, the gold frame band that follows the outline, and the glowing glyph inlay.
   Used by the share cards' rune rings. (x, y) = centre, size = pixel height of a piece (a piece is about 1.5 units tall). */
function shapePath(c: CanvasRenderingContext2D, shapes: THREE.Shape[], k: number, x: number, y: number) {
  const ring = (pts: THREE.Vector2[]) => { pts.forEach((p, i) => { const px = x + p.x * k, py = y - p.y * k; if (i) c.lineTo(px, py); else c.moveTo(px, py); }); c.closePath(); };
  c.beginPath(); for (const s of shapes) { const e = s.extractPoints(14); ring(e.shape); for (const h of e.holes) ring(h); }
}
const hex6 = (n: number) => '#' + n.toString(16).padStart(6, '0');
const lighten = (n: number, t: number) => { const r = (n >> 16) & 255, g = (n >> 8) & 255, b = n & 255; const f = (v: number) => Math.round(t >= 0 ? v + (255 - v) * t : v * (1 + t)); return `rgb(${f(r)},${f(g)},${f(b)})`; };
export function paintRunePiece(c: CanvasRenderingContext2D, id: RuneId, x: number, y: number, size: number, opt: { glow?: number } = {}) {
  const S = STYLES[id], k = size / 1.5, shape = S.shape(); c.save(); c.lineJoin = 'round';
  // carved body: lit from the top, with a lighter bevel edge
  shapePath(c, [shape], k, x, y); const g = c.createLinearGradient(x, y - 0.75 * k, x, y + 0.75 * k); g.addColorStop(0, lighten(S.body, 0.32)); g.addColorStop(0.55, hex6(S.body)); g.addColorStop(1, lighten(S.body, -0.38));
  c.fillStyle = g; c.fill(); c.strokeStyle = lighten(S.body, 0.55); c.lineWidth = Math.max(1, size * 0.028); c.stroke();
  // gold frame band that follows the outline
  const cy = id === 'patience' ? -0.05 : 0; shapePath(c, [frameOf(shape, 0.9, 0.8, cy)], k, x, y); c.fillStyle = hex6(S.frame); c.fill('evenodd');
  // glowing glyph inlay
  const gl = S.glyphs(); const glow = opt.glow ?? 0.14;
  shapePath(c, gl, k, x, y); c.shadowColor = hex6(S.glyph); c.shadowBlur = size * glow; c.fillStyle = hex6(S.glyph); c.fill('evenodd'); c.shadowBlur = 0;
  c.fillStyle = lighten(S.glyph, 0.45); c.globalAlpha = 0.55; shapePath(c, gl, k * 0.94, x, y + size * 0.004); c.fill('evenodd'); c.globalAlpha = 1;
  // the 3D pieces' accents: Toby's crown ring, Patience's cap, SatoSwap's orbit
  c.strokeStyle = hex6(S.glyph); c.lineWidth = Math.max(1, size * 0.03);
  if (id === 'satoswap') { c.globalAlpha = 0.7; c.beginPath(); c.ellipse(x, y, 0.78 * k, 0.78 * k * 0.36, -0.35, 0, Math.PI * 2); c.stroke(); }
  else if (id === 'toby') { c.globalAlpha = 0.9; c.beginPath(); c.ellipse(x, y - 0.8 * k, 0.16 * k, 0.05 * k, 0, 0, Math.PI * 2); c.stroke(); }
  else if (id === 'patience') { c.globalAlpha = 0.95; c.fillStyle = '#ffd890'; c.beginPath(); c.moveTo(x, y - 0.8 * k); c.lineTo(x + 0.07 * k, y - 0.7 * k); c.lineTo(x, y - 0.6 * k); c.lineTo(x - 0.07 * k, y - 0.7 * k); c.closePath(); c.fill(); }
  c.restore();
}
/** the colour of a rune's glowing inlay (same value the 3D piece uses) */
export const runeGlowColor = (id: RuneId) => hex6(STYLES[id].glyph);
/** the four Scroll Runes in story order, for any painter that wants to show them (share art) */
export const RUNE_ORDER: RuneId[] = ['toby', 'taboshi', 'patience', 'satoswap'];
let haloTex: THREE.Texture | null = null;
function halo(): THREE.Texture { if (haloTex) return haloTex; const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')!; const g = x.createRadialGradient(32, 32, 0, 32, 32, 32);
  g.addColorStop(0, 'rgba(255,255,255,1)'); g.addColorStop(0.35, 'rgba(255,255,255,.35)'); g.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = g; x.fillRect(0, 0, 64, 64);
  haloTex = new THREE.CanvasTexture(c); haloTex.userData.keep = true; return haloTex; }
export const RUNE_GLYPH_HEX: Record<RuneId, number> = { toby: STYLES.toby.glyph, taboshi: STYLES.taboshi.glyph, patience: STYLES.patience.glyph, satoswap: STYLES.satoswap.glyph, lily: STYLES.lily.glyph };
const PIECE_GEO = new Map<string, { bodyG: THREE.BufferGeometry; frameG: THREE.BufferGeometry; glyphG: THREE.BufferGeometry }>();
function pieceGeos(id: RuneId, lite: boolean) {
  const k = id + ':' + (lite ? 'L' : 'H');
  let hit = PIECE_GEO.get(k);
  if (hit) return hit;
  const S = STYLES[id], shape = S.shape(), cs = lite ? 8 : 18, bt = 0.045;
  const bodyG = new THREE.ExtrudeGeometry(shape, { depth: S.depth, bevelEnabled: true, bevelThickness: bt, bevelSize: bt, bevelSegments: lite ? 1 : 3, curveSegments: cs });
  bodyG.translate(0, 0, -S.depth / 2); bodyG.userData.keep = true;
  const frameG = new THREE.ExtrudeGeometry(frameOf(shape, 0.9, 0.8, id === 'patience' ? -0.05 : 0), { depth: 0.025, bevelEnabled: false, curveSegments: cs });
  frameG.userData.keep = true;
  const glyphG = new THREE.ExtrudeGeometry(S.glyphs(), { depth: 0.03, bevelEnabled: !lite, bevelThickness: 0.008, bevelSize: 0.006, bevelSegments: 1, curveSegments: cs });
  glyphG.userData.keep = true;
  hit = { bodyG, frameG, glyphG }; PIECE_GEO.set(k, hit); return hit;
}
const BLOOM_LAYER = 1; // gfx.BLOOM (kept local so this module stays import-light)
const anims: { o: THREE.Object3D; y: number; sp: number; ph: number; bob: number; spinners: THREE.Object3D[] }[] = [];
/** one rune piece, centred at the origin (about 1.25 m tall), spinning and bobbing via runeTick */
export function runePiece(id: RuneId, opt: { lit?: boolean; lite?: boolean; animate?: boolean } = {}): THREE.Group {
  const lit = opt.lit ?? true, lite = !!opt.lite, S = STYLES[id]; const g = new THREE.Group(); g.name = 'runePiece:' + id; g.userData.rune = id;
  const bt = 0.045, { bodyG, frameG, glyphG } = pieceGeos(id, lite);
  const bodyM = !lite && lit
    ? new THREE.MeshStandardMaterial({ color: S.body, roughness: 0.34, metalness: 0.22, emissive: S.body, emissiveIntensity: 0.24 })
    : new THREE.MeshToonMaterial({ color: lit ? S.body : 0x3a3f4a });
  const body = new THREE.Mesh(bodyG, bodyM); body.name = 'runeBody'; g.add(body);
  const zf = S.depth / 2 + bt; // face plane
  const frameM = !lite && lit
    ? new THREE.MeshStandardMaterial({ color: S.frame, roughness: 0.26, metalness: 0.68, emissive: S.frame, emissiveIntensity: 0.14 })
    : new THREE.MeshToonMaterial({ color: lit ? S.frame : 0x6a6a60 });
  const glyphM = new THREE.MeshBasicMaterial({ color: lit ? S.glyph : 0x4a5262, toneMapped: false });
  for (const sd of [1, -1]) {
    const f = new THREE.Mesh(frameG, frameM); f.position.z = sd * zf - (sd < 0 ? 0.025 : 0); if (sd < 0) { f.rotation.y = Math.PI; f.position.z = -zf; } g.add(f);
    const gl = new THREE.Mesh(glyphG, glyphM); gl.name = 'runeGlyph'; gl.position.z = sd > 0 ? zf - 0.004 : -zf + 0.004; if (sd < 0) gl.rotation.y = Math.PI; g.add(gl); /* NB27: the inlay stays crisp (off the bloom layer, so TOBY no longer washes out to white on High); the halo, motes and accents carry the glow */
  }
  const spinners: THREE.Object3D[] = [];
  if (id === 'satoswap') { const ring = new THREE.Mesh(new THREE.TorusGeometry(0.82, 0.025, 4, lite ? 28 : 56), new THREE.MeshBasicMaterial({ color: lit ? S.glyph : 0x4a5262, toneMapped: false })); ring.rotation.x = 1.2; if (lit) ring.layers.enable(BLOOM_LAYER); g.add(ring); spinners.push(ring); }
  if (id === 'patience') { const cap = new THREE.Mesh(new THREE.OctahedronGeometry(0.09, 0), new THREE.MeshBasicMaterial({ color: lit ? 0xffd890 : 0x4a5262, toneMapped: false })); cap.position.y = 0.95; if (lit) cap.layers.enable(BLOOM_LAYER); g.add(cap); spinners.push(cap); }
  if (id === 'toby') { const crown = new THREE.Mesh(new THREE.TorusGeometry(0.16, 0.022, 4, 20), new THREE.MeshBasicMaterial({ color: lit ? S.glyph : 0x4a5262, toneMapped: false })); crown.position.y = 0.92; crown.rotation.x = Math.PI / 2; if (lit) crown.layers.enable(BLOOM_LAYER); g.add(crown); spinners.push(crown); }
  if (!lite && lit) {
    const h = new THREE.Sprite(new THREE.SpriteMaterial({ map: halo(), color: S.glyph, blending: THREE.AdditiveBlending, transparent: true, depthWrite: false, opacity: 0.35 })); h.scale.setScalar(2.2); h.name = 'runeHalo'; g.add(h);
    const n = id === 'taboshi' ? 10 : 14, pos = new Float32Array(n * 3); for (let i = 0; i < n; i++) { const a = i / n * Math.PI * 2, r = 0.8 + (i % 3) * 0.12; pos.set([Math.cos(a) * r, Math.sin(i * 2.7) * 0.55, Math.sin(a) * r], i * 3); }
    const motes = new THREE.Points(new THREE.BufferGeometry().setAttribute('position', new THREE.BufferAttribute(pos, 3)), new THREE.PointsMaterial({ color: S.glyph, size: 0.07, transparent: true, opacity: 0.85, depthWrite: false, blending: THREE.AdditiveBlending, map: halo() }));
    motes.name = 'runeMotes'; motes.layers.enable(BLOOM_LAYER); g.add(motes); spinners.push(motes);
  }
  g.userData.spinners = spinners;
  if (opt.animate !== false) anims.push({ o: g, y: NaN, sp: 0.55 + (id.length % 3) * 0.12, ph: id.length * 1.7, bob: 0.07, spinners });
  return g;
}
/** NB26: spin + bob every live rune piece (pieces whose world was unloaded are dropped) */
export function runeTick(t: number) {
  for (let i = anims.length - 1; i >= 0; i--) { const a = anims[i]; let r: THREE.Object3D | null = a.o; while (r.parent) r = r.parent; if (!(r as any).isScene) { anims.splice(i, 1); continue; }
    if (Number.isNaN(a.y)) a.y = a.o.position.y; a.o.rotation.y = t * a.sp + a.ph; a.o.position.y = a.y + Math.sin(t * 1.3 + a.ph) * a.bob; a.spinners.forEach((s, k) => { s.rotation.z = t * (k % 2 ? -1.4 : 1.1); }); }
}
/** a rune on its carved plinth (base at y = 0, about 1.7 m tall): the piece hovers over a stepped stone foot with a glowing seat ring */
export function runeTablet(id: RuneId, lit = true, lite = false, plinth = true): THREE.Group {
  const g = new THREE.Group(); g.name = 'scrollRune:' + id; g.userData.rune = id;
  if (!plinth) { const p = runePiece(id, { lit, lite }); p.position.y = 1.0; g.add(p); return g; } /* hall pillars: the piece hovers on its own */
  const stone = new THREE.MeshToonMaterial({ color: 0x7e8290 }), dark = new THREE.MeshToonMaterial({ color: 0x5a5f6c });
  const b1 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.62, 0.16, lite ? 8 : 12), dark); b1.position.y = 0.08; g.add(b1);
  const b2 = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.48, 0.18, lite ? 8 : 12), stone); b2.position.y = 0.25; g.add(b2);
  const seat = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.03, 4, 24), new THREE.MeshBasicMaterial({ color: lit ? STYLES[id].glyph : 0x4a5262, toneMapped: false })); seat.rotation.x = Math.PI / 2; seat.position.y = 0.36; if (lit) seat.layers.enable(BLOOM_LAYER); g.add(seat);
  const p = runePiece(id, { lit, lite }); p.scale.setScalar(0.85); g.add(p); p.position.y = 1.0;
  return g;
}
/** inline SVG icon for HUD / board (no canvas needed) */
export function runeSvg(id: RuneId, px = 16): string {
  const c = runeInfo(id).color, gd = GOLD; let b = '';
  if (id === 'toby') b = `<path d="M3 17 C2 10 5 7 7 7 C6 3 11 3 10.5 7 Q12 6.5 13.5 7 C13 3 18 3 17 7 C19 7 22 10 21 17Z" fill="${c}"/>`;
  else if (id === 'satoswap') b = `<circle cx="12" cy="12" r="10" fill="${c}"/><path d="M12 12 m0 -1 a1 1 0 1 1 -1 1 a3 3 0 1 1 3 3 a5 5 0 1 1 -5 -5 a7 7 0 1 1 7 7" fill="none" stroke="${gd}" stroke-width="1.4"/>`;
  else if (id === 'patience') b = `<path d="M12 1 L23 20 H1Z" fill="${c}"/><path d="M12 8 L17.5 17 H6.5Z" fill="none" stroke="${gd}" stroke-width="1.4"/>`;
  else if (id === 'taboshi') b = `<circle cx="12" cy="12" r="10" fill="${c}"/><path d="M12 20 V12" stroke="${gd}" stroke-width="1.5"/><path d="M12 12 Q11 6 6 7 Q7 12 12 12Z M12 12 Q13 6 18 7 Q17 12 12 12Z" fill="${gd}"/>`;
  else b = `<path d="M2.2 10.8 A10 10 0 1 1 2.2 13.2 L11.5 12.4 L11.5 11.6Z" fill="${c}"/>`;
  return `<svg class="runeIco" viewBox="0 0 24 24" width="${px}" height="${px}" aria-hidden="true">${b}</svg>`;
}
