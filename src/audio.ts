import { save, persist } from './save';
let ctx: AudioContext | null = null; let master: GainNode | null = null; let primed = false; let lastErr = '';
/**
 * Create / resume the AudioContext. Must run inside a user gesture on iOS (touchend / click / keydown count;
 * older iOS ignores touchstart-only gestures), so it is wired to several gesture events and is idempotent.
 * iOS also leaves the context 'suspended' or 'interrupted' after backgrounding, a call, or Siri: any later
 * gesture or returning to the tab resumes it.
 */
export function unlockAudio() {
  try {
    if (!ctx) {
      const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return;
      // iOS 17+: an 'ambient' session mixes with the user's music and follows the silent switch
      const as = (navigator as any).audioSession; if (as && as.type !== 'ambient') { try { as.type = 'ambient'; } catch { /* read-only */ } }
      ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.3; master.connect(ctx.destination);
    }
    if (ctx.state !== 'running') ctx.resume().then(() => { lastErr = ''; }, e => { lastErr = String(e?.message || e); });
    if (!primed) { // a one-sample silent buffer started inside the gesture fully unlocks output on older iOS
      primed = true; const b = ctx.createBuffer(1, 1, 22050), s = ctx.createBufferSource(); s.buffer = b; s.connect(ctx.destination); s.start(0);
    }
  } catch { /* audio is optional */ }
}
export const audioState = () => ctx ? ctx.state : 'none';
/** for the music sequencer: the shared context and master bus (null until the first gesture) */
export const audioBus = () => (ctx && master ? { ctx, master } : null);
/** test / diagnostics: last resume() failure (e.g. no output device) */
export const audioError = () => lastErr;
/** wire gesture + lifecycle events (call once) */
export function initAudioLifecycle() {
  const g = () => unlockAudio();
  for (const ev of ['pointerdown', 'pointerup', 'touchend', 'click', 'keydown']) addEventListener(ev, g, { passive: true, capture: true });
  document.addEventListener('visibilitychange', () => {
    if (!ctx) return;
    if (document.hidden) ctx.suspend().catch(() => {}); // save battery in the background
    else if (ctx.state !== 'running') ctx.resume().catch(() => {}); // may need the next tap on iOS, handled by g()
  });
  addEventListener('pageshow', () => { if (ctx && ctx.state !== 'running') ctx.resume().catch(() => {}); });
}
export const isMuted = () => save.muted;
export function toggleMute() { save.muted = !save.muted; persist(); return save.muted; }
function tone(type: OscillatorType, f0: number, f1: number, dur: number, vol: number, delay = 0) {
  if (!ctx || !master) return; const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type;
  o.frequency.setValueAtTime(f0, t); o.frequency.exponentialRampToValueAtTime(Math.max(20, f1), t + dur);
  g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(master); o.start(t); o.stop(t + dur + 0.02);
}
function noise(dur: number, vol: number, f0: number, f1: number) {
  if (!ctx || !master) return; const t = ctx.currentTime;
  const len = Math.floor(ctx.sampleRate * dur), buf = ctx.createBuffer(1, len, ctx.sampleRate), d = buf.getChannelData(0);
  for (let i = 0; i < len; i++) d[i] = Math.random() * 2 - 1;
  const s = ctx.createBufferSource(); s.buffer = buf;
  const bp = ctx.createBiquadFilter(); bp.type = 'bandpass'; bp.Q.value = 3;
  bp.frequency.setValueAtTime(f0, t); bp.frequency.exponentialRampToValueAtTime(f1, t + dur);
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(bp); bp.connect(g); g.connect(master); s.start(t);
}
export type Sfx = 'jump' | 'spin' | 'collect' | 'launch' | 'hit' | 'purge' | 'hack' | 'restore' | 'key' | 'portal' | 'decode' | 'burn' | 'tx' | 'learn' | 'blip' | 'shield';
export function sfx(n: Sfx) {
  if (save.muted || !ctx || ctx.state !== 'running') return;
  switch (n) {
    case 'jump': tone('square', 260, 620, 0.16, 0.12); break;
    case 'spin': noise(0.28, 0.5, 600, 2400); break;
    case 'collect': tone('triangle', 880, 880, 0.09, 0.2); tone('triangle', 1320, 1320, 0.14, 0.2, 0.08); break;
    case 'launch': tone('sawtooth', 180, 900, 0.35, 0.12); break;
    case 'hit': tone('sawtooth', 300, 60, 0.25, 0.2); break;
    case 'purge': noise(0.3, 0.4, 3000, 300); tone('square', 600, 100, 0.2, 0.1); break;
    case 'hack': tone('square', 500, 500, 0.06, 0.15); tone('square', 750, 750, 0.06, 0.15, 0.07); break;
    case 'restore': [523, 659, 784, 1047].forEach((f, i) => tone('triangle', f, f, 0.3, 0.2, i * 0.12)); break;
    case 'key': [659, 784, 988, 1319].forEach((f, i) => tone('triangle', f, f, 0.35, 0.22, i * 0.1)); break;
    case 'decode': tone('sine', 1400, 180, 0.6, 0.18); tone('triangle', 330, 1320, 0.4, 0.12, 0.05); noise(0.4, 0.15, 5000, 800); break;
    case 'burn': noise(0.35, 0.5, 900, 200); tone('sawtooth', 220, 70, 0.3, 0.15); break;
    case 'tx': [1200, 900, 1500].forEach((f, i) => tone('square', f, f, 0.04, 0.06, i * 0.06)); break;
    case 'learn': [392, 523, 659, 784, 1047, 1319].forEach((f, i) => tone('triangle', f, f, 0.4, 0.18, i * 0.09)); break;
    case 'blip': tone('square', 700, 700, 0.025, 0.04); break;
    case 'shield': tone('square', 160, 120, 0.18, 0.15); break;
    case 'portal': tone('sine', 220, 1100, 0.5, 0.2); break;
  }
}
/** M16: a bell-like wind-chime note (fundamental + soft overtones), for the Summerland chime stones, ring dash and the fifth rune */
export function chime(f: number, vol = 0.16) { if (save.muted || !ctx || ctx.state !== 'running') return; tone('sine', f, f, 1.2, vol); tone('triangle', f * 2, f * 2, 0.6, vol * 0.35); tone('sine', f * 3.01, f * 3.01, 0.35, vol * 0.15); }
