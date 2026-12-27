import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/**
 * Sensei — built procedurally, flat/unlit materials, front-facing (+Z is forward).
 * Units: 1 = one eye width. SENSEI_HEIGHT (7.32) is the scale unit used by the game, so the head keeps its exact size.
 * Head (eyes, mask, mouth) is unchanged; the body below it is a compact, Mario-like build: the whole head group sits
 * HEAD_DROP lower on a `neck` pivot. Body (y up): boots 0..0.6, legs .., torso 1.4..3.3, collar to 3.46, mouth from 3.55.
 */
export const SENSEI_HEIGHT = 7.32;
/** how far the (unchanged) head sits below its original height, for the shorter body */
export const HEAD_DROP = 1.25;
/** actual standing height in model units (eyes top) */
export const SENSEI_TOTAL = SENSEI_HEIGHT - HEAD_DROP;
export const LAYOUT = {
  eyeW: 1, eyeH: 1, maskW: 2, maskH: 1.1, mouthH: 0.33, gap: 0.14, mouthBottom: 4.8,
};

function tex(rows: string[][]): THREE.CanvasTexture {
  const h = rows.length, w = rows[0].length;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  const g = c.getContext('2d')!;
  rows.forEach((r, y) => r.forEach((col, x) => { g.fillStyle = col; g.fillRect(x, y, 1, 1); }));
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.magFilter = THREE.NearestFilter; t.minFilter = THREE.NearestFilter; t.generateMipmaps = false;
  return t;
}
const basic = (hex: string) => new THREE.MeshBasicMaterial({ color: new THREE.Color(hex) });
/** body only: unlit vertex-coloured material (colour comes from shade()) */
const basicV = () => new THREE.MeshBasicMaterial({ vertexColors: true });
/** body only: bake a soft vertical gradient around a base hex: bottom `dark` darker, top `light` lighter, middle = exact hex */
function shade(g: THREE.BufferGeometry, hex: string, light: number, dark: number): THREE.BufferGeometry {
  g.computeBoundingBox(); const bb = g.boundingBox!, pos = g.attributes.position, col = new Float32Array(pos.count * 3);
  const base = new THREE.Color(hex), c = new THREE.Color(), white = new THREE.Color(1, 1, 1);
  for (let i = 0; i < pos.count; i++) { const t = (pos.getY(i) - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y);
    c.copy(base); if (t < 0.35) c.multiplyScalar(dark + (1 - dark) * (t / 0.35)); else if (t > 0.7) c.lerp(white, light * (t - 0.7) / 0.3);
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); return g;
}

/** M10: face gloss. MATERIAL ONLY: the head's geometry, UVs, textures, colours and transforms are untouched (the head
 *  fingerprint still matches). The unlit MeshBasic materials get a clear-coat sheen added on top of the exact colour:
 *  a crisp key-light highlight, a soft broad sheen, a studio-sky reflection that strengthens at grazing angles, and a
 *  small softbox glint. The front lid of each slab is shaded as if very slightly domed (normal tilt only; no vertices move),
 *  so the highlight sweeps across the face as the camera moves. Lit from the same camera-relative key light as the suit. */
