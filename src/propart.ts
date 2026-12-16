// M8 Phase C3: modelled props. Each prop is one vertex-coloured toon body (one draw call) plus its lamp mesh(es),
// which stay direct children so lightProp / openChest still find them by material.
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import { toon } from './gfx';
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
const lathe = (pts: [number, number][], s = 16) => new THREE.LatheGeometry(pts.map(([r, y]) => new V2(r, y)), s);
const rock = (r: number, seed: number) => { const g = new THREE.DodecahedronGeometry(r, 0); g.scale(1 + 0.25 * Math.sin(seed * 3.1), 0.6 + 0.2 * Math.cos(seed * 1.7), 1 + 0.2 * Math.sin(seed * 5.3)); return g; };

export function buildRichProp(kind: string, g: THREE.Group, lamp: THREE.MeshBasicMaterial): boolean {
  const P: THREE.BufferGeometry[] = [];
  if (kind === 'chest') { /* the Jade Chest: jade body on bronze feet, gold corner bands and a lock plate; the jade lid is the lamp (it lifts open) */
    P.push(part(box(2.2, 1.1, 1.4).translate(0, 0.7, 0), 0x2f6b4a), part(box(2.36, 0.16, 1.56).translate(0, 0.2, 0), 0x8a6a2e));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) { P.push(part(box(0.16, 1.16, 0.16).translate(sx * 1.1, 0.7, sz * 0.7), 0xd8b04a)); P.push(part(cyl(0.16, 0.2, 0.2, 6).translate(sx * 1.0, 0.1, sz * 0.6), 0x6a4a1e)); }
    P.push(part(box(2.24, 0.1, 1.44).translate(0, 0.95, 0), 0xd8b04a), part(box(0.42, 0.5, 0.08).translate(0, 0.85, 0.72), 0xd8b04a), part(cyl(0.08, 0.08, 0.06, 8).rotateX(Math.PI / 2).translate(0, 0.8, 0.77), 0x2a1a0a));
    for (const sx of [-0.6, 0.6]) P.push(part(new THREE.TorusGeometry(0.16, 0.035, 5, 12).translate(sx, 0.7, 0.71), 0x9ae0b8));
    g.add(body(P)); const lid = lampMesh([box(2.3, 0.22, 1.5), box(0.34, 0.22, 0.08).translate(0, -0.12, 0.77), box(2.38, 0.06, 1.58).translate(0, -0.08, 0)], lamp); lid.position.y = 1.3; g.add(lid);
    return true;
  }
  if (kind === 'lotus') { /* the Great Lotus: a notched pad with veins and a stem, pink outer petals and a closed bud of lamp petals */
    P.push(part(new THREE.CylinderGeometry(2.2, 2.25, 0.12, 28, 1, false, 0.25, Math.PI * 2 - 0.5).translate(0, 0.06, 0), 0x3f8f4e));
    for (let k = 0; k < 9; k++) { const a = 0.6 + k * 0.62; P.push(part(box(1.9, 0.03, 0.05).translate(0.95, 0.13, 0).rotateY(a), 0x6fbf6a)); }
    P.push(part(cyl(0.12, 0.16, 0.6, 8).translate(0, 0.3, 0), 0x4f9a4a));
    for (let k = 0; k < 8; k++) { const a = k * Math.PI / 4; P.push(part(new THREE.SphereGeometry(0.42, 10, 6).scale(0.55, 1.2, 0.25).rotateX(-0.7).translate(0, 0.62, 0.62).rotateY(a), 0xf2a6cc)); }
    g.add(body(P, false));
    const pet: THREE.BufferGeometry[] = []; for (let k = 0; k < 6; k++) pet.push(new THREE.SphereGeometry(0.5, 10, 8).scale(0.6, 1.5, 0.35).rotateX(-0.18).translate(0, 0, 0.22).rotateY(k * Math.PI / 3)); pet.push(new THREE.SphereGeometry(0.42, 10, 8).scale(1, 1.4, 1));
    const bud = lampMesh(pet, lamp); bud.position.y = 1.15; g.add(bud); return true;
  }
  if (kind === 'sundial') { /* stepped stone dial, twelve bronze hour marks, a triangular bronze gnomon; the rim is the lamp */
    P.push(part(cyl(2.35, 2.5, 0.18, 24).translate(0, 0.09, 0), 0x8f7a5a), part(cyl(2.05, 2.2, 0.22, 24).translate(0, 0.29, 0), 0xc8b088), part(cyl(1.6, 1.6, 0.03, 24).translate(0, 0.415, 0), 0xb8a078));
    for (let k = 0; k < 12; k++) P.push(part(box(0.08, 0.04, k % 3 ? 0.3 : 0.5).translate(0, 0.42, 1.65).rotateY(k * Math.PI / 6), 0x6a4a22));
    { const s = new THREE.Shape(); s.moveTo(0, 0); s.lineTo(1.5, 0); s.lineTo(0, 1.9); s.lineTo(0, 0); const gn = new THREE.ExtrudeGeometry(s, { depth: 0.12, bevelEnabled: false }); gn.translate(-0.75, 0.4, -0.06); P.push(part(gn, 0x9a6a2a)); }
    P.push(part(cyl(0.18, 0.22, 0.12, 10).translate(-0.75, 0.47, 0), 0x6a4a22));
    g.add(body(P)); const rim = lampMesh([new THREE.TorusGeometry(2.02, 0.08, 6, 40)], lamp); rim.rotation.x = Math.PI / 2; rim.position.y = 0.42; g.add(rim); return true;
  }
  if (kind === 'bell') { /* a temple bell: stone footings, red posts, a curved two-slope roof, a lathe-turned bronze bell and a hanging striker; the lip is the lamp */
    for (const sx of [-1, 1]) { P.push(part(box(0.2, 2.7, 0.2).translate(sx * 0.95, 1.35, 0), 0x9a3a2a), part(box(0.42, 0.24, 0.42).translate(sx * 0.95, 0.12, 0), 0x6a6a70)); }
    P.push(part(box(2.4, 0.18, 0.3).translate(0, 2.6, 0), 0x7a2a1e));
    for (const sz of [-1, 1]) P.push(part(box(2.9, 0.08, 0.75).rotateX(sz * 0.42).translate(0, 2.95, sz * 0.32), 0x3a3a44));
    P.push(part(box(3.0, 0.12, 0.12).translate(0, 3.12, 0), 0x2a2a30), part(cyl(0.025, 0.025, 0.35, 4).translate(0, 2.4, 0), 0x2a2a2a));
    P.push(part(lathe([[0.001, 0.48], [0.18, 0.47], [0.3, 0.38], [0.36, 0.1], [0.44, -0.25], [0.6, -0.42], [0.58, -0.45]], 18).translate(0, 1.95, 0), 0xb08a3a));
    for (let k = 0; k < 4; k++) P.push(part(new THREE.TorusGeometry(0.39 + k * 0.02, 0.02, 4, 18).rotateX(Math.PI / 2).translate(0, 2.1 - k * 0.15, 0), 0x8a6a2a));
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
    g.add(body(P)); const ingot = lampMesh([new THREE.CylinderGeometry(0.22, 0.3, 0.2, 4).rotateY(Math.PI / 4).scale(1.6, 1, 0.8)], lamp); ingot.position.y = 1.3; g.add(ingot); return true;
  }
  if (kind === 'erastone') { /* stepped hexagonal plinth, a triangular era prism (the lamp) clasped by three bronze bands with era pips */
    P.push(part(cyl(0.9, 1.0, 0.2, 6).translate(0, 0.1, 0), 0x4a5060), part(cyl(0.65, 0.8, 0.35, 6).translate(0, 0.37, 0), 0x5a6070));
    for (const y of [0.75, 1.65]) P.push(part(cyl(0.7, 0.7, 0.1, 3).translate(0, y, 0), 0xb08a4a));
    for (let k = 0; k < 3; k++) P.push(part(new THREE.SphereGeometry(0.07, 6, 4).translate(0, 1.82, 0.36).rotateY(k * 2.094), [0xffb070, 0x9ad8ff, 0xc8a0ff][k]));
    g.add(body(P)); const tri = lampMesh([new THREE.CylinderGeometry(0.55, 0.62, 1.3, 3), new THREE.ConeGeometry(0.55, 0.3, 3).translate(0, 0.8, 0)], lamp); tri.position.y = 1.2; g.add(tri); return true;
  }
  if (kind === 'star') { /* a fluted pedestal with three claws holding a stellated star stone (the lamp) */
    P.push(part(cyl(0.6, 0.7, 0.18, 8).translate(0, 0.09, 0), 0x2a1e3a), part(cyl(0.28, 0.4, 0.8, 8).translate(0, 0.58, 0), 0x3a2a4a), part(cyl(0.5, 0.32, 0.14, 8).translate(0, 1.04, 0), 0x4a3a5a));
    for (let k = 0; k < 3; k++) P.push(part(new THREE.ConeGeometry(0.07, 0.6, 4).rotateZ(0.5).translate(0.32, 1.32, 0).rotateY(k * 2.094), 0xc8b070));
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
/** the daily bloom: a lily pad and two rings of petals around a glowing heart */
export function dailyBloomParts(): { pad: THREE.Mesh; petals: THREE.BufferGeometry } {
  const P: THREE.BufferGeometry[] = [part(new THREE.CylinderGeometry(1.1, 1.15, 0.06, 20, 1, false, 0.2, Math.PI * 2 - 0.4).translate(0, 0.03, 0), 0x3f8f4e)];
  for (let k = 0; k < 6; k++) P.push(part(new THREE.SphereGeometry(0.4, 9, 6).scale(0.55, 0.22, 1.25).rotateX(-0.25).translate(0, 0.2, 0.62).rotateY(k * Math.PI / 3 + 0.5), 0xf2a6cc));
  const pet: THREE.BufferGeometry[] = []; for (let k = 0; k < 6; k++) pet.push(new THREE.SphereGeometry(0.45, 10, 8).scale(0.6, 0.25, 1.2).rotateX(-0.55).translate(0, 0, 0.45).rotateY(k * Math.PI / 3).translate(0, 0.38, 0));
  pet.push(new THREE.SphereGeometry(0.2, 10, 8).translate(0, 0.45, 0));
  return { pad: body(P, false), petals: mergeGeometries(pet.map(bare)) };
}
/** M9g world-detail pass (Pond, Sporegrove, Emberreach props): one toon body + the lamp mesh, same lamp positions as before */
export function buildRichProp3(kind: string, g: THREE.Group, lamp: THREE.MeshBasicMaterial): boolean {
  const P: THREE.BufferGeometry[] = [];
  if (kind === 'lantern') { /* lily lantern: a notched pad, a ringed curved stalk, two curled leaves, a bud (lamp) under a two-layer petal cap, reeds and pebbles */
    const pad = cyl(0.78, 0.8, 0.06, 18).translate(0, 0.03, 0); P.push(part(pad, 0x3f8f4e), part(box(0.5, 0.07, 0.12).translate(0.55, 0.035, 0).rotateY(0.4), 0x2f6b3c));
    const curve = new THREE.QuadraticBezierCurve3(new THREE.Vector3(0, 0, 0), new THREE.Vector3(0.1, 1.4, 0), new THREE.Vector3(0.55, 2.35, 0));
    P.push(part(new THREE.TubeGeometry(curve, 14, 0.075, 7), 0x2f6b3c));
    for (const t of [0.25, 0.5, 0.72]) { const q = curve.getPoint(t); P.push(part(new THREE.TorusGeometry(0.085, 0.025, 4, 10).rotateX(Math.PI / 2).translate(q.x, q.y, q.z), 0x24563a)); }
    for (const [t, s] of [[0.32, 1], [0.55, -1]] as [number, number][]) { const q = curve.getPoint(t); P.push(part(new THREE.SphereGeometry(0.32, 10, 6).scale(0.35, 0.08, 1).rotateX(s * 0.5).translate(q.x, q.y, q.z + s * 0.3), 0x4f9a5a)); }
    for (let k = 0; k < 3; k++) { const a = k * 2.2 + 1; P.push(part(new THREE.ConeGeometry(0.05, 0.9 - k * 0.15, 4).translate(Math.cos(a) * 0.6, 0.45 - k * 0.07, Math.sin(a) * 0.6), 0x5a8a3a)); }
    for (let k = 0; k < 3; k++) { const a = k * 2.0 + 0.3; P.push(part(rock(0.1, k + 1).translate(Math.cos(a) * 0.95, 0.03, Math.sin(a) * 0.95), 0x6f7a88)); }
    for (let k = 0; k < 6; k++) P.push(part(new THREE.SphereGeometry(0.2, 8, 5).scale(0.5, 0.25, 1).rotateX(-0.9).translate(0, 0, 0.2).rotateY(k * Math.PI / 3).translate(0.55, 2.4, 0), k % 2 ? 0xffa8d8 : 0xff8ac8));
    for (let k = 0; k < 5; k++) P.push(part(new THREE.SphereGeometry(0.14, 6, 4).scale(0.5, 0.25, 1).rotateX(-1.2).translate(0, 0, 0.12).rotateY(k * 1.26 + 0.3).translate(0.55, 2.52, 0), 0xffc8e8));
    g.add(body(P, false)); const bud = new THREE.Mesh(new THREE.SphereGeometry(0.34, 14, 10), lamp); bud.scale.set(1, 1.25, 1); bud.position.set(0.55, 2.05, 0); g.add(bud); return true;
  }
  if (kind === 'stone') { /* echo stone: a chamfered standing stone on a two-step plinth, carved rune cuts, moss on the shoulder, pebbles; the band is the lamp */
    const st = new THREE.DodecahedronGeometry(0.75, 1); st.scale(0.82, 2.0, 0.68); { const q = st.attributes.position; for (let i = 0; i < q.count; i++) { const y = q.getY(i); q.setX(i, q.getX(i) * (1 - 0.12 * Math.max(0, y) / 1.5)); } }
    P.push(part(st.translate(0, 1.25, 0), 0x6f7d8c), part(cyl(0.95, 1.05, 0.18, 8).translate(0, 0.09, 0), 0x56606b), part(cyl(0.78, 0.86, 0.14, 8).translate(0, 0.25, 0), 0x66717e));
    for (let k = 0; k < 3; k++) P.push(part(box(0.05, 0.26, 0.08).translate(-0.12 + k * 0.12, 1.62 + (k % 2) * 0.06, 0.45), 0x3a4250)); P.push(part(box(0.22, 0.05, 0.08).translate(0, 1.15, 0.47), 0x3a4250));
    P.push(part(new THREE.SphereGeometry(0.34, 8, 5).scale(1, 0.35, 0.8).translate(0.22, 2.55, 0.08), 0x4f8a4a), part(new THREE.SphereGeometry(0.22, 7, 4).scale(1, 0.4, 1).translate(-0.4, 0.38, 0.4), 0x4f8a4a));
    for (let k = 0; k < 4; k++) { const a = k * 1.7 + 0.5; P.push(part(rock(0.13, k + 2).translate(Math.cos(a) * 1.25, 0.04, Math.sin(a) * 1.25), 0x7c8598)); }
    g.add(body(P)); const band = new THREE.Mesh(new THREE.TorusGeometry(0.62, 0.07, 6, 18), lamp); band.rotation.x = Math.PI / 2; band.position.y = 1.5; band.scale.set(1, 0.85, 1); g.add(band); return true;
  }
  if (kind === 'shroom') { /* singing toadstool: a fluted, flared stem with a skirt (ring), gills under the cap, root bumps and two baby shrooms; the cap is the lamp */
    const stem = lathe([[0.42, 0], [0.36, 0.12], [0.26, 0.5], [0.22, 1.0], [0.24, 1.45], [0.3, 1.62], [0, 1.62]], 12); P.push(part(stem, 0xe8dcc8));
    P.push(part(lathe([[0.24, 1.15], [0.42, 1.05], [0.46, 1.0], [0.25, 1.08]], 14), 0xd8ccb4));
    P.push(part(cyl(0.9, 0.3, 0.12, 22).translate(0, 1.56, 0), 0xc8b0e0));
    for (let k = 0; k < 18; k++) P.push(part(box(0.02, 0.06, 0.55).translate(0, 1.55, 0.55).rotateY(k * Math.PI / 9), 0xa890c8));
    for (let k = 0; k < 4; k++) { const a = k * 1.57 + 0.4; P.push(part(new THREE.SphereGeometry(0.18, 7, 4).scale(1.4, 0.5, 0.8).rotateY(-a).translate(Math.cos(a) * 0.45, 0.04, Math.sin(a) * 0.45), 0xd8ccb4)); }
    for (const [x, z, s] of [[0.85, 0.3, 0.35], [-0.6, 0.7, 0.26]]) { P.push(part(cyl(0.06 * s / 0.3, 0.08 * s / 0.3, 0.5 * s / 0.3, 6).translate(x, 0.25 * s / 0.3, z), 0xe8dcc8), part(new THREE.SphereGeometry(s, 10, 5, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.6, 1).translate(x, 0.5 * s / 0.3, z), 0x9a6ad8)); }
    g.add(body(P, false));
    const cap = new THREE.Mesh(new THREE.SphereGeometry(0.95, 18, 10, 0, Math.PI * 2, 0, Math.PI / 2), lamp); cap.scale.set(1, 0.62, 1); cap.position.y = 1.62; g.add(cap);
    const dots: THREE.BufferGeometry[] = [], rim: THREE.BufferGeometry[] = [];
    for (let k = 0; k < 7; k++) { const a = k * 0.9, r = k === 6 ? 0 : 0.55 - (k % 2) * 0.18; dots.push(part(new THREE.SphereGeometry(0.1 + (k % 3) * 0.02, 8, 6).translate(Math.cos(a) * r, k === 6 ? 2.2 : 1.98 + (k % 2) * 0.1, Math.sin(a) * r), 0xfff4e0)); }
    rim.push(part(new THREE.TorusGeometry(0.92, 0.07, 6, 22).rotateX(Math.PI / 2).translate(0, 1.63, 0), 0x6b4fb0));
    g.add(body([...dots, ...rim], false)); return true;
  }
  if (kind === 'brazier') { /* bellows-brazier: a riveted iron bowl with a lip, three clawed legs on a basalt slab, a bellows, ash and a poker; the coals are the lamp */
    P.push(part(lathe([[0.45, 0.85], [0.58, 0.95], [0.72, 1.2], [0.8, 1.42], [0.86, 1.46], [0.82, 1.5], [0.7, 1.44], [0.62, 1.22]], 14), 0x3a2a26));
    for (let k = 0; k < 10; k++) P.push(part(new THREE.SphereGeometry(0.04, 5, 3).translate(0, 1.2, 0.72).rotateY(k * Math.PI / 5), 0x8a6a4a));
    P.push(part(new THREE.TorusGeometry(0.62, 0.035, 4, 20).rotateX(Math.PI / 2).translate(0, 1.0, 0), 0x8a6a4a));
    for (let k = 0; k < 3; k++) { const a = k * 2.09; const lg = new THREE.CylinderGeometry(0.07, 0.1, 1.0, 6); lg.rotateZ(-0.2).translate(0.5, 0.5, 0).rotateY(-a); P.push(part(lg, 0x2a1e1a), part(new THREE.SphereGeometry(0.12, 6, 4).scale(1.3, 0.5, 1).translate(0.6, 0.06, 0).rotateY(-a), 0x2a1e1a)); }
    P.push(part(cyl(1.0, 1.1, 0.14, 7).translate(0, 0.07, 0), 0x2e2428));
    P.push(part(new THREE.SphereGeometry(0.3, 8, 6).scale(1, 0.45, 0.65).translate(1.05, 0.35, 0.3), 0x6a4a30), part(box(0.5, 0.05, 0.06).translate(1.45, 0.35, 0.3), 0x3a2a20));
    P.push(part(cyl(0.025, 0.025, 1.3, 5).rotateZ(0.5).translate(-0.6, 0.75, -0.5), 0x5a5a62));
    for (let k = 0; k < 3; k++) { const a = k * 1.9 + 2.5; P.push(part(new THREE.SphereGeometry(0.16, 6, 4).scale(1, 0.35, 1).translate(Math.cos(a) * 1.05, 0.15, Math.sin(a) * 1.05), 0x6a6264)); }
    g.add(body(P));
    const coal = new THREE.Mesh(new THREE.CylinderGeometry(0.68, 0.68, 0.12, 12), lamp); coal.position.y = 1.3; g.add(coal); return true;
  }
  if (kind === 'gatearch') { /* M9j one of the Nine Gates: octagonal pillars on stepped footings with capitals, a curved upturned top beam over a tie beam, a keystone plaque; the inner arc stays the lamp */
    const st = 0x8a8478, dk = 0x6a6458, lt = 0xa8a294;
    for (const sx of [-1, 1]) { P.push(part(cyl(0.2, 0.24, 3.2, 8).translate(sx * 1.4, 1.75, 0), st), part(box(0.7, 0.18, 0.7).translate(sx * 1.4, 0.09, 0), dk), part(box(0.56, 0.14, 0.56).translate(sx * 1.4, 0.25, 0), lt), part(box(0.5, 0.16, 0.5).translate(sx * 1.4, 3.3, 0), lt));
      P.push(part(new THREE.SphereGeometry(0.14, 6, 4).scale(1.2, 0.5, 1).translate(sx * 1.75, 0.05, 0.3), 0x5f8a4a)); }
    const beam = new THREE.BoxGeometry(4.2, 0.26, 0.5, 12, 1, 1); { const q = beam.attributes.position; for (let i = 0; i < q.count; i++) { const x = q.getX(i); q.setY(i, q.getY(i) + 0.035 * x * x); } } beam.computeVertexNormals(); P.push(part(beam.translate(0, 3.55, 0), dk));
    P.push(part(box(3.3, 0.18, 0.36).translate(0, 2.95, 0), st), part(box(0.5, 0.42, 0.1).translate(0, 3.22, 0.2), lt), part(box(0.3, 0.06, 0.02).translate(0, 3.22, 0.26), 0x5a4a3a));
    g.add(body(P)); const arc = new THREE.Mesh(new THREE.TorusGeometry(1.15, 0.09, 6, 20, Math.PI), lamp); arc.position.y = 2.0; g.add(arc); return true;
  }
  return false;
}
