import { SCROLL_RUNES, paintRunePiece, runeGlowColor, RUNE_ORDER, type RuneId } from '../scrollrunes';
/* The motif library: each painter draws one art-directed subject (a world landmark, a character, a guardian,
   a relic) at (x, y) with scale s (1 = about 220 px tall), in the stage palette. x,y is the base/ground point
   for grounded subjects and the centre for floating ones. */
import { type C2, type Rng, type Pal, TAU, CW, CH, glow, circle, ellipse, lin, rad, rrect, blob, wash, sphere, star4, spiralPath, rgba, mix, shade, hueShift } from './paint';

export interface Stage { c: C2; R: Rng; pal: Pal; gy: number; opt: Record<string, string> }
export type Motif = (S: Stage, x: number, y: number, s: number, v?: string) => void;
const J = (R: Rng, k: number) => (R() - 0.5) * 2 * k;

// ---------- characters ----------
/** Sensei: a compact armoured toad, two big round eyes on top of a dark square face, plates with jade glow lines */
export const sensei: Motif = (S, x, y, s, v) => {
  const c = S.c, k = s * 1.0, ghost = v === 'ghost', sil = v === 'sil';
  c.save(); c.translate(x, y); c.scale(k, k);
  if (ghost) c.globalAlpha = 0.55;
  ellipse(c, 0, 2, 46, 9, 0, rgba('#000000', 0.35));
  const armour = sil ? '#0b1218' : ghost ? '#8a9ab0' : '#7c8a98', dark = sil ? '#05080b' : ghost ? '#4a566a' : '#3a4048', line = ghost ? '#9ad0ff' : S.pal.acc === '#ff5a5a' ? '#36d654' : '#36d654';
  // legs + boots
  for (const sx of [-1, 1]) { rrect(c, sx * 16 - 9, -40, 18, 34, 6); c.fillStyle = dark; c.fill(); rrect(c, sx * 16 - 12, -14, 24, 14, 5); c.fillStyle = armour; c.fill(); }
  // torso plates
  rrect(c, -34, -104, 68, 66, 16); c.fillStyle = lin(c, -34, -104, 34, -38, [[0, shade(armour, 0.25)], [1, shade(armour, -0.3)]]); c.fill();
  rrect(c, -26, -96, 52, 30, 10); c.fillStyle = shade(armour, 0.15); c.fill();
  // arms
  for (const sx of [-1, 1]) { rrect(c, sx * 38 - 11, -100, 22, 48, 10); c.fillStyle = shade(armour, -0.12); c.fill(); circle(c, sx * 38, -52, 11, dark); }
  // glow lines
  if (!sil) { c.strokeStyle = line; c.lineWidth = 3; c.shadowColor = line; c.shadowBlur = 12; c.beginPath(); c.moveTo(0, -96); c.lineTo(0, -44); c.moveTo(-24, -70); c.lineTo(24, -70); c.moveTo(-30, -42); c.quadraticCurveTo(0, -34, 30, -42); c.stroke(); c.shadowBlur = 0; }
  // collar
  ellipse(c, 0, -106, 40, 9, 0, shade(armour, 0.3));
  // head: dark rounded square
  rrect(c, -40, -176, 80, 72, 18); c.fillStyle = lin(c, -40, -176, 40, -104, [[0, shade(dark, 0.18)], [1, shade(dark, -0.3)]]); c.fill();
  // eyes: grey lids over white, black pupils
  for (const sx of [-1, 1]) { const ex = sx * 22, ey = -182;
    circle(c, ex, ey, 24, sil ? '#05080b' : '#8e9298');
    if (!sil) { c.save(); c.beginPath(); c.arc(ex, ey, 24, 0, Math.PI); c.clip(); c.fillStyle = '#eef0f2'; c.fillRect(ex - 24, ey, 48, 24); c.fillStyle = '#0a0a0c'; c.fillRect(ex + (sx > 0 ? 0 : 0), ey, sx > 0 ? 24 : 24, 24); c.restore();
      ellipse(c, ex - 8, ey - 12, 8, 4, -0.4, rgba('#ffffff', 0.35)); } }
  c.restore();
  if (!sil && !ghost) glow(S.c, x, y - 70 * k, 140 * k, S.pal.acc, 0.12);
};
/** Hasu: a glossy round jade companion with a leaf crest, closed happy eyes, blush and Taboshi-leaf feet */
export const hasu: Motif = (S, x, y, s, v) => {
  const c = S.c, r = 60 * s, cy = y - r * 1.05, fly = v === 'fly';
  glow(c, x, cy, r * 3, '#36d654', 0.25);
  if (!fly) for (const sx of [-1, 1]) { c.save(); c.translate(x + sx * r * 0.42, y - 4 * s); c.rotate(sx * 0.35); leafShape(c, 0, 0, r * 0.5, r * 0.22, '#2D8B36'); c.restore(); }
  for (const sx of [-1, 1]) { c.save(); c.translate(x + sx * r * 0.95, cy - r * 0.05); c.rotate(sx * (fly ? -0.9 : -0.4)); leafShape(c, 0, 0, r * (fly ? 0.9 : 0.55), r * 0.3, '#36d654'); c.restore(); }
  sphere(c, x, cy, r, '#2D8B36', { rim: '#a8ffe0', spec: 0.6 });
  // crest
  for (const [a, l, col] of [[-0.5, 0.55, '#eafff0'], [0, 0.75, '#36d654'], [0.5, 0.55, '#eafff0']] as [number, number, string][]) { c.save(); c.translate(x, cy - r * 0.92); c.rotate(a - Math.PI / 2); leafShape(c, 0, 0, r * l, r * 0.2, col); c.restore(); }
  // face
  c.strokeStyle = '#0e2412'; c.lineWidth = 3.4 * s; c.lineCap = 'round';
  for (const sx of [-1, 1]) { c.beginPath(); c.arc(x + sx * r * 0.32, cy - r * 0.05, r * 0.13, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); ellipse(c, x + sx * r * 0.52, cy + r * 0.2, r * 0.13, r * 0.07, 0, rgba('#ff8aa8', 0.45)); }
  c.beginPath(); c.arc(x, cy + r * 0.12, r * 0.16, Math.PI * 0.15, Math.PI * 0.85); c.stroke();
};
export function leafShape(c: C2, x: number, y: number, len: number, w: number, col: string) {
  c.beginPath(); c.moveTo(x, y); c.bezierCurveTo(x + len * 0.3, y - w, x + len * 0.75, y - w * 0.8, x + len, y); c.bezierCurveTo(x + len * 0.75, y + w * 0.8, x + len * 0.3, y + w, x, y); c.closePath();
  c.fillStyle = lin(c, x, y - w, x, y + w, [[0, shade(col, 0.25)], [1, shade(col, -0.25)]]); c.fill();
  c.strokeStyle = rgba(shade(col, 0.5), 0.6); c.lineWidth = Math.max(1, w * 0.08); c.beginPath(); c.moveTo(x + len * 0.05, y); c.lineTo(x + len * 0.9, y); c.stroke();
}
/** both heroes, side by side (the scene witness used on memories) */
export const duo: Motif = (S, x, y, s) => { sensei(S, x - 40 * s, y, s * 0.9); hasu(S, x + 48 * s, y, s * 0.55); };
/** a Keeper toad: wide head, bulging eyes, round body; the variant picks the Keeper */
export const toad: Motif = (S, x, y, s, v = 'satoby') => {
  const c = S.c; const col = v === 'og' ? '#7a8a3a' : v === 'hush' ? '#4a5a8a' : '#3aa06a', acc = v === 'og' ? '#ffd86b' : v === 'hush' ? '#c9a8ff' : '#7fe3ff';
  c.save(); c.translate(x, y); c.scale(s, s);
  ellipse(c, 0, 0, 80, 12, 0, rgba('#000', 0.35));
  ellipse(c, 0, -60, 78, 60, 0, lin(c, 0, -120, 0, 0, [[0, shade(col, 0.2)], [1, shade(col, -0.35)]]));
  ellipse(c, 0, -40, 50, 34, 0, rgba(shade(col, 0.5), 0.5));
  for (const sx of [-1, 1]) { ellipse(c, sx * 62, -6, 30, 12, 0, shade(col, -0.2)); circle(c, sx * 40, -118, 26, shade(col, 0.1)); circle(c, sx * 40, -118, 16, '#f4f0d0'); ellipse(c, sx * 40, -116, 9, 13, 0, '#0a0a0a'); circle(c, sx * 36, -123, 4, '#fff'); }
  c.strokeStyle = shade(col, -0.5); c.lineWidth = 4; c.beginPath(); c.arc(0, -82, 34, 0.2, Math.PI - 0.2); c.stroke();
  if (v === 'og') { c.fillStyle = acc; c.beginPath(); c.moveTo(-34, -142); for (let i = 0; i <= 4; i++) { c.lineTo(-34 + i * 17, i % 2 ? -150 : -172); } c.lineTo(34, -142); c.closePath(); c.fill(); c.strokeStyle = '#6a4a10'; c.lineWidth = 6; c.beginPath(); c.moveTo(90, 0); c.lineTo(110, -170); c.stroke(); circle(c, 110, -176, 10, acc); }
  else if (v === 'hush') { c.fillStyle = rgba('#20204a', 0.85); c.beginPath(); c.moveTo(-86, -40); c.quadraticCurveTo(-90, -170, 0, -178); c.quadraticCurveTo(90, -170, 86, -40); c.quadraticCurveTo(60, -120, 0, -126); c.quadraticCurveTo(-60, -120, -86, -40); c.fill(); }
  else { c.strokeStyle = acc; c.lineWidth = 3; c.beginPath(); c.moveTo(0, -120); c.lineTo(0, -170); c.stroke(); circle(c, 0, -174, 7, acc); }
  c.restore(); glow(c, x, y - 80 * s, 160 * s, acc, 0.14);
};
/** Shadower: a hooded silhouette made of smoke, with ember eyes */
export const shadower: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; c.save(); c.translate(x, y); c.scale(s, s);
  for (let i = 0; i < 18; i++) { blob(c, J(R, 70), -40 - R() * 160, 40 + R() * 40, 30 + R() * 30, R, 0.3); c.fillStyle = rgba('#0a0610', 0.18); c.fill(); }
  c.beginPath(); c.moveTo(-70, 0); c.quadraticCurveTo(-80, -150, -40, -210); c.quadraticCurveTo(0, -250, 40, -210); c.quadraticCurveTo(80, -150, 70, 0); c.quadraticCurveTo(40, -20, 0, -6); c.quadraticCurveTo(-40, -20, -70, 0); c.fillStyle = lin(c, 0, -250, 0, 0, [[0, '#1a0e1e'], [1, '#050208']]); c.fill();
  ellipse(c, 0, -178, 34, 30, 0, '#000000');
  for (const sx of [-1, 1]) { ellipse(c, sx * 13, -180, 8, 4, sx * 0.3, v === 'blue' ? '#7fe3ff' : '#ff3a3a'); }
  c.restore(); for (const sx of [-1, 1]) glow(c, x + sx * 13 * s, y - 180 * s, 40 * s, v === 'blue' ? '#7fe3ff' : '#ff3a3a', 0.6);
};

