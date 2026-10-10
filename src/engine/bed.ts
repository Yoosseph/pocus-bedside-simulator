/**
 * Procedural ICU bed, Foley catheter and drainage bag (no external assets).
 * World frame: metres, Y up, the bed's long axis along Z with the head end at -Z; the
 * patient's right is -X.
 *
 * The bed: a sectioned mattress (back, seat, thigh, foot) on an aluminium deck, a low
 * chassis on two lift columns, swivel casters, moulded head and foot boards (the foot board
 * carries a small control display) and split side rails, lowered on both sides so a probe can
 * reach either flank. bedDetails() adds the small fittings (pedals, rail controls, CPR release,
 * IV pole and bag, hooks, tray, chart holder).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { Batch, barGeo, mergeStatic, rboxGeo } from './kit';

export const BED = {
  width: 0.92,
  length: 2.04,
  mattressTop: 0.64,
  mattressThick: 0.15,
};

export function fabricTexture(): THREE.CanvasTexture {
  // a fine woven fabric: low-contrast cross-hatch and noise, tiled
  const c = document.createElement('canvas');
  c.width = c.height = 256;
  const g = c.getContext('2d')!;
  g.fillStyle = '#808080';
  g.fillRect(0, 0, 256, 256);
  const img = g.getImageData(0, 0, 256, 256);
  for (let y = 0; y < 256; y++) for (let x = 0; x < 256; x++) {
    const weave = ((x >> 1) + (y >> 1)) % 2 ? 6 : -6;
    const v = 128 + weave + (Math.random() - 0.5) * 18;
    const k = (y * 256 + x) * 4;
    img.data[k] = img.data[k + 1] = img.data[k + 2] = v;
  }
  g.putImageData(img, 0, 0);
  const t = new THREE.CanvasTexture(c);
  t.wrapS = t.wrapT = THREE.RepeatWrapping;
  t.repeat.set(6, 12);
  return t;
}

// warm off-white plastics and linen: the studio backdrop is a cool light grey, so the bed reads
// against it by hue as well as by shading
const MAT = (() => {
  const bump = typeof document !== 'undefined' ? fabricTexture() : null;
  return {
    mattress: new THREE.MeshStandardMaterial({ color: '#c9d6e1', roughness: 0.88, bumpMap: bump, bumpScale: 0.6 }),
    sheet: new THREE.MeshStandardMaterial({ color: '#d8ccb8', roughness: 0.92, bumpMap: bump, bumpScale: 0.4 }),
    alu: new THREE.MeshStandardMaterial({ color: '#c4cad1', roughness: 0.32, metalness: 0.75 }),
    shell: new THREE.MeshPhysicalMaterial({ color: '#c9bda9', roughness: 0.36, clearcoat: 0.45, clearcoatRoughness: 0.35 }),
    trim: new THREE.MeshStandardMaterial({ color: '#8d99a6', roughness: 0.45 }),
    accent: new THREE.MeshStandardMaterial({ color: '#4b74c9', roughness: 0.45 }),
    dark: new THREE.MeshStandardMaterial({ color: '#2f343b', roughness: 0.6 }),
    tire: new THREE.MeshStandardMaterial({ color: '#23272c', roughness: 0.85 }),
    glass: new THREE.MeshPhysicalMaterial({ color: '#0d1116', roughness: 0.12, clearcoat: 1, metalness: 0.2 }),
  };
})();

// ------------------------------------------------------------------ the dent under the probe
/**
 * Where the probe presses into the mattress (the flanks' posterior-axillary approach points the
 * handle down at it), the mattress gives way instead of the probe passing through it: a dense
 * sheet top is pushed down around the probe (vertex shader), and the boxy sheet and mattress
 * below are cut away where the dent is (fragment shader). World frame.
 * uDent = (x, z, radius, depth); depth 0 = no dent.
 */
