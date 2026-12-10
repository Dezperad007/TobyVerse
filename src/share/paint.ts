/* Share-card painter: low-level Canvas 2D helpers, palettes and the motif library.
   Everything is drawn in a fixed 1200x675 logical space and is deterministic for a seed, so a card always looks
   the same and a thumbnail is the same picture at a smaller scale. Loaded only when a share card is opened. */
export const CW = 1200, CH = 675;
export const TAU = Math.PI * 2;
export type C2 = CanvasRenderingContext2D;
export type Rng = () => number;

export function hashStr(s: string): number { let h = 0x811c9dc5; for (let i = 0; i < s.length; i++) { h ^= s.charCodeAt(i); h = Math.imul(h, 0x01000193); } return h >>> 0; }
export function mkRng(seed: number): Rng { let a = seed >>> 0 || 1; return () => { a = (a + 0x6D2B79F5) | 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296; }; }

// ---------- colour ----------
const hx = (h: string): [number, number, number] => { const n = parseInt(h.slice(1), 16); return [(n >> 16) & 255, (n >> 8) & 255, n & 255]; };
const toHex = (r: number, g: number, b: number) => '#' + [r, g, b].map(v => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0')).join('');
export const mix = (a: string, b: string, t: number) => { const A = hx(a), B = hx(b); return toHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t); };
export const rgba = (h: string, a: number) => { const [r, g, b] = hx(h); return `rgba(${r},${g},${b},${a})`; };
export const shade = (h: string, k: number) => k >= 0 ? mix(h, '#ffffff', k) : mix(h, '#000000', -k);
export function hueShift(h: string, deg: number) {
  let [r, g, b] = hx(h).map(v => v / 255); const mx = Math.max(r, g, b), mn = Math.min(r, g, b); let hh = 0, s = 0; const l = (mx + mn) / 2;
  if (mx !== mn) { const d = mx - mn; s = l > 0.5 ? d / (2 - mx - mn) : d / (mx + mn); hh = mx === r ? (g - b) / d + (g < b ? 6 : 0) : mx === g ? (b - r) / d + 2 : (r - g) / d + 4; hh /= 6; }
  hh = (hh + deg / 360 + 1) % 1; const q = l < 0.5 ? l * (1 + s) : l + s - l * s, p = 2 * l - q;
  const f = (t: number) => { t = (t + 1) % 1; return t < 1 / 6 ? p + (q - p) * 6 * t : t < 0.5 ? q : t < 2 / 3 ? p + (q - p) * (2 / 3 - t) * 6 : p; };
  return s === 0 ? toHex(l * 255, l * 255, l * 255) : toHex(f(hh + 1 / 3) * 255, f(hh) * 255, f(hh - 1 / 3) * 255);
}

