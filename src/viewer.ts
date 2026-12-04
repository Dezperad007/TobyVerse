import * as THREE from 'three';
import { buildSensei, SENSEI_TOTAL, HEAD_DROP } from './sensei';

/** ?view=sensei (or ?view=toby) — front-facing orthographic model viewer on black. Optional &focus=head, &yaw=deg */
export function startViewer(canvas: HTMLCanvasElement, params: URLSearchParams) {
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, preserveDrawingBuffer: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  renderer.setClearColor(0x000000, 1);
  const scene = new THREE.Scene();
  const rig = buildSensei(); scene.add(rig.root);
  const yaw = parseFloat(params.get('yaw') || '0');
  rig.root.rotation.y = THREE.MathUtils.degToRad(yaw);
  const focusHead = params.get('focus') === 'head';
  const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0.1, 100);
  cam.position.set(0, 0, 20);
  const cy = focusHead ? 5.9 - HEAD_DROP : SENSEI_TOTAL / 2, vh = focusHead ? 3.6 : SENSEI_TOTAL + 0.8;
  const resize = () => {
    const w = innerWidth, h = innerHeight; renderer.setSize(w, h, false);
    const a = w / h; cam.left = -vh * a / 2; cam.right = vh * a / 2; cam.top = vh / 2; cam.bottom = -vh / 2;
    cam.position.y = cy; cam.updateProjectionMatrix();
  };
  const label = document.createElement('div');
  label.id = 'viewerLabel';
  label.textContent = 'Sensei';
  document.body.appendChild(label);
  addEventListener('resize', resize); resize();
  const idle = params.get('idle') === '1';
  const t0 = performance.now();
  renderer.setAnimationLoop(() => {
    const t = (performance.now() - t0) / 1000;
    rig.body.position.y = -0.05 + (idle ? Math.sin(t * 2.4) * 0.06 : 0);
    renderer.render(scene, cam);
  });
  (window as any).__viewerReady = true;
}
