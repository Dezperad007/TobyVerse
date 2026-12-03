import * as THREE from 'three';
import { buildSensei, SENSEI_HEIGHT } from './sensei';
import { input, initInput, pollAxes } from './input';
import { WORLDS, GATES, type WorldDef, type PortalDef } from './worlds';
import { Planet, makeLabel, type Spot } from './planets';
import { save, persist, totalSpores } from './save';
import { sfx, toggleMute, isMuted, unlockAudio } from './audio';

const V = THREE.Vector3;
const Yv = new V(0, 1, 0);
const SCALE = 2.1 / SENSEI_HEIGHT;
const G = 26, RUN = 9, JUMP = 10.5, PAD = 21, SPIN_T = 0.5;

interface Orb { m: THREE.Object3D; p: THREE.Vector3; kind: 'spore' | 'key'; idx: number; got: boolean }
interface Glitch { g: THREE.Group; planet: number; path: 'orbit' | 'ring'; a: THREE.Vector3; b: THREE.Vector3; th: number; sp: number; hp: number; alive: boolean; t: number; shards: THREE.Mesh[]; shadow: boolean; lastHit: number; flash: number }
interface Pad { m: THREE.Mesh; planet: number; p: THREE.Vector3; n: THREE.Vector3; power: number; kind: 'launch' | 'bounce'; needs?: string; mat: THREE.MeshBasicMaterial }
interface HackNode { g: THREE.Group; planet: number; p: THREE.Vector3; hits: number; need: number; lastHit: number; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial; done: boolean; planetId: string; flash: number }
interface Portal { def: PortalDef; group: THREE.Group; center: THREE.Vector3; locked: string | null; disc: THREE.Mesh }

