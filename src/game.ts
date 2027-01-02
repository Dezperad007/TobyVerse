import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { buildRichProp, buildRichProp2, buildRichProp3, cameraPole, cameraHeadDeco, dailyBloomParts } from './propart';
import { sporeGeo, keyGeo, keyRingGeo, grainGeo, grainRingGeo, seedGeo, loreGeo, buildSeedVessel, padGeo, buildPadRim, buildNodeBody, buildLotusCrownMesh } from './itemart';
import { buildSensei, SENSEI_HEIGHT, SENSEI_TOTAL, SUIT } from './sensei';
import { input, initInput, pollAxes, p2, jumpHeld, syncPointerLock, wasPointerLockJustExited, isPointerLocked } from './input';
import { getControlPrefs, setControlPref, resetControlPrefs } from './controls';
import { ACT2_IDS, ACT2_STD } from './act2';
import { ACT3_IDS, ACT3_STD } from './act3';
import { ACT4_ALL, LANDS, TENTH_SPORES, CHEST_SPORES, SILHOUETTE, AD_FAKES } from './act6';
import { SIGNS, signCount, CROWN_SPORES, PLATES, PLATE_FLAG, dailyIsle, claimDaily, dailyClaimed, CAMPS, REGION_EVENTS } from './act7';
import { ACT4_IDS, FE_ANVILS, FE_ALTARS, FE_ECHO_T, FE_BEAT, ERA_NAMES, RN_STRING_T, GRAIN_WORLDS } from './act4';
import { makeBoss, type Boss, type Ctx } from './bosses';
import { buildKeeper, animateKeeper, KEEPER_INFO, buildCompanion, buildSilhouette, buildSeedStage, type KeeperKind, type Rig } from './models';
import { WORLDS, GATES, type WorldDef, type PortalDef, type PropDef } from './worlds';
import { Planet, makeLabel, type Spot } from './planets';
import { initAccount, accountOpen } from './account';
import { wantStartMenu, initStartMenu, openStartMenu } from './startmenu';
import { menuIsOpen, setMenuOpen, holdPersist } from './save';
import { save, persist, totalSpores, unlock, bestKey } from './save';
import { initShare, shareOpen, shareChip, openShare } from './sharehook';
import { play, tickDialogue, advance, skipAll, dlgActive, dlgState, openJournal, closeJournal, journalOpen, journalBadge } from './dialogue';
import { say, transmit, tickHud, layoutHud, clearMessages, initHud, num, iconText, setMenu, isMenuOpen } from './hud';
import { SCRIPTS, TX, TX_SRC, sat0Hint, COMPANION, JOURNAL, epilogueLines } from './story';
import { sfx, toggleMute, isMuted, initAudioLifecycle, audioState, audioError } from './audio';
import { IS_IOS, IS_STANDALONE, guardContextLoss, onViewportChange } from './platform';
import { Fields } from './fields';
import { touchify, isTouchUI } from './hints';
import { Missions, DEV_MISSIONS } from './missions';
import { groundPass, groundLate, groundCheck } from './ground';
import { dressWorld } from './worlddress';
import { clearSolids, addSolidObj, addSolidBounds, addSolidStatic, protectSolids, refreshSolids, collide, solidList } from './solids';
import { pylonBody } from './hubart';
import { craftBody } from './structart';
import { sat0Spire, riftPiece, relayBase, sporeBasin, satobyPerch, terraceProp, mergedBody, observatoryBody, observatoryGlow, gateBase, plotBody, pondEdge, pathStones } from './hubart';
import { plotGlow, plotStageAccent } from './plotart'; /* NB44 */
import { Observatory, OBS_ID, obsWakeSeen, markObsWake, orreryWorlds, memoryScenes } from './observatory';
import { CutscenePlayer, cutsceneSeen, hasJourneyProgress, isCutsceneId, showMemoryWatch, type CutsceneId, type CutsceneUnlockCtx } from './cutscenes';
import { musicWorld, musicIntensity, musicState } from './music';
import { portalArch, portalRunes, portalVortex, solidify, solidAudit, runeStones, clearMystic, mysticTick } from './mystic';
import { Summerland, SUMMER_ID, SUMMER_MISSIONS, fifthPerch, FIFTH_DIR, setFifthState, tickFifth, sanctuaryFloor, SANCT_PORTAL_DIR, FIFTH_HINT, summerArch, relicVault, VAULT_DIR, VAULT_TEXT, LotusTrail } from './summerland';
import { runeSvg, runeTablet, runePiece, worldRuneId, RUNE_GLYPH_HEX, SCROLL_RUNES, type RuneId } from './scrollrunes';
import { chime } from './audio';
import { Photo } from './photo'; /* NB29 */
import { Abilities } from './abilities'; /* NB29 #1 */
import { Purify } from './purify'; /* NB29 #2 */
import { Shrines } from './shrines'; /* NB29 #4 */
import { Comets } from './comets'; /* NB29 #3 */
import { Garden } from './garden'; /* NB29 #6 */
import { Sling } from './sling'; /* NB29 #5 */
import { PondLift } from './pondlift'; /* NB30 */
import { BUD_WORLDS, SKY_WORLDS } from './abilities';
import { Rush, weeklyFloors, weekKey } from './rush'; /* NB29 #7 */
import { Gfx, GQ, castShadows, dressRig, counterfeitShimmer, rememberedShader, shared, toon, glow, glowBright, atmosphere, fadeAtmosphere, blobShadow, placeBlob, outline, rimLight, glitchSkin, fireflies, lookOf, TABOSHI_L, type Quality } from './gfx';

const V = THREE.Vector3;
const Yv = new V(0, 1, 0);
const SCALE = 2.1 / SENSEI_HEIGHT; // model unit -> metres (unchanged, so the head keeps its exact size)
const PH = SENSEI_TOTAL * SCALE, MID = PH * 0.5; // standing height (≈1.74 m, compact body) and body centre
// Lotus Flutter (riding the companion): a second lift in mid-air, then low gravity for a short glide → apex ≈ 7 m
const DASH_V = 17, DASH_T = 0.32; // M4 Bushido Dash
const FLUT_V = 8.5, FLUT_T = 0.65, FLUT_G = 0.25, GLIDE_V = 2.2, RIDE_RUN = 1.15, RIDE_H = 1.05 + 0.5 * (2.1 / 7.32), FALL_D = 80; // RIDE_H +0.5 model units: the compact body's hips sit lower, so the seat rises to match
// Phase 5 retune for the bigger worlds: a little more run speed and jump height (apex ≈ JUMP²/2G ≈ 2.5 m)
const G = 26, RUN = 10, JUMP = 11.5, PAD = 21, SPIN_T = 0.5, DEC_R = 10, DEC_CD = 2.5;

interface Prop { g: THREE.Group; lamp: THREE.MeshBasicMaterial; halo: THREE.Sprite; kind: PropDef['kind']; lit?: string; on: boolean; planet: number; era?: number; to?: number; pd: PropDef; revealed?: boolean }
interface Orb { m: THREE.Object3D; p: THREE.Vector3; kind: 'spore' | 'key' | 'seed' | 'lore' | 'grain'; bloom: boolean; journal?: string; idx: number; planet: number; got: boolean; hidden: boolean; revealed: boolean; mats: THREE.Material[]; locked: boolean; needs?: string }
interface Glitch { g: THREE.Group; planet: number; path: 'orbit' | 'ring'; a: THREE.Vector3; b: THREE.Vector3; th: number; sp: number; hp: number; alive: boolean; t: number; shards: THREE.Mesh[]; shadow: boolean; lastHit: number; flash: number; shield: boolean; shieldT: number; stun: number; shieldMesh: THREE.Mesh | null; fu?: { value: number } }
interface Pad { drop?: boolean; m: THREE.Mesh; planet: number; p: THREE.Vector3; n: THREE.Vector3; power: number; kind: 'launch' | 'bounce' | 'dive' | 'flip'; needs?: string; flag?: string; flagMsg?: string; spot: Spot; aim?: Spot; mat: THREE.MeshBasicMaterial; target?: number; hidden: boolean; revealed: boolean; wake?: number[] }
interface HackNode { g: THREE.Group; planet: number; p: THREE.Vector3; hits: number; need: number; lastHit: number; ring: THREE.Mesh; mat: THREE.MeshBasicMaterial; done: boolean; planetId: string; flash: number; firewall: boolean; fwT: number; mode: 'spin' | 'patience'; still: number; stillNeed: number; cage: THREE.Mesh | null }
interface Hazard { m: THREE.Mesh; mat: THREE.MeshBasicMaterial; planet: number; p: THREE.Vector3; n: THREE.Vector3; r: number; period: number; phase: number; hot: boolean; force: number /* 0 natural, 1 hot, 2 warning, -1 cool */; boss: boolean }
interface Portal { def: PortalDef; group: THREE.Group; center: THREE.Vector3; locked: string | null; disc: THREE.Mesh }

/** M9l: props that are solid: [radius factor of the half-extent, radius cap] (scatter, pads, arches and chimes stay walk-through) */
const SOLID_PROPS: Record<string, [number, number]> = { lantern: [0.8, 0.7], brazier: [0.8, 0.9], bell: [0.8, 1.4], sundial: [0.85, 1.6], chest: [0.8, 1.2], terminal: [0.8, 0.8], camera: [0.6, 0.3],
  anchor: [0.8, 0.5], anvil: [0.8, 0.9], stone: [0.8, 1.0], erastone: [0.8, 1.0], forge: [0.85, 1.6], pylon: [0.8, 0.7], crate: [0.8, 0.9], shroom: [0.8, 0.8], altar: [0.8, 1.2], camp: [0.3, 0.5] }; /* memory plates are flush discs you stand on, so they stay walkable; a camp is solid only at its fire */
