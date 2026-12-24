/* NB43/NB45: Milestone Cutscene Engine — all 8 milestones play strictly on-demand fullscreen H.264 video
   cutscenes (zero preload on boot, zero idle draw objects), buffer-before-clock, video-locked pacing and a
   graceful final-frame fade-out. (The real-time 3D path remains as a dormant fallback mode.)
   Seen flags are stored device-locally so boot never mutates synced cloud saves. */
import * as THREE from 'three';

export type CutsceneId =
  | 'opening'
  | 'hatch'
  | 'riftAmbush'
  | 'act2'
  | 'tenthGate'
  | 'finalIntro'
  | 'finale'
  | 'epilogue';

export type CutsceneMode = 'video' | '3d';

export interface CutsceneCaption {
  at: number;
  text: string;
}

export interface CutsceneDef {
  id: CutsceneId;
  order: number;
  mode: CutsceneMode;
  kicker: string;
  title: string;
  alcoveTitle: string;
  videoSrc?: string;
  duration: number;
  captions: CutsceneCaption[];
  notes: number[];
}

export const CUTSCENE_DEFS: readonly CutsceneDef[] = [
  {
    id: 'opening',
    order: 1,
    mode: 'video',
    kicker: 'Prologue',
    title: 'The Still-Water Garden',
    alcoveTitle: 'Opening · The Still-Water Garden',
    videoSrc: '/cutscenes/opening.mp4',
    duration: 6.2,
    captions: [
      { at: 0.4, text: 'Still water remembers every ripple that ever crossed it.' },
      { at: 3.1, text: 'Beneath the lotus lanterns, Sensei waits for the spiral to turn.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'hatch',
    order: 2,
    mode: 'video',
    kicker: 'Companion Awakens',
    title: 'Hasu Hatches',
    alcoveTitle: 'Hasu Hatches',
    videoSrc: '/cutscenes/hatch.mp4',
    duration: 6.2,
    captions: [
      { at: 0.4, text: 'The jade pod parts in the quiet lantern light.' },
      { at: 3.1, text: 'A lotus-born companion steps beside Sensei.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    id: 'riftAmbush',
    order: 3,
    mode: 'video',
    kicker: 'The Glass Breaks',
    title: 'Mirror Rift & The Shadower',
    alcoveTitle: 'Mirror Rift · Shadower Reveal',
    videoSrc: '/cutscenes/riftAmbush.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'A fracture splits the stillness above the garden pond.' },
      { at: 3.4, text: 'From the far side of the glass, the Shadower watches.' },
    ],
    notes: [220.0, 261.63, 311.13, 293.66],
  },
  {
    id: 'act2',
    order: 4,
    mode: 'video',
    kicker: 'Act II Awakens',
    title: 'Door II Unseals',
    alcoveTitle: 'Act II · Door II Unseals',
    videoSrc: '/cutscenes/act2.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Three Gates answer across the water, and Door II unseals.' },
      { at: 3.4, text: 'Taboshi rests in the pond — the Lily Terrace opens ahead.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'tenthGate',
    order: 5,
    mode: 'video',
    kicker: 'The Continent Answers',
    title: 'The Tenth Gate Opens',
    alcoveTitle: 'The Tenth Gate Opens',
    videoSrc: '/cutscenes/tenthGate.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Nine Land Stones hum in unison across the Continent.' },
      { at: 3.4, text: 'The Tenth Gate awakens — the Golden Gate Court awaits beyond.' },
    ],
    notes: [329.63, 493.88, 659.25, 987.77],
  },
  {
    id: 'finalIntro',
    order: 6,
    mode: 'video',
    kicker: 'Final Trial',
    title: 'The Golden Gate Court',
    alcoveTitle: 'Final Trial · Shadower Intro',
    videoSrc: '/cutscenes/finalIntro.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'At the summit of the Golden Gate Court, the Shadower stands unmasked.' },
      { at: 3.4, text: 'Four phases of shadow against the stillness of the spiral.' },
    ],
    notes: [196.0, 233.08, 293.66, 392.0],
  },
  {
    id: 'finale',
    order: 7,
    mode: 'video',
    kicker: 'The Spiral Complete',
    title: 'Rune IV · The Golden Gate Court',
    alcoveTitle: 'Finale · Rune IV & The Spiral',
    videoSrc: '/cutscenes/finale.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Stardust rings the Golden Gate Court as the final rune ignites.' },
      { at: 3.4, text: 'Every Gate across the Quantum Spiral shines as one.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5, 1318.5],
  },
  {
    id: 'epilogue',
    order: 8,
    mode: 'video',
    kicker: 'Dusk Epilogue',
    title: 'The Stone Is Warm',
    alcoveTitle: 'Dusk Epilogue · The Stone Is Warm',
    videoSrc: '/cutscenes/epilogue.mp4',
    duration: 7.2,
    captions: [
      { at: 0.4, text: 'Vermilion gates stand quiet against the fading dusk.' },
      { at: 3.4, text: 'The stone is warm beneath your feet — the garden will always wait.' },
    ],
    notes: [392.0, 440.0, 523.25, 659.25],
  },
] as const;