function gloss(m: THREE.MeshBasicMaterial, front: boolean) {
  m.userData.gloss = true;
  m.onBeforeCompile = sh => {
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV;')
      .replace('#include <project_vertex>', `#include <project_vertex>
        vec3 gn = normal; ${front ? 'gn.xy += (uv - 0.5) * 0.36 * step(0.5, normal.z);' : ''} vGN = normalize(normalMatrix * normalize(gn)); vGV = -mvPosition.xyz;`);
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying vec3 vGN; varying vec3 vGV;')
      .replace('#include <opaque_fragment>', `{ vec3 N = normalize(vGN), V = normalize(vGV); if (!gl_FrontFacing) N = -N;
        vec3 L = normalize(vec3(-0.35, 0.75, 0.55)), H = normalize(L + V); float nh = max(dot(N, H), 0.0), sp = pow(nh, 90.0);
        float nv = clamp(dot(N, V), 0.0, 1.0), fr = pow(1.0 - nv, 4.0); vec3 R = reflect(-V, N);
        vec3 env = mix(vec3(0.10, 0.16, 0.18), vec3(0.62, 0.80, 0.80), smoothstep(-0.3, 0.9, R.y));
        float box = smoothstep(0.80, 0.93, dot(R, normalize(vec3(0.45, 0.55, 0.70))));
        outgoingLight += vec3(1.0, 0.98, 0.94) * (smoothstep(0.35, 0.6, sp) * 0.17 + sp * 0.10) + vec3(0.55, 0.85, 0.85) * pow(nh, 7.0) * 0.02 + env * (0.015 + 0.14 * fr) + vec3(0.9, 1.0, 1.0) * box * 0.04; }
#include <opaque_fragment>`); };
  m.customProgramCacheKey = () => 'senseiGloss' + (front ? 'F' : 'S'); m.needsUpdate = true;
}
function glossSlab(mesh: THREE.Mesh) { const a = mesh.material as THREE.MeshBasicMaterial[]; gloss(a[0], true); gloss(a[1], false); gloss(a[2], false); }

/** Extrude a 2D shape with thin depth; front/back use banded texture mapped across the shape bbox. */
function slab(shape: THREE.Shape, t: THREE.Texture, depth: number, sideHex: string): THREE.Mesh {
  const geo = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: false, curveSegments: 24 });
  geo.computeBoundingBox();
  const bb = geo.boundingBox!;
  const pos = geo.attributes.position, uv = geo.attributes.uv;
  for (let i = 0; i < pos.count; i++) {
    uv.setXY(i, (pos.getX(i) - bb.min.x) / (bb.max.x - bb.min.x), (pos.getY(i) - bb.min.y) / (bb.max.y - bb.min.y));
  }
  // ExtrudeGeometry puts back lid then front lid in group 0 — split so only the FRONT lid carries the banded texture.
  const g0 = geo.groups.find(g => g.materialIndex === 0)!, g1 = geo.groups.find(g => g.materialIndex === 1)!;
  const half = g0.count / 2;
  geo.clearGroups();
  geo.addGroup(g0.start, half, 2); geo.addGroup(g0.start + half, half, 0); geo.addGroup(g1.start, g1.count, 1);
  return new THREE.Mesh(geo, [new THREE.MeshBasicMaterial({ map: t }), basic(sideHex), basic(sideHex)]);
}

function roundRect(x: number, y: number, w: number, h: number, r: [number, number, number, number]): THREE.Shape {
  const [tl, tr, br, bl] = r; const s = new THREE.Shape();
  s.moveTo(x + bl, y);
  s.lineTo(x + w - br, y); if (br) s.absarc(x + w - br, y + br, br, -Math.PI / 2, 0, false);
  s.lineTo(x + w, y + h - tr); if (tr) s.absarc(x + w - tr, y + h - tr, tr, 0, Math.PI / 2, false);
  s.lineTo(x + tl, y + h); if (tl) s.absarc(x + tl, y + h - tl, tl, Math.PI / 2, Math.PI, false);
  s.lineTo(x, y + bl); if (bl) s.absarc(x + bl, y + bl, bl, Math.PI, Math.PI * 1.5, false);
  return s;
}

/** Half-dome eye, 1 wide x 1 tall: semicircle top (r=.5) over a lower half with the OUTER bottom corner a quarter-circle. */
function eyeShape(side: 'L' | 'R'): THREE.Shape {
  const s = new THREE.Shape();
  if (side === 'L') {
    s.moveTo(1, 0); s.lineTo(1, 0.5);
    s.absarc(0.5, 0.5, 0.5, 0, Math.PI, false);   // dome over the top
    s.absarc(0.5, 0.5, 0.5, Math.PI, Math.PI * 1.5, false); // rounded bottom-left (outer)
    s.lineTo(1, 0);
  } else {
    s.moveTo(0, 0); s.lineTo(0, 0.5);
    s.absarc(0.5, 0.5, 0.5, Math.PI, 0, true);     // dome over the top
    s.absarc(0.5, 0.5, 0.5, 0, -Math.PI / 2, true); // rounded bottom-right (outer)
    s.lineTo(0, 0);
  }
  return s;
}

