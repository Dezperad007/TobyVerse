// Platform / mobile-browser compatibility (iOS Safari, Android Chrome, Chromebook).
// Everything here is defensive: feature-detect, never assume.

const ua = navigator.userAgent || '';
/** iPhone / iPod / iPad, including iPadOS which reports a Mac user agent but has touch */
export const IS_IOS = /iP(hone|od|ad)/.test(ua) || (/Macintosh/.test(ua) && (navigator.maxTouchPoints ?? 0) > 1);
export const IS_ANDROID = /Android/i.test(ua);
/** launched from the Home Screen (iOS) or as an installed PWA */
export const IS_STANDALONE = (navigator as any).standalone === true || matchMedia?.('(display-mode: standalone)').matches || matchMedia?.('(display-mode: fullscreen)').matches;
export const HAS_FULLSCREEN = !!(document.documentElement.requestFullscreen || (document.documentElement as any).webkitRequestFullscreen) && !/iPhone|iPod/.test(ua);

/** three.js r170 renders through WebGL 2 only (WebGL 1 support was removed upstream), so test for it up front. */
export function webgl2Support(): { ok: boolean; reason?: string } {
  try {
    const c = document.createElement('canvas');
    const gl = c.getContext('webgl2') as WebGL2RenderingContext | null;
    if (!gl) return { ok: false, reason: (c.getContext('webgl') ? 'webgl1-only' : 'no-webgl') };
    gl.getExtension('WEBGL_lose_context')?.loseContext();
    return { ok: true };
  } catch { return { ok: false, reason: 'error' }; }
}

/** A plain HTML card (no WebGL) shown when the game can't start or the GPU context is lost. */
export function showNotice(title: string, body: string, button?: { label: string; onClick: () => void }) {
  let el = document.getElementById('notice');
  if (!el) { el = document.createElement('div'); el.id = 'notice'; document.body.appendChild(el); }
  el.innerHTML = `<div class="nb"><b>${title}</b><p>${body}</p></div>`;
  if (button) { const b = document.createElement('button'); b.textContent = button.label; b.addEventListener('click', button.onClick); el.querySelector('.nb')!.appendChild(b); }
  el.classList.add('show');
}

/**
 * Stop the browser from treating play as page gestures: pinch / double-tap zoom (iOS ignores user-scalable=no),
 * rubber-band overscroll, long-press callouts and context menus. Scrollable panels (journal) keep panning.
 */
export function installTouchGuards() {
  const scrollable = (t: EventTarget | null) => !!(t as HTMLElement | null)?.closest?.('#jBox,#jList,#obsBox,#obsList,#mbBox,#menuSheet,#acctBox,#privyRoot,[id^="privy"],[class*="privy"],#headlessui-portal-root,[role="dialog"]');
  document.addEventListener('touchmove', e => { if (e.touches.length > 1 || !scrollable(e.target)) e.preventDefault(); }, { passive: false });
  // iOS Safari pinch gesture events
  for (const ev of ['gesturestart', 'gesturechange', 'gestureend']) document.addEventListener(ev, e => e.preventDefault(), { passive: false } as any);
  // double-tap zoom is off via touch-action (none on the page, manipulation on buttons, iOS 13+); dblclick is a backstop
  document.addEventListener('dblclick', e => e.preventDefault(), { passive: false });
  document.addEventListener('contextmenu', e => { if (!(e.target as HTMLElement)?.closest?.('#jBox')) e.preventDefault(); });
}

/**
 * Orientation changes on iOS report stale innerWidth/innerHeight for a frame or two; fire the resize handler
 * again after the viewport settles (and on visualViewport resizes from the collapsing toolbar).
 */
export function onViewportChange(fn: () => void) {
  let t = 0; const later = () => { fn(); clearTimeout(t); t = window.setTimeout(fn, 320); };
  addEventListener('orientationchange', later);
  screen.orientation?.addEventListener?.('change', later);
  window.visualViewport?.addEventListener('resize', later);
  addEventListener('pageshow', later);
}

/** Lost GPU context (iOS reclaims it under memory pressure or after long backgrounding): show a card, reload on restore/tap. */
export function guardContextLoss(canvas: HTMLCanvasElement, onLost?: () => void) {
  canvas.addEventListener('webglcontextlost', e => {
    e.preventDefault(); onLost?.();
    showNotice('Graphics paused', 'The device reclaimed graphics memory. Your progress is saved.', { label: 'Resume', onClick: () => location.reload() });
  }, false);
  canvas.addEventListener('webglcontextrestored', () => location.reload(), false);
}
