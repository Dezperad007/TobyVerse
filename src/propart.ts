// M8 Phase C3: modelled props. Each prop is one vertex-coloured toon body (one draw call) plus its lamp mesh(es),
// which stay direct children so lightProp / openChest still find them by material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './gfx';
import { lite, flame, flameMesh, sparks, sparkPoints, curvedBeam, rope, shide } from './structart';
import { lilyPad, lotusPetal, curvedBlade, naturalRock, mossCushion, pebbleSkirt, fGrad } from './floraart';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
const rbox = (x: number, y: number, z: number, r = 0.04) => new RoundedBoxGeometry(x, y, z, 2, r);
const C = new THREE.Color(), V2 = THREE.Vector2;
/** strip to position+normal, paint one colour */
export function part(geo: THREE.BufferGeometry, hex: number): THREE.BufferGeometry {
  const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k);
  if (!g.attributes.normal) g.computeVertexNormals();
  C.setHex(hex); const n = g.attributes.position.count, a = new Float32Array(n * 3); for (let i = 0; i < n; i++) { a[i * 3] = C.r; a[i * 3 + 1] = C.g; a[i * 3 + 2] = C.b; }
  g.setAttribute('color', new THREE.BufferAttribute(a, 3)); return g;
}
const bare = (geo: THREE.BufferGeometry) => { const g = geo.index ? geo.toNonIndexed() : geo; for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal') g.deleteAttribute(k); return g; };
const body = (parts: THREE.BufferGeometry[], flat = true) => new THREE.Mesh(mergeGeometries(parts), toon(0xffffff, flat, { vertexColors: true }));
const lampMesh = (parts: THREE.BufferGeometry[], lamp: THREE.Material) => new THREE.Mesh(mergeGeometries(parts.map(bare)), lamp);
const cyl = (rt: number, rb: number, h: number, s = 10, open = false) => new THREE.CylinderGeometry(rt, rb, h, s, 1, open);
const box = (x: number, y: number, z: number) => new THREE.BoxGeometry(x, y, z);
const cone = (r: number, h: number, s = 6) => new THREE.ConeGeometry(r, h, s);
/** NB40: paint a gradient (lo at y0 -> hi at y1) with a soft AO darkening on downward faces */
const gpaint = (geo: THREE.BufferGeometry, lo: number, hi: number, y0: number, y1: number, ao = 0.25) => { const g = part(geo, lo), q = g.attributes.position, nn = g.attributes.normal, c = g.attributes.color, a = new THREE.Color(lo), b = new THREE.Color(hi), t = new THREE.Color();
  for (let i = 0; i < q.count; i++) { const f = Math.min(1, Math.max(0, (q.getY(i) - y0) / (y1 - y0))); t.copy(a).lerp(b, f); const k = 1 - ao * (0.5 - 0.5 * nn.getY(i)); c.setXYZ(i, t.r * k, t.g * k, t.b * k); } return g; };
const lathe = (pts: [number, number][], s = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), s);
/** NB40: flames + sparks that wake with the prop (lightProp shows propFlame / propSparks) */
const propFire = (g: THREE.Group, F: THREE.BufferGeometry[], S: (THREE.BufferGeometry | null)[]) => { const f = flameMesh(F, 'propFlame'); if (f) { f.visible = false; g.add(f); } const s = sparkPoints(S, 'propSparks'); if (s) { s.visible = false; g.add(s); } };
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.6 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); return g; };

