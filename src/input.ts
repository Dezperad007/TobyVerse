export interface InputState { x: number; y: number; jump: boolean; spin: boolean; decode: boolean; ride: boolean; camYaw: number; }
export const input: InputState = { x: 0, y: 0, jump: false, spin: false, decode: false, ride: false, camYaw: 0 };
/** Player 2 (Keeper co-op): arrow keys + Enter / Numpad0 / '/', or a click / tap on the world. */
export const p2 = { x: 0, y: 0, act: false, tap: null as null | { x: number; y: number }, toggle: false, cycle: false };
const coop = () => document.body.classList.contains('coop');
const blocked = () => document.body.classList.contains('dlg') || document.body.classList.contains('journal') || document.body.classList.contains('acct');

const keys = new Set<string>();
let bJumpHeld = false;
/** M3: jump held down (Space or the touch Jump button): the Fledgling glides while it is held */
export const jumpHeld = () => !blocked() && (keys.has('Space') || bJumpHeld || !!(window as any).__jumpHeld);
export function initInput() {
  const coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || new URLSearchParams(location.search).has('touch');
  if (coarse) document.body.classList.add('touch');
  addEventListener('keydown', e => {
    const tg = e.target as HTMLElement | null; if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.isContentEditable)) return; // typing in the login modal
    if (document.body.classList.contains('acct')) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code);
    if (blocked()) return;
    if (e.code === 'Space') input.jump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ') input.spin = true;
    if (e.code === 'KeyF' || e.code === 'KeyK') input.decode = true;
    if (e.code === 'KeyR') input.ride = true;
    if (e.code === 'KeyO') p2.toggle = true; // O = Keeper co-op (P is the hub key)
    if (e.code === 'KeyC') p2.cycle = true;
    if (coop() && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Numpad0' || e.code === 'Slash')) p2.act = true;
  });
  addEventListener('keyup', e => keys.delete(e.code));
  addEventListener('blur', () => keys.clear());

  // touch joystick
  const stick = document.getElementById('stick')!, knob = document.getElementById('knob')!;
  let sid = -1; const R = 45;
  const setStick = (e: PointerEvent) => {
    const r = stick.getBoundingClientRect();
    let dx = e.clientX - (r.left + r.width / 2), dy = e.clientY - (r.top + r.height / 2);
    const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    tx = dx / R; ty = -dy / R;
  };
  let tx = 0, ty = 0;
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; try { stick.setPointerCapture(sid); } catch { /* pointer already gone (iOS edge swipe) */ } setStick(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) setStick(e); });
  const end = (e: PointerEvent) => { if (e.pointerId === sid) { sid = -1; tx = ty = 0; knob.style.transform = ''; } };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end); stick.addEventListener('lostpointercapture', end);
  const release = () => { sid = -1; tx = ty = 0; knob.style.transform = ''; }; addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  (input as any)._touch = () => [tx, ty];

  const press = (id: string, k: 'jump' | 'spin' | 'decode' | 'ride') => document.getElementById(id)!.addEventListener('pointerdown', e => { e.preventDefault(); input[k] = true; });
  { const bj = document.getElementById('bJump')!; bj.addEventListener('pointerdown', () => { bJumpHeld = true; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) bj.addEventListener(ev, () => { bJumpHeld = false; }); addEventListener('blur', () => { bJumpHeld = false; });
    /* M8c: an iOS edge swipe can swallow the button's pointerup; any finger-free moment, hidden page or page hide clears the glide hold */
    const clr = () => { bJumpHeld = false; }; document.addEventListener('touchend', e => { if (!e.touches.length || !Array.from({ length: e.touches.length }, (_, k) => e.touches[k]).some(t => t.target === bj)) clr(); }, { passive: true }); document.addEventListener('touchcancel', clr, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clr(); }); addEventListener('pagehide', clr); }
  press('bJump', 'jump'); press('bSpin', 'spin'); press('bDecode', 'decode'); press('bRide', 'ride');

  // camera drag (mouse or touch, anywhere not on controls)
  // a quick click / tap that barely moves = Player 2 sends the Keeper there (co-op only)
  let cid = -1, lx = 0, sx = 0, sy = 0, st = 0, moved = 0;
  addEventListener('pointerdown', e => { const t = e.target as HTMLElement; if (t.closest('#stick,#btns,#hudbtns,#dlg,#journal,#tx,#credits,#boss')) return; cid = e.pointerId; lx = sx = e.clientX; sy = e.clientY; st = performance.now(); moved = 0; });
  addEventListener('pointermove', e => { if (e.pointerId === cid) { const dx = e.clientX - lx; moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy)); if (!coop() || moved > 10) input.camYaw += dx * 0.006; lx = e.clientX; } });
  addEventListener('pointerup', e => { if (e.pointerId !== cid) return; cid = -1; if (coop() && !blocked() && moved < 10 && performance.now() - st < 350) p2.tap = { x: e.clientX, y: e.clientY }; });
}

export function pollAxes() {
  const c = coop(); // in co-op the arrow keys belong to Player 2
  const f2 = (window as any).__p2axes as [number, number] | undefined; // test hook
  if (f2) { p2.x = f2[0]; p2.y = f2[1]; }
  else if (c && !blocked()) { p2.x = (keys.has('ArrowRight') ? 1 : 0) - (keys.has('ArrowLeft') ? 1 : 0); p2.y = (keys.has('ArrowUp') ? 1 : 0) - (keys.has('ArrowDown') ? 1 : 0); }
  else { p2.x = 0; p2.y = 0; }
  const forced = (window as any).__axes as [number, number] | undefined; // test hook
  if (forced) { input.x = forced[0]; input.y = forced[1]; return; }
  let x = 0, y = 0;
  if (keys.has('KeyA') || (!c && keys.has('ArrowLeft'))) x -= 1;
  if (keys.has('KeyD') || (!c && keys.has('ArrowRight'))) x += 1;
  if (keys.has('KeyW') || (!c && keys.has('ArrowUp'))) y += 1;
  if (keys.has('KeyS') || (!c && keys.has('ArrowDown'))) y -= 1;
  const [tx, ty] = blocked() ? [0, 0] : (input as any)._touch();
  if (blocked()) { input.x = 0; input.y = 0; return; }
  x += tx; y += ty;
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  if (keys.has('KeyQ')) input.camYaw -= 0.04;
  if (keys.has('KeyE')) input.camYaw += 0.04;
  input.x = x; input.y = y;
}
