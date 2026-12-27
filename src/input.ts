import { getControlPrefs, setControlPref } from './controls';

export interface InputState {
  x: number;
  y: number;
  jump: boolean;
  spin: boolean;
  pound: boolean;
  decode: boolean;
  ride: boolean;
  camYaw: number;
  camPitch: number;
  camZoom: number;
  camRecenter: boolean;
}

export const input: InputState = {
  x: 0,
  y: 0,
  jump: false,
  spin: false,
  pound: false,
  decode: false,
  ride: false,
  camYaw: 0,
  camPitch: 0,
  camZoom: 0,
  camRecenter: false,
};

/** Player 2 (Keeper co-op): arrow keys + Enter / Numpad0 / '/', or a click / tap on the world. */
export const p2 = { x: 0, y: 0, act: false, tap: null as null | { x: number; y: number }, toggle: false, cycle: false };

const coop = () => document.body.classList.contains('coop');
const modalScrollable = () =>
  document.body.classList.contains('journal') ||
  document.body.classList.contains('acct') ||
  document.body.classList.contains('startmenu') ||
  document.body.classList.contains('menuopen') ||
  !!document.querySelector('#obs.show, #mboard.show, #sboard.show');

const blocked = () =>
  document.body.classList.contains('dlg') ||
  document.body.classList.contains('journal') ||
  document.body.classList.contains('acct') ||
  document.body.classList.contains('startmenu') ||
  document.body.classList.contains('photo') ||
  document.body.classList.contains('menuopen') ||
  document.body.classList.contains('sharing') ||
  !!document.querySelector('#obs.show, #mboard.show, #sboard.show');

const keys = new Set<string>();
let bJumpHeld = false;
let plockExitAt = -9999;
let dragCid = -1;
let dragBtn = -1;
let rmbHeld = false;
let plockRmbHeld = false;
let plockRmbDownAt = 0;

const canvasEl = () => document.getElementById('c') as HTMLCanvasElement | null;

export const isPointerLocked = () => {
  const c = canvasEl();
  return !!c && document.pointerLockElement === c;
};

export function wasPointerLockJustExited(): boolean {
  return performance.now() - plockExitAt < 180;
}

export function enterPointerLock() {
  const c = canvasEl();
  if (!c || blocked() || document.body.classList.contains('touch')) return;
  if (document.pointerLockElement === c) return;
  try {
    const res = c.requestPointerLock?.() as unknown as Promise<void> | undefined;
    if (res && typeof (res as Promise<void>).catch === 'function') (res as Promise<void>).catch(() => { /* user or browser declined */ });
  } catch { /* unsupported */ }
}

export function exitPointerLock() {
  if (!document.pointerLockElement) return;
  try { document.exitPointerLock?.(); } catch { /* ignore */ }
}

export function syncPointerLock(paused: boolean) {
  if ((paused || blocked()) && isPointerLocked()) exitPointerLock();
}

export function clearHeldInputs() {
  keys.clear();
  bJumpHeld = false;
  dragCid = -1;
  dragBtn = -1;
  rmbHeld = false;
  plockRmbHeld = false;
}

/** M3: jump held down (Space or the touch Jump button): the Fledgling glides while it is held */
export const jumpHeld = () => !blocked() && (keys.has('Space') || bJumpHeld || !!(window as any).__jumpHeld);

