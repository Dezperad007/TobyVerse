import * as THREE from 'three';
import { buildSensei, SENSEI_HEIGHT } from './sensei';
import { input, initInput, pollAxes } from './input';
import { WORLDS, GATES, type WorldDef, type PortalDef } from './worlds';
import { Planet, makeLabel, type Spot } from './planets';
import { save, persist, totalSpores, unlock } from './save';
import { play, tickDialogue, advance, skipAll, dlgActive, dlgState, transmit, tickTx, openJournal, closeJournal, journalOpen, journalBadge } from './dialogue';
import { SCRIPTS, TX, TX_SRC, sat0Hint } from './story';
import { sfx, toggleMute, isMuted, unlockAudio } from './audio';

const V = THREE.Vector3;
const Yv = new V(0, 1, 0);
const SCALE = 2.1 / SENSEI_HEIGHT;
const G = 26, RUN = 9, JUMP = 10.5, PAD = 21, SPIN_T = 0.5, DEC_R = 10, DEC_CD = 2.5;

interface Orb { m: THREE.Object3D; p: THREE.Vector3; kind: 'spore' | 'key'; idx: number; planet: number; got: boolean; hidden: boolean; revealed: boolean; mats: THREE.Material[] }
interface Glitch { g: THREE.Group; planet: number; path: 'orbit' | 'ring'; a: THREE.Vector3; b: THREE.Vector3; th: number; sp: number; hp: number; alive: boolean; t: number; shards: THREE.Mesh[]; shadow: boolean; lastHit: number; flash: number; shield: boolean; shieldT: number; stun: number; shieldMesh: THREE.Mesh | null }
interface Pad { m: THREE.Mesh; planet: number; p: THREE.Vector3; n: THREE.Vector3; power: number; kind: 'launch' | 'bounce'; needs?: string; mat: THREE.MeshBasicMaterial; target?: number; hidden: boolean; revealed: boolean }
interface HackNode { g: THREE.Group; planet: number; p: THREE.Vector3; hits: number; need: number; lastHit: number; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial; done: boolean; planetId: string; flash: number; firewall: boolean; fwT: number; mode: 'spin' | 'patience'; still: number; stillNeed: number; cage: THREE.Mesh | null }
interface Hazard { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; planet: number; p: THREE.Vector3; n: THREE.Vector3; r: number; period: number; phase: number; hot: boolean }
interface Portal { def: PortalDef; group: THREE.Group; center: THREE.Vector3; locked: string | null; disc: THREE.Mesh }