function mouthShape(): THREE.Shape {
  const s = new THREE.Shape();
  // Quadratic midpoints, not control points, set the silhouette.
  // Edge y=0.22; top mid=0.34 (cp 0.46); bottom mid=0.01 (cp -0.20) → center thickness 0.33 ≈ 0.3×maskH.
  s.moveTo(-1, 0.22); s.quadraticCurveTo(0, 0.46, 1, 0.22);
  s.quadraticCurveTo(0, -0.20, -1, 0.22);
  return s;
}


// ---------- M9: the armoured suit (body only; the head above is untouched) ----------
const PLATE = '#6e7484', PLATE_D = '#5c6170', UNDER = '#2a2c33', UNDER_L = '#383a42', HAND = '#7c828f', HAND_D = '#5a5e68', TOE = '#c7cbd2', SOLE = '#1f2026', EMBLEM = '#a3a7ae', GLOW = '#2d8b36';
/** shared suit uniforms: time and a glow boost (moving / dashing / decoding) driven by the game */
const TEAL = new THREE.Color('#5f9a9c');
export const SUIT = { uTime: { value: 0 }, uBoost: { value: 0 } };
/** colour + kind (0 under-suit, 1 plate, 2 glow line) + baked AO: top-lit gradient, darker towards each part's edges / underside */
function piece(geo: THREE.BufferGeometry, hex: string, kind: number): THREE.BufferGeometry {
  let g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  g.computeBoundingBox(); const bb = g.boundingBox!, pos = g.attributes.position, nor = g.attributes.normal, n = pos.count;
  const col = new Float32Array(n * 3), ak = new Float32Array(n * 2), base = new THREE.Color(hex), c = new THREE.Color();
  for (let i = 0; i < n; i++) { const t = (pos.getY(i) - bb.min.y) / Math.max(1e-6, bb.max.y - bb.min.y);
    const ny = nor.getY(i), edge = 1 - Math.abs(nor.getZ(i)) * 0.5 - Math.abs(nor.getX(i)) * 0.5;
    c.copy(base); if (kind === 1) { c.offsetHSL(0, 0.02, (t - 0.5) * 0.1); c.lerp(TEAL, 0.08 + 0.3 * t * t); } // cool slate (low) to teal (high) across each plate
    col[i * 3] = c.r; col[i * 3 + 1] = c.g; col[i * 3 + 2] = c.b;
    const ao = kind === 2 ? 1 : THREE.MathUtils.clamp(0.72 + 0.28 * t + 0.12 * ny - (kind === 1 ? 0.12 * Math.max(0, edge - 0.55) : 0), 0.55, 1.05);
    ak[i * 2] = kind; ak[i * 2 + 1] = ao; }
  g.setAttribute('color', new THREE.BufferAttribute(col, 3)); g.setAttribute('aK', new THREE.BufferAttribute(ak, 2)); return g;
}
/** bow a plate round the body (z falls off with x²) */
function curve(g: THREE.BufferGeometry, k: number) { const p = g.attributes.position; for (let i = 0; i < p.count; i++) { const x = p.getX(i); p.setZ(i, p.getZ(i) - k * x * x); } g.computeVertexNormals(); return g; }
let suitMat: THREE.ShaderMaterial | null = null;
/** multi-band toon with tinted shadows, a glossy plate highlight, a matte under-suit, baked AO, a soft coloured rim and
 *  breathing jade glow lines. Lit from a fixed camera-relative key light, so Sensei reads the same on every world
 *  (no scene lights, no bloom dependency; one program for every part). */
