import './style.css';
import './theme.css';
import './touch.css';
/* the UI font: wait briefly so the first world labels draw in it (never blocks boot for long) */
const fontReady: Promise<unknown> = Promise.race([document.fonts?.load('600 40px Fredoka').catch(() => null) ?? Promise.resolve(), new Promise(r => setTimeout(r, 700))]);
import { webgl2Support, showNotice, installTouchGuards } from './platform';
import { inject as injectAnalytics } from '@vercel/analytics';
import { injectSpeedInsights } from '@vercel/speed-insights';
import { initInstallTracking, trackingOn } from './track';
import { initFarcaster } from './farcaster';
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const view = (params.get('view') || '').toLowerCase();
if (view === 'sensei' || view === 'toby') {
  document.getElementById('hud')!.style.display = 'none';
  import('./viewer').then(m => m.startViewer(canvas, params));
} else {
  installTouchGuards();
  // page-view analytics + anonymous install tracking: never on automated browsers or localhost (see track.ts)
  if (trackingOn() && !(window as any).__trackForce) { try { injectAnalytics(); } catch { /* analytics must never break the game */ } }
  if (trackingOn()) { try { injectSpeedInsights(); } catch { /* speed insights must never break the game */ } }
  initInstallTracking();
  initFarcaster();     // no-op outside a Farcaster client
  const gl = webgl2Support();
  if (!gl.ok) {
    document.getElementById('chrome')!.style.display = 'none';
    showNotice('TobyVerse needs WebGL 2', gl.reason === 'webgl1-only'
      ? 'This browser only offers WebGL 1. Update to iOS 15 or later (Safari), or a current Chrome, Edge or Firefox.'
      : 'Graphics acceleration is unavailable. Turn on hardware acceleration in the browser settings, or try a current Safari, Chrome, Edge or Firefox.');
  } else {
    fontReady.then(() => import('./game')).then(m => m.startGame(canvas)).catch(err => {
      console.warn(err); showNotice('TobyVerse could not start', 'Reload the page to try again. Your progress is saved on this device.', { label: 'Reload', onClick: () => location.reload() });
    });
  }
}
