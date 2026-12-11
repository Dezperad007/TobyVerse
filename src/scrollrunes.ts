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
/** a carved stone tablet holding the parchment plate: fully opaque (solid), ~1.0 x 1.3 m, base at y = 0 */
export function runeTablet(id: RuneId, lit = true): THREE.Group {
  const g = new THREE.Group(); g.name = 'scrollRune:' + id; g.userData.rune = id;
  const stone = new THREE.MeshToonMaterial({ color: 0x8e8a7e });
  const base = new THREE.Mesh(new THREE.BoxGeometry(1.15, 0.22, 0.5), stone); base.position.y = 0.11; g.add(base);
  const slab = new THREE.Mesh(new THREE.BoxGeometry(0.98, 1.3, 0.22), stone); slab.position.y = 0.87; g.add(slab);
  const cap = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.12, 0.3), new THREE.MeshToonMaterial({ color: 0xb59a5a })); cap.position.y = 1.58; g.add(cap);
  const face = new THREE.MeshBasicMaterial({ map: runeTexture(id), color: lit ? 0xffffff : 0x8a8a8a, toneMapped: false });
  for (const sd of [1, -1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(0.8, 1.0), face); p.position.set(0, 0.88, sd * 0.112); if (sd < 0) p.rotation.y = Math.PI; p.name = 'runeFace'; g.add(p); }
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