export function buildRichProp(kind: string, g: THREE.Group, lamp: THREE.MeshBasicMaterial): boolean {
  const P: THREE.BufferGeometry[] = [];
  if (kind === 'chest') { /* the Jade Chest: jade body on bronze feet, gold corner bands and a lock plate; the jade lid is the lamp (it lifts open) */
    P.push(part(box(2.2, 1.1, 1.4).translate(0, 0.7, 0), 0x2f6b4a), part(box(2.36, 0.16, 1.56).translate(0, 0.2, 0), 0x8a6a2e));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P.push(part(box(0.16, 1.16, 0.16).translate(sx * 1.1, 0.7, sz * 0.7), 0xd8b04a)); P.push(part(cyl(0.16, 0.2, 0.2, 6).translate(sx * 1.0, 0.1, sz * 0.6), 0x6a4a1e)); }
    P.push(part(box(2.24, 0.1, 1.44).translate(0, 0.95, 0), 0xd8b04a), part(box(0.42, 0.5, 0.08).translate(0, 0.85, 0.72), 0xd8b04a), part(cyl(0.08, 0.08, 0.06, 8).rotateX(Math.PI / 2).translate(0, 0.8, 0.77), 0x2a1a0a));
    for (const sx of [-0.6, 0.6]) {
      P.push(part(new THREE.TorusGeometry(0.18, 0.04, 5, 14).translate(sx, 0.7, 0.71), 0x9ae0b8));
      P.push(part(box(0.46, 0.46, 0.06).translate(sx, 0.7, 0.7), 0x22563a));
    }
    for (const sx of [-1.14, 1.14]) P.push(part(new THREE.TorusGeometry(0.16, 0.035, 5, 12).rotateY(Math.PI / 2).translate(sx, 0.74, 0), 0xd8b04a));
    g.add(body(P));
    const lid = lampMesh([
      box(2.3, 0.22, 1.5),
      box(2.1, 0.16, 1.24).translate(0, 0.17, 0),
      box(1.75, 0.1, 0.92).translate(0, 0.28, 0),
      box(0.36, 0.24, 0.09).translate(0, -0.12, 0.77),
      box(2.38, 0.06, 1.58).translate(0, -0.08, 0),
    ], lamp); lid.position.y = 1.3; g.add(lid);
    return true;
  }
  if (kind === 'lotus') { /* NB41 the Great Lotus: notched upturned-lip veined pad, sculpted stem, layered cupped pink petals & closed bud of curved lamp petals */
    const lo = lite();
    P.push(lilyPad(2.22, 0.18, 0.25, { lip: 0.04, veins: lo ? 8 : 13, segs: lo ? 16 : 26 }).translate(0, 0.04, 0));
    P.push(fGrad(cyl(0.12, 0.17, 0.62, lo ? 7 : 10).translate(0, 0.31, 0), 0x265c32, 0x58a850, 0, 0.62, 0.2));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4;
      P.push(lotusPetal(1.05, 0.56, 0.16, -0.45, 0xd86ca8, 0xffedf5, lo ? 3 : 4).translate(0, 0.45, 0.32).rotateY(a)); }
    if (!lo) for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4 + Math.PI / 8;
      P.push(lotusPetal(0.82, 0.44, 0.13, -0.82, 0xe886bc, 0xfff4f8, 3).translate(0, 0.52, 0.22).rotateY(a)); }
    g.add(body(P, false));
    const pet: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 6; k++) pet.push(lotusPetal(1.15, 0.52, 0.16, -1.25, 0xffffff, 0xffffff, lo ? 3 : 4).translate(0, -0.35, 0.24).rotateY(k * Math.PI / 3));
    pet.push(new THREE.SphereGeometry(0.38, 10, 8).scale(1, 1.35, 1));
    const bud = lampMesh(pet, lamp); bud.position.y = 1.15; g.add(bud); return true;
  }
  if (kind === 'sundial') { /* stepped stone dial, twelve bronze hour marks, a triangular bronze gnomon; the rim is the lamp */
    P.push(part(cyl(2.35, 2.5, 0.18, 24).translate(0, 0.09, 0), 0x8f7a5a), part(cyl(2.05, 2.2, 0.22, 24).translate(0, 0.29, 0), 0xc8b088), part(cyl(1.6, 1.6, 0.03, 24).translate(0, 0.415, 0), 0xb8a078));
    for (let k = 0; k < 12; k++) P.push(part(box(0.08, 0.04, k % 3 ? 0.3 : 0.5).translate(0, 0.42, 1.65).rotateY(k * Math.PI / 6), 0x6a4a22));
    { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.5, 0); s.lineTo(0, 1.9); s.lineTo(0, 0); const gn = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); gn.translate(-0.75, 0.4, -0.06); P.push(part(gn, 0x9a6a2a)); }
    P.push(part(cyl(0.18, 0.22, 0.12, 10).translate(-0.75, 0.47, 0), 0x6a4a22));
    g.add(body(P)); const rim = lampMesh([new THREE.TorusGeometry(2.02, 0.08, 6, 40)], lamp); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; g.add(rim); return true;
  }
  if (kind === 'bell') { /* NB40 a shrine bell pavilion: stone footings, round vermilion posts with black nemaki, a tie beam with wedges, an upturned gabled roof of ribbed tiles with a ridge and end tiles, gable boards, a shimenawa rope with shide, a lathe-turned bronze bell and a hanging striker; the lip is the lamp */
    const lo = lite(), ver = 0x9a3a2a, verD = 0x6a2418, verL = 0xb85a3a, tile = 0x2e3440, tileL = 0x4a5262, blk = 0x1b1719, gold = 0xd8b04a;
    for (const sx of [-1, 1]) { P.push(part(box(0.42, 0.24, 0.42).translate(sx * 0.95, 0.12, 0), 0x6a6a70)); /* footings (unchanged base) */
      P.push(gpaint(cyl(0.1, 0.12, 2.5, lo ? 8 : 14).translate(sx * 0.95, 1.49, 0), verD, verL, 0.24, 2.74), part(cyl(0.135, 0.135, 0.3, lo ? 8 : 14).translate(sx * 0.95, 0.4, 0), blk));
      if (!lo) P.push(part(box(0.05, 0.22, 0.1).translate(sx * 1.16, 2.25, 0), 0x3a2418)); }
    P.push(gpaint(box(2.36, 0.12, 0.12).translate(0, 2.25, 0), verD, verL, 2.19, 2.31), gpaint(box(2.4, 0.18, 0.3).translate(0, 2.6, 0), verD, verL, 2.5, 2.7));
    for (const sz of [-1, 1]) { const T = new THREE.Matrix4().makeRotationX(sz * 0.46).setPosition(0, 2.98, sz * 0.34);
      P.push(gpaint(curvedBeam(3.1, 0.07, 0.84, 0.18, lo ? 8 : 16).applyMatrix4(T), tile, tileL, 2.7, 3.3));
      if (!lo) for (let i = 0; i < 11; i++) P.push(part(cyl(0.028, 0.028, 0.82, 5).rotateX(Math.PI / 2).translate(-1.3 + i * 0.26, 0.05 + 0.18 * Math.pow(Math.abs(-1.3 + i * 0.26) / 1.55, 2.2), 0).applyMatrix4(T), tileL)); }
    P.push(part(curvedBeam(3.2, 0.14, 0.18, 0.12, lo ? 8 : 16).translate(0, 3.17, 0), blk));
    for (const sx of [-1, 1]) { P.push(part(box(0.12, 0.26, 0.2).translate(sx * 1.62, 3.36, 0), blk)); if (!lo) P.push(part(cyl(0.05, 0.05, 0.02, 10).rotateZ(Math.PI / 2).translate(sx * 1.69, 3.38, 0), gold));
      const sh = new THREE.Shape(); sh.moveTo(-0.62, 0); sh.lineTo(0.62, 0); sh.lineTo(0, 0.34); sh.lineTo(-0.62, 0); P.push(part(new THREE.ExtrudeGeometry(sh, { depth: 0.04, bevelEnabled: false }).rotateY(Math.PI / 2).translate(sx * 1.12, 2.7, 0), verD)); }
    const ra = new THREE.Vector3(-0.95, 2.46, 0.17), rb = new THREE.Vector3(0.95, 2.46, 0.17);
    for (const g of (lo ? [new THREE.TubeGeometry(new THREE.CatmullRomCurve3([ra, new THREE.Vector3(0, 2.3, 0.19), rb]), 10, 0.045, 5)] : rope(ra, rb, 0.16, 0.05))) P.push(part(g, 0xd8c890));
    for (const x of lo ? [-0.45, 0.45] : [-0.6, 0, 0.6]) for (const g of shide(new THREE.Vector3(x, 2.46 - 0.16 * 4 * ((x + 0.95) / 1.9) * (1 - (x + 0.95) / 1.9) - 0.02, 0.2), 1.1)) P.push(part(g, 0xf6f4ec));
    P.push(part(lathe([[0.001, 0.48], [0.18, 0.47], [0.3, 0.38], [0.36, 0.1], [0.44, -0.25], [0.6, -0.42], [0.58, -0.45]], lo ? 18 : 30).translate(0, 1.95, 0), 0xb08a3a));
    for (let k = 0; k < 4; k++) P.push(part(new THREE.TorusGeometry(0.39 + k * 0.02, 0.02, 4, lo ? 18 : 28).rotateX(Math.PI / 2).translate(0, 2.1 - k * 0.15, 0), 0x8a6a2a));
    if (!lo) for (let k = 0; k < 12; k++) P.push(part(new THREE.SphereGeometry(0.03, 5, 3).translate(0, 2.3, 0.315).rotateY(k * Math.PI / 6), 0x8a6a2a)); /* nipple bosses */
    P.push(part(box(0.1, 0.14, 0.1).translate(0, 2.47, 0), 0x6a4a1e), part(cyl(0.025, 0.025, 0.2, 4).translate(0, 2.42, 0), 0x2a2a2a));
    P.push(part(cyl(0.09, 0.09, 1.2, 8).rotateZ(Math.PI / 2).translate(0.2, 2.1, 0.75), 0x8a6a4a), part(cyl(0.01, 0.01, 0.5, 3).translate(-0.2, 2.35, 0.75), 0x2a2a2a), part(cyl(0.01, 0.01, 0.5, 3).translate(0.6, 2.35, 0.75), 0x2a2a2a));
    g.add(body(P)); const lip = lampMesh([new THREE.TorusGeometry(0.6, 0.06, 6, 22)], lamp); lip.rotation.x = Math.PI / 2; lip.position.y = 1.5; g.add(lip); return true;
  }
  if (kind === 'anvil') { /* a real anvil on a banded oak stump, with a hammer leaning on it; the face is the lamp */
    P.push(part(cyl(0.55, 0.62, 0.75, 10).translate(0, 0.375, 0), 0x6a4a2e)); for (const y of [0.15, 0.6]) P.push(part(new THREE.TorusGeometry(0.6, 0.035, 4, 16).rotateX(Math.PI / 2).translate(0, y, 0), 0x3a3a3a));
    P.push(part(cyl(0.38, 0.55, 0.16, 4).rotateY(Math.PI / 4).scale(1.4, 1, 0.8).translate(0, 0.83, 0), 0x3a3638), part(box(0.55, 0.26, 0.38).translate(0, 1.0, 0), 0x3a3638));
    P.push(part(new THREE.ConeGeometry(0.17, 0.75, 8).rotateZ(Math.PI / 2).scale(1, 1, 1.3).translate(1.18, 1.12, 0), 0x4a4448), part(box(0.3, 0.2, 0.42).translate(-0.98, 1.12, 0), 0x4a4448));
    P.push(part(cyl(0.04, 0.05, 0.9, 6).rotateZ(-0.5).translate(0.62, 0.45, 0.5), 0x8a6a4a), part(box(0.16, 0.16, 0.36).translate(0.84, 0.88, 0.5), 0x2a2a2e));
    g.add(body(P)); const face = lampMesh([box(1.7, 0.16, 0.6)], lamp); face.position.y = 1.18; g.add(face); return true;
  }
  if (kind === 'altar') { /* an ash altar: stepped basalt pedestal, an ash bowl with four horns; the ingot is the lamp */
    P.push(part(cyl(1.0, 1.1, 0.25, 8).translate(0, 0.125, 0), 0x3a3634), part(cyl(0.62, 0.8, 0.75, 8).translate(0, 0.62, 0), 0x4a4440), part(lathe([[0.2, 0], [0.8, 0.06], [0.95, 0.28], [0.85, 0.3], [0.6, 0.12], [0.001, 0.1]], 12).translate(0, 1.0, 0), 0x2e2a28));
    P.push(part(cyl(0.7, 0.7, 0.04, 12).translate(0, 1.16, 0), 0x8a8480)); for (let k = 0; k < 4; k++) P.push(part(new THREE.ConeGeometry(0.1, 0.45, 5).translate(0.85, 1.42, 0).rotateY(k * Math.PI / 2 + Math.PI / 4), 0x5a5050));
    { const lo = lite(); P.push(part(new THREE.TorusGeometry(0.98, 0.035, 4, lo ? 16 : 32).rotateX(Math.PI / 2).translate(0, 0.25, 0), 0x8a6a3a), part(new THREE.TorusGeometry(0.66, 0.03, 4, lo ? 16 : 28).rotateX(Math.PI / 2).translate(0, 0.98, 0), 0xb8904a));
      if (!lo) { for (let k = 0; k < 8; k++) P.push(part(box(0.3, 0.42, 0.03).translate(0, 0.62, 0.725).rotateX(-0.16).rotateY(k * Math.PI / 4 + Math.PI / 8), 0x2e2a28));
        for (let k = 0; k < 4; k++) P.push(part(new THREE.SphereGeometry(0.05, 6, 4).translate(0.85, 1.66, 0).rotateY(k * Math.PI / 2 + Math.PI / 4), 0xd8b04a));
        for (let k = 0; k < 6; k++) P.push(part(rock(0.07, k).translate(Math.cos(k * 1.1) * 0.4, 1.18, Math.sin(k * 1.1) * 0.4), 0x3a3230)); } }
    g.add(body(P)); propFire(g, [...flame(0, 1.38, 0, 0.7, 0.55, 1.3), ...flame(0.18, 1.3, 0.1, 0.45, 0.35, 2.1)], [sparks(0, 1.45, 0, 1.8, 10, 3)]); const ingot = lampMesh([new THREE.CylinderGeometry(0.22, 0.3, 0.2, 4).rotateY(Math.PI / 4).scale(1.6, 1, 0.8)], lamp); ingot.position.y = 1.3; g.add(ingot); return true;
  }
  if (kind === 'erastone') { /* stepped hexagonal plinth, a triangular era prism (the lamp) clasped by three bronze bands with era pips */
    P.push(part(cyl(0.9, 1.0, 0.2, 6).translate(0, 0.1, 0), 0x4a5060), part(cyl(0.65, 0.8, 0.35, 6).translate(0, 0.37, 0), 0x5a6070));
    for (const y of [0.75, 1.65]) P.push(part(cyl(0.7, 0.7, 0.1, 3).translate(0, y, 0), 0xb08a4a));
    if (!lite()) { P.push(part(new THREE.TorusGeometry(0.86, 0.03, 4, 6).rotateX(Math.PI / 2).rotateY(Math.PI / 6).translate(0, 0.2, 0), 0xb08a4a)); for (let k = 0; k < 6; k++) P.push(part(new THREE.SphereGeometry(0.11, 6, 4).scale(1, 0.4, 0.7).translate(0, 0.56, 0.66).rotateY(k * Math.PI / 3 + Math.PI / 6), 0x6a7080)); }
    for (let k = 0; k < 3; k++) P.push(part(new THREE.SphereGeometry(0.07, 6, 4).translate(0, 1.82, 0.36).rotateY(k * 2.094), [0xffb070, 0x9ad8ff, 0xc8a0ff][k]));
    g.add(body(P)); const tri = lampMesh([new THREE.CylinderGeometry(0.55, 0.62, 1.3, 3), new THREE.ConeGeometry(0.55, 0.3, 3).translate(0, 0.8, 0)], lamp); tri.position.y = 1.2; g.add(tri); return true;
  }
  if (kind === 'star') { /* a fluted pedestal with three claws holding a stellated star stone (the lamp) */
    P.push(part(cyl(0.6, 0.7, 0.18, 8).translate(0, 0.09, 0), 0x2a1e3a), part(cyl(0.28, 0.4, 0.8, 8).translate(0, 0.58, 0), 0x3a2a4a), part(cyl(0.5, 0.32, 0.14, 8).translate(0, 1.04, 0), 0x4a3a5a));
    for (let k = 0; k < 3; k++) P.push(part(new THREE.ConeGeometry(0.07, 0.6, 4).rotateZ(0.5).translate(0.32, 1.32, 0).rotateY(k * 2.094), 0xc8b070));
    if (!lite()) { for (const [y, r] of [[0.2, 0.62], [0.98, 0.31]]) P.push(part(new THREE.TorusGeometry(r, 0.03, 4, 24).rotateX(Math.PI / 2).translate(0, y, 0), 0xc8b070)); for (let k = 0; k < 8; k++) P.push(part(box(0.04, 0.6, 0.04).translate(0, 0.58, 0.34).rotateX(0.15).rotateY(k * Math.PI / 4), 0x4a3a5a)); for (let k = 0; k < 3; k++) P.push(part(new THREE.SphereGeometry(0.05, 6, 4).translate(0.52, 1.58, 0).rotateY(k * 2.094), 0xfff0c8)); }
    g.add(body(P)); const st = lampMesh([new THREE.OctahedronGeometry(0.5, 0), new THREE.OctahedronGeometry(0.42, 0).rotateY(Math.PI / 4).rotateX(Math.PI / 4)], lamp); st.position.y = 1.55; g.add(st); return true;
  }
  if (kind === 'sign') { /* a Sign Fragment: a broken leaning slab with a chipped crown and rubble; the glyph is a carved spiral (the lamp) */
    const slab = new THREE.Mesh(mergeGeometries([part(box(1.3, 1.7, 0.3).translate(0, 0.95, 0), 0x5a5f6e), part(box(0.7, 0.35, 0.3).rotateZ(0.35).translate(-0.25, 1.85, 0), 0x5a5f6e), part(box(0.5, 0.22, 0.3).rotateZ(-0.5).translate(0.4, 1.8, 0), 0x50555f), part(box(1.4, 0.06, 0.32).translate(0, 0.35, 0), 0x6a7080)]), toon(0xffffff, true, { vertexColors: true }));
    slab.rotation.x = -0.12; P.push(part(cyl(0.95, 1.05, 0.18, 8).translate(0, 0.09, 0), 0x4a4e58)); for (let k = 0; k < 4; k++) P.push(part(rock(0.18 + 0.05 * k, k).translate(Math.cos(k * 1.7) * 1.0, 0.12, Math.sin(k * 1.7) * 0.8 + 0.3), 0x5a5f6e));
    const base = body(P); base.add(slab); g.add(base);
    const pts: THREE.Vector3[] = []; for (let i = 0; i <= 40; i++) { const t = i / 40, a = t * Math.PI * 3.2, r = 0.05 + 0.33 * t; pts.push(new THREE.Vector3(Math.cos(a) * r, Math.sin(a) * r, 0)); }
    const glyph = lampMesh([new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 48, 0.05, 5)], lamp); glyph.position.set(0, 1.09, 0.06); glyph.rotation.x = -0.12; g.add(glyph); return true;
  }
  if (kind === 'camp') { /* a Keeper camp: a stone ring, crossed logs, a ridge tent with an open flap, a bedroll and a kettle; three flames are the lamp */
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P.push(part(rock(0.16, k).translate(Math.cos(a) * 0.62, 0.08, Math.sin(a) * 0.62), 0x6a6a70)); }
    for (let k = 0; k < 3; k++) P.push(part(cyl(0.1, 0.12, 1.3, 6).rotateZ(Math.PI / 2 - 0.25).rotateY(k * Math.PI / 3).translate(0, 0.16, 0), 0x6a4a2e));
    { const s = new THREE.Shape(); s.moveTo(-1.0, 0); s.lineTo(1.0, 0); s.lineTo(0, 1.4); s.lineTo(-1.0, 0); const t = new THREE.ExtrudeGeometry(s, { depth: 1.8, bevelEnabled: false }); t.translate(0, 0, -0.9).rotateY(0.4).translate(2.0, 0, -0.8); P.push(part(t, 0x8a9a6a)); }
    P.push(part(cyl(0.04, 0.04, 2.2, 4).rotateX(Math.PI / 2).rotateY(0.4).translate(2.0, 1.42, -0.8), 0x5a3a22), part(cyl(0.22, 0.22, 1.4, 10).rotateZ(Math.PI / 2).rotateY(-0.5).translate(-1.5, 0.22, 0.6), 0xa04a3a));
    P.push(part(lathe([[0.001, 0], [0.18, 0.02], [0.2, 0.18], [0.12, 0.28], [0.04, 0.3]], 10).translate(0.55, 0.0, 0.85), 0x3a3a40));
    g.add(body(P)); const fire = lampMesh([new THREE.ConeGeometry(0.3, 0.85, 7).translate(0, 0.6, 0), new THREE.ConeGeometry(0.18, 0.55, 6).translate(0.18, 0.45, 0.1), new THREE.ConeGeometry(0.16, 0.5, 6).translate(-0.16, 0.42, -0.08)], lamp); g.add(fire); return true;
  }
  return false;
}