// ---------- flora ----------
export const lotus: Motif = (S, x, y, s, v) => {
  const c = S.c, petal = v === 'gold' ? '#ffe08a' : v === 'jade' ? '#7affb0' : '#ffb6e6', core = v === 'jade' ? '#eafff0' : '#fff4b0';
  glow(c, x, y - 30 * s, 220 * s, petal, 0.35);
  ellipse(c, x, y + 6 * s, 150 * s, 30 * s, 0, rgba('#2D8B36', 0.9)); ellipse(c, x, y + 2 * s, 140 * s, 24 * s, 0, rgba('#36d654', 0.6));
  const layers: [number, number, number][] = [[9, 110, 0.4], [7, 85, 0.75], [5, 60, 1]];
  for (const [n, len, a] of layers) for (let i = 0; i < n; i++) {
    const ang = -Math.PI / 2 + (i - (n - 1) / 2) * (Math.PI / (n + 1)) * 1.1; c.save(); c.translate(x, y - 6 * s); c.rotate(ang + Math.PI / 2);
    c.beginPath(); c.moveTo(0, 0); c.bezierCurveTo(-26 * s, -len * 0.4 * s, -16 * s, -len * 0.85 * s, 0, -len * s); c.bezierCurveTo(16 * s, -len * 0.85 * s, 26 * s, -len * 0.4 * s, 0, 0);
    c.fillStyle = lin(c, 0, 0, 0, -len * s, [[0, shade(petal, -0.25 * a)], [0.7, petal], [1, shade(petal, 0.5)]]); c.globalAlpha = 0.6 + 0.4 * a; c.fill(); c.globalAlpha = 1;
    c.strokeStyle = rgba(shade(petal, 0.6), 0.5); c.lineWidth = 1.2; c.stroke(); c.restore(); }
  circle(c, x, y - 18 * s, 16 * s, core); glow(c, x, y - 18 * s, 70 * s, core, 0.7);
};
export const lilypads: Motif = (S, _x, _y, s) => {
  const c = S.c, R = S.R; for (let i = 0; i < 9; i++) { const px = 80 + R() * 1060, py = S.gy + 20 + R() * (CH - S.gy - 40), d = (py - S.gy) / (CH - S.gy); const rr = (18 + R() * 30) * (0.5 + d) * s;
    c.save(); c.translate(px, py); c.scale(1, 0.38); c.beginPath(); const nA = R() * TAU; c.arc(0, 0, rr, nA + 0.35, nA + TAU - 0.05); c.lineTo(0, 0); c.closePath(); c.fillStyle = lin(c, -rr, -rr, rr, rr, [[0, '#4fbf5a'], [1, '#1f6f2e']]); c.fill(); c.strokeStyle = rgba('#a8ffb0', 0.35); c.lineWidth = 2; c.stroke(); c.restore();
    if (R() < 0.3) { circle(c, px + rr * 0.2, py - rr * 0.18, rr * 0.18, '#ffb6e6'); glow(c, px + rr * 0.2, py - rr * 0.18, rr * 0.8, '#ffb6e6', 0.4); } }
};
export const mushrooms: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const n = v === 'one' ? 1 : 4;
  for (let i = 0; i < n; i++) { const k = i === 0 ? 1 : 0.35 + R() * 0.35, mx = x + (i === 0 ? 0 : J(R, 230)), h = 190 * s * k, w = 150 * s * k, cap = i % 2 ? S.pal.neb[1] : S.pal.acc;
    c.fillStyle = lin(c, mx - w * 0.15, 0, mx + w * 0.15, 0, [[0, '#f0e0c8'], [1, '#a89070']]); c.beginPath(); c.moveTo(mx - w * 0.12, y); c.quadraticCurveTo(mx - w * 0.2, y - h * 0.5, mx - w * 0.08, y - h); c.lineTo(mx + w * 0.08, y - h); c.quadraticCurveTo(mx + w * 0.2, y - h * 0.5, mx + w * 0.12, y); c.closePath(); c.fill();
    c.beginPath(); c.moveTo(mx - w * 0.5, y - h * 0.88); c.quadraticCurveTo(mx - w * 0.45, y - h * 1.35, mx, y - h * 1.38); c.quadraticCurveTo(mx + w * 0.45, y - h * 1.35, mx + w * 0.5, y - h * 0.88); c.quadraticCurveTo(mx, y - h * 0.98, mx - w * 0.5, y - h * 0.88);
    c.fillStyle = lin(c, mx, y - h * 1.38, mx, y - h * 0.88, [[0, shade(cap, 0.3)], [1, shade(cap, -0.3)]]); c.fill();
    for (let j = 0; j < 5; j++) circle(c, mx + J(R, w * 0.32), y - h * (1.05 + R() * 0.22), w * (0.03 + R() * 0.03), rgba('#fff8e0', 0.8));
    glow(c, mx, y - h * 0.95, w * 0.9, cap, 0.3); }
};
export const reeds: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; for (let i = 0; i < 7; i++) { const rx = x + (i - 3) * 34 * s + J(R, 8), h = (200 + R() * 120) * s, lean = J(R, 30) * s;
    c.strokeStyle = lin(c, rx, y, rx, y - h, [[0, '#1f4a3a'], [1, '#6ad8b0']]); c.lineWidth = 6 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(rx, y); c.quadraticCurveTo(rx + lean * 0.3, y - h * 0.5, rx + lean, y - h); c.stroke();
    ellipse(c, rx + lean, y - h - 18 * s, 9 * s, 26 * s, lean / h, '#7a4a2a'); glow(c, rx + lean, y - h - 18 * s, 30 * s, S.pal.glow, 0.25);
    c.save(); c.translate(rx + lean * 0.5, y - h * 0.5); c.rotate(-0.6 + R() * 1.2); leafShape(c, 0, 0, 60 * s, 8 * s, '#3a8a6a'); c.restore(); }
};
export const tree: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const leaf = v === 'blossom' ? '#ffb6d0' : v === 'autumn' ? '#e8904a' : S.pal.acc;
  c.fillStyle = lin(c, x - 20 * s, 0, x + 20 * s, 0, [[0, '#5a3a24'], [1, '#2a1a10']]); c.beginPath(); c.moveTo(x - 16 * s, y); c.quadraticCurveTo(x - 6 * s, y - 100 * s, x - 30 * s, y - 170 * s); c.lineTo(x + 6 * s, y - 160 * s); c.quadraticCurveTo(x + 10 * s, y - 90 * s, x + 18 * s, y); c.fill();
  for (let i = 0; i < 9; i++) { blob(c, x - 10 * s + J(R, 90 * s), y - 190 * s + J(R, 50 * s), (50 + R() * 40) * s, (36 + R() * 24) * s, R, 0.25); c.fillStyle = rgba(shade(leaf, J(R, 0.3)), 0.85); c.fill(); }
  glow(c, x - 10 * s, y - 200 * s, 160 * s, leaf, 0.15);
};
export const leaf: Motif = (S, x, y, s) => {
  const c = S.c; glow(c, x, y, 230 * s, '#36d654', 0.4); c.save(); c.translate(x - 130 * s, y + 40 * s); c.rotate(-0.35); leafShape(c, 0, 0, 280 * s, 90 * s, '#2D8B36');
  c.strokeStyle = rgba('#d8ffe0', 0.4); c.lineWidth = 2; for (let i = 1; i < 6; i++) { c.beginPath(); c.moveTo(i * 44 * s, 0); c.lineTo(i * 44 * s + 30 * s, -46 * s * Math.sin(i / 6 * Math.PI)); c.moveTo(i * 44 * s, 0); c.lineTo(i * 44 * s + 30 * s, 46 * s * Math.sin(i / 6 * Math.PI)); c.stroke(); } c.restore();
  ellipse(c, x + 40 * s, y - 8 * s, 50 * s, 10 * s, -0.35, rgba('#ffffff', 0.25));
};
export const seed: Motif = (S, x, y, s, v) => {
  const c = S.c; glow(c, x, y, 200 * s, S.pal.glow, 0.55);
  if (v === 'egg') { ellipse(c, x, y, 70 * s, 92 * s, 0, rad(c, x - 20 * s, y - 30 * s, 5, 110 * s, [[0, '#f4fff0'], [0.6, '#a8e8b0'], [1, '#2D8B36']])); c.strokeStyle = '#1f5a2a'; c.lineWidth = 3 * s; c.beginPath(); c.moveTo(x - 50 * s, y - 10 * s); for (let i = 0; i < 6; i++) c.lineTo(x - 50 * s + (i + 1) * 17 * s, y - 10 * s + (i % 2 ? -14 : 12) * s); c.stroke(); for (let i = 0; i < 6; i++) leafShape(c, x + Math.cos(i) * 80 * s, y + 80 * s, 30 * s, 9 * s, '#36d654'); return; }
  if (v === 'sprout') { c.strokeStyle = '#36d654'; c.lineWidth = 8 * s; c.beginPath(); c.moveTo(x, y + 60 * s); c.quadraticCurveTo(x - 10 * s, y, x, y - 60 * s); c.stroke(); c.save(); c.translate(x, y - 50 * s); c.rotate(-2.4); leafShape(c, 0, 0, 80 * s, 26 * s, '#36d654'); c.restore(); c.save(); c.translate(x, y - 56 * s); c.rotate(-0.7); leafShape(c, 0, 0, 90 * s, 28 * s, '#2D8B36'); c.restore(); ellipse(c, x, y + 64 * s, 110 * s, 20 * s, 0, '#4a3420'); return; }
  ellipse(c, x, y, 34 * s, 46 * s, 0.3, rad(c, x - 10 * s, y - 15 * s, 2, 60 * s, [[0, '#fff8d0'], [0.5, '#d8b06a'], [1, '#6a4a20']]));
  c.save(); c.globalAlpha = 0.35; ellipse(c, x, y, 70 * s, 90 * s, 0.3); c.strokeStyle = '#eafff0'; c.lineWidth = 1.5; c.setLineDash([4, 6]); c.stroke(); c.restore();
};

// ---------- architecture ----------
export const observatory: Motif = (S, x, y, s) => {
  const c = S.c; const st = '#c8c0a8', dk = '#5a5448';
  ellipse(c, x, y, 260 * s, 30 * s, 0, rgba('#000', 0.3));
  for (let i = 0; i < 3; i++) { rrect(c, x - (230 - i * 20) * s, y - (i + 1) * 14 * s, (460 - i * 40) * s, 14 * s, 4); c.fillStyle = shade(st, -0.1 * i - 0.1); c.fill(); }
  const by = y - 42 * s; rrect(c, x - 170 * s, by - 120 * s, 340 * s, 120 * s, 6); c.fillStyle = lin(c, x - 170 * s, 0, x + 170 * s, 0, [[0, shade(st, 0.1)], [0.6, st], [1, shade(st, -0.35)]]); c.fill();
  for (let i = -3; i <= 3; i++) { rrect(c, x + i * 46 * s - 9 * s, by - 118 * s, 18 * s, 118 * s, 4); c.fillStyle = shade(st, 0.22); c.fill(); }
  rrect(c, x - 28 * s, by - 86 * s, 56 * s, 86 * s, 26 * s); c.fillStyle = '#1a1424'; c.fill(); glow(c, x, by - 40 * s, 70 * s, S.pal.warm, 0.6);
  c.beginPath(); c.arc(x, by - 120 * s, 175 * s, Math.PI, 0); c.closePath(); c.fillStyle = rad(c, x - 60 * s, by - 230 * s, 10, 240 * s, [[0, '#ffe8b0'], [0.4, '#d8a04a'], [1, '#6a4a1a']]); c.fill();
  c.save(); c.clip(); c.strokeStyle = rgba('#3a2a10', 0.45); c.lineWidth = 2; for (let i = -4; i <= 4; i++) { c.beginPath(); c.ellipse(x, by - 120 * s, Math.abs(i) * 40 * s, 175 * s, 0, Math.PI, 0); c.stroke(); } c.restore();
  c.save(); c.translate(x + 20 * s, by - 160 * s); c.rotate(-0.5); rrect(c, -16 * s, -150 * s, 32 * s, 160 * s, 8); c.fillStyle = '#b88a3a'; c.fill(); rrect(c, -20 * s, -160 * s, 40 * s, 24 * s, 6); c.fillStyle = '#e8c070'; c.fill(); c.restore();
  ellipse(c, x, by - 120 * s, 175 * s, 10 * s, 0, rgba('#ffe8b0', 0.5));
  glow(c, x, by - 160 * s, 300 * s, S.pal.warm, 0.12);
};
export const telescope: Motif = (S, x, y, s) => { const c = S.c; c.strokeStyle = '#8a6a2a'; c.lineWidth = 7 * s; c.beginPath(); for (const a of [-0.4, 0, 0.4]) { c.moveTo(x, y - 110 * s); c.lineTo(x + Math.sin(a) * 90 * s, y); } c.stroke();
  c.save(); c.translate(x, y - 120 * s); c.rotate(-0.6); rrect(c, -110 * s, -20 * s, 230 * s, 40 * s, 14 * s); c.fillStyle = lin(c, 0, -20 * s, 0, 20 * s, [[0, '#f0d080'], [0.5, '#b88a3a'], [1, '#6a4a1a']]); c.fill();
  for (const bx of [-60, 10, 80]) { c.fillStyle = '#5a3a10'; c.fillRect(bx * s, -22 * s, 8 * s, 44 * s); } circle(c, 122 * s, 0, 22 * s, '#2a2040'); glow(c, 122 * s, 0, 60 * s, S.pal.glow, 0.5); c.restore(); };