const HUB = {
  obs: [-0.62, 0.62, 0.62] as [number, number, number],
  relay: [0.58, 0.66, 0.62] as [number, number, number],
  gates: [[-0.42, 0.95, 0.42], [0, 1, 0.42], [0.42, 0.95, 0.42]] as [number, number, number][],
  total: [0.62, 0.25, 1] as [number, number, number],
  plot: [-0.55, 0.12, 0.83] as [number, number, number], // the tend-plot where the Seed grows (NB26: its own lower-left clearing, ~7 m from the Observatory door, mirroring the spore basin)
  perch: [-0.66, -0.06, 0.75] as [number, number, number], // NB26: Satoby's lotus perch, beside the tend-plot on the side away from the Observatory
};
function spiralTex(fg: string, bg: string) {
  const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!;
  x.fillStyle = bg; x.beginPath(); x.arc(64, 64, 60, 0, Math.PI * 2); x.fill();
  x.strokeStyle = fg; x.lineWidth = 9; x.lineCap = 'round'; x.beginPath();
  for (let a = 0; a < 15; a += 0.08) { const r = 3 + a * 3.6; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t;
}


/** M8c: carved rune glyphs for the hub Gate Stones (water rings, spore sprig, ember flame), painted once and cached */
const RUNE_TEX: THREE.CanvasTexture[] = [];
function runeTex(i: number) {
  if (RUNE_TEX[i]) return RUNE_TEX[i];
  const c = document.createElement('canvas'); c.width = 96; c.height = 160; const x = c.getContext('2d')!;
  x.strokeStyle = '#fff'; x.fillStyle = '#fff'; x.lineWidth = 7; x.lineCap = 'round'; x.lineJoin = 'round';
  x.beginPath(); x.moveTo(14, 14); x.lineTo(82, 14); x.moveTo(14, 146); x.lineTo(82, 146); x.stroke(); /* top and foot bars */
  x.beginPath();
  if (i === 0) { for (const r of [12, 24, 36]) { x.moveTo(48 + r, 80); x.arc(48, 80, r, 0, Math.PI * 2); } x.moveTo(48, 30); x.lineTo(48, 44); }
  else if (i === 1) { x.moveTo(48, 132); x.lineTo(48, 70); x.quadraticCurveTo(48, 50, 30, 42); x.moveTo(48, 84); x.quadraticCurveTo(52, 60, 70, 52); x.stroke(); x.beginPath();
    for (const [px, py, r] of [[28, 36, 8], [72, 46, 8], [48, 30, 6], [62, 28, 4], [34, 56, 4]]) { x.moveTo(px + r, py); x.arc(px, py, r, 0, Math.PI * 2); } x.fill(); x.beginPath(); }
  else { x.moveTo(48, 132); x.bezierCurveTo(18, 120, 20, 84, 40, 62); x.bezierCurveTo(40, 80, 50, 84, 52, 70); x.bezierCurveTo(54, 52, 46, 40, 52, 26);
    x.bezierCurveTo(70, 46, 82, 70, 76, 96); x.bezierCurveTo(72, 118, 60, 130, 48, 132); x.moveTo(48, 118); x.bezierCurveTo(38, 110, 40, 96, 48, 88); }
  x.stroke();
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return (RUNE_TEX[i] = t);
}

export function startGame(canvas: HTMLCanvasElement) {
  initInput();
  /* start menu: decided before the first world loads so the arrival beats wait behind it and nothing is written */
  const bootMenu = wantStartMenu(); if (bootMenu) { setMenuOpen(true); holdPersist(true); document.body.classList.add('startmenu'); }
  let pendingArrive: (() => void) | null = null; let menuT = 0;
  const $ = (id: string) => document.getElementById(id)!;
  const renderer = new THREE.WebGLRenderer({ canvas, antialias: true, powerPreference: 'high-performance' });
  renderer.setPixelRatio(Math.min(devicePixelRatio, 2)); // replaced by Gfx (quality + pixel budget)
  guardContextLoss(canvas, () => renderer.setAnimationLoop(null));
  const scene = new THREE.Scene();
  scene.background = new THREE.Color(0x0a0818); scene.fog = new THREE.Fog(0x0a0818, 95, 290);
  const camera = new THREE.PerspectiveCamera(62, 1, 0.1, 800);
  let gfx: Gfx | null = null;
  const resize = () => { renderer.setSize(innerWidth, innerHeight, false); camera.aspect = innerWidth / innerHeight; camera.updateProjectionMatrix(); gfx?.resize(); };
  addEventListener('resize', resize); onViewportChange(resize); resize();
  gfx = new Gfx(renderer, scene, camera, ((save as any).quality as Quality) ?? 'auto'); resize();
  const G$ = gfx;
  { const n = 700, a = new Float32Array(n * 3);
    for (let i = 0; i < n; i++) { const v = new V().randomDirection().multiplyScalar(330 + Math.random() * 60); a.set([v.x, v.y, v.z], i * 3); }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(a, 3));
    scene.add(new THREE.Points(g, new THREE.PointsMaterial({ color: 0xffffff, size: 1.2, sizeAttenuation: false, fog: false, toneMapped: false }))); }

  const glowTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!;
    const gr = g.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, 'rgba(255,255,255,1)'); gr.addColorStop(0.4, 'rgba(255,255,255,.35)'); gr.addColorStop(1, 'rgba(255,255,255,0)');
    g.fillStyle = gr; g.fillRect(0, 0, 64, 64); const t = new THREE.CanvasTexture(c); t.userData.keep = true; return t; })();

  // ---------- Sensei (model unchanged) ----------
  const rig = buildSensei(); const senseiRoot = new THREE.Group(); senseiRoot.add(rig.root); rig.root.scale.setScalar(SCALE); scene.add(senseiRoot);
  const spinRing = new THREE.Mesh(new THREE.TorusGeometry(1.2, 0.07, 6, 32), new THREE.MeshBasicMaterial({ color: 0xccffee, transparent: true, opacity: 0.8 }));
  spinRing.rotation.x = Math.PI / 2; spinRing.position.y = MID; spinRing.visible = false; senseiRoot.add(spinRing); glow(spinRing, false);
  // graphics polish only: Sensei's sampled colours stay exact (not tone-mapped); a thin silhouette outline + a soft blob shadow
  rig.root.traverse(o => { const m = (o as THREE.Mesh).material; if (m) (Array.isArray(m) ? m : [m]).forEach(x => { x.toneMapped = false; }); });
  outline(rig.body, 0.026, 0x18221f); rimLight(rig.root, 0.2, 3.6); castShadows(rig.root); /* NB37 */ /* NB27: a touch more silhouette rim so Sensei pops against the dark skies */ /* M9: the suit carries a thin slate-tinted line (was a 0.085 black hull) */
  const shSensei = blobShadow(1.45), shComp = blobShadow(1.6), shKeeper = blobShadow(1.1); scene.add(shSensei, shComp, shKeeper);
  const ride = { lean: 0, brace: 0, prevFace: new V(0, 0, -1), sway: 0, airT: 0, vnPrev: 0 };
  /** squash & stretch spring (x > 0 stretches along up) + a small landing camera kick; whole-body scale only, the models are untouched */
  const sq = { x: 0, v: 0, kick: 0 };

  const player = { p: new V(), v: new V(), face: new V(0, 0, -1), grounded: false, planet: 0, spin: 0, spinId: 0, spinCd: 0, stun: 0, padCd: 0, jumpBuf: 0, coyote: 0, anim: 0, spinAngle: 0, decodeCd: 0, decodes: 0, burns: 0, flyTo: -1, flyT: 0, upv: null as THREE.Vector3 | null, hurts: 0, resets: 0, dashT: 0, dashId: 0, dashUsed: false, dashes: 0, parries: 0 };

  // ---------- world state ----------
  let world: WorldDef = WORLDS.hub; let wg = new THREE.Group(); scene.add(wg);
  let planets: Planet[] = []; let orbs: Orb[] = []; let glitches: Glitch[] = []; let pads: Pad[] = []; let nodes: HackNode[] = []; let portals: Portal[] = [];
  let hazards: Hazard[] = []; let props: Prop[] = []; let labels: THREE.Sprite[] = []; const sess = new Set<string>();
  let sat0: { g: THREE.Group; core: THREE.Mesh; rings: THREE.Mesh[]; sats: THREE.Object3D; face: THREE.Sprite; spin: THREE.Group; tipY: number; base: THREE.Vector3; near: boolean } | null = null;
  const waves: { m: THREE.Mesh; t: number; r?: number }[] = [];
  let fields = new Fields(); let motionT = 0; const cDir = new V(), cCen = new V();
  let stillT = 0; /* seconds standing still (M3 'still' mission steps) */
  /* M4 mechanics state (all session-only) */
  let slowF = 1, bubble: THREE.Mesh | null = null, alarmT = 0, camBlind = 0, dashReq = false;
  /* M5 mechanics state (all session-only): the Epoch Stone era, Echo Strike echoes, Starstring ribbons, era ghosts */
  let era = 0; const ERA_COLS = [0x4f8cff, 0xff6a4a, 0x5fd67a];
  const echoes: { p: THREE.Vector3; t: number; m: THREE.Object3D }[] = [];
  const strings: { seg: object; m: THREE.Mesh; t: number }[] = [];
  const eraGhosts: { pl: Planet; m: THREE.Mesh }[] = [];
  const anchors: { p: THREE.Vector3; planet: number; g: THREE.Group }[] = [];
  const cams: { g: THREE.Group; head: THREE.Object3D; cone: THREE.Mesh; p: THREE.Vector3; n: THREE.Vector3; planet: number; ph: number }[] = [];
  let time = 0, portalCd = 0, loading = false, camInit = false, hubTotalLabel: THREE.Sprite | null = null, faceTargetHub = new V();
  const isPaused = () => !!cut || cutscenes.active || document.body.classList.contains('memwatch') || menuIsOpen() || dlgActive() || journalOpen() || shareOpen() || creditsOn || accountOpen() || !!missions?.open || !!obs?.open || !!summer?.open || !!photo?.on;
  let solidGuard: { p: THREE.Vector3; r: number; k: string }[] = []; /* M9l: points solids must keep clear */
  let photo: Photo | null = null; /* NB29 */ let pur: Purify | null = null; let shr: Shrines | null = null; let gdn: Garden | null = null; let sling: Sling | null = null; let lift: PondLift | null = null; /* NB30 */ let rush: Rush | null = null, rushGate: THREE.Group | null = null, rushGateP: THREE.Vector3 | null = null, rushCool = 0; let com: Comets | null = null, nbHits = 0, nbStun = false; let ab: Abilities | null = null, poundReq = false, pounding = false; /* NB29 #1 */
  let cutCam: { from: THREE.Vector3; to: THREE.Vector3; up: THREE.Vector3 } | null = null;
  let summer: Summerland | null = null; let trail: LotusTrail | null = null; let cut: { t: number; alt: THREE.Vector3; an: THREE.Vector3; pp: THREE.Vector3; pn: THREE.Vector3; side: THREE.Vector3; portal: THREE.Group | null; beam: THREE.Mesh; banner: boolean } | null = null; let camPitch = 0, camZoom = 1, camPitchTgt = 0, camZoomTgt = 1, camYawRem = 0, camManualT = 9, camRecentering = false; let fifthHintT = -99; /* M17 */ let fifth: THREE.Group | null = null, vault: THREE.Group | null = null, vaultRead = false, fifthNear = false; /* M16 */
  let obs: Observatory | null = null; let obsHubT = 0; /* M8: the Observatory (built on first visit; derived state only) */
  let missions: Missions | null = null; let cpT = 0; // mission engine + open-world checkpoint timer
  const lbl = (text: string, color?: string, scale?: number, sub?: string) => { const s = makeLabel(text, color, scale, sub); labels.push(s); return s; };
  const flag = (k: string) => { if (save.flags[k]) return false; save.flags[k] = true; persist(); return true; };
  const learn = (...ids: string[]) => { let first = ''; ids.forEach(i => { if (unlock(i) && !first) first = i; }); if (first) { journalBadge(); say('Journal updated (L)', 2500); const e = JOURNAL.find(j => j.id === first); if (e) shareChip({ kind: 'log', id: first }, `Journal · ${e.title}`); } };
  let memTitles: Map<string, string> | null = null;   /* Memory Alcove scenes by script key (for the share chip after a scene first plays) */
  const memTitle = (k: string) => (memTitles ??= new Map(memoryScenes({ worlds: WORLDS, save, bossBeaten: () => false, elder: () => false } as any).map(s => [s.key, s.title] as [string, string]))).get(k);
  const runScript = (k: string, cb?: () => void) => { const lines = SCRIPTS[k]; if (lines) play(lines, () => { cb?.(); const t = memTitle(k); if (t && !dlgActive()) shareChip({ kind: 'memory', id: k }, `Memory · ${t}`); }); };
  const camFwd = new V(0, 0, -1), camUp = new V(0, 1, 0), camPos = new V(), up = new V();
  const t1 = new V(), t2 = new V(), t3 = new V(), t4 = new V(), nTmp = new V(), qUp = new THREE.Quaternion();
  player.upv = up;
  // ---------- bosses, leaves & Keepers (phase 4) ----------
  const KEEPER_OF: Record<string, KeeperKind> = { pond: 'satoby', sporegrove: 'hush', emberreach: 'og' };
  const KEEPER_J: Record<KeeperKind, string> = { satoby: 'satoby', hush: 'hushk', og: 'ogk' };
  const BOSS_J: Record<string, string> = { counterfeiter: 'counterfeiter', lasttoll: 'lasttoll', warden: 'warden', sentinel: 'sentinel', forge: 'forgeboss', shadowMid: 'shadowface', shadowFinal: 'shadowface', spoof: 'spoof', cairn: 'cairnboss', mimic: 'mimicboss', windbreaker: 'windboss', ronin: 'roninboss', tollkeeper: 'tollboss', rootkit: 'rootboss', rimewyrm: 'wyrmboss', scarab: 'scarabboss', combocube: 'cubeboss', echosmith: 'smithboss', epocheater: 'eaterboss', antispiral: 'antiboss', dimmer: 'dimmerboss' };
  let bossHpPrev = 0; let boss: Boss | null = null, leaves = 3, inv = 0, pendingReset = false, creditsOn = false;
  /* M3 doors: derived from Gates + spores every time, never stored (so nothing on boot writes to the synced save) */
  const act2Stones = () => ACT2_IDS.filter(id => save.gates[id]).length;
  const act3Stones = () => ACT3_IDS.filter(id => save.gates[id]).length;
  const act4Stones = () => ACT4_IDS.filter(id => save.gates[id]).length;
  /* M5 Jade Grains: derived from the grain flags (the chest is never written, it just counts) */
  const grainCount = () => GRAIN_WORLDS.filter(w => save.flags['grain:' + w]).length;
  const doorOpen = (n: number) => n === 2 ? !!(save.gates.pond && save.gates.sporegrove && save.gates.emberreach) && totalSpores() >= 20
    : n === 3 ? act2Stones() >= ACT2_IDS.length && totalSpores() >= 60
    : n === 4 ? act3Stones() >= ACT3_IDS.length && totalSpores() >= 110 : true;
  const rune3 = () => doorOpen(3) && act3Stones() >= ACT3_IDS.length; /* M4: derived, never stored */
  /* M4: device/session state, not the synced save: the Dawnwalk sundial's time of day (0 dawn, 1 noon, 2 dusk) */
  let sunPhase = 0;
  /* 'over:N' (M4): a moving body N is overhead (within ~30 degrees of straight up from the world centre) */
  const overhead = (i: number) => { const pl = planets[i]; return !!pl && pl.c.y / Math.max(1e-3, pl.c.length()) > 0.86; };
  const flagOn = (f: string) => f === 'tenth' ? tenthOpen() : f.startsWith('door:') ? doorOpen(+f.slice(5)) : f === 'sun:noon' ? sunPhase === 1 : f.startsWith('era:') ? era === +f.slice(4) : f.startsWith('over:') ? overhead(+f.slice(5)) : !!save.flags[f];
  /* M8c: every sealed Door names both halves of its lock and how far along you are (Door IV is 110 spores by design: a gap after Door III's 60) */
  const PAD_WAIT = new THREE.Color(); let iceSprayT = 0, iceRoll = 0, iceBack = 0; const camTmp = new THREE.Vector3();
  const doorMsg = (n: number) => { const sp = totalSpores();
    return n === 2 ? `Door II is sealed — open the first three Gates (${['pond', 'sporegrove', 'emberreach'].filter(w => save.gates[w]).length}/3) and gather 20 Lotus Spores (${sp}/20)`
      : n === 3 ? `Door III is sealed — open all five Act II Gates (${act2Stones()}/5) and gather 60 Lotus Spores (${sp}/60)` : `Door IV is sealed — open all five Act III Gates (${act3Stones()}/5) and gather 110 Lotus Spores (${sp}/110)`; };
  /** M4: the Bushido katas (Dash) unlock with the Seven Reeds; Parry works for anyone (a well-timed spin) and is learned on first use */
  const katas = () => !!save.flags['m:reeds:seven:6'];
  /** M4: Hasu Grown after the Taboshi Grove (derived from the flag) */
  const grown = () => !!save.flags.rootGrown;
  let grownSeen = grown();
  /** M3: after the Lotus Rite in Drift Lake, Hasu is a Fledgling (derived from the flag, nothing new stored) */
  const fledge = () => !!save.flags.driftLotus;
  let fledgeSeen = fledge();
  /* M6: the Gate Court's Shadower is a new fight (four phases), so veterans of the old three-phase finale replay it. Nothing old is rewritten */
  const bossKey = (id: string) => id === 'beyond' ? 'boss:veil' : 'boss:' + id;
  const bossBeaten = (w: WorldDef) => rush?.on && rush.world === w.id ? false : w.id === 'rift' ? !!save.flags.riftDone : !!save.flags[bossKey(w.id)];
  /* M6, all derived: Hasu Elder (the Still Sky), the nine Land Stones placed, the Tenth Gate, Rune IV */
  const elder = () => !!save.flags['m:continent:veil:1'];
  let elderSeen = elder();
  const placed = () => LANDS.filter((_, k) => save.flags[`m:continent:gates:${k}`]).length;
  const act4All = () => ACT4_ALL.filter(id => save.gates[id]).length;
  const tenthOpen = () => act4All() >= ACT4_ALL.length && placed() >= LANDS.length && elder() && totalSpores() >= TENTH_SPORES;
  const tenthMsg = () => `The Tenth Gate is shut. It opens for all six Act IV Gate Stones (${act4All()}/6), the nine Land Stones placed on the Continent (${placed()}/9), ${elder() ? 'Hasu’s veil (found)' : 'Hasu’s veil'} and ${TENTH_SPORES} Lotus Spores (${totalSpores()}).`;
  const rune4 = () => !!save.flags.rune4;
  /* M8: Rune I (the Act I Gates), derived exactly as the HUD lights it; it wakes the Observatory */
  const rune1 = () => GATES.filter(g => (g.act ?? 1) === 1).every(g => g.world === 'beyond' ? rune4() : !!save.gates[g.world]);
  let relockTold = false;
  /* M6 per-session state (never saved) */
  let relockAt = -1;
  let boostT = 0, boostSpin = -1, boostTold = false; /* M7 current boost (session only) */
  let hollowArmed = false; /* NB64: session-only */
  let m6Spin = -1, tenthT = 0, chestSpin = -1, chestBusy = false, epi = false;
  const cutsceneUnlockCtx = (): CutsceneUnlockCtx => ({
    flags: save.flags,
    totalSpores: totalSpores(),
    gatesCount: Object.values(save.gates).filter(Boolean).length,
    door2Open: doorOpen(2),
    act2Stones: act2Stones(),
    tenthOpen: tenthOpen(),
    rune4: rune4(),
    rune1: rune1(),
    obsWake: obsWakeSeen(),
    door3Open: doorOpen(3),
    act3Stones: act3Stones(),
    door4Open: doorOpen(4),
    act4Stones: act4Stones(),
    fourRunes: fourRunes(),
    keepersCount: save.keepers.length,
    gates: save.gates,
    grainCount: grainCount(),
    loreCount: Object.keys(save.flags).filter(k => k.startsWith('lore:') && save.flags[k]).length,
    rippleCount: rippleCount(),
  });
  const cutscenes = new CutscenePlayer({
    setCam: pose => {
      cutCam = pose ? { from: pose.from.clone(), to: pose.to.clone(), up: pose.up.clone() } : null;
      if (!pose) camInit = false;
    },
    chime: (f, v) => chime(f, v),
    releaseInput: () => { (input as any)._release?.(); },
    getAnchor: (id: CutsceneId) => {
      const n = up.clone().normalize();
      const fwd = player.face.clone();
      if (fwd.lengthSq() < 1e-4) fwd.copy(camFwd);
      if (id === 'hatch') {
        const target = comp.rig ? player.p.clone().lerp(comp.p, 0.55) : (plotG ? plotG.position.clone() : player.p.clone());
        return { target, up: n, forward: fwd, radius: 5.2 };
      }
      if (id === 'riftAmbush') {
        const rp = portals.find(x => x.def.to === 'rift')?.center;
        return { target: player.p.clone(), secondary: rp ? rp.clone() : player.p.clone().addScaledVector(fwd, 5), up: n, forward: fwd, radius: 8.5 };
      }
      if (id === 'act2') {
        const d2 = portals.find(x => WORLDS[x.def.to]?.act === 2)?.center;
        return { target: player.p.clone(), secondary: d2 ? d2.clone() : player.p.clone().addScaledVector(fwd, 6), up: n, forward: fwd, radius: 9.0 };
      }
      if (id === 'tenthGate') {
        const tg = portals.find(x => WORLDS[x.def.to]?.tenth)?.center;
        const sec = tg ? tg.clone() : (sil ? sil.position.clone() : player.p.clone().addScaledVector(fwd, 8));
        return { target: player.p.clone(), secondary: sec, up: n, forward: fwd, radius: 10.5 };
      }
      // finalIntro
      const bp = boss && boss.p ? boss.p.clone() : player.p.clone().addScaledVector(fwd, 6);
      return { target: bp, secondary: player.p.clone(), up: n, forward: fwd, radius: 8.5 };
    },
  });
  function playCutscene(id: CutsceneId, cb?: () => void) { return cutscenes.play(id, cb); }
  let arriveAt: { world: string; planet: number; spot: Spot } | null = null;
  let sil: THREE.Group | null = null, silYaw = 0, silWalk = -1;

  const keeper = { kind: null as KeeperKind | null, rig: null as Rig | null, p: new V(), n: new V(0, 1, 0), target: null as THREE.Vector3 | null, pulseOnArrive: false, cd: 0, aiCd: 0, pulses: 0, collected: 0, lastMsg: '' };
  const fogs: { p: THREE.Vector3; t: number; m: THREE.Mesh }[] = [];
  let barrierG: THREE.Group | null = null;
  function nearest(p: THREE.Vector3, outN: THREE.Vector3): { i: number; d: number } {
    let bi = 0, bd = 1e9;
    planets.forEach((pl, i) => { if (pl.def.era !== undefined && pl.def.era !== era) return; /* M5: an era body is not there in other eras */ const d = pl.sdf(p, nTmp); if (d < bd) { bd = d; bi = i; outN.copy(nTmp); } });
    return { i: bi, d: bd };
  }
  function disposeGroup(g: THREE.Object3D) {
    // geometry, materials AND their textures (label canvases leaked one GPU texture per label per world switch);
    // shared module-level geometry / textures are tagged userData.keep and survive
    const freeMat = (x: THREE.Material) => { for (const k of ['map', 'alphaMap', 'emissiveMap']) { const t = (x as any)[k] as THREE.Texture | null; if (t && !t.userData.keep) t.dispose(); } x.dispose(); };
    g.traverse(o => { const m = o as THREE.Mesh; if (m.geometry && !m.geometry.userData.keep) m.geometry.dispose(); const mt = m.material as THREE.Material | THREE.Material[] | undefined; if (Array.isArray(mt)) mt.forEach(freeMat); else if (mt) freeMat(mt); });
  }
  const at = (o: THREE.Object3D, x: number, y: number, z: number) => { o.position.set(x, y, z); return o; };
  const faceToward = (o: THREE.Object3D, n: THREE.Vector3, target: THREE.Vector3) => {
    const z = target.clone().sub(o.position); z.addScaledVector(n, -z.dot(n)); if (z.lengthSq() < 1e-6) z.set(0, 0, 1).addScaledVector(n, -n.z);
    z.normalize(); const x = new V().crossVectors(n, z).normalize();
    o.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, n, new V().crossVectors(x, n).normalize()));
  };
  const orient = (o: THREE.Object3D, n: THREE.Vector3) => o.quaternion.setFromUnitVectors(Yv, n);

  function updateHud() {
    { const wn = $('worldName'), k = world.name + '|' + world.subtitle; if (wn.dataset.k !== k) { wn.dataset.k = k; wn.innerHTML = ''; const b = document.createElement('b'); b.textContent = world.name; const s2 = document.createElement('span'); s2.className = 'ws'; s2.textContent = ` — ${world.subtitle}`; wn.append(b, s2); } }
    const sp = orbs.filter(o => o.kind === 'spore'); num('count', sp.filter(o => o.got).length); $('total').textContent = String(sp.length);
    ($('spores') as HTMLElement).style.display = sp.length ? '' : 'none';
    num('grand', totalSpores());
    /* gate diamonds fill in as Gates open; the fourth is a rune glyph (the ◆/◇ stay in the text for readers) */
    /* Act I shows its four; once Door II opens the list becomes the five Act II Gates plus Rune II (lit when all five are open) */
    /* M4: once Door III opens it shows the five Act III Gates plus Rune III */
    const act = doorOpen(4) ? 4 : doorOpen(3) ? 3 : doorOpen(2) ? 2 : 1, a2 = act > 1, gl0 = GATES.filter(g => (g.act ?? 1) === act), gl = [...gl0.filter(g => g.world !== 'beyond'), ...gl0.filter(g => g.world === 'beyond')];
    const RI = (id: RuneId) => `<i aria-hidden="true" style="background-image:url('data:image/svg+xml;utf8,${encodeURIComponent(runeSvg(id, 24).replace(' class="runeIco"', ' xmlns="http://www.w3.org/2000/svg"'))}')"></i>`; /* M16: the scroll rune itself */
    const RN: Record<string, RuneId> = { I: 'toby', II: 'taboshi', III: 'patience', IV: 'satoswap' }; const RT = (r: string) => SCROLL_RUNES.find(x => x.roman === r)!;
    const gOn = (w: string) => w === 'beyond' ? rune4() : !!save.gates[w]; const r1 = !a2 && gl.every(g => gOn(g.world));
    const r2 = act === 3 ? rune3() : a2 && act2Stones() >= ACT2_IDS.length, AN = act === 4 ? 'IV' : act === 3 ? 'III' : 'II';
    const gk = (act === 4 ? 'IV' : act === 3 ? 'III' : a2 ? 'II' : 'I') + gl.map(g => gOn(g.world) ? 1 : 0).join('') + (r2 ? 'r' : '') + (r1 ? 'r1' : ''); if ($('gates').dataset.k !== gk) { $('gates').dataset.k = gk;
    $('gates').innerHTML = `<span class="gl">${a2 ? 'Act ' + AN : 'Gates'}</span> ` + gl.map(g => `<span class="gate${gOn(g.world) ? ' on' : ''}${g.world === 'beyond' ? ' rune' : ''}" title="${g.world === 'beyond' ? 'Rune IV · SATOSWAP · Liquidity' : g.name}">${g.world === 'beyond' ? RI('satoswap') : `<i aria-hidden="true">${gOn(g.world) ? '◆' : '◇'}</i>`}${g.world === 'beyond' ? 'SATOSWAP' : g.short}</span>`).join(' ')
      + (!a2 ? ` <span class="gate rune${r1 ? ' on' : ''}" title="Rune I · TOBY · Family">${RI('toby')}TOBY</span>` : '') /* M6: Act I closes with a derived Rune I (Rune IV moved to Act IV) */
      + (a2 && act < 4 ? ` <span class="gate rune${r2 ? ' on' : ''}" title="Rune ${AN} · ${RT(AN).name} · ${RT(AN).virtue}">${RI(RN[AN])}${RT(AN).name}</span>` : ''); } /* M5: Act IV lists its six stones; Rune IV lights at the end of the finale (M6) */
    $('bMute').textContent = isMuted() ? 'SFX OFF' : 'SFX ON'; $('bMute').classList.toggle('off', isMuted());
  }

  function loadWorld(id: string, from?: string) {
    world = WORLDS[id]; clearMessages(); musicWorld(id); if (!world.dev) missions?.autoTrack(); /* any world with missions picks up its first open required one */
    planets.forEach(pl => pl.dispose()); disposeGroup(wg); scene.remove(wg); wg = new THREE.Group(); scene.add(wg);
    planets = []; orbs = []; glitches = []; pads = []; nodes = []; portals = []; hazards = []; props = []; labels = []; clearSolids(); sat0 = null; hubTotalLabel = null; waves.length = 0; sess.clear();
    boss = null; barrierG = null; fogs.length = 0; anchors.length = 0; cams.length = 0; bubble = null; slowF = 1; sunPhase = 0; alarmT = 0; era = 0; echoes.length = 0; strings.length = 0; eraGhosts.length = 0; keeper.rig = null; inv = 0; pendingReset = false; $('boss').classList.remove('show');
    G$.setWorld(world.id, world.sky); const look = lookOf(world.id);

    planets = world.planets.map(pd => new Planet(pd, !!save.restored[`${world.id}:${pd.id}`]));
    fields = new Fields(world.zones, world.currents, wg, GQ.level !== 'high'); motionT = 0;
    for (const pl of planets) if (pl.def.era !== undefined) { /* M5: a faint ghost shows where an era body sits in the other eras */
      const gm = new THREE.Mesh(new THREE.TorusGeometry(pl.def.size, pl.def.tube ?? 1.5, 6, 64), new THREE.ShaderMaterial({ /* M8c: "out of time" shimmer: a rim-lit veil with bands sliding along the ring and a dissolving speckle, on every quality */
        uniforms: { uC: { value: new THREE.Color(ERA_COLS[pl.def.era] ?? 0xffffff) }, uTime: shared.uTime }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
        vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec2 vU; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform vec3 uC; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec2 vU; float h(vec2 p){ return fract(sin(dot(p, vec2(12.9898, 78.233))) * 43758.5453); } void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.0); float band = smoothstep(0.7, 1.0, sin(vU.x * 60.0 - uTime * 1.6)); float sp = step(0.82, h(floor(vU * vec2(220.0, 14.0)) + floor(uTime * 6.0))); float a = 0.05 + 0.22 * f + 0.12 * band + 0.10 * sp; gl_FragColor = vec4(uC * a, 1.0); }' }));
      gm.position.copy(pl.c); gm.quaternion.copy(pl.q).multiply(new THREE.Quaternion().setFromAxisAngle(new V(1, 0, 0), Math.PI / 2)); wg.add(gm); eraGhosts.push({ pl, m: gm }); }
    planets.forEach(pl => { wg.add(pl.group); if (pl.def.shape === 'sphere') { const a = atmosphere(pl.def.size * 1.06 + 0.5, pl.hackedActive ? 0xff2bd6 : look.atm, pl.def.size < 5 ? 0.7 : 0.95); a.position.copy(pl.c); wg.add(a); pl.group.userData.atm = a; } });
    buildAmbience();
    const preGround = new Set(wg.children); /* M9: planets, atmospheres, fields and ambience are not grounded */
    const faceTarget = planets.length ? planets[world.spawn.planet].spot(world.spawn.spot).p : new V();

    hollowArmed = false;
    // collectibles
    world.orbs.forEach((od, idx) => {
      const got = od.kind === 'key' ? (world.id === 'beyond' ? rune4() : !!save.gates[world.id]) : od.kind === 'grain' ? !!save.flags['grain:' + world.id] : od.kind === 'seed' ? !!save.flags.seedFound : od.kind === 'lore' ? !!save.flags['lore:' + od.journal] : (save.spores[world.id] || []).includes(idx);
      const { p, n } = planets[od.planet].spot(od.spot); const key = od.kind === 'key';
      const grp = new THREE.Group(); const hidden = !!od.hidden; const bloom = !!od.bloom;
      const rid = key ? worldRuneId(world.id, world.act) : null;
      const col = rid ? RUNE_GLYPH_HEX[rid] : od.kind === 'grain' ? 0x3fbf86 : hidden ? 0x7fe3ff : od.kind === 'lore' ? 0xd9f5e8 : bloom || od.kind === 'seed' ? 0x5fd6a0 : 0xa8ffe0;
      const mats: THREE.Material[] = [];
      if (rid) { /* NB63: floating world rune renders as its exact carved 3D Scroll Rune piece */
        const piece = runePiece(rid, { lit: true, lite: GQ.level === 'low', animate: false });
        piece.scale.setScalar(1.15);
        grp.add(piece);
        grp.userData.rune = rid;
        grp.userData.pivot = piece;
        orient(grp, n);
        if (GQ.level === 'high') {
          const gm = new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0.48 });
          const sp = new THREE.Sprite(gm); sp.scale.setScalar(2.9); grp.add(sp);
          mats.push(gm);
        }
      } else {
        const bm: THREE.Material = od.kind === 'grain'
          ? toon(0x28a46e, false)
          : od.kind === 'lore'
            ? toon(0x264844, true)
            : new THREE.MeshBasicMaterial({ color: col, transparent: true });
        let geo: THREE.BufferGeometry = sporeGeo();
        if (od.kind === 'seed') geo = seedGeo();
        if (od.kind === 'lore') geo = loreGeo();
        if (od.kind === 'grain') geo = grainGeo(); /* NB42: carved jade grain */
        const mesh = new THREE.Mesh(geo, bm);
        grp.add(od.kind === 'grain' || od.kind === 'lore' ? mesh : glow(mesh));
        const gm = new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: od.kind === 'grain' || od.kind === 'lore' ? 0.55 : 1 });
        const sp = new THREE.Sprite(gm); sp.scale.setScalar(od.kind === 'lore' ? 2.4 : od.kind === 'grain' ? 2.2 : 1.8); grp.add(sp);
        mats.push(bm, gm);
        if (od.kind === 'grain') { const r = new THREE.Mesh(grainRingGeo(), new THREE.MeshBasicMaterial({ color: 0xffd86b })); r.name = 'keyring'; grp.add(glow(r)); }
      }
      const locked = (key && !!world.boss && !bossBeaten(world)) || (!!od.needs && !save.flags[od.needs]); /* the boss guards the key; reward spores wait for their mission step */
      const alt = od.alt ?? (key ? 2.1 : 1.8);
      const pos = p.clone().addScaledVector(n, alt); grp.position.copy(pos); grp.visible = !got && !locked; wg.add(grp);
      if (od.kind === 'seed' && !got) { // the Seed Vessel: a small stone bowl at the water's edge
        const v = new THREE.Group(); v.position.copy(p); orient(v, n);
        v.add(buildSeedVessel());
        v.add(at(lbl('Seed Vessel', '#8fe6c0', 2.6, 'something small inside'), 0, 2.4, 0)); wg.add(v); grp.userData.vessel = v;
      }
      if (alt > 3 && !got) { // sky spore: a faint jade thread down to the ground hints "reach up"
        const th = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, alt - 0.4, 4), new THREE.MeshBasicMaterial({ color: 0x5fd6a0, transparent: true, opacity: 0.35 }));
        th.position.copy(p).addScaledVector(n, (alt - 0.4) / 2); orient(th, n); wg.add(th); grp.userData.thread = th; // separate: the orb spins on its own
      }
      orbs.push({ m: grp, p: pos, kind: od.kind, bloom, journal: od.journal, idx, planet: od.planet, got, hidden, revealed: !hidden, mats, locked, needs: od.needs });
    });

    // launch / bounce pads
    world.pads.forEach(pd => {
      const { p, n } = planets[pd.planet].spot(pd.spot); const bounce = pd.kind === 'bounce';
      const mat = new THREE.MeshBasicMaterial({ color: pd.kind === 'dive' ? 0xb8a0ff : pd.kind === 'flip' ? 0x7fe3ff : bounce ? 0xffa23a : 0xff7bd0, transparent: true });
      const m = new THREE.Mesh(padGeo(), mat);
      m.position.copy(p).addScaledVector(n, 0.08); orient(m, n); wg.add(m);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.9, 0.08, 8, 24), new THREE.MeshBasicMaterial({ color: bounce ? 0xfff0a0 : 0xfff0a0 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.15; m.add(ring);
      if (GQ.level !== 'low') m.add(buildPadRim(pd.kind));
      (ring.material as THREE.MeshBasicMaterial).transparent = true; glow(ring, false);
      if (pd.kind === 'dive') m.add(at(lbl('Mirror Dive', '#d8c8ff', 2.6, 'step in to cross the lake'), 0, 2.2, 0));
      else if (pd.kind === 'flip') m.add(at(lbl('Flip', '#bff4ff', 2.4, 'to the other side of the road'), 0, 2.2, 0));
      else if (pd.label) m.add(at(lbl(pd.label, '#ffd8a0', 3.0, pd.labelSub), 0, 2.4, 0)); /* M4: named pads (Door III, the Heat Mirage) */
      pads.push({ m, planet: pd.planet, p: p.clone(), n: n.clone(), power: pd.power ?? PAD, kind: pd.kind, needs: pd.needs, flag: pd.flag, flagMsg: pd.flagMsg, spot: pd.spot, aim: pd.aim, drop: !!pd.drop, mat, target: pd.target, hidden: !!pd.hidden, revealed: !pd.hidden, wake: pd.wake });
    });

    // glitch enemies
    world.glitches.forEach(gd => {
      const shadow = !!gd.shadow; const pl = planets[gd.planet];
      if (shadow && pl.restored) return;
      const g = new THREE.Group(); const shards: THREE.Mesh[] = []; const tough = (gd.hp ?? 1) > 1;
      const cols = tough ? [0xff2040, 0x1a0030, 0xff2bd6, 0x000000] : [0xff2bd6, 0x2bf0ff, 0x1a1a22, 0xf8ff3a];
      const fu = { value: 0 };
      const coreM = new THREE.Mesh(new THREE.OctahedronGeometry(tough ? 0.56 : 0.44, 0), glitchSkin(new THREE.MeshBasicMaterial({ color: tough ? 0x1a0030 : 0x1a1a22 }), fu));
      coreM.userData.o = new V(0, 0, 0); g.add(coreM); shards.push(coreM);
      const visorM = new THREE.Mesh(new THREE.BoxGeometry(0.68, 0.11, 0.14), glitchSkin(new THREE.MeshBasicMaterial({ color: tough ? 0xff2040 : 0x2bf0ff }), fu));
      visorM.userData.o = new V(0, 0.06, tough ? 0.44 : 0.35); visorM.position.copy(visorM.userData.o); g.add(visorM); shards.push(visorM);
      const sn = GQ.level === 'low' ? 4 : 7;
      for (let i = 0; i < sn; i++) {
        const a = (i / sn) * Math.PI * 2;
        const sg = i % 2 === 0 ? new THREE.ConeGeometry(0.18, 0.62, 4) : new THREE.OctahedronGeometry(0.24, 0);
        const m = new THREE.Mesh(sg, glitchSkin(new THREE.MeshBasicMaterial({ color: cols[i % 4] }), fu));
        m.rotation.set(a * 0.7, a, a * 0.5);
        m.userData.o = new V(Math.cos(a) * (tough ? 0.78 : 0.62), Math.sin(a * 2) * 0.28, Math.sin(a) * (tough ? 0.78 : 0.62));
        m.position.copy(m.userData.o); g.add(m); shards.push(m);
      }
      if (tough) g.scale.setScalar(1.35);
      let shieldMesh: THREE.Mesh | null = null;
      if (gd.shield) { shieldMesh = new THREE.Mesh(new THREE.IcosahedronGeometry(1.05, 0), new THREE.MeshBasicMaterial({ color: 0xff2bd6, wireframe: true })); g.add(shieldMesh); }
      wg.add(g); glowBright(g, 0.5);
      glitches.push({ g, planet: gd.planet, path: gd.path, a: new V(...(gd.a ?? [0, 0, 1])).normalize(), b: new V(...(gd.b ?? [1, 0, 0])).normalize(), th: gd.th, sp: gd.sp, hp: gd.hp ?? 1, alive: true, t: 0, shards, shadow, lastHit: -1, flash: 0, shield: !!gd.shield, shieldT: 0, stun: 0, shieldMesh, fu });
    });

    // hack nodes (shadow terminals)
    world.nodes.forEach(nd => {
      const pl = planets[nd.planet]; const { p, n } = pl.spot(nd.spot); const done = pl.restored;
      const g = new THREE.Group(); g.position.copy(p); orient(g, n); wg.add(g);
      g.add(buildNodeBody(done));
      const mat = new THREE.MeshBasicMaterial({ color: done ? 0x66ffb0 : 0xff2bd6 });
      const ring = new THREE.Mesh(new THREE.TorusGeometry(0.85, 0.09, 8, 28), mat); ring.position.y = 2.7; g.add(glow(ring, false));
      const spiral = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const x = c.getContext('2d')!; x.strokeStyle = '#fff'; x.lineWidth = 7; x.beginPath();
        for (let a = 0; a < 14; a += 0.1) { const r = 4 + a * 4; x.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r); } x.stroke(); const t = new THREE.CanvasTexture(c);
        const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t, color: done ? 0x66ffb0 : 0xff2bd6, transparent: true, depthWrite: false })); s.scale.setScalar(1.3); return s; })();
      spiral.position.y = 2.7; g.add(spiral);
      const mode = nd.mode ?? 'spin';
      const sub = done ? 'shadow lifted' : nd.firewall ? (mode === 'patience' ? 'decode, then be still' : 'decode, then spin') : 'spin it to hack back';
      const lab = at(lbl(done ? 'NODE RESTORED' : mode === 'patience' ? 'FORGE LOCK' : 'HACK NODE', done ? '#66ffb0' : '#ff5be0', 3.6, sub), 0, 4.4, 0); g.add(lab); g.userData.lab = lab; g.userData.spiral = spiral;
      let cage: THREE.Mesh | null = null;
      if (nd.firewall && !done) { cage = new THREE.Mesh(new THREE.CylinderGeometry(1.6, 1.6, 3.6, 6, 3, true), new THREE.MeshBasicMaterial({ color: 0xff3048, wireframe: true })); cage.position.y = 1.8; g.add(cage); }
      if (mode === 'patience' && !done) { const pr = new THREE.Mesh(new THREE.RingGeometry(2.4, 2.9, 40), new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.25, side: THREE.DoubleSide, forceSinglePass: true })); pr.rotation.x = -Math.PI / 2; pr.position.y = 0.06; g.add(pr); g.userData.pring = pr; }
      nodes.push({ g, planet: nd.planet, p: p.clone(), hits: done ? nd.hits : 0, need: nd.hits, lastHit: -1, ring, mat, done, planetId: nd.planetId, flash: 0, firewall: !!nd.firewall, fwT: 0, mode, still: 0, stillNeed: nd.still ?? 2.5, cage });
    });

    // cooling plates (Emberreach hazard)
    (world.props ?? []).forEach(buildProp);
    (world.hazards ?? []).forEach(hd => {
      const { p, n } = planets[hd.planet].spot(hd.spot);
      const mat = new THREE.MeshBasicMaterial({ color: 0x2b1d1a, side: THREE.DoubleSide });
      const m = new THREE.Mesh(new THREE.CircleGeometry(hd.r, 22), mat); const g = new THREE.Group(); g.add(m); m.rotation.x = -Math.PI / 2;
      g.position.copy(p).addScaledVector(n, 0.07); orient(g, n); wg.add(g);
      const rim = new THREE.Mesh(new THREE.RingGeometry(hd.r, hd.r + 0.18, 22), new THREE.MeshBasicMaterial({ color: 0x5a2a18, side: THREE.DoubleSide })); rim.rotation.x = -Math.PI / 2; rim.position.y = 0.01; g.add(rim);
      hazards.push({ m, mat, planet: hd.planet, p: p.clone(), n: n.clone(), r: hd.r, period: hd.period, phase: hd.phase, hot: false, boss: !!hd.boss, force: hd.boss ? (bossBeaten(world) && world.id === 'emberreach' ? 0 : -1) : 0 });
    });

    // boss (guards the key; Shadower in the rift / past the Gates)
    if (world.boss && !bossBeaten(world)) { boss = makeBoss(bossCtx, world.boss); if (world.boss.kind === 'ronin') { glowBright(boss.rig.g, 0.6); rimLight(boss.rig.g, 0.45, 2.4); } else dressRig(boss.rig.g); /* M8: lit, outlined bosses (the Ronin Echo is Sensei's own shape: left as it was) */ }
    bossHpPrev = boss ? boss.hp : 0;

    // portals
    portalFace.copy(faceTarget); world.portals.forEach(buildPortal);

    if (world.id === "hub") { faceTargetHub.copy(faceTarget); buildHub(faceTarget); }
    fifth = null; vault = null; vaultRead = false; fifthNear = false;
    if (world.id === 'hub') { /* M16: the hidden fifth rune, tucked behind the Observatory */
      /* M17: the Fifth-Leaf Sanctuary on the empty far side (south pole); dormant until all four Scroll Runes are awake, stays lit once claimed */
      const g = fifthPerch(fifthState()); const { p, n } = planets[0].spot({ dir: FIFTH_DIR }); g.position.copy(p); orient(g, n); wg.add(g); g.updateMatrixWorld(true); addSolidObj(g, 0.75, 1.4, 'fifthPerch'); fifth = g;
      const mid = new V(...FIFTH_DIR).add(new V(...SANCT_PORTAL_DIR)).normalize(); const fl = sanctuaryFloor(6.2, planets[0].def.size); const sp = planets[0].spot({ dir: mid.toArray() as [number, number, number] }); fl.position.copy(sp.p).addScaledVector(sp.n, -0.04); orient(fl, sp.n); wg.add(fl); }
    if (world.id === SUMMER_ID) summer?.build(); /* M16: Infinite Summerland */
    if (world.id === OBS_ID) { /* M16: scroll rune plaques on the four hall pillars + the Star-Relic vault */
      const pl = planets[0]; const top = pl.spot(world.spawn.spot).p;
      ([[0.55, 0.45, 0.7], [-0.55, 0.45, 0.7], [0.6, 0.4, -0.7], [-0.6, 0.4, -0.7]] as [number, number, number][]).forEach((d, i) => { const { p, n } = pl.spot({ dir: d }); const t = runeTablet(SCROLL_RUNES[i].id, i === 0 ? rune1() : true, GQ.level !== 'high', false);
        t.scale.setScalar(0.62); const to = top.clone().sub(p); to.addScaledVector(n, -to.dot(n)).normalize(); t.position.copy(p).addScaledVector(n, 1.7).addScaledVector(to, 0.5); faceToward(t, n, top); t.userData.noGround = true; wg.add(t);
        t.add(at(lbl(SCROLL_RUNES[i].name, '#f1e3c2', 2.4, `Rune ${SCROLL_RUNES[i].roman} · ${SCROLL_RUNES[i].virtue}`), 0, 2.15, 0)); });
      const v = relicVault(!!save.flags.fifthRuneFound); const { p, n } = pl.spot({ dir: VAULT_DIR }); v.position.copy(p); orient(v, n); faceToward(v, n, top); wg.add(v); v.updateMatrixWorld(true); addSolidObj(v, 1.0, 3.2, 'relicVault', 0, -0.3);
      v.add(at(lbl(save.flags.fifthRuneFound ? 'Star-Relic Vault' : 'Sealed Alcove', save.flags.fifthRuneFound ? '#9fd0ff' : '#8a93a6', 3.0, save.flags.fifthRuneFound ? 'the Blue-Lotus Star Relic' : 'a small blue lily pad is carved here'), 0, 4.0, 0)); vault = v; }
    dressWorld(world.id, planets, wg, world.spawn, [...portals.map(pt => ({ p: pt.center, r: 3.2 })), ...pads.map(pd => ({ p: pd.p, r: 2.0 })), ...orbs.map(o => ({ p: o.p, r: 1.3 })), ...nodes.map(nd => ({ p: nd.p, r: 1.8 }))]); /* M9l: set pieces keep clear of portals, pads, orbs and nodes */ /* M9j: per-world set dressing (one draw) */
    if (world.id === 'rift' && planets[0]) { /* M9g: mirror shards and broken Gate stubs (one merged draw) */
      const pl = planets[0], G: THREE.BufferGeometry[] = [], dm = new THREE.Object3D();
      for (let k = 0; k < 14; k++) { const a = k * 2.399, z = 0.95 - (k + 0.5) / 14 * 1.9, rr = Math.sqrt(1 - z * z); const dir: [number, number, number] = [Math.cos(a) * rr, z, Math.sin(a) * rr];
        if (Math.abs(dir[1] - 0.94) < 0.12 && Math.abs(dir[2] - 0.33) < 0.3) continue; /* keep the spawn clear */
        const { p, n } = pl.spot({ dir }); dm.position.copy(p).addScaledVector(n, -0.08); dm.quaternion.setFromUnitVectors(new V(0, 1, 0), n); dm.rotateY(k); dm.scale.setScalar(1.2); dm.updateMatrix();
        for (const gg of riftPiece(k)) G.push(gg.applyMatrix4(dm.matrix)); }
      const m = mergedBody(G); m.userData.noGround = true; m.name = 'riftDressing'; wg.add(m); }
    obsHubT = 0; if (world.id === OBS_ID) getObs().build(wg, planets[0], GQ.level !== 'high'); else obs?.close(true);
    sil = null; silWalk = -1; chestBusy = false; tenthT = 0; if (world.id === 'continent' && (!save.flags.epilogue || epi)) buildSil(); /* M6: the far silhouette (gone for good after the epilogue) */
    { const ex = new Set<THREE.Object3D>(preGround); for (const o of orbs) { ex.add(o.m); if (o.m.userData.thread) ex.add(o.m.userData.thread); } for (const gl of glitches) ex.add(gl.g); for (const e of eraGhosts) ex.add(e.m); if (boss) ex.add(boss.rig.g); if (sil) ex.add(sil);
      const gs = groundPass(wg, planets, { exclude: ex, extra: new Set(portals.map(pt => pt.group)), low: GQ.level !== 'high' }); (window as any).__ground = gs; } /* M9: everything placed sits flush on its world */

    // spawn
    const forced = arriveAt && arriveAt.world === world.id ? arriveAt : null; arriveAt = null; /* M6: the epilogue lands on the Tenth Gate isle */
    const resumed = !forced && world.open ? resumeAt() : null; /* open worlds pick up at the last checkpoint, even through the portal */
    const arrive = !forced && !resumed && from && portals.find(pt => pt.def.to === from);
    const sp = arrive ? ((): { p: THREE.Vector3; n: THREE.Vector3 } => { const s = planets[arrive.def.planet].spot(arrive.def.spot); const tg = new V().crossVectors(s.n, new V(0, 0, 1)); if (tg.lengthSq() < 0.01) tg.set(1, 0, 0); tg.normalize(); const pos = s.p.clone().addScaledVector(tg, 4.2); const nn = new V(); const pl = planets[arrive.def.planet]; const dd = pl.sdf(pos, nn); pos.addScaledVector(nn, -dd); return { p: pos, n: nn }; })()
      : forced ? planets[forced.planet].spot(forced.spot) : resumed ?? planets[world.spawn.planet].spot(world.spawn.spot);
    player.p.copy(sp.p); player.v.set(0, 0, 0); player.flyTo = -1; player.stun = 0; player.spin = 0; player.grounded = true; player.planet = forced ? forced.planet : !arrive && world.open && save.checkpoint[world.id] ? save.checkpoint[world.id].planet : world.spawn.planet;
    up.copy(sp.n); camUp.copy(sp.n);
    /* M9l: no solid may crowd a portal, pad, orb, node or the spawn: crowding solids shrink or drop */
    solidGuard = [...portals.map(pt => ({ p: pt.center.clone(), r: 2.2, k: 'portal' })), ...pads.map(pd => ({ p: pd.p.clone(), r: 1.3, k: 'pad' })), ...orbs.map(o => ({ p: o.p.clone(), r: 0.9, k: 'orb' })), ...nodes.map(nd => ({ p: nd.p.clone(), r: 1.2, k: 'node' })), { p: sp.p.clone(), r: 1.6, k: 'spawn' }];
    protectSolids(solidGuard);
    com?.build(); /* NB29 #3 */ gdn?.build(); /* NB29 #6 */ if (world.id === 'hub') sling?.build(); else if (sling) { sling.ring = null; sling.c = null; } /* NB29 #5 */
    buildRushGate(); if (rush?.on) { if (rush.world !== world.id) { rush.cancel(); say('Spire Rush abandoned.', 2500); } else if (boss) { const s3 = planets[boss.def.planet].spot(boss.def.arena); player.p.copy(s3.p); player.planet = boss.def.planet; up.copy(s3.n); camUp.copy(s3.n); player.grounded = true; } } /* NB29 #7 */
    pur?.build(); if (world.id === 'hub') shr?.build(pur?.pool ? [pur.pool.position.clone()] : []); else if (shr) { shr.list = []; shr.spiral = []; shr.center = null; } /* NB29 #4 */
    /* NB29 #2: corrupted patches on restored planets, hub Purity Pool */
    ab?.build(); /* NB29 #1: Bloom Buds + updrafts on earlier worlds */
    if (world.spawn.look && !arrive) { camFwd.copy(planets[world.spawn.planet].spot(world.spawn.look).p).sub(sp.p); camFwd.addScaledVector(sp.n, -camFwd.dot(sp.n)); }
    else { camFwd.crossVectors(sp.n, new V(1, 0, 0)); if (camFwd.lengthSq() < 0.01) camFwd.crossVectors(sp.n, new V(0, 0, 1)); }
    if (camFwd.lengthSq() < 1e-4) camFwd.set(0, 0, -1).addScaledVector(sp.n, sp.n.z); camFwd.normalize(); player.face.copy(camFwd);
    camInit = false; portalCd = 1.6;
    spawnKeeper(); spawnComp(); updateHud(); updateKeeperUi();
    buildLod();
    { /* M15: floating rune stones around the main world, then make every opaque mesh a full bloom occluder */
      clearMystic(); const pl0 = planets[0]; if (pl0 && world.id !== OBS_ID && !world.dev && pl0.def.shape === 'sphere') { const avoid = [...portals.map(pt => pt.center), ...pads.map(pd => pd.p), ...orbs.map(o => o.p)];
        runeStones(wg, pl0.c, pl0.def.size, GQ.level === 'high' ? 7 : 4, lookOf(world.id).rim ?? 0x7fe3ff, world.id.length * 7 + world.planets.length, avoid); }
      solidify(wg); }
    (window as any).__world = world.id;
    if (world.stillField) { bubble = new THREE.Mesh(new THREE.SphereGeometry(1, 24, 16), new THREE.ShaderMaterial({ /* M8c: the Stillness Field is a rippling lens (fresnel rim + rings that run outward), not a flat additive sphere */
      uniforms: { uO: { value: 0 }, uTime: { value: 0 } }, transparent: true, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending,
      vertexShader: 'varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ vP = position; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
      fragmentShader: 'uniform float uO; uniform float uTime; varying vec3 vN; varying vec3 vV; varying vec3 vP; void main(){ float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 2.5); float h = acos(clamp(vP.y, -1.0, 1.0)); float ring = smoothstep(0.75, 1.0, sin(h * 9.0 - uTime * 2.4)) * 0.6; float a = uO * (0.25 + 1.3 * f + ring * (0.4 + f)); gl_FragColor = vec4(mix(vec3(0.55, 1.0, 0.85), vec3(0.85, 0.95, 1.0), f) * a, 1.0); }' })); bubble.visible = false; wg.add(bubble); }
    if (world.sundial) G$.dayPhase(sunPhase);
    if (world.eras) setEra(0, false);

    $('tx').classList.remove('show');
    document.body.classList.toggle('decode', save.decode); journalBadge();
    if (world.id === 'hub' && save.gates.beyond && !rune4() && !relockTold) relockAt = time + 9; /* M6 re-lock: told once per session, never written */
    const arrival = () => {
    if (epi && world.id === 'continent') startEpilogue();
    else if (world.id === 'hub') {
      save.keepers.forEach(k => learn(KEEPER_J[k as KeeperKind]));
      if (save.keepers.length) learn('coop');
      const beats = seedBeats();
      // seed / companion beats play after any main-story beat on this visit
      const tail = (then?: () => void) => { if (beats.length) playBeats(beats, () => { if (then) then(); else say(save.flags.hatched ? `${COMPANION} is with you. R / RIDE to ride, Jump in mid-air to flutter.` : 'The Seed grows with every rune you bring home.', 6000); }); else then?.(); };
      if (doorOpen(4) && actSeen() < 4) { markAct(4); if (!cutsceneSeen('act4')) playCutscene('act4', () => playTitle('Act IV · The Spiral Turns', 4)); else playTitle('Act IV · The Spiral Turns', 4); } /* M5, device-local */
      else if (doorOpen(3) && actSeen() < 3) { markAct(3); if (!cutsceneSeen('act3')) playCutscene('act3', () => playTitle('Act III · The Rootwalker Walks', 3)); else playTitle('Act III · The Rootwalker Walks', 3); } /* device-local, like Act I and II: nothing in the synced save changes */
      else if (doorOpen(2) && actSeen() < 2) { markAct(2); if (!cutsceneSeen('act2')) playCutscene('act2', () => playTitle('Act II · Taboshi Rests in the Pond', 2)); else playTitle('Act II · Taboshi Rests in the Pond', 2); } /* device-local, like Act I: nothing in the synced save changes */
      else if (fourRunes() && !cutsceneSeen('fourRunes')) { playCutscene('fourRunes'); }
      const freshJourney = !hasJourneyProgress(cutsceneUnlockCtx()) && !cutsceneSeen('opening');
      if (freshJourney) { playCutscene('opening', () => { if (flag('prologue')) { learn('still', 'runes', 'sensei'); runScript('prologue'); } }); }
      else if (flag('prologue')) { learn('still', 'runes', 'sensei'); runScript('prologue'); }
      else if (save.gates.sporegrove && save.decode && !save.flags.riftDone && flag('riftAmbush')) { learn('rift'); playCutscene('riftAmbush', () => runScript('riftAmbush', () => tail(() => say('The Mirror Rift is open over the garden pond.', 6000)))); }
      else if (save.flags.hatchMigrated && flag('hatchMigrateMsg')) { learn('seed', 'tendplot', 'hasu', 'flutter'); say(`New: your Seed already hatched while you were away. Meet ${COMPANION}! R / RIDE to ride, Jump in mid-air to Lotus Flutter.`, 9000); }
      else if (save.gates.pond && !save.decode) tail(() => { transmit('[loading ...]', '@sat0ai · Aug 13 2026', 6); say('The relay beside the observatory is waking. Walk up to it.', 7000); });
      else if (beats.length) tail();
      else say('Still-Water Garden. Portals travel · Gates open with each world\u2019s rune · L opens the Journal.', 6000);
    } else if (world.id === OBS_ID && !cutsceneSeen('observatoryIntro')) { playCutscene('observatoryIntro'); }
    else if (world.id === SUMMER_ID) { flag('enter:' + SUMMER_ID); if (!cutsceneSeen('summerland')) playCutscene('summerland'); }
    else if (world.enterScript && flag('enter:' + world.id)) { if (world.enterJournal) learn(...world.enterJournal); runScript(world.enterScript); }
    else if (world.boss && !bossBeaten(world) && world.keyHint) say(world.keyHint + ' Find it.', 6000);
    else if (isTouchUI()) say('Move: left thumb • Jump / Spin' + (save.decode ? ' / Decode' : '') + ': buttons • Camera: drag the right side • MENU: top right', 6000);
    else say('Move: WASD/Arrows or stick • Jump: Space • Spin: Shift/J' + (save.decode ? ' • Decode: F' : '') + ' • Camera: drag or Q/E • Hub: P', 6000);
      };
    if (menuIsOpen() || memLinkHold) { if (!pendingArrive) pendingArrive = arrival; } else arrival(); /* start menu up (or a shared ?memory= link showing): the arrival beats play once the player continues */
  }

  /** M4: portal labels have room for ~34 characters; long lock reasons get a short form there (the full text still shows when you walk in) */
  const shortLock = (t: string) => { if (t.length <= 34) return t;
    const m = t.match(/^Door (II|III|IV) is sealed/); if (m) return { II: 'Needs 3 Gates + 20 spores', III: 'Needs Rune II + 60 spores', IV: 'Needs Rune III + 110 spores' }[m[1]]!;
    if (/^Door [IV]+ · /.test(t)) return t.replace(/^Door [IV]+ · /, '');
    if (t.startsWith('Sealed again')) return 'Sealed again · the Tenth Gate';
    if (t.startsWith('Sealed — the way past')) return 'Sealed · the Tenth Gate';
    if (t.startsWith('The Tenth Gate is shut')) return `Shut · ${act4All()}/6 IV · ${placed()}/9 placed`;
    const st = t.match(/bring (\d+) (Act [IV]+) Gate Stones \((\d+)\/\d+\)/); if (st) return `Sealed · ${st[3]}/${st[1]} ${st[2]} Stones`;
    return t.slice(0, 33) + '…'; };
  /** the lock line on a door to this world, or null when it is open (M8: shared by portals and the Observatory's Warp) */
  function worldLock(target: WorldDef): string | null {
    let locked: string | null = null;
    if (target.id === OBS_ID && !rune1()) return 'Sealed · wakes with Rune I';
    if (target.tenth && !tenthOpen()) locked = tenthMsg();
    else if (target.door && !doorOpen(target.door)) locked = doorMsg(target.door);
    else if (target.soon) locked = target.sealedMsg ?? 'Sealed';
    else if (target.stones && (target.act === 4 ? act4Stones() : target.act === 3 ? act3Stones() : act2Stones()) < target.stones) { const n = target.act === 4 ? act4Stones() : target.act === 3 ? act3Stones() : act2Stones(); locked = `Sealed — bring ${target.stones} Act ${target.act === 4 ? 'IV' : target.act === 3 ? 'III' : 'II'} Gate Stones (${n}/${target.stones})`; }
    else if (target.requires && !save.gates[target.requires]) locked = `Sealed — unlock ${GATES.find(g => g.world === target.requires)!.name}`;
    else if (target.needsDecode && !save.decode) locked = 'Sealed — talk to sat0 at the relay';
    else if (target.needsFlag && !save.flags[target.needsFlag.flag] && !(target.needsFlag.unlessGate && save.gates[target.needsFlag.unlessGate])) locked = target.needsFlag.msg;
    return locked;
  }
  /** M8: a world the Observatory can see: a door to it is shown somewhere and open (derived, nothing stored) */
  function worldKnown(id: string): boolean {
    const t = WORLDS[id]; if (!t || t.dev || worldLock(t)) return false;
    return Object.values(WORLDS).some(h => !h.dev && h.id !== OBS_ID && h.portals.some(pd => pd.to === id && !(pd.showIf && !save.gates[pd.showIf]) && !(pd.hideIfFlag && save.flags[pd.hideIfFlag]) && !(pd.showIfFlag && !save.flags[pd.showIfFlag])));
  }
  const portalFace = new V();
  function buildPortal(pd: PortalDef) {
    const target = WORLDS[pd.to]; let locked: string | null = null;
    if (pd.showIf && !save.gates[pd.showIf]) return;
    if (pd.hideIfFlag && save.flags[pd.hideIfFlag]) return;
    if (pd.showIfFlag && !save.flags[pd.showIfFlag]) return;
    locked = worldLock(target); if (target.tenth && !tenthOpen() && world.id === 'hub' && pd.planet === 0) locked = save.gates.beyond ? 'Sealed again — the way past the Gates is now the Tenth Gate, on the Continent' : 'Sealed — the way past the Gates is the Tenth Gate, on the Continent'; /* M6 re-lock (derived) */
    const { p, n } = planets[pd.planet].spot(pd.spot);
    /* NB34: on a ring (torus) planet the arch is seated on the tube: upright on the true surface normal, walk-through along the tube (tangent to the ring's main circle), narrowed to fit the tube's width, base sunk into a cradle slab that follows the tube's curve */
    const ringPl = planets[pd.planet].def.shape === 'torus' ? planets[pd.planet].def : null, S = ringPl ? Math.min(1, 0.7 * (ringPl.tube ?? 3) / 2.45) : 1, SINK = 0.12;
    const group = new THREE.Group(); group.position.copy(p).addScaledVector(n, ringPl ? 1.85 * S - SINK : 1.9); faceToward(group, n, pd.to === SUMMER_ID && world.id === 'hub' ? planets[0].spot({ dir: FIFTH_DIR }).p : portalFace); /* M17: the Summerland arch faces its altar */
    if (ringPl) { const a = pd.spot.a ?? 0, tg = new V(-Math.sin(a), 0, Math.cos(a)); tg.addScaledVector(n, -tg.dot(n)).normalize(); if (tg.dot(new V(0, 0, 1).applyQuaternion(group.quaternion)) < 0) tg.negate();
      group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(new V().crossVectors(n, tg).normalize(), n, tg)); }
    const host = new THREE.Group(); if (ringPl) { host.scale.setScalar(S); group.add(host); } /* the arch and everything inside it scale together; the label stays full size */
    const hadd = (o: THREE.Object3D) => (ringPl ? host : group).add(o);
    const col = locked ? 0x555a66 : pd.color;
    const ring = new THREE.Mesh(new THREE.TorusGeometry(1.5, 0.14, 10, 36), new THREE.MeshBasicMaterial({ color: col })); hadd(ring);
    const disc = new THREE.Mesh(new THREE.CircleGeometry(1.4, 28), new THREE.MeshBasicMaterial({ color: col, transparent: true, opacity: locked ? 0.08 : 0.16, side: THREE.DoubleSide, forceSinglePass: true, blending: THREE.AdditiveBlending, depthWrite: false })); disc.position.z = -0.02; hadd(disc); /* NB37: a faint glow behind the tunnel window */
    { /* M15: a carved stone arch (stepped plinth, banded columns, voussoirs, keystone gems, lanterns), glowing runes and a layered vortex inside the ring */
      hadd(portalArch(pd.color, !!locked, portals.length, ringPl ? { tube: (ringPl.tube ?? 3) / S, sink: SINK / S } : undefined)); if (!locked) hadd(portalRunes(pd.color, !!ringPl));
      const vx = portalVortex(pd.color, !!locked); vx.position.z = 0.01; hadd(vx);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: col, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: locked ? 0.06 : 0.16 })); halo.scale.setScalar(4.6); hadd(halo); }
    if (pd.to === SUMMER_ID) group.add(summerArch()); /* M16: the one sunlit archway */
    group.add(at(lbl(pd.label, locked ? "#9aa4b4" : "#ffffff", 4, (locked && shortLock(locked)) ?? (pd.doneFlag && save.flags[pd.doneFlag] ? pd.doneSub : pd.sub) ?? 'Walk in to travel'), 0, pd.to === SUMMER_ID ? 5.7 : ringPl ? 3.5 * S + 0.6 : 4.1, 0)); /* NB26: clear of the arch crowns */
    if (!locked) glow(ring, false); /* NB37: the disc no longer blooms (it washed the tunnel out to white) */
    wg.add(group); portals.push({ def: pd, group, center: group.position.clone(), locked, disc });
  }

  function buildHub(faceTarget: THREE.Vector3) {
    const pl = planets[0]; const place = (o: THREE.Object3D, s: Spot, lift = 0) => { const { p, n } = pl.spot(s); o.position.copy(p).addScaledVector(n, lift); orient(o, n); wg.add(o); return { p, n }; };
    // observatory
    const obs = new THREE.Group();
    const obsBody = observatoryBody(); obs.add(obsBody); obs.add(glow(observatoryGlow(), false)); /* M15: lit windows, rune slots, lanterns */ /* M9: stepped plinth, panelled drum, door and steps, brass band, ribbed dome */
    const slit = new THREE.Mesh(new THREE.BoxGeometry(0.6, 1.6, 2.6), new THREE.MeshBasicMaterial({ color: 0x06142a })); slit.position.set(0, 2.5, 1.2); slit.rotation.x = -0.5; obs.add(slit);
    const scope = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.3, 3, 8), toon(0xffd86b)); scope.position.set(0, 3.2, 1.2); scope.rotation.x = 1.0; obs.add(scope);
    { const { n } = place(obs, { dir: HUB.obs }); faceToward(obs, n, faceTarget); obs.updateMatrixWorld(true);
      /* M9l: the drum is solid: a ring of posts plus a core, with the door arc (+z) left open as the entrance */
      addSolidObj(obsBody, 1.5, 4.5, 'observatory:core', 0, -0.6); for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; if (Math.abs(Math.atan2(Math.sin(a), Math.cos(a))) < 0.62) continue; addSolidObj(obsBody, 0.75, 3.5, 'observatory:wall', Math.sin(a) * 2.25, Math.cos(a) * 2.25); } }
    // mirror pond
    const mirror = new THREE.Mesh(new THREE.CircleGeometry(3.2, 32), new THREE.MeshBasicMaterial({ color: 0x8fd8ff })); mirror.rotation.x = -Math.PI / 2; const mg = new THREE.Group(); mg.add(mirror); mirror.position.y = 0.06; mg.add(pondEdge(3.2)); place(mg, { dir: [-0.9, -0.18, -0.4] }); /* NB27: the mirror pond sits ~9 m below the Mirror Rift portal it opened, not under it */ /* M9: edge stones and reeds */
    if (rune3()) { /* M4: Rune III — the Pond ascends (derived from the five Act III Gates) */
      mirror.position.y = 3.4; const col = new THREE.Mesh(new THREE.CylinderGeometry(3.0, 3.2, 3.3, 28, 1, true), new THREE.MeshBasicMaterial({ color: 0x8fd8ff, transparent: true, opacity: 0.16, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending }));
      mg.remove(col); col.geometry.dispose(); /* NB30: the plain cylinder becomes the living Pond Lift column */
      mg.add(at(lbl('THE POND ASCENDS', '#bfe8ff', 3.6, 'Rune III · Pond Lift'), 0, 8.8, 0)); /* above the Mirror Rift portal's own label */ mg.name = 'pondAscends'; }
    if (rune3()) mirror.visible = false; /* NB30: the shimmering Mirror of the Pond replaces the flat disc */
    lift?.build(mg, rune3()); /* NB30 */
    // gate monuments (lit when the world's key is collected)
    // Gate Stones: one standing stone per Act I world, lit when that world's key is home. They are markers, not doors
    // (M3: the old pillar-and-lintel monuments looked like a second portal for each world), so one shared label sits over the middle stone.
    GATES.slice(0, 3).forEach((gt, i) => {
      const on = !!save.gates[gt.world]; const g = new THREE.Group();
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.8, 0), toon(0x7c8598, true)); stone.scale.set(0.8, 2.1, 0.65); stone.position.y = 1.55; g.add(stone);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.08, 6, 18), new THREE.MeshBasicMaterial({ color: on ? 0x7fe3ff : 0x2a3240 })); band.rotation.x = Math.PI / 2; band.position.y = 1.9; band.scale.set(1, 0.8, 1); g.add(band); if (on) glow(band, false);
      const gb = gateBase(i); g.add(gb); /* M9: stepped plinth, inlay ring, rubble */
      { const rune = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.2), new THREE.MeshBasicMaterial({ map: runeTex(i), transparent: true, depthWrite: false, color: on ? 0x9ff0ff : 0x3a4250 })); /* M8c: a carved rune per world on the stone's face */
        rune.position.set(0, 1.32, 0.56); g.add(rune); const back = rune.clone(); back.position.z = -0.56; back.rotation.y = Math.PI; g.add(back); if (on) { glow(rune, false); glow(back, false); } }
      if (i === 1) g.add(at(lbl('Gate Stones', '#7fd0ff', 3.6, `${GATES.slice(0, 3).filter(x => save.gates[x.world]).length} of 3 open · one per world`), 0, 4.4, 0));
      const { n } = place(g, { dir: HUB.gates[i] }); faceToward(g, n, faceTarget);
      g.userData.gate = gt.world; g.updateMatrixWorld(true); addSolidObj(g, 0.85, 3.2, 'gatestone'); void gb;
    });
    hubTotalLabel = lbl(`Total Lotus Spores: ${totalSpores()}`, '#ffd86b', 4);
    const grp = new THREE.Group(); grp.add(hubTotalLabel); hubTotalLabel.position.y = 3.5; const basin = sporeBasin(); grp.add(basin); place(grp, { dir: HUB.total }); addSolidBounds(basin, 'basin', 0.8, 1.6, 2); /* M9e: a lotus basin under the total */
    { const perch = new THREE.Group(); const perchM = satobyPerch(); perch.add(perchM); perch.scale.setScalar(1.3); /* M9e: Satoby's spot beside the tend-plot (NB26: its own spot, no longer in front of the Observatory door) */
      const { n } = place(perch, { dir: HUB.perch }); faceToward(perch, n, faceTarget); addSolidBounds(perchM, 'perch', 0.7, 1.2, 3); }
    { /* M9e: dressing on the Lily Terrace (stone lanterns) and the Ember Terrace (braziers), between the portals, on the flanks */
      const TA = Math.atan2(0.65, -0.75), dummy = new THREE.Object3D();
      for (const [pi, kind] of [[1, 'lily'], [2, 'ember']] as [number, 'lily' | 'ember'][]) { const tp = planets[pi]; if (!tp || tp.def.shape !== 'torus') continue; const G: THREE.BufferGeometry[] = [];
        for (let k = 0; k < 6; k++) for (const db of [-0.45, 0.45]) { if ((k + (db > 0 ? 1 : 0)) % 2) continue; const { p, n } = tp.spot({ a: TA + k * Math.PI / 3 + (kind === 'ember' ? 0.12 : 0), b: Math.PI / 2 + db });
          dummy.position.copy(p).addScaledVector(n, -0.06); dummy.quaternion.setFromUnitVectors(new V(0, 1, 0), n); dummy.rotateY(k * 1.3); dummy.scale.setScalar(1.7); dummy.updateMatrix();
          for (const gg of terraceProp(kind, k)) G.push(gg.applyMatrix4(dummy.matrix)); addSolidStatic(p, n, 0.62, 2.6, 'terrace:' + kind); }
        const m = craftBody(G, true); m.userData.noGround = true; m.name = 'terraceDressing'; wg.add(m); } } /* NB40: glowing lantern cores and living brazier flames ride along as children */
    // sat0's spiral relay
    {
      const g = new THREE.Group(); const awake = !!save.gates.pond;
      const stone = toon(0x8892a4, true);
      void stone; const rb = relayBase(); g.add(rb); /* M9e: stepped hex plinth, carved panels, banded column, struts and a cradle ring */
      /* NB26: the Spire Relay. A double helical ribbon coils up a tall needle and turns on its axis without stopping (one helix and fewer rings on Low) */
      const sp = sat0Spire(awake, GQ.level !== 'high'); g.add(sp.spin); sp.rings.forEach(r => g.add(r)); const core = sp.tip; g.add(core);
      if (awake) { sp.edges.forEach(e => glow(e, false)); sp.rings.forEach(r => glow(r, false)); glow(core, false); }
      const face = new THREE.Sprite(new THREE.SpriteMaterial({ map: spiralTex('#4fb4fe', '#f4f8ff'), transparent: true, depthWrite: false, color: awake ? 0xffffff : 0x666b78 })); face.scale.setScalar(0.9); face.position.y = sp.tipY; face.visible = false; g.add(face); /* kept for the hook; the spiral is the spire itself now */
      const rings = sp.rings;
      const sats = new THREE.Group(); sats.position.y = 4.6; g.add(sats);
      const tri = new THREE.Mesh(new THREE.ConeGeometry(0.26, 0.42, 3), new THREE.MeshBasicMaterial({ color: 0xfa2323 }));
      const blue = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 8), new THREE.MeshBasicMaterial({ color: 0x4fb4fe }));
      const leaf = new THREE.Mesh(new THREE.SphereGeometry(0.26, 10, 6), new THREE.MeshBasicMaterial({ color: 0xb2e9b4 })); leaf.scale.set(1, 0.35, 0.6);
      const sq = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.34, 0.34), new THREE.MeshBasicMaterial({ color: 0x1f6fd6 }));
      [tri, blue, leaf, sq].forEach((m, i) => { const a = i * Math.PI / 2; m.position.set(Math.cos(a) * 2.1, Math.sin(a * 2) * 0.3, Math.sin(a) * 2.1); sats.add(m); });
      sats.visible = awake; glow(sats);
      const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x7fd8ff, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: awake ? 0.85 : 0.12 })); halo.scale.setScalar(2.6); halo.position.y = sp.tipY; g.add(halo);
      if (GQ.level === 'high') { const h2 = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0x4fb4fe, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: awake ? 0.28 : 0.05 })); h2.scale.set(3.6, 7, 1); h2.position.y = 5.2; g.add(h2); }
      g.add(at(lbl('sat0', awake ? '#7fe3ff' : '#8a93a6', 3.4, awake ? (save.decode ? 'spiral relay · talk' : 'activating. · walk up') : '[loading ...]'), 0, 9.0, 0));
      g.userData.spin = sp.spin;
      const { p, n } = place(g, { dir: HUB.relay }); faceToward(g, n, faceTarget); addSolidBounds(rb, 'relay', 0.85, 2.0, 3);
      sat0 = { g, core, rings, sats, face, spin: sp.spin, tipY: sp.tipY, base: p.clone(), near: false };
    }
    if (rune4()) { // after the finale: the fourth glow over the gate row (M6: Rune IV, the four-phase finale)
      const g = new THREE.Group(); const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd86b, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true })); halo.scale.setScalar(7); halo.position.y = 7; g.add(halo);
      const ring = new THREE.Mesh(new THREE.TorusGeometry(2.2, 0.12, 8, 40), new THREE.MeshBasicMaterial({ color: 0xffd86b })); ring.position.y = 7; g.add(glow(ring, false)); g.userData.spinRing = ring;
      g.add(at(lbl('ALL FOUR GLOW', '#ffd86b', 4.4, 'from pond to continent'), 0, 9.6, 0)); const { n } = place(g, { dir: [0, 1, 0.3] }); faceToward(g, n, faceTarget); g.name = 'fourth';
    }
    buildPlot(faceTarget);
    { /* M9: stepping stones from the Gate Stones to the Observatory, the relay and the tend-plot */
      const from = new V(...HUB.gates[1]).normalize(), pts: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
      for (const to of [HUB.obs, HUB.relay, HUB.plot]) { const b = new V(...to).normalize(), ang = from.angleTo(b), len = ang * pl.def.size, n = Math.floor(len / 1.5);
        for (let k = 0; k <= n; k++) { const d = k * 1.5; if (d < 2.6 || len - d < 4.2) continue; const t = d / len, dir = from.clone().lerp(b, t).normalize(); const side = new V().crossVectors(dir, b).normalize().multiplyScalar(0.18 * Math.sin(k * 1.9));
          pts.push(pl.spot({ dir: dir.add(side.multiplyScalar(1 / pl.def.size)).normalize().toArray() as [number, number, number] })); } }
      wg.add(pathStones(pts)); }
  }

  // ---------- boss fights ----------
  const bossCtx: Ctx = {
    get wg() { return wg; }, get planets() { return planets; }, player, input,
    say: (t, ms) => say(t, ms), transmit: (t, src, sec) => transmit(t, src, sec), sfx: n => sfx(n),
    hurt: (from, msg) => hurt(from, msg),
    hazards: () => hazards, fogAt: p => fogAt(p),
    barrier: p => setBarrier(p),
    onDefeat: () => bossDefeated(), onEscape: () => bossEscaped(),
    onPhase: ph => { leaves = 3; sfx('learn'); runScript('final' + ph); },
    flyer: () => !!save.flags.hatched,
    sun: () => sunPhase, era: () => era,
    onParry: () => { player.parries++; if (flag('kataParry')) { learn('katas'); say('Parry! A spin just before a bolt lands sends it back.', 4500); } },
  } as Ctx;
  function fogAt(p: THREE.Vector3) { return fogs.some(f => f.p.distanceTo(p) < 4.2); }
  function startFight() {
    if (!boss) return; boss.started = true; leaves = 3; inv = 1.0; learn(BOSS_J[boss.def.kind]);
    say(`${boss.title.toUpperCase()} — fight!`, 2500); sfx('hack');
  }
  function hurt(from: THREE.Vector3, msg: string) {
    if (inv > 0 || !boss || !boss.active || pendingReset) return;
    inv = 1.3; leaves--; player.hurts++; knockOff();
    const away = player.p.clone().sub(from); away.addScaledVector(up, -away.dot(up)); if (away.lengthSq() < 1e-4) away.copy(player.face).negate(); away.normalize();
    player.v.copy(away).multiplyScalar(9).addScaledVector(up, 7); player.stun = 0.45; player.grounded = false; sfx('hit');
    say(leaves > 0 ? `${msg}  🍃×${leaves}` : msg, 2200); G$.fx.emit({ p: player.p.clone().addScaledVector(up, MID + 0.15), count: 16, color: 0xff5a6a, speed: 5, life: 0.5, size: 0.3 });
    const fx = $('hurtfx'); fx.classList.add('on'); setTimeout(() => fx.classList.remove('on'), 160);
    if (leaves <= 0) pendingReset = true;
  }
  function fightReset() {
    if (!boss) return; player.resets++;
    for (const h of hazards) if (h.boss) h.force = -1;
    boss.reset(); leaves = 3; inv = 2.0;
    const s = planets[boss.def.planet].spot(boss.def.arena); player.p.copy(s.p); player.v.set(0, 0, 0); player.stun = 0; player.flyTo = -1; up.copy(s.n);
    say(boss.def.kind === 'shadowFinal' && boss.phase > 1 ? `Out of leaves. Back to the start of phase ${boss.phase}.` : 'Out of leaves 🍃 — the fight resets. Breathe, then try again.', 4500);
  }
  function bossDefeated() {
    if (!boss) return;
    { const q = player.p.clone().addScaledVector(up, 1.2); G$.fx.emit({ p: q, n: up, count: 70, color: 0xfff2b8, speed: 11, ring: true, life: 1.1, size: 0.42, drag: 1.8 }); G$.fx.emit({ p: q, n: up, count: 50, color: 0x9dffb0, speed: 4, spread: 0.5, life: 2.0, size: 0.34, drag: 0.7, grav: -1.5 }); } /* NB37: the dark lifts: a gold shock ring and rising motes */
    if (rush?.on && rush.world === world.id) { boss.started = false; $('boss').classList.remove('show'); sfx('restore'); const next = rush.floorDone(); (window as any).__lastDefeat = { world: world.id, kind: boss.def.kind, t: time, rush: true }; /* NB29 #7: rush floors never touch the story */
      if (next) { say(`Floor cleared! Next: ${WORLDS[next].name}`, 2200); setTimeout(() => { if (rush?.on) go(next); }, 1800); }
      else { const r = rush.last!; say(`SPIRE RUSH complete in ${r.t.toFixed(1)} s${r.best ? ' · new weekly best!' : ''}`, 6000); learn('nb29rush'); setTimeout(() => { go('hub'); setTimeout(() => shareChip({ kind: 'journey', id: 'journey' }, `Spire Rush · ${r.t.toFixed(1)} s · week ${r.week}`, 12000), 600); }, 2200); }
      return; } const def = boss.def; const w = world.id; boss.started = false;
    save.flags[bossKey(w)] = true; persist(); $('boss').classList.remove('show');
    for (const h of hazards) if (h.boss) h.force = w === 'emberreach' ? 0 : -1;
    const pl = planets[def.planet]; if (pl.hackedActive) { pl.startRestore(boss.p.clone()); save.restored[`${w}:${pl.def.id}`] = true; persist(); }
    const key = orbs.find(o => o.kind === 'key' && o.locked);
    const reveal = () => { if (key && (!key.needs || save.flags[key.needs])) { key.locked = false; key.m.visible = !key.got; sfx('key'); say(`The ${world.keyName} is free — go and take it!`, 5000); } };
    sfx('restore'); say(`${boss.title} defeated!`, 3000);
    const k = KEEPER_OF[w];
    if (def.win) runScript(def.win, () => { if (k) unlockKeeper(k); reveal(); }); else { if (k) unlockKeeper(k); reveal(); }
    (window as any).__lastDefeat = { world: w, kind: def.kind, t: time };
  }
  function bossEscaped() {
    save.flags.riftDone = true; persist(); learn('rift'); $('boss').classList.remove('show');
    (window as any).__lastDefeat = { world: world.id, kind: 'shadowMid', escaped: true, t: time };
    runScript('riftEscape', () => go('hub'));
  }
  function setBarrier(p: THREE.Vector3 | null) {
    if (barrierG) { wg.remove(barrierG); disposeGroup(barrierG); barrierG = null; }
    if (!p) return;
    const n = new V(); nearest(p, n); const g = new THREE.Group(); g.position.copy(p); orient(g, n);
    const dome = new THREE.Mesh(new THREE.SphereGeometry(3.0, 20, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xffd86b, transparent: true, opacity: 0.16, side: THREE.DoubleSide, forceSinglePass: true, depthWrite: false })); g.add(dome);
    (['satoby', 'hush', 'og'] as KeeperKind[]).forEach((k, i) => { const r = buildKeeper(k); const a = i / 3 * Math.PI * 2; r.g.position.set(Math.cos(a) * 3.1, 1.2, Math.sin(a) * 3.1); r.g.rotation.y = -a + Math.PI / 2 * 3; r.g.userData.k = k; g.add(r.g); });
    wg.add(g); barrierG = g; sfx('learn');
  }
  function bossHud() {
    const el = $('boss');
    if (!boss || boss.done || !boss.started || !boss.active || boss.st === 'dead') { el.classList.remove('show'); document.body.classList.remove('bossui'); return; }
    el.classList.add('show'); document.body.classList.add('bossui'); el.classList.toggle('vuln', boss.vuln);
    const fin = boss.def.kind === 'shadowFinal';
    const total = boss.def.kind === 'shadowMid' ? 2 : boss.max, left = boss.def.kind === 'shadowMid' ? Math.max(0, 2 - (boss as any).hitsP1) : boss.hp;
    $('bossName').textContent = boss.title.toUpperCase() + (fin ? `  ·  PHASE ${boss.phase} / 4` : boss.def.kind === 'shadowMid' ? '  ·  MIRROR RIFT' : '  ·  MINI-BOSS');
    { const hk = left + '/' + total; const hp = $('bossHp'); if (hp.dataset.k !== hk) { hp.dataset.k = hk; hp.innerHTML = Array.from({ length: Math.max(0, total) }, (_, i) => `<i class="pip${i < left ? ' on' : ''}">${i < left ? '◆' : '◇'}</i>`).join(''); } }
    $('bossTip').textContent = touchify(boss.tip);
    { const lv = $('bossLeaves'), lk = String(leaves); if (lv.dataset.k !== lk) { lv.dataset.k = lk; lv.innerHTML = [0, 1, 2].map(i => `<i class="lf${i < leaves ? '' : ' off'}"></i>`).join(''); lv.title = `${leaves} of 3 lotus leaves left`; } }
  }

  // ---------- Keepers (AI helper or Player 2) ----------
  function spawnKeeper() {
    const k = save.keeper as KeeperKind;
    if (!k || !save.keepers.includes(k) || !planets.length) { keeper.kind = null; keeper.rig = null; return; }
    keeper.kind = k; keeper.rig = buildKeeper(k); keeper.rig.g.scale.setScalar(0.8); castShadows(keeper.rig.g); wg.add(keeper.rig.g);
    keeper.p.copy(player.p).addScaledVector(up, 2.2).addScaledVector(player.face, -1.6); keeper.target = null; keeper.cd = 0; keeper.aiCd = 1.5;
  }
  function unlockKeeper(k: KeeperKind) {
    const first = !save.keepers.length;
    if (!save.keepers.includes(k)) save.keepers.push(k);
    save.keeper = k; persist(); learn(KEEPER_J[k], 'coop');
    if (keeper.rig) wg.remove(keeper.rig.g); spawnKeeper(); updateKeeperUi(); sfx('learn');
    say(`${KEEPER_INFO[k].name} joined! ` + (first ? 'O = co-op for a 2nd player · C = switch Keeper' : 'C = switch Keeper'), 6000);
    if (first && !cutsceneSeen('keeperAwaken')) playCutscene('keeperAwaken');
  }
  function toggleCoop() {
    if (!save.keepers.length) { say('No Keeper yet. Beat the Pond’s mini-boss.', 2500); return; }
    save.coop = !save.coop; persist(); updateKeeperUi();
    say(save.coop && isTouchUI() ? 'CO-OP ON — Player 2: tap where the Keeper should go (it pulses on arrival). Player 1 moves with the stick.' : save.coop ? 'CO-OP ON — Player 2: arrow keys + Enter, or click / tap where the Keeper should go (it pulses on arrival). Player 1 moves with WASD / stick.' : 'Co-op off — the Keeper helps on its own.', 6000);
  }
  function cycleKeeper() {
    if (save.keepers.length < 2) { if (save.keepers.length) say('Only one Keeper so far.', 1800); return; }
    const i = save.keepers.indexOf(save.keeper); save.keeper = save.keepers[(i + 1) % save.keepers.length]; persist();
    const old = keeper.p.clone(); if (keeper.rig) wg.remove(keeper.rig.g); spawnKeeper(); keeper.p.copy(old); updateKeeperUi();
    say(`${KEEPER_INFO[save.keeper as KeeperKind].name}: ${KEEPER_INFO[save.keeper as KeeperKind].perk}.`, 3000);
  }
  function updateKeeperUi() {
    document.body.classList.toggle('coop', save.coop && save.keepers.length > 0);
    const has = save.keepers.length > 0; ($('b2P') as HTMLButtonElement).hidden = !has; ($('bKeeper') as HTMLButtonElement).hidden = save.keepers.length < 2;
    $('b2P').classList.toggle('on', save.coop); $('b2P').textContent = save.coop ? '2P ON' : '2P';
    const k = keeper.kind ?? (save.keeper as KeeperKind);
    $('keeperHud').innerHTML = has && k ? `<span class="ico i-paw" aria-hidden="true"></span><span class="sr">Keeper: </span><b style="color:${KEEPER_INFO[k].css}">${KEEPER_INFO[k].name}</b><span class="sub"> · ${save.coop ? 'Player 2' : 'AI helper'}</span>` : '';
  }
  const kn = new V(), kv = new V(), ray = new THREE.Raycaster();
  function keeperPulse() {
    if (!keeper.rig || !keeper.kind || keeper.cd > 0) return false;
    const k = keeper.kind, info = KEEPER_INFO[k]; keeper.cd = save.coop ? 1.6 : 3.2; keeper.pulses++; sfx('tx');
    const r = 3.5;
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.08, 6, 40), new THREE.MeshBasicMaterial({ color: info.color, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    nearest(keeper.p, kn); m.position.copy(keeper.p); orient(m, kn); m.rotateX(Math.PI / 2); wg.add(m); waves.push({ m, t: 0, r: r - 1 });
    let stunned = 0;
    for (const e of glitches) if (e.alive && e.g.position.distanceTo(keeper.p) < r + 0.5) { e.stun = k === 'og' ? 3.5 : 2.5; stunned++; }
    const bm = boss && boss.active ? boss.keeperPulse(keeper.p, r, k) : null;
    if (k === 'hush') { const fp = keeper.p.clone().addScaledVector(kn, -1.6); const f = new THREE.Mesh(new THREE.SphereGeometry(4, 16, 10), new THREE.MeshBasicMaterial({ color: 0xdfe6f2, transparent: true, opacity: 0.22, depthWrite: false })); f.position.copy(fp); wg.add(f); fogs.push({ p: fp, t: 4, m: f }); }
    const msg = bm ?? (stunned ? `${info.name} stunned ${stunned} glitch${stunned > 1 ? 'es' : ''}!` : k === 'hush' ? 'Hush leaves a stillness fog.' : '');
    if (msg) say(msg, 1800);
    (window as any).__lastPulse = { kind: k, stunned, boss: bm, t: time, at: keeper.p.toArray() };
    return true;
  }
  function updateKeeper(dt: number, right: THREE.Vector3) {
    if (!keeper.rig || !keeper.kind) { p2.act = false; p2.tap = null; return; }
    keeper.cd = Math.max(0, keeper.cd - dt); keeper.aiCd = Math.max(0, keeper.aiCd - dt);
    nearest(keeper.p, kn); const coop = save.coop;
    if (coop && p2.tap) { // click / tap: raycast the planets, fly there, pulse on arrival
      const tp = p2.tap; p2.tap = null;
      ray.setFromCamera(new THREE.Vector2(tp.x / innerWidth * 2 - 1, -(tp.y / innerHeight) * 2 + 1), camera);
      const hit = ray.intersectObjects(planets.map(pl => pl.group), true)[0];
      if (hit) { const hp = hit.point.clone(); const hn = new V(); nearest(hp, hn); keeper.target = hp.addScaledVector(hn, 2.0); keeper.pulseOnArrive = true; (window as any).__lastTap = { at: keeper.target.toArray(), t: time }; }
    }
    if (coop && (p2.x || p2.y)) {
      keeper.target = null; kv.set(0, 0, 0).addScaledVector(camFwd, p2.y).addScaledVector(right, p2.x); kv.addScaledVector(kn, -kv.dot(kn));
      if (kv.lengthSq() > 1e-4) keeper.p.addScaledVector(kv.normalize(), 10 * dt);
    } else if (keeper.target) {
      kv.copy(keeper.target).sub(keeper.p); const l = kv.length();
      if (l < 0.7) { keeper.target = null; if (keeper.pulseOnArrive) { keeper.pulseOnArrive = false; keeper.cd = 0; keeperPulse(); } }
      else keeper.p.addScaledVector(kv, Math.min(l, 15 * dt) / l);
    } else if (!coop) {
      const home = kv.copy(player.p).addScaledVector(up, 2.6).addScaledVector(player.face, 0.4).addScaledVector(right, 2.4);
      keeper.p.lerp(home, 1 - Math.exp(-3.5 * dt));
    }
    // hover ~2 m over the nearest surface
    const d = nearest(keeper.p, kn).d; keeper.p.addScaledVector(kn, (2.0 - d) * Math.min(1, dt * 6));
    // leash
    collide(keeper.p, null, 0.5); const far = keeper.p.distanceTo(player.p);
    if (far > 40) keeper.p.copy(player.p).addScaledVector(up, 2.4); else if (far > 16) keeper.p.lerp(t3.copy(player.p).addScaledVector(up, 2.4), 1 - Math.exp(-4 * dt));
    // Player 2 pulse (Enter)
    if (p2.act) { p2.act = false; if (coop) keeperPulse(); }
    // AI helper: pulses on its own at nearby threats (slower than a human, so it assists rather than carries)
    if (!coop && keeper.aiCd <= 0 && keeper.cd <= 0) {
      const kp = keeper.p; let want = glitches.some(e => e.alive && e.stun <= 0 && e.g.position.distanceTo(kp) < 3.8);
      if (!want && boss && boss.active) want = boss.bolts.some(b => b.p.distanceTo(kp) < 3.5) || boss.marks.some(m => m.p.distanceTo(kp) < 3.5) || (boss.p.distanceTo(kp) < 4.5 && ['chase', 'tele', 'eyeOpen', 'gaze', 'volley'].includes(boss.st));
      if (want) { keeperPulse(); keeper.aiCd = 4.5; }
    }
    // Satoby: spore magnet
    if (keeper.kind === 'satoby') for (const o of orbs) if (!o.got && o.kind === 'spore' && !o.bloom && o.revealed && !o.locked && o.p.distanceTo(keeper.p) < 4.5) { o.p.lerp(keeper.p, Math.min(1, dt * 2.2)); o.m.position.copy(o.p); }
    // pose
    const g = keeper.rig.g; g.position.copy(keeper.p).addScaledVector(kn, Math.sin(time * 3) * 0.15); faceToward(g, kn, camera.position);
    animateKeeper(keeper.rig, time, keeper.kind); keeper.n.copy(kn);
  }
  // ---------- Phase 5: the Seed & the companion ----------
  let overviewOn = false; let ovDist: number | null = null; let shotCam: { from: THREE.Vector3; to: THREE.Vector3; up: THREE.Vector3 } | null = null; let plotG: THREE.Group | null = null; let plotStage = -1; let plotLabel: THREE.Sprite | null = null;
  const comp = { rig: null as Rig | null, p: new V(), n: new V(0, 1, 0), face: new V(0, 0, 1), mounted: false, fluttered: false, flut2: false, glides: 0, flutT: 0, flee: 0, calling: false, flutters: 0, mounts: 0, knocks: 0, hopT: 0 };
  let compWantMount = true; // remembered across worlds
  const STAGE_NAME = ['', 'Seed', 'Sprout', 'Bud', 'Jade pod', 'Hatched'];
  function seedStage() { const f = save.flags; if (!f.seedPlanted) return 0; if (f.hatched) return 5; if (f.riftDone) return 4; if (save.gates.sporegrove) return 3; if (save.gates.pond) return 2; return 1; }
  /** story beats owed on this hub visit, in order; each flag is set when queued so a reload never replays it */
  function seedBeats(): string[] {
    const f = save.flags, b: string[] = [];
    if (save.gates.pond && !f.seedFound) f.seedFound = true; // walked past the vessel: Satoby carried it home
    if (f.seedFound && !f.seedPlanted) { b.push('seedPlant'); f.seedPlanted = true; }
    if (!f.seedPlanted) return b;
    if (save.gates.pond && !f.hatched && !f.stage2) { if (save.keepers.includes('satoby')) b.push('seedSprout'); f.stage2 = true; }
    if (save.gates.sporegrove && !f.hatched && !f.stage3) { if (save.keepers.includes('hush')) b.push('seedBud'); f.stage3 = true; }
    if (f.riftDone && !f.hatched) b.push('hatch');
    persist(); return b;
  }
  function playBeats(names: string[], done: () => void) {
    const next = (i: number) => {
      if (i >= names.length) return done();
      const k = names[i];
      if (k === 'seedPlant') learn('tendplot');
      if (k === 'hatch') { startHatch(); return playCutscene('hatch', () => runScript('hatch', () => { finishHatch(); next(i + 1); })); }
      refreshPlot(); runScript(k, () => next(i + 1));
    };
    next(0);
  }
  function plotSpot() { return planets[0].spot({ dir: HUB.plot }); }
  function startHatch() { // the pod splits: Hasu stands beside the plot while everyone reacts
    save.flags.hatched = true; persist(); refreshPlot(4); compWantMount = false; spawnComp();
    const s = plotSpot(); const side = new V().crossVectors(s.n, new V(0, 0, 1)).normalize();
    comp.p.copy(s.p).addScaledVector(side, 1.6); comp.mounted = false; sfx('restore');
    { const fwd = new V().crossVectors(side, s.n).normalize(); const pos = s.p.clone().addScaledVector(fwd, 5.2).addScaledVector(side, 0.8); const nn = new V(); pos.addScaledVector(nn, -planets[0].sdf(pos, nn)); player.p.copy(pos); player.v.set(0, 0, 0); up.copy(nn); camUp.copy(nn); }
    comp.face.copy(player.p).sub(comp.p); comp.face.addScaledVector(s.n, -comp.face.dot(s.n)).normalize(); comp.n.copy(s.n); // Hasu looks at Sensei
    const lp = plotSpot().p.clone().addScaledVector(side, 0.8); camFwd.copy(lp).sub(player.p); camFwd.addScaledVector(up, -camFwd.dot(up)).normalize(); player.face.copy(camFwd); camInit = false;
    updateComp(0, 0); (window as any).__hatch = { t: time };
  }
  function finishHatch() { refreshPlot(); learn('hasu', 'flutter'); document.body.classList.add('hatched'); }
  function refreshPlot(force?: number) {
    if (world.id !== 'hub' || !plotG) return; const st = force ?? seedStage(); if (st === plotStage && force === undefined) return;
    const old = plotG.getObjectByName('stage'); if (old) { plotG.remove(old); disposeGroup(old as THREE.Group); }
    const oldA = plotG.getObjectByName('nb44stageAccent'); if (oldA) { plotG.remove(oldA); disposeGroup(oldA as THREE.Group); }
    plotStage = st; if (st > 0) { const m = buildSeedStage(st); m.name = 'stage'; m.position.y = 0.35; m.scale.setScalar(0.9 + Math.min(0.7, totalSpores() / 80)); plotG.add(m); }
    { const acc = plotStageAccent(st); if (acc) { acc.position.y = 0.35; plotG.add(acc); } }
    if (plotLabel) { plotG.remove(plotLabel); labels.splice(labels.indexOf(plotLabel), 1); }
    plotLabel = lbl('Tend-plot', '#8fe6c0', 3.2, st === 0 ? 'empty · find a seed' : st === 5 ? `${COMPANION} hatched here` : `${STAGE_NAME[st]} · stage ${Math.min(st, 4)}/4 · fed ${totalSpores()} spores`);
    plotLabel.position.y = 3.6; plotG.add(plotLabel);
  }
  function buildPlot(faceTarget: THREE.Vector3) {
    const g = new THREE.Group(); const stone = toon(0x8892a4, true);
    g.add(plotBody()); { const acc = plotGlow(); if (acc) g.add(acc); } void stone; /* M9: soil bed with furrows, varied border stones and moss, the bound Taboshi leaves (was 12 draws, now 1) */
    const { p, n } = plotSpot(); g.position.copy(p); orient(g, n); faceToward(g, n, faceTarget); wg.add(g); plotG = g; plotStage = -1; plotLabel = null; refreshPlot();
  }
  function spawnComp() {
    comp.rig = null; comp.flee = 0; comp.calling = false; comp.fluttered = false; comp.flutT = 0;
    document.body.classList.toggle('hatched', !!save.flags.hatched);
    if (!save.flags.hatched) { comp.mounted = false; document.body.classList.remove('riding'); return; }
    comp.rig = buildCompanion(fledge(), grown(), elder()); gdn?.dress(comp.rig.g); /* NB29 #6 */ outline(comp.rig.g, 0.022, 0x061a0a); rimLight(comp.rig.g, 0.24, 3.0); castShadows(comp.rig.g); wg.add(comp.rig.g); comp.p.copy(player.p); comp.n.copy(up); comp.face.copy(player.face); comp.mounted = compWantMount;
    if (!comp.mounted) { const r = new V().crossVectors(player.face, up).normalize(); comp.p.addScaledVector(r, -1.6); }
    updateComp(0, 0);
  }
  function mount() { comp.mounted = true; comp.calling = false; compWantMount = true; comp.mounts++; sfx('jump'); comp.hopT = 0.3; }
  function toggleRide() {
    if (!comp.rig) { say(save.flags.hatched ? '' : save.flags.seedFound ? 'The Seed is still growing in the garden tend-plot.' : 'Nothing to ride… yet.', 2200); return; }
    if (comp.mounted) { comp.mounted = false; compWantMount = false; const r = new V().crossVectors(player.face, up).normalize(); comp.p.copy(player.p).addScaledVector(r, -1.5); say(`Hopped off ${COMPANION}.`, 1200); return; }
    if (comp.flee > 0) { say(`${COMPANION} is still shaken. Give it a moment.`, 1500); return; }
    if (comp.p.distanceTo(player.p) < 3.5) mount(); else { comp.calling = true; say(`${COMPANION}! (it's hopping over)`, 1500); }
  }
  function knockOff() {
    if (!comp.mounted) return; comp.mounted = false; comp.flee = 2.5; comp.knocks++; comp.p.copy(player.p); comp.fluttered = false; comp.flutT = 0;
    say(`${COMPANION} got spooked and hopped off! R / RIDE to call it back.`, 2200);
  }
  const cq = new THREE.Matrix4(), cx = new V(), cz = new V(), cn = new V(), cv = new V();
  function updateComp(dt: number, speed: number) {
    document.body.classList.toggle('riding', comp.mounted);
    if (!comp.rig) return;
    comp.flee = Math.max(0, comp.flee - dt); comp.hopT = Math.max(0, comp.hopT - dt);
    let moving = false;
    if (comp.mounted) { comp.p.copy(player.p); comp.n.copy(up); comp.face.copy(player.face); moving = player.grounded && speed > 1; }
    else {
      nearest(comp.p, cn);
      const right = cx.crossVectors(player.face, up).normalize();
      const tgt = cv.copy(player.p);
      if (comp.flee > 0) tgt.copy(comp.p).add(t4.copy(comp.p).sub(player.p).setLength(4)); else if (!comp.calling) tgt.addScaledVector(player.face, -2.0).addScaledVector(right, -1.6);
      const d = cz.copy(tgt).sub(comp.p); d.addScaledVector(cn, -d.dot(cn)); const l = d.length();
      const spd = comp.calling ? 16 : comp.flee > 0 ? 9 : Math.min(13, 4 + l * 2);
      if (dt > 0 && l > (comp.calling ? 0.3 : 1.0)) { comp.p.addScaledVector(d, Math.min(l, spd * dt) / l); comp.face.copy(d).normalize(); moving = true; }
      collide(comp.p, null, 0.6); const sd = nearest(comp.p, cn).d; comp.p.addScaledVector(cn, -sd); comp.n.copy(cn);
      if (comp.p.distanceTo(player.p) > 30) { comp.p.copy(player.p); comp.n.copy(up); }
      if (comp.calling && comp.p.distanceTo(player.p) < 1.8 && comp.flee <= 0 && player.grounded) mount();
      comp.face.addScaledVector(comp.n, -comp.face.dot(comp.n)); if (comp.face.lengthSq() < 1e-4) comp.face.copy(player.face); comp.face.normalize();
    }
    const g = comp.rig.g; const hop = moving ? Math.abs(Math.sin(time * 11)) * 0.28 : comp.hopT > 0 ? comp.hopT : 0;
    g.position.copy(comp.p).addScaledVector(comp.n, hop);
    cx.crossVectors(comp.n, comp.face).normalize(); cz.crossVectors(cx, comp.n).normalize(); cq.makeBasis(cx, comp.n, cz); g.quaternion.setFromRotationMatrix(cq);
    const parts = comp.rig.parts; const sw = moving ? Math.sin(time * 11) * 0.7 : 0;
    parts.legL.rotation.x = comp.flutT > 0 ? -0.9 + Math.sin(time * 30) * 0.5 : sw; parts.legR.rotation.x = comp.flutT > 0 ? -0.9 - Math.sin(time * 30) * 0.5 : -sw;
    parts.saddle.rotation.y = comp.flutT > 0 ? time * 14 : 0; // the lotus petals whirl during a flutter
    parts.body.scale.set(1, comp.flutT > 0 ? 0.92 : 1, 1); parts.body.rotation.z = comp.mounted ? ride.lean * 0.6 : 0;
    if (elder()) { /* M8: Hasu Elder idle: the veil ring drifts and turns, the crown leaves sway, the long wingtips breathe; slower and calmer when standing */
      const ud = comp.rig.g.userData; if (!ud.eb) { const b = parts.body as THREE.Object3D; ud.eb = { veil: b.getObjectByName('veil'), crown: b.children.filter(o => o.name === 'crown').map(o => [o, o.rotation.z] as const), wing: b.children.filter(o => o.name === 'wing').map(o => [o, o.rotation.z, o.position.x] as const), vy: (b.getObjectByName('veil')?.position.y ?? 1.82) }; }
      const E = ud.eb, k = moving ? 0.35 : 1, t = time;
      if (E.veil) { E.veil.position.y = E.vy + Math.sin(t * 1.3) * 0.06 * k; E.veil.rotation.z = t * 0.4; E.veil.rotation.y = Math.sin(t * 0.7) * 0.12 * k; }
      E.crown.forEach(([o, z]: readonly [THREE.Object3D, number], j: number) => { o.rotation.z = z + Math.sin(t * 1.6 + j * 1.1) * 0.08 * k; });
      E.wing.forEach(([o, z]: readonly [THREE.Object3D, number, number], j: number) => { const sx = Math.sign(o.position.x) || 1; o.rotation.z = z + sx * (Math.sin(t * 1.1 + j * 0.5) * 0.07 * k + (comp.flutT > 0 ? Math.sin(t * 28) * 0.3 : 0)); });
    }
    g.visible = true;
  }
  function compHudText() {
    if (!save.flags.hatched) { if (world.id === 'hub' && save.flags.seedPlanted) { const st = seedStage(); return `🌱 Seed · ${STAGE_NAME[st]} (stage ${Math.min(st, 4)}/4) · fed ${totalSpores()} spores`; } return save.flags.seedFound && !save.flags.seedPlanted ? '🌱 Carrying the Seed' : ''; }
    if (!comp.rig) return '';
    if (comp.mounted) {
      if (isTouchUI()) return grown() ? `🪷 Riding ${COMPANION} (${elder() ? 'Elder' : 'Grown'}) · Jump mid-air: two flutters · hold Jump: glide · tap HOP OFF` : fledge() ? `🪷 Riding ${COMPANION} (Fledgling) · Jump mid-air: two flutters · hold Jump: glide · tap HOP OFF` : `🪷 Riding ${COMPANION} · Jump in mid-air: Lotus Flutter${comp.fluttered ? ' (used, land to refresh)' : ''} · tap HOP OFF`;
      return grown() ? `🪷 Riding ${COMPANION} (${elder() ? 'Elder' : 'Grown'}) · two flutters · hold Jump: glide · R: hop off` : fledge() ? `🪷 Riding ${COMPANION} (Fledgling) · Jump in mid-air: two flutters · hold Jump: glide · R: hop off` : `🪷 Riding ${COMPANION} · Jump in mid-air: Lotus Flutter${comp.fluttered ? ' (used, land to refresh)' : ''} · R: hop off`;
    }
    if (comp.flee > 0) return `${COMPANION} is spooked (${comp.flee.toFixed(1)}s)`;
    return comp.calling ? `${COMPANION} is hopping over…` : `${COMPANION} nearby · ${isTouchUI() ? 'tap RIDE' : 'R / RIDE to ride'}`;
  }
  function showCredits() {
    creditsOn = true; document.body.classList.add('dlg','credits');
    const ash = [0, 1, 2].filter(i => save.flags[`ash${i}`]).length, kept = [0, 1, 2].filter(i => save.flags[`kept${i}`]).length;
    const bosses = Object.keys(save.flags).filter(k => k.startsWith('boss:')).length + (save.flags.riftDone ? 1 : 0);
    $('credRoll').innerHTML = `<h1>TobyVerse</h1><p>The Quantum Spiral</p><p class="q">“when all four glow, TOBYWORLD ascends from pond to continent.”</p>
      <h2>Your journey</h2><p>${totalSpores()} Lotus Spores · ${GATES.filter(g => g.world !== 'beyond' && save.gates[g.world]).length} Gates · ${grainCount()} of 9 Jade Grains</p><p>${bosses} guardians answered · ${save.keepers.length} Keepers beside you</p>${ash + kept ? `<p>${ash} ${ash === 1 ? 'ingot' : 'ingots'} became ash · ${kept} kept</p>` : ''}
      <h2>Starring</h2><p>Sensei, a quiet bushido toad</p><p>${COMPANION}, Taboshi green, now an Elder</p><p>sat0 🌀, the spiral relay</p><p>Shadower, the hacker who wanted a toll on every gate</p>
      <h2>The Keepers</h2><p>Satoby · Hush · OG</p>
      <h2>Guardians</h2><p>Ripple Warden · Mycelium Sentinel · Forge Warden · Spoof · Cairnbreaker · Kiribako Mimic · Windbreaker · Ronin Echo</p><p>Tollkeeper · Rootkit · Rimewyrm · Dune Scarab Queen · Combination Cube · Echo Smith · Epoch Eater · Anti-Spiral · the Dimmer</p><p>The Counterfeiter · the Last Toll · Shadower ×2</p>
      <h2>Built with</h2><p>Three.js · Vite · TypeScript · WebAudio</p>
      <h2>Thanks</h2><p>to everyone who waited by the pond.</p><p class="q">“what was planted in silence will bloom beneath an endless sun.”</p>
      <p style="margin-top:40px">🌀🔺🔵🍃</p><p>${save.flags.epilogue ? 'THE END' : 'THE END · the Jade Chest in the Vault is still warm'}</p>`;
    $('credits').classList.add('show'); (window as any).__credits = true;
  }
  function closeCredits() {
    if (!creditsOn) return; creditsOn = false; document.body.classList.remove('dlg','credits'); $('credits').classList.remove('show'); save.flags.finale = true; persist(); go('hub');
  }

  // ---------- transitions ----------
  /* NB52: destination realm label under the TobyVerse wordmark on the swirl portal overlay */
  function warpDestLabel(id: string) {
    if (rush?.on && id !== 'hub') return 'sat0 Weekly Spire';
    if (id === 'hub') return 'Still-Water Garden · Hub';
    if (id === OBS_ID) return 'The Observatory';
    if (id === SUMMER_ID) return 'Infinite Summerland';
    const name = WORLDS[id]?.name ?? id;
    const gate = GATES.find(g => g.world === id);
    const act = gate ? (gate.act ?? 1) : 0;
    return act ? `${name} · Act ${['', 'I', 'II', 'III', 'IV'][act] ?? act}` : name;
  }
  let warpTok = 0, warpOutT = 0;
  function go(id: string) {
    if (loading) return; loading = true; const from = world.id; sfx('portal');
    const fade = $('fade'), tok = ++warpTok; clearTimeout(warpOutT);
    const dest = fade.querySelector('.wp-dest'); if (dest) dest.textContent = warpDestLabel(id);
    fade.classList.remove('out'); fade.classList.add('on');
    const dismiss = () => {
      if (tok !== warpTok || !loading) return;
      fade.classList.remove('on'); fade.classList.add('out'); loading = false;
      warpOutT = window.setTimeout(() => { if (tok === warpTok) fade.classList.remove('out'); }, 400);
    };
    // NB52: swap once the swirl has covered the screen, then hold the emblem for a beat after the new world
    // has actually painted (loadWorld blocks the main thread, so the hold is counted from the next frames).
    setTimeout(() => {
      if (tok !== warpTok) return;
      try { loadWorld(id, from); } catch (e) { console.error(e); }
      // hold for ~20 painted frames (about 330 ms at 60 fps) so the emblem is seen even when frames are slow
      let held = 0; const holdFrames = () => { if (tok !== warpTok) return; if (++held >= 20) dismiss(); else requestAnimationFrame(holdFrames); };
      requestAnimationFrame(holdFrames);
    }, 300);
    setTimeout(dismiss, 9000); // safety net: never leave the overlay stuck
  }

  // ---------- sat0's Spiral Decode ----------
  function doDecode() {
    if (!save.decode) { say(world.id === 'hub' ? 'Nothing happens. Maybe the relay knows how.' : 'Nothing happens yet.', 1800); return; }
    if (player.decodeCd > 0) return;
    player.decodeCd = DEC_CD; player.decodes++; sfx('decode'); if (cams.length) { camBlind = 6; say('Toll cameras blinded for 6 s.', 1800); }
    const m = new THREE.Mesh(new THREE.TorusGeometry(1, 0.09, 6, 48), new THREE.MeshBasicMaterial({ color: 0x7fe3ff, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false }));
    m.position.copy(player.p).addScaledVector(up, 0.6); orient(m, up); m.rotateX(Math.PI / 2); wg.add(m); waves.push({ m, t: 0 });
    G$.fx.emit({ p: player.p.clone().addScaledVector(up, 0.6), n: up, count: 40, color: 0x7fe3ff, speed: 12, ring: true, life: 0.7, size: 0.3, drag: 2.5 });
    const sh = new THREE.Mesh(new THREE.IcosahedronGeometry(1, 2), new THREE.MeshBasicMaterial({ color: 0x4fb4fe, transparent: true, opacity: 0.25, wireframe: true, depthWrite: false })); sh.position.copy(player.p); wg.add(sh); waves.push({ m: sh, t: 0 });
    let found = 0; const r = DEC_R, here = player.p;
    for (const o of orbs) if (o.hidden && !o.revealed && !o.got && o.p.distanceTo(here) < r) { o.revealed = true; o.mats.forEach(mm => (mm as THREE.MeshBasicMaterial).opacity = 1); found++; }
    for (const p of pads) if (p.hidden && !p.revealed && p.p.distanceTo(here) < r) { p.revealed = true; found++; }
    let shields = 0, frozen = 0, walls = 0;
    for (const e of glitches) if (e.alive && e.g.position.distanceTo(here) < r) { e.stun = 2.2; frozen++; if (e.shield) { e.shieldT = 7; shields++; } }
    for (const nd of nodes) if (!nd.done && nd.firewall && nd.p.distanceTo(here) < r) { nd.fwT = nd.mode === 'patience' ? 14 : 12; walls++; }
    const bits: string[] = [];
    const bm = boss && boss.active ? boss.decode(here, r) : null; if (bm) { bits.push(bm); sfx('shield'); }
    const ss = starstring(here); if (ss) bits.push(ss);
    for (const pr of props) { if (pr.g.position.distanceTo(here) > r) continue; /* M6: seams and runes that answer Decode */
      if (pr.pd.hidden && !pr.revealed) { pr.revealed = true; pr.g.visible = true; bits.push('a counterfeit seam shows'); }
      if (pr.pd.decodeFlag && pr.g.position.distanceTo(here) < 4.5 && flag(pr.pd.decodeFlag)) { lightProp(pr, true); sfx('learn'); bits.push(pr.pd.decodeMsg ?? 'the Ancient Rune reads: every deed has an isle'); if (pr.kind === 'sign') say(`Sign Fragments · ${signCount(save.flags)} of ${SIGNS.length}`, 3000); } }
    if (found) bits.push(`${found} cipher ${found > 1 ? 'objects' : 'object'} decoded`);
    if (walls) bits.push('firewall down'); if (shields) bits.push(`${shields} shield${shields > 1 ? 's' : ''} dropped`); else if (frozen) bits.push('glitches frozen');
    say(bits.length ? '🌀 ' + bits.join(' · ') + '!' : '🌀 Decode pulse — no signal here.', 2600);
    if (walls) transmit(TX.firewallDown, undefined, 3);
    (window as any).__lastDecode = { found, shields, frozen, walls, boss: bm, t: time };
  }
  function updateWaves(dt: number) {
    for (let i = waves.length - 1; i >= 0; i--) {
      const w = waves[i]; if (!w.m.layers.isEnabled(1)) w.m.layers.enable(1); w.t += dt; const k = w.t / 0.7; const mat = w.m.material as THREE.MeshBasicMaterial;
      w.m.scale.setScalar(1 + k * (w.r ?? DEC_R)); mat.opacity = Math.max(0, (w.m.geometry.type === 'TorusGeometry' ? 1 : 0.3) * (1 - k));
      if (k >= 1) { wg.remove(w.m); w.m.geometry.dispose(); mat.dispose(); waves.splice(i, 1); }
    }
  }
  function restoreNode(nd: HackNode) {
    nd.done = true; nd.mat.color.setHex(0x66ffb0);
    { const nn = new V(); nearest(nd.p, nn); G$.fx.emit({ p: nd.p.clone().addScaledVector(nn, 1.5), n: nn, count: 90, color: 0x66ffb0, speed: 10, ring: true, life: 1.2, size: 0.4, drag: 1.6 }); G$.fx.emit({ p: nd.p.clone().addScaledVector(nn, 2.7), n: nn, count: 40, color: 0x2bf0ff, speed: 6, life: 1.0, size: 0.3 }); } const pl = planets[nd.planet]; if (nd.cage) nd.cage.visible = false;
    const pr = nd.g.userData.pring as THREE.Mesh | undefined; if (pr) pr.visible = false;
    { const old = nd.g.userData.lab as THREE.Sprite; nd.g.remove(old); const nl = at(lbl('NODE RESTORED', '#66ffb0', 3.6, 'shadow lifted'), 0, 4.4, 0); nd.g.add(nl); nd.g.userData.lab = nl; ((nd.g.userData.spiral as THREE.Sprite).material as THREE.SpriteMaterial).color.setHex(0x66ffb0); }
    G$.fx.emit({ p: nd.p.clone().addScaledVector(planets[nd.planet].c.clone().sub(nd.p).normalize(), -0.6), n: nd.p.clone().sub(planets[nd.planet].c).normalize(), count: 46, color: 0xfff0b0, speed: 3.2, spread: 0.35, life: 1.9, size: 0.32, drag: 0.6, grav: -1.2 }); /* NB37: purified light rising from the node */
    pl.startRestore(nd.p); save.restored[`${world.id}:${nd.planetId}`] = true; persist(); sfx('restore');
    glitches.filter(g => g.shadow && g.planet === nd.planet && g.alive).forEach(g => { burst(g); });
    say(`HACKED BACK! ${pl.def.name} is restored — the shadow lifts.`, 6000);
    if (nd.mode !== 'patience') transmit(TX.restored, TX_SRC.restored, 5);
    learn('hackback', 'numbers');
  }
  const pv = new V(); let flyTrailT = 0, emberT = 0;
  /* NB26: world cards stay hidden until Sensei is close, then fade in; they fade out again when he walks away.
     Show radius scales with the card size (a 4 m portal card shows from ~10 m, a 2.4 m sign from ~8.8 m), hide radius is +3 m
     (hysteresis, so a card never flickers at the edge). Cards draw on top (no depth test), so they never clip into arches or roofs. */
  const LABEL_NEAR = 7, LABEL_PER_M = 0.75, LABEL_HYST = 3, LABEL_RATE = 3.2;
  function fadeLabels(dt = 1 / 60) {
    const k = Math.min(1, dt * LABEL_RATE);
    for (const s of labels) {
      s.getWorldPosition(pv); const dp = pv.distanceTo(player.p), dc = pv.distanceTo(camera.position);
      const near = LABEL_NEAR + s.scale.x * LABEL_PER_M; const ud = s.userData;
      if (ud.on) { if (dp > near + LABEL_HYST) ud.on = false; } else if (dp < near) ud.on = true;
      let tgt = ud.on ? 1 : 0;
      tgt *= THREE.MathUtils.clamp((dc - 1.6) / 1.6, 0, 1); // never a giant card in the lens
      pv.project(camera); if (pv.z < 1 && pv.x < -0.35 && pv.y > 0.45) tgt *= 0.25; // keep the HUD corner readable
      if (pv.z < 1 && pv.y > 0.52) tgt *= 0.3; // keep the top-center boss / message slot readable
      const o = (ud.o ?? 0) + (tgt - (ud.o ?? 0)) * k; ud.o = o < 0.004 ? 0 : o;
      (s.material as THREE.SpriteMaterial).opacity = ud.o; if (!ud.shotHidden) s.visible = ud.o > 0;
    }
  }
  function refreshPortals() {
    for (const pt of portals) { wg.remove(pt.group); disposeGroup(pt.group); }
    portals = []; world.portals.forEach(buildPortal);
  }

  // ---------- simulation ----------
  // per-frame and allocation-free: glitches walk great circles (or the torus ring) analytically
  const gpTmp = new V(), gsP = new V(), gsN = new V(), gsD = new V(), gsOut = { p: gsP, n: gsN };
  const glitchSpot = (e: Glitch) => {
    const pl = planets[e.planet];
    if (e.path === 'ring' && pl.def.shape === 'torus') pl.torusAt(e.th, Math.PI / 2, gsP, gsN);
    else if (e.path === 'ring') { const sp = pl.spot({ a: e.th, b: Math.PI / 2 }); gsP.copy(sp.p); gsN.copy(sp.n); }
    else { gsD.copy(e.a).multiplyScalar(Math.cos(e.th)).addScaledVector(e.b, Math.sin(e.th)).normalize(); pl.surfaceAt(gsD, gsP, gsN); }
    return gsOut;
  };
  const burst = (e: Glitch) => { e.alive = false; e.t = 0; };
  const mushNeeds = (id: string) => planets.find(p => p.def.id === id)?.restored ?? true;

  let wgN = -1;
  function step(dt: number) {
    m16Tick(dt); /* M16 */
    if (wg.children.length !== wgN) { wgN = wg.children.length; solidify(wg); } /* M15: anything added to the world (isles, props, keepers) joins the bloom occluders */
    time += dt; pollAxes(); tickDialogue(dt); tickHud(dt);
    planets.forEach(pl => pl.update(dt, time));
    updateWaves(dt); fadeLabels(dt); silTick(dt); obsTick(dt);
    const hackedHere = planets[player.planet]?.hackedActive;
    $('glitchfx').classList.toggle('on', !!hackedHere);
    if (p2.toggle) { p2.toggle = false; if (!isPaused()) toggleCoop(); }
    if (p2.cycle) { p2.cycle = false; if (!isPaused()) cycleKeeper(); }
    if (isPaused() || loading) {
      input.jump = input.spin = input.decode = false; p2.act = false; p2.tap = null;
      { const z = player.face, x = new V().crossVectors(up, z).normalize(); senseiRoot.position.copy(player.p); if (comp.mounted) senseiRoot.position.addScaledVector(up, RIDE_H); senseiRoot.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, up, new V().crossVectors(x, up).normalize())); }
      if (comp.rig) updateComp(0, 0); iconText($('compHud'), compHudText(), 'i-lotus');
      cameraUpdate(dt); updateShadows(); for (const pl of planets) if (pl.terrain) pl.stream(camera.position); titleTick(); return;
    }

    // moving bodies (M1b): advance on their own clock and carry whoever stands on them
    if (planets.some(pl => pl.moving)) { const mdt = dt * slowF; motionT += mdt; const on = player.grounded ? planets[player.planet] : undefined; /* M4: the Stillness Field slows the world (not you) */
      for (let i = 0; i < planets.length; i++) if (planets[i].moving) { planets[i].move(motionT, mdt); carryAttached(planets[i], i); }
      if (on?.moving) { on.carry(player.p); player.face.applyQuaternion(on.dq); camFwd.applyQuaternion(on.dq); up.applyQuaternion(on.dq); } }
    const ni = nearest(player.p, up); player.planet = ni.i;
    // launch-pad flights fall toward the pad's target planet (like a launch star), until touchdown
    if (player.flyTo >= 0) { player.flyT += dt; if (player.flyT > 5 || !planets[player.flyTo]) player.flyTo = -1; else planets[player.flyTo].sdf(player.p, up); }
    const inZone = fields.any && player.flyTo < 0 && fields.zoneUp(player.p, up); // gravity zones override "down"
    camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.copy(t1.set(1, 0, 0).cross(up)).cross(up).negate(); camFwd.normalize();
    camManualT = Math.min(9, camManualT + dt);
    if (input.camYaw !== 0) { camYawRem += input.camYaw; input.camYaw = 0; camManualT = 0; camRecentering = false; }
    if (Math.abs(camYawRem) > 1e-5) { const yStep = camYawRem * (1 - Math.exp(-24 * dt)); camFwd.applyAxisAngle(up, -yStep); camYawRem -= yStep; if (Math.abs(camYawRem) < 1e-5) camYawRem = 0; }
    if (input.camRecenter) { input.camRecenter = false; camRecentering = true; camPitchTgt = 0; camYawRem = 0; }
    if (camRecentering) {
      const f = t2.copy(player.face).addScaledVector(up, -player.face.dot(up));
      if (f.lengthSq() > 1e-4) {
        f.normalize();
        const crossY = t3.crossVectors(camFwd, f).dot(up);
        const ang = Math.atan2(crossY, THREE.MathUtils.clamp(camFwd.dot(f), -1, 1));
        if (Math.abs(ang) < 0.015) { camFwd.copy(f); camRecentering = false; }
        else camFwd.applyAxisAngle(up, ang * (1 - Math.exp(-11 * dt)));
      } else camRecentering = false;
    } else if (getControlPrefs().autoFollow && camManualT > 1.1 && player.flyTo < 0 && Math.abs(input.x) > 0.2 && Math.hypot(input.x, input.y) > 0.25) {
      const f = t2.copy(player.face).addScaledVector(up, -player.face.dot(up));
      if (f.lengthSq() > 1e-4) {
        f.normalize();
        const crossY = t3.crossVectors(camFwd, f).dot(up);
        const ang = Math.atan2(crossY, THREE.MathUtils.clamp(camFwd.dot(f), -1, 1));
        if (Math.abs(ang) < 2.2) camFwd.applyAxisAngle(up, ang * Math.min(0.25, 0.85 * dt * Math.abs(input.x)));
      }
    }
    const right = t1.copy(camFwd).cross(up).normalize();

    player.spinCd = Math.max(0, player.spinCd - dt); player.stun = Math.max(0, player.stun - dt); player.padCd = Math.max(0, player.padCd - dt); portalCd = Math.max(0, portalCd - dt);
    const wasGrounded = player.grounded;
    player.coyote = player.grounded ? 0.12 : Math.max(0, player.coyote - dt);
    const jumpEdge = input.jump;
    if (input.jump) { player.jumpBuf = 0.15; input.jump = false; } else player.jumpBuf = Math.max(0, player.jumpBuf - dt);
    if (input.ride) { input.ride = false; toggleRide(); }
    if (input.spin && world.id === 'hub' && player.grounded && gdn?.near()) gdn.spin(); /* NB29 #6: Spin on the tend-plot plants / changes leaf feet */
    if (input.pound) { input.pound = false; if (grown() && comp.mounted && !player.grounded && player.flyTo < 0 && player.stun <= 0 && !pounding && !(boss && boss.started && !boss.done)) poundReq = true; }
    if (input.spin && grown() && comp.mounted && !player.grounded && player.flyTo < 0 && player.stun <= 0 && !pounding && Math.hypot(input.x, input.y) < 0.3 && !(boss && boss.started && !boss.done)) poundReq = true; /* NB29 #1: never during a boss fight; the spin still happens too */ /* NB29 #1: Bloom Pound */
    if (input.spin) { if (player.spin <= 0 && player.spinCd <= 0) { player.spin = SPIN_T; player.spinAngle = 0; player.spinId++; sfx('spin');
        /* M4 Bushido Dash: a spin in mid-air while moving lunges forward (once per jump; still counts as a spin) */
        if (katas() && !player.grounded && !player.dashUsed && player.flyTo < 0 && player.stun <= 0 && Math.hypot(input.x, input.y) > 0.3) dashReq = true; } input.spin = false; }
    player.dashT = Math.max(0, player.dashT - dt); if (player.grounded) player.dashUsed = false;
    player.decodeCd = Math.max(0, player.decodeCd - dt);
    if (input.decode) { input.decode = false; doDecode(); }

    const ctl = player.stun > 0 ? 0 : 1;
    const want = t2.set(0, 0, 0).addScaledVector(camFwd, input.y * ctl).addScaledVector(right, input.x * ctl);
    const mag = Math.min(1, want.length());
    let vn = player.v.dot(up);
    const vt = t3.copy(player.v).addScaledVector(up, -vn);
    const target = want.multiplyScalar(RUN * (comp.mounted ? RIDE_RUN : 1));
    const ice = !!world.ice && player.grounded; /* M4 Silverfog: momentum steering; a spin brakes hard */
    const acc = (player.dashT > 0 ? 2 : ice ? (player.spin > 0 ? 30 : mag > 0 ? 10 : 0.8) : (mag > 0 ? (player.grounded ? 60 : 22) : (player.grounded ? 50 : 3))) * dt;
    if (ice && mag > 0) target.multiplyScalar(1.2);
    const dv = target.sub(vt); const dl = dv.length(); if (dl > acc) dv.multiplyScalar(acc / dl);
    vt.add(dv);
    if (ice) { iceSprayT -= dt; const sp = vt.length(); /* M8c: ice spray from the feet while you skid (steering against your momentum) or spin-brake */
      if (sp > 3 && iceSprayT <= 0 && (dl > 4 || player.spin > 0)) { iceSprayT = GQ.level === 'low' ? 0.12 : 0.06;
        G$.fx.emit({ p: player.p.clone().addScaledVector(vt, -0.08 / Math.max(1, sp)).addScaledVector(up, 0.1), n: up, count: GQ.level === 'low' ? 4 : 7, color: 0xe8f4ff, speed: 2 + sp * 0.2, spread: 0.7, life: 0.45, size: 0.22, drag: 3 }); } }
    if (dashReq) { dashReq = false; const w = t4.copy(camFwd).multiplyScalar(input.y).addScaledVector(right, input.x); w.addScaledVector(up, -w.dot(up));
      if (w.lengthSq() > 1e-4) { w.normalize(); vt.copy(w).multiplyScalar(DASH_V); vn = Math.max(vn, 2.5); player.dashT = DASH_T; player.dashId++; player.dashUsed = true; player.dashes++; sfx('launch');
        G$.fx.emit({ p: player.p.clone().addScaledVector(up, MID), n: up, count: 18, color: 0xfff0c8, speed: 5, spread: 0.4, life: 0.4, size: 0.3, drag: 3 });
        if (flag('kataDash')) { learn('katas'); say('Bushido Dash! Spin in mid-air while moving to lunge.', 4500); } (window as any).__lastDash = { t: time, id: player.dashId }; } }
    if (mag > 0.1) { const w = new V().copy(camFwd).multiplyScalar(input.y).addScaledVector(right, input.x).normalize(); player.face.lerp(w, 1 - Math.exp(-16 * dt)); }
    player.face.addScaledVector(up, -player.face.dot(up)); if (player.face.lengthSq() < 1e-4) player.face.copy(camFwd); player.face.normalize();

    let jumped = false;
    if (player.jumpBuf > 0 && player.coyote > 0 && player.stun <= 0) { vn = JUMP; player.grounded = false; player.coyote = 0; player.jumpBuf = 0; jumped = true; sq.v += 3.2; sfx('jump'); G$.fx.emit({ p: player.p, n: up, count: 10, color: 0x9aa6b8, speed: 2.2, ring: true, life: 0.5, size: 0.4, drag: 4 }); }
    else if (jumpEdge && comp.mounted && !player.grounded && player.coyote <= 0 && !comp.fluttered && player.stun <= 0 && player.flyTo < 0) {
      // Lotus Flutter: once per airtime, a second lift, then a short low-gravity glide
      vn = Math.max(vn, FLUT_V); comp.fluttered = true; comp.flutT = FLUT_T; player.jumpBuf = 0; comp.flutters++; sfx('launch');
      (window as any).__lastFlutter = { t: time, h: nearest(player.p, nTmp).d };
      { const m = new THREE.Mesh(new THREE.TorusGeometry(0.6, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: TABOSHI_L, transparent: true })); m.position.copy(player.p); orient(m, up); m.rotateX(Math.PI / 2); wg.add(glow(m)); waves.push({ m, t: 0, r: 2.2 }); }
      G$.fx.emit({ p: player.p, n: up, count: 22, color: TABOSHI_L, speed: 5, ring: true, life: 0.8, size: 0.32, drag: 3 }); ride.brace = -0.35;
    }
    else if (jumpEdge && fledge() && comp.mounted && !player.grounded && comp.fluttered && !comp.flut2 && comp.flutT <= 0 && player.stun <= 0 && player.flyTo < 0) {
      // M3 Fledgling: Hasu has leaf wings now, so a second, smaller flutter
      vn = Math.max(vn, FLUT_V * 0.65); comp.flut2 = true; comp.flutT = FLUT_T * 0.6; player.jumpBuf = 0; comp.flutters++; sfx('launch');
      (window as any).__lastFlutter = { t: time, h: nearest(player.p, nTmp).d, second: true };
      G$.fx.emit({ p: player.p, n: up, count: 16, color: TABOSHI_L, speed: 4, ring: true, life: 0.7, size: 0.28, drag: 3 }); ride.brace = -0.25;
    }
    const cu = fields.any && player.flyTo < 0 ? fields.currentAt(player.p, cDir, cCen) : null; // currents ease gravity and carry the player (not during a pad launch)
    vn -= G * (world.grav ?? 1) * (comp.flutT > 0 ? FLUT_G : 1) * (cu ? 1 - cu.lift * cu.k : 1) * dt; comp.flutT = Math.max(0, comp.flutT - dt);
    if (fledge() && comp.mounted && !player.grounded && player.flyTo < 0 && comp.fluttered && vn < -GLIDE_V && jumpHeld()) { vn = -GLIDE_V; comp.glides += dt; } /* M3 Fledgling: hold Jump to glide */
    if (poundReq) { poundReq = false; pounding = true; vn = -26; sfx('spin'); G$.fx.emit({ p: player.p, n: up, count: GQ.level === 'low' ? 8 : 16, color: 0xff9fd0, speed: 3, ring: true, life: 0.4, size: 0.3, drag: 3 }); } /* NB29 #1 */
    if (pounding && !comp.mounted) pounding = false;
    pur?.tick(dt, false); /* NB29 #2 */ shr?.tick(time, false); /* NB29 #4 */ if (player.stun > 0 && !nbStun) nbHits++; nbStun = player.stun > 0; com?.tick(dt, time); /* NB29 #3 */ rush?.tick(dt); rushCool = Math.max(0, rushCool - dt); if (rushGate && rushGateP && !rush?.on && rushCool <= 0 && rushGateP.distanceTo(player.p) < 1.8) { rushCool = 4; startRush(); } if (rushGate) rushGate.rotation.y += dt * 0.5; gdn?.tick(dt);
    if (ab) vn = ab.tick(dt, time, vn, false); /* NB29 #1: updraft lift, bud hints, Sky Lotus */
    player.v.copy(vt).addScaledVector(up, vn);
    boostT = Math.max(0, boostT - dt);
    if (cu && player.spin > 0 && boostSpin !== player.spinId) { boostSpin = player.spinId; boostT = 1.6; sfx('launch'); G$.fx.emit({ p: player.p, n: cDir, count: 22, color: 0xfff0c8, speed: 8, spread: 0.3, life: 0.5, size: 0.28, drag: 2 }); if (!boostTold) { boostTold = true; say('Current boost! Spin inside a ribbon to surge ahead.', 2600); } } /* M7 */
    if (cu) { player.v.addScaledVector(cDir, (cu.speed * (boostT > 0 ? 1.7 : 1) - player.v.dot(cDir)) * Math.min(1, 3 * dt) * cu.k); player.v.addScaledVector(t4.copy(cCen).sub(player.p), 4 * cu.k * dt);
      /* damp sideways drift so a current rides like a rail (no swinging into the rim of a hollow's mouth) */
      const vpar = player.v.dot(cDir); t4.copy(player.v).addScaledVector(cDir, -vpar); player.v.addScaledVector(t4, -Math.min(1, 3 * dt) * cu.k); }
    player.p.addScaledVector(player.v, dt);
    if (sling?.c && sling.tick(dt, time, player.p, player.v, player.grounded, jumpEdge, player.face)) { player.grounded = false; player.coyote = 0; } /* NB29 #5: the gravity ring holds Sensei */
    if (lift?.mg && world.id === 'hub' && lift.tick(dt, time, player.p, player.v, player.grounded, jumpEdge)) { if (lift.mode === 'rise') { player.grounded = false; player.coyote = 0; } } /* NB30: the Pond Lift */
    refreshSolids(); collide(player.p, player.v, comp.mounted ? 0.75 : 0.45); /* M9l: slide around solids (riding Hasu: a wider body) */

    // ground contact against nearest planet (sphere / rounded cube / torus via signed distance)
    const n2 = nearest(player.p, t4); player.planet = n2.i;
    if (player.flyTo < 0 || (n2.d <= 0.06 && player.flyT > 0.25)) { if (!inZone) { if (up.dot(t4) < 0.94) { qUp.setFromUnitVectors(up, t4); camFwd.applyQuaternion(qUp); player.face.applyQuaternion(qUp); } up.copy(t4); } player.flyTo = -1; } /* M3: a sharp surface change (walking onto a wall) carries the heading over instead of flattening it */
    const cn = inZone ? t4 : up; // contact along the true surface normal inside a gravity zone
    const vnow = player.v.dot(cn);
    if (n2.d <= 0) { player.p.addScaledVector(cn, -n2.d); if (vnow < 0) player.v.addScaledVector(cn, -vnow); player.grounded = true; }
    else if (wasGrounded && !jumped && vnow < 4 && n2.d < 0.35) { player.p.addScaledVector(cn, -n2.d); player.v.addScaledVector(cn, -vnow); player.grounded = true; } // stick to convex edges
    else player.grounded = n2.d < 0.06 && vnow <= 0.01;
    if (player.grounded) { comp.fluttered = false; comp.flut2 = false; comp.flutT = 0; }
    if (player.grounded && !wasGrounded && pounding) { pounding = false; sq.kick = Math.max(sq.kick, 0.2); ab?.pound(player.p, up, GQ.level === 'low'); learn('nb29pound'); (window as any).__lastPound = { t: time, w: world.id }; } /* NB29 #1 */
    if (player.grounded && !wasGrounded) { const hard = ride.vnPrev < -7 || ride.airT > 0.45; if (ride.airT > 0.12) { const imp = Math.min(1, Math.max(0.25, -ride.vnPrev / 14)); sq.v -= 3.6 * imp; if (hard) sq.kick = Math.max(sq.kick, 0.16 * imp); } if (hard) { G$.fx.emit({ p: player.p, n: up, count: comp.mounted ? 16 : 12, color: 0xa8b4c6, speed: 3, ring: true, life: 0.55, size: 0.45, drag: 4.5 }); if (comp.mounted) ride.brace = 1; } }
    ride.airT = player.grounded ? 0 : ride.airT + dt; ride.vnPrev = player.v.dot(up);

    // pads (launch / bounce)
    for (const pd of pads) {
      const asleep = !!pd.wake && pd.wake.some(i => !orbs.find(o => o.idx === i)?.got);
      /* 'face' (M4): a pad on a turning / orbiting body only fires while it faces its target */
      const faceDot = pd.flag === 'face' && pd.target !== undefined ? t4.copy(planets[pd.target].c).sub(pd.p).normalize().dot(pd.n) : 0;
      const flagged = !!pd.flag && !(pd.flag === 'face' ? pd.target !== undefined && faceDot > 0.25 : flagOn(pd.flag));
      const locked = (!!pd.needs && !mushNeeds(pd.needs)) || asleep || flagged;
      pd.mat.color.setHex(locked ? 0x3a3344 : pd.kind === 'dive' ? 0xb8a0ff : pd.kind === 'flip' ? 0x7fe3ff : pd.kind === 'bounce' ? 0xffa23a : pd.hidden ? 0x7fe3ff : 0xff7bd0);
      /* M8c: a 'face' pad that is only waiting for its body to turn charges visibly: dim → amber as it swings round, blinking faster near the moment it will fire */
      if (locked && pd.flag === 'face' && !asleep && !(pd.needs && !mushNeeds(pd.needs))) { const k = THREE.MathUtils.smoothstep(faceDot, -0.7, 0.25); pd.mat.color.setHex(0x3a3344).lerp(PAD_WAIT.setHex(0xffb040), k * (0.55 + 0.45 * Math.max(0, Math.sin(time * (3 + 9 * k))))); }
      const ghost = pd.hidden && !pd.revealed; pd.m.visible = !ghost || Math.sin(time * 9) > 0.6;
      pd.mat.opacity = ghost ? 0.12 : 1; ((pd.m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial).opacity = ghost ? 0.12 : 1;
      if (ghost || player.padCd > 0 || player.planet !== pd.planet || !player.grounded) continue;
      if (player.p.distanceTo(pd.p) < 1.3) {
        if (locked) { player.padCd = 1.2; say(flagged ? (pd.flag === 'tenth' ? tenthMsg() : pd.flagMsg ?? (pd.flag!.startsWith('door:') ? doorMsg(+pd.flag!.slice(5)) : 'Sealed.')) : asleep ? 'The pad is asleep. Gather the spores in here to wake it.' : 'The pad is shadow-locked. Hack back the node first!', 2500); continue; }
        if (pd.kind === 'dive') { mirrorDive(pd); continue; }
        if (pd.kind === 'flip') { flipSide(pd); continue; }
        if (pd.flag === 'door:2') { learn('door2'); say('Door II · the Lily Terrace', 2000); }
        if (pd.flag === 'door:3') { learn('door3'); say('Door III · the Ember Terrace', 2000); }
        if (pd.flag === 'door:4') { learn('door4'); say('Door IV · the Sky Terrace', 2000); }
        const dir = t2.copy(pd.n);
        if (pd.drop && pd.target !== undefined && planets[pd.target]) { /* M4 drop pad: straight out over the nearest edge of its own body, then fall to the target below */
          const to = pd.p.clone().sub(planets[pd.planet].c); to.addScaledVector(pd.n, -to.dot(pd.n)); if (to.lengthSq() < 1e-4) to.set(pd.n.y, pd.n.z, -pd.n.x).cross(pd.n);
          dir.copy(to.normalize()).addScaledVector(pd.n, 0.35).normalize(); }
        else if (pd.target !== undefined && planets[pd.target]) { const to = (pd.aim ? planets[pd.target].spot(pd.aim).p : planets[pd.target].c).clone().sub(pd.p).normalize(); dir.multiplyScalar(0.55).add(to);
          /* a target behind the pad's own body (a bloom above its planet) must not aim the launch into the ground: keep an outward lift */
          const out = dir.dot(pd.n); if (out < 0.45) { if (dir.lengthSq() - out * out < 1e-3) dir.add(t1.set(pd.n.y, pd.n.z, -pd.n.x).cross(pd.n).normalize()); dir.addScaledVector(pd.n, 0.45 - out); } dir.normalize(); }
        player.v.copy(dir).multiplyScalar(pd.power); player.grounded = false; player.flyTo = pd.kind === 'launch' && pd.target !== undefined ? pd.target : -1; player.flyT = 0; player.padCd = pd.kind === 'bounce' ? 0.4 : 0.6; sfx('launch'); if (pd.kind === 'launch') say('Lotus launch!', 1200);
        G$.fx.emit({ p: pd.p, n: pd.n, count: 26, color: pd.kind === 'bounce' ? 0xffc06a : 0xff9be0, speed: 9, spread: 0.25, life: 0.6, size: 0.3, drag: 1.5 });
        (window as any).__lastLaunch = { from: pd.planet, to: pd.target, t: time };
      }
    }
    // portals
    if (portalCd <= 0) for (const pt of portals) {
      if (t1.copy(player.p).addScaledVector(up, MID).distanceTo(pt.center) < 1.8) {
        if (pt.locked) { portalCd = 2; say(pt.locked, 3000); } else { portalCd = 3; go(pt.def.to); break; }
      }
    }

    if (player.spin > 0) { player.spin -= dt; player.spinAngle += (Math.PI * 2 / SPIN_T) * dt; if (player.spin <= 0) { player.spin = 0; player.spinCd = 0.2; player.spinAngle = 0; } }
    spinRing.visible = player.spin > 0;
    if (player.spin > 0) { const a = player.spinAngle * 2; const t = t4.copy(player.face).applyAxisAngle(up, a).multiplyScalar(1.25); G$.fx.emit({ p: t.add(player.p).addScaledVector(up, MID), n: up, count: 2, color: 0xccffee, speed: 0.6, life: 0.35, size: 0.22, jitter: 0.05 }); }
    if (player.flyTo >= 0 && Math.random() < 0.7) G$.fx.emit({ p: player.p.clone().addScaledVector(up, 0.8), n: up, count: 1, color: 0xff9be0, speed: 0.3, life: 0.5, size: 0.35, jitter: 0.3 });

    // NB64: secret Hollow Lily chamber first-time discovery cutscene (never on boot/resume inside it)
    {
      const hpl = planets[player.planet];
      const inHollow = world.id === 'pond' && !!hpl && hpl.def.id === 'hollowLily' && player.p.distanceTo(hpl.c) < hpl.def.size;
      if (!inHollow) hollowArmed = true;
      else if (hollowArmed && player.grounded && player.flyTo < 0 && !cutscenes.active && !dlgActive()) {
        hollowArmed = false;
        if (!cutsceneSeen('hollowRoom')) {
          if (!save.flags.hollowRoom) { save.flags.hollowRoom = true; persist(); }
          playCutscene('hollowRoom', () => say('The Hollow Lily Chamber — untouched Lotus Spores drift inside.', 4500));
        }
      }
    }
    // collect
    for (const o of orbs) if (o.locked && o.needs && save.flags[o.needs] && !(o.kind === 'key' && world.boss && !bossBeaten(world))) { /* M5: a step-gated Gate Stone still waits for its world boss */ o.locked = false; o.m.visible = !o.got; sfx('key'); G$.fx.emit({ p: o.p.clone(), count: 26, color: 0xa8ffe0, speed: 4, spread: 1, life: 0.9, size: 0.3 }); }
    for (const pr of props) if (!pr.on && pr.lit && save.flags[pr.lit]) lightProp(pr, true);
    if (!elderSeen && elder()) { elderSeen = true; learn('elder', 'origin'); runScript('origin', () => { spawnComp(); say(`${COMPANION} is an Elder now. Still Taboshi green, with a quiet veil over the crown.`, 7000); }); }
    if (!grownSeen && grown()) { grownSeen = true; learn('grown'); say(`${COMPANION} grew tall in the Taboshi Grove! Root Tether: spin beside a root anchor to swing to the next one.`, 7000); spawnComp(); }
    if (!fledgeSeen && fledge()) { fledgeSeen = true; learn('fledgling'); say(`${COMPANION} grew leaf wings! Riding: a second flutter, and hold Jump to glide.`, 7000);
      if (comp.rig) { const keep = comp.mounted, pp = comp.p.clone(); wg.remove(comp.rig.g); disposeGroup(comp.rig.g); compWantMount = keep; spawnComp(); comp.p.copy(pp); } }
    for (const o of orbs) if (!o.got && o.hidden && !o.revealed) { const f = Math.sin(time * 7 + o.idx) > 0.7 ? 0.22 : 0.05; o.mats.forEach(m => (m as THREE.MeshBasicMaterial).opacity = f); }
    for (const o of orbs) if (!o.got && o.revealed && !o.locked && (o.p.distanceTo(player.p) < 2.0 || (o.kind === 'spore' && !o.bloom && keeper.rig && o.p.distanceTo(keeper.p) < 1.9))) {
      const rCol = o.m.userData.rune ? RUNE_GLYPH_HEX[o.m.userData.rune as RuneId] : 0xffd86b; o.got = true; o.m.visible = false; G$.fx.emit({ p: o.p, count: o.kind === 'key' ? 60 : 22, color: o.kind === 'key' ? rCol : o.kind === 'seed' ? TABOSHI_L : o.bloom ? 0x5fd6a0 : 0xa8ffe0, speed: o.kind === 'key' ? 7 : 4.5, spread: 1, life: o.kind === 'key' ? 1.1 : 0.7, size: 0.3, drag: 2.5 }); if (o.m.userData.thread) o.m.userData.thread.visible = false; if (o.p.distanceTo(player.p) >= 2.0) { keeper.collected++; say(`${KEEPER_INFO[keeper.kind!].name} grabbed a Lotus Spore!`, 1500); }
      if (o.kind === 'seed') { save.flags.seedFound = true; persist(); sfx('key'); const v = o.m.userData.vessel as THREE.Object3D | undefined; if (v) v.visible = false; learn('seed'); runScript('seedFound', () => say('Bring the Seed home to the Still-Water Garden.', 5000)); continue; }
      if (o.kind === 'grain') { save.flags['grain:' + world.id] = true; persist(); sfx('key'); learn('jadegrain'); const n = grainCount(); const msg = n >= GRAIN_WORLDS.length ? 'The ninth Jade Grain! Bring them to the Jade Chest in the Patience Vault.' : `A Jade Grain · ${n} of ${GRAIN_WORLDS.length}. The Jade Chest in the Patience Vault has a slot for it.`; if (!cutsceneSeen('jadeGrain')) playCutscene('jadeGrain', () => say(msg, 5000)); else say(msg, 5000); continue; }
      if (o.kind === 'lore') { save.flags['lore:' + o.journal] = true; persist(); sfx('learn'); learn(o.journal!); const e = JOURNAL.find(j => j.id === o.journal); const msg = `Lore tablet: ${e ? e.title : ''} — read it in the Journal (L).`; if (!cutsceneSeen('loreTablet')) playCutscene('loreTablet', () => say(msg, 5000)); else say(msg, 5000); continue; }
      if (o.kind === 'spore') { (save.spores[world.id] ||= []).push(o.idx); if (o.bloom) say('Bloom spore! Only a flutter reaches those.', 1600); sfx('collect'); persist(); updateHud(); const left = orbs.filter(x => x.kind === 'spore' && !x.got).length; if (!left) say('All Lotus Spores gathered here!', 4000); }
      else {
        save.gates[world.id] = true; if (world.id === 'beyond') save.flags.rune4 = true; persist(); updateHud(); sfx('key');
        say(world.id === 'beyond' ? (save.flags.epilogue ? 'Rune IV wakes. All four glow.' : `Rune IV wakes. All four glow. The Jade Chest in the Vault is warm now (${CHEST_SPORES} Lotus Spores, nine Jade Grains).`) : `${world.keyName} found! ${GATES.find(g => g.world === world.id)?.name} is open. Return to the Still-Water Garden.`, 8000);
        if (world.id === 'beyond') { learn('rune4', 'finale'); const afterFinale = () => { if (flag('key:rune4')) runScript('finale', showCredits); else showCredits(); }; playCutscene('finale', afterFinale); }
        if (world.keyJournal) learn(world.keyJournal);
        if (world.id === 'pond') learn('keepers');
        if (world.id === 'sporegrove') transmit(TX.sporeRune, TX_SRC.sporeRune, 7);
        const runeCut: CutsceneId | null = world.id === 'pond' ? 'runeToby' : world.id === 'sporegrove' ? 'runeTaboshi' : world.id === 'emberreach' ? 'runePatience' : (world.act === 4 && world.id !== 'beyond' && world.id !== SUMMER_ID) ? 'runeSatoswap' : null;
        const afterKey = () => { if (world.id !== 'beyond' && world.keyScript && flag('key:' + world.id)) runScript(world.keyScript); };
        if (runeCut && !cutsceneSeen(runeCut)) playCutscene(runeCut, afterKey);
        else afterKey();
        if (world.act === 2) { const n = act2Stones(); learn(world.id);
          if (n >= ACT2_IDS.length) { learn('runeII'); setTimeout(() => say('Rune II wakes. All five Act II Gates glow on the Lily Terrace.', 7000), 3500); }
          else if (n === 2 && !save.gates.drift && ACT2_STD.some(id => id === world.id)) setTimeout(() => say('Two Gate Stones! Drift Lake opens on the Lily Terrace.', 6000), 3500); }
        if (world.act === 4 && world.id !== 'beyond' && world.id !== SUMMER_ID) { const n = act4Stones(); learn(world.id);
          if (ACT4_IDS.includes(world.id as any) && n >= ACT4_IDS.length) { learn('act4four'); setTimeout(() => say('Four Act IV Gates glow. Beyond the Sky Terrace, the mist over the cloud sea is stirring.', 7000), 3500); } }
        if (world.act === 3) { const n = act3Stones(); learn(world.id);
          if (n >= ACT3_IDS.length) { learn('runeIII'); setTimeout(() => say('Rune III wakes. The Pond in the garden ascends.', 7000), 3500); }
          else if (n === 2 && !save.gates.root && ACT3_STD.some(id => id === world.id)) setTimeout(() => say('Two Act III Gate Stones! The Rootwalker opens on the Ember Terrace.', 6000), 3500); }
        { const wid = world.id, gn = GATES.find(g => g.world === wid)?.name ?? world.name; setTimeout(() => shareChip({ kind: 'world', id: wid }, `${gn} · open`), 0); }
      }
    }

    // glitches
    const tPos = t1.copy(player.p).addScaledVector(up, MID + 0.15); // body centre (hit tests keep the same reach)
    for (const e of glitches) {
      if (!e.alive) { e.t += dt; e.shards.forEach(s => { s.position.addScaledVector(s.userData.o, dt * 14); s.scale.setScalar(Math.max(0, 1 - e.t * 2)); }); if (e.t > 0.55) e.g.visible = false; continue; }
      e.stun = Math.max(0, e.stun - dt); e.shieldT = Math.max(0, e.shieldT - dt); const shielded = e.shield && e.shieldT <= 0;
      if (e.shieldMesh) { e.shieldMesh.visible = shielded || (e.shieldT < 1.5 && e.shieldT > 0 && Math.sin(time * 30) > 0); e.shieldMesh.rotation.y += dt * 2; e.shieldMesh.rotation.x += dt * 1.3; }
      if (e.stun <= 0) e.th += e.sp * dt * slowF; e.flash = Math.max(0, e.flash - dt); if (e.fu) e.fu.value = e.flash > 0 ? Math.min(1, e.flash * 3.5) : 0;
      const sp = glitchSpot(e); const gp = gpTmp.copy(sp.p).addScaledVector(sp.n, 0.8); e.g.position.copy(gp); orient(e.g, sp.n);
      e.shards.forEach((s, i) => { s.position.copy(s.userData.o).multiplyScalar(1 + Math.sin(time * 18 + i) * 0.25); s.visible = e.flash > 0 ? Math.sin(time * 80) > 0 : Math.sin(time * 40 + i * 3) > -0.8; });
      const d = gp.distanceTo(tPos);
      if (e.stun > 0) e.shards.forEach(s => ((s.material as THREE.MeshBasicMaterial).color.offsetHSL(0, 0, 0)));
      if (player.spin > 0 && d < 3.2 && e.lastHit !== player.spinId && shielded) {
        e.lastHit = player.spinId; sfx('shield'); const away = tPos.clone().sub(gp); away.addScaledVector(up, -away.dot(up)).normalize();
        player.v.addScaledVector(away, 6); say(save.decode ? 'Shadow shield! Pulse Decode (F) to drop it.' : 'Shadow shield — your spin bounces off.', 2200);
        if (save.decode && !sess.has('tx:shield')) { sess.add('tx:shield'); transmit(TX.shielded); }
      } else if (player.spin > 0 && d < 3.2 && e.lastHit !== player.spinId) {
        e.lastHit = player.spinId; e.hp--; e.flash = 0.4;
        G$.fx.emit({ p: gp, count: e.hp <= 0 ? 36 : 12, color: e.hp <= 0 ? 0xff2bd6 : 0x2bf0ff, speed: 6, spread: 1, life: 0.6, size: 0.3, drag: 2 });
        if (e.hp <= 0) { burst(e); sfx('purge'); G$.fx.emit({ p: gp, count: 20, color: 0x2bf0ff, speed: 4, spread: 1, life: 0.8, size: 0.25 }); say('Glitch purged!', 1500); } else { sfx('hit'); say('Shadow armor cracked — spin again!', 1800); e.th -= Math.sign(e.sp) * 0.15; }
      } else if (d < 1.5 && player.stun <= 0 && e.flash <= 0 && e.stun <= 0) {
        const diff = tPos.clone().sub(gp); const away = diff.addScaledVector(up, -diff.dot(up)).normalize();
        player.v.copy(away).multiplyScalar(11).addScaledVector(up, 9); player.stun = 0.6; player.grounded = false; sfx('hit'); say('Hacker glitch! Spin to purge it.', 1800); knockOff();
      }
    }
    // hack nodes (firewall + spin, or firewall + stillness)
    const still = player.grounded && Math.hypot(input.x, input.y) < 0.05 && player.spin <= 0 && player.stun <= 0;
    stillT = still && player.v.lengthSq() < 0.5 ? stillT + dt : 0;
    act3Tick(dt); act4Tick(dt); act6Tick(dt); act7Tick(dt);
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
      nd.hits++; nd.flash = 0.3; sfx('hack'); G$.fx.emit({ p: nd.p.clone().addScaledVector(t4.copy(nd.g.up).applyQuaternion(nd.g.quaternion), 2.7), count: 14, color: 0x2bf0ff, speed: 4, spread: 1, life: 0.5, size: 0.28 });
      if (nd.hits >= nd.need) restoreNode(nd);
      else say(`Hack ${nd.hits}/${nd.need} — keep spinning the node!`, 2200);
    }
    // cooling plates
    for (const hz of hazards) {
      const ph = (((time + hz.phase) % hz.period) + hz.period) % hz.period / hz.period;
      let warn = ph > 0.5 && ph < 0.66, hot = ph >= 0.66;
      if (hz.force === 1) { hot = true; warn = false; } else if (hz.force === 2) { hot = false; warn = true; } else if (hz.force === -1) { hot = warn = false; }
      if ((hot || warn) && fogAt(hz.p)) { hot = warn = false; } // Hush's stillness fog
      hz.hot = hot;
      hz.mat.color.setHex(hot ? (Math.sin(time * 20) > 0 ? 0xffd23a : 0xff9a2a) : warn ? (Math.sin(time * 14) > 0 ? 0xff6a1a : 0x2b1d1a) : 0x2b1d1a);
      if (hot && !hz.boss && elder() && comp.mounted && player.planet === hz.planet && player.p.distanceTo(hz.p) < hz.r + 0.25) { if (flag('nb29:bubble')) { say('Lotus Bubble! Elder Hasu skims the heat. Ride across safely.', 3500); learn('nb29bubble'); } if (Math.random() < (GQ.level === 'low' ? 0.08 : 0.2)) G$.fx.emit({ p: player.p, n: up, count: 2, color: 0xbff4ff, speed: 0.8, life: 0.6, size: 0.35, drag: 2 }); continue; } /* NB29 #1: Lotus Bubble */
      if (hot && player.planet === hz.planet && player.stun <= 0 && player.p.distanceTo(hz.p) < hz.r + 0.25 && nearest(player.p, nTmp).d < 0.4) {
        player.v.copy(hz.n).multiplyScalar(11); player.stun = 0.5; player.grounded = false; player.burns++; sfx('burn');
        say('Too hot! Wait for the dark crust — patience.', 2200); if (!sess.has('tx:burn')) { sess.add('tx:burn'); transmit(TX.burned); }
      }
    }
    // ---- boss fight ----
    inv = Math.max(0, inv - dt); senseiRoot.visible = inv <= 0 || Math.sin(time * 40) > 0;
    if (boss && !boss.done) {
      const bpl = planets[boss.def.planet]; const inside = !boss.def.inner || player.p.distanceTo(bpl.c) < bpl.def.size; /* M4: a fight inside a hollow body starts once you are inside */
      if (!boss.started && boss.st !== 'dead' && player.planet === boss.def.planet && player.grounded && player.flyTo < 0 && inside) {
        const def = boss.def; const start = () => startFight();
        if (def.intro && flag('bossIntro:' + world.id)) { const bc: Partial<Record<string, CutsceneId>> = { shadowFinal: 'finalIntro', warden: 'pondBoss', sentinel: 'sporeBoss', forge: 'emberBoss', rimewyrm: 'wyrmBoss', epocheater: 'eaterBoss', antispiral: 'antiBoss', dimmer: 'dimmerBoss' }; const cid = bc[def.kind]; if (cid && (def.kind === 'shadowFinal' || !cutsceneSeen(cid))) playCutscene(cid, () => runScript(def.intro!, start)); else runScript(def.intro, start); } else start();
      }
      if (player.dashT > 0) for (const b of boss.bolts) if (!b.ret && b.life > 0 && b.p.distanceTo(t4.copy(player.p).addScaledVector(up, MID)) < 1.8) { b.life = 0; G$.fx.emit({ p: b.p, count: 10, color: 0xfff0c8, speed: 4, spread: 1, life: 0.4, size: 0.25 }); } /* a dash cuts bolts */
      boss.update(dt * (world.stillField ? slowF : 1));
      if (boss.hp < bossHpPrev) { G$.fx.emit({ p: boss.p.clone().addScaledVector(boss.n, 1.4), n: boss.n, count: 46, color: 0xffffff, speed: 8, life: 0.7, size: 0.35, drag: 2 }); G$.fx.emit({ p: boss.p.clone().addScaledVector(boss.n, 1.4), n: boss.n, count: 30, color: 0xff2bd6, speed: 5, ring: true, life: 0.8, size: 0.3 }); }
      bossHpPrev = boss.hp;
      if (pendingReset) { pendingReset = false; fightReset(); }
    }
    updateKeeper(dt, new V().copy(camFwd).cross(up).normalize()); // (t1/right is reused above, recompute)
    for (let i = fogs.length - 1; i >= 0; i--) { const f = fogs[i]; f.t -= dt; (f.m.material as THREE.MeshBasicMaterial).opacity = 0.22 * Math.min(1, f.t); if (f.t <= 0) { wg.remove(f.m); fogs.splice(i, 1); } }
    if (barrierG) { barrierG.rotation.y += dt * 0.8; barrierG.children.forEach((c, i) => { if (c.userData.k) c.position.y = 1.2 + Math.sin(time * 3 + i) * 0.15; }); }
    bossHud(); musicIntensity(boss && boss.started && boss.active && !boss.done ? 1 : 0);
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
        else play(sat0Hint({ ...save.gates, hatched: !!save.flags.hatched, runeII: act2Stones() >= ACT2_IDS.length, runeIII: rune3(), tenthOpen: tenthOpen(), rune4: rune4() }));
      } else if (d0 > 5.5) sat0.near = false;
    }
    if (save.decode) abil = abil || (player.decodeCd > 0 ? `🌀 Decode recharging ${player.decodeCd.toFixed(1)}s` : (isTouchUI() ? '🌀 Decode ready' : '🌀 Decode ready (F)'));
    iconText($('compHud'), compHudText(), 'i-lotus');
    document.body.classList.toggle('compnear', !!comp.rig && !!save.flags.hatched && (comp.mounted || comp.calling || comp.p.distanceTo(player.p) < 16));
    iconText($('abil'), abil); $('bDecode').classList.toggle('cd', player.decodeCd > 0);
    // fell away?
    if (nearest(player.p, nTmp).d > FALL_D) { const rs = resumeAt(); const s = rs ?? planets[world.spawn.planet].spot(world.spawn.spot); player.planet = rs ? save.checkpoint[world.id].planet : world.spawn.planet; player.p.copy(s.p); player.v.set(0, 0, 0); say(rs ? 'Back to the checkpoint.' : 'Back to start.', 1500); }

    // Sensei pose
    const z = player.face, y = up, x = new V().crossVectors(y, z).normalize();
    const m = new THREE.Matrix4().makeBasis(x, y, new V().crossVectors(x, y).normalize());
    senseiRoot.position.copy(player.p); senseiRoot.quaternion.setFromRotationMatrix(m); rig.root.rotation.y = player.spinAngle;
    { const on = !!world.ice && player.grounded && !comp.mounted; /* M8c: on ice Sensei leans into a skid (sideways slide) and rocks back while braking against his momentum */
      const lat = on ? vt.dot(x) : 0, fwd = on ? vt.dot(z) : 0; const tr = THREE.MathUtils.clamp(-lat * 0.045, -0.28, 0.28), tb = on && fwd < -0.5 ? Math.min(0.2, -fwd * 0.03) : on && player.spin > 0 ? 0.12 : 0;
      iceRoll += (tr - iceRoll) * Math.min(1, dt * 8); iceBack += (tb - iceBack) * Math.min(1, dt * 8);
      if (Math.abs(iceRoll) > 1e-3 || iceBack > 1e-3) { senseiRoot.rotateZ(iceRoll); senseiRoot.rotateX(-iceBack); } }
    const speed = vt.length(); player.anim += dt * (4 + speed * 1.1);
    const turn = t4.crossVectors(ride.prevFace, player.face).dot(up) / Math.max(dt, 1e-3); ride.prevFace.copy(player.face);
    ride.brace = Math.max(0, ride.brace - dt * 3.5);
    if (comp.mounted && comp.rig) poseRide(speed, turn, dt); else poseRun(speed);
    updateComp(dt, speed);
    { const h = Math.min(dt, 1 / 30); sq.v += (-170 * sq.x - 13 * sq.v) * h; sq.x = THREE.MathUtils.clamp(sq.x + sq.v * h, -0.26, 0.22); sq.kick = Math.max(0, sq.kick - dt * 0.9);
      const sy = 1 + sq.x, sxz = 1 / Math.sqrt(Math.max(0.5, sy)); senseiRoot.scale.set(sxz, sy, sxz);
      if (comp.rig) { const g = comp.rig.g; if (comp.mounted) g.scale.set(sxz, sy, sxz); else if (g.scale.y !== 1) g.scale.set(1, 1, 1); } }

    orbs.forEach((o, i) => { if (!o.got) { const pv = o.m.userData.pivot as THREE.Object3D | undefined; if (pv) { pv.rotation.y = time * 1.15 + i; pv.position.y = Math.sin(time * 2.1 + i) * 0.14; const sp = pv.userData.spinners as THREE.Object3D[] | undefined; if (sp) sp.forEach((s, k) => { s.rotation.z = time * (k % 2 ? -1.4 : 1.1); }); } else { o.m.rotation.y = time * 2 + i; o.m.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.1); } } });
    pads.forEach((pd, i) => { pd.m.scale.y = 1 + Math.sin(time * 4 + i) * 0.15; });
    portals.forEach((pt, i) => { pt.disc.rotation.z += dt * 0.8; pt.disc.scale.setScalar(1 + Math.sin(time * 3 + i) * 0.05); });
    if (sat0) { const aw = !!save.gates.pond; sat0.spin.rotation.y -= dt * (aw ? 1.6 : 0.12); sat0.core.rotation.y += dt * (aw ? 2.2 : 0.1); sat0.rings.forEach((r, k) => { r.rotation.z += dt * (aw ? (k % 2 ? -1 : 1) * (0.9 + k * 0.25) : 0.02); }); sat0.sats.rotation.y += dt * (aw ? 0.9 : 0); sat0.core.position.y = sat0.face.position.y = sat0.tipY + Math.sin(time * 1.7) * (aw ? 0.14 : 0.03); } /* NB26: the spire coil turns continuously */
    cameraUpdate(dt); updateShadows();
    for (const pl of planets) if (pl.terrain) pl.stream(camera.position); // macro planets stream chunks for this view
    lodTick(dt);
    missions?.tick(); checkpoint(dt); titleTick();
  }
  function fadeAtms() { for (const pl of planets) { const a = pl.group.userData.atm as THREE.Mesh | undefined; if (a) fadeAtmosphere(a, camera.position); } }
  // ---------- title cutscene: first launch / new game only (flags.titleSeen), or playTitle() on an Act unlock ----------
  // It is never replayed by world switches, respawns or hub returns; any key or tap skips it; it waits for dialogue to close.
  let titleWant = !save.flags.titleSeen && !save.flags.prologue, titleOn = false; // returning players (past the prologue) already saw it
  let titleSub: string | null = null;
  /** the title card again for an Act unlock (once per Act); sub replaces the subtitle for that showing */
  let titleAct = 1;
  function playTitle(sub?: string, act = 1) { titleWant = true; titleSub = sub ?? null; titleAct = act; }
  /* Act unlocks are remembered per device, outside the synced save, so showing one never makes this save differ from its cloud copy */
  const ACT_KEY = 'tobyverse.act';
  const actSeen = () => { try { return +(localStorage.getItem(ACT_KEY) || 0); } catch { return 0; } };
  const markAct = (n: number) => { try { if (actSeen() < n) localStorage.setItem(ACT_KEY, String(n)); } catch { /* private mode: it may show again */ } };
  if (actSeen() < 1 && !save.flags['act:1'] && !titleWant) playTitle('Act I · The Pond Remembers'); /* returning players: the Act I release unlocks with the title, once */
  function titleTick() {
    if (menuIsOpen()) return;
    if (titleOn && (dlgActive() || journalOpen() || document.body.classList.contains('bossui'))) { endTitle(false); return; } // never restarts behind a dialogue
    if (!titleWant || titleOn || dlgActive() || journalOpen()) return;
    let el = document.getElementById('titleCard'); if (!el) { el = titleEl?.cloneNode(true) as HTMLElement | null; if (!el) { titleWant = false; return; } document.body.appendChild(el); }
    { const sb = el.querySelector('.sub'); if (sb) sb.textContent = titleSub ?? 'The Quantum Spiral'; }
    const actReplay = titleSub !== null; titleSub = null;
    titleWant = false; titleOn = true; markAct(titleAct); if (!actReplay && !save.flags.titleSeen) { save.flags.titleSeen = true; persist(); }
    el.classList.remove('skip', 'out'); el.classList.add('show');
    el.addEventListener('animationend', e => { if ((e as AnimationEvent).animationName === 'tvIn' && titleOn) endTitle(false); });
    const mine = el; setTimeout(() => { if (titleOn && document.getElementById('titleCard') === mine) endTitle(false); }, 3600); /* fallback if animationend is late */
  }
  function endTitle(skipped: boolean) {
    const el = document.getElementById('titleCard'); titleOn = false; if (!el) return;
    if (!skipped) { el.remove(); return; }
    el.classList.remove('show'); el.classList.add('skip'); requestAnimationFrame(() => el.classList.add('out')); setTimeout(() => el.remove(), 300);
  }
  const titleEl = document.getElementById('titleCard')?.cloneNode(true) as HTMLElement | undefined; // template for an Act-unlock replay
  const skipTitle = () => { if (titleOn) endTitle(true); };
  addEventListener('keydown', skipTitle, true); addEventListener('pointerdown', skipTitle, true); addEventListener('touchstart', skipTitle, { capture: true, passive: true });
  /** props on a moving body ride along: spores, pads, hazards, nodes and portals keep their place on its surface */
  function carryAttached(pl: Planet, i: number) {
    const rot = (o: THREE.Object3D) => { pl.carry(o.position); o.quaternion.premultiply(pl.dq); };
    for (const o of orbs) if (o.planet === i) { pl.carry(o.p); rot(o.m); }
    for (const d of pads) if (d.planet === i) { pl.carry(d.p); d.n.applyQuaternion(pl.dq); rot(d.m); }
    for (const h of hazards) if (h.planet === i) { pl.carry(h.p); h.n.applyQuaternion(pl.dq); rot(h.m); }
    for (const nd of nodes) if (nd.planet === i) { pl.carry(nd.p); rot(nd.g); }
    for (const pt of portals) if (pt.def.planet === i) { pl.carry(pt.center); rot(pt.group); }
    for (const pr of props) if (pr.planet === i) rot(pr.g); /* M4: props ride moving bodies too (vault seals, leg nodes) */
    for (const a of anchors) if (a.planet === i) pl.carry(a.p);
  }
  /** open worlds resume at the last checkpoint (autosaved while walking) */
  /** M2 world props: lily lanterns (a bud lamp on a curved stalk) and echo stones (a standing stone with a rune band) */
  function buildProp(pd: PropDef) {
    const { p, n } = planets[pd.planet].spot(pd.spot); const g = new THREE.Group(); g.position.copy(p); orient(g, n); g.rotateY(((pd.spot.dir?.[0] ?? 0) * 12.9 + (pd.spot.dir?.[2] ?? 0) * 7.3) % 6.28);
    const lamp = new THREE.MeshBasicMaterial({ color: 0x2c5a4c });
    if (pd.kind === 'lantern' || pd.kind === 'shroom' || pd.kind === 'brazier') { /* M9g: modelled (lily lantern, singing toadstool, bellows-brazier) */
      buildRichProp3(pd.kind, g, lamp);
    } else if (pd.kind === 'bell') { /* a temple bell under a small wooden frame; its lip glows when rung */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'crate') { /* a moss-sealed crate; its seal glows when it opens */
      buildRichProp2(pd.kind, g, lamp);
    } else if (pd.kind === 'chime') { /* wind chimes on a bent pole */
      buildRichProp2(pd.kind, g, lamp);
    } else if (pd.kind === 'lotus') { /* the Great Lotus: a wide pad and a closed bud that opens (glows) when the rite is done */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'sundial') { /* M4: a wide stone dial with a bronze gnomon; its rim glows with the hour */
      buildRichProp(pd.kind, g, lamp);
      g.add(at(lbl('Sundial', '#ffe0b0', 2.6, 'spin to turn the hour'), 0, 3.4, 0));
    } else if (pd.kind === 'chest') { /* M4: the Jade Chest, nine empty slots on its lid (a promise for later) */
      buildRichProp(pd.kind, g, lamp);
      { const n = grainCount(); if (n) { const lit: THREE.BufferGeometry[] = []; for (let k = 0; k < n; k++) lit.push(new THREE.DodecahedronGeometry(0.12, 0).translate(-0.8 + (k % 3) * 0.8, 1.5, -0.4 + Math.floor(k / 3) * 0.4)); g.add(glow(new THREE.Mesh(mergeGeometries(lit), new THREE.MeshBasicMaterial({ color: 0x5fe6a0 })))); }
        g.add(at(lbl('Jade Chest', '#8fe6c0', 2.6, n ? `${n} of 9 Jade Grains` : 'nine empty slots'), 0, 2.8, 0)); } /* M5: the grains you carry rest in their slots (derived, nothing stored) */
    } else if (pd.kind === 'terminal') { /* M4: an old toll terminal with a voice log */
      buildRichProp2(pd.kind, g, lamp);
    } else if (pd.kind === 'camera') { /* M4: a toll camera on a pole; its red cone sweeps the road */
      g.add(cameraPole()); /* M8c6 */
      const head = new THREE.Group(); head.position.y = 3.3; g.add(head);
      const body = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.4, 0.8), lamp); head.add(body);
      const cone = new THREE.Mesh(new THREE.ConeGeometry(2.2, 5, 18, 1, true), new THREE.MeshBasicMaterial({ color: 0xff3048, transparent: true, opacity: 0.12, side: THREE.DoubleSide, depthWrite: false }));
      cone.rotation.x = -Math.PI / 2 - 0.55; cone.position.set(0, -1.3, 2.2); head.add(cone); head.add(cameraHeadDeco()); /* after body [0] and cone [1] */
      cams.push({ g, head, cone, p: p.clone(), n: n.clone(), planet: pd.planet, ph: cams.length * 1.9 });
    } else if (pd.kind === 'anchor') { /* M4: a root anchor post for Hasu's Root Tether */
      buildRichProp2(pd.kind, g, lamp);
      anchors.push({ p: p.clone(), planet: pd.planet, g });
    } else if (pd.kind === 'anvil') { /* M5: a blacksmith's anvil on a stone block; its face glows when it rings */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'altar') { /* M5: an ash altar holding one ingot */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'erastone') { /* M5: an era stone: three glyph faces on a turning plinth */
      buildRichProp(pd.kind, g, lamp);
      g.add(at(lbl('Era Stone', '#c8d8ff', 2.4, 'spin to shift the era'), 0, 2.9, 0));
    } else if (pd.kind === 'glyph') { /* M5: a carved glyph slab that wakes in its era (or when read) */
      buildRichProp2(pd.kind, g, lamp, pd.era);
    } else if (pd.kind === 'star') { /* M5: a star stone: Decode beside it to string a ribbon of light to the next isle */
      buildRichProp(pd.kind, g, lamp);
      g.add(at(lbl('Star Stone', '#f0e0ff', 2.4, 'Decode here: Starstring'), 0, 2.9, 0));
    } else if (pd.kind === 'seam') { /* M6: a counterfeit seam: a crooked crack of light only Decode shows; spin it shut */
      { const parts: THREE.BufferGeometry[] = []; for (let k = 0; k < 4; k++) parts.push(new THREE.BoxGeometry(0.14, 0.55, 0.14).rotateZ((k % 2 ? 0.5 : -0.5)).translate((k % 2 ? 0.12 : -0.12), 0.3 + k * 0.45, 0)); const m = new THREE.Mesh(mergeGeometries(parts), lamp); g.add(m); }
      lamp.color.setHex(0xff2bd6); g.add(at(lbl('Seam', '#ffb0f0', 2.2, 'spin it shut'), 0, 2.8, 0));
    } else if (pd.kind === 'pylon') { /* M6: a Gate pylon on the Continent; its crystal takes the Land Stone */
      g.add(pylonBody()); /* NB40: carved pylon (same base drum) */
      const cr = new THREE.Mesh(new THREE.OctahedronGeometry(0.55, 0), lamp); cr.position.y = 4.85; cr.scale.set(1, 1.4, 1); g.add(cr);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), new THREE.MeshBasicMaterial({ color: pd.color ?? 0xffd86b })); band.rotation.x = Math.PI / 2; band.position.y = 1.2; g.add(band);
    } else if (pd.kind === 'relocker') { /* M6: a relocker, a magenta padlock clamped on a Gate */
      const body = new THREE.Mesh(new THREE.BoxGeometry(1.0, 0.85, 0.5), lamp); body.position.y = 0.9; g.add(body); lamp.color.setHex(0xff2bd6);
      const sh = new THREE.Mesh(new THREE.TorusGeometry(0.34, 0.09, 6, 16, Math.PI), toon(0x3a2a44)); sh.position.y = 1.32; g.add(sh);
      g.add(at(lbl('Relocker', '#ff9ae8', 2.2, 'spin it off'), 0, 2.4, 0));
    } else if (pd.kind === 'camp') { /* M7: a Keeper camp, crossed logs and a small fire */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'plate') { /* M7: a memory plate, a round bronze disc set flush in the ground */
      buildRichProp2(pd.kind, g, lamp);
      { /* NB39: three concentric ripple rings on the still water (progress + idle shimmer) and one shockwave ring */
        const seg = GQ.level === 'low' ? 24 : 48; const rings: THREE.Mesh[] = [];
        [0.42, 0.7, 0.98].forEach((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.035, 5, seg), new THREE.MeshBasicMaterial({ color: 0x6fb8d8, transparent: true, opacity: 0.38, depthWrite: false }));
          m.rotation.x = Math.PI / 2; m.position.y = 0.225; m.name = 'ripple' + i; g.add(m); rings.push(m); });
        const wave = new THREE.Mesh(new THREE.TorusGeometry(1, 0.06, 5, seg), new THREE.MeshBasicMaterial({ color: 0xd8fbff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false }));
        wave.rotation.x = Math.PI / 2; wave.position.y = 0.25; wave.visible = false; wave.name = 'rippleWave'; g.add(wave);
        g.userData.ripple = { rings, wave, waveT: -1, prog: 0, litK: 0 };
      }
    } else if (pd.kind === 'sign') { /* M7: a Sign Fragment, a leaning slab with a spiral cut into it; Decode reads it */
      buildRichProp(pd.kind, g, lamp);
    } else if (pd.kind === 'gatearch') { /* M6: one of the Nine Gates in the Gate Court (M9j: modelled) */
      if (!buildRichProp3('gatearch', g, lamp)) { const parts: THREE.BufferGeometry[] = []; for (const sx of [-1, 1]) parts.push(new THREE.BoxGeometry(0.4, 3.4, 0.4).translate(sx * 1.4, 1.7, 0)); parts.push(new THREE.BoxGeometry(3.6, 0.4, 0.5).translate(0, 3.5, 0)); g.add(new THREE.Mesh(mergeGeometries(parts), toon(0x8a8478, true)));
      const arc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 6, 20, Math.PI), lamp); arc.position.y = 2.0; g.add(arc); }
    } else {
      if (pd.kind === 'stone') buildRichProp3('stone', g, lamp); else { /* M9g: the echo stone is modelled */
      const stone = new THREE.Mesh(new THREE.DodecahedronGeometry(0.75, 0), toon(0x6f7d8c, true)); stone.scale.set(0.85, 2.0, 0.7); stone.position.y = 1.2; g.add(stone);
      const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), lamp); band.rotation.x = Math.PI / 2; band.position.y = 1.5; band.scale.set(1, 0.85, 1); g.add(band); }
      const base = new THREE.Mesh(new THREE.CylinderGeometry(1.0, 1.2, 0.2, 9), toon(0x56606b, true)); base.position.y = 0.1; g.add(base);
    }
    if (pd.name) g.add(at(lbl(pd.name, '#f4ecd0', 2.6, pd.sub), 0, pd.kind === 'pylon' ? 6.2 : pd.kind === 'gatearch' ? 4.6 : 3.2, 0)); /* M6 named props */
    const halo = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xffd86b, blending: THREE.AdditiveBlending, depthWrite: false, transparent: true, opacity: 0 }));
    halo.scale.setScalar(pd.kind === 'lantern' ? 2.6 : 3.2); halo.position.set(pd.kind === 'lantern' ? 0.55 : 0, pd.kind === 'lantern' ? 2.1 : pd.kind === 'shroom' ? 1.8 : pd.kind === 'brazier' ? 1.5 : pd.kind === 'bell' ? 1.9 : pd.kind === 'crate' ? 0.8 : pd.kind === 'chime' ? 1.9 : pd.kind === 'lotus' ? 1.1 : pd.kind === 'anvil' ? 1.2 : pd.kind === 'star' ? 1.5 : pd.kind === 'glyph' ? 0.95 : pd.kind === 'pylon' ? 4.85 : pd.kind === 'gatearch' ? 2.0 : pd.kind === 'plate' ? 0.6 : 1.5, 0); g.add(halo);
    if (GQ.level === 'high' && pd.kind !== 'glyph') { const sh = blobShadow(pd.kind === 'gatearch' || pd.kind === 'pylon' ? 4.2 : 2.6); sh.position.y = 0.05; (sh.material as THREE.MeshBasicMaterial).opacity = 0.7; sh.name = 'contactShadow'; g.add(sh); } /* NB27b: soft contact shadow under props (High) */
    wg.add(g); { const sk = SOLID_PROPS[pd.kind]; if (sk) addSolidBounds(g, 'prop:' + pd.kind, sk[0], sk[1], 5); } /* M9l: big props are solid */
    const pr: Prop = { g, lamp, halo, kind: pd.kind, lit: pd.lit, on: false, planet: pd.planet, era: pd.era, to: pd.to, pd }; props.push(pr);
    if (pd.hidden && !(pd.flag && save.flags[pd.flag])) g.visible = false; else pr.revealed = true;
    if (pd.hidden || pd.showIf || pd.goneIf) { g.userData.groundHidden = true; g.userData.noSkirt = true; } /* M9f: props a mission reveals later are grounded at load too (no shadow left behind when hidden) */
    if (pd.showIf || pd.goneIf) g.visible = (!pd.showIf || !!save.flags[pd.showIf]) && !(pd.goneIf && save.flags[pd.goneIf]);
    if (pd.lit && save.flags[pd.lit]) lightProp(pr, false);
    if (pd.kind === 'anchor' && grown()) lightProp(pr, false);
  }
  /** M3 Mirror Dive: through a hollow world's wall to the same place on its other face (Above <-> the Below) */
  /** M4 Flip pad: through a ring road's tube to the matching spot on the far side (top <-> underside) */
  function flipSide(pd: Pad) {
    const pl = planets[pd.planet]; const tube = pl.def.tube ?? 2; const q = new V().copy(pd.p).addScaledVector(pd.n, -2 * tube); const n = new V(); const dd = pl.sdf(q, n); q.addScaledVector(n, -dd);
    G$.fx.emit({ p: player.p, n: up, count: 24, color: 0x7fe3ff, speed: 6, ring: true, life: 0.6, size: 0.32, drag: 3 });
    player.p.copy(q).addScaledVector(n, 0.05); player.v.set(0, 0, 0); player.flyTo = -1; player.grounded = true; player.planet = pd.planet; player.padCd = 1.4;
    up.copy(n); camUp.copy(n); camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.set(1, 0, 0).addScaledVector(up, -up.x); camFwd.normalize(); camInit = false;
    sfx('launch'); say(n.y < 0 ? 'Flip · the under-lane' : 'Flip · back on the road', 1600); (window as any).__lastFlip = { down: n.y < 0, t: time };
  }
  /** M4 per-frame mechanics: the Stillness Field, the sundial, toll cameras, Root Tether */
  let sunSpin = -1, tetherSpin = -1;
  function act3Tick(dt: number) {
    if (world.stillField) {
      const want = stillT > 1 ? 0.3 : 1; slowF += (want - slowF) * Math.min(1, dt * (want < slowF ? 4 : 6));
      if (want < 1 && !sess.has('stillfield')) { sess.add('stillfield'); learn('stillfield'); say('Stillness Field: the world slows while you stand still.', 3500); }
      if (bubble) { bubble.visible = slowF < 0.97; bubble.position.copy(player.p).addScaledVector(up, MID); bubble.scale.setScalar(3.4 + Math.sin(time * 2) * 0.1); const bu = (bubble.material as THREE.ShaderMaterial).uniforms; bu.uO.value = (1 - slowF) * 0.4; bu.uTime.value = time; }
    } else slowF = 1;
    if (world.sundial && player.spin > 0 && sunSpin !== player.spinId) {
      const pr = props.find(x => x.kind === 'sundial' && player.p.distanceTo(x.g.position) < 3.6); /* M5: the Scarab Pit has its own small sundial */
      if (pr) { sunSpin = player.spinId; sunPhase = (sunPhase + 1) % 3; G$.dayPhase(sunPhase); lightProp(pr, true); sfx('learn');
        say(['Dawn. A flower stirs on the East Arch.', 'Noon. The heat mirage turns solid.', 'Dusk. Long shadows point at the West Arch.'][sunPhase], 3200);
        if (sunPhase === 2) flag('sunDusk'); else if (sunPhase === 0 && save.flags.sunDusk) flag('sunDawn'); (window as any).__sun = sunPhase; }
    }
    if (cams.length) { camBlind = Math.max(0, camBlind - dt); alarmT = Math.max(0, alarmT - dt);
      for (const c of cams) {
        /* M8c: alarm state — while the alarm rings every camera turns to track you, its cone pulses and its body blinks red; then it eases back into the sweep */
        const cc = c as typeof c & { k?: number; aim?: number }; const sweep = Math.sin(time * 0.6 + c.ph) * 0.9;
        if (alarmT > 0 && camBlind <= 0) { const lp = c.g.worldToLocal(camTmp.copy(player.p)); cc.aim = Math.atan2(lp.x, lp.z); cc.k = Math.min(1, (cc.k ?? 0) + dt * 4); } else cc.k = Math.max(0, (cc.k ?? 0) - dt * 1.5);
        c.head.rotation.y = cc.k ? THREE.MathUtils.lerp(sweep, cc.aim ?? sweep, cc.k) : sweep;
        const cm = c.cone.material as THREE.MeshBasicMaterial; const blink = alarmT > 0 && camBlind <= 0 && Math.sin(time * 14) > 0; cm.opacity = camBlind > 0 ? 0.03 : alarmT > 0 ? (blink ? 0.36 : 0.18) : 0.12;
        { const bm = (c.head.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial; if (!bm.userData.c0) bm.userData.c0 = bm.color.getHex(); bm.color.setHex(blink ? 0xff3048 : bm.userData.c0); }
        if (camBlind > 0 || alarmT > 0 || (cc.k ?? 0) > 0 || player.planet !== c.planet) continue; /* no new catch until the camera has swung back into its sweep */
        const hp = c.head.getWorldPosition(t4), f = c.head.getWorldDirection(nTmp); const to = new V().copy(player.p).sub(hp); const dist = to.length();
        to.addScaledVector(c.n, -to.dot(c.n)); f.addScaledVector(c.n, -f.dot(c.n));
        if (dist < 7.5 && to.lengthSq() > 1e-4 && f.lengthSq() > 1e-4 && to.normalize().dot(f.normalize()) > 0.9) {
          alarmT = 3; sfx('hit'); player.v.copy(to).multiplyScalar(-9).addScaledVector(up, 7); player.grounded = false; player.stun = 0.5; player.hurts++;
          say(save.decode ? 'Toll camera! Pulse Decode (F) to blind them, then slip past.' : 'Toll camera! Wait for the sweep to pass.', 2600); (window as any).__alarm = time;
        }
      }
    }
    if (anchors.length && grown() && player.spin > 0 && tetherSpin !== player.spinId) {
      let bi = -1, bd = 3.0; anchors.forEach((a, i) => { const dd = a.p.distanceTo(player.p); if (dd < bd) { bd = dd; bi = i; } });
      if (bi >= 0) { tetherSpin = player.spinId; const to = anchors[bi < 2 ? 1 - bi : 2 + ((bi - 2 + 1) % 3)]; /* grove <-> back; around the Heart */
        const dir = new V().copy(to.p).sub(player.p); const dist = dir.length(); dir.normalize().addScaledVector(up, 0.45).normalize();
        player.v.copy(dir).multiplyScalar(Math.min(PAD, Math.max(9, dist * 1.4))); player.grounded = false; player.flyTo = to.planet; player.flyT = 0; player.padCd = 0.6; sfx('launch');
        for (let k = 0; k <= 6; k++) G$.fx.emit({ p: new V().lerpVectors(player.p, to.p, k / 6), count: 3, color: 0x9aff8a, speed: 0.5, life: 0.6, size: 0.3 });
        if (flag('rootTether')) learn('tether'); say(`Root Tether · ${COMPANION} swings you on`, 1500); (window as any).__lastTether = { from: bi, t: time }; }
    }
  }
  /** M5 per-frame mechanics: Echo Strike, Anvil Rhythm, the ash altars, era stones and glyphs, Starstring, the Jade Chest */
  let echoSpin = -1, eraSpin = -1, altarSpin = -1, rhythmSpin = -1, rhythmBeat = -9, rhythmN = 0;
  const anvilP: number[] = [-9, -9, -9], anvilE: number[] = [-9, -9, -9];
  function setEra(k: number, fx: boolean) {
    era = k; for (const g of eraGhosts) { const on = g.pl.def.era === era; g.pl.group.visible = on; g.m.visible = !on; }
    for (const pr of props) if (pr.kind === 'glyph' && pr.era !== undefined) { const on = pr.era === era; (pr.halo.material as THREE.SpriteMaterial).opacity = on ? 0.85 : pr.on ? 0.5 : 0; if (on) (pr.halo.material as THREE.SpriteMaterial).color.setHex(ERA_COLS[era]); }
    if (fx) { sfx('learn'); G$.fx.emit({ p: player.p.clone().addScaledVector(up, 1), n: up, count: 50, color: ERA_COLS[era], speed: 10, ring: true, life: 0.8, size: 0.35, drag: 2 }); say(`Epoch Shift · the ${ERA_NAMES[era]} era`, 2200); }
    (window as any).__era = era;
  }
  function echoFire(e: { p: THREE.Vector3; t: number; m: THREE.Object3D }) {
    G$.fx.emit({ p: e.p.clone().addScaledVector(up, 1), n: up, count: 24, color: 0x7fb8ff, speed: 6, ring: true, life: 0.5, size: 0.3, drag: 3 }); sfx('spin');
    props.forEach(pr => { if (pr.kind !== 'anvil' || pr.lit === 'm:echoes:rhythm:0') return; const i = FE_ANVILS.indexOf(pr.planet); if (i < 0 || pr.g.position.distanceTo(e.p) > 2.8) return; anvilE[i] = time; anvilCheck(i); });
    if (boss && boss.active) boss.echoSpin(e.p);
    for (const nd of nodes) if (!nd.done && nd.p.distanceTo(e.p) < 3) nd.flash = 0.3;
    (window as any).__lastEcho = { t: time, p: e.p.toArray() };
  }
  function anvilCheck(i: number) { if (Math.abs(anvilP[i] - anvilE[i]) < 0.45 && flag(`echoAnvil${i}`)) { sfx('key'); learn('echostrike'); say(['The first echo anvil rings true!', 'The second anvil rings — two strikes as one.', 'The third anvil rings. The Smithy above is open.'][i], 3500); anvilP[i] = anvilE[i] = -9; } }
  function act4Tick(dt: number) {
    const spun = player.spin > 0;
    if (world.echo) {
      if (spun && echoSpin !== player.spinId) { echoSpin = player.spinId;
        const g = new THREE.Group(); const body = new THREE.Mesh(new THREE.CapsuleGeometry(0.42, 0.9, 3, 8), new THREE.MeshBasicMaterial({ color: 0x7fb8ff, transparent: true, opacity: 0.35, depthWrite: false })); body.position.y = 0.9; g.add(body);
        const ring = new THREE.Mesh(new THREE.TorusGeometry(1.0, 0.05, 4, 24), new THREE.MeshBasicMaterial({ color: 0x9fd0ff, transparent: true, opacity: 0.5 })); ring.rotation.x = Math.PI / 2; ring.position.y = 0.5; g.add(ring);
        g.position.copy(player.p); orient(g, up); wg.add(g); echoes.push({ p: player.p.clone(), t: 0, m: g }); if (echoes.length > 3) { const old = echoes.shift()!; wg.remove(old.m); }
        if (!sess.has('echoTip')) { sess.add('echoTip'); say('Echo Strike: your spin leaves an echo that strikes again 1.5 s later.', 4000); }
        props.forEach(pr => { if (pr.kind !== 'anvil') return; if (pr.g.position.distanceTo(player.p) > 2.8) return;
          if (pr.lit === 'm:echoes:rhythm:0') { const b = Math.round(time / FE_BEAT), off = Math.abs(time / FE_BEAT - b) * FE_BEAT;
            if (off < 0.22 && b !== rhythmBeat) { rhythmN = b === rhythmBeat + 1 ? rhythmN + 1 : 1; rhythmBeat = b; sfx('learn'); say(`On the beat · ${rhythmN}/4`, 900); if (rhythmN >= 4 && flag('echoRhythm')) say('Anvil Rhythm! The flame sings back.', 3000); }
            else if (off >= 0.22) { rhythmN = 0; rhythmBeat = -9; say('Off the beat. Watch the glow.', 1200); } return; }
          const i = FE_ANVILS.indexOf(pr.planet); if (i >= 0) { anvilP[i] = time; anvilCheck(i); } });
      }
      for (let k = echoes.length - 1; k >= 0; k--) { const e = echoes[k]; e.t += dt; const fired = e.t >= FE_ECHO_T && e.t - dt < FE_ECHO_T; if (fired) echoFire(e);
        const mt = (e.m.children[0] as THREE.Mesh).material as THREE.MeshBasicMaterial; mt.opacity = e.t < FE_ECHO_T ? 0.2 + 0.25 * (e.t / FE_ECHO_T) : Math.max(0, 0.45 - (e.t - FE_ECHO_T) * 1.5);
        e.m.children[1].rotation.z += dt * (e.t > FE_ECHO_T ? 14 : 2); if (e.t > FE_ECHO_T + 0.35) { wg.remove(e.m); echoes.splice(k, 1); } }
      const rh = props.find(pr => pr.lit === 'm:echoes:rhythm:0'); if (rh && !rh.on) { const off = Math.abs(time / FE_BEAT - Math.round(time / FE_BEAT)) * FE_BEAT; (rh.halo.material as THREE.SpriteMaterial).opacity = off < 0.22 ? 0.9 : 0.1; }
      if (altarSpin !== player.spinId || stillT > 2.5) for (const pr of props) { if (pr.kind !== 'altar') continue; const i = FE_ALTARS.indexOf(pr.planet); if (i < 0 || save.flags[`altar${i}`] || pr.g.position.distanceTo(player.p) > 2.8) continue;
        if (spun && altarSpin !== player.spinId) { altarSpin = player.spinId; save.flags[`ash${i}`] = true; flag(`altar${i}`); sfx('burn'); say('You give the ingot to the flame. One became ash.', 3200); }
        else if (stillT > 2.5) { save.flags[`kept${i}`] = true; flag(`altar${i}`); sfx('learn'); say('You keep the ingot. One was kept.', 3200); } }
    }
    if (world.eras) {
      if (spun && eraSpin !== player.spinId) for (const pr of props) if (pr.kind === 'erastone' && pr.g.position.distanceTo(player.p) < 3) { eraSpin = player.spinId; setEra((era + 1) % 3, true); lightProp(pr, false); (pr.lamp as THREE.MeshBasicMaterial).color.setHex(ERA_COLS[era]); break; }
      if (stillT > 3) for (const pr of props) if (pr.kind === 'glyph' && pr.era === era && pr.g.position.distanceTo(player.p) < 2.8 && flag(`ishi${era}`)) { sfx('key'); say(`The ${ERA_NAMES[era]} glyph wakes. Three years on a stone.`, 3200); }
    }
    for (let k = strings.length - 1; k >= 0; k--) { const s = strings[k]; s.t -= dt; ((s.m.material as THREE.ShaderMaterial).uniforms.uO.value = Math.min(0.8, s.t * 0.5));
      if (s.t <= 0) { wg.remove(s.m); fields.segs.splice(fields.segs.indexOf(s.seg as any), 1); strings.splice(k, 1); } }
    if (world.id === 'vault' && player.planet === 5) { const pr = props.find(x => x.kind === 'chest'); const n = grainCount();
      if (pr && n >= GRAIN_WORLDS.length && pr.g.position.distanceTo(player.p) < 3.2 && flag('jadeFull')) { learn('jadechest'); sfx('restore'); say('Nine Jade Grains rest in the Jade Chest. Its lid is warm. It is waiting for something beyond the Tenth Gate.', 7000); }
      chestTick(pr, n); }
  }
  /** M6 per-frame mechanics: prop visibility (relockers), spin-to-set props (counterfeit seams), flickering fakes, the Tenth Gate */
  /** M7 per-frame extras */
  let crown: THREE.Group | null = null, crownSeen = -1;
  let evT = 20, evN = 0;
  let dailyG: THREE.Group | null = null, dailyInfo: { isle: number; streak: number } | null = null;
  /** M7 daily isle: a bloom on today's Landmark Isle in the Archipelago */
  function buildDaily() {
    const pi = dailyIsle(); const pl = planets[pi]; if (!pl) return;
    /* NB27b: the bloom takes the isle-top spot that sits farthest from that isle's props, pads, portals and spores (it sat 3 m from The Compass) */
    const taken = [...[...(world.pads ?? []), ...(world.portals ?? []), ...(world.orbs ?? [])].filter(o => o.planet === pi).map(o => pl.spot(o.spot).p.clone()), ...props.filter(o => o.planet === pi).map(o => o.g.getWorldPosition(new V()))];
    let best: { p: THREE.Vector3; n: THREE.Vector3 } | null = null, bestD = -1;
    const cands: [number, number, number][] = [[0, 1, 0]]; for (let i = 0; i < 48; i++) { const y = 1 - (i + 0.5) / 48 * 0.75, r = Math.sqrt(1 - y * y), t = i * 2.39996; cands.push([Math.cos(t) * r, y, Math.sin(t) * r]); }
    for (const dir of cands) {
      const s = pl.spot({ dir }); const md = taken.reduce((m, q) => Math.min(m, q.distanceTo(s.p)), 1e9); if (md > bestD + 0.5) { bestD = md; best = { p: s.p.clone(), n: s.n.clone() }; } }
    const { p, n } = best!; const g = new THREE.Group(); g.position.copy(p); orient(g, n);
    const dp = dailyBloomParts(); g.add(dp.pad); /* M8c6: a pad, outer petals and a glowing bloom */
    const bloom = new THREE.Mesh(dp.petals, new THREE.MeshBasicMaterial({ color: 0xffb8e0 })); g.add(bloom); glow(bloom, false);
    g.add(at(lbl('Daily Isle', '#ffd8f0', 2.4, dailyClaimed() ? 'bloomed today' : 'walk into the bloom'), 0, 2.2, 0)); g.name = 'dailyBloom'; g.userData.isle = pi; wg.add(g); dailyG = g; groundLate(g, wg, planets); /* M9f: spawned after load */
  }
  /** M7 Lotus Crown: a ring of lotus petals floating over Sensei once 300 spores are home (derived; worn, never stored) */
  function buildCrown() {
    const g = new THREE.Group(); g.name = 'lotusCrown'; g.add(buildLotusCrownMesh());
    const ring = new THREE.Mesh(new THREE.TorusGeometry(0.95, 0.09, 6, 24), new THREE.MeshBasicMaterial({ color: 0x5fe6a0 })); ring.rotation.x = Math.PI / 2; g.add(ring); glow(ring, false);
    g.scale.setScalar(1.8); g.position.y = SENSEI_TOTAL + 1.1; rig.root.add(g); return g;
  }

  // ---------- NB39 Ripple Stones (formerly memory plates) ----------
  const RIPPLE_NEED = 2.4; /* seconds standing still on the stone */
  const RIPPLE_ACTS = ['Act I · The Pond Remembers', 'Act II · Taboshi Rests in the Pond', 'Act III · The Rootwalker Walks', 'Act IV · The Spiral Turns'];
  const RIPPLE_LINES: string[][] = [
    ['The water remembers the Pond: still water, a seed planted in silence, and a small green Taboshi hatching beside you.', 'Above the still water, one sees every ripple.'],
    ['The water remembers the Lands: Waystones turning, Mossmere’s glade, the long Drift, and Rune II waking over the Lily Terrace.', 'Long walk. Every step left a ring on the water.'],
    ['The water remembers the Vault: frost on the peaks, the sundial in Dawnwalk, and a chest that would only open for patience.', 'The waiting was the work. Still water keeps what hurrying hands spill.'],
    ['The water remembers the Gates: nine arches lit in the Court, Shadower’s toll undone, and Rune IV glowing over the pond.', 'All four glow now. What you carried this far is saved in the water.'],
  ];
  let rippleOn: Prop | null = null, rippleT = 0, rippleHint: Prop | null = null, rippleReplay: Prop | null = null, rippleChimed = 0;
  let rippleMem: { k: number; t: number; replay: boolean } | null = null;
  let ripplePend: { k: number; replay: boolean; t: number; n: number } | null = null, rippleWorld = '';
  const rippleCount = () => PLATES.filter((_, j) => save.flags[PLATE_FLAG(j)]).length;
  const richFxG = () => GQ.level === 'high' && !GQ.mid;
  function rippleShow(k: number, replay: boolean) {
    let el = document.getElementById('rippleMem');
    if (!el) { el = document.createElement('div'); el.id = 'rippleMem'; el.innerHTML = '<div class="rk"></div><div class="rt"></div><p class="l1"></p><p class="l2"></p>'; document.body.appendChild(el); }
    (el.querySelector('.rk') as HTMLElement).textContent = replay ? 'Ripple Stone · remembered' : 'Ripple Stone · memory';
    (el.querySelector('.rt') as HTMLElement).textContent = RIPPLE_ACTS[k];
    (el.querySelector('.l1') as HTMLElement).textContent = RIPPLE_LINES[k][0];
    (el.querySelector('.l2') as HTMLElement).textContent = RIPPLE_LINES[k][1];
    el.classList.remove('show'); void el.offsetWidth; el.classList.add('show');
    rippleMem = { k, t: 0, replay };
    (window as any).__ripple = { k, replay, t: time };
  }
  function rippleHide() { rippleMem = null; document.getElementById('rippleMem')?.classList.remove('show'); }
  function rippleBurst(pr: Prop) {
    const R = pr.g.userData.ripple; const low = GQ.level === 'low';
    if (R) { R.waveT = 0; R.wave.visible = true; }
    const n = pr.g.getWorldPosition(new V()).clone().sub(planets[pr.planet].c).normalize();
    G$.fx.emit({ p: pr.g.position.clone().addScaledVector(n, 0.3), n, count: low ? 18 : richFxG() ? 70 : 44, color: 0xbff6ff, speed: 6, ring: true, life: 1.0, size: 0.32, drag: 2 });
    if (!low) G$.fx.emit({ p: pr.g.position.clone().addScaledVector(n, 0.4), n, count: richFxG() ? 36 : 20, color: 0xbff6ff, speed: 2.2, spread: 1, life: 1.4, size: 0.26, drag: 1.2 });
  }
  function rippleTick(dt: number) {
    const stones = props.filter(x => x.kind === 'plate' && x.lit);
    if (world.id !== rippleWorld) { rippleWorld = world.id; ripplePend = null; rippleOn = null; rippleHint = null; rippleT = 0; if (rippleMem) rippleHide(); } /* a vignette never carries over into the next world */
    if (ripplePend) { ripplePend.t -= dt; if (ripplePend.t <= 0) { const P = ripplePend; ripplePend = null; rippleShow(P.k, P.replay); if (!P.replay) say('Ripple Stones ' + P.n + '/4', 3200); } }
    if (!stones.length) { rippleOn = null; rippleHint = null; if (rippleMem) rippleHide(); return; }
    const busy = dlgActive() || journalOpen();
    const stillNow = player.grounded && Math.hypot(input.x, input.y) < 0.05 && player.spin <= 0 && player.stun <= 0 && player.v.lengthSq() < 0.5;
    let onStone: Prop | null = null, nearStone: Prop | null = null, nearD = 1e9;
    for (const pr of stones) { const d = pr.g.position.distanceTo(player.p); if (d < 2.3 && (!onStone || d < onStone.g.position.distanceTo(player.p))) onStone = pr; if (d < nearD) { nearD = d; nearStone = pr; } }
    if (nearStone && nearD < 7.5 && !busy) { if (rippleHint !== nearStone) { rippleHint = nearStone; const lit = !!save.flags[nearStone.lit!];
        say(lit ? nearStone.pd.name + ' · the water is awake. Stand still to see it again' : nearStone.pd.name + ' · stand still on it and watch the water', 3200); } }
    else if (nearD > 9.5) rippleHint = null;
    if (onStone !== rippleOn) { rippleOn = onStone; rippleT = 0; rippleChimed = 0; }
    if (rippleReplay && rippleReplay.g.position.distanceTo(player.p) > 4.5) rippleReplay = null; /* a lit stone replays once per visit */
    if (onStone && !busy && !ripplePend) {
      const done = !!save.flags[onStone.lit!];
      if (stillNow) rippleT += dt; else rippleT = Math.max(0, rippleT - dt * 2.5);
      const prog = Math.min(1, rippleT / RIPPLE_NEED);
      const R = onStone.g.userData.ripple;
      if (R) R.prog = done ? 0 : prog;
      if (!done || rippleReplay !== onStone) {
        const c = Math.floor(prog * 3 + 1e-6); if (c > rippleChimed) { rippleChimed = c; if (c < 3) chime(520 + c * 130, 0.07); }
        if (prog >= 1) {
          const k = PLATES.findIndex((_, j) => PLATE_FLAG(j) === onStone!.lit);
          rippleBurst(onStone); chime(880, 0.14); setTimeout(() => chime(1318, 0.09), 160);
          if (!done) {
            flag(onStone.lit!); lightProp(onStone, false);
            const n = rippleCount();
            if (!cutsceneSeen('rippleMemory')) {
              playCutscene('rippleMemory', () => { rippleShow(k, false); say('Ripple Stones ' + n + '/4', 3200); });
            } else {
              ripplePend = { k, replay: false, t: 0.65, n };
            }
            if (PLATES.every((_, j) => save.flags[PLATE_FLAG(j)]) && flag('platesAll')) { learn('plates'); setTimeout(() => say('All four Ripple Stones glow · something waits in the garden', 4200), 3800); }
          } else { rippleReplay = onStone; ripplePend = { k, replay: true, t: 0.65, n: 0 }; }
          rippleT = 0; rippleChimed = 0; if (R) R.prog = 0;
        }
      }
    } else if (rippleOn && rippleT > 0) { rippleT = Math.max(0, rippleT - dt * 2.5); const R = rippleOn.g.userData.ripple; if (R && !save.flags[rippleOn.lit!]) R.prog = Math.min(1, rippleT / RIPPLE_NEED); }
    for (const pr of stones) {
      const R = pr.g.userData.ripple; if (!R) continue; const lit = !!save.flags[pr.lit!];
      R.litK += ((lit ? 1 : 0) - R.litK) * Math.min(1, dt * 3);
      const rings: THREE.Mesh[] = R.rings;
      rings.forEach((m, i) => { const mat = m.material as THREE.MeshBasicMaterial;
        const idle = GQ.level === 'low' ? 0.34 : 0.3 + 0.1 * Math.sin(time * 1.6 - i * 0.9);
        const filled = !lit && R.prog > 0 ? Math.max(0, Math.min(1, R.prog * 3 - i)) : 0;
        const want = Math.max(idle, filled, R.litK * (0.8 + (GQ.level === 'low' ? 0 : 0.15 * Math.sin(time * 2 - i))));
        mat.opacity += (want - mat.opacity) * Math.min(1, dt * 8);
        mat.color.setHex(lit || R.litK > 0.5 ? 0xb8f8ff : filled > 0.05 ? 0xd8fbff : 0x6fb8d8);
        m.scale.setScalar(filled > 0 && filled < 1 ? 0.92 + 0.08 * filled : 1);
      });
      if (lit) { const hm = pr.halo.material as THREE.SpriteMaterial; hm.opacity = Math.max(hm.opacity, 0.55 + (GQ.level === 'low' ? 0 : 0.15 * Math.sin(time * 1.8))); }
      if (R.waveT >= 0) { R.waveT += dt; const w: THREE.Mesh = R.wave; const u = R.waveT / 1.3;
        if (u >= 1) { R.waveT = -1; w.visible = false; } else { w.visible = true; w.scale.setScalar(0.4 + u * 5.2); (w.material as THREE.MeshBasicMaterial).opacity = 0.9 * (1 - u) * (1 - u); } }
    }
    if (rippleMem) { rippleMem.t += dt; if (rippleMem.t > 5.6 || busy) rippleHide(); }
  }
  function act7Tick(dt: number) {
    if ((save.flags.gallopCup || save.flags.ascended || save.flags.keepersTrial) && !save.journal.includes('extras7')) learn('extras7'); /* set by finishing an M7 side mission */
    const tot = totalSpores(); if (crownSeen < 0) crownSeen = tot;
    if (tot >= CROWN_SPORES && !crown) crown = buildCrown(); if (tot < CROWN_SPORES && crown) { rig.root.remove(crown); crown = null; }
    if (crown) { crown.rotation.y += dt * 0.6; crown.position.y = SENSEI_TOTAL + 1.1 + Math.sin(time * 2) * 0.08; }
    if (tot >= CROWN_SPORES && tot > crownSeen && !save.journal.includes('crown')) { learn('crown'); sfx('restore'); say(`${CROWN_SPORES} Lotus Spores · the Lotus Crown settles over Sensei`, 4000); }
    crownSeen = tot;
    if (world.id === 'continent') {
      if (stillT > 3.2 && !dlgActive()) for (const c of CAMPS) { const pr = props.find(x => x.kind === 'camp' && x.lit === 'camp:' + c.who); if (pr && pr.g.position.distanceTo(player.p) < 3.2 && flag('camp:' + c.who)) { lightProp(pr, true); sfx('learn'); runScript('camp_' + c.who); } }
      evT -= dt; if (evT <= 0 && !dlgActive()) { evT = 38 + (evN * 7) % 17; const k = (evN * 4 + 1) % 9; const r = LANDS[k]; evN++; /* region micro-event: flavour only, nothing saved */
        say('🌀 ' + REGION_EVENTS[evN % REGION_EVENTS.length].replace('{r}', r), 3400); const py = props.filter(x => x.kind === 'pylon')[k];
        if (py) G$.fx.emit({ p: py.g.position, n: up, count: 60, color: [0xfff0c8, 0xffb8e0, 0x7fe3ff][evN % 3], speed: 5, life: 1.6, size: 0.35, drag: 1 }); (window as any).__regionEvent = { k, n: evN, t: time }; }
    }
    if (world.id === 'deeds') { if (!dailyG || !dailyG.parent) buildDaily();
      if (dailyG && dailyG.position.distanceTo(player.p) < 2.4) { const r = claimDaily(); if (r.fresh) { dailyInfo = { isle: dailyG.userData.isle, streak: r.streak }; sfx('restore'); G$.fx.emit({ p: dailyG.position, n: up, count: 50, color: 0xffb8e0, speed: 6, life: 0.9, size: 0.3, drag: 2 }); say(`The daily isle blooms for you · ${r.streak}-day streak`, 4000); } }
      if (dailyG) dailyG.rotation.y += dt * 0.4; } else if (dailyG) dailyG = null;
    rippleTick(dt); /* NB39: Ripple Stones (proximity hint, ring fill while standing still, shockwave, memory vignette) */
    if (signCount(save.flags) >= SIGNS.length && flag('signsAll')) { learn('sixsigns'); runScript('signsAll'); }
  }
  function act6Tick(dt: number) {
    const spun = player.spin > 0;
    for (const pr of props) { const pd = pr.pd;
      if (pd.showIf || pd.goneIf) { const v = (!pd.showIf || !!save.flags[pd.showIf]) && !(pd.goneIf && save.flags[pd.goneIf]);
        if (pr.g.visible !== v) { pr.g.visible = v; if (!v) G$.fx.emit({ p: pr.g.position.clone().addScaledVector(up, 1), count: 30, color: 0xff2bd6, speed: 5, life: 0.6, size: 0.3 }); } }
      if (pd.flag && spun && m6Spin !== player.spinId && !save.flags[pd.flag] && pr.g.position.distanceTo(player.p) < 2.9) { m6Spin = player.spinId;
        if (pd.hidden && !pr.revealed) say('This isle feels wrong. Pulse Decode (F) to find its seam.', 2600);
        else { flag(pd.flag); lightProp(pr, true); sfx('restore'); const n = AD_FAKES.filter((_, j) => save.flags[`seam${j}`]).length; say(`Seam shut. A counterfeit isle goes quiet · ${n} of 5.`, 3000); } }
    }
    if (relockAt >= 0 && time > relockAt) { relockAt = -1; if (world.id === 'hub' && !relockTold) { relockTold = true; transmit('the gates are sealed again. the fourth rune went dark. the way through is the tenth gate, on the continent.', undefined, 8); } }
    if (world.id === 'deeds') AD_FAKES.forEach((pi, j) => { const pl = planets[pi]; if (!pl) return; pl.group.visible = true; /* M8: counterfeit isles shimmer (scan bands, sheen, sliced glitches) until their seam is shut, then settle */
      let u = pl.group.userData.shim as { value: number } | undefined; if (!u) { u = { value: save.flags[`seam${j}`] ? 0 : 1 }; pl.group.userData.shim = u; pl.mesh.material = counterfeitShimmer(pl.mesh.material as THREE.Material, u); }
      u.value += ((save.flags[`seam${j}`] ? 0 : 1) - u.value) * Math.min(1, dt * 1.5); });
    if (world.id === 'reeds' && !sess.has('reedTip') && player.planet === 0 && player.grounded && !dlgActive() && !save.flags['m:reeds:seven:0']) { /* M8c: the Seven Reeds climb is not obvious; one line, once a session, when you first walk up to a reed */
      for (let i = 1; i < planets.length; i++) { const pl = planets[i]; if (!pl.def.id.startsWith('reed')) continue; const dx = player.p.x - pl.c.x, dz = player.p.z - pl.c.z;
        if (Math.hypot(dx, dz) < pl.def.size + 2.5) { sess.add('reedTip'); say('Walk straight at a reed to climb it.', 3500); break; } } }
    if (world.id === 'deeds') for (const pl of planets) if (pl.def.id.startsWith('ghost') && !pl.group.userData.ghostly) { pl.group.userData.ghostly = 1; pl.mesh.material = rememberedShader(pl.mesh.material as THREE.Material); }
    { const cp = planets[player.planet]; G$.corrupt(world.id === 'rift' ? 0.8 : cp && cp.def.hacked && !cp.restored ? 0.65 : 0, dt); } /* NB27: corrupted-world screen look */
    { /* NB27b: ember worlds: rising embers around Sensei (High 2 every 0.07 s, Low 1 every 0.22 s) and a heat shimmer (High post only) */
      const cp = planets[player.planet]; const hot = !!cp && cp.def.theme === 'ember' && !(cp.def.hacked && !cp.restored);
      G$.haze(hot && GQ.level === 'high' ? 0.9 : 0);
      if (hot) { emberT -= dt; if (emberT <= 0) { const hi = GQ.level === 'high'; emberT = hi ? 0.07 : 0.22;
        for (let i = 0; i < (hi ? 2 : 1); i++) { const q = player.p.clone().addScaledVector(up, -0.2); const t1 = new V(1, 0, 0).cross(up); if (t1.lengthSq() < 0.01) t1.set(0, 0, 1).cross(up); t1.normalize(); const t2 = up.clone().cross(t1);
          const a = Math.random() * 6.283, r = 2 + Math.random() * 9; q.addScaledVector(t1, Math.cos(a) * r).addScaledVector(t2, Math.sin(a) * r);
          G$.fx.emit({ p: q, n: up, dir: up, count: 1, color: Math.random() < 0.5 ? 0xff7a2a : 0xffc04a, speed: 1.6 + Math.random() * 1.4, spread: 0.35, life: 2.2, size: 0.16 + Math.random() * 0.12, grav: -0.6, drag: 0.4 }); } } } }
    if ((player.flyTo >= 0 || player.v.lengthSq() > 160) && !player.grounded) { flyTrailT -= dt; if (flyTrailT <= 0) { flyTrailT = GQ.level === 'high' ? 0.035 : 0.11; G$.fx.emit({ p: player.p.clone().addScaledVector(up, 0.6), n: up, count: GQ.level === 'high' ? 3 : 1, color: comp.mounted ? 0x9dffb0 : 0xffd8f0, speed: 0.6, life: 0.7, size: 0.22, drag: 2.5 }); } } /* NB27: sparkle streak on pad launches and big Hasu jumps */
    if (world.id === 'deeds' && planets[0]) { const dd = player.p.distanceTo(planets[0].c); G$.heat(1 - THREE.MathUtils.smoothstep(dd, 12, 52)); } /* M8: warmer near the Deed Forge */
    if (world.id === 'continent' && tenthOpen()) { const i = portals.findIndex(x => x.locked && WORLDS[x.def.to]?.tenth); /* the Tenth Gate opened this session: rebuild its portal unlocked */
      if (i >= 0) { const old = portals[i]; wg.remove(old.group); portals.splice(i, 1); buildPortal(old.def); } }
    if (world.id === 'continent' && tenthOpen() && !save.flags.tenthSeen && player.grounded && !epi) { tenthT += dt; if (tenthT > 1.5) { flag('tenthSeen'); learn('tenth'); playCutscene('tenthGate', () => runScript('tenthOpen')); } }
  }
  /* M8: the Sacred Pond Observatory */
  function getObs() {
    return obs ??= new Observatory({
      worlds: WORLDS, save: save as any, known: worldKnown, lock: id => WORLDS[id] ? worldLock(WORLDS[id]) : 'Sealed', bossBeaten: id => !!WORLDS[id] && bossBeaten(WORLDS[id]),
      gateOpen: id => id === 'beyond' ? rune4() : !!save.gates[id], current: () => world.id, go: id => go(id), play: (l, cb) => play(l, cb), dlgActive,
      cam: (f, t, u) => { shotCam = f ? { from: f.clone(), to: t!.clone(), up: (u ?? new V(0, 1, 0)).clone() } : null; if (!f) camInit = false; }, camera: () => camera,
      player: () => player.p, stillT: () => stillT, say, sfx: k => sfx(k as any), label: (t, sub) => lbl(t, '#bfe8ff', 2.6, sub), glowTex,
      get missions() { return missions?.defs ?? []; }, elder,
      secrets: () => [...orreryWorlds(WORLDS).filter(w => w.boss).map(w => ({ kind: 'boss', on: bossBeaten(w) })), ...GRAIN_WORLDS.map(w => ({ kind: 'grain', on: !!save.flags['grain:' + w] })),
        ...SIGNS.map((_, k) => ({ kind: 'sign', on: !!save.flags['sign' + k] })), ...PLATES.map((_, k) => ({ kind: 'plate', on: !!save.flags[PLATE_FLAG(k)] }))],
      cutscenes: { list: () => cutscenes.list(cutsceneUnlockCtx()), play: (id, cb) => playCutscene(id as CutsceneId, cb), active: () => cutscenes.active },
    });
  }
  function obsTick(dt: number) {
    if (world.id === OBS_ID && obs) obs.tick(dt, planets[0].c);
    /* the wake scene plays once per device, the first time Sensei walks up to the observatory after Rune I (veterans included; the synced save is never written) */
    if (world.id === 'hub' && !loading && !titleOn && !isPaused() && rune1() && !obsWakeSeen()) { obsHubT += dt; const op = planets[0]?.spot({ dir: HUB.obs }).p;
      if (obsHubT > 1.5 && op && player.p.distanceTo(op) < 9) { markObsWake(); sfx('learn'); play(SCRIPTS.obsWake, () => say('The Observatory is open. Walk through its door.', 5000)); } }
  }
  function buildSil() { sil = buildSilhouette(); sil.scale.setScalar(16); sil.position.set(...SILHOUETTE); silYaw = tenthOpen() ? Math.PI : 0; sil.rotation.y = silYaw; wg.add(sil); }
  /** the silhouette faces the ring; once the Gates are open it turns away; in the epilogue it steps into the dark (runs during dialogue too) */
  function silTick(dt: number) {
    if (!sil) return; const want = tenthOpen() || epi ? Math.PI : 0; silYaw += (want - silYaw) * Math.min(1, dt * 0.5); sil.rotation.y = silYaw;
    { const cm = sil.userData.body.material as THREE.SpriteMaterial, want2 = silYaw > Math.PI / 2 ? sil.userData.back : sil.userData.front; if (cm.map !== want2) { cm.map = want2; cm.needsUpdate = true; } } /* M8: the painted card turns by swapping paintings */
    if (silWalk >= 0) { silWalk += dt; const k = Math.max(0, 1 - silWalk / 16); sil.position.set(SILHOUETTE[0], SILHOUETTE[1] - silWalk * 1.2, SILHOUETTE[2] - silWalk * 8);
      (sil.userData.body.material as THREE.MeshBasicMaterial).opacity = k; (sil.userData.halo.material as THREE.SpriteMaterial).opacity = 0.5 * k; if (k <= 0) sil.visible = false; }
  }
  /** M6: the Jade Chest opens for Rune IV, nine grains and 240 spores. Spin beside it */
  /* M8: Low-quality detail LOD for the open worlds. Small meshes far from the camera get layer mask 0 (not drawn by any pass);
     their .visible flags are never touched, so gameplay show/hide keeps working. Orbs, pads, portals and the player's party stay. */
  let lodSet: { o: THREE.Object3D; r: number; mask: number; off: boolean; c?: THREE.Vector3 }[] = [], lodT = 0;
  const LOD_D = 42, LOD_R = 1.3;
  function buildLod() {
    lodSet = []; lodT = 0; if (!world.open || world.act !== 4 || planets.some(pl => pl.moving)) return; /* the Act IV open worlds (static bodies) */
    const keep = new Set<THREE.Object3D>(); const add = (o?: THREE.Object3D | null) => o?.traverse(x => keep.add(x));
    for (const o of orbs) add(o.m); for (const pd of pads) add(pd.m); for (const pt of portals) add(pt.group);
    wg.updateMatrixWorld(true); const sc = new V();
    wg.traverse(x => { const m = x as THREE.Mesh; if (keep.has(x) || !(m.isMesh || (x as THREE.Sprite).isSprite || (x as THREE.Points).isPoints)) return;
      if (planets.some(pl => pl.mesh === x)) return;
      let r = 0; if ((x as THREE.Sprite).isSprite) r = Math.max(x.scale.x, x.scale.y) * 0.5;
      else { const gm = m.geometry; if (!gm) return; if ((m as THREE.InstancedMesh).isInstancedMesh) { (m as THREE.InstancedMesh).computeBoundingSphere(); r = (m as THREE.InstancedMesh).boundingSphere?.radius ?? 99; } else { if (!gm.boundingSphere) gm.computeBoundingSphere(); r = gm.boundingSphere?.radius ?? 99; }
        x.matrixWorld.decompose(new V(), new THREE.Quaternion(), sc); r *= Math.max(sc.x, sc.y, sc.z); }
      const inst = !!(m as THREE.InstancedMesh).isInstancedMesh; if (inst && r < 14) { const c = (m as THREE.InstancedMesh).boundingSphere!.center.clone().applyMatrix4(x.matrixWorld); lodSet.push({ o: x, r, mask: x.layers.mask, off: false, c }); }
      else if (!inst && r < LOD_R) lodSet.push({ o: x, r, mask: x.layers.mask, off: false }); });
  }
  function lodTick(dt: number) {
    if ((lodT -= dt) > 0 || !lodSet.length) return; lodT = 0.2; const low = GQ.level === 'low'; const cp = camera.position;
    for (const e of lodSet) { const w = e.o.matrixWorld.elements; const dx = (e.c ? e.c.x : w[12]) - cp.x, dy = (e.c ? e.c.y : w[13]) - cp.y, dz = (e.c ? e.c.z : w[14]) - cp.z; /* instanced decor: its static centre (open-world bodies here do not move) */
      const off = low && dx * dx + dy * dy + dz * dz > (e.c ? LOD_D + e.r : LOD_D + e.r * 20) ** 2;
      if (off !== e.off) { e.off = off; if (off) { e.mask = e.o.layers.mask; e.o.layers.mask = 0; } else e.o.layers.mask = e.mask | e.o.layers.mask; } }
  }
  function chestTick(pr: Prop | undefined, n: number) {
    if (!pr || chestBusy || n < GRAIN_WORLDS.length || !rune4() || pr.g.position.distanceTo(player.p) > 3.2) return;
    const ready = totalSpores() >= CHEST_SPORES;
    if (!sess.has('chestTip')) { sess.add('chestTip'); say(ready ? 'The Jade Chest hums under your hand. Spin to open it.' : `The lid is warm. It waits for ${CHEST_SPORES} Lotus Spores (${totalSpores()} so far).`, 5000); }
    if (ready && player.spin > 0 && chestSpin !== player.spinId) { chestSpin = player.spinId; openChest(pr); }
  }
  function openChest(pr: Prop) {
    chestBusy = true; const lid = pr.g.children.find(c => (c as THREE.Mesh).material === pr.lamp); if (lid) { lid.position.set(0, 1.55, -0.75); lid.rotation.x = -1.2; }
    lightProp(pr, true); sfx('key'); G$.fx.emit({ p: pr.g.position.clone().addScaledVector(up, 1.5), n: up, count: 90, color: 0x5fe6a0, speed: 7, life: 1.2, size: 0.35, drag: 2 }); learn('jadeopen');
    (window as any).__chest = { t: time };
    runScript('chestOpen', () => { arriveAt = { world: 'continent', planet: 3, spot: { dir: [0.35, 1, -0.25] } }; epi = true; go('continent'); });
  }
  function startEpilogue() {
    SCRIPTS.epilogueNow = epilogueLines(save.flags); silWalk = 0; (window as any).__epilogue = { t: time };
    runScript('epilogueNow', () => { flag('epilogue'); learn('epilogue'); epi = false; (window as any).__epilogue = { t: time, done: true }; playCutscene('epilogue', () => playTitle('Epilogue · The Stone Is Warm', 4)); });
  }
  /** M5 Starstring: Decode beside a star stone strings a ribbon of light to the next isle for a few seconds */
  function starstring(here: THREE.Vector3) {
    for (const pr of props) { if (pr.kind !== 'star' || pr.to === undefined || pr.g.position.distanceTo(here) > 4) continue;
      const to = planets[pr.to]; if (!to) continue; const a = here.clone().addScaledVector(up, 1.1); const dir = to.c.clone().sub(a); const b = to.c.clone().addScaledVector(dir.normalize(), -(to.def.size + 1.4));
      const t = b.clone().sub(a); const len = t.length(); t.divideScalar(len);
      const seg = { a, b, t, len, cur: { pts: [], r: 2.6, speed: 15, lift: 1, color: 0xfff0c8 } };
      const m = new THREE.Mesh(new THREE.CylinderGeometry(0.2, 0.2, len, 8, 1, true), new THREE.ShaderMaterial({ /* M8c: Starstring is a flowing ribbon: soft core, pulses running toward the next isle */
        uniforms: { uO: { value: 0.8 }, uTime: shared.uTime, uL: { value: len } }, transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide,
        vertexShader: 'varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ vU = uv; vec4 mv = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-mv.xyz); gl_Position = projectionMatrix * mv; }',
        fragmentShader: 'uniform float uO; uniform float uTime; uniform float uL; varying vec2 vU; varying vec3 vN; varying vec3 vV; void main(){ float core = pow(abs(dot(normalize(vN), normalize(vV))), 1.5); float pulse = smoothstep(0.6, 1.0, sin(vU.y * uL * 0.5 - uTime * 9.0)); float a = uO * (0.25 + 0.75 * core) * (0.55 + 0.9 * pulse); gl_FragColor = vec4(mix(vec3(1.0, 0.94, 0.78), vec3(1.0, 1.0, 1.0), pulse) * a, 1.0); }' }));
      m.position.copy(a).add(b).multiplyScalar(0.5); m.quaternion.setFromUnitVectors(Yv, t); wg.add(glow(m, false));
      (fields.segs as any[]).push(seg); strings.push({ seg, m, t: RN_STRING_T }); lightProp(pr, true);
      if (flag('starstring')) learn('starstring'); (window as any).__lastString = { to: pr.to, t: time }; return 'Starstring: jump into the string of light';
    }
    return null;
  }
  function mirrorDive(pd: Pad) {
    const pl = planets[pd.planet]; if (pl.def.shape !== 'shell') return; const out = !!pd.spot.out;
    const { p, n } = pl.spot({ dir: pd.spot.dir, out: !out });
    G$.fx.emit({ p: player.p, n: up, count: 30, color: 0xb8a0ff, speed: 6, ring: true, life: 0.7, size: 0.35, drag: 3 });
    player.p.copy(p).addScaledVector(n, 0.05); player.v.set(0, 0, 0); player.flyTo = -1; player.grounded = true; player.planet = pd.planet; player.padCd = 1.6;
    up.copy(n); camUp.copy(n); camFwd.addScaledVector(up, -camFwd.dot(up)); if (camFwd.lengthSq() < 1e-4) camFwd.set(1, 0, 0).addScaledVector(up, -up.x); camFwd.normalize(); camInit = false;
    sfx('launch'); say(out ? 'Mirror Dive · the Below' : 'Mirror Dive · back Above', 1800);
    G$.fx.emit({ p: player.p, n: up, count: 30, color: 0xb8a0ff, speed: 6, ring: true, life: 0.7, size: 0.35, drag: 3 });
    (window as any).__lastDive = { to: out ? 'below' : 'above', t: time };
  }
  function lightProp(pr: Prop, fx: boolean) {
    const LIT: Record<string, number> = { seam: 0xffd86b, pylon: 0xffd86b, relocker: 0xff2bd6, gatearch: 0xffd86b, lantern: 0xffd86b, stone: 0x7fe3ff, shroom: 0xd8a0ff, brazier: 0xff8a3a, bell: 0xffe8a0, crate: 0xa8ffe0, chime: 0xfff0c8, lotus: 0xffa8d8, sundial: 0xffd890, chest: 0x5fd6a0, terminal: 0xffc04a, camera: 0xff3048, anchor: 0x9aff8a, anvil: 0xffa04a, altar: 0xffd86b, erastone: 0x9ab8ff, glyph: 0xbfe8ff, star: 0xfff0c8, plate: 0x9ff0ff } as const;
    const col = pr.pd?.color ?? LIT[pr.kind]; LIT[pr.kind] = col; /* M6: pylons and Gate arches light in their Land's colour */
    pr.on = true; pr.lamp.color.setHex(LIT[pr.kind]); for (const nm of ['propFlame', 'propSparks']) { const o = pr.g.getObjectByName(nm); if (o) o.visible = true; } /* NB40: braziers and altars catch fire */ glow(pr.g.children.find(c => (c as THREE.Mesh).material === pr.lamp) as THREE.Mesh);
    (pr.halo.material as THREE.SpriteMaterial).opacity = 0.85; (pr.halo.material as THREE.SpriteMaterial).color.setHex(LIT[pr.kind]);
    if (fx) G$.fx.emit({ p: pr.halo.getWorldPosition(new V()), count: 22, color: LIT[pr.kind], speed: 3, spread: 1, life: 0.8, size: 0.28 });
  }
  function resumeAt(): { p: THREE.Vector3; n: THREE.Vector3 } | null {
    const cp = world.open ? save.checkpoint[world.id] : undefined; const pl = cp && planets[cp.planet];
    return pl && !pl.moving ? pl.spot({ dir: cp!.dir, out: cp!.out }) : null;
  }
  function checkpoint(dt: number) {
    if (!world.open || !player.grounded || (cpT -= dt) > 0) return; cpT = 2;
    const pl = planets[player.planet]; if (!pl || pl.moving || pl.def.shape === 'ribbon') return; /* M3: still tilted / hollow bodies checkpoint too, in their local frame */
    const d = player.p.clone().sub(pl.c).normalize(); if (pl.xf) d.applyQuaternion(pl.qi); const old = save.checkpoint[world.id];
    const out = pl.def.shape === 'shell' && player.p.distanceTo(pl.c) > pl.def.size + (pl.def.thick ?? 1.2) * 0.5 ? true : undefined; /* M3: which face of a hollow world */
    if (old && old.planet === player.planet && !!old.out === !!out && d.dot(new V(...old.dir)) > 0.9995) return;
    save.checkpoint[world.id] = out ? { planet: player.planet, dir: [+d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4)], out } : { planet: player.planet, dir: [+d.x.toFixed(4), +d.y.toFixed(4), +d.z.toFixed(4)] }; persist();
  }
  /** on foot: the run cycle */
  /** M9: the suit's jade lines breathe, a touch brighter while moving, dashing / spinning, or decoding */
  let senseiWasGrounded = true, senseiSquash = 0;
  function suitTick(speed: number) {
    const pulse = 0.08 * (0.5 + 0.5 * Math.sin(time * 3.2));
    const tg = Math.min(1, speed / RUN) * 0.45 + (player.dashT > 0 || player.spin > 0 ? 0.95 : 0) + (save.decode ? 0.24 : 0) + pulse;
    SUIT.uBoost.value += (tg - SUIT.uBoost.value) * 0.14; SUIT.uTime.value = time;
  }
  function poseRun(speed: number) {
    suitTick(speed);
    if (player.grounded && !senseiWasGrounded) { senseiSquash = 1; G$.fx.emit({ p: player.p, n: up, count: GQ.level === 'high' ? 8 : 3, color: 0x8ef8c8, speed: 2.2, spread: 0.9, life: 0.32, size: 0.22, ring: true }); }
    senseiWasGrounded = player.grounded;
    senseiSquash = Math.max(0, senseiSquash - 0.12);
    const swing = player.grounded ? Math.min(1, speed / RUN) : 0.0;
    const bob = Math.sin(time * 2.6) * 0.075;
    // NB57: dynamic run lean, stride counter-twist, responsive jump/land/spin squash-stretch (on body, leaving head geometry/local transforms untouched!)
    const leanX = player.grounded ? swing * 0.16 : -0.08;
    const twistY = swing > 0.05 ? Math.sin(player.anim) * 0.09 * swing : Math.sin(time * 1.4) * 0.025;
    rig.body.rotation.set(leanX, twistY, 0); rig.head.rotation.z = 0; rig.legL.rotation.z = rig.legR.rotation.z = 0;
    if (senseiSquash > 0.01) {
      const sq = Math.sin(senseiSquash * Math.PI) * 0.14;
      rig.body.scale.set(1 + sq * 0.65, 1 - sq, 1 + sq * 0.65);
    } else if (!player.grounded) {
      const st = player.spin > 0 ? 0.08 : 0.11;
      rig.body.scale.set(1 - st * 0.45, 1 + st, 1 - st * 0.45);
    } else {
      rig.body.scale.set(1, 1, 1);
    }
    rig.body.position.y = -0.05 + (swing > 0.05 ? Math.abs(Math.sin(player.anim)) * 0.2 * swing : bob);
    rig.legL.rotation.x = Math.sin(player.anim) * 0.88 * swing + (player.grounded ? 0 : 0.52);
    rig.legR.rotation.x = -Math.sin(player.anim) * 0.88 * swing - (player.grounded ? 0 : 0.34);
    rig.armL.rotation.x = -Math.sin(player.anim) * 0.88 * swing + (player.grounded ? 0 : -1.25 + (player.spin > 0 ? 0.6 : 0));
    rig.armR.rotation.x = Math.sin(player.anim) * 0.88 * swing + (player.grounded ? 0 : -1.25);
    if (player.spin > 0) { rig.armL.rotation.z = 1.15; rig.armR.rotation.z = -1.15; }
    else { const idleArm = swing < 0.05 ? 0.05 + Math.sin(time * 2.2) * 0.03 : 0.08 * swing; rig.armL.rotation.z = idleArm; rig.armR.rotation.z = -idleArm; }
    rig.head.position.y = player.grounded && swing < 0.05 ? Math.sin(time * 2.6 + 0.6) * 0.04 : 0;
  }
  /** riding Hasu: seated astride, hands forward on its back, sway + bob synced to Hasu's hop, lean into turns,
   *  arms up during a Lotus Flutter, a small brace on landing. */
  function compHop(speed: number) { const moving = player.grounded && speed > 1; return { moving, hop: moving ? Math.abs(Math.sin(time * 11)) * 0.28 : comp.hopT > 0 ? comp.hopT : 0 }; }
  function poseRide(speed: number, turn: number, dt: number) {
    suitTick(speed); rig.body.scale.set(1, 1, 1);
    const k = Math.min(1, speed / (RUN * RIDE_RUN)); const { moving, hop } = compHop(speed); const br = ride.brace;
    senseiRoot.position.addScaledVector(up, RIDE_H + hop * 0.9 - br * 0.1);
    ride.lean += (THREE.MathUtils.clamp(-turn * 0.09, -0.32, 0.32) * Math.max(0.35, k) - ride.lean) * (1 - Math.exp(-6 * dt));
    const ph = time * 11; const sway = moving ? Math.sin(ph + 0.6) : Math.sin(time * 2.2);
    const flut = comp.flutT > 0, air = !player.grounded;
    rig.body.rotation.z = ride.lean + sway * (moving ? 0.035 : 0.015);
    rig.body.rotation.x = flut ? -0.12 : 0.1 + 0.12 * k + (moving ? Math.abs(Math.sin(ph)) * 0.05 : 0) + br * 0.18;
    rig.body.position.y = -0.05 - (moving ? (1 - Math.abs(Math.sin(ph))) * 0.1 : (Math.sin(time * 2.2) * 0.5 + 0.5) * 0.05) - br * 0.32;
    rig.head.rotation.z = -rig.body.rotation.z * 0.5; rig.head.position.y = 0;
    // straddle: thighs forward, knees out around Hasu's body
    rig.legL.rotation.x = rig.legR.rotation.x = -1.35 + (moving ? Math.sin(ph) * 0.06 : 0) + br * 0.15;
    rig.legL.rotation.z = -0.42 - (flut ? 0.12 : 0); rig.legR.rotation.z = 0.42 + (flut ? 0.12 : 0);
    if (player.spin > 0) { rig.armL.rotation.set(-0.3, 0, 1.1); rig.armR.rotation.set(-0.3, 0, -1.1); }
    else if (flut) { const f = Math.sin(time * 30) * 0.12; rig.armL.rotation.set(-2.55 + f, 0, -0.45); rig.armR.rotation.set(-2.55 - f, 0, 0.45); }
    else { const grip = air ? -1.25 : -0.95 - k * 0.12 - br * 0.3; const g2 = moving ? Math.sin(ph + 1.2) * 0.05 : 0; rig.armL.rotation.set(grip + g2, 0, 0.22); rig.armR.rotation.set(grip - g2, 0, -0.22); }
  }
  function updateShadows() {
    const n1 = nTmp, d1 = nearest(player.p, n1).d; const vis = !!planets.length;
    shSensei.visible = vis && !comp.mounted; if (shSensei.visible) placeBlob(shSensei, t4.copy(player.p).addScaledVector(n1, -d1), n1, d1, 1);
    shComp.visible = vis && !!comp.rig && comp.rig.g.visible;
    if (shComp.visible) { const cn2 = new V(); const src = comp.mounted ? player.p : comp.p; const d2 = nearest(src, cn2).d; placeBlob(shComp, t4.copy(src).addScaledVector(cn2, -d2), cn2, d2, comp.mounted ? 1.25 : 1); }
    shKeeper.visible = vis && !!keeper.rig && keeper.rig.g.visible;
    if (shKeeper.visible) { const kn2 = new V(); const d3 = nearest(keeper.p, kn2).d; placeBlob(shKeeper, t4.copy(keeper.p).addScaledVector(kn2, -d3), kn2, d3 * 0.6, 0.9); }
  }
  function buildAmbience() {
    const hi = GQ.level === 'high'; const pl = planets[0]; if (!pl) return;
    const A: Record<string, [number, number]> = { hub: [0xd8ffb0, 120], pond: [0x9ff0e0, 75], sporegrove: [0xd498ff, 95], emberreach: [0xff9830, 90], frostveil: [0xb8f4ff, 95], epoch: [0xffe28a, 80], current: [0x70f0ff, 90], nebula: [0xd888ff, 85], rift: [0xff5be0, 70], beyond: [0xffe09a, 85] };
    const a = A[world.id]; const R0 = pl.def.size + (pl.def.tube ?? 0);
    if (a) wg.add(fireflies(pl.c, R0 + 0.8, R0 + 5.5, hi ? a[1] : a[1] >> 1, a[0]));
    if (world.id === 'hub') for (let i = 0; i < (hi ? 16 : 8); i++) { // low garden mist
      const s = pl.spot(pl.randomSpot(Math.random)); const sp = new THREE.Sprite(new THREE.SpriteMaterial({ map: glowTex, color: 0xcfe8ff, transparent: true, opacity: 0.09, depthWrite: false, toneMapped: false }));
      sp.scale.set(11, 3.2, 1); sp.position.copy(s.p).addScaledVector(s.n, 1.1); wg.add(sp);
    }
  }
  const camFocus = new V();
  function cameraUpdate(dt: number) {
    camUp.lerp(up, 1 - Math.exp(-7 * dt)).normalize();
    const cf = t1.copy(camFwd).addScaledVector(camUp, -camFwd.dot(camUp)).normalize();
    const focus = t2.copy(player.p).addScaledVector(camUp, PH * 0.66); // camera frames the compact body a touch closer
    if (photo?.on) { photo.apply(camera); return; } /* NB29: photo mode free camera */
    if (cutCam) { camera.position.copy(cutCam.from); camera.up.copy(cutCam.up); camera.lookAt(cutCam.to); return; }
    if (shotCam) { camera.position.copy(shotCam.from); camera.up.copy(shotCam.up); camera.lookAt(shotCam.to); return; }
    if (menuIsOpen() && planets[0]) { // start menu: a slow, high orbit around the current world's home body
      menuT += dt; const pc = planets[0].c, R = planets[0].def.size + (planets[0].def.tube ?? 0), a = 0.6 + menuT * 0.045;
      const d = R * 2.35 + 14; camera.position.set(pc.x + Math.cos(a) * d, pc.y + R * 0.95 + 6, pc.z + Math.sin(a) * d);
      camera.up.set(0, 1, 0); camera.lookAt(pc.x, pc.y + R * 0.18, pc.z); camInit = false; return;
    }
    if (overviewOn) { // test / screenshot hook: frame the whole world from outside
      const c = new V(); let R = 0; planets.forEach(pl => c.add(pl.c)); c.divideScalar(Math.max(1, planets.length));
      planets.forEach(pl => { R = Math.max(R, pl.c.distanceTo(c) + pl.def.size + (pl.def.tube ?? 0)); });
      camera.position.copy(c).add(new V(0.55, 0.62, 0.9).normalize().multiplyScalar(ovDist ?? R * 2.1)); (scene.fog as THREE.Fog).near = 2000; (scene.fog as THREE.Fog).far = 4000; camera.far = 4000; camera.updateProjectionMatrix(); camera.up.set(0, 1, 0); camera.lookAt(c); return;
    }
    /* M17: pitch + zoom. Elevation clamps above the horizon; pitching further 'up' tilts the view skyward from a low camera */
    if (input.camPitch !== 0) { camPitchTgt = THREE.MathUtils.clamp(camPitchTgt + input.camPitch, -0.85, 0.7); input.camPitch = 0; camManualT = 0; camRecentering = false; }
    if (input.camZoom !== 0) { camZoomTgt = THREE.MathUtils.clamp(camZoomTgt * Math.exp(input.camZoom), 0.55, 1.9); input.camZoom = 0; }
    camPitch += (camPitchTgt - camPitch) * (1 - Math.exp(-22 * dt));
    camZoom += (camZoomTgt - camZoom) * (1 - Math.exp(-15 * dt));
    const el = THREE.MathUtils.clamp(CAM_EL + camPitch, 0.12, 1.2), cd = CAM_D * camZoom, skyTilt = Math.max(0, 0.12 - (CAM_EL + camPitch));
    const wantPos = t3.copy(focus).addScaledVector(camUp, Math.sin(el) * cd).addScaledVector(cf, -Math.cos(el) * cd);
    if (!camInit) { camPos.copy(wantPos); camFocus.copy(focus); camInit = true; } else { camPos.lerp(wantPos, 1 - Math.exp(-9 * dt)); camFocus.lerp(focus, 1 - Math.exp(-16 * dt)); }
    const fovT = player.flyTo >= 0 ? 70 : 62; if (Math.abs(camera.fov - fovT) > 0.01) { camera.fov += (fovT - camera.fov) * (1 - Math.exp(-3 * dt)); camera.updateProjectionMatrix(); }
    camera.position.copy(camPos); if (sq.kick > 0) camera.position.addScaledVector(camUp, -Math.sin(sq.kick * 18) * sq.kick); camera.up.copy(camUp); camera.lookAt(camFocus);
    { const pl = planets[player.planet]; if (pl) { const d = pl.sdf(camera.position, camTmp2); if (d < 0.6) camera.position.addScaledVector(camTmp2, 0.6 - d); } } /* never underground */
    if (skyTilt > 0) camera.rotateX(skyTilt * 1.1);
  }
  const CAM_EL = Math.atan2(3.75, 6.8), CAM_D = Math.hypot(3.75, 6.8), camTmp2 = new V();

  // ---------- UI wiring ----------
  const closeCard = () => { if (cutscenes.active) cutscenes.skip(); skipAll(); closeJournal(); };
  $('dlgBox').addEventListener('pointerdown', e => { if ((e.target as HTMLElement).id === 'dlgSkip') return; e.preventDefault(); advance(); });
  $('dlgSkip').addEventListener('pointerdown', e => { e.preventDefault(); e.stopPropagation(); skipAll(); });
  $('bLog').addEventListener('click', () => { if (journalOpen()) closeJournal(); else if (!dlgActive()) openJournal(); });
  $('jClose').addEventListener('click', closeJournal);
  $('bTrail').addEventListener('click', () => { if (save.flags.fifthRuneFound) setTrail(!save.flags.lotusTrail); });
  $('bBoard').addEventListener('click', () => { if (world.id === SUMMER_ID) summer?.openBoard(); else missions?.openBoard(); }); /* phones have no B key: the menu opens the mission board too */
  const menuExtras = () => { const tb = $('bTrail') as HTMLButtonElement, bb = $('bBoard') as HTMLButtonElement; const tOn = !!save.flags.fifthRuneFound; if (tb.hidden === tOn) tb.hidden = !tOn;
    const lbl = save.flags.lotusTrail ? 'TRAIL ON' : 'TRAIL OFF'; if (tOn && tb.textContent !== lbl) tb.textContent = lbl; const bOn = world.id === SUMMER_ID || !!missions?.here().length; if (bb.hidden === bOn) bb.hidden = !bOn; const bl = world.id === SUMMER_ID ? 'QUEST BOARD' : 'MISSIONS'; if (bb.textContent !== bl) bb.textContent = bl; }; /* M17 */
  initAudioLifecycle();
  $('cutSkip').addEventListener('click', e => { e.preventDefault(); if (cut) cutDone(); });
  addEventListener('keydown', e => {
    if (photo?.on) { if (!e.repeat) photo.key(e); e.preventDefault(); return; } /* NB29 */
    if (cutscenes.active) { if (e.code === 'KeyM') { toggleMute(); updateHud(); return; } /* NB49: M still toggles sound during a cutscene; the clip follows the mute state */ if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); cutscenes.skip(); } return; } /* NB43 */
    if (cut) { if (e.code === 'Escape' || e.code === 'Space' || e.code === 'Enter') { e.preventDefault(); cutDone(); } return; } /* M17 */
    if (accountOpen() || menuIsOpen() || shareOpen()) return;
    if (creditsOn) { if (e.code === 'Escape' || e.code === 'Enter') closeCredits(); return; }
    if (dlgActive()) { if (e.code === 'Enter' || e.code === 'Space' || e.code === 'KeyZ') advance(); if (e.code === 'Escape') skipAll(); return; }
    if (journalOpen()) { if (e.code === 'Escape' || e.code === 'KeyL') closeJournal(); return; }
    if (missions?.open) { if (e.code === 'Escape' || e.code === 'KeyB') missions.close(); return; }
    if (summer?.open) { if (e.code === 'Escape' || e.code === 'KeyB') summer.close(); return; }
    if (e.code === 'KeyB' && world.id === SUMMER_ID) { summer?.openBoard(); return; } /* M16: the Quest Board */
    if (e.code === 'KeyT' && save.flags.fifthRuneFound) { setTrail(!save.flags.lotusTrail); return; }
    if (e.code === 'KeyB' && missions?.openBoard()) return; // mission board: only in worlds that have missions
    if (e.code === 'KeyV') { openPhoto(); return; } /* NB29: photo mode */
    if (e.code === 'KeyL') { openJournal(); return; }
    if (e.code === 'KeyM') { toggleMute(); updateHud(); }
    if (e.code === 'KeyG') $('bGfx').click();
    if (e.code === 'KeyP' && world.id !== 'hub') go('hub'); // P = back to the Pond-side hub garden (M8: the H alias is gone; it was too easy to hit by accident)
    if (e.code === 'Escape' && !obs?.open && !isPointerLocked() && !wasPointerLockJustExited() && !isMenuOpen()) { e.preventDefault(); e.stopImmediatePropagation(); setMenu(true); }
  });
  $('bMute').addEventListener('click', () => { toggleMute(); updateHud(); });
  const lvName = () => GQ.level === 'low' ? 'Low' : GQ.mid ? 'Medium' : 'High';
  const gfxLabel = () => { const st = GQ.setting; $('bGfx').textContent = st === 'auto' ? `GFX AUTO·${GQ.level === 'low' ? 'LO' : GQ.mid ? 'MED' : 'HI'}` : `GFX ${st === 'high' ? 'HIGH' : st === 'medium' ? 'MED' : 'LOW'}`; };
  function setQuality(q: Quality) { (save as any).quality = q; persist(); G$.setSetting(q); gfxLabel(); }
  G$.onLevel = () => gfxLabel(); gfxLabel();
  $('bGfx').addEventListener('click', () => { const order: Quality[] = ['auto', 'high', 'medium', 'low']; const q = order[(order.indexOf(GQ.setting) + 1) % 4]; setQuality(q); say(`Graphics: ${q === 'auto' ? 'auto (steps down if the frame rate dips)' : q}`, 2200); });
  $('b2P').addEventListener('click', () => { if (!isPaused()) toggleCoop(); });
  $('bKeeper').addEventListener('click', () => { if (!isPaused()) cycleKeeper(); });
  $('credClose').addEventListener('click', () => closeCredits());
  $('credRoll').addEventListener('animationend', () => closeCredits());
  $('bHub').addEventListener('click', () => { if (world.id !== 'hub') go('hub'); });
  $('bTitle').addEventListener('click', () => { if (creditsOn || dlgActive() || loading) return; closeJournal(); openStartMenu(true); });

  initHud(); initAccount({ toast: (m, ms) => say(m, ms ?? 2600) });
  initShare({ bossBeaten: id => !!WORLDS[id] && bossBeaten(WORLDS[id]), elder, known: id => worldKnown(id), gateOpen: id => id === 'beyond' ? rune4() : !!save.gates[id] });
  missions = new Missions({ world: () => world.id, player: () => player.p, riding: () => comp.mounted, coop: () => !!save.coop && !!keeper.rig, orbGot: i => !!orbs.find(o => o.idx === i)?.got, orbPos: i => orbs.find(o => o.idx === i)?.p ?? null,
    spot: (pl, sp) => planets[pl].spot(sp).p, camera: () => camera, say: m => say(m, 2600), sfx: k => sfx(k),
    spotPN: (pl, sp) => planets[pl].spot(sp), group: () => wg, time: () => time, spinning: () => player.spin > 0, stillT: () => stillT }, [...DEV_MISSIONS, ...SUMMER_MISSIONS]);
  photo = new Photo({ canvas, focus: () => player.p.clone().addScaledVector(camUp, PH * 0.66), up: () => camUp, fwd: () => camFwd, worldName: () => world.name, say: m => say(m, 1800),
    share: () => openShare({ kind: 'world', id: world.id }), canOpen: () => !isPaused() && !loading && !titleOn });
  function openPhoto() { if (photo?.open()) learn('nb29photo'); }
  $('bPhoto').addEventListener('click', () => { setTimeout(openPhoto, 0); });
  ab = new Abilities({ wg: () => wg, world: () => world.id, planet0: () => (planets.find(q => q.def.shape === 'sphere' && !q.moving && q.def.era === undefined && !q.def.hacked) ?? null) as any,
    avoid: () => [...orbs.map(o => o.p), ...pads.map(q => q.p), ...portals.map(q => q.center), ...props.map(q => q.g.position), ...hazards.map(h => h.p), ...solidList().map(q => new V(...q.p)), planets[0].spot(world.spawn.spot).p],
    surface: (p, n) => { const d = nearest(p, nTmp).d; if (Math.abs(d) < 3) p.addScaledVector(n, -d); }, player: () => player.p, flags: () => save.flags, mark: k => { flag(k); if (k.startsWith('nb29:bud:')) learn('nb29bloom'); else if (k.startsWith('nb29:sky:') || k === 'nb29:lift') learn('nb29updraft'); },
    say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), burst: (p, n, color, count, ring) => G$.fx.emit({ p, n, count, color, speed: ring ? 5 : 3, ring: !!ring, life: 0.8, size: 0.36, drag: 3 }),
    grown: () => grown(), fledge: () => fledge(), riding: () => comp.mounted, gliding: () => fledge() && comp.mounted && !player.grounded && comp.fluttered && jumpHeld() });
  const nbAvoid = () => [...orbs.map(o => o.p), ...pads.map(q => q.p), ...portals.map(q => q.center), ...props.map(q => q.g.position), ...hazards.map(h => h.p), ...solidList().map(q => new V(...q.p)), planets[0].spot(world.spawn.spot).p];
  const nbSurface = (p: THREE.Vector3, n: THREE.Vector3) => { const d = nearest(p, nTmp).d; if (Math.abs(d) < 3) p.addScaledVector(n, -d); };
  pur = new Purify({ wg: () => wg, world: () => world.id, planets: () => planets as any, restoredSave: (w, pid) => !!save.restored[`${w}:${pid}`], avoid: nbAvoid, surface: nbSurface,
    player: () => player.p, grounded: () => player.grounded, up: () => up, flags: () => save.flags, mark: k => { flag(k); learn('nb29purify'); }, say: (m, ms) => say(m, ms ?? 2500), sfx: k => sfx(k as any),
    burst: (p, n, color, count, ring) => G$.fx.emit({ p, n, count, color, speed: ring ? 5 : 3, ring: !!ring, life: 0.8, size: 0.36, drag: 3 }),
    allPure: () => Object.keys(save.flags).filter(k => /^nb29:pure:[^:]+:[^:]+$/.test(k) && save.flags[k]).length,
    hubSpot: () => { const pl = planets[0]; if (!pl) return null; const av = nbAvoid(); let best: { p: THREE.Vector3; n: THREE.Vector3 } | null = null, bs = -1; const sp0 = pl.spot(world.spawn.spot).p;
      for (let i = 0; i < 60; i++) { const y = 1 - (i + 0.5) / 60 * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; const s2 = pl.spot({ dir: [Math.cos(a) * r, y, Math.sin(a) * r] }); nbSurface(s2.p, s2.n); if (s2.p.distanceTo(sp0) > pl.def.size * 0.9) continue; let m = 1e9; for (const q of av) m = Math.min(m, q.distanceTo(s2.p)); if (m > bs) { bs = m; best = s2; } } return best; } });
  const nbClearHub = (extra: THREE.Vector3[], minFromSpawn = 0) => { const pl = planets[0]; if (!pl) return null; const av = nbAvoid().concat(extra); let best: { p: THREE.Vector3; n: THREE.Vector3 } | null = null, bs = -1; const sp0 = pl.spot(world.spawn.spot).p;
    for (let i = 0; i < 90; i++) { const y = 1 - (i + 0.5) / 90 * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; const s2 = pl.spot({ dir: [Math.cos(a) * r, y, Math.sin(a) * r] }); nbSurface(s2.p, s2.n); const ds = s2.p.distanceTo(sp0); if (ds > pl.def.size * 0.95 || ds < minFromSpawn) continue; let m = 1e9; for (const q of av) m = Math.min(m, q.distanceTo(s2.p)); if (m > bs) { bs = m; best = s2; } } return best; };
  const nbSpots = (k: number, extra: THREE.Vector3[]) => { const pl = planets.find(q => q.def.shape === 'sphere' && !q.moving && q.def.era === undefined && !(q.def.hacked && !q.restored)) ?? null; if (!pl) return [];
    const av = nbAvoid().concat(extra), N = 64, picks: { p: THREE.Vector3; n: THREE.Vector3 }[] = [];
    const cand = Array.from({ length: N }, (_, i) => { const y = 1 - (i + 0.5) / N * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; const s2 = pl.spot({ dir: [Math.cos(a) * r, y, Math.sin(a) * r] }); nbSurface(s2.p, s2.n); let m = 1e9; for (const q of av) m = Math.min(m, q.distanceTo(s2.p)); return { ...s2, m }; }).filter(c => c.m > 2.4);
    if (k === 1) { cand.sort((a, b) => b.m - a.m); return cand.slice(0, 1); }
    while (picks.length < k && cand.length) { let bi = 0, bs = -1; cand.forEach((c, i) => { let m = c.m; for (const q of picks) m = Math.min(m, q.p.distanceTo(c.p) * 0.8); if (m > bs) { bs = m; bi = i; } }); picks.push(cand.splice(bi, 1)[0]); } return picks; };
  rush = new Rush({ best: k => { try { const v = localStorage.getItem(bestKey(k)); return v === null ? null : +v; } catch { return null; } }, setBest: (k, v) => { try { localStorage.setItem(bestKey(k), String(v)); } catch { /* private */ } } });
  const rushCands = () => Object.values(WORLDS).filter(w => w.boss && !['shadowMid', 'shadowFinal'].includes(w.boss.kind) && !w.boss.inner && bossBeaten(w)).map(w => w.id);
  function startRush() { if (!save.flags.epilogue || !rush || rush.on) return; const fl = weeklyFloors(rushCands(), weekKey()); if (!fl.length) return; rush.start(fl); const b = rush.bestNow(); say(`SPIRE RUSH: ${fl.length} floors of remembered bosses.${b !== null ? ` Weekly best ${b.toFixed(1)} s.` : ''} P abandons.`, 3500); sfx('portal'); if (!cutsceneSeen('spire')) playCutscene('spire', () => go(fl[0])); else setTimeout(() => go(fl[0]), 900); }
  function buildRushGate() { rushGate = null; rushGateP = null; if (world.id !== 'hub' || !save.flags.epilogue || !planets[0]) return; const pl = planets[0], rp = pl.spot({ dir: HUB.relay }).p, av = nbAvoid().concat([...(pur?.pool ? [pur.pool.position.clone()] : []), ...(shr?.center ? [shr.center.clone()] : []), ...(sling?.c ? [sling.c.clone()] : [])]);
    let best: { p: THREE.Vector3; n: THREE.Vector3 } | null = null, bs = -1e9; for (let i = 0; i < 160; i++) { const y = 1 - (i + 0.5) / 160 * 2, r = Math.sqrt(1 - y * y), a = i * 2.399963; const s2 = pl.spot({ dir: [Math.cos(a) * r, y, Math.sin(a) * r] }); nbSurface(s2.p, s2.n); const dr = s2.p.distanceTo(rp); if (dr > 14) continue; let m = 1e9; for (const q of av) m = Math.min(m, q.distanceTo(s2.p)); if (m < 3) continue; const sc = Math.min(m, 6) - dr * 0.3; if (sc > bs) { bs = sc; best = s2; } }
    if (!best) return; const g = new THREE.Group(); g.name = 'nb29rushgate'; g.position.copy(best.p); g.quaternion.setFromUnitVectors(new V(0, 1, 0), best.n);
    const base = new THREE.Mesh(new THREE.CylinderGeometry(0.9, 1.05, 0.22, GQ.level === 'low' ? 10 : 18), toon(0x2a2438)); base.position.y = 0.11; g.add(base);
    const rim = new THREE.Mesh(new THREE.TorusGeometry(0.75, 0.06, 6, 28), new THREE.MeshBasicMaterial({ color: 0xff6ad5 })); rim.rotation.x = Math.PI / 2; rim.position.y = 0.24; glow(rim); g.add(rim);
    for (let k = 0; k < 3; k++) { const sp = new THREE.Mesh(new THREE.OctahedronGeometry(0.16), new THREE.MeshBasicMaterial({ color: 0xffd0f4 })); const a = k / 3 * Math.PI * 2; sp.position.set(Math.cos(a) * 0.45, 0.9 + k * 0.25, Math.sin(a) * 0.45); glow(sp); g.add(sp); }
    wg.add(g); rushGate = g; rushGateP = best.p.clone(); }
  lift = new PondLift({ scene: () => scene, rune3: () => rune3(), flags: () => save.flags, mark: k => flag(k), say: (m, ms) => say(m, ms), sfx: k => sfx(k as any), learn: id => learn(id),
    burst: (p, n, c, k) => G$.fx.emit({ p, n, count: k, color: c, speed: 4, spread: 0.6, life: 0.7, size: 0.3, drag: 2 }),
    secrets: () => { /* NB30: what the Mirror of the Pond hints at */
      const out: string[] = [], f = save.flags, nm = (w: string) => WORLDS[w]?.name ?? w;
      for (const w of SKY_WORLDS) if (!f['nb29:sky:' + w]) out.push(`a Sky Lotus above ${nm(w)}`);
      for (const w of BUD_WORLDS) if (!f['nb29:bud:' + w]) out.push(`a sealed Bloom Bud in ${nm(w)}`);
      if (doorOpen(2) && !f['nb29:sling:hub']) out.push('the hidden Sling Star from a perfect slingshot over the garden');
      for (const w of Object.values(WORLDS)) { if (!w.boss || ['hub', 'lab', 'observatory', SUMMER_ID].includes(w.id) || !bossBeaten(w)) continue;
        const left = ['spore', 'safe', 'shadow'].filter(k => !f[`nb29:comet:${w.id}:${k}`]).length; if (left) out.push(`${left} comet challenge${left > 1 ? 's' : ''} left in ${w.name}`); }
      for (const w of Object.values(WORLDS)) for (const pl of w.planets) if (pl.hacked && pl.shape === 'sphere' && save.restored[`${w.id}:${pl.id}`] && !f[`nb29:pure:${w.id}:${pl.id}`]) out.push(`${pl.name} still has corruption to purify`);
      return out; } });
  sling = new Sling({ wg: () => wg, world: () => world.id, open: () => doorOpen(2), spot: () => nbClearHub([...(pur?.pool ? [pur.pool.position.clone()] : []), ...(shr?.center ? [shr.center.clone()] : [])], 5), planetC: () => planets[0].c, flags: () => save.flags, mark: k => { flag(k); learn('nb29sling'); },
    say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), burst: (p, n, c, k) => G$.fx.emit({ p, n, count: k, color: c, speed: 4, ring: true, life: 0.7, size: 0.32, drag: 3 }) });
  gdn = new Garden({ wg: () => wg, plot: () => world.id === 'hub' && plotG && save.flags.hatched ? plotSpot() : null, spores: () => totalSpores(), flags: () => save.flags, mark: k => { flag(k); learn('nb29garden'); }, player: () => player.p,
    say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), burst: (p, n, c, k) => G$.fx.emit({ p, n, count: k, color: c, speed: 3, ring: true, life: 0.7, size: 0.3, drag: 3 }),
    getStyle: () => { try { return localStorage.getItem(bestKey('feet')) || 'taboshi'; } catch { return 'taboshi'; } }, setStyle: v => { try { localStorage.setItem(bestKey('feet'), v); } catch { /* private */ } }, redress: () => { if (comp.rig) gdn?.dress(comp.rig.g); } });
  com = new Comets({ wg: () => wg, world: () => world.id, cleared: () => !['hub', 'lab', 'observatory', SUMMER_ID].includes(world.id) && (world.boss ? bossBeaten(world) : false), spots: nbSpots, player: () => player.p, hit: () => nbHits,
    flags: () => save.flags, mark: k => { flag(k); learn('nb29comets'); }, best: k => { try { const v = localStorage.getItem(bestKey(k)); return v === null ? null : +v; } catch { return null; } }, setBest: (k, v) => { try { localStorage.setItem(bestKey(k), String(v)); } catch { /* private */ } },
    say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), burst: (p, n, c, k) => G$.fx.emit({ p, n, count: k, color: c, speed: 3, life: 0.6, size: 0.3, drag: 3 }) });
  shr = new Shrines({ wg: () => wg, spot: av => nbClearHub(av, 6), ground: dir => { const pl = planets[0]; if (!pl) return null; const s2 = pl.spot({ dir: dir.toArray() as [number, number, number] }); nbSurface(s2.p, s2.n); return s2; }, planetC: () => planets[0].c,
    owned: id => id === 'toby' ? rune1() : id === 'taboshi' ? act2Stones() >= ACT2_IDS.length : id === 'patience' ? rune3() : rune4(), flags: () => save.flags, mark: k => { flag(k); learn('nb29shrines'); }, play: (l, cb) => play(l, cb), busy: () => dlgActive() || !!cut,
    player: () => player.p, say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), addSolid: o => { o.updateMatrixWorld(true); addSolidObj(o, 0.6, 1.4, 'nb29shrine'); } });
  summer = new Summerland({ wg: () => wg, planet: () => planets[0], player, up: () => up, say: (m, ms) => say(m, ms ?? 3000), sfx: k => sfx(k as any), time: () => time, spinning: () => player.spin > 0, label: (t, c, s, sub) => lbl(t, c, s, sub),
    mainStep: () => { const d = missions!.defs.find(x => x.id === 'summer:main')!; return save.missions.done[d.id] ? 5 : Math.max(0, missions!.current(d)); } });
  trail = new LotusTrail(scene);
  /* NB46: shared memory link ?memory=<id> — play that memory clip once, then show its lore card.
     Handled once per boot and stripped from the URL so reloads play normally. Never writes the save and never marks the memory seen. */
  let memLinkHold = false;
  let memLinkId: CutsceneId | null = null;
  {
    const q = new URLSearchParams(location.search);
    if (q.has('memory')) {
      const m = q.get('memory');
      if (isCutsceneId(m)) memLinkId = m;
      try { q.delete('memory'); const rest = q.toString(); history.replaceState(history.state, '', location.pathname + (rest ? '?' + rest : '') + location.hash); } catch { /* history unavailable */ }
    }
  }
  memLinkHold = !!memLinkId;
  loadWorld(new URLSearchParams(location.search).get('world') && WORLDS[new URLSearchParams(location.search).get('world')!] && !WORLDS[new URLSearchParams(location.search).get('world')!].soon && !WORLDS[new URLSearchParams(location.search).get('world')!].dev ? new URLSearchParams(location.search).get('world')! : 'hub');

  if (memLinkId) {
    const mid = memLinkId;
    const enter = () => {
      memLinkHold = false;
      if (menuIsOpen()) return; /* the start menu stays up; its own continue runs the deferred arrival beats */
      const f = pendingArrive; pendingArrive = null; f?.();
    };
    const card = () => showMemoryWatch(mid, { replay: playMem, enter, toast: (m, ms) => say(m, ms ?? 3000) });
    function playMem() { cutscenes.play(mid, card, { remember: false }); }
    playMem();
  }

  (window as any).__game = {
    player, step, loadWorld, go, closeCard, save, persist, input,
    get world() { return world.id; }, get planets() { return planets; }, get orbs() { return orbs; }, get glitches() { return glitches; }, get nodes() { return nodes; }, get pads() { return pads; }, get portals() { return portals; },
    get paused() { return isPaused(); }, get hazards() { return hazards; }, get sat0() { return sat0; }, dlg: dlgState, advance, skipAll: () => { if (cutscenes.active) cutscenes.skip(); skipAll(); }, doDecode, openJournal, closeJournal, labels: () => labels, get loading() { return loading; }, get collected() { return orbs.filter(o => o.got && o.kind === 'spore').length; }, totalSpores, senseiRoot, camera, nearest, up,
    get boss() { return boss; }, bossState: () => boss ? boss.state() : null, get leaves() { return leaves; }, set leaves(v: number) { leaves = v; }, get inv() { return inv; },
    keeper, p2, fogs, keeperPulse: () => keeperPulse(), toggleCoop, cycleKeeper, unlockKeeper, get credits() { return creditsOn; }, closeCredits, startFight: () => startFight(),
    noTitle: () => { titleWant = false; titleSub = null; endTitle(false); }, /* test hook: suppress the title card */
    comp, abilities: () => ab?.state(), purify: () => pur?.state(), shrines: () => shr?.state(), comets: () => com?.state(), garden: () => gdn?.state(), sling: () => sling?.state(), lift: () => lift?.state() ?? null, rush: () => ({ ...(rush?.state() ?? {}), gate: rushGateP?.toArray() ?? null, cands: rushCands() }), rushStart: () => startRush(), bossKill: () => bossDefeated(), gardenSpin: () => gdn?.spin(), feetDeco: () => { let n = 0; comp.rig?.g.traverse(o => { if (o.name === 'nb29feet') n++; }); return n; }, cometStart: (k?: string) => com?.start(k as any), get photo() { return photo ? { on: photo.on, filter: photo.filter, frame: photo.frame, shots: photo.shots } : null; }, photoUrl: () => photo?.lastUrl ?? '', photoOpen: () => photo?.open(), photoClose: () => photo?.close(), toggleRide: () => toggleRide(), seedStage: () => seedStage(), previewPlot: (n?: number) => refreshPlot(n), overview: (on: boolean, dist?: number) => { overviewOn = on; ovDist = dist ?? null; camInit = false; }, shotCam: (from: number[] | null, to?: number[], upv?: number[]) => { shotCam = from ? { from: new V(...from), to: new V(...to!), up: new V(...(upv ?? [0, 1, 0])) } : null; camInit = false; },
    get m4() { return { anchors, cams, sunPhase, slowF, alarmT, camBlind, motionT, bubble: !!bubble?.visible }; }, /* M4 test hook */
    get m5() { return { era, echoes: echoes.length, strings: strings.length, grains: grainCount(), rhythmN, segs: fields.segs.length }; }, setEra: (k: number) => setEra(k, false), /* M5 test hook */
    get missions() { return missions; }, get props() { return props; }, get heat() { return G$.heatLevel; }, get obs() { return obs?.state ?? null; }, obsScope: () => getObs().openScope(), obsAlcove: () => getObs().openAlcove(), obsView: (id: string) => getObs().view(id), obsFar: () => getObs().farStar(), obsList: () => getObs().showList(), obsClose: () => obs?.close(), doorMsg: (n: number) => doorMsg(n), jumpHeld: () => jumpHeld(), obsBossKeys: () => [...orreryWorlds(WORLDS).filter(w => w.boss).map(w => w.id === 'rift' ? 'riftDone' : bossKey(w.id)), ...GRAIN_WORLDS.map(w => 'grain:' + w), ...SIGNS.map((_, k) => 'sign' + k), ...PLATES.map((_, k) => PLATE_FLAG(k))], worldKnown, worldLock: (id: string) => WORLDS[id] ? worldLock(WORLDS[id]) : null, rune1, get lod() { return { n: lodSet.length, off: lodSet.filter(e => e.off).length, open: !!world.open }; }, currentPts: (i: number) => world.currents?.[i]?.pts ?? null, get m7() { return { daily: dailyG ? { isle: dailyG.userData.isle, claimed: dailyClaimed(), info: dailyInfo, pos: dailyG.position.toArray() } : null, crown: !!crown, crownParent: crown?.parent === rig.root, signs: signCount(save.flags), plates: PLATES.filter((_, j) => save.flags[PLATE_FLAG(j)]).length, spores: totalSpores() }; }, get m6() { return { tenthOpen: tenthOpen(), placed: placed(), act4All: act4All(), elder: elder(), rune4: rune4(), epi, chestBusy, sil: sil ? { yaw: silYaw, walk: silWalk, visible: sil.visible, pos: sil.position.toArray() } : null }; }, musicState, playTitle, get titleOn() { return titleOn; }, say, transmit, layoutHud, clearMessages, play, gfx: G$, rig, renderer, audioState, audioError, setQuality: (q: Quality) => setQuality(q), ride,
    get summer() { return summer?.state ?? null; }, summerBoard: () => summer?.openBoard(), summerClose: () => summer?.close(), summerPlace: (k: string) => (summer as any)?.sandbox(k), fourRunes: () => fourRunes(), fifthState: () => fifth?.userData.state ?? null, cut: () => cut ? { t: cut.t, banner: cut.banner, portalH: cut.portal ? cut.portal.position.clone().sub(cut.pp).dot(cut.pn) : null } : null, skipCut: () => { if (cut) cutDone(); if (cutscenes.active) cutscenes.skip(); }, playCutscene, skipCutscene: () => cutscenes.skip(), cutsceneState: () => cutscenes.state(), cutsceneList: () => cutscenes.list(cutsceneUnlockCtx()), cam: () => ({ pitch: camPitch, pitchTgt: camPitchTgt, zoom: camZoom, zoomTgt: camZoomTgt, pos: camera.position.toArray(), dir: camera.getWorldDirection(new V()).toArray(), fwd: camFwd.toArray(), face: player.face.toArray(), recentering: camRecentering }), camRecenter: () => { input.camRecenter = true; }, controls: () => getControlPrefs(), setControlPref, resetControlPrefs, fifth: () => fifth ? { p: (fifth.userData.rune as THREE.Object3D).getWorldPosition(new V()).toArray(), found: !!save.flags.fifthRuneFound, visible: (fifth.userData.rune as THREE.Object3D).visible && fifth.parent === wg, state: fifth.userData.state } : null, vault: () => vault ? { open: !!vault.userData.relic, p: vault.position.toArray() } : null, trail: () => !!trail?.pts.visible, setTrail, runeTablets: () => { const o: string[] = []; wg.traverse(x => { if (x.name.startsWith('scrollRune:')) o.push(x.name.slice(11)); }); return o; },
    groundCheck: (eps?: number) => groundCheck(eps), solidAudit: () => solidAudit(wg), /* M15 */ solids: () => solidList(), solidGuard: () => solidGuard.map(q => ({ p: q.p.toArray(), r: q.r, k: q.k })), worldIds: () => Object.keys(WORLDS), /* M9 test hooks */
    lookAt: (x: number, y: number, z: number) => { camFwd.set(x, y, z).sub(player.p); camFwd.addScaledVector(up, -camFwd.dot(up)).normalize(); player.face.copy(camFwd); camInit = false; },
  };
  initStartMenu({
    resume: () => { camInit = false; const f = pendingArrive; pendingArrive = null; f?.(); },
    gfxLabel: () => { const st = GQ.setting; return st === 'auto' ? `Auto (${lvName()})` : st === 'high' ? 'High' : st === 'medium' ? 'Medium' : 'Low'; },
    cycleGfx: () => { const order: Quality[] = ['auto', 'high', 'medium', 'low']; setQuality(order[(order.indexOf(GQ.setting) + 1) % 4]); },
    muted: () => !!save.muted, toggleMute: () => { toggleMute(); updateHud(); },
    trail: () => save.flags.fifthRuneFound ? !!save.flags.lotusTrail : null, toggleTrail: () => { save.flags.lotusTrail = !save.flags.lotusTrail; persist(); },
  }, bootMenu);
  function setTrail(on: boolean) { save.flags.lotusTrail = on; persist(); say(on ? 'Blue-Lotus trail on ✦' : 'Blue-Lotus trail off', 2000); }
  /** M17: all four Scroll Runes awake (I TOBY, II TABOSHI, III PATIENCE, IV SATOSWAP), derived exactly as the HUD lights them */
  function fourRunes() { return rune1() && act2Stones() >= ACT2_IDS.length && rune3() && rune4(); }
  function fifthState(): 'dormant' | 'ready' | 'awake' { return save.flags.fifthRuneFound ? 'awake' : fourRunes() ? 'ready' : 'dormant'; }
  function collectFifth() {
    if (save.flags.fifthRuneFound || !fourRunes()) return; save.flags.fifthRuneFound = true; save.flags.lotusTrail = true; persist();
    if (fifth) setFifthState(fifth, 'awake'); [659.25, 783.99, 987.77, 1318.5].forEach((f, i) => setTimeout(() => chime(f, 0.2), i * 160)); sfx('key');
    learn('fifthRune', 'summerland'); refreshPortals(); solidify(wg); startCut();
  }
  /* M17: the in-engine unlock cutscene (~6.5 s, skippable): sweep to the rune, beam, the arch rises from the earth, orbit + banner */
  const CUT_T = 6.6;
  function startCut() {
    const pl = planets[0]; if (!pl || !fifth) { cutDone(); return; }
    const a = pl.spot({ dir: FIFTH_DIR }), q = pl.spot({ dir: SANCT_PORTAL_DIR }); const portal = portals.find(x => x.def.to === SUMMER_ID)?.group ?? null;
    const side = new V().subVectors(q.p, a.p); side.addScaledVector(a.n, -side.dot(a.n)); side.cross(a.n).normalize();
    const beam = new THREE.Mesh(new THREE.CylinderGeometry(0.12, 0.12, 1, 10, 1, true), new THREE.MeshBasicMaterial({ color: 0xffe6a0, transparent: true, opacity: 0, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false }));
    beam.name = 'cutBeam'; wg.add(beam);
    cut = { t: 0, alt: a.p.clone(), an: a.n.clone(), pp: q.p.clone(), pn: q.n.clone(), side, portal, beam, banner: false };
    if (portal) portal.position.copy(q.p).addScaledVector(q.n, -4.2);
    (input as any)._release?.(); document.body.classList.add('cutscene'); $('cutUI').classList.add('show'); $('cutBanner').classList.remove('show');
    [523.25, 659.25, 783.99, 1046.5, 1318.5].forEach((f, i) => setTimeout(() => chime(f, 0.14), 900 + i * 220));
  }
  function cutDone() {
    if (cut) { const c = cut; if (c.portal) c.portal.position.copy(c.pp).addScaledVector(c.pn, 1.9); wg.remove(c.beam); c.beam.geometry.dispose(); (c.beam.material as THREE.Material).dispose(); }
    cut = null; document.body.classList.remove('cutscene'); $('cutUI')?.classList.remove('show'); $('cutBanner')?.classList.remove('show'); camInit = false; cutCam = null;
    runScript('fifthRune', () => say('Infinite Summerland is open, on the far side of the garden beside the Fifth Leaf. The Observatory vault is open, and the Blue-Lotus trail follows you (T or MENU to toggle).', 9000));
  }
  function cutTick(dt: number) {
    if (!cut) return; const c = cut; c.t += dt; const t = c.t, ez = (x: number) => x * x * (3 - 2 * x), cl = (x: number) => Math.min(1, Math.max(0, x));
    const runeP = c.alt.clone().addScaledVector(c.an, 1.95), portalTop = c.pp.clone().addScaledVector(c.pn, 1.9);
    // 1 (0-1.6 s): sweep in toward the rune
    let from: THREE.Vector3, to: THREE.Vector3;
    if (t < 2.6) { const k = ez(cl(t / 1.6)); from = c.alt.clone().addScaledVector(c.an, 5.5 - 2.6 * k).addScaledVector(c.side, 7 - 3.6 * k).addScaledVector(new V().crossVectors(c.an, c.side), -2 * k); to = runeP.clone().lerp(portalTop, ez(cl((t - 1.6) / 1.0)) * 0.6); }
    else { const k = ez(cl((t - 2.6) / 4.0)); const ang = -0.9 + k * 1.7; const fz = new V().subVectors(c.alt, c.pp); fz.addScaledVector(c.pn, -fz.dot(c.pn)).normalize(); const fx = new V().crossVectors(c.pn, fz);
      from = portalTop.clone().addScaledVector(fz, Math.cos(ang) * 9).addScaledVector(fx, Math.sin(ang) * 9).addScaledVector(c.pn, 2.2 + k * 1.2); to = portalTop.clone(); }
    cutCam = { from, to, up: c.an.clone().add(c.pn).normalize() };
    // 2 (1.2-2.8 s): the beam from the altar to the ground beside it
    const bk = cl((t - 1.2) / 0.5) * (1 - cl((t - 3.4) / 0.8)); const bm = c.beam.material as THREE.MeshBasicMaterial; bm.opacity = bk * 0.8;
    const top = runeP, bot = c.pp.clone().addScaledVector(c.pn, 0.2); const mid = top.clone().add(bot).multiplyScalar(0.5); c.beam.position.copy(mid);
    c.beam.scale.set(1 + Math.sin(t * 30) * 0.15, top.distanceTo(bot), 1); c.beam.quaternion.setFromUnitVectors(new V(0, 1, 0), bot.clone().sub(top).normalize());
    // 3 (2.2-4.4 s): the arch rises out of the earth
    if (c.portal) { const k = ez(cl((t - 2.2) / 2.2)); c.portal.position.copy(c.pp).addScaledVector(c.pn, -4.2 + 6.1 * k); c.portal.rotation.z = 0; }
    if (fifth) { const r = fifth.userData.rune as THREE.Object3D; r.scale.setScalar(1 + 0.35 * Math.sin(cl(t / 2.0) * Math.PI)); }
    // 4: banner, then hand control back
    if (t > 4.2 && !c.banner) { c.banner = true; $('cutBanner').classList.add('show'); chime(1567.98, 0.16); }
    if (t >= CUT_T) cutDone();
  }
  /** M16: fifth rune pickup, vault inscription, Summerland, Blue-Lotus trail */
  function m16Tick(dt: number) {
    const paused = isPaused() || loading; syncPointerLock(paused || isMenuOpen()); cutTick(dt); cutscenes.tick(dt); menuExtras();
    if (fifth) { tickFifth(fifth, time, dt); const st = fifth.userData.state; if (st !== 'awake') { const want = fifthState(); if (want !== st) setFifthState(fifth, want); }
      if (fifth.userData.state !== 'awake') { const r = fifth.userData.rune as THREE.Object3D; const d = r.getWorldPosition(t4).distanceTo(player.p);
        if (fifth.userData.state === 'ready') (fifth.userData.halo.material as THREE.MeshBasicMaterial).color.setHex(d < 7 ? 0x9fd8ff : 0x6fb8ff);
        if (d < 7 && !fifthNear) { fifthNear = true; chime(fifth.userData.state === 'ready' ? 1174.66 : 587.33, 0.08); } else if (d > 9) fifthNear = false;
        if (d < 2.6 && !paused) { if (fifth.userData.state === 'ready') collectFifth(); else if (time - fifthHintT > 6) { fifthHintT = time; say(FIFTH_HINT, 4500); } } } }
    if (vault?.userData.relic) { const rl = vault.userData.relic as THREE.Object3D; rl.rotation.y += dt * 0.8; rl.position.y = 1.7 + Math.sin(time * 1.6) * 0.1;
      if (!vaultRead && rl.getWorldPosition(t4).distanceTo(player.p) < 4.5 && !paused) { vaultRead = true; learn('starRelic'); say(VAULT_TEXT, 9000); chime(880, 0.12); } }
    summer?.tick(dt, world.id === SUMMER_ID && !loading);
    if (trail) { const em = [senseiRoot.position]; if (comp.rig && !comp.mounted) em.push(comp.p); trail.tick(dt, !!save.flags.fifthRuneFound && !!save.flags.lotusTrail && !cut, em, up, player.v.length(), player.v); }
  }
  const clock = new THREE.Clock(); let solidN = 0;
  // one-time iOS tip (Safari tab only): sound follows the silent switch; Home Screen gives full screen (no Fullscreen API on iPhone)
  let iosTip = IS_IOS && !IS_STANDALONE && !save.flags.iosTip;
  const tips = () => { if (iosTip && time > 6 && !isPaused() && !loading) { iosTip = false; flag('iosTip'); say('iPhone tip: sound follows the silent switch · Share ▸ Add to Home Screen plays full screen', 7000); } };
  renderer.setAnimationLoop(() => { const dt = Math.min(clock.getDelta(), 1 / 30); const opaqueVid = cutscenes.isOpaqueVideoPlaying(); /* NB45: opaque video cutscene — keep the (paused) game tick so title/menu bookkeeping still runs, but skip WebGL render + post so decode stays smooth */ step(dt); if (opaqueVid) return; mysticTick(shared.uTime.value); if (++solidN % 45 === 0) solidify(wg); /* M15: late-spawned meshes join the bloom occluders too */ fadeAtms(); G$.frame(dt); G$.focus(player.p); G$.render(); photo?.afterRender(); tips(); });
}