// ---------- palettes (one per world / mood) ----------
export interface Pal { sky: [string, string, string]; neb: [string, string]; glow: string; acc: string; g: [string, string]; warm: string }
const P = (sky: [string, string, string], neb: [string, string], glow: string, acc: string, g: [string, string], warm: string): Pal => ({ sky, neb, glow, acc, g, warm });
export const PAL: Record<string, Pal> = {
  hub: P(['#04122a', '#0b3550', '#14707a'], ['#2fb39a', '#3a5bd0'], '#7fe3ff', '#36d654', ['#2a8fa8', '#0e3a4e'], '#ffd86b'),
  pond: P(['#07061a', '#1c1450', '#206a84'], ['#6b4fd8', '#2fb3b0'], '#a8ffe0', '#36d654', ['#2a8f9a', '#0d3d4a'], '#ffb6e6'),
  spore: P(['#0b0a1e', '#2c1858', '#6a2a72'], ['#a66bff', '#ff9a4a'], '#ffcf7a', '#c07aff', ['#5a3a90', '#1c1238'], '#ffb35a'),
  ember: P(['#120404', '#3a0e08', '#8a3412'], ['#ff6a2a', '#a0201a'], '#ffb14a', '#ff7a3a', ['#4a2c24', '#150a08'], '#ffd86b'),
  rift: P(['#0c0214', '#2a0a40', '#5a1a6a'], ['#ff4ad8', '#5a3aff'], '#ff9af0', '#d06bff', ['#4a2a70', '#140a24'], '#ff6a9a'),
  beyond: P(['#05030c', '#1a1430', '#4a3a48'], ['#d8c48a', '#6a5ab0'], '#ffe8a8', '#e8d08a', ['#6a6448', '#1a1810'], '#ffd86b'),
  waystone: P(['#101a3a', '#3a4a7a', '#e0906a'], ['#ffb08a', '#6a7ad8'], '#ffd2a8', '#a8c0ff', ['#6a7080', '#262a36'], '#ffc27a'),
  moss: P(['#04140c', '#0e3a24', '#3f7444'], ['#6ad87a', '#2a8a6a'], '#c8ff9a', '#7ad86a', ['#2f6a30', '#0c240f'], '#e8ff9a'),
  meadow: P(['#1a3a6a', '#4a8ac0', '#f4dc9a'], ['#ffffff', '#a8e0ff'], '#fff4c8', '#8ad84a', ['#62aa4c', '#2a5a2a'], '#ffe08a'),
  reeds: P(['#1a0e2a', '#6a3a6a', '#ee967a'], ['#ff9ab0', '#6ac0c0'], '#ffd0b0', '#6ad8b0', ['#2f6464', '#0e2424'], '#ffb08a'),
  drift: P(['#0a1a3a', '#2a5a9a', '#a4d6ec'], ['#c8f0ff', '#6aa0ff'], '#e8fbff', '#4fb4fe', ['#2a6a9a', '#0e2a44'], '#fff0c8'),
  frost: P(['#0a1424', '#3a5a7a', '#cfe0ea'], ['#e8f4ff', '#8ac0e8'], '#ffffff', '#9ae8ff', ['#d0dfec', '#6a84a0'], '#d8f0ff'),
  sun: P(['#2a1030', '#c0506a', '#ffc070'], ['#ffd08a', '#ff7a8a'], '#fff0b0', '#ffb04a', ['#de9e5c', '#7a4a2a'], '#ffe08a'),
  vault: P(['#081414', '#1a3a3a', '#55623f'], ['#d8b06a', '#2a8a7a'], '#ffd88a', '#d8b06a', ['#6a5636', '#201a10'], '#ffd86b'),
  toll: P(['#0a0408', '#3a0a14', '#74301c'], ['#ffcf4a', '#c0202a'], '#ffe07a', '#ffc83a', ['#4a3424', '#120a08'], '#ffd86b'),
  root: P(['#06100a', '#1a3020', '#55622c'], ['#9ae06a', '#d8a04a'], '#d8ff8a', '#9ad84a', ['#4a3420', '#120c08'], '#ffd08a'),
  echoes: P(['#060a18', '#1a2a5a', '#64403a'], ['#7ab4ff', '#ff8a4a'], '#a8d8ff', '#7ab4ff', ['#34344a', '#0c0c16'], '#ffa85a'),
  epoch: P(['#081020', '#2a3a6a', '#74643c'], ['#4f8aff', '#ffd86b'], '#e8f0ff', '#6ad86a', ['#56565e', '#1a1a20'], '#ffd86b'),
  current: P(['#020a18', '#0a2a5a', '#0a6480'], ['#7fe3ff', '#4a5aff'], '#c8f8ff', '#7fe3ff', ['#0a4a6a', '#021424'], '#a8ffe0'),
  nebula: P(['#08041a', '#2a0e4a', '#641c64'], ['#c86bff', '#ff6ab0'], '#f0c8ff', '#c9a8ff', ['#4a3470', '#100a20'], '#ffd0f0'),
  deeds: P(['#06182a', '#0a4a6a', '#52b8b4'], ['#6ae8d8', '#ffd86b'], '#e8fff8', '#4ad8c0', ['#0c6474', '#02202a'], '#ffd86b'),
  continent: P(['#060c10', '#123a2a', '#94843e'], ['#6ad87a', '#ffd86b'], '#fff0b0', '#36d654', ['#215a32', '#081a10'], '#ffd86b'),
  obs: P(['#050a1c', '#14204a', '#30306a'], ['#6a8aff', '#d8b06a'], '#ffe8b0', '#d8b06a', ['#343a5e', '#0c1020'], '#ffd88a'),
  shadow: P(['#030306', '#120a14', '#300f18'], ['#a01a2a', '#3a1a5a'], '#ff4a4a', '#ff5a5a', ['#1c1016', '#050306'], '#ff8a6a'),
  sat0: P(['#010408', '#04182a', '#0a3044'], ['#7fe3ff', '#2a5aff'], '#c8f8ff', '#7fe3ff', ['#08283a', '#010810'], '#a8ffe0'),
  jade: P(['#03140c', '#0a3a24', '#1f6440'], ['#36d654', '#d8ffe0'], '#c8ffd8', '#36d654', ['#14583a', '#03160c'], '#ffd86b'),
  dawn: P(['#1a1438', '#6a5a9a', '#ffd0a0'], ['#ffd8b0', '#a8a0ff'], '#fff4e0', '#ffc27a', ['#4a6a5a', '#1a2a24'], '#ffe0a0'),
};

