// NB61: Dedicated PC keyboard & mouse control preferences.
// Stored strictly in its own localStorage key so it NEVER mutates tobyverse.save.v2 or cloud saves.

export interface PcControlPrefs {
  sensitivity: number;   // 0.3 .. 2.5 (default 1.0)
  invertY: boolean;      // default false
  autoFollow: boolean;   // default true (gentle camera align while moving)
  pointerLock: boolean;  // default false (opt-in Free-Look on canvas click)
  showHints: boolean;    // default true (subtle desktop-only hint bar)
}

const KEY = 'tobyverse.pcControls.v1';

export const DEFAULT_CONTROL_PREFS: Readonly<PcControlPrefs> = {
  sensitivity: 1.0,
  invertY: false,
  autoFollow: true,
  pointerLock: false,
  showHints: true,
};

function clampSens(v: unknown): number {
  const n = typeof v === 'number' ? v : Number(v);
  if (!Number.isFinite(n)) return DEFAULT_CONTROL_PREFS.sensitivity;
  return Math.round(Math.max(0.3, Math.min(2.5, n)) * 20) / 20;
}

function loadPrefs(): PcControlPrefs {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return { ...DEFAULT_CONTROL_PREFS };
    const p = JSON.parse(raw);
    if (!p || typeof p !== 'object') return { ...DEFAULT_CONTROL_PREFS };
    return {
      sensitivity: clampSens(p.sensitivity),
      invertY: typeof p.invertY === 'boolean' ? p.invertY : DEFAULT_CONTROL_PREFS.invertY,
      autoFollow: typeof p.autoFollow === 'boolean' ? p.autoFollow : DEFAULT_CONTROL_PREFS.autoFollow,
      pointerLock: typeof p.pointerLock === 'boolean' ? p.pointerLock : DEFAULT_CONTROL_PREFS.pointerLock,
      showHints: typeof p.showHints === 'boolean' ? p.showHints : DEFAULT_CONTROL_PREFS.showHints,
    };
  } catch {
    return { ...DEFAULT_CONTROL_PREFS };
  }
}

let prefs: PcControlPrefs = loadPrefs();
const listeners = new Set<(p: Readonly<PcControlPrefs>) => void>();

function savePrefs() {
  try { localStorage.setItem(KEY, JSON.stringify(prefs)); } catch { /* private mode */ }
}

function emit() {
  const snap = Object.freeze({ ...prefs });
  listeners.forEach(fn => { try { fn(snap); } catch { /* ignore */ } });
}

export function getControlPrefs(): Readonly<PcControlPrefs> {
  return prefs;
}

export function setControlPref<K extends keyof PcControlPrefs>(key: K, value: PcControlPrefs[K]): Readonly<PcControlPrefs> {
  const next = key === 'sensitivity' ? (clampSens(value) as PcControlPrefs[K]) : (Boolean(value) as PcControlPrefs[K]);
  if (prefs[key] === next) return prefs;
  prefs = { ...prefs, [key]: next };
  savePrefs();
  emit();
  return prefs;
}

export function resetControlPrefs(): Readonly<PcControlPrefs> {
  prefs = { ...DEFAULT_CONTROL_PREFS };
  savePrefs();
  emit();
  return prefs;
}

export function onControlPrefs(fn: (p: Readonly<PcControlPrefs>) => void): () => void {
  listeners.add(fn);
  return () => listeners.delete(fn);
}
