import './style.css';
const params = new URLSearchParams(location.search);
const canvas = document.getElementById('c') as HTMLCanvasElement;
const view = (params.get('view') || '').toLowerCase();
if (view === 'sensei' || view === 'toby') {
  document.getElementById('hud')!.style.display = 'none';
  import('./viewer').then(m => m.startViewer(canvas, params));
} else {
  import('./game').then(m => m.startGame(canvas));
}