export function startGame(canvas: HTMLCanvasElement) {
  initInput();
  const $ = (id: string) => document.getElementById(id)!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0818); scene.fog = new THREE.Fog(0x0a0818, 70, 190);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 400);
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); };
  addEventListener('resize', resize); resize();
  scene.add(new THREE.HemisphereLight(0xbfe9ff, 0x2a2050, 1.1));
  const sun = new THREE.DirectionalLight(0xfff2d0, 2.2); sun.position.set(30, 50, 20); scene.add(sun);
  { const n = 700, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new V().randomDirection().multiplyScalar(180 + Math.random() * 40); a.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false }))); }

  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); return new THREE.CanvasTexture(c); })();

  // ---------- Sensei (model unchanged) ----------
  const rig = buildSensei(); const senseiRoot = new THREE.Group(); senseiRoot.add(rig.root); rig.root.scale.setScalar(SCALE); scene.add(senseiRoot);
  const spinRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 32), new THREE.MeshBasicMaterial({ color: 0xccffee, transparent: true, opacity: 0.8 }));
  spinRing.rotation.x = Math.PI / 2; spinRing.position.y = 1.0; spinRing.visible = false; senseiRoot.add(spinRing);

  const player = { p: new V(), v: new V(), face: new V(0, 0, -1), grounded: false, planet: 0, spin: 0, spinId: 0, spinCd: 0, stun: 0, padCd: 0, jumpBuf: 0, coyote: 0, anim: 0, spinAngle: 0 };

  // ---------- world state ----------
  let world: WorldDef = WORLDS.hub; let wg = new THREE.Group(); scene.add(wg);
  let planets: Planet[] = []; let orbs: Orb[] = []; let glitches: Glitch[] = []; let pads: Pad[] = []; let nodes: HackNode[] = []; let portals: Portal[] = [];
  let time = 0, portalCd = 0, loading = false, paused = false, camInit = false, hubTotalLabel: THREE.Sprite | null = null;
  const camFwd = new V(0, 0, -1), camUp = new V(0, 1, 0), camPos = new V(), up = new V();
  const t1 = new V(), t2 = new V(), t3 = new V(), nTmp = new V();
  const elMsg = $('msg');
  const say = (s: string, ms = 3500) => { elMsg.textContent = s; setTimeout(() => { if (elMsg.textContent === s) elMsg.textContent = ''; }, ms); };

  function nearest(p: THREE.Vector3, outN: THREE.Vector3): { i: number; d: number } {
    let bi = 0, bd = 1e9;
    planets.forEach((pl, i) => { const d = pl.sdf(p, nTmp); if (d < bd) { bd = d; bi = i; outN.copy(nTmp); } });
    return { i: bi, d: bd };
  }
  function disposeGroup(g: THREE.Object3D) {
    g.traverse(o => { const m = o as THREE.Mesh; m.geometry?.dispose(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mt)) mt.forEach(x => x.dispose()); else mt?.dispose(); });
  }
  const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
  const faceToward = (o: THREE.Object3D, n: THREE.Vector3, target: THREE.Vector3) => {
    const z = target.clone().sub(o.position); z.addScaledVector(n, -z.dot(n)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(n, -n.z);
    z.normalize(); const x = new V().crossVectors(n, z).normalize();
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n).normalize()));
  };
  const orient = (o: THREE.Object3D, n: THREE.Vector3) => o.quaternion.setFromUnitVectors(Yv, n);

  function updateHud() {
    $('worldName').textContent = `${world.name} — ${world.subtitle}`;
    const sp = orbs.filter(o => o.kind === 'spore'); $('count').textContent = String(sp.filter(o => o.got).length); $('total').textContent = String(sp.length);
    ($('spores') as HTMLElement).style.display = sp.length ? '' : 'none';
    $('grand').textContent = String(totalSpores());
    $('gates').textContent = 'Gates: ' + GATES.map(g => (save.gates[g.world] ? '◆' : '◇') + ' ' + g.short).join('   ');
    $('bMute').textContent = isMuted() ? 'SFX OFF' : 'SFX ON';
  }

  function loadWorld(id: string, from?: string) {
    world = WORLDS[id]; elMsg.textContent = '';
    disposeGroup(wg); scene.remove(wg); wg = new THREE.Group(); scene.add(wg);
    planets = []; orbs = []; glitches = []; pads = []; nodes = []; portals = []; hubTotalLabel = null;
    (scene.background as THREE.Color).setHex(world.sky); (scene.fog as THREE.Fog).color.setHex(world.sky);

    planets = world.planets.map(pd => new Planet(pd, !!save.restored[`${world.id}:${pd.id}`]));
    planets.forEach(pl => wg.add(pl.group));
    const faceTarget = planets.length ? planets[world.spawn.planet].spot(world.spawn.spot).p : new V();

    // collectibles
    world.orbs.forEach((od, idx) => {
      const got = od.kind === 'key' ? !!save.gates[world.id] : (save.spores[world.id] || []).includes(idx);
      const { p, n } = planets[od.planet].spot(od.spot); const key = od.kind === 'key';
      const grp = new THREE.Group();
      const col = key ? 0xffd86b : 0xa8ffe0;
      grp.add(new THREE.Mesh(key ? new THREE.IcosahedronGeometry(0.6) : new THREE.OctahedronGeometry(0.32), new THREE.MeshBasicMaterial({ color: col })));
      const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); sp.scale.setScalar(key ? 3.4 : 1.8); grp.add(sp);
      if (key) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: col })); r.name = 'keyring'; grp.add(r); }
      const pos = p.clone().addScaledVector(n, key ? 2.1 : 1.8); grp.position.copy(pos); grp.visible = !got; wg.add(grp);
      orbs.push({ m: grp, p: pos, kind: od.kind, idx, got });
    });

    // launch / bounce pads
    world.pads.forEach(pd => {
      const { p, n } = planets[pd.planet].spot(pd.spot); const bounce = pd.kind === 'bounce';
      const mat = new THREE.MeshBasicMaterial({ color: bounce ? 0xffa23a : 0xff7bd0 });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 16), mat);
      m.position.copy(p).addScaledVector(n, 0.08); orient(m, n); wg.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: bounce ? 0xfff0a0 : 0xfff0a0 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; m.add(ring);
      pads.push({ m, planet: pd.planet, p: p.clone(), n: n.clone(), power: pd.power ?? PAD, kind: pd.kind, needs: pd.needs, mat });
    });

    // glitch enemies
    world.glitches.forEach(gd => {
      const shadow = !!gd.shadow; const pl = planets[gd.planet];
      if (shadow && pl.restored) return;
      const g = new THREE.Group(); const shards: THREE.Mesh[] = []; const tough = (gd.hp ?? 1) > 1;
      const cols = tough ? [0xff2040, 0x1a0030, 0xff2bd6, 0x000000] : [0xff2bd6, 0x2bf0ff, 0x1a1a22, 0xf8ff3a];
      for (let i = 0; i < 9; i++) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(0.4 + Math.random() * 0.4, 0.3 + Math.random() * 0.5, 0.4), new THREE.MeshBasicMaterial({ color: cols[i % 4] }));
        m.userData.o = new V().randomDirection().multiplyScalar(tough ? 0.5 : 0.35); m.position.copy(m.userData.o); g.add(m); shards.push(m);
      }
      if (tough) g.scale.setScalar(1.35);
      wg.add(g);
      glitches.push({ g, planet: gd.planet, path: gd.path, a: new V(...(gd.a ?? [0, 0, 1])).normalize(), b: new V(...(gd.b ?? [1, 0, 0])).normalize(), th: gd.th, sp: gd.sp, hp: gd.hp ?? 1, alive: true, t: 0, shards, shadow, lastHit: -1, flash: 0 });
    });

    // hack nodes (shadow terminals)
    world.nodes.forEach(nd => {
      const pl = planets[nd.planet]; const { p, n } = pl.spot(nd.spot); const done = pl.restored;
      const g = new THREE.Group(); g.position.copy(p); orient(g, n); wg.add(g);
      const base = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.4, 1.4), new THREE.MeshBasicMaterial({ color: 0x15121f })); base.position.y = 0.2; g.add(base);
      const pillar = new THREE.Mesh(new THREE.BoxGeometry(0.7, 1.9, 0.7), new THREE.MeshBasicMaterial({ color: 0x241a38 })); pillar.position.y = 1.3; g.add(pillar);
      const mat = new THREE.MeshBasicMaterial({ color: done ? 0x66ffb0 : 0xff2bd6 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 28), mat); ring.position.y = 2.7; g.add(ring);
      const spiral = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath();
        for (let a = 0; a < 14; a += 0.1) { const r = 4 + a * 4; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke(); const t = new THREE.CanvasTexture(c);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: done ? 0x66ffb0 : 0xff2bd6, transparent: true, depthWrite: false })); s.scale.setScalar(1.3); return s; })();
      spiral.position.y = 2.7; g.add(spiral);
      const lab = at(makeLabel(done ? 'NODE RESTORED' : 'HACK NODE', done ? '#66ffb0' : '#ff5be0', 3.6, done ? 'shadow lifted' : 'spin it to hack back'), 0, 4.2, 0); g.add(lab); g.userData.lab = lab; g.userData.spiral = spiral;
      nodes.push({ g, planet: nd.planet, p: p.clone(), hits: done ? nd.hits : 0, need: nd.hits, lastHit: -1, ring, mat, done, planetId: nd.planetId, flash: 0 });
    });

    // portals
    world.portals.forEach(pd => {
      const target = WORLDS[pd.to]; let locked: string | null = null;
      if (target.soon) locked = 'Coming soon';
      else if (target.requires && !save.gates[target.requires]) locked = `Sealed — unlock ${GATES.find(g => g.world === target.requires)!.name}`;
      const { p, n } = planets[pd.planet].spot(pd.spot);
      const group = new THREE.Group(); group.position.copy(p).addScaledVector(n, 1.9); faceToward(group, n, faceTarget);
      const col = locked ? 0x555a66 : pd.color;
      const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.14, 10, 36), new THREE.MeshBasicMaterial({ color: col })); group.add(ring);
      const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: locked ? 0.12 : 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); group.add(disc);
      for (const sx of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.9, 0.3), new THREE.MeshLambertMaterial({ color: 0x8892a4, flatShading: true })); pil.position.set(sx * 1.5, -0.9, 0); group.add(pil); }
      group.add(at(makeLabel(pd.label, locked ? "#9aa4b4" : "#ffffff", 4, locked ?? 'Walk in to travel'), 0, 2.9, 0));
      wg.add(group); portals.push({ def: pd, group, center: group.position.clone(), locked, disc });
    });

    if (world.id === "hub") buildHub(faceTarget);

    // spawn
    const arrive = from && portals.find(pt => pt.def.to === from);
    const sp = arrive ? ((): { p: THREE.Vector3; n: THREE.Vector3 } => { const s = planets[arrive.def.planet].spot(arrive.def.spot); const tg = new V().crossVectors(s.n, new V(0, 0, 1)); if (tg.lengthSq() < 0.01) tg.set(1, 0, 0); tg.normalize(); const pos = s.p.clone().addScaledVector(tg, 4.2); const nn = new V(); const pl = planets[arrive.def.planet]; const dd = pl.sdf(pos, nn); pos.addScaledVector(nn, -dd); return { p: pos, n: nn }; })()
      : planets[world.spawn.planet].spot(world.spawn.spot);
    player.p.copy(sp.p); player.v.set(0, 0, 0); player.stun = 0; player.spin = 0; player.grounded = true; player.planet = world.spawn.planet;
    up.copy(sp.n); camUp.copy(sp.n);
    if (world.spawn.look && !arrive) { camFwd.copy(planets[world.spawn.planet].spot(world.spawn.look).p).sub(sp.p); camFwd.addScaledVector(sp.n, -camFwd.dot(sp.n)); }
    else { camFwd.crossVectors(sp.n, new V(1, 0, 0)); if (camFwd.lengthSq() < 0.01) camFwd.crossVectors(sp.n, new V(0, 0, 1)); }
    if (camFwd.lengthSq() < 1e-4) camFwd.set(0, 0, -1).addScaledVector(sp.n, sp.n.z); camFwd.normalize(); player.face.copy(camFwd);
    camInit = false; portalCd = 1.6;
    updateHud();
    (window as any).__world = world.id;

    if (world.intro && !save.intro[world.id]) {
      save.intro[world.id] = true; persist();
      $('cardWho').textContent = world.intro.who; $('cardNote').textContent = '(' + world.intro.note + ')'; $('cardText').textContent = world.intro.text; $('cardHint').textContent = world.intro.hint;
      $('card').classList.add('show'); paused = true;
    } else if (world.id === 'hub') say('Welcome to the Still-Water Garden. Walk into a portal to travel. Gates open when you find each world\u2019s key.', 7000);
    else say('Move: WASD/Arrows or stick • Jump: Space • Spin: Shift/J • Camera: drag or Q/E • Hub: H', 6000);
  }

  function buildHub(faceTarget: THREE.Vector3) {
    const pl = planets[0]; const place = (o: THREE.Object3D, s: Spot, lift = 0) => { const { p, n } = pl.spot(s); o.position.copy(p).addScaledVector(n, lift); orient(o, n); wg.add(o); return { p, n }; };
    // observatory
    const obs = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 1.4, 16), new THREE.MeshLambertMaterial({ color: 0xcfd8e6, flatShading: true })); base.position.y = 0.7; obs.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fd8ff, flatShading: true })); dome.position.y = 1.4; obs.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x06142a })); slit.position.set(0, 2.5, 1.2); slit.rotation.x = -0.5; obs.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 8), new THREE.MeshLambertMaterial({ color: 0xffd86b })); scope.position.set(0, 3.2, 1.2); scope.rotation.x = 1.0; obs.add(scope);
    place(obs, { dir: [0.5, 0.55, -1] });
    // mirror pond
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0x8fd8ff })); mirror.rotation.x = -Math.PI / 2; const mg = new THREE.Group(); mg.add(mirror); mirror.position.y = 0.06; place(mg, { dir: [-0.85, 0.3, -0.6] });
    // gate monuments (lit when the world's key is collected)
    GATES.forEach((gt, i) => {
      const on = !!save.gates[gt.world]; const g = new THREE.Group();
      const stone = new THREE.MeshLambertMaterial({ color: 0x7c8598, flatShading: true });
      for (const sx of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.6), stone); pil.position.set(sx * 1.4, 1.6, 0); g.add(pil); }
      const lin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.7), stone); lin.position.y = 3.4; g.add(lin);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), new THREE.MeshBasicMaterial({ color: on ? 0x4fb4fe : 0x1a2230, transparent: true, opacity: on ? 0.55 : 0.5, side: THREE.DoubleSide, blending: on ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })); glow.position.y = 1.6; g.add(glow);
      g.add(at(makeLabel(`GATE ${i + 1} · ${gt.short}`, on ? '#7fd0ff' : '#8a93a6', 3.6, on ? 'UNLOCKED' : 'sealed'), 0, 4.6, 0));
      const dirs: [number, number, number][] = [[-0.6, 0.75, 0.8], [0, 0.85, 0.7], [0.6, 0.75, 0.8]];
      const { n } = place(g, { dir: dirs[i] }); faceToward(g, n, faceTarget);
      g.userData.gate = gt.world;
    });
    hubTotalLabel = makeLabel(`Total Lotus Spores: ${totalSpores()}`, '#ffd86b', 4);
    const grp = new THREE.Group(); grp.add(hubTotalLabel); hubTotalLabel.position.y = 3.5; place(grp, { dir: [0.45, 0.2, 1] });
    const fic = makeLabel('Fan-made fiction · not official', '#9fb4cc', 5); const fg = new THREE.Group(); fg.add(fic); fic.position.y = 1.2; place(fg, { dir: [0.1, -0.1, -1] });
  }

  // ---------- transitions ----------
  function go(id: string) {
    if (loading) return; loading = true; const from = world.id; sfx('portal');
    $('fade').classList.add('on');
    setTimeout(() => { loadWorld(id, from); setTimeout(() => { $('fade').classList.remove('on'); loading = false; }, 60); }, 320);
  }

  // ---------- simulation ----------
  const glitchSpot = (e: Glitch) => {
    const pl = planets[e.planet];
    const s: Spot = e.path === 'ring' ? { a: e.th, b: Math.PI / 2 } : { dir: (() => { const v = new V().copy(e.a).multiplyScalar(Math.cos(e.th)).addScaledVector(e.b, Math.sin(e.th)); return [v.x, v.y, v.z] as [number, number, number]; })() };
    return pl.spot(s);
  };
  const burst = (e: Glitch) => { e.alive = false; e.t = 0; };
  const mushNeeds = (id: string) => planets.find(p => p.def.id === id)?.restored ?? true;

  function step(dt: number) {
    time += dt; pollAxes();
    planets.forEach(pl => pl.update(dt, time));
    const hackedHere = planets[player.planet]?.hackedActive;
    $('glitchfx').classList.toggle('on', !!hackedHere);
    if (paused || loading) { cameraUpdate(dt); return; }

    const ni = nearest(player.p, up); player.planet = ni.i;
    camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.copy(t1.set(1, 0, 0).cross(up)).cross(up).negate(); camFwd.normalize();
    if (input.camYaw !== 0) { camFwd.applyAxisAngle(up, -input.camYaw); input.camYaw = 0; }
    const right = t1.copy(camFwd).cross(up).normalize();

    player.spinCd = Math.max(0, player.spinCd - dt); player.stun = Math.max(0, player.stun - dt); player.padCd = Math.max(0, player.padCd - dt); portalCd = Math.max(0, portalCd - dt);
    const wasGrounded = player.grounded;
    player.coyote = player.grounded ? 0.12 : Math.max(0, player.coyote - dt);
    if (input.jump) { player.jumpBuf = 0.15; input.jump = false; } else player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    if (input.spin) { if (player.spin <= 0 && player.spinCd <= 0) { player.spin = SPIN_T; player.spinAngle = 0; player.spinId++; sfx('spin'); } input.spin = false; }

    const ctl = player.stun > 0 ? 0 : 1;
    const want = t2.set(0, 0, 0).addScaledVector(camFwd, input.y * ctl).addScaledVector(right, input.x * ctl);
    const mag = Math.min(1, want.length());
    let vn = player.v.dot(up);
    const vt = t3.copy(player.v).addScaledVector(up, -vn);
    const target = want.multiplyScalar(RUN);
    const acc = (mag > 0 ? (player.grounded ? 60 : 22) : (player.grounded ? 50 : 3)) * dt;
    const dv = target.sub(vt); const dl = dv.length(); if (dl > acc) dv.multiplyScalar(acc / dl);
    vt.add(dv);
    if (mag > 0.1) { const w = new V().copy(camFwd).multiplyScalar(input.y).addScaledVector(right, input.x).normalize(); player.face.lerp(w, 1 - Math.exp(-16 * dt)); }
    player.face.addScaledVector(up, -player.face.dot(up)); if (player.face.lengthSq() < 1e-4) player.face.copy(camFwd); player.face.normalize();

    let jumped = false;
    if (player.jumpBuf > 0 && player.coyote > 0 && player.stun <= 0) { vn = JUMP; player.grounded = false; player.coyote = 0; player.jumpBuf = 0; jumped = true; sfx('jump'); }
    vn -= G * dt;
    player.v.copy(vt).addScaledVector(up, vn); player.p.addScaledVector(player.v, dt);

    // ground contact against nearest planet (sphere / rounded cube / torus via signed distance)
    const n2 = nearest(player.p, up); player.planet = n2.i;
    const vnow = player.v.dot(up);
    if (n2.d <= 0) { player.p.addScaledVector(up, -n2.d); if (vnow < 0) player.v.addScaledVector(up, -vnow); player.grounded = true; }
    else if (wasGrounded && !jumped && vnow < 4 && n2.d < 0.35) { player.p.addScaledVector(up, -n2.d); player.v.addScaledVector(up, -vnow); player.grounded = true; } // stick to convex edges
    else player.grounded = n2.d < 0.06 && vnow <= 0.01;

    // pads (launch / bounce)
    for (const pd of pads) {
      pd.mat.color.setHex(pd.needs && !mushNeeds(pd.needs) ? 0x3a3344 : pd.kind === 'bounce' ? 0xffa23a : 0xff7bd0);
      if (player.padCd > 0 || player.planet !== pd.planet || !player.grounded) continue;
      if (player.p.distanceTo(pd.p) < 1.3) {
        if (pd.needs && !mushNeeds(pd.needs)) { player.padCd = 1.2; say('The pad is shadow-locked. Hack back the node first!', 2500); continue; }
        player.v.copy(pd.n).multiplyScalar(pd.power); player.grounded = false; player.padCd = pd.kind === 'bounce' ? 0.4 : 0.6; sfx('launch'); if (pd.kind === 'launch') say('Lotus launch!', 1200);
      }
    }
    // portals
    if (portalCd <= 0) for (const pt of portals) {
      if (t1.copy(player.p).addScaledVector(up, 1.0).distanceTo(pt.center) < 1.8) {
        if (pt.locked) { portalCd = 2; say(pt.locked, 3000); } else { portalCd = 3; go(pt.def.to); break; }
      }
    }

    if (player.spin > 0) { player.spin -= dt; player.spinAngle += (Math.PI * 2 / SPIN_T) * dt; if (player.spin <= 0) { player.spin = 0; player.spinCd = 0.2; player.spinAngle = 0; } }
    spinRing.visible = player.spin > 0;

    // collect
    for (const o of orbs) if (!o.got && o.p.distanceTo(player.p) < 2.0) {
      o.got = true; o.m.visible = false;
      if (o.kind === 'spore') { (save.spores[world.id] ||= []).push(o.idx); sfx('collect'); persist(); updateHud(); const left = orbs.filter(x => x.kind === 'spore' && !x.got).length; if (!left) say('All Lotus Spores gathered here!', 4000); }
      else { save.gates[world.id] = true; persist(); updateHud(); sfx('key'); say(`${world.keyName} found! ${GATES.find(g => g.world === world.id)?.name} is open. Return to the Still-Water Garden.`, 8000); }
    }

    // glitches
    const tPos = t1.copy(player.p).addScaledVector(up, 1.1);
    for (const e of glitches) {
      if (!e.alive) { e.t += dt; e.shards.forEach(s => { s.position.addScaledVector(s.userData.o, dt * 14); s.scale.setScalar(Math.max(0, 1 - e.t * 2)); }); if (e.t > 0.55) e.g.visible = false; continue; }
      e.th += e.sp * dt; e.flash = Math.max(0, e.flash - dt);
      const sp = glitchSpot(e); const gp = sp.p.clone().addScaledVector(sp.n, 0.8); e.g.position.copy(gp); orient(e.g, sp.n);
      e.shards.forEach((s, i) => { s.position.copy(s.userData.o).multiplyScalar(1 + Math.sin(time * 18 + i) * 0.25); s.visible = e.flash > 0 ? Math.sin(time * 80) > 0 : Math.sin(time * 40 + i * 3) > -0.8; });
      const d = gp.distanceTo(tPos);
      if (player.spin > 0 && d < 3.2 && e.lastHit !== player.spinId) {
        e.lastHit = player.spinId; e.hp--; e.flash = 0.4;
        if (e.hp <= 0) { burst(e); sfx('purge'); say('Glitch purged!', 1500); } else { sfx('hit'); say('Shadow armor cracked — spin again!', 1800); e.th -= Math.sign(e.sp) * 0.15; }
      } else if (d < 1.5 && player.stun <= 0 && e.flash <= 0) {
        const diff = tPos.clone().sub(gp); const away = diff.addScaledVector(up, -diff.dot(up)).normalize();
        player.v.copy(away).multiplyScalar(11).addScaledVector(up, 9); player.stun = 0.6; player.grounded = false; sfx('hit'); say('Hacker glitch! Spin to purge it.', 1800);
      }
    }
    // hack nodes
    for (const nd of nodes) {
      nd.ring.rotation.z += dt * (nd.done ? 1 : 3); nd.flash = Math.max(0, nd.flash - dt);
      if (!nd.done) nd.mat.color.setHex(nd.flash > 0 ? 0xffffff : nd.hits > 0 ? 0x2bf0ff : 0xff2bd6);
      if (nd.done || player.spin <= 0 || nd.lastHit === player.spinId) continue;
      if (player.p.distanceTo(nd.p) < 4.2 && player.planet === nd.planet) {
        nd.lastHit = player.spinId; nd.hits++; nd.flash = 0.3; sfx('hack');
        if (nd.hits >= nd.need) {
          nd.done = true; nd.mat.color.setHex(0x66ffb0); const pl = planets[nd.planet];
          { const old = nd.g.userData.lab as THREE.Sprite; nd.g.remove(old); const nl = at(makeLabel('NODE RESTORED', '#66ffb0', 3.6, 'shadow lifted'), 0, 4.2, 0); nd.g.add(nl); nd.g.userData.lab = nl; ((nd.g.userData.spiral as THREE.Sprite).material as THREE.SpriteMaterial).color.setHex(0x66ffb0); }
          pl.startRestore(nd.p); save.restored[`${world.id}:${nd.planetId}`] = true; persist(); sfx('restore');
          glitches.filter(g => g.shadow && g.planet === nd.planet && g.alive).forEach(g => { burst(g); });
          say(`HACKED BACK! ${pl.def.name} is restored — the shadow lifts.`, 6000);
        } else say(`Hack ${nd.hits}/${nd.need} — keep spinning the node!`, 2200);
      }
    }
    // fell away?
    if (nearest(player.p, nTmp).d > 45) { const s = planets[world.spawn.planet].spot(world.spawn.spot); player.p.copy(s.p); player.v.set(0, 0, 0); say('Back to start.', 1500); }

    // Sensei pose
    const z = player.face, y = up, x = new V().crossVectors(y, z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y).normalize());
    senseiRoot.position.copy(player.p); senseiRoot.quaternion.setFromRotationMatrix(m); rig.root.rotation.y = player.spinAngle;
    const speed = vt.length(); player.anim += dt * (4 + speed * 1.1);
    const swing = player.grounded ? Math.min(1, speed / RUN) : 0.0; const bob = Math.sin(time * 2.6) * 0.07;
    rig.body.position.y = -0.05 + (swing > 0.05 ? Math.abs(Math.sin(player.anim)) * 0.18 * swing : bob);
    rig.legL.rotation.x = Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : 0.5);
    rig.legR.rotation.x = -Math.sin(player.anim) * 0.8 * swing - (player.grounded ? 0 : 0.3);
    rig.armL.rotation.x = -Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : -1.2 + (player.spin > 0 ? 0.6 : 0));
    rig.armR.rotation.x = Math.sin(player.anim) * 0.8 * swing + (player.grounded ? 0 : -1.2);
    if (player.spin > 0) { rig.armL.rotation.z = 1.1; rig.armR.rotation.z = -1.1; } else { rig.armL.rotation.z = 0; rig.armR.rotation.z = 0; }
    rig.head.position.y = player.grounded && swing < 0.05 ? Math.sin(time * 2.6 + 0.6) * 0.04 : 0;

    orbs.forEach((o, i) => { if (!o.got) { o.m.rotation.y = time * 2 + i; o.m.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.1); } });
    pads.forEach((pd, i) => { pd.m.scale.y = 1 + Math.sin(time * 4 + i) * 0.15; });
    portals.forEach((pt, i) => { pt.disc.rotation.z += dt * 0.8; pt.disc.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.05); });
    cameraUpdate(dt);
  }
  function cameraUpdate(dt: number) {
    camUp.lerp(up, 1 - Math.exp(-7 * dt)).normalize();
    const cf = t1.copy(camFwd).addScaledVector(camUp, -camFwd.dot(camUp)).normalize();
    const focus = t2.copy(player.p).addScaledVector(camUp, 1.3);
    const wantPos = t3.copy(focus).addScaledVector(camUp, 3.6).addScaledVector(cf, -6.2);
    if (!camInit) { camPos.copy(wantPos); camInit = true; } else camPos.lerp(wantPos, 1 - Math.exp(-10 * dt));
    camera.position.copy(camPos); camera.up.copy(camUp); camera.lookAt(focus);
  }

  // ---------- UI wiring ----------
  const closeCard = () => { $('card').classList.remove('show'); paused = false; };
  $('cardGo').addEventListener('click', closeCard);
  const onAny = () => unlockAudio();
  addEventListener('pointerdown', onAny); addEventListener('keydown', onAny);
  addEventListener('keydown', e => {
    if ((e.code === 'Enter') && paused) closeCard();
    if (e.code === 'KeyM') { toggleMute(); updateHud(); }
    if (e.code === 'KeyH' && world.id !== 'hub' && !paused) go('hub');
  });
  $('bMute').addEventListener('click', () => { toggleMute(); updateHud(); });
  $('bHub').addEventListener('click', () => { if (world.id !== 'hub') go('hub'); });

  loadWorld(new URLSearchParams(location.search).get('world') && WORLDS[new URLSearchParams(location.search).get('world')!] && !WORLDS[new URLSearchParams(location.search).get('world')!].soon ? new URLSearchParams(location.search).get('world')! : 'hub');

  (window as any).__game = {
    player, step, loadWorld, go, closeCard, save, persist,
    get world() { return world.id; }, get planets() { return planets; }, get orbs() { return orbs; }, get glitches() { return glitches; }, get nodes() { return nodes; }, get pads() { return pads; }, get portals() { return portals; },
    get paused() { return paused; }, get loading() { return loading; }, get collected() { return orbs.filter(o => o.got && o.kind === 'spore').length; }, totalSpores, senseiRoot, camera, nearest, up,
  };
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 1 / 30); step(dt); renderer.render(scene, camera); });
}