/** M8c6: the remaining props. Same rule: one vertex-coloured body plus the lamp mesh as a direct child */
export function buildRichProp2(kind: string, g: THREE.Group, lamp: THREE.MeshBasicMaterial, era?: number): boolean {
  const P: THREE.BufferGeometry[] = [];
  if (kind === 'crate') { /* a plank crate with iron corners, moss on top and a carved seal band (the lamp) */
    P.push(part(box(1.2, 1.0, 1.2).translate(0, 0.5, 0), 0x8a6a44));
    for (const y of [0.25, 0.5, 0.75]) for (const sz of [-1, 1]) P.push(part(box(1.24, 0.03, 0.02).translate(0, y, sz * 0.61), 0x5a4228), part(box(0.02, 0.03, 1.24).translate(sz * 0.61, y, 0), 0x5a4228));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) P.push(part(box(0.14, 1.04, 0.14).translate(sx * 0.57, 0.5, sz * 0.57), 0x3a3a40));
    for (let k = 0; k < 5; k++) P.push(part(new THREE.SphereGeometry(0.22, 7, 5).scale(1.4, 0.35, 1.1).translate(-0.35 + (k % 3) * 0.35, 1.02, -0.3 + (k >> 1) * 0.3), 0x4f8a3a));
    g.add(body(P)); const seal = lampMesh([box(1.26, 0.16, 1.26)], lamp); seal.position.y = 0.72; g.add(seal); return true;
  }
  if (kind === 'chime') { /* a bent bamboo pole with a crossbar and a cap; the four chime rods and the clapper are the lamp */
    const pts = [new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.05, 1.2, 0), new THREE.Vector3(-0.1, 2.35, 0)];
    P.push(part(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), 10, 0.07, 6), 0x8a7a4a)); for (const y of [0.6, 1.2, 1.8]) P.push(part(cyl(0.085, 0.085, 0.05, 6).translate(0.02, y, 0), 0x5a4a2a));
    P.push(part(box(1.1, 0.08, 0.14).translate(0, 2.35, 0), 0x6a5a3a), part(new THREE.ConeGeometry(0.3, 0.2, 6).translate(0, 2.5, 0), 0x3a2a1a), part(cyl(0.14, 0.18, 0.12, 8).translate(0, 0.06, 0), 0x6a6a70));
    for (let k = 0; k < 4; k++) P.push(part(cyl(0.006, 0.006, 0.2, 3).translate(-0.3 + k * 0.2, 2.25, 0), 0x2a2a2a));
    g.add(body(P)); const rods: THREE.BufferGeometry[] = []; for (let k = 0; k < 4; k++) rods.push(cyl(0.05, 0.05, 0.5 + k * 0.12, 6).translate(-0.3 + k * 0.2, 1.9 - k * 0.06, 0)); rods.push(new THREE.SphereGeometry(0.07, 6, 4).translate(0, 1.5, 0.05));
    g.add(lampMesh(rods, lamp)); return true;
  }
  if (kind === 'terminal') { /* an old toll terminal: a sloped housing on a plinth, keypad, a coin slot and a hood over the screen (the lamp) */
    P.push(part(box(0.95, 0.2, 0.7).translate(0, 0.1, 0), 0x2a2a30), part(box(0.8, 1.5, 0.5).translate(0, 0.85, 0), 0x3a2a2a), part(box(0.86, 0.1, 0.3).translate(0, 1.58, 0.15), 0x2a1e1e));
    for (let r = 0; r < 3; r++) for (let c = 0; c < 3; c++) P.push(part(box(0.1, 0.07, 0.04).translate(-0.14 + c * 0.14, 0.72 - r * 0.11, 0.27), r === 2 && c === 2 ? 0xff6a2a : 0x8a8a90));
    P.push(part(box(0.14, 0.04, 0.04).translate(0.24, 0.6, 0.27), 0x0a0a0a), part(cyl(0.02, 0.02, 0.5, 4).translate(0.32, 1.85, -0.1), 0x4a4a50));
    g.add(body(P)); const scr = lampMesh([box(0.66, 0.46, 0.06)], lamp); scr.position.set(0, 1.25, 0.27); g.add(scr); return true;
  }
  if (kind === 'anchor') { /* a root anchor: a gnarled stake with root flares and wraps; the tether ring is the lamp */
    P.push(part(cyl(0.22, 0.36, 2.2, 7).translate(0, 1.1, 0), 0x5a3a22));
    for (let k = 0; k < 5; k++) { const a = k / 5 * Math.PI * 2; P.push(part(cone(0.14, 0.9, 5).rotateZ(Math.PI / 2 - 0.35).translate(0.45, 0.12, 0).rotateY(a), 0x4a2e1a)); }
    for (const y of [0.7, 1.4]) P.push(part(new THREE.TorusGeometry(0.3, 0.05, 4, 12).rotateX(Math.PI / 2 + 0.2).translate(0, y, 0), 0x6a8a3a));
    P.push(part(new THREE.SphereGeometry(0.16, 6, 4).translate(0.2, 1.9, 0.15), 0x6a8a3a));
    g.add(body(P)); const ring = lampMesh([new THREE.TorusGeometry(0.45, 0.09, 6, 16)], lamp); ring.position.y = 2.3; g.add(ring); return true;
  }
  if (kind === 'plate') { /* NB39: a Ripple Stone (was the memory plate): a pale stone disc holding a pool of still water, a carved ripple ring in the rim, and a small lamp stone at its centre (the lamp) */
    P.push(part(cyl(1.5, 1.62, 0.12, 28).translate(0, 0.06, 0), 0x7d828c), part(cyl(1.3, 1.42, 0.1, 28).translate(0, 0.14, 0), 0x9aa0aa));
    P.push(part(cyl(1.2, 1.2, 0.03, 28).translate(0, 0.2, 0), 0x1f4f66)); /* the still water */
    for (let k = 0; k < 12; k++) { const a = k / 12 * Math.PI * 2; P.push(part(box(0.3, 0.1, 0.18).translate(0, 0.1, 1.58).rotateY(a), k % 2 ? 0x8a909a : 0x767c86)); }
    for (let k = 0; k < 4; k++) { const a = k / 4 * Math.PI * 2 + Math.PI / 4; P.push(part(new THREE.SphereGeometry(0.08, 6, 4).scale(1, 0.5, 1).translate(0, 0.2, 1.38).rotateY(a), 0x4f8a4a)); } /* moss on the rim */
    P.push(part(box(0.14, 0.62, 0.14).translate(0, 0.31, -1.9), 0x767c86), part(new THREE.SphereGeometry(0.13, 8, 5).scale(1, 0.6, 1).translate(0, 0.66, -1.9), 0xa8e6ff)); /* low marker post with a water-blue bud */
    g.add(body(P));
    const rim = new THREE.Mesh(new THREE.TorusGeometry(1.3, 0.035, 5, 36).rotateX(Math.PI / 2).translate(0, 0.19, 0), new THREE.MeshBasicMaterial({ color: 0x5f8fa8 })); g.add(rim); /* carved ring in the stone rim */
    const lampStone = lampMesh([new THREE.SphereGeometry(0.2, 10, 7).scale(1, 0.55, 1)], lamp); lampStone.position.y = 0.22; g.add(lampStone); return true;
  }
  if (kind === 'glyph') { /* a carved glyph slab: chamfered top, a base step and a recessed panel; the era mark is the lamp */
    P.push(part(box(1.1, 1.3, 0.22).translate(0, 0.75, 0), 0x4a5060), part(box(0.78, 0.78, 0.22).rotateZ(Math.PI / 4).scale(1, 0.4, 1).translate(0, 1.4, 0), 0x4a5060), part(box(1.3, 0.16, 0.42).translate(0, 0.08, 0), 0x3a4050), part(box(0.8, 0.8, 0.02).translate(0, 0.95, 0.115), 0x343a48));
    g.add(body(P)); const mark = lampMesh([new THREE.TorusGeometry(0.32, 0.06, 4, era === 1 ? 3 : 14)], lamp); mark.position.set(0, 0.95, 0.13); g.add(mark); return true;
  }
  return false;
}
/** the toll camera pole: a mast with a base, a junction box and an arm (the head, body lamp and cone stay as they are) */
export function cameraPole(): THREE.Mesh {
  return body([part(cyl(0.08, 0.1, 3.2, 6).translate(0, 1.6, 0), 0x4a4048), part(cyl(0.3, 0.36, 0.2, 8).translate(0, 0.1, 0), 0x3a3440), part(box(0.3, 0.4, 0.2).translate(0, 1.4, 0.12), 0x5a5060), part(cyl(0.03, 0.03, 0.6, 4).translate(0, 2.0, 0.2), 0x2a2a2a)]);
}
export function cameraHeadDeco(): THREE.Mesh { /* hood, lens ring and a bracket, on the swinging head */
  return body([part(box(0.62, 0.08, 0.92).translate(0, 0.25, 0.05), 0x2a2a30), part(cyl(0.16, 0.16, 0.08, 12).rotateX(Math.PI / 2).translate(0, 0, 0.42), 0x1a1a1a), part(box(0.12, 0.3, 0.12).translate(0, -0.3, 0), 0x3a3440)]);
}
/** NB41 the daily bloom: notched veined lily pad and two rings of curved cupped petals around a glowing heart */
export function dailyBloomParts(): { pad: THREE.Mesh; petals: THREE.BufferGeometry } {
  const lo = lite();
  const P: THREE.BufferGeometry[] = [lilyPad(1.12, 0.06, 0.22, { lip: 0.055, segs: lo ? 14 : 22, veins: lo ? 7 : 11 })];
  for (let k = 0; k < 7; k++) P.push(lotusPetal(0.88, 0.44, 0.12, -0.22, 0xd86ea8, 0xfff0f6, lo ? 3 : 4).translate(0, 0.12, 0.26).rotateY(k * Math.PI * 2 / 7 + 0.4));
  const pet: THREE.BufferGeometry[] = [];
  for (let k = 0; k < 6; k++) pet.push(lotusPetal(0.76, 0.38, 0.11, -0.58, 0xffffff, 0xffffff, lo ? 3 : 4).translate(0, 0.18, 0.16).rotateY(k * Math.PI / 3));
  pet.push(new THREE.SphereGeometry(0.18, 10, 8).scale(1, 0.85, 1).translate(0, 0.42, 0));
  return { pad: body(P, false), petals: mergeGeometries(pet.map(bare)) };
}
/** M9g world-detail pass (Pond, Sporegrove, Emberreach props): one toon body + the lamp mesh, same lamp positions as before */
export function buildRichProp3(kind: string, g: THREE.Group, lamp: THREE.MeshBasicMaterial): boolean {
  const P: THREE.BufferGeometry[] = [];
  if (kind === 'lantern') { /* NB41 lily lantern: notched veined pad, segmented bamboo-like curved stalk, arching leaves, curving reeds, faceted pebbles & cupped blossom cap */
    const lo = lite();
    P.push(lilyPad(0.82, 0.1, 0.28, { lip: 0.03, segs: lo ? 12 : 18, veins: lo ? 7 : 10 }).rotateY(0.4).translate(0, 0.03, 0));
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 1.4, 0), new THREE.Vector3(0.55, 2.35, 0));
    P.push(fGrad(new THREE.TubeGeometry(curve, lo ? 10 : 16, 0.075, lo ? 6 : 8), 0x1e4e2a, 0x4ca04c, 0, 2.35, 0.2));
    for (const t of [0.25, 0.5, 0.72]) { const q = curve.getPoint(t); P.push(part(new THREE.TorusGeometry(0.088, 0.024, 4, 10).rotateX(Math.PI / 2).translate(q.x, q.y, q.z), 0x1d4a2e)); }
    for (const [t, s] of [[0.32, 1], [0.55, -1]] as [number, number][]) { const q = curve.getPoint(t);
      const lf = curvedBlade(0.24, 0.68, 0.38, lo ? 2 : 4, 0x2a6c36, 0x6ec05a).rotateZ(-0.55).rotateY(s > 0 ? Math.PI / 2 : -Math.PI / 2).translate(q.x, q.y, q.z);
      P.push(lf); }
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.8;
      P.push(curvedBlade(0.085, 0.88 - (k % 2) * 0.16, 0.26, lo ? 2 : 3, 0x2e642c, 0x76b850).rotateY(a).translate(Math.cos(a) * 0.56, 0.04, Math.sin(a) * 0.56)); }
    for (let k = 0; k < 3; k++) { const a = k * 2.0 + 0.3; P.push(naturalRock(0.12, k + 1, { detail: 0, sy: 0.5, baseCol: 0x4c5664, topCol: 0x8692a2 }).translate(Math.cos(a) * 0.92, 0.03, Math.sin(a) * 0.92)); }
    for (let k = 0; k < 6; k++) P.push(lotusPetal(0.46, 0.24, 0.07, 0.38, 0xd86ca8, 0xffeef6, lo ? 2 : 3).translate(0, 0, 0.14).rotateY(k * Math.PI / 3).translate(0.55, 2.42, 0));
    for (let k = 0; k < 5; k++) P.push(lotusPetal(0.32, 0.17, 0.05, 0.15, 0xee92c4, 0xfff6fa, 2).translate(0, 0, 0.08).rotateY(k * 1.26 + 0.3).translate(0.55, 2.52, 0));
    g.add(body(P, false)); const bud = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), lamp); bud.scale.set(1, 1.25, 1); bud.position.set(0.55, 2.05, 0); g.add(bud); return true;
  }
  if (kind === 'stone') { /* NB41 echo stone: chiseled faceted monolith on a two-step plinth, carved rune cuts, cushion moss & faceted pebbles; band is lamp */
    const lo = lite();
    const st = naturalRock(0.78, 4.2, { detail: lo ? 0 : 1, sx: 0.8, sy: 1.95, sz: 0.68, baseCol: 0x465260, topCol: 0x9aa8b8 }).translate(0, 1.28, 0);
    P.push(st, fGrad(cyl(0.95, 1.05, 0.18, 8).translate(0, 0.09, 0), 0x3e4652, 0x6c7684, 0, 0.18, 0.2), fGrad(cyl(0.78, 0.86, 0.14, 8).translate(0, 0.25, 0), 0x4e5866, 0x7e8a98, 0.18, 0.32, 0.2));
    for (let k = 0; k < 3; k++) P.push(part(box(0.05, 0.26, 0.08).translate(-0.12 + k * 0.12, 1.62 + (k % 2) * 0.06, 0.46), 0x2e3642)); P.push(part(box(0.22, 0.05, 0.08).translate(0, 1.15, 0.48), 0x2e3642));
    for (const m of mossCushion(0.32, 0.13, 3, 0x285e30, 0x64b252, lo)) P.push(m.translate(0.18, 2.48, 0.08));
    for (const m of mossCushion(0.24, 0.1, 7, 0x285e30, 0x64b252, true)) P.push(m.translate(-0.42, 0.32, 0.4));
    P.push(...pebbleSkirt(1.18, 5, 2.4, 0x8a94a6, 0x687284, lo));
    g.add(body(P)); const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), lamp); band.rotation.x = Math.PI / 2; band.position.y = 1.5; band.scale.set(1, 0.85, 1); g.add(band); return true;
  }
  if (kind === 'shroom') { /* NB41 singing toadstool: fluted flared stem with scalloped skirt, radial gills, moss & mycelium roots, curved baby shrooms; cap is lamp */
    const lo = lite();
    const stem0 = lathe([[0.44, 0], [0.37, 0.14], [0.26, 0.5], [0.22, 1.0], [0.24, 1.45], [0.3, 1.62], [0, 1.62]], lo ? 10 : 16);
    { const q = stem0.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i), z = q.getZ(i), a = Math.atan2(z, x); const fl = 1 + 0.06 * Math.sin(a * 8); q.setX(i, x * fl); q.setZ(i, z * fl); } stem0.computeVertexNormals(); }
    P.push(fGrad(stem0, 0xbca892, 0xf6ecdc, 0, 1.62, 0.24));
    const sk0 = lathe([[0.24, 1.15], [0.43, 1.04], [0.48, 0.99], [0.25, 1.08]], lo ? 10 : 18);
    { const q = sk0.attributes.position; for (let i = 0; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)); q.setY(i, q.getY(i) + 0.025 * Math.sin(a * 9)); } sk0.computeVertexNormals(); }
    P.push(fGrad(sk0, 0xc2b29c, 0xf0e4d2, 0.98, 1.16, 0.18));
    P.push(fGrad(cyl(0.92, 0.3, 0.12, lo ? 14 : 24).translate(0, 1.56, 0), 0x9880b8, 0xd8c2f0, 1.5, 1.62, 0.2));
    const nGills = lo ? 12 : 20;
    for (let k = 0; k < nGills; k++) P.push(part(box(0.018, 0.06, 0.56).translate(0, 1.55, 0.55).rotateY(k * Math.PI * 2 / nGills), 0xa088c2));
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; P.push(fGrad(new THREE.SphereGeometry(0.19, 7, 4).scale(1.4, 0.5, 0.8).rotateY(-a).translate(Math.cos(a) * 0.45, 0.04, Math.sin(a) * 0.45), 0xb8a690, 0xeadec8, 0, 0.14, 0.2)); }
    if (!lo) for (const m of mossCushion(0.32, 0.12, 5, 0x325e3c, 0x62aa5e, true)) P.push(m.translate(-0.36, 0.02, -0.44));
    for (const [x, z, s, bend] of [[0.85, 0.3, 0.35, 0.1], [-0.6, 0.7, 0.26, -0.08]] as [number, number, number, number][]) {
      const hh = 0.52 * s / 0.3;
      const bc = new THREE.QuadraticBezierCurve3(new THREE.Vector3(x, 0, z), new THREE.Vector3(x + bend * 0.5, hh * 0.55, z), new THREE.Vector3(x + bend, hh, z));
      P.push(fGrad(new THREE.TubeGeometry(bc, lo ? 3 : 5, 0.065 * s / 0.3, 6, false), 0xbca892, 0xf2e8d8, 0, hh, 0.2));
      P.push(fGrad(new THREE.SphereGeometry(s, lo ? 8 : 12, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.62, 1).translate(x + bend, hh, z), 0x6c42a8, 0xc494f4, hh, hh + s * 0.62, 0.2));
    }
    g.add(body(P, false));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, lo ? 14 : 22, lo ? 8 : 12, 0, Math.PI * 2, 0, Math.PI / 2), lamp); cap.scale.set(1, 0.62, 1); cap.position.y = 1.62; g.add(cap);
    const dots: THREE.BufferGeometry[] = [], rim: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 9; k++) { const a = k * 2.399, r = k === 0 ? 0.06 : 0.32 + (k % 3) * 0.16; const dr = 0.075 + (k % 3) * 0.024;
      dots.push(part(new THREE.SphereGeometry(dr, 7, 5).scale(1, 0.6, 1).translate(Math.cos(a) * r, 1.62 + Math.sqrt(Math.max(0.02, 0.9 - r * r)) * 0.62, Math.sin(a) * r), 0xfff6e4)); }
    rim.push(part(new THREE.TorusGeometry(0.93, 0.065, 6, lo ? 16 : 26).rotateX(Math.PI / 2).translate(0, 1.63, 0), 0x6b4fb0));
    g.add(body([...dots, ...rim], false)); return true;
  }
  if (kind === 'brazier') { /* bellows-brazier: a riveted iron bowl with a lip, three clawed legs on a basalt slab, a bellows, ash and a poker; the coals are the lamp */
    const lo = lite(), gild = 0xb8904a;
    P.push(gpaint(lathe([[0.45, 0.85], [0.58, 0.95], [0.72, 1.2], [0.8, 1.42], [0.86, 1.46], [0.82, 1.5], [0.7, 1.44], [0.62, 1.22]], lo ? 14 : 28), 0x24181a, 0x4a3430, 0.85, 1.5));
    P.push(part(new THREE.TorusGeometry(0.845, 0.03, 4, lo ? 16 : 36).rotateX(Math.PI / 2).translate(0, 1.475, 0), gild), part(new THREE.TorusGeometry(0.47, 0.035, 4, lo ? 12 : 20).rotateX(Math.PI / 2).translate(0, 0.86, 0), gild));
    if (!lo) { P.push(part(new THREE.TorusGeometry(0.775, 0.022, 4, 32).rotateX(Math.PI / 2).translate(0, 1.35, 0), gild));
      for (let k = 0; k < 16; k++) P.push(part(box(0.07, 0.07, 0.02).translate(0, 1.3, 0.752).rotateX(-0.45).rotateY(k * Math.PI / 8), k % 2 ? gild : 0x5a3a26)); /* key-fret relief band */
      for (const s of [-1, 1]) P.push(part(new THREE.TorusGeometry(0.11, 0.025, 4, 12).rotateY(Math.PI / 2).translate(s * 0.88, 1.26, 0), gild)); /* ring handles */
      for (let k = 0; k < 7; k++) P.push(part(rock(0.09 + 0.02 * (k % 3), k + 3).translate(Math.cos(k * 0.9) * 0.4, 1.37, Math.sin(k * 0.9) * 0.4), 0x2a1a16)); } /* coal lumps */
    for (let k = 0; k < 10; k++) P.push(part(new THREE.SphereGeometry(0.04, 5, 3).translate(0, 1.2, 0.72).rotateY(k * Math.PI / 5), 0x8a6a4a));
    P.push(part(new THREE.TorusGeometry(0.62, 0.035, 4, 20).rotateX(Math.PI / 2).translate(0, 1.0, 0), 0x8a6a4a));
    for (let k = 0; k < 3; k++) { const a = k * 2.09; const lg = new THREE.CylinderGeometry(0.07, 0.1, 1.0, 6); lg.rotateZ(-0.2).translate(0.5, 0.5, 0).rotateY(-a); P.push(part(lg, 0x2a1e1a), part(new THREE.SphereGeometry(0.12, 6, 4).scale(1.3, 0.5, 1).translate(0.6, 0.06, 0).rotateY(-a), 0x2a1e1a)); }
    P.push(part(cyl(1.0, 1.1, 0.14, 7).translate(0, 0.07, 0), 0x2e2428));
    P.push(part(new THREE.SphereGeometry(0.3, 8, 6).scale(1, 0.45, 0.65).translate(1.05, 0.35, 0.3), 0x6a4a30), part(box(0.5, 0.05, 0.06).translate(1.45, 0.35, 0.3), 0x3a2a20));
    P.push(part(cyl(0.025, 0.025, 1.3, 5).rotateZ(0.5).translate(-0.6, 0.75, -0.5), 0x5a5a62));
    for (let k = 0; k < 3; k++) { const a = k * 1.9 + 2.5; P.push(part(new THREE.SphereGeometry(0.16, 6, 4).scale(1, 0.35, 1).translate(Math.cos(a) * 1.05, 0.15, Math.sin(a) * 1.05), 0x6a6264)); }
    g.add(body(P));
    const coal = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 12), lamp); coal.position.y = 1.3; g.add(coal);
    propFire(g, [...flame(0, 1.34, 0, 1.1, 0.85, 0.4), ...flame(0.3, 1.33, 0.12, 0.7, 0.5, 1.9), ...flame(-0.26, 1.33, -0.14, 0.65, 0.48, 3.1)], [sparks(0, 1.45, 0, 2.3, 18, 1)]); return true;
  }
  if (kind === 'gatearch') { /* NB40 one of the Nine Gates as a stone myojin gate: stepped footings (unchanged), kamebara drums and bronze nemaki collars, entasis octagonal pillars,
     a nuki tie beam running through with wedges, a gakuzuka plaque in a gilt frame, a dark shimaki and an upturned kasagi with a dark cap; the inner arc stays the lamp */
    const lo = lite(), st = 0x8a8478, dk = 0x6a6458, lt = 0xa8a294, br = 0x8a6a3a, gold = 0xd8b04a;
    for (const sx of [-1, 1]) { const x = sx * 1.4; P.push(part(box(0.7, 0.18, 0.7).translate(x, 0.09, 0), dk), part(box(0.56, 0.14, 0.56).translate(x, 0.25, 0), lt));
      P.push(part(new THREE.SphereGeometry(0.14, 6, 4).scale(1.2, 0.5, 1).translate(sx * 1.75, 0.05, 0.3), 0x5f8a4a));
      P.push(gpaint(lathe([[0.001, 0.32], [0.3, 0.32], [0.29, 0.4], [0.25, 0.47], [0.001, 0.47]], lo ? 8 : 16).translate(x, 0, 0), dk, lt, 0.32, 0.47));
      P.push(gpaint(cyl(0.19, 0.24, 2.9, 8).translate(x, 1.92, 0), dk, lt, 0.47, 3.37), part(cyl(0.255, 0.255, 0.22, 8).translate(x, 0.6, 0), br));
      if (!lo) P.push(part(new THREE.TorusGeometry(0.255, 0.02, 4, 8).rotateX(Math.PI / 2).rotateY(Math.PI / 8).translate(x, 0.715, 0), gold), part(cyl(0.22, 0.22, 0.06, 8).translate(x, 3.3, 0), br), part(box(0.07, 0.34, 0.14).translate(x + sx * 0.27, 2.98, 0), 0x4a4238));
      P.push(gpaint(rbox(0.5, 0.14, 0.5).translate(x, 3.4, 0), st, lt, 3.33, 3.47)); }
    P.push(gpaint(box(3.6, 0.22, 0.3).translate(0, 2.95, 0), dk, lt, 2.84, 3.06), gpaint(box(0.16, 0.4, 0.16).translate(0, 3.26, 0), dk, lt, 3.06, 3.46));
    P.push(part(rbox(0.5, 0.44, 0.08).translate(0, 3.22, 0.16), 0x3a3630), part(box(0.3, 0.06, 0.02).translate(0, 3.22, 0.21), 0x5a4a3a));
    if (!lo) for (const [w, h, x, y] of [[0.5, 0.03, 0, 3.43], [0.5, 0.03, 0, 3.01], [0.03, 0.44, -0.245, 3.22], [0.03, 0.44, 0.245, 3.22]]) P.push(part(box(w, h, 0.02).translate(x, y, 0.205), gold));
    P.push(gpaint(curvedBeam(3.9, 0.16, 0.42, 0.08, lo ? 8 : 14).translate(0, 3.55, 0), dk, st, 3.47, 3.7));
    P.push(gpaint(curvedBeam(4.4, 0.24, 0.52, 0.3, lo ? 10 : 20).translate(0, 3.76, 0), st, lt, 3.64, 4.2), gpaint(curvedBeam(4.48, 0.07, 0.58, 0.33, lo ? 10 : 20).translate(0, 3.905, 0), 0x3a3630, 0x5a544a, 3.87, 4.3));
    g.add(body(P)); const arc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 6, 20, Math.PI), lamp); arc.position.y = 2.0; g.add(arc); return true;
  }
  return false;
}