export const DENT = { uDent: { value: new THREE.Vector4(0, 0, 0.1, 0) } };
const DENT_GLSL = `uniform vec4 uDent;
float dentAt(vec2 xz) { return uDent.w <= 0.0 ? 0.0 : uDent.w * (1.0 - smoothstep(uDent.z * 0.35, uDent.z, distance(xz, uDent.xy))); }`;
/** the sheet top: displaced down by the dent */
function dentDisplace(m: THREE.MeshStandardMaterial) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDent = DENT.uDent;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', `${DENT_GLSL}\nvoid main() {`)
      // the dent's slope tilts the normal (the sheet's geometry is world-aligned: y up)
      .replace('#include <beginnormal_vertex>', `#include <beginnormal_vertex>
  { vec2 q = (modelMatrix * vec4(position, 1.0)).xz; float e = 0.004;
    objectNormal = normalize(vec3((dentAt(q + vec2(e, 0.0)) - dentAt(q - vec2(e, 0.0))) / (2.0 * e), 1.0, (dentAt(q + vec2(0.0, e)) - dentAt(q - vec2(0.0, e))) / (2.0 * e))); }`)
      .replace('#include <begin_vertex>', `#include <begin_vertex>
  { vec4 wp = modelMatrix * vec4(transformed, 1.0); transformed.y -= dentAt(wp.xz); }`);
  };
  m.customProgramCacheKey = () => 'dent-displace';
}
/** the boxes under the sheet top: cut away above the dent's surface */
function dentCut(m: THREE.MeshStandardMaterial, topY: number) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uDent = DENT.uDent;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vDentW;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vDentW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `${DENT_GLSL}
varying vec3 vDentW;
void main() {
  { float d = dentAt(vDentW.xz); if (d > 0.0005 && vDentW.y > ${topY.toFixed(5)} - d - 0.0006) discard; }`);
  };
  m.customProgramCacheKey = () => 'dent-cut';
}

function roundedRect(w: number, h: number, r: number, x = -w / 2, y = -h / 2): THREE.Shape {
  const s = new THREE.Shape();
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y);
  s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r);
  s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h);
  s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r);
  s.quadraticCurveTo(x, y, x + r, y);
  return s;
}
function holeRect(w: number, h: number, r: number, cx: number, cy: number): THREE.Path {
  const p = new THREE.Path();
  const x = cx - w / 2, y = cy - h / 2;
  p.moveTo(x + r, y);
  p.lineTo(x + w - r, y);
  p.quadraticCurveTo(x + w, y, x + w, y + r);
  p.lineTo(x + w, y + h - r);
  p.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  p.lineTo(x + r, y + h);
  p.quadraticCurveTo(x, y + h, x, y + h - r);
  p.lineTo(x, y + r);
  p.quadraticCurveTo(x, y, x + r, y);
  return p;
}
function panel(shape: THREE.Shape, depth: number, mat: THREE.Material, bevel = 0.008) {
  const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: bevel, bevelThickness: bevel, bevelSegments: 4, curveSegments: 14 });
  g.translate(0, 0, -depth / 2);
  const m = new THREE.Mesh(g, mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function rbox(w: number, h: number, d: number, r: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 4, r), mat);
  m.castShadow = true;
  m.receiveShadow = true;
  return m;
}
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, mat: THREE.Material) {
  const m = new THREE.Mesh(new THREE.CylinderGeometry(r, r, a.distanceTo(b), 18), mat);
  m.position.copy(a).add(b).multiplyScalar(0.5);
  m.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  m.castShadow = true;
  return m;
}

function caster(): THREE.Group {
  const g = new THREE.Group();
  const wheel = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.03, 28), MAT.tire);
  wheel.rotation.z = Math.PI / 2;
  wheel.position.y = 0.05;
  const hub = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, 0.034, 20), MAT.alu);
  hub.rotation.z = Math.PI / 2;
  hub.position.y = 0.05;
  const fork = rbox(0.05, 0.05, 0.06, 0.012, MAT.shell);
  fork.position.set(0, 0.095, -0.012);
  const stem = bar(new THREE.Vector3(0, 0.11, 0), new THREE.Vector3(0, 0.15, 0), 0.012, MAT.alu);
  for (const m of [wheel, hub, fork, stem]) { m.castShadow = true; g.add(m); }
  return g;
}

