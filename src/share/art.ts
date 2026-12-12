/* Share-card compositor: turns a card spec (recipe + text) into a finished 1200x675 illustration with
   typography, a foil frame, grain and the tobyverse.fun badge. Lazy-loaded with the share modal. */
import { CW, CH, TAU, type C2, PAL, type Pal, mkRng, hashStr, glow, circle, ellipse, lin, rad, rrect, blob, wash, rgba, mix, shade, hueShift, star4, spiralPath, grain } from './paint';
import { MOTIFS, OVERLAYS, type Stage, sensei, hasu, lotus } from './motifs';

export type CardKind = 'memory' | 'log' | 'world' | 'race' | 'journey';
export interface CardSpec {
  key: string;            // unique card key (kind:id), also the seed
  kind: CardKind;
  kicker: string;         // small caps line above the title
  title: string;
  quote?: string;         // evocative line / summary
  meta?: string;          // small line under the quote
  recipe: string;         // "pal fg | hero extras.. | overlays.." (see parse)
  mood?: 'guardian' | 'victory' | 'arrive' | 'key';
  witness?: boolean;      // draw Sensei and Hasu watching the scene (memories)
  big?: string;           // race time / big number
  stats?: [string, string, string][]; // journey: [icon, value, label]
}
const FLOAT = new Set(['planet', 'moons', 'constellation', 'spiral', 'runes', 'scrollrunes', 'signs', 'numerals', 'ribbon', 'starstones', 'leaf', 'crown', 'sun', 'tether', 'katana', 'seed', 'raceRings', 'mirror0']);
const DAY = new Set(['meadow', 'drift', 'sun', 'dawn', 'waystone', 'reeds']);
const FG_Y: Record<string, number> = { water: 470, curve: 520, hills: 505, dunes: 520, snow: 505, lava: 525, moss: 512, clouds: 530, sea: 478, stone: 525, grove: 525, void: 560, interior: 540 };
const emojiRx = /[\p{Extended_Pictographic}\uFE0F\u200D]/gu;
export const plain = (s: string) => s.replace(emojiRx, '').replace(/\s{2,}/g, ' ').trim();

interface Parsed { pal: string; fg: string; hero: [string, string | undefined, number]; extras: [string, string | undefined, number][]; overlays: string[] }
function tok(t: string): [string, string | undefined, number] { const [a, sc] = t.split('@'); const i = a.indexOf(':'); return [i < 0 ? a : a.slice(0, i), i < 0 ? undefined : a.slice(i + 1), sc ? +sc : 1]; }
export function parse(r: string): Parsed {
  const [head, heroPart = '', ovPart = ''] = r.split('|').map(s => s.trim()); const [pal, fg] = head.split(/\s+/);
  const ht = heroPart.split(/\s+/).filter(Boolean); const ex: [string, string | undefined, number][] = []; const ov: string[] = [];
  for (const t of [...ht.slice(1), ...ovPart.split(/\s+/).filter(Boolean)]) { const k = tok(t); if (OVERLAYS[k[0]]) ov.push(t); else ex.push(k); }
  return { pal, fg, hero: tok(ht[0] || 'planet'), extras: ex, overlays: ov };
}