export function suitMaterial(): THREE.ShaderMaterial {
  if (suitMat) return suitMat;
  suitMat = new THREE.ShaderMaterial({ vertexColors: true, toneMapped: false,
    uniforms: { uTime: SUIT.uTime, uBoost: SUIT.uBoost, uRim: { value: new THREE.Color(0x8fe6c0) } },
    vertexShader: `attribute vec2 aK; varying vec3 vC; varying vec2 vK; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vC = color; vK = aK; vN = normalize(normalMatrix * normal); vec4 mv = modelViewMatrix * vec4(position, 1.0); vV = -mv.xyz; vY = position.y; gl_Position = projectionMatrix * mv; }`,
    fragmentShader: `uniform float uTime, uBoost; uniform vec3 uRim; varying vec3 vC; varying vec2 vK; varying vec3 vN; varying vec3 vV; varying float vY;
      void main(){ vec3 N = normalize(vN), V = normalize(vV); float kind = vK.x, ao = vK.y;
        if (kind > 1.5) { float br = 0.55 + 0.45 * sin(uTime * 2.1 + vY * 1.3); float k = clamp(0.45 + 0.4 * br + 0.6 * uBoost, 0.0, 1.6);
          vec3 g = mix(vec3(0.176, 0.545, 0.212), vec3(0.42, 0.95, 0.62), clamp(k - 0.35, 0.0, 1.0)); gl_FragColor = vec4(g * (0.8 + 0.5 * k), 1.0);
          #include <colorspace_fragment>
          return; }
        vec3 L = normalize(vec3(-0.35, 0.75, 0.55)); float d = dot(N, L);
        float band = mix(0.5, 0.78, smoothstep(-0.12, -0.02, d)); band = mix(band, 1.0, smoothstep(0.42, 0.52, d)); // three bands
        vec3 shadow = mix(vec3(0.42, 0.45, 0.66), vec3(1.0), band); // tinted (cool violet) shadows
        vec3 col = vC * shadow * ao;
        if (kind > 0.5) { vec3 H = normalize(L + V); float sp = pow(max(dot(N, H), 0.0), 42.0); vec3 R = reflect(-V, N); vec3 skyEnv = mix(vec3(0.08, 0.14, 0.20), vec3(0.58, 0.88, 0.86), smoothstep(-0.3, 0.9, R.y)); col += vec3(1.0, 0.99, 0.95) * (smoothstep(0.42, 0.62, sp) * 0.34 + sp * 0.18) + vec3(0.55, 0.92, 0.88) * pow(max(dot(N, H), 0.0), 6.0) * 0.10 + skyEnv * (0.04 + 0.16 * pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 3.0)); }
        else col *= 0.92; // matte under-suit
        float fr = pow(1.0 - clamp(dot(N, V), 0.0, 1.0), 2.6); col += uRim * fr * (kind > 0.5 ? 0.44 : 0.24) * (0.9 + 0.35 * uBoost);
        gl_FragColor = vec4(col, 1.0);
        #include <colorspace_fragment>
      }` });
  return suitMat;
}
function suitMesh(parts: THREE.BufferGeometry[], name: string) { const g = mergeGeometries(parts)!; parts.forEach(p => p.dispose()); const m = new THREE.Mesh(g, suitMaterial()); m.name = 'suit-' + name; return m; }

export interface SenseiRig {
  root: THREE.Group; body: THREE.Group; head: THREE.Group;
  armL: THREE.Group; armR: THREE.Group; legL: THREE.Group; legR: THREE.Group;
}