export function buildBed(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bed';
  const { width: W, length: L, mattressTop: top, mattressThick: t } = BED;

  // ---------- mattress: four sections, back to foot, with seams between them
  const sections = [0.7, 0.26, 0.42, 0.62];
  const gap = 0.006;
  const total = sections.reduce((a, b) => a + b, 0) + gap * (sections.length - 1);
  let z = -total / 2;
  for (const len of sections) {
    const m = rbox(W, t, len, 0.045, MAT.mattress);
    m.position.set(0, top - t / 2, z + len / 2);
    m.name = 'mattress';
    g.add(m);
    z += len + gap;
  }
  // a fitted sheet over the top, tucked down the sides
  const sheetTop = top - 0.013 + 0.0175;
  const cutSheet = MAT.sheet.clone(), cutMattress = MAT.mattress.clone();
  dentCut(cutSheet, sheetTop + 0.0004);
  dentCut(cutMattress, sheetTop + 0.0004);
  g.traverse((o) => { if (o.name === 'mattress') (o as THREE.Mesh).material = cutMattress; });
  const sheet = rbox(W + 0.006, 0.035, total + 0.006, 0.016, cutSheet);
  sheet.position.set(0, top - 0.013, 0);
  // its top as a dense surface that can dent (1 cm grid, inside the rounded edges)
  const topMat = MAT.sheet.clone();
  dentDisplace(topMat);
  const topGeo = new THREE.PlaneGeometry(W - 0.03, total - 0.03, Math.round((W - 0.03) / 0.01), Math.round((total - 0.03) / 0.01));
  topGeo.rotateX(-Math.PI / 2);
  const sheetTopMesh = new THREE.Mesh(topGeo, topMat);
  sheetTopMesh.position.set(0, sheetTop + 0.0004, 0);
  sheetTopMesh.receiveShadow = true;
  sheetTopMesh.name = 'sheet-top';
  g.add(sheet, sheetTopMesh);

  // ---------- deck and chassis
  const deckY = top - t - 0.02;
  for (const sx of [-1, 1]) g.add(bar(new THREE.Vector3(sx * (W / 2 - 0.015), deckY, -L / 2 + 0.06), new THREE.Vector3(sx * (W / 2 - 0.015), deckY, L / 2 - 0.06), 0.018, MAT.alu));
  for (const zz of [-L / 2 + 0.08, -0.25, 0.3, L / 2 - 0.08]) g.add(bar(new THREE.Vector3(-W / 2 + 0.015, deckY, zz), new THREE.Vector3(W / 2 - 0.015, deckY, zz), 0.014, MAT.alu));
  const deckPan = rbox(W - 0.04, 0.012, L - 0.12, 0.004, MAT.trim);
  deckPan.position.set(0, deckY + 0.012, 0);
  g.add(deckPan);
  // lift columns (bellows look) on a covered chassis
  for (const zz of [-0.55, 0.55]) {
    const col = rbox(0.16, deckY - 0.26, 0.14, 0.03, MAT.shell);
    col.position.set(0, 0.26 + (deckY - 0.26) / 2, zz);
    g.add(col);
    for (let k = 1; k < 5; k++) {
      const ring = rbox(0.165, 0.008, 0.145, 0.003, MAT.trim);
      ring.position.set(0, 0.26 + ((deckY - 0.26) * k) / 5, zz);
      g.add(ring);
    }
  }
  const chassis = rbox(W - 0.1, 0.1, L - 0.32, 0.04, MAT.shell);
  chassis.position.set(0, 0.21, 0);
  const stripe = rbox(W - 0.098, 0.012, L - 0.318, 0.004, MAT.accent);
  stripe.position.set(0, 0.235, 0);
  g.add(chassis, stripe);
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const c = caster();
    c.position.set(sx * (W / 2 - 0.1), 0, sz * (L / 2 - 0.2));
    g.add(c);
  }

  // ---------- head board (taller) and foot board (with the control display)
  const head = new THREE.Group();
  const hs = roundedRect(W + 0.08, 0.62, 0.07);
  hs.holes.push(holeRect(0.46, 0.06, 0.03, 0, 0.21));
  const hb = panel(hs, 0.03, MAT.shell);
  const hTrim = panel(roundedRect(W + 0.02, 0.05, 0.025), 0.034, MAT.trim, 0.004);
  hTrim.position.y = -0.27;
  head.add(hb, hTrim);
  head.position.set(0, top + 0.06, -L / 2 - 0.035);
  g.add(head);

  const foot = new THREE.Group();
  const fs = roundedRect(W + 0.08, 0.46, 0.07);
  fs.holes.push(holeRect(0.4, 0.055, 0.0275, 0, 0.14));
  const fb = panel(fs, 0.03, MAT.shell);
  const screen = rbox(0.24, 0.1, 0.012, 0.012, MAT.glass);
  screen.position.set(0, -0.05, 0.024);
  // a few status lights on the display
  const leds = new THREE.Group();
  ['#45c27a', '#45c27a', '#f2ae2e', '#4b74c9'].forEach((col, k) => {
    const led = new THREE.Mesh(new THREE.CircleGeometry(0.0055, 16), new THREE.MeshBasicMaterial({ color: col, toneMapped: false }));
    led.position.set(-0.07 + k * 0.035, -0.05, 0.0312);
    leds.add(led);
  });
  const readout = new THREE.Mesh(new THREE.PlaneGeometry(0.1, 0.022), new THREE.MeshBasicMaterial({ color: '#6fd0ff', transparent: true, opacity: 0.55, toneMapped: false }));
  readout.position.set(0.035, -0.022, 0.0312);
  foot.add(fb, screen, leds, readout);
  foot.position.set(0, top - 0.02, L / 2 + 0.035);
  g.add(foot);
  // corner bumpers
  for (const sx of [-1, 1]) for (const zz of [-L / 2 - 0.035, L / 2 + 0.035]) {
    const b = new THREE.Mesh(new THREE.CylinderGeometry(0.035, 0.035, 0.05, 24), MAT.dark);
    b.position.set(sx * (W / 2 + 0.03), deckY, zz);
    b.castShadow = true;
    g.add(b);
  }

  // ---------- split side rails, lowered on both sides
  for (const sx of [-1, 1]) {
    for (const [z0, z1] of [[-0.9, -0.16], [0.08, 0.78]] as const) {
      const len = z1 - z0;
      const shp = roundedRect(len, 0.17, 0.045);
      const n = Math.max(2, Math.round(len / 0.2));
      const span = (len - 0.08) / n;
      for (let k = 0; k < n; k++) shp.holes.push(holeRect(span - 0.03, 0.08, 0.025, -len / 2 + 0.04 + span * (k + 0.5), 0.0));
      const rail = panel(shp, 0.022, MAT.shell, 0.006);
      rail.rotation.y = Math.PI / 2;
      rail.position.set(sx * (W / 2 + 0.035), top - 0.17, (z0 + z1) / 2);
      rail.name = sx < 0 ? 'rail-right' : 'rail-left';
      g.add(rail);
      // the arms that hold the lowered rail to the deck
      for (const zz of [z0 + 0.08, z1 - 0.08]) g.add(bar(new THREE.Vector3(sx * (W / 2 + 0.035), top - 0.17, zz), new THREE.Vector3(sx * (W / 2 - 0.01), deckY, zz), 0.01, MAT.alu));
    }
  }
  g.add(bedDetails(deckY, total));
  // one draw call per material instead of one per piece; the sheet's dented top stays its own
  // (its shader displaces a dense grid)
  return mergeStatic(g, (m) => m.name === 'sheet-top');
}