export const arch: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R, st = v === 'torii' ? '#b8402a' : '#8a8a80';
  if (v === 'torii') { for (const sx of [-1, 1]) { rrect(c, x + sx * 110 * s - 12 * s, y - 250 * s, 24 * s, 250 * s, 6); c.fillStyle = lin(c, x + sx * 110 * s - 12 * s, 0, x + sx * 110 * s + 12 * s, 0, [[0, shade(st, 0.2)], [1, shade(st, -0.35)]]); c.fill(); }
    c.fillStyle = '#2a1a14'; c.beginPath(); c.moveTo(x - 170 * s, y - 262 * s); c.quadraticCurveTo(x, y - 240 * s, x + 170 * s, y - 262 * s); c.lineTo(x + 160 * s, y - 286 * s); c.quadraticCurveTo(x, y - 266 * s, x - 160 * s, y - 286 * s); c.fill();
    rrect(c, x - 140 * s, y - 226 * s, 280 * s, 16 * s, 4); c.fillStyle = st; c.fill(); glow(c, x, y - 120 * s, 150 * s, S.pal.glow, 0.25); return; }
  c.beginPath(); c.moveTo(x - 150 * s, y); c.lineTo(x - 150 * s, y - 170 * s); c.arc(x, y - 170 * s, 150 * s, Math.PI, 0); c.lineTo(x + 150 * s, y); c.lineTo(x + 100 * s, y); c.lineTo(x + 100 * s, y - 170 * s); c.arc(x, y - 170 * s, 100 * s, 0, Math.PI, true); c.lineTo(x - 100 * s, y); c.closePath();
  c.fillStyle = lin(c, x - 150 * s, 0, x + 150 * s, 0, [[0, shade(st, 0.15)], [0.5, st], [1, shade(st, -0.45)]]); c.fill();
  c.strokeStyle = rgba('#2a2a24', 0.4); c.lineWidth = 2; for (let a = Math.PI; a <= TAU + 0.01; a += Math.PI / 7) { c.beginPath(); c.moveTo(x + Math.cos(a) * 100 * s, y - 170 * s + Math.sin(a) * 100 * s); c.lineTo(x + Math.cos(a) * 150 * s, y - 170 * s + Math.sin(a) * 150 * s); c.stroke(); }
  for (let i = 0; i < 16; i++) { const a = Math.PI + R() * Math.PI; blob(c, x + Math.cos(a) * 125 * s, y - 170 * s + Math.sin(a) * 125 * s - 10 * s, (18 + R() * 20) * s, (10 + R() * 10) * s, R, 0.3); c.fillStyle = rgba(shade('#5ab04a', J(R, 0.25)), 0.9); c.fill(); }
  circle(c, x, y - 320 * s, 14 * s, S.pal.acc); glow(c, x, y - 320 * s, 50 * s, S.pal.acc, 0.6);
  glow(c, x, y - 120 * s, 120 * s, S.pal.glow, 0.35);
};
export const gate: Motif = (S, x, y, s, v) => {
  const c = S.c, st = v === 'dark' ? '#3a3440' : '#cfc6a6', gl = v === 'dark' ? '#ff4a4a' : S.pal.glow;
  glow(c, x, y - 150 * s, 260 * s, gl, 0.35);
  c.beginPath(); c.moveTo(x - 130 * s, y); c.lineTo(x - 130 * s, y - 210 * s); c.quadraticCurveTo(x, y - 330 * s, x + 130 * s, y - 210 * s); c.lineTo(x + 130 * s, y); c.closePath(); c.fillStyle = lin(c, x - 130 * s, 0, x + 130 * s, 0, [[0, shade(st, 0.15)], [1, shade(st, -0.45)]]); c.fill();
  c.beginPath(); c.moveTo(x - 92 * s, y); c.lineTo(x - 92 * s, y - 196 * s); c.quadraticCurveTo(x, y - 280 * s, x + 92 * s, y - 196 * s); c.lineTo(x + 92 * s, y); c.closePath();
  c.fillStyle = rad(c, x, y - 120 * s, 10, 200 * s, [[0, rgba('#ffffff', 0.95)], [0.3, rgba(gl, 0.85)], [1, rgba(shade(gl, -0.5), 0.9)]]); c.fill();
  c.save(); c.clip(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 4; i++) { c.strokeStyle = rgba('#ffffff', 0.25); c.lineWidth = 2; spiralPath(c, x, y - 120 * s, (60 + i * 40) * s, 1.4, 1, i); c.stroke(); } c.restore();
  for (let i = 0; i < 5; i++) { const a = Math.PI * (1.15 + i * 0.175); circle(c, x + Math.cos(a) * 112 * s, y - 210 * s + Math.sin(a) * 90 * s, 7 * s, gl); }
};
export const obelisk: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const n = v === 'one' ? 1 : 3;
  for (let i = 0; i < n; i++) { const k = i === 0 ? 1 : 0.5 + R() * 0.2, ox = x + (i === 0 ? 0 : (i === 1 ? -1 : 1) * 160 * s), h = 330 * s * k, w = 46 * s * k;
    c.beginPath(); c.moveTo(ox - w, y); c.lineTo(ox - w * 0.7, y - h); c.lineTo(ox, y - h - w * 1.2); c.lineTo(ox + w * 0.7, y - h); c.lineTo(ox + w, y); c.closePath(); c.fillStyle = lin(c, ox - w, 0, ox + w, 0, [[0, '#3a2a2a'], [0.5, '#1a1214'], [1, '#0a0608']]); c.fill();
    c.strokeStyle = S.pal.acc; c.lineWidth = 3 * k; c.shadowColor = S.pal.acc; c.shadowBlur = 14; c.beginPath(); let yy = y - 20 * s; c.moveTo(ox + J(R, w * 0.3), yy); while (yy > y - h + 10) { yy -= 20 + R() * 30; c.lineTo(ox + J(R, w * 0.5), yy); } c.stroke(); c.shadowBlur = 0;
    for (let j = 0; j < 3; j++) { const gy = y - h * (0.3 + j * 0.2); c.strokeStyle = rgba(S.pal.glow, 0.85); c.lineWidth = 2; c.strokeRect(ox - w * 0.3, gy, w * 0.6, w * 0.4); }
    glow(c, ox, y - h * 0.5, h * 0.6, S.pal.acc, 0.2); }
};
export const vault: Motif = (S, x, y, s) => {
  const c = S.c; const cy = y - 170 * s; glow(c, x, cy, 280 * s, S.pal.warm, 0.25);
  for (let i = 0; i < 4; i++) { const r = (170 - i * 34) * s; circle(c, x, cy, r, lin(c, x - r, cy - r, x + r, cy + r, [[0, shade('#d8b06a', 0.2 - i * 0.1)], [1, shade('#6a4a1a', -i * 0.1)]]));
    c.save(); c.translate(x, cy); c.rotate(i * 0.4); c.strokeStyle = rgba('#2a1a08', 0.6); c.lineWidth = 2; for (let k = 0; k < 24 - i * 4; k++) { c.rotate(TAU / (24 - i * 4)); c.beginPath(); c.moveTo(r - 10 * s, 0); c.lineTo(r - 2, 0); c.stroke(); } c.restore(); }
  circle(c, x, cy, 30 * s, '#1a3a3a'); glow(c, x, cy, 60 * s, '#36d654', 0.8);
  for (let k = 0; k < 6; k++) { const a = k * TAU / 6; c.strokeStyle = '#4a3410'; c.lineWidth = 9 * s; c.beginPath(); c.moveTo(x + Math.cos(a) * 34 * s, cy + Math.sin(a) * 34 * s); c.lineTo(x + Math.cos(a) * 64 * s, cy + Math.sin(a) * 64 * s); c.stroke(); }
};
export const chest: Motif = (S, x, y, s, v) => {
  const c = S.c, open = v === 'open'; glow(c, x, y - 80 * s, 260 * s, open ? '#c8ffd8' : '#36d654', open ? 0.7 : 0.3);
  rrect(c, x - 120 * s, y - 110 * s, 240 * s, 110 * s, 10 * s); c.fillStyle = lin(c, 0, y - 110 * s, 0, y, [[0, '#3aa06a'], [1, '#0e4a2a']]); c.fill();
  c.fillStyle = '#d8b06a'; for (const bx of [-90, 80]) c.fillRect(x + bx * s, y - 110 * s, 12 * s, 110 * s); rrect(c, x - 18 * s, y - 80 * s, 36 * s, 40 * s, 6); c.fill();
  c.save(); c.translate(x, y - 110 * s); if (open) c.rotate(-0.0); c.beginPath(); c.moveTo(-124 * s, 0); c.quadraticCurveTo(0, open ? -40 * s : -90 * s, 124 * s, 0); c.lineTo(124 * s, open ? -150 * s : 0); c.closePath();
  if (!open) { c.beginPath(); c.moveTo(-124 * s, 0); c.quadraticCurveTo(0, -100 * s, 124 * s, 0); c.closePath(); }
  else { c.beginPath(); c.moveTo(-124 * s, -10 * s); c.lineTo(-110 * s, -140 * s); c.quadraticCurveTo(0, -200 * s, 110 * s, -140 * s); c.lineTo(124 * s, -10 * s); c.closePath(); }
  c.fillStyle = lin(c, 0, -100 * s, 0, 0, [[0, '#4ac07a'], [1, '#1a5a34']]); c.fill(); c.restore();
  if (open) { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 9; i++) { const a = -Math.PI / 2 + (i - 4) * 0.16; c.fillStyle = rgba('#d8ffe0', 0.18); c.beginPath(); c.moveTo(x, y - 110 * s); c.lineTo(x + Math.cos(a - 0.04) * 400 * s, y - 110 * s + Math.sin(a - 0.04) * 400 * s); c.lineTo(x + Math.cos(a + 0.04) * 400 * s, y - 110 * s + Math.sin(a + 0.04) * 400 * s); c.fill(); } c.restore(); circle(c, x, y - 130 * s, 18 * s, '#fff8e0'); }
};
export const tablet: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; rrect(c, x - 90 * s, y - 250 * s, 180 * s, 250 * s, 40 * s); c.fillStyle = lin(c, x - 90 * s, 0, x + 90 * s, 0, [[0, '#a8a090'], [1, '#4a4438']]); c.fill();
  c.strokeStyle = S.pal.glow; c.lineWidth = 3 * s; c.shadowColor = S.pal.glow; c.shadowBlur = 10;
  for (let row = 0; row < 5; row++) { const yy = y - 200 * s + row * 38 * s; c.beginPath(); let xx = x - 60 * s; c.moveTo(xx, yy); while (xx < x + 60 * s) { xx += (10 + R() * 18) * s; c.lineTo(xx, yy + J(R, 10) * s); } c.stroke(); } c.shadowBlur = 0;
  for (let i = 0; i < 8; i++) { blob(c, x + J(R, 90 * s), y - R() * 40 * s, 22 * s, 10 * s, R, 0.3); c.fillStyle = rgba('#5ab04a', 0.8); c.fill(); }
};
export const plate: Motif = (S, x, y, s, v) => {
  const c = S.c; ellipse(c, x, y, 190 * s, 58 * s, 0, '#5a5448'); ellipse(c, x, y - 4 * s, 160 * s, 46 * s, 0, lin(c, x - 160 * s, 0, x + 160 * s, 0, [[0, '#f0c070'], [0.5, '#b8803a'], [1, '#6a4418']]));
  c.save(); c.translate(x, y - 4 * s); c.scale(1, 46 / 160); c.strokeStyle = rgba('#3a2208', 0.6); c.lineWidth = 3; for (let k = 0; k < 8; k++) { c.rotate(TAU / 8); c.beginPath(); c.moveTo(40 * s, 0); c.lineTo(150 * s, 0); c.stroke(); } c.restore();
  ellipse(c, x, y - 4 * s, 40 * s, 12 * s, 0, S.pal.glow); glow(c, x, y - 20 * s, 220 * s, S.pal.glow, 0.45);
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(c, 0, y - 300 * s, 0, y, [[0, rgba(S.pal.glow, 0)], [1, rgba(S.pal.glow, 0.3)]]); c.beginPath(); c.moveTo(x - 40 * s, y); c.lineTo(x - 70 * s, y - 300 * s); c.lineTo(x + 70 * s, y - 300 * s); c.lineTo(x + 40 * s, y); c.fill(); c.restore();
  if (v) { c.fillStyle = rgba('#fff4d0', 0.9); c.font = `700 ${40 * s}px Fredoka, sans-serif`; c.textAlign = 'center'; c.fillText(v, x, y - 150 * s); c.textAlign = 'left'; }
};
export const lantern: Motif = (S, x, y, s) => {
  const c = S.c; for (let i = 0; i < 3; i++) { rrect(c, x - (30 - i * 4) * s, y - (20 + i * 26) * s, (60 - i * 8) * s, 22 * s, 4); c.fillStyle = shade('#9a948a', -i * 0.1); c.fill(); }
  rrect(c, x - 34 * s, y - 140 * s, 68 * s, 56 * s, 6); c.fillStyle = '#6a645a'; c.fill(); rrect(c, x - 20 * s, y - 132 * s, 40 * s, 40 * s, 4); c.fillStyle = S.pal.warm; c.fill(); glow(c, x, y - 112 * s, 120 * s, S.pal.warm, 0.7);
  c.beginPath(); c.moveTo(x - 56 * s, y - 140 * s); c.lineTo(x, y - 180 * s); c.lineTo(x + 56 * s, y - 140 * s); c.closePath(); c.fillStyle = '#5a544a'; c.fill();
};
export const relay: Motif = (S, x, y, s) => {
  const c = S.c; c.beginPath(); c.moveTo(x - 90 * s, y); c.lineTo(x - 30 * s, y - 60 * s); c.lineTo(x + 30 * s, y - 60 * s); c.lineTo(x + 90 * s, y); c.closePath(); c.fillStyle = lin(c, x - 90 * s, 0, x + 90 * s, 0, [[0, '#a8b8c8'], [1, '#3a4a5a']]); c.fill();
  rrect(c, x - 14 * s, y - 260 * s, 28 * s, 210 * s, 6); c.fillStyle = lin(c, x - 14 * s, 0, x + 14 * s, 0, [[0, '#c8d8e8'], [1, '#5a6a7a']]); c.fill();
  for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(S.pal.glow, 0.8 - i * 0.22); c.lineWidth = (5 - i) * s; c.beginPath(); c.ellipse(x, y - 270 * s, (60 + i * 50) * s, (16 + i * 12) * s, 0, 0, TAU); c.stroke(); }
  circle(c, x, y - 270 * s, 18 * s, '#eaffff'); glow(c, x, y - 270 * s, 160 * s, S.pal.glow, 0.7);
  for (let i = 0; i < 5; i++) { c.strokeStyle = rgba(S.pal.glow, 0.35 - i * 0.06); c.lineWidth = 2; c.beginPath(); c.arc(x, y - 270 * s, (90 + i * 46) * s, -Math.PI * 0.85, -Math.PI * 0.15); c.stroke(); }
};
export const ziggurat: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; for (let i = 0; i < 5; i++) { const w = (320 - i * 56) * s, yy = y - i * 52 * s; c.beginPath(); c.moveTo(x - w / 2, yy); c.lineTo(x - w / 2 + 14 * s, yy - 52 * s); c.lineTo(x + w / 2 - 14 * s, yy - 52 * s); c.lineTo(x + w / 2, yy); c.closePath(); c.fillStyle = lin(c, x - w / 2, 0, x + w / 2, 0, [[0, '#e8d8a8'], [1, '#8a7a4a']]); c.fill();
    c.fillStyle = shade(S.pal.acc, -0.1); c.beginPath(); c.moveTo(x - w / 2 + 14 * s, yy - 52 * s); c.lineTo(x + w / 2 - 14 * s, yy - 52 * s); c.lineTo(x + w / 2 - 18 * s, yy - 44 * s); c.lineTo(x - w / 2 + 18 * s, yy - 44 * s); c.fill(); }
  for (let i = 0; i < 6; i++) { c.strokeStyle = rgba('#ffffff', 0.5); c.lineWidth = 2.5; c.lineCap = 'round'; const yy = y - 60 * s - R() * 240 * s, xx = x - 300 * s + R() * 200 * s; c.beginPath(); c.moveTo(xx, yy); c.bezierCurveTo(xx + 120 * s, yy - 30 * s, xx + 220 * s, yy + 20 * s, xx + 360 * s, yy - 10 * s); c.stroke(); c.beginPath(); c.arc(xx + 360 * s, yy - 26 * s, 16 * s, Math.PI * 0.5, Math.PI * 2); c.stroke(); }
};
export const isles: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const n = v === 'many' ? 7 : 4;
  for (let i = 0; i < n; i++) { const k = i === 0 ? 1 : 0.3 + R() * 0.35, ix = x + (i === 0 ? 0 : J(R, 330)), iy = y + (i === 0 ? 0 : -60 - R() * 200), w = 170 * s * k;
    c.beginPath(); c.moveTo(ix - w, iy); for (let j = 0; j <= 8; j++) { const t = j / 8; c.lineTo(ix - w + 2 * w * t, iy + Math.sin(t * Math.PI) * w * (0.7 + R() * 0.2) + J(R, 6)); } c.closePath(); c.fillStyle = lin(c, 0, iy, 0, iy + w, [[0, '#7a6a5a'], [1, '#2a2024']]); c.fill();
    ellipse(c, ix, iy, w * 1.02, w * 0.18, 0, lin(c, ix - w, iy, ix + w, iy, [[0, shade(S.pal.acc, 0.1)], [1, shade(S.pal.acc, -0.3)]]));
    if (i === 0 && v !== 'bare') { c.fillStyle = '#c8c0a8'; for (const sx of [-0.4, 0.3]) { rrect(c, ix + sx * w, iy - 70 * s, 22 * s, 70 * s, 6); c.fill(); } }
    if (R() < 0.6) { c.strokeStyle = rgba(S.pal.glow, 0.25); c.lineWidth = 2; c.beginPath(); c.moveTo(ix, iy + w * 0.7); c.lineTo(ix + J(R, 10), iy + w * 1.6); c.stroke(); } }
};
export const road: Motif = (S, x, y, s) => {
  const c = S.c; const top = y - 150 * s; const pt = (t: number): [number, number, number] => { const yy = CH + 10 - (CH + 10 - top) * t; const xx = x - 330 * s * (1 - t) * (1 - t) + 40 * s * Math.sin(t * 3); return [xx, yy, (1 - t) * 190 * s + 14 * s]; };
  c.beginPath(); for (let i = 0; i <= 30; i++) { const [xx, yy, w] = pt(i / 30); i ? c.lineTo(xx - w, yy) : c.moveTo(xx - w, yy); } for (let i = 30; i >= 0; i--) { const [xx, yy, w] = pt(i / 30); c.lineTo(xx + w, yy); } c.closePath();
  c.fillStyle = lin(c, 0, top, 0, CH, [[0, '#8a5a2a'], [1, '#3a2010']]); c.fill();
  c.strokeStyle = rgba('#ffe07a', 0.55); c.lineWidth = 3; c.setLineDash([18, 16]); c.beginPath(); for (let i = 0; i <= 30; i++) { const [xx, yy] = pt(i / 30); i ? c.lineTo(xx, yy) : c.moveTo(xx, yy); } c.stroke(); c.setLineDash([]);
  for (const t of [0.12, 0.42, 0.68, 0.86]) { const [xx, yy, w] = pt(t); const h = w * 1.25 + 20 * s, k = w / (190 * s);
    c.fillStyle = '#7a1a1a'; c.fillRect(xx - w - 8 * k, yy - h, 12 * k + 3, h); c.fillRect(xx + w - 4 * k, yy - h, 12 * k + 3, h);
    c.fillStyle = '#2a0a0a'; c.beginPath(); c.moveTo(xx - w - 30 * k, yy - h); c.quadraticCurveTo(xx, yy - h + 14 * k, xx + w + 30 * k, yy - h); c.lineTo(xx + w + 26 * k, yy - h - 16 * k - 3); c.quadraticCurveTo(xx, yy - h - 2 * k, xx - w - 26 * k, yy - h - 16 * k - 3); c.fill();
    c.fillStyle = '#c0202a'; c.fillRect(xx - w, yy - h * 0.82, w * 2, 8 * k + 2);
    for (const sx of [-1, 1]) { const lx = xx + sx * (w + 40 * k), ly = yy; c.fillStyle = '#1a0a08'; c.fillRect(lx - 2, ly - 60 * k - 10, 4, 60 * k + 10); circle(c, lx, ly - 64 * k - 12, 7 * k + 3, S.pal.warm); glow(c, lx, ly - 64 * k - 12, 34 * k + 14, S.pal.warm, 0.7); } }
};
export const walker: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; c.save(); c.translate(x, y);
  for (const [lx, ang] of [[-110, -0.25], [-40, 0.1], [50, -0.1], [120, 0.25]] as [number, number][]) { c.strokeStyle = '#3a2814'; c.lineWidth = 26 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(lx * s * 0.5, -230 * s); c.quadraticCurveTo(lx * s, -120 * s, lx * s + Math.sin(ang) * 80 * s, 0); c.stroke(); }
  ellipse(c, 0, -260 * s, 160 * s, 80 * s, 0, lin(c, 0, -340 * s, 0, -180 * s, [[0, '#5a4024'], [1, '#2a1a0c']]));
  for (let i = 0; i < 12; i++) { blob(c, J(R, 170 * s), -330 * s - R() * 90 * s, (40 + R() * 40) * s, (30 + R() * 20) * s, R, 0.3); c.fillStyle = rgba(shade(S.pal.acc, J(R, 0.3) - 0.2), 0.9); c.fill(); }
  circle(c, 0, -250 * s, 26 * s, S.pal.glow); glow(c, 0, -250 * s, 90 * s, S.pal.glow, 0.7); c.restore();
};
export const peaks: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; for (let L = 0; L < 3; L++) { const base = y - L * 30 * s, col = mix(S.pal.g[1], S.pal.sky[2], 0.55 - L * 0.2);
    c.beginPath(); c.moveTo(x - 520 * s, base); let px = x - 520 * s; while (px < x + 520 * s) { const w = (70 + R() * 120) * s, h = (140 + R() * 220 - L * 30) * s; c.lineTo(px + w / 2, base - h); c.lineTo(px + w, base); px += w; } c.closePath(); c.fillStyle = col; c.fill();
    c.save(); c.clip(); c.fillStyle = rgba('#ffffff', 0.7 - L * 0.15); for (let i = 0; i < 20; i++) { ellipse(c, x - 500 * s + R() * 1000 * s, base - (200 + R() * 140) * s, 60 * s, 20 * s, 0); c.fill(); } c.restore(); }
};
export const dunes: Motif = (S, x, y, s) => { const c = S.c; circle(c, x, y - 190 * s, 120 * s, rad(c, x, y - 190 * s, 10, 120 * s, [[0, '#fff8d0'], [0.7, S.pal.warm], [1, rgba(S.pal.warm, 0)]])); glow(c, x, y - 190 * s, 340 * s, S.pal.warm, 0.4);
  for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, y + i * 30); for (let px = 0; px <= CW; px += 20) c.lineTo(px, y + i * 30 - Math.sin(px / 180 + i * 1.7) * 30 - 20); c.lineTo(CW, CH); c.lineTo(0, CH); c.closePath(); c.fillStyle = mix(S.pal.g[0], S.pal.g[1], i / 4); c.fill(); } };
