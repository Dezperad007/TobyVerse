import { audioBus } from './audio';
import { save } from './save';
// Original synthesized music, one theme per world: a lookahead Web Audio sequencer (no samples, no files).
// Each theme = key + mode + tempo + an 8-bar chord loop + an instrument mix; the melody is drawn from a seeded RNG per bar,
// so it varies but always loops musically. Boss fights raise intensity (drums + faster arps). Follows the game's mute.
type Inst = { pad: number; arp: number; bass: number; bell: number; perc: number; lead: number };
interface Theme { bpm: number; root: number; mode: number[]; prog: number[]; mix: Inst; arp: number[]; wave: OscillatorType; bright: number; swing?: number }
const ION = [0, 2, 4, 5, 7, 9, 11], LYD = [0, 2, 4, 6, 7, 9, 11], DOR = [0, 2, 3, 5, 7, 9, 10], PHR = [0, 1, 3, 5, 7, 8, 10], AEO = [0, 2, 3, 5, 7, 8, 10], MIX = [0, 2, 4, 5, 7, 9, 10], PEN = [0, 2, 4, 7, 9, 12, 14]; /* PEN: major pentatonic spread over 7 degrees */
const THEMES: Record<string, Theme> = {
  hub:        { bpm: 72, root: 50, mode: ION, prog: [0, 4, 5, 3, 0, 4, 3, 4], mix: { pad: 0.5, arp: 0.25, bass: 0.35, bell: 0.4, perc: 0, lead: 0.2 }, arp: [0, 2, 4, 2], wave: 'triangle', bright: 1800 },
  pond:       { bpm: 84, root: 53, mode: LYD, prog: [0, 1, 0, 5, 3, 1, 4, 4], mix: { pad: 0.4, arp: 0.45, bass: 0.4, bell: 0.25, perc: 0.15, lead: 0.3 }, arp: [0, 4, 2, 4, 1, 4, 2, 4], wave: 'triangle', bright: 2400, swing: 0.08 },
  sporegrove: { bpm: 76, root: 57, mode: DOR, prog: [0, 3, 0, 6, 5, 3, 6, 4], mix: { pad: 0.55, arp: 0.3, bass: 0.35, bell: 0.45, perc: 0.1, lead: 0.2 }, arp: [0, 2, 4, 6, 4, 2], wave: 'sine', bright: 1500 },
  emberreach: { bpm: 100, root: 52, mode: PHR, prog: [0, 1, 0, 6, 5, 6, 1, 0], mix: { pad: 0.35, arp: 0.4, bass: 0.55, bell: 0.15, perc: 0.35, lead: 0.3 }, arp: [0, 0, 4, 0, 2, 0, 4, 6], wave: 'square', bright: 1300 },
  rift:       { bpm: 66, root: 48, mode: AEO, prog: [0, 5, 1, 5, 0, 6, 1, 4], mix: { pad: 0.6, arp: 0.2, bass: 0.4, bell: 0.35, perc: 0.05, lead: 0.15 }, arp: [0, 1, 4, 1], wave: 'sawtooth', bright: 900 },
  beyond:     { bpm: 70, root: 58, mode: MIX, prog: [0, 6, 3, 0, 4, 6, 3, 4], mix: { pad: 0.55, arp: 0.3, bass: 0.4, bell: 0.4, perc: 0.1, lead: 0.3 }, arp: [0, 2, 4, 7, 4, 2], wave: 'triangle', bright: 2000 },
  waystone:   { bpm: 80, root: 50, mode: MIX, prog: [0, 3, 6, 4, 0, 3, 4, 4], mix: { pad: 0.45, arp: 0.35, bass: 0.45, bell: 0.35, perc: 0.2, lead: 0.25 }, arp: [0, 4, 7, 4, 2, 4], wave: 'triangle', bright: 1700 },
  mossmere:   { bpm: 64, root: 55, mode: DOR, prog: [0, 6, 3, 4, 0, 6, 5, 4], mix: { pad: 0.6, arp: 0.25, bass: 0.3, bell: 0.5, perc: 0.05, lead: 0.15 }, arp: [0, 2, 4, 6], wave: 'sine', bright: 1300 },
  meadow:     { bpm: 96, root: 60, mode: LYD, prog: [0, 1, 4, 3, 0, 1, 5, 4], mix: { pad: 0.35, arp: 0.5, bass: 0.35, bell: 0.3, perc: 0.2, lead: 0.35 }, arp: [0, 2, 4, 7, 4, 2, 1, 4], wave: 'triangle', bright: 2800, swing: 0.1 },
  reeds:      { bpm: 72, root: 52, mode: PEN, prog: [0, 3, 0, 4, 2, 3, 4, 0], mix: { pad: 0.4, arp: 0.2, bass: 0.35, bell: 0.55, perc: 0.25, lead: 0.3 }, arp: [0, 2, 4, 2], wave: 'sine', bright: 1500 },
  drift:      { bpm: 70, root: 53, mode: AEO, prog: [0, 5, 2, 6, 0, 3, 5, 4], mix: { pad: 0.55, arp: 0.35, bass: 0.35, bell: 0.45, perc: 0.08, lead: 0.25 }, arp: [0, 4, 2, 4, 7, 4], wave: 'sine', bright: 1900 },
  frostveil:  { bpm: 68, root: 57, mode: LYD, prog: [0, 4, 1, 5, 0, 3, 1, 4], mix: { pad: 0.6, arp: 0.35, bass: 0.25, bell: 0.55, perc: 0.05, lead: 0.2 }, arp: [0, 4, 7, 11, 7, 4], wave: 'sine', bright: 2600 },
  sunfield:   { bpm: 92, root: 55, mode: MIX, prog: [0, 6, 0, 3, 4, 6, 3, 0], mix: { pad: 0.35, arp: 0.45, bass: 0.45, bell: 0.3, perc: 0.3, lead: 0.35 }, arp: [0, 2, 4, 7, 9, 7, 4, 2], wave: 'triangle', bright: 2600, swing: 0.06 },
  vault:      { bpm: 60, root: 50, mode: DOR, prog: [0, 0, 3, 3, 6, 6, 4, 4], mix: { pad: 0.6, arp: 0.15, bass: 0.4, bell: 0.5, perc: 0.15, lead: 0.15 }, arp: [0, 4, 0, 6], wave: 'sine', bright: 1200 },
  echoes:     { bpm: 90, root: 50, mode: DOR, prog: [0, 0, 5, 5, 3, 3, 4, 4], mix: { pad: 0.4, arp: 0.3, bass: 0.5, bell: 0.55, perc: 0.35, lead: 0.2 }, arp: [0, 7, 0, 7, 3, 7], wave: 'triangle', bright: 1800 },
  epoch:      { bpm: 64, root: 52, mode: ION, prog: [0, 4, 5, 3, 0, 4, 3, 4], mix: { pad: 0.6, arp: 0.3, bass: 0.3, bell: 0.5, perc: 0.08, lead: 0.3 }, arp: [0, 4, 7, 9, 7, 4], wave: 'sine', bright: 2200 },
  current:    { bpm: 84, root: 54, mode: LYD, prog: [0, 1, 4, 0, 5, 1, 3, 4], mix: { pad: 0.45, arp: 0.5, bass: 0.35, bell: 0.35, perc: 0.2, lead: 0.3 }, arp: [0, 2, 4, 6, 7, 6, 4, 2], wave: 'sine', bright: 2800, swing: 0.04 },
  nebula:     { bpm: 58, root: 49, mode: AEO, prog: [0, 5, 3, 6, 0, 2, 5, 4], mix: { pad: 0.7, arp: 0.25, bass: 0.25, bell: 0.6, perc: 0.04, lead: 0.2 }, arp: [0, 7, 12, 7, 3, 7], wave: 'sine', bright: 1600 },
  deeds:      { bpm: 78, root: 53, mode: MIX, prog: [0, 3, 4, 0, 5, 3, 6, 4], mix: { pad: 0.5, arp: 0.4, bass: 0.35, bell: 0.45, perc: 0.18, lead: 0.3 }, arp: [0, 4, 7, 12, 7, 4], wave: 'triangle', bright: 2200 },
  continent:  { bpm: 72, root: 55, mode: ION, prog: [0, 4, 5, 3, 0, 4, 1, 4], mix: { pad: 0.6, arp: 0.35, bass: 0.35, bell: 0.5, perc: 0.12, lead: 0.35 }, arp: [0, 4, 7, 9, 12, 9, 7, 4], wave: 'sine', bright: 2600 },
  toll:       { bpm: 104, root: 49, mode: PHR, prog: [0, 1, 6, 0, 5, 1, 6, 4], mix: { pad: 0.3, arp: 0.45, bass: 0.55, bell: 0.15, perc: 0.4, lead: 0.25 }, arp: [0, 0, 3, 0, 6, 0, 3, 1], wave: 'square', bright: 1400 },
  root:       { bpm: 76, root: 52, mode: AEO, prog: [0, 3, 5, 4, 0, 6, 3, 4], mix: { pad: 0.5, arp: 0.3, bass: 0.45, bell: 0.4, perc: 0.2, lead: 0.3 }, arp: [0, 2, 4, 2, 6, 4], wave: 'triangle', bright: 1700 },
};
const hz = (m: number) => 440 * Math.pow(2, (m - 69) / 12);
const rng = (seed: number) => () => { seed = (seed * 1664525 + 1013904223) >>> 0; return seed / 4294967296; };
let bus: GainNode | null = null, theme: Theme | null = null, themeId = '', step = 0, nextT = 0, timer = 0, intensity = 0, noiseBuf: AudioBuffer | null = null, filt: BiquadFilterNode | null = null;
const LEVEL = 0.55; let fading = false;
function ensure() {
  const a = audioBus(); if (!a) return null;
  if (!bus) { filt = a.ctx.createBiquadFilter(); filt.type = 'lowpass'; filt.frequency.value = 2000; bus = a.ctx.createGain(); bus.gain.value = 0; bus.connect(filt); filt.connect(a.master);
    const n = a.ctx.sampleRate * 0.5; noiseBuf = a.ctx.createBuffer(1, n, a.ctx.sampleRate); const d = noiseBuf.getChannelData(0); for (let i = 0; i < n; i++) d[i] = Math.random() * 2 - 1; }
  return a;
}
function note(ctx: AudioContext, t: number, f: number, dur: number, vol: number, type: OscillatorType, atk = 0.01, det = 0) {
  if (vol <= 0) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.type = type; o.frequency.value = f; o.detune.value = det;
  g.gain.setValueAtTime(0.0001, t); g.gain.linearRampToValueAtTime(vol, t + atk); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(g); g.connect(bus!); o.start(t); o.stop(t + dur + 0.05);
}
function hat(ctx: AudioContext, t: number, vol: number, f = 7000, dur = 0.05) {
  if (vol <= 0 || !noiseBuf) return; const s = ctx.createBufferSource(); s.buffer = noiseBuf; const hp = ctx.createBiquadFilter(); hp.type = 'highpass'; hp.frequency.value = f;
  const g = ctx.createGain(); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur); s.connect(hp); hp.connect(g); g.connect(bus!); s.start(t, Math.random() * 0.4); s.stop(t + dur + 0.02);
}
function kick(ctx: AudioContext, t: number, vol: number) { if (vol <= 0) return; const o = ctx.createOscillator(), g = ctx.createGain(); o.frequency.setValueAtTime(120, t); o.frequency.exponentialRampToValueAtTime(42, t + 0.18); g.gain.setValueAtTime(vol, t); g.gain.exponentialRampToValueAtTime(0.0001, t + 0.22); o.connect(g); g.connect(bus!); o.start(t); o.stop(t + 0.25); }
/** degree in the theme's mode -> midi */
const deg = (th: Theme, d: number, oct = 0) => th.root + th.mode[((d % 7) + 7) % 7] + 12 * (Math.floor(d / 7) + oct);
function schedule() {
  const a = ensure(); if (!a || !theme || !bus) return; const { ctx } = a;
  if (ctx.state !== 'running') { nextT = 0; return; }
  if (nextT < ctx.currentTime) nextT = ctx.currentTime + 0.06;
  const th = theme, s16 = 60 / th.bpm / 4, I = intensity;
  while (nextT < ctx.currentTime + 0.3) {
    const st = step, bar = Math.floor(st / 16) % th.prog.length, pos = st % 16, t = nextT + (pos % 2 ? (th.swing ?? 0) * s16 : 0), ch = th.prog[bar], mx = th.mix;
    const R = rng(bar * 977 + (themeId.length * 131)); // same 8-bar loop every pass
    if (pos === 0) { for (const k of [0, 2, 4]) note(ctx, t, hz(deg(th, ch + k, -1)), s16 * 16 * 1.05, 0.05 * mx.pad, th.wave === 'square' ? 'triangle' : th.wave, s16 * 4, k * 4 - 4);
      note(ctx, t, hz(deg(th, ch, -1)), s16 * 16, 0.035 * mx.pad, 'sine', s16 * 6, 7); }
    if (pos % 8 === 0) note(ctx, t, hz(deg(th, ch, -2)), s16 * 7, 0.16 * mx.bass, 'sine', 0.02);
    if (I > 0 && pos % 4 === 2) note(ctx, t, hz(deg(th, ch, -2)), s16 * 1.5, 0.12 * mx.bass, 'sine', 0.01);
    const arpEvery = I > 0 ? 1 : 2; if (pos % arpEvery === 0) { const k = th.arp[(pos / arpEvery) % th.arp.length]; note(ctx, t, hz(deg(th, ch + k, 0)), s16 * 1.6, 0.045 * mx.arp, th.wave, 0.005); }
    if (pos === 6 || pos === 14) { if (R() < 0.6) note(ctx, t, hz(deg(th, ch + [0, 2, 4, 7][Math.floor(R() * 4)], 1)), s16 * 10, 0.05 * mx.bell, 'sine', 0.003); }
    if (pos % 4 === 0 && R() < 0.55) { const d = ch + [0, 1, 2, 4, 5][Math.floor(R() * 5)]; note(ctx, t, hz(deg(th, d, 1)), s16 * (R() < 0.5 ? 3 : 6), 0.04 * mx.lead, 'triangle', 0.02, 3); }
    const pc = mx.perc + I * 0.5; if (pc > 0) { if (pos % 2 === 0) hat(ctx, t, 0.03 * pc * (pos % 4 === 0 ? 1 : 0.6)); if (I > 0 && pos % 8 === 0) kick(ctx, t, 0.22 * pc); if (I > 0 && pos % 8 === 4) hat(ctx, t, 0.08 * pc, 1800, 0.12); }
    step++; nextT += s16;
  }
}
function gainTo(v: number, sec: number) { const a = audioBus(); if (!a || !bus) return; const t = a.ctx.currentTime; bus.gain.cancelScheduledValues(t); bus.gain.setValueAtTime(bus.gain.value, t); bus.gain.linearRampToValueAtTime(v, t + sec); }
/** switch to a world's theme (crossfades); unknown ids fall back to the hub theme */
export function musicWorld(id: string) {
  const want = THEMES[id] ? id : 'hub'; if (want === themeId && theme) return;
  const swap = () => { theme = THEMES[want]; themeId = want; step = 0; nextT = 0; if (filt) filt.frequency.value = theme.bright; gainTo(save.muted || ducked ? 0 : LEVEL, 1.5); };
  if (theme && bus) { fading = true; gainTo(0, 0.6); setTimeout(() => { fading = false; swap(); }, 650); } else swap();
  if (!timer) timer = window.setInterval(() => { ensure(); if (bus && theme && !fading) { const target = save.muted || ducked ? 0 : LEVEL; if (Math.abs(bus.gain.value - target) > 0.02) gainTo(target, save.muted || ducked ? 0.2 : 0.8); } schedule(); }, 100);
}
/* NB49: while an unmuted video cutscene plays its own soundtrack, the procedural BGM is ducked smoothly to silence
   (and kept silent by the level keeper above) so the two scores never clash; restored when the cutscene ends or is skipped. */
let ducked = false;
export function musicDuck(on: boolean) {
  if (ducked === on) return;
  ducked = on;
  if (bus && !fading) gainTo(save.muted || ducked ? 0 : LEVEL, on ? 0.3 : 1.0);
}
export const musicDucked = () => ducked;
/** 0 = explore, 1 = boss fight */
export function musicIntensity(v: number) { intensity = v; }
export const musicState = () => ({ theme: themeId, step, intensity, level: bus ? +bus.gain.value.toFixed(3) : -1 });