/**
 * The small things that make it read as a real ICU bed (merged per material, kit.ts Batch):
 * the mattress's zip seam and carry handles, the rails' latch levers and the patient/nurse
 * control pads on the head rails, the central brake/steer pedals at both ends, the red CPR
 * release by the back section, a backrest angle scale, drainage-bag hooks along the deck, an
 * under-deck tray, IV pole sockets at the head corners with an IV pole and a saline bag on the
 * patient's left, and a chart holder on the foot board.
 */
function bedDetails(deckY: number, mattressLen: number): THREE.Group {
  const { width: W, length: L, mattressTop: top, mattressThick: t } = BED;
  const b = new Batch();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);
  const M = {
    seam: new THREE.MeshStandardMaterial({ color: '#8ea3b5', roughness: 0.8 }),
    strap: new THREE.MeshStandardMaterial({ color: '#7d93a6', roughness: 0.85 }),
    red: new THREE.MeshStandardMaterial({ color: '#c8443a', roughness: 0.45 }),
    green: new THREE.MeshStandardMaterial({ color: '#3f9a5c', roughness: 0.45 }),
    key: new THREE.MeshStandardMaterial({ color: '#dfe3e6', roughness: 0.5 }),
    bag: new THREE.MeshPhysicalMaterial({ color: '#eef6fb', roughness: 0.15, transparent: true, opacity: 0.55, depthWrite: false, clearcoat: 1 }),
    fluid: new THREE.MeshPhysicalMaterial({ color: '#cfe8f6', roughness: 0.1, transparent: true, opacity: 0.6, depthWrite: false }),
    line: new THREE.MeshStandardMaterial({ color: '#e8eef2', roughness: 0.3, transparent: true, opacity: 0.8 }),
    paper: new THREE.MeshStandardMaterial({ color: '#f6f4ec', roughness: 0.9 }),
  };
  const add = (geo: THREE.BufferGeometry, mat: THREE.Material, p: THREE.Vector3, r?: THREE.Euler) => b.add(geo, mat, p, r);
  const barB = (a: THREE.Vector3, c: THREE.Vector3, r: number, mat: THREE.Material) => { const q = barGeo(a, c, r); b.add(q.geo, mat, q.pos, q.rot); };

  // mattress: the zip seam round its side and two carry handles each side
  const mid = top - t * 0.55;
  for (const sx of [-1, 1]) {
    add(rboxGeo(0.006, 0.006, mattressLen - 0.06, 0.002), M.seam, v(sx * (W / 2 + 0.001), mid, 0));
    for (const zz of [-0.45, 0.45]) add(rboxGeo(0.01, 0.025, 0.16, 0.006), M.strap, v(sx * (W / 2 + 0.006), mid - 0.025, zz));
  }
  for (const zz of [-mattressLen / 2, mattressLen / 2]) add(rboxGeo(W - 0.06, 0.006, 0.006, 0.002), M.seam, v(0, mid, zz + Math.sign(zz) * 0.001));

  // rails: latch levers under each rail, control pads on the head rails' outer faces
  for (const sx of [-1, 1]) {
    for (const zc of [-0.53, 0.43]) add(rboxGeo(0.02, 0.025, 0.09, 0.008), sx < 0 ? M.red : M.key, v(sx * (W / 2 + 0.045), top - 0.27, zc));
    const pad = v(sx * (W / 2 + 0.05), top - 0.16, -0.55);
    add(rboxGeo(0.012, 0.09, 0.16, 0.01), MAT.trim, pad);
    for (let r = 0; r < 2; r++) for (let c = 0; c < 4; c++) add(rboxGeo(0.006, 0.022, 0.026, 0.004), c === 3 && r === 0 ? M.red : M.key, pad.clone().add(v(sx * 0.008, 0.02 - r * 0.035, -0.055 + c * 0.037)));
  }

  // central brake (red) and steer (green) pedals, both ends of the chassis, both sides
  for (const zz of [-L / 2 + 0.17, L / 2 - 0.17]) {
    barB(v(-W / 2 + 0.06, 0.09, zz), v(W / 2 - 0.06, 0.09, zz), 0.012, MAT.alu);
    for (const sx of [-1, 1]) {
      add(rboxGeo(0.07, 0.022, 0.05, 0.008), M.red, v(sx * (W / 2 - 0.02), 0.09, zz + 0.03));
      add(rboxGeo(0.07, 0.022, 0.05, 0.008), M.green, v(sx * (W / 2 - 0.02), 0.09, zz - 0.03));
    }
  }

  // CPR release (red handle) on the patient's right by the back section, and the angle scale
  add(rboxGeo(0.03, 0.05, 0.12, 0.012), M.red, v(-(W / 2 + 0.015), deckY + 0.01, -0.62));
  add(rboxGeo(0.004, 0.05, 0.14, 0.003), MAT.dark, v(-(W / 2 + 0.003), deckY + 0.075, -0.3));
  for (let k = 0; k < 7; k++) add(rboxGeo(0.0035, 0.002, 0.012, 0.0008), M.key, v(-(W / 2 + 0.006), deckY + 0.055 + k * 0.006, -0.3));

  // drainage-bag hooks along the deck edge
  for (const sx of [-1, 1]) for (const zz of [-0.2, 0.15, 0.6]) add(new THREE.TorusGeometry(0.012, 0.0025, 6, 12, Math.PI), MAT.alu, v(sx * (W / 2 + 0.008), deckY - 0.025, zz), new THREE.Euler(0, Math.PI / 2, Math.PI));

  // under-deck tray (wire basket at the foot end)
  add(rboxGeo(W - 0.22, 0.012, 0.42, 0.004), MAT.trim, v(0, 0.33, 0.62));
  for (const sx of [-1, 1]) barB(v(sx * (W / 2 - 0.11), 0.33, 0.41), v(sx * (W / 2 - 0.11), 0.39, 0.41), 0.004, MAT.alu);

  // IV pole sockets at the head corners; a pole with a saline bag in the patient's left one
  for (const sx of [-1, 1]) add(new THREE.CylinderGeometry(0.016, 0.016, 0.06, 16), MAT.dark, v(sx * (W / 2 + 0.03), deckY + 0.02, -L / 2 - 0.035));
  const px = W / 2 + 0.03, pz = -L / 2 - 0.035;
  barB(v(px, deckY, pz), v(px, 1.55, pz), 0.011, MAT.alu);
  barB(v(px, 1.55, pz), v(px, 2.02, pz), 0.008, MAT.alu);
  add(new THREE.CylinderGeometry(0.014, 0.014, 0.03, 16), MAT.dark, v(px, 1.55, pz));
  for (let k = 0; k < 4; k++) {
    const a = (k / 4) * Math.PI * 2 + Math.PI / 4;
    const tip = v(px + Math.cos(a) * 0.07, 2.0, pz + Math.sin(a) * 0.07);
    barB(v(px, 2.0, pz), tip, 0.004, MAT.alu);
    add(new THREE.TorusGeometry(0.012, 0.003, 6, 12, Math.PI), MAT.alu, tip.clone().add(v(0, -0.01, 0)), new THREE.Euler(0, -a, Math.PI));
  }
  const bagC = v(px + 0.07, 1.86, pz);
  add(rboxGeo(0.11, 0.2, 0.035, 0.03), M.bag, bagC);
  add(rboxGeo(0.095, 0.15, 0.026, 0.02), M.fluid, bagC.clone().add(v(0, -0.02, 0)));
  add(rboxGeo(0.06, 0.04, 0.003, 0.002), M.paper, bagC.clone().add(v(0, 0.03, 0.019)));
  add(new THREE.CylinderGeometry(0.008, 0.008, 0.05, 12), M.line, bagC.clone().add(v(0, -0.13, 0)));
  add(new THREE.CylinderGeometry(0.009, 0.006, 0.05, 12), M.bag, bagC.clone().add(v(0, -0.18, 0)));
  // the giving set, looped and clipped to the pole (not run to the patient)
  const set = new THREE.CatmullRomCurve3([bagC.clone().add(v(0, -0.2, 0)), v(px + 0.06, 1.45, pz + 0.02), v(px + 0.02, 1.1, pz + 0.06), v(px - 0.01, 1.25, pz + 0.03), v(px + 0.005, 1.3, pz)]);
  b.add(new THREE.TubeGeometry(set, 60, 0.0018, 6, false), M.line);

  // a chart holder on the foot board
  add(rboxGeo(0.24, 0.3, 0.012, 0.01), MAT.trim, v(0.18, top + 0.12, L / 2 + 0.07), new THREE.Euler(-0.08, 0, 0));
  add(rboxGeo(0.21, 0.27, 0.004, 0.002), M.paper, v(0.18, top + 0.12, L / 2 + 0.077), new THREE.Euler(-0.08, 0, 0));
  return b.build('bed-details');
}