// ---------- backgrounds ----------
function sky(S: Stage, day: boolean, avoid?: { x: number; y: number; r: number }) {
  const c = S.c, p = S.pal; c.fillStyle = lin(c, 0, 0, 0, CH, [[0, p.sky[0]], [0.55, p.sky[1]], [1, p.sky[2]]]); c.fillRect(0, 0, CW, CH);
  const R = S.R; c.save(); c.globalCompositeOperation = 'screen';
  for (let i = 0; i < 7; i++) wash(c, 200 + R() * 900, 60 + R() * 360, 180 + R() * 260, 70 + R() * 120, i % 2 ? p.neb[1] : p.neb[0], R, day ? 0.06 : 0.09, 3);
  c.restore();
  if (!day) { for (let i = 0; i < 260; i++) { const x = R() * CW, y = R() * CH * 0.8, r = R() < 0.92 ? 0.5 + R() * 1.1 : 1.4 + R() * 1.2; circle(c, x, y, r, rgba(R() < 0.8 ? '#ffffff' : p.glow, 0.25 + R() * 0.65)); }
    for (let i = 0; i < 4; i++) star4(c, 560 + R() * 620, 30 + R() * 260, 6 + R() * 8, p.glow, 0.8); }
  else { for (let i = 0; i < 6; i++) { const x = R() * CW, y = 40 + R() * 260; c.save(); c.globalAlpha = 0.5; for (let k = 0; k < 5; k++) { blob(c, x + k * 40 + R() * 20, y + R() * 16, 60 + R() * 40, 18 + R() * 12, R, 0.2); c.fillStyle = rgba('#ffffff', 0.35); c.fill(); } c.restore(); } }
  // a far planet or two
  const n = 1 + Math.floor(R() * 2); for (let i = 0; i < n; i++) { const x = 620 + R() * 520; let y = 50 + R() * 170; const r = 10 + R() * 34;
    if (avoid && Math.hypot(x - avoid.x, y - avoid.y) < avoid.r + r + 16) y = Math.max(46 + r, Math.min(y, avoid.y - avoid.r - r - 14));   /* NB32: far planets never sit on the rune ring */ const col = hueShift(p.neb[i % 2], (R() - 0.5) * 70);
    circle(c, x, y, r, rad(c, x - r * 0.4, y - r * 0.4, r * 0.1, r * 1.1, [[0, shade(col, 0.4)], [1, shade(col, -0.55)]])); if (R() < 0.4) { c.strokeStyle = rgba(p.warm, 0.4); c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, r * 1.8, r * 0.4, -0.3, 0, TAU); c.stroke(); } }
}
function ground(S: Stage, fg: string) {
  const c = S.c, p = S.pal, R = S.R, gy = S.gy;
  const hz = (col: string, a: number) => { c.fillStyle = lin(c, 0, gy - 70, 0, gy + 40, [[0, rgba(col, 0)], [1, rgba(col, a)]]); c.fillRect(0, gy - 70, CW, 110); };
  switch (fg) {
    case 'water': { hz(p.glow, 0.25); c.fillStyle = lin(c, 0, gy, 0, CH, [[0, shade(p.g[0], 0.15)], [0.4, p.g[0]], [1, p.g[1]]]); c.fillRect(0, gy, CW, CH - gy);
      c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 40; i++) { const y = gy + 6 + Math.pow(R(), 1.6) * (CH - gy), w = 30 + R() * 160 * (0.4 + (y - gy) / (CH - gy)); c.fillStyle = rgba(p.glow, 0.08 + R() * 0.12); c.fillRect(R() * CW, y, w, 1.5 + (y - gy) / 80); } c.restore();
      c.strokeStyle = rgba(p.glow, 0.5); c.lineWidth = 1.5; c.beginPath(); c.moveTo(0, gy); c.lineTo(CW, gy); c.stroke(); break; }
    case 'sea': { hz(p.warm, 0.3); c.fillStyle = lin(c, 0, gy, 0, CH, [[0, shade(p.g[0], 0.25)], [1, p.g[1]]]); c.fillRect(0, gy, CW, CH - gy); c.save(); c.globalCompositeOperation = 'lighter'; for (let i = 0; i < 70; i++) { const y = gy + Math.pow(R(), 1.4) * (CH - gy); c.fillStyle = rgba(i % 4 ? p.glow : p.warm, 0.1 + R() * 0.15); c.fillRect(R() * CW, y, 10 + R() * 60, 1.5); } c.restore(); break; }
    case 'curve': { const r = 2200, cx = 600 + (R() - 0.5) * 300, cy = gy + r; c.save(); c.beginPath(); c.arc(cx, cy, r, 0, TAU); c.fillStyle = rad(c, cx - 300, gy - 100, 100, r, [[0, shade(p.g[0], 0.25)], [0.05, p.g[0]], [0.2, p.g[1]]]); c.fill(); c.clip();
      for (let i = 0; i < 26; i++) { blob(c, R() * CW, gy + 20 + R() * 170, 40 + R() * 100, 8 + R() * 16, R, 0.3); c.fillStyle = rgba(i % 2 ? shade(p.g[0], 0.2) : shade(p.g[1], -0.2), 0.35); c.fill(); }
      for (let i = 0; i < 50; i++) { const x = R() * CW, y = gy + 10 + R() * 160; c.strokeStyle = rgba(shade(p.acc, 0.1), 0.6); c.lineWidth = 2; c.beginPath(); c.moveTo(x, y); c.lineTo(x - 3, y - 8 - R() * 8); c.moveTo(x, y); c.lineTo(x + 4, y - 6 - R() * 8); c.stroke(); } c.restore();
      c.strokeStyle = rgba(p.glow, 0.55); c.lineWidth = 3; c.beginPath(); c.arc(cx, cy, r, Math.PI * 1.25, Math.PI * 1.75); c.stroke(); glow(c, cx, gy, 600, p.glow, 0.08); break; }
    case 'hills': case 'grove': case 'moss': { const L = fg === 'grove' ? 4 : 3; for (let i = 0; i < L; i++) { const base = gy - 60 + i * 34, col = mix(mix(p.g[0], p.sky[2], 0.55 - i * 0.18), p.g[1], i / L * 0.6); c.beginPath(); c.moveTo(0, CH); for (let x = 0; x <= CW; x += 30) c.lineTo(x, base - Math.sin(x / (160 + i * 40) + i * 2 + R() * 0.2) * (26 + i * 6) - (fg === 'grove' ? Math.abs(Math.sin(x / 23 + i)) * 30 : 0)); c.lineTo(CW, CH); c.closePath(); c.fillStyle = col; c.fill(); }
      c.fillStyle = lin(c, 0, gy, 0, CH, [[0, p.g[0]], [1, p.g[1]]]); c.beginPath(); c.moveTo(0, CH); for (let x = 0; x <= CW; x += 30) c.lineTo(x, gy + 6 + Math.sin(x / 210) * 10); c.lineTo(CW, CH); c.closePath(); c.fill();
      if (fg === 'moss') for (let i = 0; i < 22; i++) { blob(c, R() * CW, gy + 20 + R() * 140, 40 + R() * 60, 16 + R() * 18, R, 0.25); c.fillStyle = rgba(shade(p.acc, -0.2 + R() * 0.3), 0.55); c.fill(); }
      if (fg === 'hills') for (let i = 0; i < 60; i++) { const x = R() * CW, y = gy + 20 + R() * 150; c.fillStyle = rgba(i % 3 ? '#fff8d0' : p.warm, 0.7); circle(c, x, y, 1.5 + R() * 2.5); c.fill(); }
      break; }
    case 'dunes': { for (let i = 0; i < 4; i++) { c.beginPath(); c.moveTo(0, CH); for (let x = 0; x <= CW; x += 20) c.lineTo(x, gy - 40 + i * 32 - Math.sin(x / 190 + i * 1.7) * 28); c.lineTo(CW, CH); c.closePath(); c.fillStyle = lin(c, 0, gy - 60 + i * 30, 0, CH, [[0, shade(mix(p.g[0], p.sky[2], 0.4 - i * 0.12), 0.1)], [1, p.g[1]]]); c.fill(); } break; }
    case 'snow': { hz('#ffffff', 0.25); c.fillStyle = lin(c, 0, gy, 0, CH, [[0, '#f4fbff'], [1, '#9ab4cc']]); c.beginPath(); c.moveTo(0, CH); for (let x = 0; x <= CW; x += 30) c.lineTo(x, gy + Math.sin(x / 150) * 12); c.lineTo(CW, CH); c.closePath(); c.fill(); for (let i = 0; i < 30; i++) { ellipse(c, R() * CW, gy + 30 + R() * 140, 30 + R() * 60, 4 + R() * 6, 0, rgba('#ffffff', 0.5)); } break; }
    case 'lava': { c.fillStyle = lin(c, 0, gy, 0, CH, [[0, '#2a1a18'], [1, '#0a0606']]); c.beginPath(); c.moveTo(0, CH); for (let x = 0; x <= CW; x += 24) c.lineTo(x, gy + Math.sin(x / 90) * 8 + (R() - 0.5) * 8); c.lineTo(CW, CH); c.closePath(); c.fill();
      c.save(); c.globalCompositeOperation = 'lighter'; c.lineCap = 'round'; for (let i = 0; i < 16; i++) { let x = R() * CW, y = gy + 20 + R() * 130; c.strokeStyle = rgba(i % 2 ? p.acc : p.warm, 0.8); c.lineWidth = 2 + R() * 3; c.shadowColor = p.acc; c.shadowBlur = 12; c.beginPath(); c.moveTo(x, y); for (let k = 0; k < 5; k++) { x += 20 + R() * 40; y += (R() - 0.5) * 24; c.lineTo(x, y); } c.stroke(); } c.restore(); glow(c, 600, CH, 700, p.acc, 0.15); break; }
    case 'clouds': { for (let i = 0; i < 4; i++) { const y = gy - 20 + i * 40; for (let k = 0; k < 16; k++) { blob(c, k * 85 + R() * 40 - 40, y + R() * 20, 80 + R() * 50, 30 + R() * 16, R, 0.15); c.fillStyle = mix(shade(p.sky[2], 0.35 - i * 0.12), p.g[1], i / 5); c.fill(); } } break; }
    case 'stone': { c.fillStyle = lin(c, 0, gy, 0, CH, [[0, shade(p.g[0], 0.1)], [1, p.g[1]]]); c.fillRect(0, gy, CW, CH - gy); c.strokeStyle = rgba('#000000', 0.25); c.lineWidth = 2;
      for (let k = 0; k < 7; k++) { const y = gy + Math.pow(k / 7, 1.5) * (CH - gy); c.beginPath(); c.moveTo(0, y); c.lineTo(CW, y); c.stroke(); } for (let k = -10; k <= 10; k++) { c.beginPath(); c.moveTo(600 + k * 30, gy); c.lineTo(600 + k * 200, CH); c.stroke(); }
      hz(p.glow, 0.18); break; }
    case 'interior': { c.fillStyle = lin(c, 0, gy, 0, CH, [[0, '#3a3048'], [1, '#100c18']]); c.fillRect(0, gy, CW, CH - gy); c.strokeStyle = rgba(p.warm, 0.5); c.lineWidth = 2; c.beginPath(); c.ellipse(820, gy + 60, 420, 70, 0, 0, TAU); c.stroke();
      for (let k = 0; k < 6; k++) { const x = 120 + k * 200; rrect(c, x - 18, 40, 36, gy - 40, 8); c.fillStyle = rgba('#2a2440', 0.75); c.fill(); }
      c.strokeStyle = rgba(p.glow, 0.25); for (let k = 0; k < 6; k++) { c.beginPath(); c.arc(820, -200, 400 + k * 60, 0.15 * Math.PI, 0.85 * Math.PI); c.stroke(); } break; }
    case 'void': default: break;
  }
}
function rock(S: Stage, x: number, y: number, w: number) { const c = S.c; c.beginPath(); c.moveTo(x - w, y); c.quadraticCurveTo(x - w * 0.6, y + w * 0.9, x, y + w * 1.2); c.quadraticCurveTo(x + w * 0.6, y + w * 0.9, x + w, y); c.closePath(); c.fillStyle = lin(c, 0, y, 0, y + w, [[0, '#5a4a5a'], [1, '#1a1220']]); c.fill(); ellipse(c, x, y, w, w * 0.18, 0, shade(S.pal.acc, -0.15)); glow(c, x, y + w, w * 1.2, S.pal.glow, 0.15); }

