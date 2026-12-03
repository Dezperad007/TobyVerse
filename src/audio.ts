import { save, persist } from './save';
let ctx: AudioContext | null = null; let master: GainNode | null = null;
export function unlockAudio() {
  if (!ctx) {
    const AC = window.AudioContext || (window as any).webkitAudioContext; if (!AC) return;
    ctx = new AC(); master = ctx.createGain(); master.gain.value = 0.3; master.connect(ctx.destination);
  }
  if (ctx.state === 'suspended') ctx.resume();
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
  if (save.muted || !ctx) return;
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
