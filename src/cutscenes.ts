/* NB43: Hybrid Milestone Cutscene Engine — supports both real-time 3D in-engine cinematics
   and strictly on-demand fullscreen H.264 video cutscenes (zero preload on boot, zero idle draw objects).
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
    duration: 6.1,
    captions: [
      { at: 0.4, text: 'Still water remembers every ripple that ever crossed it.' },
      { at: 3.1, text: 'Beneath the lotus lanterns, Sensei waits for the spiral to turn.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'hatch',
    order: 2,
    mode: '3d',
    kicker: 'Companion Awakens',
    title: 'Hasu Hatches',
    alcoveTitle: 'Hasu Hatches',
    duration: 5.4,
    captions: [
      { at: 0.35, text: 'The jade pod parts in the quiet lantern light.' },
      { at: 2.75, text: 'A lotus-born companion steps beside Sensei.' },
    ],
    notes: [523.25, 659.25, 783.99, 1046.5],
  },
  {
    id: 'riftAmbush',
    order: 3,
    mode: '3d',
    kicker: 'The Glass Breaks',
    title: 'Mirror Rift & The Shadower',
    alcoveTitle: 'Mirror Rift · Shadower Reveal',
    duration: 5.6,
    captions: [
      { at: 0.35, text: 'A fracture splits the stillness above the garden pond.' },
      { at: 2.85, text: 'From the far side of the glass, the Shadower watches.' },
    ],
    notes: [220.0, 261.63, 311.13, 293.66],
  },
  {
    id: 'act2',
    order: 4,
    mode: '3d',
    kicker: 'Act II Awakens',
    title: 'Door II Unseals',
    alcoveTitle: 'Act II · Door II Unseals',
    duration: 5.4,
    captions: [
      { at: 0.35, text: 'Three Gates answer across the water, and Door II unseals.' },
      { at: 2.75, text: 'Taboshi rests in the pond — the Lily Terrace opens ahead.' },
    ],
    notes: [392.0, 493.88, 587.33, 783.99],
  },
  {
    id: 'tenthGate',
    order: 5,
    mode: '3d',
    kicker: 'The Continent Answers',
    title: 'The Tenth Gate Opens',
    alcoveTitle: 'The Tenth Gate Opens',
    duration: 5.8,
    captions: [
      { at: 0.35, text: 'Nine Land Stones hum in unison across the Continent.' },
      { at: 2.95, text: 'The Tenth Gate awakens — the Golden Gate Court awaits beyond.' },
    ],
    notes: [329.63, 493.88, 659.25, 987.77],
  },
  {
    id: 'finalIntro',
    order: 6,
    mode: '3d',
    kicker: 'Final Trial',
    title: 'The Golden Gate Court',
    alcoveTitle: 'Final Trial · Shadower Intro',
    duration: 5.2,
    captions: [
      { at: 0.35, text: 'At the summit of the Golden Gate Court, the Shadower stands unmasked.' },
      { at: 2.65, text: 'Four phases of shadow against the stillness of the spiral.' },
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
    duration: 6.1,
    captions: [
      { at: 0.4, text: 'Stardust rings the Golden Gate Court as the final rune ignites.' },
      { at: 3.1, text: 'Every Gate across the Quantum Spiral shines as one.' },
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
    duration: 6.1,
    captions: [
      { at: 0.4, text: 'Vermilion gates stand quiet against the fading dusk.' },
      { at: 3.1, text: 'The stone is warm beneath your feet — the garden will always wait.' },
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
}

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
        if (!this.cur || this.cur.mode !== 'video') return;
        this.videoReady = true;
        this.fallback = false;
        this.ui?.classList.add('vid-ready');
        this.ui?.classList.remove('vid-fallback');
      });
      this.vid.addEventListener('ended', () => {
        if (this.cur && this.cur.mode === 'video') this.finish();
      });
      this.vid.addEventListener('error', () => {
        if (!this.cur || this.cur.mode !== 'video') return;
        this.activateFallback();
      });
    }
  }

  get active(): boolean {
    return this.cur !== null;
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

    this.host.releaseInput();
    document.body.classList.add('cutscene');

    if (this.kickerEl) this.kickerEl.textContent = def.kicker;
    if (this.titleEl) this.titleEl.textContent = def.title;
    if (this.textEl) this.textEl.textContent = def.captions[0]?.text ?? '';

    if (this.ui) {
      this.ui.classList.remove('mode-video', 'mode-3d', 'vid-ready', 'vid-fallback');
      this.ui.classList.add('show', def.mode === 'video' ? 'mode-video' : 'mode-3d');
      this.ui.dataset.cutscene = def.id;
    }

    // Gentle WebAudio synth bed (chime no-ops cleanly if muted or audio locked)
    def.notes.forEach((freq, i) => {
      const h = window.setTimeout(() => {
        if (this.cur?.id === def.id) this.host.chime(freq, 0.11);
      }, 280 + i * 360);
      this.timers.push(h);
    });

    if (def.mode === '3d') {
      this.anchor = this.host.getAnchor(id);
      this.apply3DCamera(0);
    } else {
      this.anchor = null;
      this.host.setCam(null);
      this.startVideo(def);
    }

    this.updateCaption(0);
    return true;
  }

  private startVideo(def: CutsceneDef) {
    const v = this.vid;
    if (!v || !def.videoSrc) {
      this.activateFallback();
      return;
    }
    try {
      v.pause();
      v.muted = true;
      v.playsInline = true;
      v.loop = false;
      v.src = def.videoSrc;
      v.currentTime = 0;
      const p = v.play();
      if (p && typeof p.catch === 'function') {
        p.catch(() => {
          if (this.cur?.id === def.id && !this.videoReady) this.activateFallback();
        });
      }
    } catch {
      this.activateFallback();
    }
  }

  private activateFallback() {
    this.fallback = true;
    this.videoReady = false;
    this.ui?.classList.add('vid-fallback');
    this.ui?.classList.remove('vid-ready');
  }

  tick(dt: number) {
    if (!this.cur) return;
    this.t += dt;
    const def = this.cur;

    if (def.mode === '3d') {
      this.apply3DCamera(this.t);
      this.updateCaption(this.t);
      if (this.t >= def.duration) this.finish();
    } else {
      const vt = this.vid && this.videoReady && !Number.isNaN(this.vid.currentTime) && this.vid.currentTime > 0
        ? this.vid.currentTime
        : this.t;
      this.updateCaption(vt);
      // Safety ceiling & deterministic completion for stepped playback
      if (this.t >= def.duration + 0.5) this.finish();
    }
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
    for (const h of this.timers) window.clearTimeout(h);
    this.timers.length = 0;

    if (this.vid) {
      try {
        this.vid.pause();
        this.vid.removeAttribute('src');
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
    this.host.setCam(null);

    if (this.ui) {
      this.ui.classList.remove('show', 'mode-video', 'mode-3d', 'vid-ready', 'vid-fallback');
      delete this.ui.dataset.cutscene;
    }
    if (clearBody) document.body.classList.remove('cutscene');
  }

  private updateCaption(t: number) {
    const def = this.cur;
    if (!def || !this.textEl) return;
    let idx = 0;
    for (let i = 0; i < def.captions.length; i++) {
      if (t >= def.captions[i].at) idx = i;
    }
    if (idx !== this.capIdx) {
      this.capIdx = idx;
      this.textEl.textContent = def.captions[idx]?.text ?? '';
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