// ---------- chrome ----------
const KC: Record<CardKind, string> = { memory: '#a8ffe0', log: '#ffd86b', world: '#7fe3ff', race: '#ffb14a', journey: '#36d654' };
function wrap(c: C2, text: string, maxW: number, maxLines: number): string[] {
  const words = text.split(/\s+/).filter(Boolean); const lines: string[] = []; let cur = '';
  for (let i = 0; i < words.length; i++) { const w = words[i]; const t = cur ? cur + ' ' + w : w; if (c.measureText(t).width <= maxW) { cur = t; continue; }
    if (cur) lines.push(cur); cur = w; if (lines.length === maxLines) { cur = ''; break; } }
  if (cur && lines.length < maxLines) lines.push(cur);
  const used = lines.join(' ').split(/\s+/).length; if (used < words.length && lines.length) { let l = lines[lines.length - 1]; while (c.measureText(l + '…').width > maxW && l.includes(' ')) l = l.slice(0, l.lastIndexOf(' ')); lines[lines.length - 1] = l.replace(/[,;:.\s]+$/, '') + '…'; }
  return lines;
}
const BADGE = 'Play at tobyverse.fun';
function badge(c: C2, x: number, y: number) {
  c.font = '600 22px Fredoka, sans-serif'; const tw = c.measureText(BADGE).width, w = tw + 64, h = 42;
  rrect(c, x, y, w, h, 21); c.fillStyle = rgba('#03140a', 0.72); c.fill(); c.strokeStyle = lin(c, x, y, x + w, y, [[0, '#36d654'], [0.5, '#a66bff'], [1, '#7fe3ff']]); c.lineWidth = 2; c.stroke();
  c.strokeStyle = '#7fe3ff'; c.lineWidth = 2.6; c.lineCap = 'round'; spiralPath(c, x + 24, y + h / 2, 12, 2.2); c.stroke();
  c.fillStyle = '#eafff0'; c.textBaseline = 'middle'; c.fillText(BADGE, x + 44, y + h / 2 + 1); c.textBaseline = 'alphabetic';
}
function frame(c: C2, kind: CardKind, R: () => number) {
  const acc = KC[kind];
  c.save(); const v = c.createRadialGradient(CW * 0.62, CH * 0.45, CH * 0.35, CW * 0.55, CH * 0.5, CW * 0.78); v.addColorStop(0, 'rgba(0,0,0,0)'); v.addColorStop(1, 'rgba(0,0,0,0.55)'); c.fillStyle = v; c.fillRect(0, 0, CW, CH); c.restore();
  const g = lin(c, 0, 0, CW, CH, [[0, '#ffe7a3'], [0.3, '#b8862e'], [0.5, '#fff4c8'], [0.72, '#36d654'], [1, '#d8b06a']]);
  rrect(c, 16, 16, CW - 32, CH - 32, 22); c.strokeStyle = g; c.lineWidth = 3; c.stroke();
  rrect(c, 25, 25, CW - 50, CH - 50, 16); c.strokeStyle = rgba('#fff4d0', 0.28); c.lineWidth = 1; c.stroke();
  // foil sheen along the frame
  c.save(); c.globalCompositeOperation = 'lighter'; const sx = 200 + R() * 800; c.strokeStyle = lin(c, sx - 160, 0, sx + 160, 0, [[0, 'rgba(255,255,255,0)'], [0.5, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]); c.lineWidth = 3; rrect(c, 16, 16, CW - 32, CH - 32, 22); c.stroke(); c.restore();
  for (const [x, y, a] of [[16, 16, 0], [CW - 16, 16, Math.PI / 2], [CW - 16, CH - 16, Math.PI], [16, CH - 16, -Math.PI / 2]] as [number, number, number][]) {
    c.save(); c.translate(x, y); c.rotate(a); c.fillStyle = '#ffe7a3'; c.beginPath(); c.moveTo(10, 10); c.lineTo(22, 4); c.lineTo(34, 10); c.lineTo(22, 16); c.closePath(); c.fill(); c.beginPath(); c.moveTo(10, 10); c.lineTo(4, 22); c.lineTo(10, 34); c.lineTo(16, 22); c.closePath(); c.fill();
    c.fillStyle = acc; circle(c, 10, 10, 4.5); c.fill(); c.restore(); }
}
function textPanel(c: C2, spec: CardSpec) {
  const acc = KC[spec.kind];
  c.fillStyle = lin(c, 0, 0, 760, 0, [[0, 'rgba(3,10,14,0.9)'], [0.5, 'rgba(3,10,14,0.7)'], [0.8, 'rgba(3,10,14,0.32)'], [1, 'rgba(3,10,14,0)']]); c.fillRect(0, 0, 760, CH);
  const x = 64; let y = 92;
  // kicker
  c.save(); c.translate(x + 7, y - 7); c.rotate(Math.PI / 4); c.fillStyle = acc; c.fillRect(-6, -6, 12, 12); c.restore(); glow(c, x + 7, y - 7, 22, acc, 0.6);
  c.font = '700 17px Fredoka, sans-serif'; c.fillStyle = acc; (c as any).letterSpacing = '3px'; c.fillText(plain(spec.kicker).toUpperCase(), x + 26, y); (c as any).letterSpacing = '0px';
  y += 26;
  const maxW = 560; let size = 62; const title = plain(spec.title);
  let lines: string[] = []; for (; size >= 36; size -= 2) { c.font = `700 ${size}px Fredoka, sans-serif`; lines = wrap(c, title, maxW, 3); if (lines.length <= 2 && !lines.some(l => l.endsWith('…'))) break; }
  c.font = `700 ${size}px Fredoka, sans-serif`; c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 14;
  for (const l of lines.slice(0, 3)) { y += size * 1.08; c.fillStyle = lin(c, 0, y - size, 0, y, [[0, '#ffffff'], [1, mix('#eafff0', acc, 0.35)]]); c.fillText(l, x, y); }
  c.shadowBlur = 0;
  if (spec.big) { y += 96; c.font = '700 92px Fredoka, sans-serif'; c.shadowColor = acc; c.shadowBlur = 28; c.fillStyle = '#fff4d0'; c.fillText(spec.big, x, y); c.shadowBlur = 0; }
  if (spec.stats) { y += 22; for (const [ic, val, lab] of spec.stats) { y += 62; statIcon(c, ic, x + 22, y - 18); c.font = '700 40px Fredoka, sans-serif'; c.fillStyle = '#ffffff'; c.fillText(val, x + 58, y); const vw = c.measureText(val).width; c.font = '500 22px Fredoka, sans-serif'; c.fillStyle = rgba('#d6e6ee', 0.9); c.fillText(lab, x + 70 + vw, y - 2); } }
  if (spec.quote) { y += 26; const q = plain(spec.quote); c.font = '500 25px Fredoka, sans-serif'; const ql = wrap(c, q, maxW - 30, spec.big || spec.stats ? 2 : (lines.length > 1 ? 4 : 5));
    c.fillStyle = lin(c, 0, y, 0, y + ql.length * 36, [[0, acc], [1, rgba(acc, 0.1)]]); rrect(c, x, y + 6, 4, ql.length * 36 - 6, 2); c.fill();
    c.fillStyle = rgba('#f2fbf6', 0.98); c.shadowColor = 'rgba(0,0,0,0.6)'; c.shadowBlur = 7; for (const l of ql) { y += 36; c.fillText(l, x + 24, y); } c.shadowBlur = 0; }
  if (spec.meta) { y += 40; c.font = '600 17px Fredoka, sans-serif'; c.fillStyle = rgba(acc, 0.85); (c as any).letterSpacing = '1.5px'; c.fillText(plain(spec.meta).toUpperCase(), x, Math.min(y, CH - 104)); (c as any).letterSpacing = '0px'; }
  badge(c, x - 4, CH - 90);
  c.font = '600 16px Fredoka, sans-serif'; c.fillStyle = rgba('#ffffff', 0.78); c.shadowColor = 'rgba(0,0,0,0.7)'; c.shadowBlur = 6; c.textAlign = 'right'; c.fillText('#TobyWorld', CW - 52, CH - 50); c.textAlign = 'left'; c.shadowBlur = 0;
}
function statIcon(c: C2, ic: string, x: number, y: number) {
  if (ic === 'spore') { c.save(); c.translate(x, y); c.rotate(Math.PI / 4); c.fillStyle = '#a8ffe0'; c.fillRect(-11, -11, 22, 22); c.restore(); glow(c, x, y, 30, '#a8ffe0', 0.6); }
  else if (ic === 'gate') { c.strokeStyle = '#ffd86b'; c.lineWidth = 4; c.beginPath(); c.moveTo(x - 13, y + 14); c.lineTo(x - 13, y - 4); c.quadraticCurveTo(x, y - 20, x + 13, y - 4); c.lineTo(x + 13, y + 14); c.stroke(); glow(c, x, y, 30, '#ffd86b', 0.5); }
  else if (ic === 'world') { circle(c, x, y, 13, rad(c, x - 4, y - 4, 1, 15, [[0, '#bfefff'], [1, '#2a6aa8']])); c.strokeStyle = '#ffd86b'; c.lineWidth = 2; c.beginPath(); c.ellipse(x, y, 20, 6, -0.3, 0, TAU); c.stroke(); }
  else if (ic === 'keeper') { ellipse(c, x, y + 3, 15, 11, 0, '#3aa06a'); circle(c, x - 7, y - 7, 5, '#f4f0d0'); circle(c, x + 7, y - 7, 5, '#f4f0d0'); }
  else { c.fillStyle = '#c9a8ff'; c.beginPath(); c.moveTo(x, y - 14); c.lineTo(x + 5, y - 4); c.lineTo(x + 15, y); c.lineTo(x + 5, y + 4); c.lineTo(x, y + 14); c.lineTo(x - 5, y + 4); c.lineTo(x - 15, y); c.lineTo(x - 5, y - 4); c.closePath(); c.fill(); }
}

// ---------- compose ----------
export function paintCard(c: C2, spec: CardSpec) {
  const P0 = parse(spec.recipe); const seed = hashStr(spec.key); const R = mkRng(seed);
  let pal: Pal = PAL[P0.pal] ?? PAL.hub;
  if (spec.mood === 'guardian') pal = { ...pal, sky: [mix(pal.sky[0], '#000000', 0.4), mix(pal.sky[1], '#3a0a14', 0.35), mix(pal.sky[2], '#4a1020', 0.3)] };
  if (spec.mood === 'victory') pal = { ...pal, sky: [pal.sky[0], mix(pal.sky[1], pal.warm, 0.15), mix(pal.sky[2], pal.warm, 0.35)] };
  const S: Stage = { c, R, pal, gy: FG_Y[P0.fg] ?? 520, opt: {} };
  c.save(); c.clearRect(0, 0, CW, CH);
  const RING_HERO = new Set(['runes', 'scrollrunes', 'signs']);
  const heroF = FLOAT.has(P0.hero[0]);
  const ringHero = (P0.hero[0] === 'runes' && P0.hero[1] !== 'four') || P0.extras.some(e => e[0] === 'runes' && e[1] !== 'four');
  const logRing = spec.kind === 'log' && !RING_HERO.has(P0.hero[0]) && !P0.extras.some(e => RING_HERO.has(e[0]));
  const LOG_S = 1.12, ringCY = heroF ? 300 : S.gy - 105;
  sky(S, DAY.has(P0.pal), logRing ? { x: 880, y: ringCY, r: 190 * LOG_S * 1.1 } : ringHero && P0.hero[0] === 'runes' ? { x: 880, y: ringCY, r: 190 * P0.hero[2] * 1.1 } : undefined);
  if (spec.mood === 'victory' || spec.kind === 'journey') OVERLAYS.rays(S, 900, 60, 1);
  // overlays that sit behind the subject
  for (const o of P0.overlays) { const [n] = tok(o); if (n === 'aurora' || n === 'rays') OVERLAYS[n](S, 900, 60, 1); }
  ground(S, P0.fg);
  const hx = 880 + (R() - 0.5) * 70, hScale = P0.hero[2];
  const heroFloat = FLOAT.has(P0.hero[0]);
  const hy = heroFloat ? 300 + (R() - 0.5) * 30 : S.gy + 8;
  // extras behind / around the subject
  const slotsG = [[1100, S.gy + 30, 0.55], [660, S.gy + 34, 0.5], [1150, S.gy - 10, 0.4], [700, S.gy - 20, 0.4]], slotsF = [[1070, 150, 0.45], [690, 150, 0.4], [1110, 300, 0.4], [640, 300, 0.35]];
  let gi = 0, fi = 0;
  const drawExtra = ([n, v, sc]: [string, string | undefined, number]) => { const m = MOTIFS[n]; if (!m) return; const fl = FLOAT.has(n); const sl = fl ? slotsF[fi++ % 4] : slotsG[gi++ % 4];
    const x = sl[0] + (R() - 0.5) * 40, y = sl[1] + (fl ? (R() - 0.5) * 30 : 0); if (!fl && P0.fg === 'void') rock(S, x, y, 90 * sc); m(S, x, y, sl[2] * sc * 1.6, v); };
  /* NB32: journal cards sit on a ring of the game's own runes, drawn behind the planets and centred on the hero (its own random stream, so the rest of the card keeps its layout) */
  if (logRing) { c.save(); c.globalAlpha = 0.86; MOTIFS.runes({ ...S, R: mkRng(seed ^ 0x9e3779b1) }, hx, heroFloat ? hy : S.gy - 105, LOG_S, 'log'); c.restore(); }
  P0.extras.filter(e => FLOAT.has(e[0])).forEach(drawExtra);
  if (spec.kind === 'log') for (let i = 0; i < 8; i++) R();   // the ring used to draw 8 from the card's stream; keep it so every card's layout is unchanged
  if (spec.kind === 'world') { MOTIFS.moons(S, hx, hy, 1.0); }
  if (!heroFloat && P0.fg === 'void') rock(S, hx, hy, 170 * hScale);
  if (spec.mood === 'victory') { c.save(); c.globalAlpha = 0.5; }
  if (spec.kind === 'journey') { journeyEmblem(S, hx, 330); }
  else MOTIFS[P0.hero[0]]?.(S, hx, hy, hScale, P0.hero[1]);
  if (spec.mood === 'victory') { c.restore(); OVERLAYS.sporesFloat(S, 0, 0, 1); }
  P0.extras.filter(e => !FLOAT.has(e[0])).forEach(drawExtra);
  if (spec.witness) { const wx = Math.max(560, hx - 290), wy = P0.fg === 'void' ? 560 : Math.min(CH - 40, S.gy + 70); if (P0.fg === 'void') rock(S, wx, wy, 70); MOTIFS.duo(S, wx, wy, spec.mood === 'victory' ? 0.85 : 0.62); }
  for (const o of P0.overlays) { const [n] = tok(o); if (n !== 'aurora' && n !== 'rays') OVERLAYS[n]?.(S, 0, 0, 1); }
  if (spec.mood === 'guardian') { c.save(); c.globalCompositeOperation = 'lighter'; c.fillStyle = lin(c, 0, CH, 0, CH - 240, [[0, rgba(pal.acc, 0.22)], [1, rgba(pal.acc, 0)]]); c.fillRect(0, CH - 240, CW, 240); c.restore(); }
  // gentle bloom on the subject, then grain, frame and type
  glow(c, hx, heroFloat ? hy : S.gy - 150, 340, pal.glow, 0.08);
  grain(c, 0.075);
  textPanel(c, spec);
  frame(c, spec.kind, R);
  c.restore();
}
function journeyEmblem(S: Stage, x: number, y: number) {
  const c = S.c; glow(c, x, y, 330, '#36d654', 0.35);
  c.strokeStyle = lin(c, x - 220, y - 220, x + 220, y + 220, [[0, '#ffe7a3'], [0.5, '#36d654'], [1, '#7fe3ff']]); c.lineWidth = 5; circle(c, x, y, 225); c.stroke(); c.lineWidth = 1.5; circle(c, x, y, 240); c.stroke();
  c.save(); c.globalCompositeOperation = 'lighter'; c.strokeStyle = rgba('#7fe3ff', 0.35); c.lineWidth = 3; spiralPath(c, x, y, 215, 3.2); c.stroke(); c.restore();
  lotus(S, x, y + 190, 0.95, 'jade'); sensei(S, x - 70, y + 165, 1.12); hasu(S, x + 92, y + 165, 0.9);
}
