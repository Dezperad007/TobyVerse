/* Anonymous product events -> /api/track (Supabase). Zero PII: a random per-device id and, for cards, the card's kind/id.
   Fire-and-forget: it can never slow down or break the game. Skipped on automated browsers and localhost unless a test opts in. */
export type TrackEvent = 'play' | 'pwa_install' | 'card_save' | 'card_copy' | 'card_share_x' | 'card_share_native';
const DID_KEY = 'tobyverse_did', PLAY_KEY = 'tobyverse_tracked_play', INSTALL_KEY = 'tobyverse_tracked_install';
const uuid = (): string => {
  try { if (crypto.randomUUID) return crypto.randomUUID(); } catch { /* fall through */ }
  const b = new Uint8Array(16); try { crypto.getRandomValues(b); } catch { for (let i = 0; i < 16; i++) b[i] = (Math.random() * 256) | 0; }
  b[6] = (b[6] & 15) | 64; b[8] = (b[8] & 63) | 128;
  const h = Array.from(b, x => x.toString(16).padStart(2, '0')).join(''); return `${h.slice(0, 8)}-${h.slice(8, 12)}-${h.slice(12, 16)}-${h.slice(16, 20)}-${h.slice(20)}`;
};
const UUID_RE = /^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/;
let memId = '';
function deviceId(): string {
  try { const v = localStorage.getItem(DID_KEY); if (v && UUID_RE.test(v)) return v; const n = uuid(); localStorage.setItem(DID_KEY, n); return n; }
  catch { return memId || (memId = uuid()); }
}
/** off for automation and local dev; ?track=1 (or window.__trackForce) turns it on for tests */
export function trackingOn(): boolean {
  try {
    if ((window as any).__trackForce || new URLSearchParams(location.search).get('track') === '1') return true;
    if ((navigator as any).webdriver) return false;
    const h = location.hostname; if (h === 'localhost' || h === '127.0.0.1' || h === '[::1]' || h === '') return false;
    return true;
  } catch { return false; }
}
export function track(event: TrackEvent, meta?: { kind?: string; id?: string }): void {
  try {
    if (!trackingOn()) return;
    const body = JSON.stringify({ d: deviceId(), e: event, ...(meta && (meta.kind || meta.id) ? { m: { kind: meta.kind, id: meta.id } } : {}) });
    (window as any).__trackLast = { event, meta: meta ?? null };
    let sent = false;
    try { if (navigator.sendBeacon) sent = navigator.sendBeacon('/api/track', new Blob([body], { type: 'text/plain' })); } catch { sent = false; }
    if (!sent) fetch('/api/track', { method: 'POST', body, keepalive: true, headers: { 'content-type': 'text/plain' } }).catch(() => { /* never matters to the player */ });
  } catch { /* never matters to the player */ }
}
/** once per browser session, when the player is actually in the game (a Continue / New Journey pick, or a direct resume) */
export function trackPlay(): void {
  try { if (sessionStorage.getItem(PLAY_KEY)) return; sessionStorage.setItem(PLAY_KEY, '1'); } catch { /* no sessionStorage: send anyway; the database drops repeats */ }
  track('play');
}
const standalone = () => { try { return matchMedia('(display-mode: standalone)').matches || (navigator as any).standalone === true
    // this app's manifest is fullscreen: on a phone/tablet that mode only happens when installed (desktop F11 also says fullscreen, so it's excluded)
    || (matchMedia('(display-mode: fullscreen)').matches && matchMedia('(pointer: coarse)').matches && !document.fullscreenElement); } catch { return false; } };
/** home-screen installs: the browser's appinstalled event, plus a once-per-device count when opened as an installed app (iPhone "Add to Home Screen" has no event) */
export function initInstallTracking(): void {
  try {
    window.addEventListener('appinstalled', () => { try { localStorage.setItem(INSTALL_KEY, '1'); } catch { /* ignore */ } track('pwa_install'); });
    if (standalone()) { let seen = false; try { seen = !!localStorage.getItem(INSTALL_KEY); if (!seen) localStorage.setItem(INSTALL_KEY, '1'); } catch { /* ignore */ } if (!seen) track('pwa_install'); }
  } catch { /* ignore */ }
}