/** Urine drainage bag hanging from the patient's right foot rail, with the catheter to the patient. */
export class FoleyKit {
  readonly group = new THREE.Group();
  private urine: THREE.Mesh;
  private tube: THREE.Mesh | null = null;
  // no `transmission`: with it three.js draws the whole scene a second time every frame (into a
  // transmission target) while the tube is visible; transparency gives the same look here
  private tubeMat = new THREE.MeshPhysicalMaterial({ color: '#f3e7bd', roughness: 0.2, transparent: true, opacity: 0.8, clearcoat: 0.6 });
  readonly bagPort: THREE.Vector3;
  private static readonly BAG = { w: 0.2, h: 0.27, d: 0.035 };
  /** the drainage tube's radius (m) */
  static readonly R = 0.0035;
  /** the routed centreline (world), kept for fitting it under the gown */
  private path: THREE.Vector3[] = [];
  private yTop: number;

  constructor() {
    this.group.name = 'foley';
    const { w, h, d } = FoleyKit.BAG;
    const x = -(BED.width / 2 + 0.075);
    this.yTop = BED.mattressTop - 0.1;
    const z = 0.43;
    const bag = new THREE.Mesh(
      new RoundedBoxGeometry(d, h, w, 5, 0.016),
      new THREE.MeshPhysicalMaterial({ color: '#f0f5f8', roughness: 0.12, clearcoat: 1, transparent: true, opacity: 0.4, depthWrite: false }),
    );
    bag.position.set(x, this.yTop - h / 2, z);
    bag.renderOrder = 3;
    this.urine = new THREE.Mesh(
      new RoundedBoxGeometry(d * 0.72, 1, w * 0.9, 2, 0.006),
      new THREE.MeshPhysicalMaterial({ color: '#e5bd3e', roughness: 0.2, transparent: true, opacity: 0.88, clearcoat: 0.5 }),
    );
    this.urine.position.set(x, 0, z);
    const marks = new THREE.Group();
    const markMat = new THREE.MeshBasicMaterial({ color: '#5c6672' });
    for (let k = 1; k <= 10; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.0015, 0.0012, k % 5 === 0 ? 0.045 : 0.025), markMat);
      m.position.set(x - d / 2 - 0.0012, this.yTop - h + (h * 0.9 * k) / 10, z + w / 2 - 0.035);
      marks.add(m);
    }
    const hookMat = new THREE.MeshStandardMaterial({ color: '#9aa4ae', roughness: 0.3, metalness: 0.6 });
    for (const dz of [-w / 2 + 0.03, w / 2 - 0.03]) {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.02, 0.003, 8, 24, Math.PI * 1.3), hookMat);
      hook.position.set(x + 0.016, this.yTop + 0.032, z + dz);
      hook.rotation.y = Math.PI / 2;
      marks.add(hook);
    }
    const valve = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.05, 12), new THREE.MeshStandardMaterial({ color: '#d9534f', roughness: 0.5 }));
    valve.position.set(x, this.yTop - h - 0.02, z + w / 2 - 0.03);
    this.bagPort = new THREE.Vector3(x, this.yTop + 0.004, z - w / 2 + 0.035);
    this.group.add(bag, this.urine, marks, valve);
    this.setFill(0.35);
  }

  /** 0…1 of the bag's height filled with urine */
  setFill(f: number) {
    const { h } = FoleyKit.BAG;
    const hh = Math.max(0.004, h * 0.92 * THREE.MathUtils.clamp(f, 0, 1));
    this.urine.scale.y = hh;
    this.urine.position.y = this.yTop - h + 0.008 + hh / 2;
    this.urine.visible = f > 0.005;
  }

  /**
   * Route the catheter from the urethral meatus (world) to the bag. It leaves the meatus along
   * `dir` (the urethra's axis), lies on the front of the patient's right thigh (where it is taped
   * in practice), runs over the thigh's outer side onto the mattress, to the mattress edge on the
   * patient's right (under the gown, when it is on), then down to the bag on the rail.
   *
   * `height` is the topmost skin under a world point (arms left out); with it every point of the
   * route is kept on top of the skin, so the tube never passes through a thigh. Without it (the
   * skin not loaded yet) the route is a rough one.
   */
  connect(meatus: THREE.Vector3, dir: THREE.Vector3, height?: (x: number, z: number) => number | null) {
    if (this.tube) { this.group.remove(this.tube); this.tube.geometry.dispose(); }
    const R = FoleyKit.R, LIFT = R + 0.0015, top = BED.mattressTop + R + 0.001;
    const p0 = this.bagPort.clone(), d = dir.clone().normalize();
    const out = meatus.clone().addScaledVector(d, 0.014);
    const h = (x: number, z: number) => (height ? height(x, z) : null);
    // the right thigh's crest at a given z: the highest skin on the patient's right (world -x)
    const crest = (z: number) => {
      let best: { x: number; y: number } | null = null;
      for (let x = -0.02; x > -0.3; x -= 0.004) { const y = h(x, z); if (y != null && (!best || y > best.y)) best = { x, y }; }
      return best;
    };
    // the thigh's outer edge at z: walking out from the crest until the skin drops to the mattress
    const outer = (z: number, from: number) => {
      let x = from;
      for (; x > -BED.width / 2 + 0.03; x -= 0.004) { const y = h(x, z); if (y == null || y < BED.mattressTop + 0.025) break; }
      return x;
    };
    const ctrl: THREE.Vector3[] = [meatus.clone(), out];
    let edgeZ = meatus.z + 0.3;
    if (height) {
      // along the crest of the thigh, a little toward its inner side, from the groin for ~15 cm:
      // the crest's x fitted by a straight line (a crest found per sample wanders with the muscle
      // bellies, and the tube would wander with it)
      const zs = [0.07, 0.11, 0.15, 0.19].map((k) => meatus.z + k);
      const found = zs.map((z) => ({ z, c: crest(z) })).filter((q) => q.c) as { z: number; c: { x: number; y: number } }[];
      if (found.length >= 2) {
        const n = found.length, mz = found.reduce((a, q) => a + q.z, 0) / n, mx = found.reduce((a, q) => a + q.c.x, 0) / n;
        const b = found.reduce((a, q) => a + (q.z - mz) * (q.c.x - mx), 0) / (found.reduce((a, q) => a + (q.z - mz) ** 2, 0) || 1);
        for (const q of found) {
          const x = mx + b * (q.z - mz) + 0.015;
          ctrl.push(new THREE.Vector3(x, (h(x, q.z) ?? q.c.y) + LIFT, q.z));
        }
      }
      // over the outer side, onto the mattress. Beyond the thigh's outline seen from above (xo)
      // nothing of the thigh is higher than 2.5 cm over the mattress, so the tube comes down there
      const zL = meatus.z + 0.24, c = crest(zL);
      if (c) {
        const xo = outer(zL, c.x);
        ctrl.push(new THREE.Vector3((c.x + xo) / 2, (h((c.x + xo) / 2, zL) ?? top) + LIFT, zL + 0.01));
        ctrl.push(new THREE.Vector3(xo - R - 0.006, Math.max(top, c.y - 0.03), zL + 0.02));
        ctrl.push(new THREE.Vector3(xo - 0.035, top, zL + 0.05));
      }
      edgeZ = zL + 0.06;
    } else {
      ctrl.push(new THREE.Vector3(meatus.x, top, meatus.z + 0.16));
    }
    const edge = new THREE.Vector3(-(BED.width / 2) + 0.02, top, edgeZ);
    ctrl.push(edge, new THREE.Vector3(-(BED.width / 2) - 0.035, BED.mattressTop - 0.03, (p0.z + edge.z) / 2), p0.clone().add(new THREE.Vector3(0.0, 0.08, -0.03)), p0);
    // densify and keep every point on top of the skin (and of the mattress, on the bed)
    const rough = new THREE.CatmullRomCurve3(ctrl, false, 'centripetal');
    const pts = rough.getSpacedPoints(160);
    if (height) {
      for (let i = 3; i < pts.length; i++) {
        const q = pts[i];
        if (Math.abs(q.x) < BED.width / 2 - 0.01) {
          const y = h(q.x, q.z);
          if (y != null) q.y = Math.max(q.y, y + LIFT);
          q.y = Math.max(q.y, top);
        }
      }
    }
    this.path = pts;
    this.build(pts);
  }

  private build(pts: THREE.Vector3[]) {
    if (this.tube) { this.group.remove(this.tube); this.tube.geometry.dispose(); }
    this.tube = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts, false, 'centripetal'), 220, FoleyKit.R, 12, false), this.tubeMat);
    this.tube.castShadow = true;
    this.tube.name = 'catheter';
    this.group.add(this.tube);
  }

  /**
   * Keep the tube under the gown: where the cloth (its lowest height over a point, world) is
   * less than the tube's top plus 2 mm above it, the tube goes down. The skin is at least 12 mm
   * under the cloth, so there is room between them.
   */
  under(cloth: (x: number, z: number) => number | null) {
    if (!this.path.length) return;
    const pts = this.path.map((p) => p.clone());
    let n = 0;
    for (let i = 2; i < pts.length; i++) {
      const c = cloth(pts[i].x, pts[i].z);
      if (c == null) continue;
      const max = c - FoleyKit.R - 0.002;
      if (pts[i].y > max) { pts[i].y = Math.max(BED.mattressTop + FoleyKit.R, max); n++; }
    }
    if (n) this.build(pts);
  }
}