export const forge: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; rrect(c, x - 110 * s, y - 70 * s, 220 * s, 70 * s, 8); c.fillStyle = '#2a2224'; c.fill();
  c.beginPath(); c.moveTo(x - 150 * s, y - 70 * s); c.lineTo(x + 170 * s, y - 70 * s); c.quadraticCurveTo(x + 220 * s, y - 100 * s, x + 240 * s, y - 120 * s); c.lineTo(x + 100 * s, y - 120 * s); c.lineTo(x - 130 * s, y - 120 * s); c.quadraticCurveTo(x - 160 * s, y - 100 * s, x - 150 * s, y - 70 * s); c.fillStyle = lin(c, 0, y - 120 * s, 0, y - 70 * s, [[0, '#6a6470'], [1, '#2a2430']]); c.fill();
  glow(c, x, y - 220 * s, 260 * s, S.pal.warm, 0.5);
  for (let i = 0; i < 26; i++) { const fx = x + J(R, 90) * s, fh = (60 + R() * 140) * s; c.fillStyle = rgba(i % 3 ? S.pal.acc : S.pal.warm, 0.35); c.beginPath(); c.moveTo(fx - 22 * s, y - 120 * s); c.quadraticCurveTo(fx - 10 * s, y - 120 * s - fh * 0.6, fx + J(R, 20) * s, y - 120 * s - fh); c.quadraticCurveTo(fx + 12 * s, y - 120 * s - fh * 0.6, fx + 22 * s, y - 120 * s); c.fill(); }
  for (let i = 0; i < 30; i++) circle(c, x + J(R, 260) * s, y - 160 * s - R() * 300 * s, (1 + R() * 3) * s, rgba('#ffd08a', 0.9));
};
export const crystals: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const col = v === 'ice' ? '#bfefff' : v === 'mirror' ? '#e0a8ff' : S.pal.glow;
  for (let i = 0; i < 9; i++) { const k = i === 0 ? 1 : 0.3 + R() * 0.5, cx = x + (i === 0 ? 0 : J(R, 200)) * s, h = 260 * s * k, w = 40 * s * k, a = J(R, 0.4);
    c.save(); c.translate(cx, y); c.rotate(a); c.beginPath(); c.moveTo(-w, 0); c.lineTo(-w * 0.8, -h * 0.8); c.lineTo(0, -h); c.lineTo(w * 0.8, -h * 0.8); c.lineTo(w, 0); c.closePath();
    c.fillStyle = lin(c, -w, 0, w, -h, [[0, rgba(shade(col, -0.4), 0.9)], [0.5, rgba(col, 0.75)], [1, rgba('#ffffff', 0.95)]]); c.fill(); c.strokeStyle = rgba('#ffffff', 0.6); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, -h); c.lineTo(0, 0); c.stroke(); c.restore(); }
  glow(c, x, y - 120 * s, 260 * s, col, 0.35);
};
export const mirror: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; const cy = y - 170 * s; c.save(); c.beginPath(); c.ellipse(x, cy, 130 * s, 170 * s, 0, 0, TAU); c.clip();
  c.fillStyle = lin(c, x, cy - 170 * s, x, cy + 170 * s, [[0, '#ffb0f0'], [0.5, '#5a3aff'], [1, '#1a0a3a']]); c.fillRect(x - 140 * s, cy - 180 * s, 280 * s, 360 * s);
  c.strokeStyle = rgba('#ffffff', 0.7); c.lineWidth = 2; for (let i = 0; i < 9; i++) { c.beginPath(); c.moveTo(x + J(R, 20) * s, cy + J(R, 20) * s); c.lineTo(x + Math.cos(i * 0.7 + R()) * 200 * s, cy + Math.sin(i * 0.7 + R()) * 200 * s); c.stroke(); }
  sensei(S, x, cy + 120 * s, s * 0.7, 'ghost'); c.restore();
  c.strokeStyle = '#c8a8ff'; c.lineWidth = 8 * s; c.beginPath(); c.ellipse(x, cy, 134 * s, 174 * s, 0, 0, TAU); c.stroke(); glow(c, x, cy, 260 * s, '#ff9af0', 0.3);
};