const SCROLL_KEYS = new Set(['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'PageUp', 'PageDown', 'Home']);

export function initInput() {
  const coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || new URLSearchParams(location.search).has('touch');
  if (coarse) document.body.classList.add('touch');

  addEventListener('keydown', e => {
    const tg = e.target as HTMLElement | null;
    if (tg && (tg.tagName === 'INPUT' || tg.tagName === 'TEXTAREA' || tg.tagName === 'SELECT' || tg.isContentEditable)) return;
    if (document.body.classList.contains('acct') || document.body.classList.contains('startmenu')) return;
    if (!modalScrollable() && SCROLL_KEYS.has(e.code)) e.preventDefault();
    if (e.repeat) return;
    keys.add(e.code);
    if (blocked()) return;

    if (e.code === 'Space') input.jump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ' || e.code === 'KeyX') input.spin = true;
    if (e.code === 'ControlLeft' || e.code === 'ControlRight') input.pound = true;
    if (e.code === 'KeyF' || e.code === 'KeyK' || (!coop() && (e.code === 'Enter' || e.code === 'NumpadEnter'))) input.decode = true;
    if (e.code === 'KeyR') input.ride = true;
    if (e.code === 'KeyZ' || e.code === 'Home') input.camRecenter = true;
    if (e.code === 'Backquote' && !document.body.classList.contains('touch')) {
      const next = !getControlPrefs().pointerLock;
      setControlPref('pointerLock', next);
      if (next) enterPointerLock();
      else exitPointerLock();
    }
    if (e.code === 'KeyO') p2.toggle = true; // O = Keeper co-op (P is the hub key)
    if (e.code === 'KeyC') p2.cycle = true;
    if (coop() && (e.code === 'Enter' || e.code === 'NumpadEnter' || e.code === 'Numpad0' || e.code === 'Slash')) p2.act = true;
  });

  addEventListener('keyup', e => keys.delete(e.code));

  // Stuck-key & drag protection whenever window loses focus or tab hides
  const resetOnBlur = () => {
    clearHeldInputs();
    if (isPointerLocked()) exitPointerLock();
  };
  addEventListener('blur', resetOnBlur);
  addEventListener('pagehide', resetOnBlur);
  document.addEventListener('visibilitychange', () => {
    if (document.hidden) resetOnBlur();
  });

  // Pointer Lock state sync
  document.addEventListener('pointerlockchange', () => {
    const locked = isPointerLocked();
    if (!locked) {
      plockExitAt = performance.now();
      dragCid = -1;
      dragBtn = -1;
      rmbHeld = false;
      plockRmbHeld = false;
    }
    document.body.classList.toggle('plock', locked);
  });

  // touch joystick: floats to wherever the left thumb lands (left half, below the top strip); a faint ring marks the default spot
  const zone = document.getElementById('stickZone')!, stick = document.getElementById('stick')!, knob = document.getElementById('knob')!, hint = document.getElementById('stickHint')!;
  let sid = -1, tx = 0, ty = 0, R = 40, cx0 = 0, cy0 = 0, t0 = 0, mv0 = 0, sx0 = 0, sy0 = 0;
  const setStick = (e: PointerEvent) => {
    let dx = e.clientX - cx0, dy = e.clientY - cy0;
    const d = Math.hypot(dx, dy); if (d > R) { dx *= R / d; dy *= R / d; }
    mv0 = Math.max(mv0, Math.hypot(e.clientX - sx0, e.clientY - sy0));
    knob.style.transform = `translate(${dx}px,${dy}px)`;
    tx = dx / R; ty = -dy / R;
  };
  const showStick = (on: boolean) => { stick.classList.toggle('live', on); hint.classList.toggle('hide', on); };
  const release = () => { sid = -1; tx = ty = 0; knob.style.transform = ''; showStick(false); };
  zone.addEventListener('pointerdown', e => {
    if (sid !== -1) return; e.preventDefault(); sid = e.pointerId; try { zone.setPointerCapture(sid); } catch { /* pointer already gone (iOS edge swipe) */ }
    const z = zone.getBoundingClientRect(), w = stick.offsetWidth || 112, m = w / 2 + 6;
    R = Math.max(30, w * 0.36);
    cx0 = Math.min(Math.max(e.clientX, z.left + m), z.right - m); cy0 = Math.min(Math.max(e.clientY, z.top + m), z.bottom - m);
    stick.style.left = (cx0 - w / 2) + 'px'; stick.style.top = (cy0 - w / 2) + 'px'; stick.style.bottom = 'auto';
    sx0 = e.clientX; sy0 = e.clientY; t0 = performance.now(); mv0 = 0; showStick(true); setStick(e);
  });
  zone.addEventListener('pointermove', e => { if (e.pointerId === sid) setStick(e); });
  const end = (e: PointerEvent) => {
    if (e.pointerId !== sid) return;
    if (e.type === 'pointerup' && coop() && !blocked() && mv0 < 10 && performance.now() - t0 < 350) p2.tap = { x: e.clientX, y: e.clientY }; // co-op: a quick tap on the world sends the Keeper
    release();
  };
  zone.addEventListener('pointerup', end); zone.addEventListener('pointercancel', end); zone.addEventListener('lostpointercapture', end);
  addEventListener('blur', release); document.addEventListener('visibilitychange', () => { if (document.hidden) release(); });
  (input as any)._touch = () => [tx, ty];
  (input as any)._release = () => { release(); bJumpHeld = false; dragCid = -1; dragBtn = -1; rmbHeld = false; plockRmbHeld = false; };

  const press = (id: string, k: 'jump' | 'spin' | 'decode' | 'ride') => { const el = document.getElementById(id)!; el.addEventListener('pointerdown', e => { e.preventDefault(); input[k] = true; el.classList.add('down'); try { navigator.vibrate?.(8); } catch { /* no haptics */ } }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) el.addEventListener(ev, () => el.classList.remove('down')); };
  { const bj = document.getElementById('bJump')!; bj.addEventListener('pointerdown', () => { bJumpHeld = true; }); for (const ev of ['pointerup', 'pointercancel', 'pointerleave', 'lostpointercapture']) bj.addEventListener(ev, () => { bJumpHeld = false; }); addEventListener('blur', () => { bJumpHeld = false; });
    /* M8c: an iOS edge swipe can swallow the button's pointerup; any finger-free moment, hidden page or page hide clears the glide hold */
    const clr = () => { bJumpHeld = false; }; document.addEventListener('touchend', e => { if (!e.touches.length || !Array.from({ length: e.touches.length }, (_, k) => e.touches[k]).some(t => t.target === bj)) clr(); }, { passive: true }); document.addEventListener('touchcancel', clr, { passive: true });
    document.addEventListener('visibilitychange', () => { if (document.hidden) clr(); }); addEventListener('pagehide', clr); }
  press('bJump', 'jump'); press('bSpin', 'spin'); press('bDecode', 'decode'); press('bRide', 'ride');

  // Camera drag (left or right mouse button, or touch anywhere off UI) + Middle-Click recenter + Pointer-Lock Free-Look
  let lx = 0, ly = 0, sx = 0, sy = 0, st = 0, moved = 0;
  const UI = '#stickZone,#stick,#btns,#hudbtns,#menuSheet,#menuScrim,#pcHint,#dlg,#journal,#acct,#tx,#credits,#boss,#startMenu,#cutUI,#mcUI,#obs,#mboard,#sboard,button,a,input,textarea,select,label,[role=dialog]';

  addEventListener('pointerdown', e => {
    const t = e.target as HTMLElement | null;
    if (isPointerLocked()) {
      if (blocked()) return;
      if (e.button === 0) input.spin = true;
      else if (e.button === 2) { plockRmbHeld = true; plockRmbDownAt = performance.now(); }
      else if (e.button === 1) { e.preventDefault(); input.camRecenter = true; }
      return;
    }
    if (!t || t.closest(UI)) return;
    if (e.pointerType === 'mouse' && e.button === 1) {
      if (!blocked()) { e.preventDefault(); input.camRecenter = true; }
      return;
    }
    if (e.pointerType === 'mouse' && e.button !== 0 && e.button !== 2) return;
    if (e.pointerType === 'mouse' && e.button === 0 && getControlPrefs().pointerLock && !blocked() && t.tagName === 'CANVAS') {
      enterPointerLock();
      return;
    }
    // NB62: Right-click hold (2-finger click & hold on trackpad) moves forward and steers camera
    if (e.pointerType === 'mouse' && e.button === 2 && !blocked()) rmbHeld = true;
    dragCid = e.pointerId;
    dragBtn = e.pointerType === 'mouse' ? e.button : -1;
    lx = sx = e.clientX;
    ly = sy = e.clientY;
    st = performance.now();
    moved = 0;
  });

  addEventListener('pointermove', e => {
    if (isPointerLocked()) {
      if (blocked()) return;
      const p = getControlPrefs();
      const mx = Math.max(-180, Math.min(180, e.movementX || 0));
      const my = Math.max(-180, Math.min(180, e.movementY || 0));
      const ySign = p.invertY ? -1 : 1;
      input.camYaw += mx * 0.0042 * p.sensitivity;
      input.camPitch += my * 0.0036 * p.sensitivity * ySign;
      return;
    }
    if (rmbHeld && e.pointerType === 'mouse' && (e.buttons & 2) === 0) rmbHeld = false;
    if (e.pointerId !== dragCid) return;
    const dx = e.clientX - lx, dy = e.clientY - ly;
    moved = Math.max(moved, Math.hypot(e.clientX - sx, e.clientY - sy));
    const dragThresh = coop() ? 10 : dragBtn === 0 ? 6 : 3;
    if (moved >= dragThresh && !blocked()) {
      const p = getControlPrefs();
      const ySign = p.invertY ? -1 : 1;
      input.camYaw += dx * 0.006 * p.sensitivity;
      input.camPitch += dy * 0.005 * p.sensitivity * ySign;
    }
    lx = e.clientX;
    ly = e.clientY;
  });

  const up = (e: PointerEvent) => {
    if (isPointerLocked() && e.button === 2) {
      if (e.type === 'pointerup' && plockRmbHeld && !blocked() && performance.now() - plockRmbDownAt < 180) {
        input.decode = true;
      }
      plockRmbHeld = false;
      return;
    }
    if (e.button === 2 || (e.pointerType === 'mouse' && (e.buttons & 2) === 0)) rmbHeld = false;
    if (e.pointerId !== dragCid) return;
    const btn = dragBtn;
    dragCid = -1;
    dragBtn = -1;
    if (e.type === 'pointerup' && !blocked()) {
      if (coop() && moved < 10 && performance.now() - st < 350) {
        p2.tap = { x: e.clientX, y: e.clientY };
      } else if (!coop() && btn === 0 && e.pointerType === 'mouse' && moved < 6 && performance.now() - st < 400) {
        // NB62: Quick Left-Click tap triggers Spin Attack / Air Bushido Dash (dragging >=6px orbits without spinning)
        input.spin = true;
      }
    }
  };
  addEventListener('pointerup', up);
  addEventListener('pointercancel', up);
  addEventListener('mouseup', e => { if (e.button === 2) { rmbHeld = false; plockRmbHeld = false; } });

  // Mouse wheel / trackpad zoom over the 3D canvas (normalized across pixel / line / page modes)
  addEventListener('wheel', e => {
    if ((e.target as HTMLElement)?.tagName !== 'CANVAS' || blocked()) return;
    e.preventDefault();
    const scale = e.deltaMode === 1 ? 16 : e.deltaMode === 2 ? 240 : 1;
    const dy = e.deltaY * scale;
    input.camZoom += Math.max(-0.32, Math.min(0.32, dy * 0.0012));
  }, { passive: false });

  // Prevent browser context menu and middle-click auto-scroll on the 3D canvas
  const c = canvasEl();
  c?.addEventListener('contextmenu', e => e.preventDefault());
  c?.addEventListener('auxclick', e => { if (e.button === 1) e.preventDefault(); });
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
  if (rmbHeld || (isPointerLocked() && plockRmbHeld && performance.now() - plockRmbDownAt >= 180)) y += 1;
  const [tx, ty] = blocked() ? [0, 0] : (input as any)._touch();
  if (blocked()) { input.x = 0; input.y = 0; return; }
  x += tx; y += ty;
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  const p = getControlPrefs();
  const ySign = p.invertY ? -1 : 1;
  if (keys.has('KeyQ')) input.camYaw -= 0.042 * Math.max(0.6, Math.min(1.6, p.sensitivity));
  if (keys.has('KeyE')) input.camYaw += 0.042 * Math.max(0.6, Math.min(1.6, p.sensitivity));
  if (keys.has('PageUp')) input.camPitch -= 0.025 * ySign;
  if (keys.has('PageDown')) input.camPitch += 0.025 * ySign; /* M17: pitch keys */
  if (keys.has('Minus') || keys.has('NumpadSubtract')) input.camZoom += 0.022;
  if (keys.has('Equal') || keys.has('NumpadAdd')) input.camZoom -= 0.022;
  input.x = x; input.y = y;
}