// ---------- primitive drawing ----------
export function glow(c: C2, x: number, y: number, r: number, col: string, a = 0.6) {
  const g = c.createRadialGradient(x, y, 0, x, y, r); g.addColorStop(0, rgba(col, a)); g.addColorStop(0.35, rgba(col, a * 0.45)); g.addColorStop(1, rgba(col, 0));
  const o = c.globalCompositeOperation; c.globalCompositeOperation = 'lighter'; c.fillStyle = g; c.fillRect(x - r, y - r, r * 2, r * 2); c.globalCompositeOperation = o;
}
export function circle(c: C2, x: number, y: number, r: number, fill?: string | CanvasGradient) { c.beginPath(); c.arc(x, y, Math.max(0.1, r), 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
export function ellipse(c: C2, x: number, y: number, rx: number, ry: number, rot = 0, fill?: string | CanvasGradient) { c.beginPath(); c.ellipse(x, y, Math.max(0.1, rx), Math.max(0.1, ry), rot, 0, TAU); if (fill) { c.fillStyle = fill; c.fill(); } }
export function lin(c: C2, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]) { const g = c.createLinearGradient(x0, y0, x1, y1); for (const [t, s] of stops) g.addColorStop(t, s); return g; }
export function rad(c: C2, x: number, y: number, r0: number, r1: number, stops: [number, string][], x1 = x, y1 = y) { const g = c.createRadialGradient(x, y, r0, x1, y1, r1); for (const [t, s] of stops) g.addColorStop(t, s); return g; }
export function rrect(c: C2, x: number, y: number, w: number, h: number, r: number) { c.beginPath(); c.moveTo(x + r, y); c.arcTo(x + w, y, x + w, y + h, r); c.arcTo(x + w, y + h, x, y + h, r); c.arcTo(x, y + h, x, y, r); c.arcTo(x, y, x + w, y, r); c.closePath(); }
/** a wobbly closed blob (watercolour / foliage / cloud) */
export function blob(c: C2, x: number, y: number, rx: number, ry: number, R: Rng, wob = 0.18, n = 14) {
  const pts: [number, number][] = []; const ph = R() * TAU;
  for (let i = 0; i < n; i++) { const a = (i / n) * TAU, k = 1 + (R() - 0.5) * 2 * wob + Math.sin(a * 3 + ph) * wob * 0.5; pts.push([x + Math.cos(a) * rx * k, y + Math.sin(a) * ry * k]); }
  c.beginPath(); for (let i = 0; i < n; i++) { const p = pts[i], q = pts[(i + 1) % n]; const mx = (p[0] + q[0]) / 2, my = (p[1] + q[1]) / 2; if (i === 0) c.moveTo(mx, my); else c.quadraticCurveTo(p[0], p[1], mx, my); }
  const p0 = pts[0], p1 = pts[1]; c.quadraticCurveTo(p0[0], p0[1], (p0[0] + p1[0]) / 2, (p0[1] + p1[1]) / 2); c.closePath();
}
export function wash(c: C2, x: number, y: number, rx: number, ry: number, col: string, R: Rng, a = 0.12, layers = 4) {
  for (let i = 0; i < layers; i++) { blob(c, x + (R() - 0.5) * rx * 0.3, y + (R() - 0.5) * ry * 0.3, rx * (0.7 + R() * 0.45), ry * (0.7 + R() * 0.45), R, 0.22, 16); c.fillStyle = rgba(col, a * (0.6 + R() * 0.6)); c.fill(); }
}
/** a cel-shaded sphere: soft base, hard-edged terminator, highlight and rim light */
export function sphere(c: C2, x: number, y: number, r: number, base: string, opt: { rim?: string; lx?: number; ly?: number; band?: string; spec?: number } = {}) {
  const lx = opt.lx ?? -0.45, ly = opt.ly ?? -0.55;
  circle(c, x, y, r, rad(c, x + lx * r * 0.5, y + ly * r * 0.5, r * 0.1, r * 1.1, [[0, shade(base, 0.25)], [0.6, base], [1, shade(base, -0.35)]]));
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip();
  if (opt.band) { for (let i = -2; i <= 2; i++) { ellipse(c, x, y + i * r * 0.36, r * 1.2, r * 0.07, -0.18, rgba(opt.band, 0.22)); } }
  circle(c, x - lx * r * 0.62, y - ly * r * 0.62, r * 1.02, rgba(shade(base, -0.6), 0.55));
  ellipse(c, x + lx * r * 0.42, y + ly * r * 0.48, r * 0.26, r * 0.14, -0.6, rgba('#ffffff', opt.spec ?? 0.35));
  c.restore();
  if (opt.rim) { c.save(); c.beginPath(); c.arc(x, y, r - 1.5, 0, TAU); c.strokeStyle = rgba(opt.rim, 0.75); c.lineWidth = 3; c.stroke(); c.restore(); glow(c, x, y, r * 1.5, opt.rim, 0.18); }
}
export function star4(c: C2, x: number, y: number, r: number, col: string, a = 1) {
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = rgba(col, a); c.beginPath();
  c.moveTo(x, y - r); c.quadraticCurveTo(x, y, x + r, y); c.quadraticCurveTo(x, y, x, y + r); c.quadraticCurveTo(x, y, x - r, y); c.quadraticCurveTo(x, y, x, y - r); c.fill(); c.restore(); glow(c, x, y, r * 1.4, col, 0.35 * a);
}
export function spiralPath(c: C2, x: number, y: number, r: number, turns = 3, dir = 1, start = 0) {
  c.beginPath(); const n = 160 * turns; for (let i = 0; i <= n; i++) { const t = i / n, a = start + dir * t * turns * TAU, rr = r * t; const px = x + Math.cos(a) * rr, py = y + Math.sin(a) * rr; if (i) c.lineTo(px, py); else c.moveTo(px, py); }
}
let grainTile: HTMLCanvasElement | null = null;
export function grain(c: C2, a = 0.07) {
  if (!grainTile) { grainTile = document.createElement('canvas'); grainTile.width = grainTile.height = 192; const g = grainTile.getContext('2d')!; const im = g.createImageData(192, 192); const R = mkRng(777);
    for (let i = 0; i < im.data.length; i += 4) { const v = 110 + R() * 145; im.data[i] = im.data[i + 1] = im.data[i + 2] = v; im.data[i + 3] = 255; } g.putImageData(im, 0, 0); }
  c.save(); c.globalAlpha = a; c.globalCompositeOperation = 'overlay'; c.fillStyle = c.createPattern(grainTile, 'repeat')!; c.fillRect(0, 0, CW, CH); c.restore();
}