// ---------- cosmos ----------
export const planet: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R, r = 150 * s, base = v && v.startsWith('#') ? v : S.pal.g[0];
  glow(c, x, y, r * 2.2, S.pal.glow, 0.2);
  if (v === 'ring' || S.opt.ring) { c.save(); c.translate(x, y); c.rotate(-0.3); c.strokeStyle = rgba(S.pal.warm, 0.5); c.lineWidth = 10 * s; c.beginPath(); c.ellipse(0, 0, r * 1.7, r * 0.35, 0, Math.PI, TAU); c.stroke(); c.restore(); }
  sphere(c, x, y, r, base, { rim: S.pal.glow, band: S.pal.neb[0] });
  c.save(); c.beginPath(); c.arc(x, y, r, 0, TAU); c.clip(); for (let i = 0; i < 10; i++) { blob(c, x + J(R, r), y + J(R, r), r * (0.15 + R() * 0.25), r * (0.08 + R() * 0.12), R, 0.3); c.fillStyle = rgba(S.pal.acc, 0.3); c.fill(); } c.restore();
  if (v === 'ring' || S.opt.ring) { c.save(); c.translate(x, y); c.rotate(-0.3); c.strokeStyle = rgba(S.pal.warm, 0.7); c.lineWidth = 10 * s; c.beginPath(); c.ellipse(0, 0, r * 1.7, r * 0.35, 0, 0, Math.PI); c.stroke(); c.restore(); }
};
export const moons: Motif = (S, x, y, s) => { const c = S.c, R = S.R; for (let i = 0; i < 3; i++) { const a = R() * TAU, d = (200 + i * 60) * s; c.strokeStyle = rgba(S.pal.glow, 0.18); c.lineWidth = 1.5; c.beginPath(); c.ellipse(x, y, d, d * 0.32, -0.2, 0, TAU); c.stroke(); const mx = x + Math.cos(a) * d, my = y + Math.sin(a) * d * 0.32; sphere(c, mx, my, (14 + R() * 18) * s, hueShift(S.pal.acc, J(R, 60)), { rim: S.pal.glow }); } };
export const constellation: Motif = (S, x, y, s, v) => {
  const c = S.c, R = S.R; const n = 7 + Math.floor(R() * 5); const pts: [number, number][] = [];
  for (let i = 0; i < n; i++) pts.push([x + J(R, 230) * s, y + J(R, 150) * s]);
  pts.sort((a, b) => a[0] - b[0]); c.strokeStyle = rgba(S.pal.glow, 0.6); c.lineWidth = 1.6; c.beginPath(); pts.forEach((p, i) => i ? c.lineTo(p[0], p[1]) : c.moveTo(p[0], p[1])); c.stroke();
  if (v === 'spore') { pts.forEach(p => { c.save(); c.translate(p[0], p[1]); c.rotate(Math.PI / 4); c.fillStyle = '#a8ffe0'; c.fillRect(-6, -6, 12, 12); c.restore(); glow(c, p[0], p[1], 26, '#a8ffe0', 0.6); }); }
  else pts.forEach((p, i) => star4(c, p[0], p[1], (i % 3 ? 7 : 12) * s, S.pal.glow, 0.9));
};
export const spiral: Motif = (S, x, y, s, v) => {
  const c = S.c, dark = v === 'anti'; glow(c, x, y, 300 * s, dark ? '#ff3a6a' : S.pal.glow, dark ? 0.25 : 0.5);
  c.save(); c.globalCompositeOperation = dark ? 'source-over' : 'lighter'; c.lineCap = 'round';
  for (let i = 0; i < 4; i++) { c.strokeStyle = dark ? rgba(i % 2 ? '#2a0a1a' : '#ff3a6a', 0.8 - i * 0.12) : rgba(i % 2 ? S.pal.neb[1] : S.pal.glow, 0.85 - i * 0.15); c.lineWidth = (9 - i * 2) * s; spiralPath(c, x, y, (230 - i * 20) * s, 3.2, dark ? -1 : 1, i * 0.8); c.stroke(); }
  c.restore(); circle(c, x, y, 16 * s, dark ? '#000' : '#ffffff'); if (!dark) glow(c, x, y, 60 * s, '#ffffff', 0.8);
};
/** M16: the four Scroll Runes (and optionally the blue lily pad) on parchment discs, as painted on the Tobyworld scroll */
export const scrollrunes: Motif = (S, x, y, s, v) => { const c = S.c, r = (v === 'five' ? 178 : 150) * s; glow(c, x, y, 260 * s, S.pal.glow, 0.35);
  /* NB32: the four runes as the carved pieces the game uses (same shapes and colours as the 3D shrines), in gold-rimmed sockets */
  const socket = (px: number, py: number, Rr: number, id: RuneId) => { const col = runeGlowColor(id); glow(c, px, py, Rr * 2.2, col, 0.45);
    circle(c, px, py, Rr, rad(c, px - Rr * 0.25, py - Rr * 0.3, Rr * 0.1, Rr * 1.05, [[0, '#1a2c40'], [1, '#050a14']]));
    c.strokeStyle = lin(c, px - Rr, py - Rr, px + Rr, py + Rr, [[0, '#ffe7a3'], [0.5, '#b8862e'], [1, '#fff0c0']]); c.lineWidth = Math.max(3, Rr * 0.07); c.stroke();
    c.strokeStyle = rgba(col, 0.55); c.lineWidth = 1.5; circle(c, px, py, Rr * 0.9); c.stroke(); paintRunePiece(c, id, px, py + Rr * 0.04, Rr * 1.5, { glow: 0.16 }); };
  c.strokeStyle = rgba(S.pal.glow, 0.35); c.lineWidth = 2; c.beginPath(); c.arc(x, y, r, 0, TAU); c.stroke();
  SCROLL_RUNES.forEach((ru, i) => { const a = -Math.PI / 2 + i * TAU / 4; socket(x + Math.cos(a) * r, y + Math.sin(a) * r, 64 * s, ru.id); });
  if (v === 'five') { glow(c, x, y, 140 * s, '#6fb8ff', 0.6); socket(x, y, 72 * s, 'lily'); } };
/** NB32: a ring of the game's own runes (Toby, Taboshi, Patience, SatoSwap): the very pieces the 3D shrines, plinths and the Observatory use,
    set into gold-rimmed sockets on a double ring. Eight slots = the four runes at the compass points with a gold stud between; six = four runes and two studs. */
