export interface InputState { x: number; y: number; jump: boolean; spin: boolean; decode: boolean; camYaw: number; }
export const input: InputState = { x: 0, y: 0, jump: false, spin: false, decode: false, camYaw: 0 };
const blocked = () => document.body.classList.contains('dlg') || document.body.classList.contains('journal');

const keys = new Set<string>();
export function initInput() {
  const coarse = matchMedia('(pointer:coarse)').matches || 'ontouchstart' in window || new URLSearchParams(location.search).has('touch');
  if (coarse) document.body.classList.add('touch');
  addEventListener('keydown', e => {
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(e.code)) e.preventDefault();
    if (e.repeat) return; keys.add(e.code);
    if (blocked()) return;
    if (e.code === 'Space') input.jump = true;
    if (e.code === 'ShiftLeft' || e.code === 'ShiftRight' || e.code === 'KeyJ') input.spin = true;
    if (e.code === 'KeyF' || e.code === 'KeyK') input.decode = true;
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
  stick.addEventListener('pointerdown', e => { sid = e.pointerId; stick.setPointerCapture(sid); setStick(e); });
  stick.addEventListener('pointermove', e => { if (e.pointerId === sid) setStick(e); });
  const end = (e: PointerEvent) => { if (e.pointerId === sid) { sid = -1; tx = ty = 0; knob.style.transform = ''; } };
  stick.addEventListener('pointerup', end); stick.addEventListener('pointercancel', end);
  (input as any)._touch = () => [tx, ty];

  const press = (id: string, k: 'jump' | 'spin' | 'decode') => document.getElementById(id)!.addEventListener('pointerdown', e => { e.preventDefault(); input[k] = true; });
  press('bJump', 'jump'); press('bSpin', 'spin'); press('bDecode', 'decode');

  // camera drag (mouse or touch, anywhere not on controls)
  let cid = -1, lx = 0;
  addEventListener('pointerdown', e => { const t = e.target as HTMLElement; if (t.closest('#stick,#btns,#hudbtns,#dlg,#journal,#tx')) return; cid = e.pointerId; lx = e.clientX; });
  addEventListener('pointermove', e => { if (e.pointerId === cid) { input.camYaw += (e.clientX - lx) * 0.006; lx = e.clientX; } });
  addEventListener('pointerup', e => { if (e.pointerId === cid) cid = -1; });
}

export function pollAxes() {
  const forced = (window as any).__axes as [number, number] | undefined; // test hook
  if (forced) { input.x = forced[0]; input.y = forced[1]; return; }
  let x = 0, y = 0;
  if (keys.has('KeyA') || keys.has('ArrowLeft')) x -= 1;
  if (keys.has('KeyD') || keys.has('ArrowRight')) x += 1;
  if (keys.has('KeyW') || keys.has('ArrowUp')) y += 1;
  if (keys.has('KeyS') || keys.has('ArrowDown')) y -= 1;
  const [tx, ty] = blocked() ? [0, 0] : (input as any)._touch();
  if (blocked()) { input.x = 0; input.y = 0; return; }
  x += tx; y += ty;
  const m = Math.hypot(x, y); if (m > 1) { x /= m; y /= m; }
  if (keys.has('KeyQ')) input.camYaw -= 0.04;
  if (keys.has('KeyE')) input.camYaw += 0.04;
  input.x = x; input.y = y;
}
