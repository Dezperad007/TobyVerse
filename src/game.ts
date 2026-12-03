import * as THREE from 'three';
import { buildSensei, SENSEI_HEIGHT } from './sensei';
import { input, initInput, pollAxes } from './input';

const V = THREE.Vector3;
const SCALE = 2.1 / SENSEI_HEIGHT; // Sensei ≈ 2.1 world units tall
const G = 26, RUN = 9, JUMP = 10.5, PAD = 21, SPIN_T = 0.5;

interface Planet { c: THREE.Vector3; r: number; mesh: THREE.Object3D }
interface Orb { m: THREE.Object3D; p: THREE.Vector3; got: boolean }
interface Glitch { g: THREE.Group; planet: number; a: THREE.Vector3; b: THREE.Vector3; th: number; sp: number; alive: boolean; t: number; shards: THREE.Mesh[] }

export function startGame(canvas: HTMLCanvasElement) {
  initInput();
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0818);
  scene.fog = new THREE.Fog(0x0a0818, 60, 160);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();

  scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x2a2050, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d0, 2.2); sun.position.set(30, 50, 20); scene.add(sun);

  // stars
  { const n = 700, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new V().randomDirection().multiplyScalar(180 + Math.random() * 40); a.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false }))); }

  // ---------- planets ----------
  const planets: Planet[] = [];
  const rnd = (() => { let s = 1337; return () => (s = (s * 16807) % 2147483647) / 2147483647; })();
  function makePlanet(c: THREE.Vector3, r: number, base: number, pads: number, flowers: number) {
    const grp = new THREE.Group(); grp.position.copy(c);
    const geo = new THREE.IcosahedronGeometry(r, 4);
    const col = new Float32Array(geo.attributes.position.count * 3); const cc = new THREE.Color();
    const p = geo.attributes.position;
    for (let i = 0; i < p.count; i += 3) { // per-face colour variation (flat-shaded look)
      cc.setHex(base).offsetHSL((rnd() - 0.5) * 0.03, 0, (rnd() - 0.5) * 0.06);
      for (let k = 0; k < 3; k++) col.set([cc.r, cc.g, cc.b], (i + k) * 3);
    }
    geo.setAttribute('color', new THREE.BufferAttribute(col, 3));
    grp.add(new THREE.Mesh(geo, new THREE.MeshLambertMaterial({ vertexColors: true, flatShading: true })));
    const padGeo = new THREE.CylinderGeometry(1, 1, 0.12, 14);
    for (let i = 0; i < pads; i++) {
      const n = new V().randomDirection(); const s = 0.9 + rnd() * 1.4;
      const m = new THREE.Mesh(padGeo, new THREE.MeshLambertMaterial({ color: new THREE.Color().setHSL(0.3 + rnd() * 0.06, 0.55, 0.32 + rnd() * 0.1), flatShading: true }));
      m.scale.set(s, 1, s); m.position.copy(n).multiplyScalar(r + 0.03); m.quaternion.setFromUnitVectors(new V(0, 1, 0), n); grp.add(m);
      if (i < flowers) {
        const f = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.6, 6), new THREE.MeshLambertMaterial({ color: 0xffa8d8, flatShading: true }));
        f.position.copy(n).multiplyScalar(r + 0.35); f.quaternion.setFromUnitVectors(new V(0, 1, 0), n); grp.add(f);
      }
    }
    scene.add(grp); planets.push({ c, r, mesh: grp });
  }
  makePlanet(new V(0, 0, 0), 12, 0x2f8f9a, 16, 5);
  makePlanet(new V(28, 0, 0), 5, 0x3a9a6a, 6, 3);

  // launch pads (lotus bounce pads)
  const padDefs: { planet: number; n: THREE.Vector3; m: THREE.Mesh }[] = [];
  function addPad(pi: number, n: THREE.Vector3) {
    n.normalize(); const pl = planets[pi];
    const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 16), new THREE.MeshBasicMaterial({ color: 0xff7bd0 }));
    m.position.copy(pl.c).addScaledVector(n, pl.r + 0.08); m.quaternion.setFromUnitVectors(new V(0, 1, 0), n); scene.add(m);
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: 0xfff0a0 }));
    ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; m.add(ring);
    padDefs.push({ planet: pi, n, m });
  }
  addPad(0, new V(1, 0, 0.18)); // shoots toward the small planet
  addPad(1, new V(-0.8, 0.1, -0.7)); // shoots back toward home (approx.)

  // ---------- Sensei ----------
  const rig = buildSensei(); const senseiRoot = new THREE.Group(); senseiRoot.add(rig.root); rig.root.scale.setScalar(SCALE);
  rig.root.position.set(0, 0, 0); scene.add(senseiRoot);
  const ring = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 32), new THREE.MeshBasicMaterial({ color: 0xcfe, transparent: true, opacity: 0.8 }));
  ring.rotation.x = Math.PI / 2; ring.position.y = 1.0; ring.visible = false; senseiRoot.add(ring);

  const player = {
    p: new V(0, 12, 0), v: new V(), face: new V(0, 0, -1), grounded: false, planet: 0,
    spin: 0, spinCd: 0, stun: 0, padCd: 0, jumpBuf: 0, coyote: 0, anim: 0, spinAngle: 0, faceAngleOffset: 0,
  };
  const spawn = new V(0, 12.01, 6).normalize().multiplyScalar(12.01);
  player.p.copy(spawn); player.face.set(0, 0, -1);

  // ---------- spores ----------
  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(160,255,215,1)'); gr.addColorStop(0.4, 'rgba(120,255,200,.35)'); gr.addColorStop(1, 'rgba(120,255,200,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();
  const orbs: Orb[] = [];
  function addOrb(pi: number, dir: THREE.Vector3, h = 1.8) {
    const pl = planets[pi]; const n = dir.clone().normalize();
    const g = new THREE.Group();
    g.add(new THREE.Mesh(new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: 0xa8ffe0 })));
    const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(1.8); g.add(sp);
    g.position.copy(pl.c).addScaledVector(n, pl.r + h); scene.add(g);
    orbs.push({ m: g, p: g.position.clone(), got: false });
  }
  const orbDirs = [[0, 1, 0.35], [0.7, 0.7, 0.2], [-0.7, 0.7, 0.1], [0.1, 0.5, -1], [-0.8, 0.2, -0.7], [0.9, -0.1, -0.6], [-1, -0.2, 0.3], [0.2, -1, 0.1], [0.6, 0.3, 0.9], [-0.4, 0.4, 1]];
  orbDirs.forEach(d => addOrb(0, new V(...d)));
  [[0, 1, 0], [-0.8, 0.6, 0.3], [0.2, 0.3, -1]].forEach(d => addOrb(1, new V(...d)));
  const total = orbs.length; let collected = 0;
  const elCount = document.getElementById('count')!, elTotal = document.getElementById('total')!, elMsg = document.getElementById('msg')!;
  elTotal.textContent = String(total);
  const say = (s: string, ms = 4000) => { elMsg.textContent = s; setTimeout(() => { if (elMsg.textContent === s) elMsg.textContent = ''; }, ms); };
  say('Move: WASD/Arrows or stick • Jump: Space • Spin: Shift/J • Camera: drag or Q/E', 8000);

  // ---------- glitch enemies ----------
  const glitches: Glitch[] = [];
  function addGlitch(pi: number, a: THREE.Vector3, b: THREE.Vector3, th: number, sp: number) {
    const g = new THREE.Group(); const shards: THREE.Mesh[] = [];
    const cols = [0xff2bd6, 0x2bf0ff, 0x1a1a22, 0xf8ff3a];
    for (let i = 0; i < 9; i++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.4 + Math.random() * 0.4, 0.3 + Math.random() * 0.5, 0.4), new THREE.MeshBasicMaterial({ color: cols[i % 4] }));
      m.userData.o = new V().randomDirection().multiplyScalar(0.35); m.position.copy(m.userData.o); g.add(m); shards.push(m);
    }
    scene.add(g); glitches.push({ g, planet: pi, a: a.normalize(), b: b.normalize(), th, sp, alive: true, t: 0, shards });
  }
  addGlitch(0, new V(0, 0, 1), new V(1, 0, 0), 0, 0.35);
  addGlitch(0, new V(0, 1, 0), new V(-1, 0, 0), 1.5, -0.3);
  addGlitch(1, new V(0, 0, 1), new V(0, 1, 0), 0, 0.6);
  const glitchPos = (e: Glitch) => { const pl = planets[e.planet]; return new V().copy(e.a).multiplyScalar(Math.cos(e.th)).addScaledVector(e.b, Math.sin(e.th)).multiplyScalar(pl.r + 0.8).add(pl.c); };

  // ---------- camera state ----------
  const camFwd = new V(0, 0, -1), camUp = new V(0, 1, 0), tmp = new V(), tmp2 = new V(), tmp3 = new V();
  const camPos = new V(0, 20, 12); let camInit = false;
  const upAt = (p: THREE.Vector3, out: THREE.Vector3) => {
    let best = 0, bd = 1e9;
    planets.forEach((pl, i) => { const d = p.distanceTo(pl.c) - pl.r; if (d < bd) { bd = d; best = i; } });
    player.planet = best; return out.copy(p).sub(planets[best].c).normalize();
  };
  const up = new V();

  function respawn() { player.p.copy(spawn); player.v.set(0, 0, 0); player.stun = 0; }

  const clock = new THREE.Clock(); let time = 0;
  function step(dt: number) {
    time += dt; pollAxes();
    const pl0 = planets[player.planet];
    upAt(player.p, up); const pl = planets[player.planet]; void pl0;
    // transport camera heading along with the player's up
    camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.copy(tmp.set(1, 0, 0).cross(up)).cross(up).negate(); camFwd.normalize();
    if (input.camYaw !== 0) { camFwd.applyAxisAngle(up, -input.camYaw); input.camYaw = 0; }
    const right = tmp.copy(camFwd).cross(up).normalize();

    // timers
    player.spinCd = Math.max(0, player.spinCd - dt); player.stun = Math.max(0, player.stun - dt); player.padCd = Math.max(0, player.padCd - dt);
    player.coyote = player.grounded ? 0.12 : Math.max(0, player.coyote - dt);
    if (input.jump) { player.jumpBuf = 0.15; input.jump = false; } else player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    if (input.spin) { if (player.spin <= 0 && player.spinCd <= 0) { player.spin = SPIN_T; player.spinAngle = 0; } input.spin = false; }

    // movement
    const ctl = player.stun > 0 ? 0 : 1;
    const want = tmp2.set(0, 0, 0).addScaledVector(camFwd, input.y * ctl).addScaledVector(right, input.x * ctl);
    const mag = Math.min(1, want.length());
    let vn = player.v.dot(up);
    const vt = tmp3.copy(player.v).addScaledVector(up, -vn);
    const target = want.multiplyScalar(RUN);
    const acc = (mag > 0 ? (player.grounded ? 60 : 22) : (player.grounded ? 50 : 3)) * dt;
    const dv = target.sub(vt); const dl = dv.length();
    if (dl > acc) dv.multiplyScalar(acc / dl);
    vt.add(dv);
    if (mag > 0.1) { // face movement direction
      const w = tmp.copy(camFwd).multiplyScalar(input.y).addScaledVector(right, input.x).normalize();
      player.face.lerp(w, 1 - Math.exp(-16 * dt)).addScaledVector(up, 0);
    }
    player.face.addScaledVector(up, -player.face.dot(up)); if (player.face.lengthSq() < 1e-4) player.face.copy(camFwd); player.face.normalize();

    // jump
    if (player.jumpBuf > 0 && player.coyote > 0 && player.stun <= 0) { vn = JUMP; player.grounded = false; player.coyote = 0; player.jumpBuf = 0; }
    vn -= G * dt;
    player.v.copy(vt).addScaledVector(up, vn);
    player.p.addScaledVector(player.v, dt);

    // ground collision against nearest planet sphere
    upAt(player.p, up);
    const gpl = planets[player.planet];
    const dist = player.p.distanceTo(gpl.c);
    if (dist <= gpl.r + 0.0) {
      player.p.copy(gpl.c).addScaledVector(up, gpl.r);
      const n = player.v.dot(up); if (n < 0) player.v.addScaledVector(up, -n);
      player.grounded = true;
    } else player.grounded = dist < gpl.r + 0.06 && player.v.dot(up) <= 0.01;

    // pads
    for (const pd of padDefs) {
      if (player.padCd > 0) break;
      const pp = planets[pd.planet];
      if (player.planet === pd.planet && player.p.distanceTo(tmp.copy(pp.c).addScaledVector(pd.n, pp.r)) < 1.3 && player.p.distanceTo(pp.c) < pp.r + 0.8) {
        player.v.copy(pd.n).multiplyScalar(PAD); player.grounded = false; player.padCd = 0.6; say('Lotus launch!', 1500);
      }
    }

    // spin
    if (player.spin > 0) {
      player.spin -= dt; player.spinAngle += (Math.PI * 2 / SPIN_T) * dt;
      if (player.spin <= 0) { player.spin = 0; player.spinCd = 0.2; player.spinAngle = 0; }
    }
    ring.visible = player.spin > 0;

    // collect
    for (const o of orbs) if (!o.got && o.p.distanceTo(player.p) < 2.0) {
      o.got = true; o.m.visible = false; collected++; elCount.textContent = String(collected);
      if (collected === total) say('All Lotus Spores gathered! The Gates of Tobyworld shimmer… (prototype complete)', 9000);
    }
    // glitches
    const tPos = tmp.copy(player.p).addScaledVector(up, 1.1);
    for (const e of glitches) {
      if (!e.alive) {
        e.t += dt; e.shards.forEach(s => { s.position.addScaledVector(s.userData.o, dt * 14); s.scale.setScalar(Math.max(0, 1 - e.t * 2)); });
        if (e.t > 0.55) e.g.visible = false; continue;
      }
      e.th += e.sp * dt; const gp = glitchPos(e); e.g.position.copy(gp);
      e.g.quaternion.setFromUnitVectors(new V(0, 1, 0), gp.clone().sub(planets[e.planet].c).normalize());
      e.shards.forEach((s, i) => { s.position.copy(s.userData.o).multiplyScalar(1 + Math.sin(time * 18 + i) * 0.25); s.visible = Math.sin(time * 40 + i * 3) > -0.8; });
      const d = gp.distanceTo(tPos);
      if (player.spin > 0 && d < 3.2) { e.alive = false; e.t = 0; say('Glitch purged!', 1500); }
      else if (d < 1.5 && player.stun <= 0) {
        const away = tPos.clone().sub(gp).addScaledVector(up, -tPos.clone().sub(gp).dot(up)).normalize();
        player.v.copy(away).multiplyScalar(11).addScaledVector(up, 9); player.stun = 0.6; player.grounded = false; say('Hacker glitch! Spin to purge it.', 1800);
      }
    }
    if (player.p.length() > 90) respawn();

    // Sensei pose
    const z = player.face, y = up, x = new V().crossVectors(y, z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, z.clone().crossVectors(x, y).normalize());
    senseiRoot.position.copy(player.p); senseiRoot.quaternion.setFromRotationMatrix(m);
    rig.root.rotation.y = player.spinAngle;
    const speed = vt.length(); player.anim += dt * (4 + speed * 1.1);
    const swing = player.grounded ? Math.min(1, speed / RUN) : 0.0;
    const bob = Math.sin(time * 2.6) * 0.07;
    rig.body.position.y = -0.05 + (swing > 0.05 ? Math.abs(Math.sin(player.anim)) * 0.18 * swing : bob);
    rig.legL.rotation.x = Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : 0.5);
    rig.legR.rotation.x = -Math.sin(player.anim) * 0.8 * swing - (player.grounded ? 0 : 0.3);
    rig.armL.rotation.x = -Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : -1.2 + (player.spin > 0 ? 0.6 : 0));
    rig.armR.rotation.x = Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : -1.2);
    if (player.spin > 0) { rig.armL.rotation.z = 1.1; rig.armR.rotation.z = -1.1; } else { rig.armL.rotation.z = 0; rig.armR.rotation.z = 0; }
    rig.head.position.y = player.grounded && swing < 0.05 ? Math.sin(time * 2.6 + 0.6) * 0.04 : 0;

    // orbs spin
    orbs.forEach((o, i) => { if (!o.got) { o.m.rotation.y = time * 2 + i; o.m.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.1); } });
    padDefs.forEach((pd, i) => { pd.m.scale.y = 1 + Math.sin(time * 4 + i) * 0.15; });

    // camera
    camUp.lerp(up, 1 - Math.exp(-7 * dt)).normalize();
    const cf = tmp.copy(camFwd).addScaledVector(camUp, -camFwd.dot(camUp)).normalize();
    const focus = tmp2.copy(player.p).addScaledVector(camUp, 1.3);
    const wantPos = tmp3.copy(focus).addScaledVector(camUp, 3.6).addScaledVector(cf, -6.2);
    if (!camInit) { camPos.copy(wantPos); camInit = true; } else camPos.lerp(wantPos, 1 - Math.exp(-10 * dt));
    camera.position.copy(camPos); camera.up.copy(camUp); camera.lookAt(focus);
  }

  // test/debug hook
  (window as any).__game = { player, planets, orbs, glitches, step, get collected() { return collected; }, senseiRoot, camera };

  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 1 / 30); step(dt); renderer.render(scene, camera); });
}