export function buildSensei(): SenseiRig {
  const root = new THREE.Group(); const body = new THREE.Group(); root.add(body);
  const L = LAYOUT, D = 0.5;

  // ---------- HEAD ----------
  const neck = new THREE.Group(); neck.position.y = -HEAD_DROP; body.add(neck);
  const head = new THREE.Group(); head.position.z = -0.25; neck.add(head);
  const mouthTop = L.mouthBottom + L.mouthH;
  const maskY = mouthTop - 0.0 + L.gap - 0.0; // placeholder, set below
  const maskBottom = L.mouthBottom + 0.34 + L.gap; // mouth top at centre ≈ +0.34; gap ≈ 12.7% of maskH
  const eyeBottom = maskBottom + L.maskH;
  void maskY;

  const eyeTex = tex([['#777b7c', '#777b7c'], ['#d4d4d4', '#111113']]); // upper half gray; lower-left light; lower-right dark
  const eyeSide = '#4d5051';
  const eL = slab(eyeShape('L'), eyeTex, D, eyeSide); eL.position.set(-1, eyeBottom, 0);
  const eR = slab(eyeShape('R'), eyeTex, D, eyeSide); eR.position.set(0, eyeBottom, 0);
  glossSlab(eL); glossSlab(eR); head.add(eL, eR);

  const maskTex = tex([['#333333', '#444348', '#444348', '#333333']]);
  const mask = slab(roundRect(-1, 0, 2, L.maskH, [0.12, 0.12, 0.55, 0.55]), maskTex, D, '#26262a');
  mask.position.set(0, maskBottom, 0); glossSlab(mask); head.add(mask);

  const mouthTex = tex([['#545456', '#3a3c39', '#b4b4b4', '#abacb4']]);
  const mouth = slab(mouthShape(), mouthTex, D * 0.8, '#2c2c2e');
  mouth.position.set(0, L.mouthBottom, D * 0.1); glossSlab(mouth); head.add(mouth);

  // ---------- BODY (M9: a sleek armoured suit) ----------
  // One merged mesh per moving part (torso, each arm, each leg): rounded slate plates over a matte under-suit, thin
  // dark seams with baked AO, and jade glow lines that breathe (suitMat). Pivots and proportions are as before.
  const T: THREE.BufferGeometry[] = [];
  const core = new RoundedBoxGeometry(1.62, 1.86, 1.06, 5, 0.5); // pear taper as before
  { const q = core.attributes.position; for (let i = 0; i < q.count; i++) { const k = 1 - 0.07 * Math.max(0, q.getY(i)) / 0.93; q.setX(i, q.getX(i) * k); q.setZ(i, q.getZ(i) * (0.5 + 0.5 * k)); } core.computeVertexNormals(); }
  T.push(piece(core.translate(0, 2.35, 0), UNDER, 0));
  // chest + back plates (curved round the body), two abdomen bands, collar ring, belt and hip plates
  T.push(piece(new RoundedBoxGeometry(1.5, 0.92, 0.26, 4, 0.12).translate(0, 2.8, 0.47), PLATE, 1), piece(new RoundedBoxGeometry(1.44, 1.0, 0.24, 4, 0.11).rotateY(Math.PI).translate(0, 2.72, -0.45), PLATE_D, 1));
  for (const [y, w] of [[2.13, 1.22], [1.88, 1.12]] as [number, number][]) T.push(piece(new RoundedBoxGeometry(w, 0.2, 0.2, 3, 0.08).translate(0, y, 0.5), PLATE_D, 1));
  T.push(piece(new THREE.TorusGeometry(0.62, 0.1, 8, 28).rotateX(Math.PI / 2).scale(1.22, 0.9, 0.86).translate(0, 3.3, 0), PLATE, 1));
  T.push(piece(new THREE.CylinderGeometry(0.87, 0.87, 0.16, 28, 1, true).scale(1, 1, 0.69).translate(0, 1.52, 0), UNDER_L, 0));
  for (const sx of [-1, 1]) T.push(piece(new RoundedBoxGeometry(0.5, 0.42, 0.18, 3, 0.08).rotateY(sx * 1.2).rotateZ(sx * 0.12).translate(sx * 0.7, 1.4, 0.18), PLATE_D, 1));
  T.push(piece(new RoundedBoxGeometry(0.52, 0.34, 0.12, 3, 0.05).translate(0, 1.45, 0.6), PLATE, 1)); // belt buckle plate
  // glow lines along the seams: chest/abdomen seam, the collar and the belt, a spine line down the back
  T.push(piece(new THREE.BoxGeometry(1.3, 0.04, 0.04).translate(0, 2.31, 0.6), GLOW, 2), piece(new THREE.TorusGeometry(0.86, 0.022, 4, 40).rotateX(Math.PI / 2).scale(1, 1, 0.7).translate(0, 1.61, 0), GLOW, 2));
  T.push(piece(new THREE.TorusGeometry(0.8, 0.02, 4, 36).rotateX(Math.PI / 2).scale(1.05, 1, 0.75).translate(0, 3.14, 0), GLOW, 2), piece(new THREE.BoxGeometry(0.04, 0.8, 0.04).translate(0, 2.7, -0.585), GLOW, 2));
  // neck + gorget: a dark neck column rising into the head, a tilted armoured gorget (higher at the back) with a jade
  // trim, and a raised back plate, so the head reads as attached from every side (all body-side; the head is untouched)
  T.push(piece(new THREE.CylinderGeometry(0.4, 0.46, 0.8, 20).scale(1, 1, 0.55).translate(0, 3.7, -0.05), PLATE_D, 1));
  // M9i: a wide rounded collar plate behind the face, so from the front no background shows between the mouth and the gorget
  T.push(piece(new RoundedBoxGeometry(1.8, 0.62, 0.12, 3, 0.2).translate(0, 3.69, -0.32), PLATE_D, 1));
  T.push(piece(new THREE.BoxGeometry(1.7, 0.03, 0.03).translate(0, 3.5, -0.25), GLOW, 2));
  { const prof = [[0.76, 0], [0.74, 0.1], [0.66, 0.24], [0.58, 0.36], [0.555, 0.4], [0.5, 0.38], [0.6, 0.02]].map(([r, y]) => new THREE.Vector2(r, y));
    T.push(piece(new THREE.LatheGeometry(prof, 28).scale(1, 1, 0.72).rotateX(0.16).translate(0, 3.24, -0.02), PLATE, 1));
    T.push(piece(new THREE.TorusGeometry(0.545, 0.024, 4, 36).rotateX(Math.PI / 2).scale(1, 1, 0.72).translate(0, 0.395, 0).rotateX(0.16).translate(0, 3.24, -0.02), GLOW, 2)); }
  T.push(piece(new THREE.CylinderGeometry(0.47, 0.5, 0.5, 18, 1, false, Math.PI - 1.15, 2.3).scale(1, 1, 0.62).translate(0, 3.78, -0.06), PLATE_D, 1));
  T.push(piece(new THREE.TorusGeometry(0.47, 0.018, 4, 18, 2.3).rotateX(Math.PI / 2).rotateY(Math.PI / 2 - 1.15 + Math.PI).scale(1, 1, 0.62).translate(0, 4.03, -0.06), GLOW, 2));
  // emblem (#939393): slanted block, triangle, circle, half-pill on the upper-right chest plate, inlaid
  { const add = (sh: THREE.Shape, x: number, y: number) => T.push(piece(new THREE.ShapeGeometry(sh, 6).translate(x, y, 0).scale(0.72, 0.72, 1).translate(0.4, 2.8, 0.612), EMBLEM, 1));
    const par = new THREE.Shape(); par.moveTo(0, 0); par.lineTo(0.34, 0); par.lineTo(0.46, 0.18); par.lineTo(0.12, 0.18); add(par, -0.35, 0.18);
    const tri = new THREE.Shape(); tri.moveTo(0, 0); tri.lineTo(0.3, 0); tri.lineTo(0.15, 0.26); add(tri, 0.12, 0.12);
    const circ = new THREE.Shape(); circ.absarc(0, 0, 0.11, 0, Math.PI * 2, false); add(circ, -0.2, -0.08);
    const pill = new THREE.Shape(); pill.moveTo(-0.2, 0); pill.lineTo(0.2, 0); pill.absarc(0, 0, 0.2, 0, Math.PI, false); add(pill, 0.2, -0.22); }
  body.add(suitMesh(T, 'torso'));

  // ---------- ARMS (slim; small soft shoulder plates, forearm guards, gauntlets) ----------
  const mkArm = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.98, 3.0, 0); body.add(g); const A: THREE.BufferGeometry[] = [];
    A.push(piece(new THREE.SphereGeometry(0.31, 16, 12).scale(0.95, 0.78, 0.95).translate(-sx * 0.03, 0.02, 0), PLATE, 1)); // soft, small shoulder cap
    A.push(piece(new THREE.CapsuleGeometry(0.2, 0.4, 4, 14).translate(0, -0.42, 0), UNDER, 0), piece(new THREE.SphereGeometry(0.19, 12, 8).translate(0, -0.72, 0), UNDER_L, 0));
    A.push(piece(new THREE.CapsuleGeometry(0.225, 0.3, 4, 14).translate(0, -0.98, 0), PLATE, 1)); // forearm guard
    A.push(piece(new THREE.BoxGeometry(0.03, 0.34, 0.03).translate(sx * 0.226, -0.98, 0), GLOW, 2), piece(new THREE.CylinderGeometry(0.25, 0.25, 0.16, 16).translate(0, -1.22, 0), UNDER_L, 0));
    A.push(piece(new THREE.TorusGeometry(0.255, 0.02, 4, 24).rotateX(Math.PI / 2).translate(0, -1.14, 0), GLOW, 2));
    A.push(piece(new RoundedBoxGeometry(0.5, 0.34, 0.42, 3, 0.13).translate(0, -1.42, 0), HAND, 1));
    for (let i = 0; i < 4; i++) A.push(piece(new RoundedBoxGeometry(0.11, 0.3, 0.12, 2, 0.045).translate(-0.195 + i * 0.13, -1.67, 0), HAND_D, 0));
    A.push(piece(new RoundedBoxGeometry(0.11, 0.22, 0.12, 2, 0.045).rotateX(-0.5).translate(sx * -0.2, -1.5, 0.17), HAND_D, 0));
    g.add(suitMesh(A, 'arm')); return g;
  };
  const armL = mkArm(-1), armR = mkArm(1);

  // ---------- LEGS + BOOTS (short legs; shin plates, rounded armoured boots) ----------
  const mkLeg = (sx: number) => {
    const g = new THREE.Group(); g.position.set(sx * 0.45, 1.45, 0); body.add(g); const B: THREE.BufferGeometry[] = [];
    B.push(piece(new RoundedBoxGeometry(0.52, 0.72, 0.58, 3, 0.2).translate(0, -0.32, 0), UNDER, 0));
    B.push(piece(new RoundedBoxGeometry(0.46, 0.5, 0.14, 3, 0.06).translate(0, -0.42, 0.3), PLATE_D, 1)); // shin guard
    B.push(piece(new RoundedBoxGeometry(0.78, 0.6, 1.1, 4, 0.27).translate(0, -1.07, 0.15), PLATE, 1));
    B.push(piece(new THREE.SphereGeometry(0.42, 18, 12).scale(0.9, 0.82, 0.9).translate(0, -1.16, 0.62), TOE, 1));
    B.push(piece(new RoundedBoxGeometry(0.82, 0.1, 1.16, 2, 0.04).translate(0, -1.36, 0.17), SOLE, 0));
    B.push(piece(new THREE.TorusGeometry(0.4, 0.022, 4, 32).rotateX(Math.PI / 2).scale(1, 1, 1.38).translate(0, -0.8, 0.13), GLOW, 2));
    B.push(piece(new THREE.TorusGeometry(0.16, 0.045, 8, 18).rotateY(Math.PI / 2).translate(-sx * 0.4, -1.02, -0.1), TOE, 1)); // inner ring
    g.add(suitMesh(B, 'leg')); return g;
  };
  const legL = mkLeg(-1), legR = mkLeg(1);

  // soles reach y = 1.45 - 1.36 - 0.05 = 0.04; body.position.y = -0.05 puts the feet on the ground
  root.userData.footOffset = 0;
  body.position.y = -0.05;
  return { root, body, head, armL, armR, legL, legR };
}