export const runes: Motif = (S, x, y, s, v) => { if (v === 'four') return scrollrunes(S, x, y, s * 1.1, '');
  const c = S.c, R = S.R; const n = v === 'six' ? 6 : 8; const r = 190 * s; const rolls = Array.from({ length: n }, () => R());
  const off = Math.floor(rolls[0] * 4); const slot = (i: number): RuneId | null => n === 8 ? (i % 2 ? null : RUNE_ORDER[(i / 2 + off) % 4]) : ([null, 0, 1, null, 2, 3] as (number | null)[])[i] === null ? null : RUNE_ORDER[(([null, 0, 1, null, 2, 3] as number[])[i] + off) % 4];
  const gold = mix(S.pal.glow, '#ffe7a3', 0.6), dark = shade(S.pal.sky[0], -0.5);
  c.save(); c.translate(x, y);
  // deep inner well + halo so the ring reads against any sky
  circle(c, 0, 0, r * 0.84, rad(c, 0, 0, 0, r * 0.84, [[0, rgba(dark, 0.62)], [0.7, rgba(dark, 0.38)], [1, rgba(dark, 0.12)]]));
  glow(c, 0, 0, r * 1.35, S.pal.glow, 0.2);
  // double ring with a soft bloom, fine ticks between the rings and a faint outer halo ring
  c.lineCap = 'round'; c.shadowColor = S.pal.glow; c.shadowBlur = 16 * s; c.strokeStyle = rgba(gold, 0.85); c.lineWidth = 3 * s; c.beginPath(); c.arc(0, 0, r, 0, TAU); c.stroke();
  c.shadowBlur = 8 * s; c.strokeStyle = rgba(S.pal.glow, 0.7); c.lineWidth = 2 * s; c.beginPath(); c.arc(0, 0, r * 0.8, 0, TAU); c.stroke(); c.shadowBlur = 0;
  c.strokeStyle = rgba(S.pal.glow, 0.3); c.lineWidth = 1.2; c.beginPath(); c.arc(0, 0, r * 1.07, 0, TAU); c.stroke();
  c.strokeStyle = rgba(gold, 0.4); c.lineWidth = 1.4; for (let i = 0; i < 72; i++) { const a = i * TAU / 72, l0 = r * (i % 6 ? 0.84 : 0.82), l1 = r * (i % 6 ? 0.9 : 0.96); c.beginPath(); c.moveTo(Math.cos(a) * l0, Math.sin(a) * l0); c.lineTo(Math.cos(a) * l1, Math.sin(a) * l1); c.stroke(); }
  if (v !== 'log') { // as the main subject the ring holds the Quantum Spiral in its well
    c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(i % 2 ? S.pal.neb[1] : S.pal.glow, 0.85 - i * 0.2); c.lineWidth = (6 - i * 1.6) * s; spiralPath(c, 0, 0, r * 0.5 - i * 11 * s, 3, 1, i * 0.8); c.stroke(); } c.restore();
    glow(c, 0, 0, r * 0.5, S.pal.glow, 0.4); circle(c, 0, 0, 7 * s, '#ffffff'); }
  for (let i = 0; i < n; i++) { const a = i * TAU / n - Math.PI / 2, px = Math.cos(a) * r * 0.9, py = Math.sin(a) * r * 0.9, id = slot(i);
    if (!id) { c.save(); c.translate(px, py); c.rotate(Math.PI / 4); c.fillStyle = '#ffe7a3'; c.fillRect(-6.5 * s, -6.5 * s, 13 * s, 13 * s); c.strokeStyle = rgba('#fff8e0', 0.9); c.lineWidth = 1.5; c.strokeRect(-6.5 * s, -6.5 * s, 13 * s, 13 * s); c.restore(); glow(c, px, py, 26 * s, '#ffe7a3', 0.5); continue; }
    const Rr = (n === 8 ? 38 : 40) * s, col = runeGlowColor(id); glow(c, px, py, Rr * 2.1, col, 0.42);
    circle(c, px, py, Rr, rad(c, px - Rr * 0.25, py - Rr * 0.3, Rr * 0.1, Rr * 1.05, [[0, '#17283a'], [1, '#050a14']]));
    c.strokeStyle = lin(c, px - Rr, py - Rr, px + Rr, py + Rr, [[0, '#ffe7a3'], [0.5, '#b8862e'], [1, '#fff0c0']]); c.lineWidth = 3.2 * s; c.stroke();
    c.strokeStyle = rgba(col, 0.55); c.lineWidth = 1.2; circle(c, px, py, Rr - 5.5 * s); c.stroke();
    paintRunePiece(c, id, px, py + Rr * 0.04, Rr * 1.5, { glow: 0.16 }); }
  c.restore();
};
export const signs: Motif = (S, x, y, s, v) => {
  const c = S.c; const items = v === 'six' ? ['spiral', 'tri', 'dot', 'leaf', 'eye', 'wave'] : ['spiral', 'tri', 'dot', 'leaf']; const n = items.length;
  items.forEach((it, i) => { const a = -Math.PI / 2 + i * TAU / n, px = x + Math.cos(a) * 150 * s, py = y + Math.sin(a) * 150 * s; circle(c, px, py, 48 * s, rgba('#000000', 0.35)); c.strokeStyle = rgba(S.pal.glow, 0.7); c.lineWidth = 2; c.stroke();
    c.lineWidth = 6 * s; c.lineCap = 'round'; c.lineJoin = 'round';
    if (it === 'spiral') { c.strokeStyle = '#7fe3ff'; spiralPath(c, px, py, 30 * s, 2.3); c.stroke(); } else if (it === 'tri') { c.fillStyle = '#ff5a4a'; c.beginPath(); c.moveTo(px, py - 30 * s); c.lineTo(px + 28 * s, py + 20 * s); c.lineTo(px - 28 * s, py + 20 * s); c.closePath(); c.fill(); }
    else if (it === 'dot') { sphere(c, px, py, 26 * s, '#3a7aff'); } else if (it === 'leaf') { c.save(); c.translate(px - 30 * s, py + 10 * s); c.rotate(-0.6); leafShape(c, 0, 0, 64 * s, 20 * s, '#36d654'); c.restore(); }
    else if (it === 'eye') { ellipse(c, px, py, 30 * s, 16 * s, 0, '#ffd86b'); circle(c, px, py, 9 * s, '#1a1000'); } else { c.strokeStyle = '#a8ffe0'; c.beginPath(); for (let k = 0; k <= 20; k++) c.lineTo(px - 30 * s + k * 3 * s, py + Math.sin(k / 3) * 10 * s); c.stroke(); }
    glow(c, px, py, 80 * s, S.pal.glow, 0.25); });
  c.strokeStyle = rgba(S.pal.glow, 0.25); c.lineWidth = 1.5; c.beginPath(); c.arc(x, y, 150 * s, 0, TAU); c.stroke();
};
export const numerals: Motif = (S, x, y, s, v = '1111') => {
  const c = S.c; c.save(); c.textAlign = 'center'; c.textBaseline = 'middle'; const size = Math.min(150, 900 / Math.max(4, v.length)) * s; c.font = `700 ${size}px Fredoka, sans-serif`;
  c.shadowColor = S.pal.glow; c.shadowBlur = 40; c.fillStyle = rgba(S.pal.glow, 0.9); c.fillText(v, x, y); c.shadowBlur = 0; c.strokeStyle = rgba('#ffffff', 0.65); c.lineWidth = 2; c.strokeText(v, x, y); c.restore();
};
export const ribbon: Motif = (S, x, y, s) => {
  const c = S.c; c.save(); c.globalCompositeOperation = 'lighter';
  for (let k = 0; k < 5; k++) { c.strokeStyle = rgba(k % 2 ? S.pal.neb[1] : S.pal.glow, 0.45 - k * 0.06); c.lineWidth = (26 - k * 4) * s; c.lineCap = 'round'; c.beginPath();
    for (let i = 0; i <= 80; i++) { const t = i / 80, a = t * 2.4 * TAU, rr = (40 + t * 280) * s; const px = x + Math.cos(a) * rr * 1.3 + k * 6, py = y + Math.sin(a) * rr * 0.5 + k * 4; if (i) c.lineTo(px, py); else c.moveTo(px, py); } c.stroke(); }
  c.restore(); circle(c, x, y, 26 * s, '#ffffff'); glow(c, x, y, 120 * s, S.pal.glow, 0.7);
};
export const starstones: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; const pts: [number, number][] = []; for (let i = 0; i < 5; i++) pts.push([x - 260 * s + i * 130 * s, y + Math.sin(i * 1.3 + R()) * 90 * s]);
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba(S.pal.glow, 0.7); c.lineWidth = 4 * s; c.shadowColor = S.pal.glow; c.shadowBlur = 20; c.beginPath(); pts.forEach((p, i) => { if (i) { const q = pts[i - 1]; c.quadraticCurveTo((p[0] + q[0]) / 2, Math.min(p[1], q[1]) - 60 * s, p[0], p[1]); } else c.moveTo(p[0], p[1]); }); c.stroke(); c.restore();
  pts.forEach(p => { isleSmall(S, p[0], p[1] + 20 * s, 50 * s); rrect(c, p[0] - 10 * s, p[1] - 40 * s, 20 * s, 44 * s, 6); c.fillStyle = '#5a4a7a'; c.fill(); star4(c, p[0], p[1] - 50 * s, 14 * s, S.pal.glow); });
};
function isleSmall(S: Stage, x: number, y: number, w: number) { const c = S.c; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x, y + w * 1.4, x + w, y); c.closePath(); c.fillStyle = '#3a2a4a'; c.fill(); ellipse(c, x, y, w, w * 0.2, 0, S.pal.acc); }
export const epochRings: Motif = (S, x, y, s) => {
  const c = S.c; const cols = ['#4f8aff', '#ff5a4a', '#36d654']; const cy = y - 150 * s;
  cols.forEach((col, i) => { c.save(); c.translate(x, cy); c.rotate(-0.4 + i * 0.4); c.strokeStyle = col; c.lineWidth = 12 * s; c.shadowColor = col; c.shadowBlur = 18; c.beginPath(); c.ellipse(0, 0, (230 - i * 40) * s, (70 - i * 8) * s, 0, 0, TAU); c.stroke(); c.restore(); });
  rrect(c, x - 50 * s, cy - 80 * s, 100 * s, 170 * s, 30 * s); c.fillStyle = lin(c, x - 50 * s, 0, x + 50 * s, 0, [[0, '#a8a090'], [1, '#3a3428']]); c.fill();
  c.fillStyle = rgba('#ffd86b', 0.9); c.font = `700 ${34 * s}px Fredoka, sans-serif`; c.textAlign = 'center'; c.fillText('三', x, cy + 12 * s); c.textAlign = 'left';
};
export const echo: Motif = (S, x, y, s) => { const c = S.c; for (let i = 3; i >= 1; i--) { c.save(); c.globalAlpha = 0.18 * (4 - i); sensei(S, x + i * 46 * s, y, s * 0.85, 'ghost'); c.restore(); } sensei(S, x - 20 * s, y, s * 0.9);
  for (let i = 0; i < 3; i++) { c.strokeStyle = rgba('#a8d8ff', 0.5 - i * 0.12); c.lineWidth = 3; c.beginPath(); c.ellipse(x + 20 * s, y - 10 * s, (110 + i * 50) * s, (24 + i * 10) * s, 0, 0, TAU); c.stroke(); } };
export const continent: Motif = (S, x, y, s) => {
  const c = S.c, R = S.R; c.beginPath(); c.moveTo(x - 420 * s, y); for (let i = 0; i <= 20; i++) { const t = i / 20; c.lineTo(x - 420 * s + t * 840 * s, y - (80 + Math.sin(t * 9) * 30 + R() * 30) * s * Math.sin(t * Math.PI)); } c.lineTo(x + 420 * s, y + 20 * s); c.lineTo(x - 420 * s, y + 20 * s); c.closePath();
  c.fillStyle = lin(c, 0, y - 140 * s, 0, y, [[0, shade(S.pal.acc, -0.1)], [1, shade(S.pal.g[1], -0.2)]]); c.fill();
  for (let i = 0; i < 9; i++) { const t = (i + 0.5) / 9, gx = x - 380 * s + t * 760 * s, gy = y - (60 + Math.sin(t * 9) * 20) * s * Math.sin(t * Math.PI) - 10 * s; c.strokeStyle = '#e8d8a8'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(gx - 12 * s, gy); c.lineTo(gx - 12 * s, gy - 34 * s); c.quadraticCurveTo(gx, gy - 48 * s, gx + 12 * s, gy - 34 * s); c.lineTo(gx + 12 * s, gy); c.stroke(); glow(c, gx, gy - 22 * s, 28 * s, S.pal.warm, 0.7); }
};
export const sun: Motif = (S, x, y, s, v) => { const c = S.c, col = v === 'moon' ? '#eaf0ff' : S.pal.warm; glow(c, x, y, 260 * s, col, 0.45); circle(c, x, y, 70 * s, rad(c, x - 20 * s, y - 20 * s, 4, 80 * s, [[0, '#ffffff'], [0.6, col], [1, shade(col, -0.2)]]));
  if (v === 'moon') { circle(c, x + 26 * s, y - 14 * s, 62 * s, rgba(S.pal.sky[0], 0.85)); } };
export const tether: Motif = (S, x, y, s) => { const c = S.c; c.strokeStyle = '#7a5a2a'; c.lineWidth = 8 * s; c.lineCap = 'round'; c.beginPath(); c.moveTo(x - 300 * s, y - 40 * s); c.bezierCurveTo(x - 100 * s, y + 80 * s, x + 100 * s, y - 200 * s, x + 260 * s, y - 120 * s); c.stroke();
  c.strokeStyle = rgba(S.pal.acc, 0.8); c.lineWidth = 2; c.setLineDash([10, 8]); c.stroke(); c.setLineDash([]); for (let i = 0; i < 6; i++) { c.save(); c.translate(x - 260 * s + i * 100 * s, y - 40 * s - Math.sin(i) * 50 * s); c.rotate(i); leafShape(c, 0, 0, 34 * s, 10 * s, '#36d654'); c.restore(); } };
export const katana: Motif = (S, x, y, s) => { const c = S.c; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 3; i++) { c.strokeStyle = rgba(i === 1 ? S.pal.warm : S.pal.glow, 0.7 - i * 0.15); c.lineWidth = (14 - i * 4) * s; c.lineCap = 'round'; c.beginPath(); c.arc(x, y - 150 * s, (200 + i * 40) * s, Math.PI * (1.1 + i * 0.25), Math.PI * (1.7 + i * 0.25)); c.stroke(); } c.restore();
  c.save(); c.translate(x, y - 150 * s); c.rotate(-0.8); c.fillStyle = lin(c, 0, -6, 0, 6, [[0, '#ffffff'], [1, '#8a9aa8']]); c.beginPath(); c.moveTo(-160 * s, -4 * s); c.quadraticCurveTo(40 * s, -14 * s, 170 * s, 0); c.quadraticCurveTo(40 * s, 4 * s, -160 * s, 4 * s); c.fill(); c.fillStyle = '#1a1a1a'; c.fillRect(-230 * s, -6 * s, 70 * s, 12 * s); c.fillStyle = '#d8b06a'; c.fillRect(-166 * s, -14 * s, 8 * s, 28 * s); c.restore(); };
export const crown: Motif = (S, x, y, s) => { const c = S.c; glow(c, x, y - 60 * s, 260 * s, '#ffd86b', 0.45); c.beginPath(); c.moveTo(x - 150 * s, y); for (let i = 0; i <= 6; i++) { const px = x - 150 * s + i * 50 * s; c.lineTo(px, y - (i % 2 ? 80 : 150) * s); if (i < 6) c.lineTo(px + 25 * s, y - 60 * s); } c.lineTo(x + 150 * s, y); c.closePath();
  c.fillStyle = lin(c, 0, y - 150 * s, 0, y, [[0, '#fff4c0'], [0.5, '#e8b84a'], [1, '#8a5a10']]); c.fill(); for (let i = 0; i <= 6; i += 2) { circle(c, x - 150 * s + i * 50 * s, y - 160 * s, 14 * s, '#7affb0'); glow(c, x - 150 * s + i * 50 * s, y - 160 * s, 40 * s, '#7affb0', 0.6); }
  for (let i = 0; i < 5; i++) { c.save(); c.translate(x - 100 * s + i * 50 * s, y - 30 * s); c.rotate(-Math.PI / 2); leafShape(c, 0, 0, 40 * s, 12 * s, '#36d654'); c.restore(); } };
