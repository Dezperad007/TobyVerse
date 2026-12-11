/* NB29: Photo mode. Freezes the game (it counts as a pause), frees the camera to orbit around Sensei,
   applies a CSS filter + frame overlay, and saves a PNG or opens the existing share modal (the share
   card routes are reused as they are). Device-only preference (filter/frame) lives in localStorage. */
import * as THREE from 'three';
import './photo.css';
export const FILTERS = [['NONE', ''], ['WARM', 'sepia(.35) saturate(1.25) brightness(1.04)'], ['DREAM', 'saturate(1.5) contrast(.92) brightness(1.08) hue-rotate(-12deg)'], ['NOIR', 'grayscale(1) contrast(1.25)'], ['SPIRAL', 'hue-rotate(40deg) saturate(1.4)']] as const;
export const FRAMES = ['NONE', 'LOTUS', 'FILM', 'POSTCARD'] as const;
const PREF = 'tobyverse.photo';
export interface PhotoEnv { canvas: HTMLCanvasElement; focus(): THREE.Vector3; up(): THREE.Vector3; fwd(): THREE.Vector3; worldName(): string; share(): void; say(m: string): void; canOpen(): boolean }
export class Photo {
  on = false; yaw = 0; pitch = 0.25; dist = 6; filter = 0; frame = 0; want: null | ((url: string) => void) = null; shots = 0; lastUrl = '';
  private el: HTMLDivElement; private fr: HTMLDivElement;
  constructor(private env: PhotoEnv) {
    try { const p = JSON.parse(localStorage.getItem(PREF) || '{}'); this.filter = Math.min(FILTERS.length - 1, Math.max(0, p.f | 0)); this.frame = Math.min(FRAMES.length - 1, Math.max(0, p.r | 0)); } catch { /* fresh */ }
    this.fr = document.createElement('div'); this.fr.id = 'photoFrame'; document.body.appendChild(this.fr);
    this.el = document.createElement('div'); this.el.id = 'photoUi';
    this.el.innerHTML = `<div id="photoPad" aria-hidden="true"></div><div id="photoBar" role="toolbar" aria-label="Photo mode">
      <button data-p="zout" aria-label="Zoom out">−</button><button data-p="zin" aria-label="Zoom in">+</button>
      <button data-p="filter">FILTER <b></b></button><button data-p="frame">FRAME <b></b></button>
      <button data-p="save">SAVE</button><button data-p="share">SHARE</button><button data-p="close" aria-label="Close photo mode">✕</button></div>
      <div id="photoTip">Drag to orbit · wheel/Q/E zoom · 1-5 filter · X frame · Enter save · V/Esc exit</div>`;
    document.body.appendChild(this.el);
    this.el.querySelectorAll<HTMLButtonElement>('button[data-p]').forEach(b => b.addEventListener('click', e => { e.stopPropagation(); this.act(b.dataset.p!); }));
    const pad = this.el.querySelector('#photoPad') as HTMLDivElement; let id = -1, lx = 0, ly = 0; const pts = new Map<number, [number, number]>(); let pinch = 0;
    pad.addEventListener('pointerdown', e => { pts.set(e.pointerId, [e.clientX, e.clientY]); if (id === -1) { id = e.pointerId; lx = e.clientX; ly = e.clientY; } try { pad.setPointerCapture(e.pointerId); } catch { /* gone */ } });
    pad.addEventListener('pointermove', e => { if (!pts.has(e.pointerId)) return; pts.set(e.pointerId, [e.clientX, e.clientY]);
      if (pts.size >= 2) { const [a, b] = [...pts.values()]; const d = Math.hypot(a[0] - b[0], a[1] - b[1]); if (pinch) this.zoom(pinch / d); pinch = d; return; }
      if (e.pointerId === id) { this.orbit((e.clientX - lx) * -0.008, (e.clientY - ly) * 0.006); lx = e.clientX; ly = e.clientY; } });
    const up = (e: PointerEvent) => { pts.delete(e.pointerId); if (pts.size < 2) pinch = 0; if (e.pointerId === id) id = -1; };
    pad.addEventListener('pointerup', up); pad.addEventListener('pointercancel', up);
    pad.addEventListener('wheel', e => { e.preventDefault(); this.zoom(e.deltaY > 0 ? 1.1 : 0.9); }, { passive: false });
    this.paint();
  }
  orbit(dy: number, dp: number) { this.yaw += dy; this.pitch = Math.min(1.35, Math.max(-0.5, this.pitch + dp)); }
  zoom(k: number) { this.dist = Math.min(30, Math.max(2.2, this.dist * k)); }
  open() { if (this.on || !this.env.canOpen()) return false; this.on = true; this.yaw = 0; this.pitch = 0.25; this.dist = 6; document.body.classList.add('photo'); this.paint(); return true; }
  close() { if (!this.on) return; this.on = false; document.body.classList.remove('photo'); this.env.canvas.style.filter = ''; }
  act(k: string) {
    if (k === 'zin') this.zoom(0.85); else if (k === 'zout') this.zoom(1.18);
    else if (k === 'filter') this.setFilter((this.filter + 1) % FILTERS.length); else if (k === 'frame') { this.frame = (this.frame + 1) % FRAMES.length; this.store(); this.paint(); }
    else if (k === 'save') this.capture(url => this.download(url)); else if (k === 'share') this.capture(url => { this.lastUrl = url; this.env.share(); }); else if (k === 'close') this.close();
  }
  setFilter(n: number) { this.filter = n; this.store(); this.paint(); }
  private store() { try { localStorage.setItem(PREF, JSON.stringify({ f: this.filter, r: this.frame })); } catch { /* private mode */ } }
  private paint() { const b = this.el.querySelectorAll('#photoBar b'); b[0].textContent = FILTERS[this.filter][0]; b[1].textContent = FRAMES[this.frame];
    this.fr.className = 'f' + this.frame; this.env.canvas.style.filter = this.on ? FILTERS[this.filter][1] : ''; }
  key(e: KeyboardEvent) {
    const c = e.code; if (c === 'Escape' || c === 'KeyV') { this.close(); return; }
    if (c === 'Enter' || c === 'NumpadEnter') { this.act('save'); return; }
    if (c === 'KeyX') { this.act('frame'); return; }
    const n = /^Digit([1-5])$/.exec(c); if (n) { this.setFilter(+n[1] - 1); return; }
    if (c === 'KeyQ') this.zoom(1.12); if (c === 'KeyE') this.zoom(0.89);
    if (c === 'KeyA' || c === 'ArrowLeft') this.orbit(0.12, 0); if (c === 'KeyD' || c === 'ArrowRight') this.orbit(-0.12, 0);
    if (c === 'KeyW' || c === 'ArrowUp') this.orbit(0, 0.08); if (c === 'KeyS' || c === 'ArrowDown') this.orbit(0, -0.08);
  }
  /** camera pose: orbit the focus in Sensei's local frame (up = planet normal) */
  apply(cam: THREE.PerspectiveCamera) {
    const f = this.env.focus(), up = this.env.up(), fw = this.env.fwd().clone().addScaledVector(up, -this.env.fwd().dot(up)).normalize();
    const back = fw.clone().negate().applyAxisAngle(up, this.yaw); const side = new THREE.Vector3().crossVectors(up, back).normalize();
    const dir = back.applyAxisAngle(side, -this.pitch).normalize();
    cam.position.copy(f).addScaledVector(dir, this.dist); cam.up.copy(up); cam.lookAt(f);
  }
  capture(cb: (url: string) => void) { this.want = cb; }
  /** called right after the renderer drew a frame (the drawing buffer is still valid in this task) */
  afterRender() {
    if (!this.want) return; const cb = this.want; this.want = null; const src = this.env.canvas;
    const w = Math.min(1600, src.width), h = Math.round(src.height * w / src.width); const c = document.createElement('canvas'); c.width = w; c.height = h; const x = c.getContext('2d')!;
    try { (x as any).filter = FILTERS[this.filter][1] || 'none'; } catch { /* no ctx.filter (old Safari): unfiltered */ }
    x.drawImage(src, 0, 0, w, h); (x as any).filter = 'none'; drawFrame(x, w, h, this.frame, this.env.worldName());
    let url = ''; try { url = c.toDataURL('image/png'); } catch { /* tainted */ }
    this.shots++; this.lastUrl = url; cb(url);
  }
  private download(url: string) { if (!url) return; const a = document.createElement('a'); a.href = url; a.download = `tobyverse-photo-${Date.now()}.png`; document.body.appendChild(a); a.click(); a.remove(); this.env.say('Photo saved'); }
}
function drawFrame(x: CanvasRenderingContext2D, w: number, h: number, f: number, name: string) {
  const s = Math.min(w, h) / 400;
  if (f === 1) { x.strokeStyle = '#7fe0a0'; x.lineWidth = 10 * s; x.strokeRect(14 * s, 14 * s, w - 28 * s, h - 28 * s); x.strokeStyle = '#ffd86b'; x.lineWidth = 2 * s; x.strokeRect(24 * s, 24 * s, w - 48 * s, h - 48 * s);
    x.fillStyle = '#ffd86b'; for (const [cx, cy] of [[30, 30], [w / s - 30, 30], [30, h / s - 30], [w / s - 30, h / s - 30]]) { x.beginPath(); x.arc(cx * s, cy * s, 7 * s, 0, 6.283); x.fill(); } }
  else if (f === 2) { x.fillStyle = '#000'; const b = h * 0.11; x.fillRect(0, 0, w, b); x.fillRect(0, h - b, w, b); x.fillStyle = '#e8e2d0'; for (let i = 0; i < w; i += 28 * s) { x.fillRect(i + 6 * s, b * 0.35, 12 * s, b * 0.3); x.fillRect(i + 6 * s, h - b * 0.65, 12 * s, b * 0.3); } }
  else if (f === 3) { x.strokeStyle = '#fbf6e8'; x.lineWidth = 22 * s; x.strokeRect(0, 0, w, h); x.fillStyle = '#fbf6e8'; x.fillRect(0, h - 44 * s, w, 44 * s); x.fillStyle = '#20324a'; x.font = `600 ${16 * s}px system-ui,sans-serif`; x.textBaseline = 'middle'; x.fillText(`Greetings from ${name}`, 18 * s, h - 22 * s); }
}