export const CUTSCENE_BY_ID: Record<CutsceneId, CutsceneDef> = Object.fromEntries(
  CUTSCENE_DEFS.map(d => [d.id, d])
) as Record<CutsceneId, CutsceneDef>;

const SEEN_KEY = 'tobyverse.cutscenes.v1';

function readSeen(): Record<string, boolean> {
  try {
    const raw = localStorage.getItem(SEEN_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' ? parsed : {};
  } catch {
    return {};
  }
}

export function cutsceneSeen(id: CutsceneId): boolean {
  return !!readSeen()[id];
}

/** Recorded strictly when a cutscene actually plays; never called on boot. */
export function markCutsceneSeen(id: CutsceneId): void {
  try {
    const cur = readSeen();
    if (cur[id]) return;
    cur[id] = true;
    localStorage.setItem(SEEN_KEY, JSON.stringify(cur));
  } catch {
    /* private mode: skip persistence */
  }
}

export interface CutsceneUnlockCtx {
  flags: Record<string, unknown>;
  totalSpores: number;
  gatesCount: number;
  door2Open: boolean;
  act2Stones: number;
  tenthOpen: boolean;
  rune4: boolean;
}

export function hasJourneyProgress(ctx: CutsceneUnlockCtx): boolean {
  const f = ctx.flags;
  return (
    ctx.totalSpores > 0 ||
    ctx.gatesCount > 0 ||
    !!f.prologue ||
    !!f.hatched ||
    !!f.riftAmbush ||
    !!f.riftDone ||
    !!f.tenthSeen ||
    !!f.rune4 ||
    !!f.fifthRuneFound ||
    !!f.epilogue
  );
}

export function cutsceneUnlocked(id: CutsceneId, ctx: CutsceneUnlockCtx): boolean {
  if (cutsceneSeen(id)) return true;
  const f = ctx.flags;
  switch (id) {
    case 'opening': return !!f.prologue || hasJourneyProgress(ctx);
    case 'hatch': return !!f.hatched;
    case 'riftAmbush': return !!f.riftAmbush || !!f.riftDone;
    case 'act2': return ctx.door2Open || ctx.act2Stones > 0;
    case 'tenthGate': return !!f.tenthSeen || ctx.tenthOpen;
    case 'finalIntro': return !!f['bossIntro:beyond'] || ctx.rune4;
    case 'finale': return ctx.rune4 || !!f.fifthRuneFound;
    case 'epilogue': return !!f.epilogue;
  }
}

export interface CutsceneAnchor {
  target: THREE.Vector3;
  up: THREE.Vector3;
  forward: THREE.Vector3;
  secondary?: THREE.Vector3;
  radius?: number;
}

export interface CutsceneCamPose {
  from: THREE.Vector3;
  to: THREE.Vector3;
  up: THREE.Vector3;
}

export interface CutsceneHost {
  setCam(pose: CutsceneCamPose | null): void;
  getAnchor(id: CutsceneId): CutsceneAnchor;
  chime(freq: number, vol?: number): void;
  releaseInput(): void;
}

const V = THREE.Vector3;
const ez = (x: number) => {
  const c = Math.min(1, Math.max(0, x));
  return c * c * (3 - 2 * c);
};

export interface CutsceneStateSnapshot {
  active: boolean;
  id: CutsceneId | null;
  mode: CutsceneMode | null;
  t: number;
  duration: number;
  caption: string;
  videoReady: boolean;
  fallback: boolean;
  buffering: boolean;
  ended: boolean;
  fadingOut: boolean;
  opaque: boolean;
  videoTime: number;
}

/** NB45 pacing constants (seconds). */
const BUFFER_FALLBACK_S = 2.5;  // safety: if the clip never starts, run the clock anyway (no hang)
const BUFFER_HARD_CAP_S = 8.0;  // even while data is still loading/decoding, never hold longer than this
const DECODE_GRACE_S = 1.2;     // after fallback, a late-starting clip may still take over within this window
const FADE_OUT_S = 1.1;        // graceful fade-out over the held final frame

export class CutscenePlayer {
  private host: CutsceneHost;
  private cur: CutsceneDef | null = null;
  private anchor: CutsceneAnchor | null = null;
  private t = 0;
  private startedAt = 0;
  private capIdx = -1;
  private onDone: (() => void) | null = null;
  private timers: number[] = [];
  private videoReady = false;
  private fallback = false;
  private wired = false;

  // NB45: buffer-before-clock + final-frame fade-out state
  private buffering = false;
  private bufferSince = 0;
  private clockStarted = false;
  private vidEnded = false;
  private fadingOut = false;
  private fadeStart = 0;
  private lastVt = -1;
  private lastAdvanceAt = 0;
  private freeClock = false; // video stalled mid-clip: fall back to dt pacing instead of hanging
  private clockStartAt = 0;
  private playSeq = 0;
  private notesArmed = false;

  // cached scratch vectors (allocated once, zero per-frame garbage)
  private _right = new V();
  private _fwd = new V();
  private _up = new V();
  private _from = new V();
  private _to = new V();
  private _camUp = new V();

  private ui: HTMLElement | null = null;
  private vid: HTMLVideoElement | null = null;
  private kickerEl: HTMLElement | null = null;
  private titleEl: HTMLElement | null = null;
  private textEl: HTMLElement | null = null;
  private skipEl: HTMLElement | null = null;

  constructor(host: CutsceneHost) {
    this.host = host;
    this.wireDom();
  }

  private wireDom() {
    if (this.wired) return;
    this.ui = document.getElementById('mcUI');
    this.vid = document.getElementById('mcVid') as HTMLVideoElement | null;
    this.kickerEl = document.getElementById('mcKicker');
    this.titleEl = document.getElementById('mcTitle');
    this.textEl = document.getElementById('mcText');
    this.skipEl = document.getElementById('mcSkip');
    if (!this.ui) return;
    this.wired = true;

    this.skipEl?.addEventListener('click', e => {
      e.preventDefault();
      e.stopPropagation();
      this.skip();
    });
    // Tap anywhere on the cutscene overlay after a short debounce to skip
    this.ui.addEventListener('pointerdown', e => {
      if (!this.cur) return;
      if ((e.target as HTMLElement)?.id === 'mcSkip') return;
      if (performance.now() - this.startedAt < 220) return;
      e.preventDefault();
      this.skip();
    });

    if (this.vid) {
      this.vid.addEventListener('playing', () => {
        if (!this.cur || this.cur.mode !== 'video' || this.fadingOut) return;
        this.onVideoPlaying();
      });
      this.vid.addEventListener('ended', () => {
        // NB45: never snap-finish on 'ended' — hold the final frame and fade out gracefully.
        if (this.cur && this.cur.mode === 'video' && this.clockStarted) this.vidEnded = true;
        this.pump();
      });
      const mediaPump = () => this.pump();
      this.vid.addEventListener('timeupdate', mediaPump);
      const rvfc = (this.vid as HTMLVideoElement & { requestVideoFrameCallback?: (cb: () => void) => number }).requestVideoFrameCallback;
      if (typeof rvfc === 'function') {
        const onFrame = () => { this.pump(); rvfc.call(this.vid, onFrame); };
        rvfc.call(this.vid, onFrame);
      }
      this.vid.addEventListener('error', () => {
        if (!this.cur || this.cur.mode !== 'video') return;
        if (!this.vid?.getAttribute('src')) return; /* unload-triggered error: ignore */
        this.activateFallback();
      });
    }
  }

  get active(): boolean {
    return this.cur !== null;
  }

  /** NB45: true while an active video cutscene opaquely covers the screen (buffering or playing),
   *  through the final-frame fade-out; false when idle. */
  isOpaqueVideoPlaying(): boolean {
    // NB45: stays true through the final-frame fade-out as well — resuming the heavy WebGL passes at that
    // moment blocks the main thread on slow GPUs for longer than the fade itself, which would swallow it.
    // The canvas still holds the paused scene from just before the cutscene, so the fade reveals it smoothly.
    return !!this.cur && this.cur.mode === 'video';
  }

  list(ctx: CutsceneUnlockCtx) {
    return CUTSCENE_DEFS.map(d => ({
      id: d.id,
      order: d.order,
      title: d.alcoveTitle,
      kicker: d.kicker,
      mode: d.mode,
      on: cutsceneUnlocked(d.id, ctx),
    }));
  }

  state(): CutsceneStateSnapshot {
    const def = this.cur;
    return {
      active: !!def,
      id: def?.id ?? null,
      mode: def?.mode ?? null,
      t: this.t,
      duration: def?.duration ?? 0,
      caption: this.textEl?.textContent ?? '',
      videoReady: this.videoReady,
      fallback: this.fallback,
      buffering: this.buffering,
      ended: this.vidEnded,
      fadingOut: this.fadingOut,
      opaque: this.isOpaqueVideoPlaying(),
      videoTime: this.vid && this.vid.getAttribute('src') ? this.vid.currentTime : 0,
    };
  }

  play(id: CutsceneId, onDone?: () => void): boolean {
    const def = CUTSCENE_BY_ID[id];
    if (!def) { onDone?.(); return false; }
    this.wireDom();
    if (this.cur) this.cleanup(false);

    markCutsceneSeen(id);
    this.cur = def;
    this.t = 0;
    this.capIdx = -1;
    this.startedAt = performance.now();
    this.onDone = onDone ?? null;
    this.videoReady = false;
    this.fallback = false;
    this.buffering = false;
    this.clockStarted = false;
    this.vidEnded = false;
    this.fadingOut = false;
    this.fadeStart = 0;
    this.lastVt = -1;
    this.lastAdvanceAt = 0;
    this.freeClock = false;
    this.notesArmed = false;

    this.host.releaseInput();
    document.body.classList.add('cutscene');

    if (this.kickerEl) this.kickerEl.textContent = def.kicker;
    if (this.titleEl) this.titleEl.textContent = def.title;
    if (this.textEl) this.textEl.textContent = '';

    if (this.ui) {
      this.ui.classList.remove('mode-video', 'mode-3d', 'vid-ready', 'vid-fallback', 'buffering', 'fading', 'cap-on');
      this.ui.style.opacity = '';
      this.ui.classList.add('show', def.mode === 'video' ? 'mode-video' : 'mode-3d');
      this.ui.dataset.cutscene = def.id;
    }

    if (def.mode === '3d') {
      this.anchor = this.host.getAnchor(id);
      this.clockStarted = true;
      this.apply3DCamera(0);
      this.armNotes(def);
      this.updateCaption(0);
    } else {
      this.anchor = null;
      this.host.setCam(null);
      // Buffer-before-clock: hold a clean dark letterbox frame, no clock, no captions, until the video plays.
      this.buffering = true;
      this.bufferSince = performance.now();
      this.ui?.classList.add('buffering');
      this.startVideo(def);
      this.armWatchdog();
    }
    return true;
  }

  private armNotes(def: CutsceneDef) {
    if (this.notesArmed) return;
    this.notesArmed = true;
    // Gentle WebAudio synth bed (chime no-ops cleanly if muted or audio locked)
    def.notes.forEach((freq, i) => {
      const h = window.setTimeout(() => {
        if (this.cur?.id === def.id) this.host.chime(freq, 0.11);
      }, 280 + i * 360);
      this.timers.push(h);
    });
  }

  private startVideo(def: CutsceneDef) {
    const v = this.vid;
    if (!v || !def.videoSrc) {
      this.activateFallback();
      return;
    }
    try {
      v.pause();
      v.preload = 'auto';
      v.muted = true;
      v.defaultMuted = true;
      v.playsInline = true;
      v.setAttribute('playsinline', '');
      v.setAttribute('muted', '');
      v.loop = false;
      v.src = def.videoSrc;
      const seq = ++this.playSeq;
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch((err: unknown) => {
          // Ignore stale rejections (e.g. AbortError from a previous unload) and benign aborts.
          if (seq !== this.playSeq || this.cur?.id !== def.id || this.videoReady) return;
          if ((err as { name?: string } | null)?.name === 'AbortError') return;
          this.activateFallback();
        });
      }
    } catch {
      this.activateFallback();
    }
  }

  private onVideoPlaying() {
    const def = this.cur;
    if (!def) return;
    this.videoReady = true;
    if (this.fallback) {
      // The clip started after the safety fallback: hand pacing back to the video if it is still near its start.
      this.fallback = false;
      const vt = this.vid ? this.vid.currentTime : 0;
      if (this.vid && vt <= DECODE_GRACE_S + 0.3) this.t = Math.max(0, vt);
    }
    this.ui?.classList.add('vid-ready');
    this.ui?.classList.remove('vid-fallback');
    if (this.buffering) {
      this.buffering = false;
      this.ui?.classList.remove('buffering');
      this.clockStarted = true;
      this.clockStartAt = performance.now();
      this.t = 0;
      this.lastVt = -1;
      this.lastAdvanceAt = performance.now();
      this.armNotes(def);
    }
  }

  private activateFallback() {
    if (!this.cur || this.fallback) return;
    this.fallback = true;
    this.videoReady = false;
    this.buffering = false;
    this.ui?.classList.add('vid-fallback');
    this.ui?.classList.remove('vid-ready', 'buffering');
    if (!this.clockStarted) {
      this.clockStarted = true;
      this.clockStartAt = performance.now();
      this.t = 0;
      this.armNotes(this.cur);
    }
  }

  private bufferTimedOut(): boolean {
    const waited = (performance.now() - this.bufferSince) / 1000;
    if (waited < BUFFER_FALLBACK_S) return false;
    if (waited >= BUFFER_HARD_CAP_S) return true;
    const v = this.vid;
    if (!v) return true;
    // Still fetching/decoding (slow networks, cold decoders): keep holding the dark letterbox rather than
    // dropping to the fallback and then popping into the middle of the clip.
    const loading = v.networkState === HTMLMediaElement.NETWORK_LOADING || (v.readyState >= 1 && !v.error);
    return !loading;
  }

  private videoIsPlaying(): boolean {
    const v = this.vid;
    return !!v && v.readyState >= 3 && !v.paused && !v.ended;
  }

  /** Advance pacing from media events / timers (dt = 0), independent of animation-frame delivery. */
  private pump() {
    if (!this.cur || this.cur.mode !== 'video') return;
    this.tick(0);
  }

  private armWatchdog() {
    const h = window.setInterval(() => this.pump(), 100);
    this.timers.push(h as unknown as number);
  }

  tick(dt: number) {
    const def = this.cur;
    if (!def) return;

    if (def.mode === '3d') {
      this.t += dt;
      this.apply3DCamera(this.t);
      this.updateCaption(this.t);
      if (this.t >= def.duration) this.finish();
      return;
    }

    // --- video mode (NB45) ---
    if (this.buffering) {
      if (this.videoIsPlaying()) {
        this.onVideoPlaying();
      } else if (this.bufferTimedOut()) {
        this.activateFallback();
      } else {
        return; // clock frozen, captions hidden, dark letterbox held
      }
    }

    const v = this.vid;
    const live = !!v && this.videoReady && !this.fallback && !!v.getAttribute('src');

    if (this.fadingOut) {
      // Hold the final frame; the overlay fades smoothly to reveal the 3D scene beneath.
      this.t += dt;
      // The fade itself is a compositor CSS opacity transition (smooth even if a frame is slow).
      this.updateCaption(this.t);
      if ((performance.now() - this.fadeStart) / 1000 >= FADE_OUT_S + 0.05) this.finish();
      return;
    }

    if (live && !this.vidEnded) {
      if (v!.ended) this.vidEnded = true;
      else {
        const vt = v!.currentTime;
        const now = performance.now();
        if (Number.isFinite(vt) && vt > this.lastVt + 0.001) { this.lastVt = vt; this.lastAdvanceAt = now; this.freeClock = false; }
        else if (now - this.lastAdvanceAt > 1500) this.freeClock = true; // stalled decode: keep pacing alive
        // Frame-lock the clock to the video, monotonically (never jump backwards).
        if (Number.isFinite(vt) && vt > this.t) this.t = vt;
        if (this.freeClock) this.t += dt;
        if (Number.isFinite(v!.duration) && v!.duration > 0 && this.t >= v!.duration) this.vidEnded = true;
      }
    }
    if (this.fallback && !this.vidEnded) {
      // Fallback clock runs on wall time so pacing stays correct even when frames are slow.
      const el = (performance.now() - this.clockStartAt) / 1000;
      if (el > this.t) this.t = el;
    } else if (!live || this.vidEnded) {
      // The clip has ended: advance smoothly by dt while holding the last frame.
      this.t += dt;
    }

    this.updateCaption(this.t);

    // Once the clip ends, hold its final frame and fade out over ~1.1 s (fallback: fade in the last 1.1 s).
    if (this.vidEnded || this.t >= def.duration - FADE_OUT_S) this.beginFadeOut();
  }

  private beginFadeOut() {
    if (this.fadingOut) return;
    this.fadingOut = true;
    this.fadeStart = performance.now();
    if (this.ui) {
      this.ui.style.transition = 'none';
      this.ui.style.opacity = '1';
      void this.ui.offsetWidth; // commit the start value before transitioning
      this.ui.style.transition = 'opacity ' + FADE_OUT_S + 's ease-in-out';
      this.ui.style.opacity = '0';
    }
    const id = this.cur?.id;
    const h = window.setTimeout(() => { if (this.cur?.id === id && this.fadingOut) this.finish(); }, (FADE_OUT_S + 0.05) * 1000);
    this.timers.push(h);
    this.ui?.classList.add('fading');
  }

  skip() {
    if (!this.cur) return;
    this.finish();
  }

  private finish() {
    const cb = this.onDone;
    this.cleanup(true);
    cb?.();
  }

  private cleanup(clearBody: boolean) {
    for (const h of this.timers) { window.clearTimeout(h); window.clearInterval(h); }
    this.timers.length = 0;

    if (this.vid) {
      try {
        this.vid.pause();
        this.vid.removeAttribute('src');
        this.vid.preload = 'none';
        this.vid.load();
      } catch {
        /* ignore cleanup errors */
      }
    }

    this.cur = null;
    this.anchor = null;
    this.onDone = null;
    this.videoReady = false;
    this.fallback = false;
    this.buffering = false;
    this.clockStarted = false;
    this.vidEnded = false;
    this.fadingOut = false;
    this.fadeStart = 0;
    this.freeClock = false;
    this.host.setCam(null);

    if (this.ui) {
      this.ui.classList.remove('show', 'mode-video', 'mode-3d', 'vid-ready', 'vid-fallback', 'buffering', 'fading', 'cap-on');
      this.ui.style.opacity = '';
      this.ui.style.transition = '';
      delete this.ui.dataset.cutscene;
    }
    if (this.textEl) this.textEl.textContent = '';
    if (clearBody) document.body.classList.remove('cutscene');
  }

  private updateCaption(t: number) {
    const def = this.cur;
    if (!def || !this.textEl) return;
    if (!this.clockStarted && def.mode === 'video') return;
    const caps = def.captions;
    // First line appears at its own timestamp (~0.4 s after playback begins).
    let idx = -1;
    for (let i = 0; i < caps.length; i++) {
      if (t >= caps[i].at) idx = i;
    }
    if (idx !== this.capIdx) {
      this.capIdx = idx;
      this.textEl.textContent = idx >= 0 ? caps[idx]?.text ?? '' : '';
      this.ui?.classList.toggle('cap-on', idx >= 0);
    }
  }

  private apply3DCamera(t: number) {
    const def = this.cur;
    const a = this.anchor;
    if (!def || !a) return;

    const u = ez(t / def.duration);
    this._up.copy(a.up).normalize();
    this._fwd.copy(a.forward).addScaledVector(this._up, -a.forward.dot(this._up));
    if (this._fwd.lengthSq() < 1e-4) this._fwd.set(0, 0, 1).addScaledVector(this._up, -this._up.z);
    this._fwd.normalize();
    this._right.crossVectors(this._up, this._fwd).normalize();

    const r = a.radius ?? 6.5;

    if (def.id === 'hatch') {
      // Intimate low-angle push-in & gentle orbital arc around Hasu & Sensei
      const ang = -0.55 + u * 1.15;
      const dist = r * (1.25 - 0.35 * u);
      const lift = 1.6 + 1.45 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      this._to.copy(a.target).addScaledVector(this._up, 1.05 + 0.15 * u);
      this._camUp.copy(this._up);
    } else if (def.id === 'riftAmbush') {
      // Dramatic low-to-high rising pull-back with subtle tilt tension toward the Mirror Rift
      const ang = 0.35 - u * 0.85;
      const dist = r * (0.95 + 0.65 * u);
      const lift = 1.4 + 4.2 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, ez(u * 1.15)).addScaledVector(this._up, 1.6);
      // Slight subtle canted horizon for tension, easing back to upright
      const tilt = Math.sin(u * Math.PI) * 0.08;
      this._camUp.copy(this._up).addScaledVector(this._right, tilt).normalize();
    } else if (def.id === 'act2') {
      // Sweeping crane arc rising over the Still-Water Garden toward Door II / Lily Terrace
      const ang = -0.7 + u * 1.35;
      const dist = r * (1.1 + 0.45 * u);
      const lift = 2.4 + 4.8 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, 0.35 + 0.55 * u).addScaledVector(this._up, 1.8);
      this._camUp.copy(this._up);
    } else if (def.id === 'tenthGate') {
      // Grand orbital reveal lifting toward the newly unsealed Tenth Gate on the Continent
      const ang = -0.85 + u * 1.6;
      const dist = r * (1.35 + 0.5 * Math.sin(u * Math.PI));
      const lift = 2.2 + 5.6 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      const focus = a.secondary ?? a.target;
      this._to.copy(a.target).lerp(focus, 0.4 + 0.5 * u).addScaledVector(this._up, 2.4);
      this._camUp.copy(this._up);
    } else {
      // finalIntro: dramatic rush-in & tight orbit around the Final Trial Shadower
      const ang = -0.45 + u * 1.45;
      const dist = r * (1.45 - 0.5 * Math.sin(u * Math.PI * 0.85));
      const lift = 1.9 + 2.6 * u;
      this._from.copy(a.target)
        .addScaledVector(this._fwd, Math.cos(ang) * dist)
        .addScaledVector(this._right, Math.sin(ang) * dist)
        .addScaledVector(this._up, lift);
      this._to.copy(a.target).addScaledVector(this._up, 2.0 + 0.4 * u);
      this._camUp.copy(this._up);
    }

    this.host.setCam({ from: this._from, to: this._to, up: this._camUp });
  }
}