export const pad: Motif = (S, x, y, s) => { const c = S.c; ellipse(c, x, y, 120 * s, 32 * s, 0, '#3a6a6a'); ellipse(c, x, y - 4 * s, 96 * s, 24 * s, 0, S.pal.glow); glow(c, x, y, 160 * s, S.pal.glow, 0.6);
  c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(c, 0, 0, 0, y, [[0, rgba(S.pal.glow, 0)], [1, rgba(S.pal.glow, 0.45)]]); c.beginPath(); c.moveTo(x - 90 * s, y); c.lineTo(x - 40 * s, 0); c.lineTo(x + 40 * s, 0); c.lineTo(x + 90 * s, y); c.fill(); c.restore(); };
export const coins: Motif = (S, x, y, s, v) => { const c = S.c, R = S.R; for (let i = 0; i < 9; i++) { const cx = x + J(R, 200) * s, cy = y - R() * 260 * s, r = (16 + R() * 18) * s; ellipse(c, cx, cy, r, r * (0.4 + R() * 0.6), J(R, 1), lin(c, cx - r, cy - r, cx + r, cy + r, [[0, v === 'fake' ? '#c0c0c0' : '#fff0a0'], [1, v === 'fake' ? '#4a4a5a' : '#a87a10']])); glow(c, cx, cy, r * 2, S.pal.warm, 0.25); } };
export const bell: Motif = (S, x, y, s) => { const c = S.c; c.strokeStyle = '#3a2a1a'; c.lineWidth = 10 * s; c.beginPath(); c.moveTo(x - 130 * s, y - 280 * s); c.lineTo(x + 130 * s, y - 280 * s); c.stroke();
  c.beginPath(); c.moveTo(x - 80 * s, y - 60 * s); c.quadraticCurveTo(x - 80 * s, y - 250 * s, x, y - 260 * s); c.quadraticCurveTo(x + 80 * s, y - 250 * s, x + 80 * s, y - 60 * s); c.closePath(); c.fillStyle = lin(c, x - 80 * s, 0, x + 80 * s, 0, [[0, '#e8c070'], [1, '#6a4410']]); c.fill(); for (let i = 0; i < 3; i++) { c.strokeStyle = rgba('#ffe8b0', 0.4 - i * 0.1); c.lineWidth = 3; c.beginPath(); c.arc(x, y - 60 * s, (110 + i * 40) * s, Math.PI * 1.1, Math.PI * 1.9); c.stroke(); } };
export const door: Motif = (S, x, y, s, v = 'II') => { gate(S, x, y, s * 0.9); const c = S.c; c.fillStyle = rgba('#fff8e0', 0.95); c.font = `700 ${70 * s}px Fredoka, sans-serif`; c.textAlign = 'center'; c.fillText(v, x, y - 110 * s); c.textAlign = 'left'; };
export const fieldStill: Motif = (S, x, y, s) => { const c = S.c; for (let i = 0; i < 6; i++) { c.strokeStyle = rgba(S.pal.glow, 0.5 - i * 0.07); c.lineWidth = 3; c.beginPath(); c.ellipse(x, y, (60 + i * 55) * s, (16 + i * 14) * s, 0, 0, TAU); c.stroke(); } sensei(S, x, y, s * 0.8); };
export const wyrm: Motif = (S, x, y, s) => { const c = S.c; c.lineCap = 'round'; for (let k = 0; k < 2; k++) { c.strokeStyle = k ? rgba('#ffffff', 0.5) : lin(c, x - 300 * s, 0, x + 300 * s, 0, [[0, '#6aa8d8'], [1, '#e8f8ff']]); c.lineWidth = (k ? 8 : 60) * s; c.beginPath(); c.moveTo(x - 320 * s, y - 40 * s); c.bezierCurveTo(x - 200 * s, y - 320 * s, x, y + 60 * s, x + 120 * s, y - 220 * s); c.bezierCurveTo(x + 180 * s, y - 330 * s, x + 260 * s, y - 300 * s, x + 280 * s, y - 260 * s); c.stroke(); }
  const hx = x + 290 * s, hy = y - 270 * s; c.beginPath(); c.moveTo(hx - 50 * s, hy - 30 * s); c.lineTo(hx + 70 * s, hy); c.lineTo(hx - 50 * s, hy + 30 * s); c.closePath(); c.fillStyle = '#d8f0ff'; c.fill(); circle(c, hx, hy - 8 * s, 7 * s, '#36d6ff'); glow(c, hx, hy - 8 * s, 30 * s, '#7fe3ff', 0.8); for (const sx of [-1, 1]) { c.strokeStyle = '#ffffff'; c.lineWidth = 4 * s; c.beginPath(); c.moveTo(hx - 30 * s, hy - 20 * s * sx); c.lineTo(hx - 70 * s, hy - 60 * s * sx); c.stroke(); } };
export const scarab: Motif = (S, x, y, s) => { const c = S.c, cy = y - 140 * s; circle(c, x, cy - 120 * s, 70 * s, S.pal.warm); glow(c, x, cy - 120 * s, 200 * s, S.pal.warm, 0.45);
  for (const sx of [-1, 1]) { for (let i = 0; i < 3; i++) { c.strokeStyle = '#2a1a0a'; c.lineWidth = 8 * s; c.beginPath(); c.moveTo(x + sx * 40 * s, cy + (i - 1) * 40 * s); c.lineTo(x + sx * 130 * s, cy + (i - 1) * 60 * s + 30 * s); c.stroke(); } }
  ellipse(c, x, cy, 90 * s, 120 * s, 0, lin(c, x - 90 * s, 0, x + 90 * s, 0, [[0, '#4a8aa8'], [0.5, '#1a4a6a'], [1, '#0a1a2a']])); c.strokeStyle = '#a8e8ff'; c.lineWidth = 2; c.beginPath(); c.moveTo(x, cy - 120 * s); c.lineTo(x, cy + 120 * s); c.stroke(); ellipse(c, x, cy - 130 * s, 50 * s, 30 * s, 0, '#1a3a4a'); };
export const cube: Motif = (S, x, y, s, v) => { const c = S.c, cy = y - 160 * s, r = 120 * s; const col = v === 'hack' ? '#2f9d78' : S.pal.warm;
  c.beginPath(); c.moveTo(x, cy - r); c.lineTo(x + r, cy - r / 2); c.lineTo(x, cy); c.lineTo(x - r, cy - r / 2); c.closePath(); c.fillStyle = shade(col, 0.3); c.fill();
  c.beginPath(); c.moveTo(x - r, cy - r / 2); c.lineTo(x, cy); c.lineTo(x, cy + r); c.lineTo(x - r, cy + r / 2); c.closePath(); c.fillStyle = col; c.fill();
  c.beginPath(); c.moveTo(x + r, cy - r / 2); c.lineTo(x, cy); c.lineTo(x, cy + r); c.lineTo(x + r, cy + r / 2); c.closePath(); c.fillStyle = shade(col, -0.4); c.fill();
  c.strokeStyle = rgba('#ffffff', 0.4); c.lineWidth = 2; for (let i = 1; i < 3; i++) { c.beginPath(); c.moveTo(x - r + i * r / 3, cy - r / 2 + i * r / 6); c.lineTo(x - r + i * r / 3, cy + r / 2 + i * r / 6); c.stroke(); c.beginPath(); c.moveTo(x + i * r / 3, cy + i * -r / 6 + r / 3 * 0); c.stroke(); }
  for (let i = 0; i < 3; i++) { circle(c, x - r * 0.5, cy + (i - 0.5) * r * 0.36 + r * 0.25, 10 * s, S.pal.glow); circle(c, x + r * 0.5, cy + (i - 0.5) * r * 0.36 + r * 0.25, 10 * s, S.pal.glow); } glow(c, x, cy, 260 * s, S.pal.glow, 0.25); };
