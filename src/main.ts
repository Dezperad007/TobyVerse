import './style.css';
import { webgl2Support, showNotice, installTouchGuards } from './platform';
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const view = (params.get('view') || '').toLowerCase();
if (view === 'sensei' || view === 'toby') {
  document.getElementById('hud')!.style.display = 'none';
  import('./viewer').then(m => m.startViewer(canvas, params));
} else {
  installTouchGuards();
  const gl = webgl2Support();
  if (!gl.ok) {
    document.getElementById('chrome')!.style.display = 'none';
    showNotice('TobyVerse needs WebGL 2', gl.reason === 'webgl1-only'
      ? 'This browser only offers WebGL 1. Update to iOS 15 or later (Safari), or a current Chrome, Edge or Firefox.'
      : 'Graphics acceleration is unavailable. Turn on hardware acceleration in the browser settings, or try a current Safari, Chrome, Edge or Firefox.');
  } else {
    import('./game').then(m => m.startGame(canvas)).catch(err => {
      console.warn(err); showNotice('TobyVerse could not start', 'Reload the page to try again. Your progress is saved on this device.', { label: 'Reload', onClick: () => location.reload() });
    });
  }
}