const HUB = {
  obs: [-0.62, 0.62, 0.62] as [number, number, number],
  relay: [0.58, 0.66, 0.62] as [number, number, number],
  gates: [[-0.42, 0.95, 0.42], [0, 1, 0.42], [0.42, 0.95, 0.42]] as [number, number, number][],
  total: [0.62, 0.25, 1] as [number, number, number],
};
function spiralTex(fg: string, bg: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill();
  x.strokeStyle = fg; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath();
  for (let a = 0; a < 15; a += 0.08) { const r = 3 + a * 3.6; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}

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

  const player = { p: new V(), v: new V(), face: new V(0, 0, -1), grounded: false, planet: 0, spin: 0, spinId: 0, spinCd: 0, stun: 0, padCd: 0, jumpBuf: 0, coyote: 0, anim: 0, spinAngle: 0, decodeCd: 0, decodes: 0, burns: 0, flyTo: -1, flyT: 0 };

  // ---------- world state ----------
  let world: WorldDef = WORLDS.hub; let wg = new THREE.Group(); scene.add(wg);
  let planets: Planet[] = []; let orbs: Orb[] = []; let glitches: Glitch[] = []; let pads: Pad[] = []; let nodes: HackNode[] = []; let portals: Portal[] = [];
  let hazards: Hazard[] = []; let labels: THREE.Sprite[] = []; const sess = new Set<string>();
  let sat0: { g: THREE.Group; core: THREE.Mesh; rings: THREE.Mesh[]; sats: THREE.Object3D; face: THREE.Sprite; base: THREE.Vector3; near: boolean } | null = null;
  const waves: { m: THREE.Mesh; t: number }[] = [];
  let time = 0, portalCd = 0, loading = false, camInit = false, hubTotalLabel: THREE.Sprite | null = null, faceTargetHub = new V();
  const isPaused = () => dlgActive() || journalOpen();
  const lbl = (text: string, color?: string, scale?: number, sub?: string) => { const s = makeLabel(text, color, scale, sub); labels.push(s); return s; };
  const flag = (k: string) => { if (save.flags[k]) return false; save.flags[k] = true; persist(); return true; };
  const learn = (...ids: string[]) => { let any = false; ids.forEach(i => { if (unlock(i)) any = true; }); if (any) { journalBadge(); say('Journal updated (L)', 2500); } };
  const runScript = (k: string, cb?: () => void) => { const lines = SCRIPTS[k]; if (lines) play(lines, cb); };
  const camFwd = new V(0, 0, -1), camUp = new V(0, 1, 0), camPos = new V(), up = new V();
  const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), nTmp = new V();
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
    planets = []; orbs = []; glitches = []; pads = []; nodes = []; portals = []; hazards = []; labels = []; sat0 = null; hubTotalLabel = null; waves.length = 0; sess.clear();
    (scene.background as THREE.Color).setHex(world.sky); (scene.fog as THREE.Fog).color.setHex(world.sky);

    planets = world.planets.map(pd => new Planet(pd, !!save.restored[`${world.id}:${pd.id}`]));
    planets.forEach(pl => wg.add(pl.group));
    const faceTarget = planets.length ? planets[world.spawn.planet].spot(world.spawn.spot).p : new V();

    // collectibles
    world.orbs.forEach((od, idx) => {
      const got = od.kind === 'key' ? !!save.gates[world.id] : (save.spores[world.id] || []).includes(idx);
      const { p, n } = planets[od.planet].spot(od.spot); const key = od.kind === 'key';
      const grp = new THREE.Group(); const hidden = !!od.hidden;
      const col = key ? 0xffd86b : hidden ? 0x7fe3ff : 0xa8ffe0;
      const bm = new THREE.MeshBasicMaterial({ color: col, transparent: true });
      grp.add(new THREE.Mesh(key ? new THREE.IcosahedronGeometry(0.6) : new THREE.OctahedronGeometry(0.32), bm));
      const gm = new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true });
      const sp = new THREE.Sprite(gm); sp.scale.setScalar(key ? 3.4 : 1.8); grp.add(sp);
      if (key) { const r = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.05, 6, 24), new THREE.MeshBasicMaterial({ color: col })); r.name = 'keyring'; grp.add(r); }
      const pos = p.clone().addScaledVector(n, key ? 2.1 : 1.8); grp.position.copy(pos); grp.visible = !got; wg.add(grp);
      orbs.push({ m: grp, p: pos, kind: od.kind, idx, planet: od.planet, got, hidden, revealed: !hidden, mats: [bm, gm] });
    });

    // launch / bounce pads
    world.pads.forEach(pd => {
      const { p, n } = planets[pd.planet].spot(pd.spot); const bounce = pd.kind === 'bounce';
      const mat = new THREE.MeshBasicMaterial({ color: bounce ? 0xffa23a : 0xff7bd0, transparent: true });
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.0, 0.25, 16), mat);
      m.position.copy(p).addScaledVector(n, 0.08); orient(m, n); wg.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: bounce ? 0xfff0a0 : 0xfff0a0 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; m.add(ring);
      (ring.material as THREE.MeshBasicMaterial).transparent = true;
      pads.push({ m, planet: pd.planet, p: p.clone(), n: n.clone(), power: pd.power ?? PAD, kind: pd.kind, needs: pd.needs, mat, target: pd.target, hidden: !!pd.hidden, revealed: !pd.hidden });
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
      let shieldMesh: THREE.Mesh | null = null;
      if (gd.shield) { shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), new THREE.MeshBasicMaterial({ color: 0xff2bd6, wireframe: true })); g.add(shieldMesh); }
      wg.add(g);
      glitches.push({ g, planet: gd.planet, path: gd.path, a: new V(...(gd.a ?? [0, 0, 1])).normalize(), b: new V(...(gd.b ?? [1, 0, 0])).normalize(), th: gd.th, sp: gd.sp, hp: gd.hp ?? 1, alive: true, t: 0, shards, shadow, lastHit: -1, flash: 0, shield: !!gd.shield, shieldT: 0, stun: 0, shieldMesh });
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
      const mode = nd.mode ?? 'spin';
      const sub = done ? 'shadow lifted' : nd.firewall ? (mode === 'patience' ? 'decode, then be still' : 'decode, then spin') : 'spin it to hack back';
      const lab = at(lbl(done ? 'NODE RESTORED' : mode === 'patience' ? 'FORGE LOCK' : 'HACK NODE', done ? '#66ffb0' : '#ff5be0', 3.6, sub), 0, 4.4, 0); g.add(lab); g.userData.lab = lab; g.userData.spiral = spiral;
      let cage: THREE.Mesh | null = null;
      if (nd.firewall && !done) { cage = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.6, 6, 3, true), new THREE.MeshBasicMaterial({ color: 0xff3048, wireframe: true })); cage.position.y = 1.8; g.add(cage); }
      if (mode === 'patience' && !done) { const pr = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.25, side: THREE.DoubleSide })); pr.rotation.x = -Math.PI / 2; pr.position.y = 0.06; g.add(pr); g.userData.pring = pr; }
      nodes.push({ g, planet: nd.planet, p: p.clone(), hits: done ? nd.hits : 0, need: nd.hits, lastHit: -1, ring, mat, done, planetId: nd.planetId, flash: 0, firewall: !!nd.firewall, fwT: 0, mode, still: 0, stillNeed: nd.still ?? 2.5, cage });
    });

    // cooling plates (Emberreach hazard)
    (world.hazards ?? []).forEach(hd => {
      const { p, n } = planets[hd.planet].spot(hd.spot);
      const mat = new THREE.MeshBasicMaterial({ color: 0x2b1d1a, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.CircleGeometry(hd.r, 22), mat); const g = new THREE.Group(); g.add(m); m.rotation.x = -Math.PI / 2;
      g.position.copy(p).addScaledVector(n, 0.07); orient(g, n); wg.add(g);
      const rim = new THREE.Mesh(new THREE.RingGeometry(hd.r, hd.r + 0.18, 22), new THREE.MeshBasicMaterial({ color: 0x5a2a18, side: THREE.DoubleSide })); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.01; g.add(rim);
      hazards.push({ m, mat, planet: hd.planet, p: p.clone(), n: n.clone(), r: hd.r, period: hd.period, phase: hd.phase, hot: false });
    });

    // portals
    portalFace.copy(faceTarget); world.portals.forEach(buildPortal);

    if (world.id === "hub") { faceTargetHub.copy(faceTarget); buildHub(faceTarget); }

    // spawn
    const arrive = from && portals.find(pt => pt.def.to === from);
    const sp = arrive ? ((): { p: THREE.Vector3; n: THREE.Vector3 } => { const s = planets[arrive.def.planet].spot(arrive.def.spot); const tg = new V().crossVectors(s.n, new V(0, 0, 1)); if (tg.lengthSq() < 0.01) tg.set(1, 0, 0); tg.normalize(); const pos = s.p.clone().addScaledVector(tg, 4.2); const nn = new V(); const pl = planets[arrive.def.planet]; const dd = pl.sdf(pos, nn); pos.addScaledVector(nn, -dd); return { p: pos, n: nn }; })()
      : planets[world.spawn.planet].spot(world.spawn.spot);
    player.p.copy(sp.p); player.v.set(0, 0, 0); player.flyTo = -1; player.stun = 0; player.spin = 0; player.grounded = true; player.planet = world.spawn.planet;
    up.copy(sp.n); camUp.copy(sp.n);
    if (world.spawn.look && !arrive) { camFwd.copy(planets[world.spawn.planet].spot(world.spawn.look).p).sub(sp.p); camFwd.addScaledVector(sp.n, -camFwd.dot(sp.n)); }
    else { camFwd.crossVectors(sp.n, new V(1, 0, 0)); if (camFwd.lengthSq() < 0.01) camFwd.crossVectors(sp.n, new V(0, 0, 1)); }
    if (camFwd.lengthSq() < 1e-4) camFwd.set(0, 0, -1).addScaledVector(sp.n, sp.n.z); camFwd.normalize(); player.face.copy(camFwd);
    camInit = false; portalCd = 1.6;
    updateHud();
    (window as any).__world = world.id;

    $('tx').classList.remove('show');
    document.body.classList.toggle('decode', save.decode); journalBadge();
    if (world.id === 'hub') {
      if (flag('prologue')) { learn('still', 'runes', 'sensei'); runScript('prologue'); }
      else if (save.gates.pond && !save.decode) { transmit('[loading ...]', '@sat0ai · Aug 13 2026', 6); say('The relay beside the observatory is waking. Walk up to it.', 7000); }
      else say('Still-Water Garden. Portals travel · Gates open with each world\u2019s rune · L opens the Journal.', 6000);
    } else if (world.enterScript && flag('enter:' + world.id)) { if (world.enterJournal) learn(...world.enterJournal); runScript(world.enterScript); }
    else say('Move: WASD/Arrows or stick • Jump: Space • Spin: Shift/J' + (save.decode ? ' • Decode: F' : '') + ' • Camera: drag or Q/E • Hub: H', 6000);
  }

  const portalFace = new V();
  function buildPortal(pd: PortalDef) {
    const target = WORLDS[pd.to]; let locked: string | null = null;
    if (target.soon) locked = 'Coming soon';
    else if (target.requires && !save.gates[target.requires]) locked = `Sealed — unlock ${GATES.find(g => g.world === target.requires)!.name}`;
    else if (target.needsDecode && !save.decode) locked = 'Sealed — talk to sat0 at the relay';
    const { p, n } = planets[pd.planet].spot(pd.spot);
    const group = new THREE.Group(); group.position.copy(p).addScaledVector(n, 1.9); faceToward(group, n, portalFace);
    const col = locked ? 0x555a66 : pd.color;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.14, 10, 36), new THREE.MeshBasicMaterial({ color: col })); group.add(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: locked ? 0.12 : 0.4, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, depthWrite: false })); group.add(disc);
    for (const sx of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.3, 1.9, 0.3), new THREE.MeshLambertMaterial({ color: 0x8892a4, flatShading: true })); pil.position.set(sx * 1.5, -0.9, 0); group.add(pil); }
    group.add(at(lbl(pd.label, locked ? "#9aa4b4" : "#ffffff", 4, locked ?? 'Walk in to travel'), 0, 2.9, 0));
    wg.add(group); portals.push({ def: pd, group, center: group.position.clone(), locked, disc });
  }

  function buildHub(faceTarget: THREE.Vector3) {
    const pl = planets[0]; const place = (o: THREE.Object3D, s: Spot, lift = 0) => { const { p, n } = pl.spot(s); o.position.copy(p).addScaledVector(n, lift); orient(o, n); wg.add(o); return { p, n }; };
    // observatory
    const obs = new THREE.Group();
    const base = new THREE.Mesh(new THREE.CylinderGeometry(2.4, 2.7, 1.4, 16), new THREE.MeshLambertMaterial({ color: 0xcfd8e6, flatShading: true })); base.position.y = 0.7; obs.add(base);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(2.3, 16, 8, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshLambertMaterial({ color: 0x9fd8ff, flatShading: true })); dome.position.y = 1.4; obs.add(dome);
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x06142a })); slit.position.set(0, 2.5, 1.2); slit.rotation.x = -0.5; obs.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 8), new THREE.MeshLambertMaterial({ color: 0xffd86b })); scope.position.set(0, 3.2, 1.2); scope.rotation.x = 1.0; obs.add(scope);
    { const { n } = place(obs, { dir: HUB.obs }); faceToward(obs, n, faceTarget); }
    // mirror pond
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0x8fd8ff })); mirror.rotation.x = -Math.PI / 2; const mg = new THREE.Group(); mg.add(mirror); mirror.position.y = 0.06; place(mg, { dir: [-0.85, 0.3, -0.6] });
    // gate monuments (lit when the world's key is collected)
    GATES.forEach((gt, i) => {
      const on = !!save.gates[gt.world]; const g = new THREE.Group();
      const stone = new THREE.MeshLambertMaterial({ color: 0x7c8598, flatShading: true });
      for (const sx of [-1, 1]) { const pil = new THREE.Mesh(new THREE.BoxGeometry(0.6, 3.2, 0.6), stone); pil.position.set(sx * 1.4, 1.6, 0); g.add(pil); }
      const lin = new THREE.Mesh(new THREE.BoxGeometry(3.6, 0.6, 0.7), stone); lin.position.y = 3.4; g.add(lin);
      const glow = new THREE.Mesh(new THREE.PlaneGeometry(2.2, 3), new THREE.MeshBasicMaterial({ color: on ? 0x4fb4fe : 0x1a2230, transparent: true, opacity: on ? 0.55 : 0.5, side: THREE.DoubleSide, blending: on ? THREE.AdditiveBlending : THREE.NormalBlending, depthWrite: false })); glow.position.y = 1.6; g.add(glow);
      g.add(at(lbl(`GATE ${i + 1} · ${gt.short}`, on ? '#7fd0ff' : '#8a93a6', 3.6, on ? 'UNLOCKED' : 'sealed'), 0, 4.6, 0));
      const dirs = HUB.gates;
      const { n } = place(g, { dir: dirs[i] }); faceToward(g, n, faceTarget);
      g.userData.gate = gt.world;
    });
    hubTotalLabel = lbl(`Total Lotus Spores: ${totalSpores()}`, '#ffd86b', 4);
    const grp = new THREE.Group(); grp.add(hubTotalLabel); hubTotalLabel.position.y = 3.5; place(grp, { dir: HUB.total });
    // sat0's spiral relay
    {
      const g = new THREE.Group(); const awake = !!save.gates.pond;
      const stone = new THREE.MeshLambertMaterial({ color: 0x8892a4, flatShading: true });
      const ped = new THREE.Mesh(new THREE.CylinderGeometry(1.3, 1.7, 0.8, 6), stone); ped.position.y = 0.4; g.add(ped);
      const col = new THREE.Mesh(new THREE.CylinderGeometry(0.25, 0.4, 1.6, 6), stone); col.position.y = 1.5; g.add(col);
      const core = new THREE.Mesh(new THREE.IcosahedronGeometry(0.9, 1), new THREE.MeshBasicMaterial({ color: awake ? 0xf4f8ff : 0x555a66 })); core.position.y = 3.3; g.add(core);
      const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: spiralTex('#4fb4fe', '#f4f8ff'), transparent: true, depthWrite: false, depthTest: false, color: awake ? 0xffffff : 0x666b78 })); face.renderOrder = 3; face.scale.setScalar(2.1); face.position.y = 3.3; g.add(face);
      const rings = [new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.06, 6, 40), new THREE.MeshBasicMaterial({ color: 0x4fb4fe })), new THREE.Mesh(new THREE.TorusGeometry(1.9, 0.04, 6, 40), new THREE.MeshBasicMaterial({ color: 0x7fe3ff }))];
      rings.forEach((r, i) => { r.position.y = 3.3; r.rotation.x = Math.PI / 2 + (i ? 0.5 : -0.3); g.add(r); });
      const sats = new THREE.Group(); sats.position.y = 3.3; g.add(sats);
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.32, 0.5, 3), new THREE.MeshBasicMaterial({ color: 0xfa2323 }));
      const blue = new THREE.Mesh(new THREE.SphereGeometry(0.26, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4fb4fe }));
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.3, 10, 6), new THREE.MeshBasicMaterial({ color: 0xb2e9b4 })); leaf.scale.set(1, 0.35, 0.6);
      const sq = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.4, 0.4), new THREE.MeshBasicMaterial({ color: 0x1f6fd6 }));
      [tri, blue, leaf, sq].forEach((m, i) => { const a = i * Math.PI / 2; m.position.set(Math.cos(a) * 2.5, Math.sin(a * 2) * 0.3, Math.sin(a) * 2.5); sats.add(m); });
      sats.visible = awake;
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x4fb4fe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: awake ? 0.8 : 0.15 })); halo.scale.setScalar(5); halo.position.y = 3.3; g.add(halo);
      g.add(at(lbl('sat0', awake ? '#7fe3ff' : '#8a93a6', 3.4, awake ? (save.decode ? 'spiral relay · talk' : 'activating. · walk up') : '[loading ...]'), 0, 5.6, 0));
      const { p, n } = place(g, { dir: HUB.relay }); faceToward(g, n, faceTarget);
      sat0 = { g, core, rings, sats, face, base: p.clone(), near: false };
    }
    const fic = lbl('Fan-made fiction · not official', '#9fb4cc', 5); const fg = new THREE.Group(); fg.add(fic); fic.position.y = 1.2; place(fg, { dir: [0.1, -0.1, -1] });
  }

  // ---------- transitions ----------
  function go(id: string) {
    if (loading) return; loading = true; const from = world.id; sfx('portal');
    $('fade').classList.add('on');
    setTimeout(() => { loadWorld(id, from); setTimeout(() => { $('fade').classList.remove('on'); loading = false; }, 60); }, 320);
  }

  // ---------- sat0's Spiral Decode ----------
  function doDecode() {
    if (!save.decode) { say(world.id === 'hub' ? 'Nothing happens. Maybe the relay knows how.' : 'Nothing happens yet.', 1800); return; }
    if (player.decodeCd > 0) return;
    player.decodeCd = DEC_CD; player.decodes++; sfx('decode');
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 48), new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(player.p).addScaledVector(up, 0.6); orient(m, up); m.rotateX(Math.PI / 2); wg.add(m); waves.push({ m, t: 0 });
    const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0x4fb4fe, transparent: true, opacity: 0.25, wireframe: true, depthWrite: false })); sh.position.copy(player.p); wg.add(sh); waves.push({ m: sh, t: 0 });
    let found = 0; const r = DEC_R, here = player.p;
    for (const o of orbs) if (o.hidden && !o.revealed && !o.got && o.p.distanceTo(here) < r) { o.revealed = true; o.mats.forEach(mm => (mm as THREE.MeshBasicMaterial).opacity = 1); found++; }
    for (const p of pads) if (p.hidden && !p.revealed && p.p.distanceTo(here) < r) { p.revealed = true; found++; }
    let shields = 0, frozen = 0, walls = 0;
    for (const e of glitches) if (e.alive && e.g.position.distanceTo(here) < r) { e.stun = 2.2; frozen++; if (e.shield) { e.shieldT = 7; shields++; } }
    for (const nd of nodes) if (!nd.done && nd.firewall && nd.p.distanceTo(here) < r) { nd.fwT = nd.mode === 'patience' ? 14 : 12; walls++; }
    const bits: string[] = [];
    if (found) bits.push(`${found} cipher ${found > 1 ? 'objects' : 'object'} decoded`);
    if (walls) bits.push('firewall down'); if (shields) bits.push(`${shields} shield${shields > 1 ? 's' : ''} dropped`); else if (frozen) bits.push('glitches frozen');
    say(bits.length ? '🌀 ' + bits.join(' · ') + '!' : '🌀 Decode pulse — no signal here.', 2600);
    if (walls) transmit(TX.firewallDown, undefined, 3);
    (window as any).__lastDecode = { found, shields, frozen, walls, t: time };
  }
  function updateWaves(dt: number) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; w.t += dt; const k = w.t / 0.7; const mat = w.m.material as THREE.MeshBasicMaterial;
      w.m.scale.setScalar(1 + k * DEC_R); mat.opacity = Math.max(0, (w.m.geometry.type === 'TorusGeometry' ? 1 : 0.3) * (1 - k));
      if (k >= 1) { wg.remove(w.m); w.m.geometry.dispose(); mat.dispose(); waves.splice(i, 1); }
    }
  }
  function restoreNode(nd: HackNode) {
    nd.done = true; nd.mat.color.setHex(0x66ffb0); const pl = planets[nd.planet]; if (nd.cage) nd.cage.visible = false;
    const pr = nd.g.userData.pring as THREE.Mesh | undefined; if (pr) pr.visible = false;
    { const old = nd.g.userData.lab as THREE.Sprite; nd.g.remove(old); const nl = at(lbl('NODE RESTORED', '#66ffb0', 3.6, 'shadow lifted'), 0, 4.4, 0); nd.g.add(nl); nd.g.userData.lab = nl; ((nd.g.userData.spiral as THREE.Sprite).material as THREE.SpriteMaterial).color.setHex(0x66ffb0); }
    pl.startRestore(nd.p); save.restored[`${world.id}:${nd.planetId}`] = true; persist(); sfx('restore');
    glitches.filter(g => g.shadow && g.planet === nd.planet && g.alive).forEach(g => { burst(g); });
    say(`HACKED BACK! ${pl.def.name} is restored — the shadow lifts.`, 6000);
    if (nd.mode !== 'patience') transmit(TX.restored, TX_SRC.restored, 5);
    learn('hackback', 'numbers');
  }
  const pv = new V();
  function fadeLabels() {
    for (const s of labels) {
      s.getWorldPosition(pv); const d = pv.distanceTo(camera.position);
      let o = THREE.MathUtils.clamp((d - 4.5) / 4, 0, 1);
      pv.project(camera); if (pv.z < 1 && pv.x < -0.35 && pv.y > 0.45) o *= 0.25; // keep the HUD corner readable
      (s.material as THREE.SpriteMaterial).opacity = o;
    }
  }
  function refreshPortals() {
    for (const pt of portals) { wg.remove(pt.group); disposeGroup(pt.group); }
    portals = []; world.portals.forEach(buildPortal);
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
    time += dt; pollAxes(); tickDialogue(dt); tickTx(dt);
    planets.forEach(pl => pl.update(dt, time));
    updateWaves(dt); fadeLabels();
    const hackedHere = planets[player.planet]?.hackedActive;
    $('glitchfx').classList.toggle('on', !!hackedHere);
    if (isPaused() || loading) {
      input.jump = input.spin = input.decode = false;
      { const z = player.face, x = new V().crossVectors(up, z).normalize(); senseiRoot.position.copy(player.p); senseiRoot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, new V().crossVectors(x, up).normalize())); }
      cameraUpdate(dt); return;
    }

    const ni = nearest(player.p, up); player.planet = ni.i;
    // launch-pad flights fall toward the pad's target planet (like a launch star), until touchdown
    if (player.flyTo >= 0) { player.flyT += dt; if (player.flyT > 5 || !planets[player.flyTo]) player.flyTo = -1; else planets[player.flyTo].sdf(player.p, up); }
    camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.copy(t1.set(1, 0, 0).cross(up)).cross(up).negate(); camFwd.normalize();
    if (input.camYaw !== 0) { camFwd.applyAxisAngle(up, -input.camYaw); input.camYaw = 0; }
    const right = t1.copy(camFwd).cross(up).normalize();

    player.spinCd = Math.max(0, player.spinCd - dt); player.stun = Math.max(0, player.stun - dt); player.padCd = Math.max(0, player.padCd - dt); portalCd = Math.max(0, portalCd - dt);
    const wasGrounded = player.grounded;
    player.coyote = player.grounded ? 0.12 : Math.max(0, player.coyote - dt);
    if (input.jump) { player.jumpBuf = 0.15; input.jump = false; } else player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    if (input.spin) { if (player.spin <= 0 && player.spinCd <= 0) { player.spin = SPIN_T; player.spinAngle = 0; player.spinId++; sfx('spin'); } input.spin = false; }
    player.decodeCd = Math.max(0, player.decodeCd - dt);
    if (input.decode) { input.decode = false; doDecode(); }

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
    const n2 = nearest(player.p, t4); player.planet = n2.i;
    if (player.flyTo < 0 || (n2.d <= 0.06 && player.flyT > 0.25)) { up.copy(t4); player.flyTo = -1; }
    const vnow = player.v.dot(up);
    if (n2.d <= 0) { player.p.addScaledVector(up, -n2.d); if (vnow < 0) player.v.addScaledVector(up, -vnow); player.grounded = true; }
    else if (wasGrounded && !jumped && vnow < 4 && n2.d < 0.35) { player.p.addScaledVector(up, -n2.d); player.v.addScaledVector(up, -vnow); player.grounded = true; } // stick to convex edges
    else player.grounded = n2.d < 0.06 && vnow <= 0.01;

    // pads (launch / bounce)
    for (const pd of pads) {
      const locked = !!pd.needs && !mushNeeds(pd.needs);
      pd.mat.color.setHex(locked ? 0x3a3344 : pd.kind === 'bounce' ? 0xffa23a : pd.hidden ? 0x7fe3ff : 0xff7bd0);
      const ghost = pd.hidden && !pd.revealed; pd.m.visible = !ghost || Math.sin(time * 9) > 0.6;
      pd.mat.opacity = ghost ? 0.12 : 1; ((pd.m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = ghost ? 0.12 : 1;
      if (ghost || player.padCd > 0 || player.planet !== pd.planet || !player.grounded) continue;
      if (player.p.distanceTo(pd.p) < 1.3) {
        if (locked) { player.padCd = 1.2; say('The pad is shadow-locked. Hack back the node first!', 2500); continue; }
        const dir = t2.copy(pd.n);
        if (pd.target !== undefined && planets[pd.target]) { const to = planets[pd.target].c.clone().sub(pd.p).normalize(); dir.multiplyScalar(0.55).add(to).normalize(); }
        player.v.copy(dir).multiplyScalar(pd.power); player.grounded = false; player.flyTo = pd.kind === 'launch' && pd.target !== undefined ? pd.target : -1; player.flyT = 0; player.padCd = pd.kind === 'bounce' ? 0.4 : 0.6; sfx('launch'); if (pd.kind === 'launch') say('Lotus launch!', 1200);
        (window as any).__lastLaunch = { from: pd.planet, to: pd.target, t: time };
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
    for (const o of orbs) if (!o.got && o.hidden && !o.revealed) { const f = Math.sin(time * 7 + o.idx) > 0.7 ? 0.22 : 0.05; o.mats.forEach(m => (m as THREE.MeshBasicMaterial).opacity = f); }
    for (const o of orbs) if (!o.got && o.revealed && o.p.distanceTo(player.p) < 2.0) {
      o.got = true; o.m.visible = false;
      if (o.kind === 'spore') { (save.spores[world.id] ||= []).push(o.idx); sfx('collect'); persist(); updateHud(); const left = orbs.filter(x => x.kind === 'spore' && !x.got).length; if (!left) say('All Lotus Spores gathered here!', 4000); }
      else {
        save.gates[world.id] = true; persist(); updateHud(); sfx('key'); say(`${world.keyName} found! ${GATES.find(g => g.world === world.id)?.name} is open. Return to the Still-Water Garden.`, 8000);
        if (world.keyJournal) learn(world.keyJournal);
        if (world.id === 'pond') learn('keepers');
        if (world.id === 'sporegrove') transmit(TX.sporeRune, TX_SRC.sporeRune, 7);
        if (world.keyScript && flag('key:' + world.id)) runScript(world.keyScript);
      }
    }

    // glitches
    const tPos = t1.copy(player.p).addScaledVector(up, 1.1);
    for (const e of glitches) {
      if (!e.alive) { e.t += dt; e.shards.forEach(s => { s.position.addScaledVector(s.userData.o, dt * 14); s.scale.setScalar(Math.max(0, 1 - e.t * 2)); }); if (e.t > 0.55) e.g.visible = false; continue; }
      e.stun = Math.max(0, e.stun - dt); e.shieldT = Math.max(0, e.shieldT - dt); const shielded = e.shield && e.shieldT <= 0;
      if (e.shieldMesh) { e.shieldMesh.visible = shielded || (e.shieldT < 1.5 && e.shieldT > 0 && Math.sin(time * 30) > 0); e.shieldMesh.rotation.y += dt * 2; e.shieldMesh.rotation.x += dt * 1.3; }
      if (e.stun <= 0) e.th += e.sp * dt; e.flash = Math.max(0, e.flash - dt);
      const sp = glitchSpot(e); const gp = sp.p.clone().addScaledVector(sp.n, 0.8); e.g.position.copy(gp); orient(e.g, sp.n);
      e.shards.forEach((s, i) => { s.position.copy(s.userData.o).multiplyScalar(1 + Math.sin(time * 18 + i) * 0.25); s.visible = e.flash > 0 ? Math.sin(time * 80) > 0 : Math.sin(time * 40 + i * 3) > -0.8; });
      const d = gp.distanceTo(tPos);
      if (e.stun > 0) e.shards.forEach(s => ((s.material as THREE.MeshBasicMaterial).color.offsetHSL(0, 0, 0)));
      if (player.spin > 0 && d < 3.2 && e.lastHit !== player.spinId && shielded) {
        e.lastHit = player.spinId; sfx('shield'); const away = tPos.clone().sub(gp); away.addScaledVector(up, -away.dot(up)).normalize();
        player.v.addScaledVector(away, 6); say(save.decode ? 'Shadow shield! Pulse Decode (F) to drop it.' : 'Shadow shield — your spin bounces off.', 2200);
        if (save.decode && !sess.has('tx:shield')) { sess.add('tx:shield'); transmit(TX.shielded); }
      } else if (player.spin > 0 && d < 3.2 && e.lastHit !== player.spinId) {
        e.lastHit = player.spinId; e.hp--; e.flash = 0.4;
        if (e.hp <= 0) { burst(e); sfx('purge'); say('Glitch purged!', 1500); } else { sfx('hit'); say('Shadow armor cracked — spin again!', 1800); e.th -= Math.sign(e.sp) * 0.15; }
      } else if (d < 1.5 && player.stun <= 0 && e.flash <= 0 && e.stun <= 0) {
        const diff = tPos.clone().sub(gp); const away = diff.addScaledVector(up, -diff.dot(up)).normalize();
        player.v.copy(away).multiplyScalar(11).addScaledVector(up, 9); player.stun = 0.6; player.grounded = false; sfx('hit'); say('Hacker glitch! Spin to purge it.', 1800);
      }
    }
    // hack nodes (firewall + spin, or firewall + stillness)
    const still = player.grounded && Math.hypot(input.x, input.y) < 0.05 && player.spin <= 0 && player.stun <= 0;
    let abil = '';
    for (const nd of nodes) {
      nd.ring.rotation.z += dt * (nd.done ? 1 : 3); nd.flash = Math.max(0, nd.flash - dt);
      if (nd.done) continue;
      const prevFw = nd.fwT; nd.fwT = Math.max(0, nd.fwT - dt); const wall = nd.firewall && nd.fwT <= 0;
      if (prevFw > 0 && wall) { nd.still = 0; if (nd.hits > 0) { nd.hits = 0; } transmit(TX.firewallUp); say('The firewall rebuilt itself. Pulse Decode again.', 2500); }
      if (nd.cage) { nd.cage.visible = wall || (nd.fwT < 2 && Math.sin(time * 25) > 0); nd.cage.rotation.y += dt * (wall ? 1.5 : 6); }
      nd.mat.color.setHex(nd.flash > 0 ? 0xffffff : wall ? 0xff3048 : nd.hits > 0 || nd.still > 0 ? 0x2bf0ff : 0xff2bd6);
      const near = player.planet === nd.planet && player.p.distanceTo(nd.p) < (nd.mode === 'patience' ? 3.0 : 4.2);
      if (!wall && nd.firewall && player.planet === nd.planet) abil = `Firewall down ${nd.fwT.toFixed(1)}s`;
      if (nd.mode === 'patience') {
        const pr = nd.g.userData.pring as THREE.Mesh | undefined;
        if (near && !wall && still) nd.still += dt; else nd.still = Math.max(0, nd.still - dt * 1.5);
        if (pr) { (pr.material as THREE.MeshBasicMaterial).opacity = 0.25 + 0.6 * (nd.still / nd.stillNeed); pr.scale.setScalar(1 - 0.35 * (nd.still / nd.stillNeed)); }
        if (near && !wall) abil = `Stillness ${nd.still.toFixed(1)} / ${nd.stillNeed}s — don't move` + (nd.fwT ? ` · firewall back in ${nd.fwT.toFixed(1)}s` : '');
        if (near && wall && player.spin > 0 && nd.lastHit !== player.spinId) { nd.lastHit = player.spinId; sfx('shield'); say(save.decode ? 'Firewall up. Pulse Decode (F), then stand still.' : 'A firewall. Spinning does nothing.', 2500); }
        if (near && !wall && player.spin > 0 && nd.lastHit !== player.spinId) { nd.lastHit = player.spinId; nd.still = 0; say('Rushing fails. Be still.', 1800); }
        if (nd.still >= nd.stillNeed) { nd.hits = nd.need; restoreNode(nd); transmit(TX.forgeDone, undefined, 4); }
        continue;
      }
      if (player.spin <= 0 || nd.lastHit === player.spinId || !near) continue;
      nd.lastHit = player.spinId;
      if (wall) { sfx('shield'); nd.flash = 0.15; say(save.decode ? 'Firewall up — pulse Decode (F) near the node first.' : 'A firewall blocks the node.', 2500); continue; }
      nd.hits++; nd.flash = 0.3; sfx('hack');
      if (nd.hits >= nd.need) restoreNode(nd);
      else say(`Hack ${nd.hits}/${nd.need} — keep spinning the node!`, 2200);
    }
    // cooling plates
    for (const hz of hazards) {
      const ph = (((time + hz.phase) % hz.period) + hz.period) % hz.period / hz.period;
      const warn = ph > 0.5 && ph < 0.66, hot = ph >= 0.66; hz.hot = hot;
      hz.mat.color.setHex(hot ? (Math.sin(time * 20) > 0 ? 0xffd23a : 0xff9a2a) : warn ? (Math.sin(time * 14) > 0 ? 0xff6a1a : 0x2b1d1a) : 0x2b1d1a);
      if (hot && player.planet === hz.planet && player.stun <= 0 && player.p.distanceTo(hz.p) < hz.r + 0.25 && nearest(player.p, nTmp).d < 0.4) {
        player.v.copy(hz.n).multiplyScalar(11); player.stun = 0.5; player.grounded = false; player.burns++; sfx('burn');
        say('Too hot! Wait for the dark crust — patience.', 2200); if (!sess.has('tx:burn')) { sess.add('tx:burn'); transmit(TX.burned); }
      }
    }
    // sat0 transmissions on landing / near cipher objects
    if (player.grounded && world.landTx && world.landTx[player.planet] && !planets[player.planet].restored && flag(`tx:${world.id}:${player.planet}`)) transmit((TX as any)[world.landTx[player.planet]], undefined, 7);
    if (save.decode && !sess.has('tx:cipher') && [...orbs.filter(o => o.hidden && !o.revealed && !o.got).map(o => o.p), ...pads.filter(p => p.hidden && !p.revealed).map(p => p.p)].some(q => q.distanceTo(player.p) < 10)) { sess.add('tx:cipher'); transmit(TX.cipherNear, undefined, 4); }
    // sat0 relay (hub)
    if (sat0) {
      const d0 = player.p.distanceTo(sat0.base);
      if (d0 < 3.8 && !sat0.near) {
        sat0.near = true;
        if (!save.gates.pond) { say('The relay is dark. A faint line repeats: [loading ...]', 3500); }
        else if (!save.decode) runScript('sat0Wake', () => { save.decode = true; persist(); sfx('learn'); learn('sat0', 'signs', 'decode'); document.body.classList.add('decode'); refreshPortals(); say('Spiral Decode learned! Press F (or 🌀) to pulse.', 6000); });
        else play(sat0Hint(save.gates));
      } else if (d0 > 5.5) sat0.near = false;
    }
    if (save.decode) abil = abil || (player.decodeCd > 0 ? `🌀 Decode recharging ${player.decodeCd.toFixed(1)}s` : '🌀 Decode ready (F)');
    $('abil').textContent = abil; $('bDecode').classList.toggle('cd', player.decodeCd > 0);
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
    if (sat0) { const aw = !!save.gates.pond; sat0.core.rotation.y += dt * (aw ? 0.6 : 0.05); sat0.rings[0].rotation.z += dt * (aw ? 1.2 : 0); sat0.rings[1].rotation.z -= dt * (aw ? 0.8 : 0); sat0.sats.rotation.y += dt * (aw ? 0.9 : 0); sat0.core.position.y = sat0.face.position.y = 3.3 + Math.sin(time * 1.7) * (aw ? 0.18 : 0.04); }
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
  const closeCard = () => { skipAll(); closeJournal(); };
  $('dlgBox').addEventListener('pointerdown', e => { if ((e.target as HTMLElement).id === 'dlgSkip') return; e.preventDefault(); advance(); });
  $('dlgSkip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); skipAll(); });
  $('bLog').addEventListener('click', () => { if (journalOpen()) closeJournal(); else if (!dlgActive()) openJournal(); });
  $('jClose').addEventListener('click', closeJournal);
  const onAny = () => unlockAudio();
  addEventListener('pointerdown', onAny); addEventListener('keydown', onAny);
  addEventListener('keydown', e => {
    if (dlgActive()) { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') advance(); if (e.code === 'Escape') skipAll(); return; }
    if (journalOpen()) { if (e.code === 'Escape' || e.code === 'KeyL') closeJournal(); return; }
    if (e.code === 'KeyL') { openJournal(); return; }
    if (e.code === 'KeyM') { toggleMute(); updateHud(); }
    if (e.code === 'KeyH' && world.id !== 'hub') go('hub');
  });
  $('bMute').addEventListener('click', () => { toggleMute(); updateHud(); });
  $('bHub').addEventListener('click', () => { if (world.id !== 'hub') go('hub'); });

  loadWorld(new URLSearchParams(location.search).get('world') && WORLDS[new URLSearchParams(location.search).get('world')!] && !WORLDS[new URLSearchParams(location.search).get('world')!].soon ? new URLSearchParams(location.search).get('world')! : 'hub');

  (window as any).__game = {
    player, step, loadWorld, go, closeCard, save, persist, input,
    get world() { return world.id; }, get planets() { return planets; }, get orbs() { return orbs; }, get glitches() { return glitches; }, get nodes() { return nodes; }, get pads() { return pads; }, get portals() { return portals; },
    get paused() { return isPaused(); }, get hazards() { return hazards; }, get sat0() { return sat0; }, dlg: dlgState, advance, skipAll, doDecode, openJournal, closeJournal, labels: () => labels, get loading() { return loading; }, get collected() { return orbs.filter(o => o.got && o.kind === 'spore').length; }, totalSpores, senseiRoot, camera, nearest, up,
  };
  const clock = new THREE.Clock();
  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 1 / 30); step(dt); renderer.render(scene, camera); });
}