/** a guardian emblem; the variant picks which one */
export const boss: Motif = (S, x, y, s, v = 'warden') => {
  const c = S.c, R = S.R, gl = S.pal.glow;
  switch (v) {
    case 'warden': { for (let i = 0; i < 6; i++) { c.strokeStyle = rgba(gl, 0.55 - i * 0.07); c.lineWidth = 4; c.beginPath(); c.ellipse(x, y, (80 + i * 50) * s, (18 + i * 12) * s, 0, 0, TAU); c.stroke(); }
      c.beginPath(); c.moveTo(x - 60 * s, y); c.quadraticCurveTo(x - 80 * s, y - 200 * s, x, y - 280 * s); c.quadraticCurveTo(x + 80 * s, y - 200 * s, x + 60 * s, y); c.fillStyle = lin(c, 0, y - 280 * s, 0, y, [[0, '#a8ffe0'], [1, '#1a6a7a']]); c.fill(); for (const sx of [-1, 1]) { ellipse(c, x + sx * 20 * s, y - 210 * s, 10 * s, 6 * s, 0, '#ffffff'); glow(c, x + sx * 20 * s, y - 210 * s, 30 * s, gl, 0.8); } break; }
    case 'sentinel': mushrooms(S, x, y, s * 1.2, 'one'); for (const sx of [-1, 1]) { ellipse(c, x + sx * 34 * s, y - 120 * s, 12 * s, 8 * s, 0, '#ff5a3a'); glow(c, x + sx * 34 * s, y - 120 * s, 30 * s, '#ff5a3a', 0.8); } c.strokeStyle = rgba('#c8a8ff', 0.6); c.lineWidth = 4; for (let i = 0; i < 8; i++) { c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + J(R, 200) * s, y + 20, x + J(R, 380) * s, y + 40 * s); c.stroke(); } break;
    case 'forge': { forge(S, x, y + 10 * s, s * 0.8); rrect(c, x - 80 * s, y - 330 * s, 160 * s, 150 * s, 30 * s); c.fillStyle = '#3a2a24'; c.fill(); rrect(c, x - 60 * s, y - 280 * s, 120 * s, 22 * s, 8); c.fillStyle = S.pal.warm; c.fill(); glow(c, x, y - 270 * s, 90 * s, S.pal.warm, 0.8); break; }
    case 'cairn': { for (let i = 0; i < 6; i++) { const w = (130 - i * 14) * s; blob(c, x + J(R, 10) * s, y - 40 * s - i * 62 * s, w, 36 * s, R, 0.12); c.fillStyle = lin(c, x - w, 0, x + w, 0, [[0, '#a8a8a0'], [1, '#4a4a48']]); c.fill(); } circle(c, x, y - 300 * s, 16 * s, gl); glow(c, x, y - 300 * s, 60 * s, gl, 0.9); break; }
    case 'mimic': { rrect(c, x - 130 * s, y - 120 * s, 260 * s, 120 * s, 10); c.fillStyle = '#6a3a1a'; c.fill(); c.beginPath(); c.moveTo(x - 130 * s, y - 120 * s); c.lineTo(x - 110 * s, y - 250 * s); c.quadraticCurveTo(x, y - 300 * s, x + 110 * s, y - 250 * s); c.lineTo(x + 130 * s, y - 120 * s); c.fillStyle = '#8a4a20'; c.fill();
      c.fillStyle = '#fff8e0'; for (let i = 0; i < 9; i++) { const tx = x - 120 * s + i * 30 * s; c.beginPath(); c.moveTo(tx, y - 120 * s); c.lineTo(tx + 15 * s, y - 90 * s); c.lineTo(tx + 30 * s, y - 120 * s); c.fill(); c.beginPath(); c.moveTo(tx, y - 128 * s); c.lineTo(tx + 15 * s, y - 160 * s); c.lineTo(tx + 30 * s, y - 128 * s); c.fill(); }
      ellipse(c, x, y - 124 * s, 120 * s, 6 * s, 0, '#2a0a0a'); for (const sx of [-1, 1]) { circle(c, x + sx * 50 * s, y - 210 * s, 14 * s, '#ffd86b'); glow(c, x + sx * 50 * s, y - 210 * s, 40 * s, '#ffd86b', 0.7); } break; }
    case 'windbreaker': { c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 7; i++) { c.strokeStyle = rgba('#ffffff', 0.5 - i * 0.05); c.lineWidth = (10 - i) * s; spiralPath(c, x, y - 170 * s, (220 - i * 12) * s, 2.2, 1, i * 0.9); c.stroke(); } c.restore(); for (const sx of [-1, 1]) { ellipse(c, x + sx * 28 * s, y - 180 * s, 16 * s, 8 * s, sx * 0.4, '#1a2a4a'); } break; }
    case 'ronin': { sensei(S, x, y, s * 1.1, 'ghost'); c.fillStyle = '#c8b070'; c.beginPath(); c.moveTo(x - 110 * s, y - 210 * s); c.lineTo(x, y - 280 * s); c.lineTo(x + 110 * s, y - 210 * s); c.closePath(); c.fill(); katana(S, x + 60 * s, y + 60 * s, s * 0.6); break; }
    case 'spoof': { c.beginPath(); c.moveTo(x - 110 * s, y - 280 * s); c.lineTo(x - 60 * s, y - 180 * s); c.lineTo(x + 60 * s, y - 180 * s); c.lineTo(x + 110 * s, y - 280 * s); c.lineTo(x + 90 * s, y - 120 * s); c.quadraticCurveTo(x, y - 30 * s, x - 90 * s, y - 120 * s); c.closePath(); c.fillStyle = lin(c, 0, y - 280 * s, 0, y - 40 * s, [[0, '#ffffff'], [1, '#c8c0d0']]); c.fill();
      for (const sx of [-1, 1]) { c.fillStyle = '#c0202a'; c.beginPath(); c.ellipse(x + sx * 40 * s, y - 150 * s, 22 * s, 9 * s, sx * 0.4, 0, TAU); c.fill(); } c.strokeStyle = '#c0202a'; c.lineWidth = 4 * s; c.beginPath(); c.arc(x, y - 110 * s, 30 * s, 0.3, Math.PI - 0.3); c.stroke(); break; }
    case 'rimewyrm': wyrm(S, x - 60 * s, y, s * 0.9); crystals(S, x - 200 * s, y + 10 * s, s * 0.4, 'ice'); break;
    case 'scarab': scarab(S, x, y, s); break;
    case 'combocube': cube(S, x, y, s); break;
    case 'tollkeeper': { lantern(S, x, y - 140 * s, s * 0.9); c.fillStyle = '#2a0a10'; c.beginPath(); c.moveTo(x - 90 * s, y); c.quadraticCurveTo(x - 80 * s, y - 120 * s, x, y - 150 * s); c.quadraticCurveTo(x + 80 * s, y - 120 * s, x + 90 * s, y); c.fill(); coins(S, x + 160 * s, y, s * 0.7); break; }
    case 'rootkit': { walker(S, x, y, s * 0.7); for (let i = 0; i < 3; i++) { const nx = x + (i - 1) * 110 * s, ny = y - 60 * s - (i % 2) * 50 * s; circle(c, nx, ny, 16 * s, '#ff5a8a'); glow(c, nx, ny, 50 * s, '#ff5a8a', 0.8); } break; }
    case 'echosmith': { echo(S, x - 40 * s, y, s * 0.8); forge(S, x + 150 * s, y, s * 0.5); break; }
    case 'epocheater': { circle(c, x, y - 170 * s, 140 * s, '#050208'); epochRings(S, x, y - 20 * s, s * 0.8); c.fillStyle = '#ffffff'; for (let i = 0; i < 10; i++) { const a = Math.PI * 0.15 + i * Math.PI * 0.07; c.beginPath(); c.moveTo(x + Math.cos(a) * 140 * s, y - 170 * s + Math.sin(a) * 140 * s); c.lineTo(x + Math.cos(a + 0.035) * 110 * s, y - 170 * s + Math.sin(a + 0.035) * 110 * s); c.lineTo(x + Math.cos(a + 0.07) * 140 * s, y - 170 * s + Math.sin(a + 0.07) * 140 * s); c.fill(); } break; }
    case 'antispiral': spiral(S, x, y - 170 * s, s * 0.9, 'anti'); break;
    case 'dimmer': { circle(c, x, y - 170 * s, 110 * s, '#020104'); for (let i = 0; i < 12; i++) { const a = i * TAU / 12; c.strokeStyle = rgba('#5a3a8a', 0.6); c.lineWidth = 6 * s; c.beginPath(); c.moveTo(x + Math.cos(a) * 120 * s, y - 170 * s + Math.sin(a) * 120 * s); c.lineTo(x + Math.cos(a) * 220 * s, y - 170 * s + Math.sin(a) * 220 * s); c.stroke(); } c.strokeStyle = rgba(gl, 0.8); c.lineWidth = 3; c.beginPath(); c.arc(x, y - 170 * s, 112 * s, 0, TAU); c.stroke(); break; }
    case 'counterfeiter': { for (const sx of [-1, 1]) { circle(c, x + sx * 70 * s, y - 170 * s, 110 * s, lin(c, x + sx * 70 * s - 110 * s, 0, x + sx * 70 * s + 110 * s, 0, sx < 0 ? [[0, '#fff0a0'], [1, '#a87a10']] : [[0, '#e0e0e8'], [1, '#4a4a5a']])); c.strokeStyle = rgba('#000', 0.4); c.lineWidth = 3; c.stroke(); circle(c, x + sx * 70 * s, y - 190 * s, 14 * s, '#1a1a1a'); } break; }
    case 'lasttoll': { gate(S, x, y, s * 1.1, 'dark'); c.strokeStyle = '#6a6a70'; c.lineWidth = 6 * s; for (let i = 0; i < 2; i++) { c.beginPath(); for (let k = 0; k < 12; k++) { const t = k / 11; c.lineTo(x - 140 * s + t * 280 * s, y - 220 * s + i * 80 * s + Math.sin(t * Math.PI) * 40 * s); } c.stroke(); } break; }
    case 'shadowMid': case 'shadowFinal': shadower(S, x, y, s * (v === 'shadowFinal' ? 1.3 : 1.1)); break;
    default: shadower(S, x, y, s);
  }
};

// ---------- full-frame overlays (ignore placement) ----------
export const ripples: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 5; i++) { const px = 300 + R() * 850, py = S.gy + 30 + R() * (CH - S.gy - 60); for (let k = 0; k < 4; k++) { c.strokeStyle = rgba(S.pal.glow, 0.35 - k * 0.08); c.lineWidth = 2; c.beginPath(); c.ellipse(px, py, (20 + k * 26), (5 + k * 7), 0, 0, TAU); c.stroke(); } } };
export const fireflies: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 40; i++) { const px = R() * CW, py = 60 + R() * (CH - 80); circle(c, px, py, 1.5 + R() * 2.5, rgba(S.pal.glow, 0.9)); glow(c, px, py, 12 + R() * 12, S.pal.glow, 0.5); } };
export const embers: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 70; i++) { const px = R() * CW, py = R() * CH; c.fillStyle = rgba(i % 3 ? '#ffb14a' : '#ff6a2a', 0.5 + R() * 0.5); c.save(); c.translate(px, py); c.rotate(R() * TAU); c.fillRect(-1, -4, 2, 8); c.restore(); } };
export const snow: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 120; i++) circle(c, R() * CW, R() * CH, 0.8 + R() * 2.4, rgba('#ffffff', 0.3 + R() * 0.5)); };
export const petals: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 26; i++) { c.save(); c.translate(R() * CW, R() * CH); c.rotate(R() * TAU); ellipse(c, 0, 0, 7, 3.5, 0, rgba('#ffb6d0', 0.8)); c.restore(); } };
export const sporesFloat: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 22; i++) { const px = 520 + R() * 660, py = 40 + R() * 520, k = 3 + R() * 6; c.save(); c.translate(px, py); c.rotate(Math.PI / 4); c.fillStyle = rgba('#a8ffe0', 0.85); c.fillRect(-k, -k, 2 * k, 2 * k); c.restore(); glow(c, px, py, k * 5, '#a8ffe0', 0.45); } };
export const glitch: Motif = S => { const c = S.c, R = S.R; for (let i = 0; i < 18; i++) { c.fillStyle = rgba(i % 2 ? '#ff4ad8' : '#7fe3ff', 0.18 + R() * 0.2); c.fillRect(480 + R() * 700, R() * CH, 40 + R() * 220, 2 + R() * 8); } };
export const rays: Motif = (S, x = 900, y = 120) => { const c = S.c; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 10; i++) { const a = Math.PI * 0.25 + i * 0.09; c.fillStyle = rgba(S.pal.glow, 0.05); c.beginPath(); c.moveTo(x, y); c.lineTo(x + Math.cos(a - 0.03) * 1200, y + Math.sin(a - 0.03) * 1200); c.lineTo(x + Math.cos(a + 0.03) * 1200, y + Math.sin(a + 0.03) * 1200); c.fill(); } c.restore(); };
export const aurora: Motif = S => { const c = S.c, R = S.R; c.save(); c.globalCompositeOperation = 'lighter'; for (let b = 0; b < 3; b++) { const base = 90 + b * 50 + R() * 40, col = b % 2 ? S.pal.neb[1] : S.pal.acc; for (let px = 0; px < CW; px += 6) { const yy = base + Math.sin(px / 140 + b * 2 + R() * 0.05) * 30; c.fillStyle = lin(c, 0, yy - 60, 0, yy + 30, [[0, rgba(col, 0)], [0.7, rgba(col, 0.09)], [1, rgba(col, 0)]]); c.fillRect(px, yy - 60, 6, 90); } } c.restore(); };
export const speed: Motif = S => { const c = S.c, R = S.R; c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 40; i++) { const y = R() * CH, x = 400 + R() * 800, l = 80 + R() * 260; c.strokeStyle = rgba(S.pal.glow, 0.12 + R() * 0.25); c.lineWidth = 1 + R() * 3; c.beginPath(); c.moveTo(x, y); c.lineTo(x - l, y + l * 0.08); c.stroke(); } c.restore(); };
export const raceRings: Motif = (S, x, y, s) => { const c = S.c; for (let i = 5; i >= 0; i--) { const t = i / 5, rx = x - 260 * s + t * 420 * s, ry = y - 40 * s - Math.sin(t * 2.4) * 160 * s, k = (0.45 + t * 0.7) * s; c.strokeStyle = i === 5 ? S.pal.warm : S.pal.glow; c.lineWidth = 12 * k; c.shadowColor = c.strokeStyle as string; c.shadowBlur = 20; c.beginPath(); c.ellipse(rx, ry, 50 * k, 70 * k, 0.15, 0, TAU); c.stroke(); c.shadowBlur = 0; } };

export const MOTIFS: Record<string, Motif> = { scrollrunes, sensei, hasu, duo, toad, shadower, lotus, lilypads, mushrooms, reeds, tree, leaf, seed, observatory, telescope, arch, gate, obelisk, vault, chest, tablet, plate, lantern, relay, ziggurat, isles, road, walker, peaks, dunes, forge, crystals, mirror, planet, moons, constellation, spiral, runes, signs, numerals, ribbon, starstones, epochRings, echo, continent, sun, tether, katana, crown, pad, coins, bell, door, fieldStill, wyrm, scarab, cube, boss, raceRings };
export const OVERLAYS: Record<string, Motif> = { ripples, fireflies, embers, snow, petals, sporesFloat, glitch, rays, aurora, speed };
export { wash };
export const sundial: Motif = (S, x, y, s) => { const c = S.c; ellipse(c, x, y, 200 * s, 50 * s, 0, '#8a6a3a'); ellipse(c, x, y - 8 * s, 180 * s, 42 * s, 0, lin(c, x - 180 * s, 0, x + 180 * s, 0, [[0, '#f8dca0'], [1, '#a87a3a']]));
  c.save(); c.translate(x, y - 8 * s); c.scale(1, 42 / 180); c.strokeStyle = rgba('#5a3a10', 0.6); c.lineWidth = 3; for (let k = 0; k < 12; k++) { c.rotate(TAU / 12); c.beginPath(); c.moveTo(120 * s, 0); c.lineTo(170 * s, 0); c.stroke(); } c.restore();
  c.beginPath(); c.moveTo(x, y - 8 * s); c.lineTo(x + 10 * s, y - 150 * s); c.lineTo(x + 90 * s, y - 8 * s); c.closePath(); c.fillStyle = '#6a4a20'; c.fill();
  c.fillStyle = rgba('#2a1a08', 0.35); c.beginPath(); c.moveTo(x, y - 8 * s); c.lineTo(x - 170 * s, y + 10 * s); c.lineTo(x - 150 * s, y + 24 * s); c.closePath(); c.fill(); sun(S, x + 180 * s, y - 330 * s, s * 0.7); };
MOTIFS.sundial = sundial;
