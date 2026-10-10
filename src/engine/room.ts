/**
 * The emergency-department bay around the bed (procedural, no external assets): vinyl floor
 * with a coved skirting, two-tone walls with a crash rail, a tiled ceiling with LED panels, the
 * headwall behind the bed (medical gas outlets, sockets, suction, oxygen flowmeter, a vitals
 * monitor on an arm, sharps and glove boxes, a clock), a privacy curtain on its ceiling track,
 * a crash cart and a counter with wall cupboards, an examination light folded up near the
 * ceiling.
 *
 * Kept light on purpose (the scene must stay quick on laptops): every static piece is merged
 * per material (kit.ts Batch), the walls face inward only (seen from outside they vanish, so an
 * orbit beyond the room still sees the bed), and nothing here casts real-time shadows.
 *
 * World frame as bed.ts: metres, Y up, the bed's long axis along Z with the head at -Z; the
 * patient's right is -X.
 */
import * as THREE from 'three';
import { Batch, barGeo, canvasTex, rboxGeo, rng } from './kit';

/** the room's inside: x and z extents (m), ceiling height */
export const ROOM = { x0: -3.3, x1: 3.3, z0: -1.95, z1: 4.4, h: 2.85 };

const WALL = '#e8ebe8', WAINSCOT = '#cfdcd8', RAIL = '#b7c2c6';

function floorTexture() {
  return canvasTex(512, 512, (g) => {
    const r = rng(7);
    g.fillStyle = '#d3d1c9';
    g.fillRect(0, 0, 512, 512);
    // the fleck of a homogeneous hospital vinyl
    for (let k = 0; k < 9000; k++) {
      const v = r();
      g.fillStyle = v < 0.45 ? 'rgba(120,118,110,0.22)' : v < 0.8 ? 'rgba(250,250,246,0.35)' : 'rgba(150,160,170,0.25)';
      const s = 1 + r() * 2.2;
      g.fillRect(r() * 512, r() * 512, s, s);
    }
    // the welded seams between sheets (2 m apart; the texture spans 2 m)
    g.fillStyle = 'rgba(90,90,85,0.18)';
    g.fillRect(0, 0, 512, 1.5);
  }, [3.3, 3.2]);
}

function ceilingTexture() {
  return canvasTex(256, 256, (g) => {
    const r = rng(3);
    g.fillStyle = '#f1f1ee';
    g.fillRect(0, 0, 256, 256);
    for (let k = 0; k < 1600; k++) { g.fillStyle = `rgba(150,150,145,${0.08 + r() * 0.1})`; g.fillRect(r() * 256, r() * 256, 1.2, 1.2); }
    // the T-bar grid: one 60 cm tile per texture
    g.fillStyle = '#d9dad6';
    g.fillRect(0, 0, 256, 5);
    g.fillRect(0, 0, 5, 256);
  }, [11, 10.6]);
}

/** the vitals monitor's screen: ECG, SpO2 and respiration traces with their numbers (static) */
function monitorTexture() {
  return canvasTex(512, 320, (g) => {
    g.fillStyle = '#05080b';
    g.fillRect(0, 0, 512, 320);
    const trace = (y: number, col: string, f: (t: number) => number) => {
      g.strokeStyle = col;
      g.lineWidth = 2.2;
      g.beginPath();
      for (let x = 8; x < 360; x++) { const v = f(x); if (x === 8) g.moveTo(x, y - v); else g.lineTo(x, y - v); }
      g.stroke();
    };
    const ecg = (x: number) => {
      const t = (x % 70) / 70;
      if (t < 0.08) return Math.sin(t / 0.08 * Math.PI) * 5;
      if (t < 0.16) return 0;
      if (t < 0.18) return -6;
      if (t < 0.21) return 38;
      if (t < 0.24) return -10;
      if (t < 0.42) return 0;
      if (t < 0.56) return Math.sin((t - 0.42) / 0.14 * Math.PI) * 8;
      return 0;
    };
    trace(70, '#3ee07a', ecg);
    trace(160, '#3fc7ff', (x) => { const t = (x % 70) / 70; return t < 0.3 ? Math.sin(t / 0.3 * Math.PI) * 22 : Math.max(0, Math.sin((t - 0.3) / 0.7 * Math.PI) * 9 - 2); });
    trace(250, '#f3d34a', (x) => Math.sin(x / 38) * 14);
    g.font = 'bold 54px sans-serif';
    g.textAlign = 'right';
    g.fillStyle = '#3ee07a'; g.fillText('78', 500, 92);
    g.fillStyle = '#3fc7ff'; g.fillText('97', 500, 178);
    g.fillStyle = '#f3d34a'; g.font = 'bold 40px sans-serif'; g.fillText('16', 500, 262);
    g.font = '20px sans-serif';
    g.fillStyle = '#3ee07a'; g.fillText('HR', 420, 40);
    g.fillStyle = '#3fc7ff'; g.fillText('SpO2', 430, 126);
    g.fillStyle = '#f3d34a'; g.fillText('RR', 420, 218);
    g.fillStyle = '#e8e8e8'; g.font = 'bold 30px sans-serif'; g.textAlign = 'left'; g.fillText('NIBP 124/78', 12, 308);
    g.strokeStyle = '#1d2a33'; g.lineWidth = 1;
    for (const y of [110, 200, 285]) { g.beginPath(); g.moveTo(0, y); g.lineTo(512, y); g.stroke(); }
  });
}

function clockTexture() {
  return canvasTex(256, 256, (g) => {
    g.fillStyle = '#fbfbf8';
    g.beginPath(); g.arc(128, 128, 124, 0, Math.PI * 2); g.fill();
    g.strokeStyle = '#2b2f33';
    for (let k = 0; k < 60; k++) {
      const a = (k / 60) * Math.PI * 2, r0 = k % 5 ? 112 : 100;
      g.lineWidth = k % 5 ? 2 : 6;
      g.beginPath(); g.moveTo(128 + Math.sin(a) * r0, 128 - Math.cos(a) * r0); g.lineTo(128 + Math.sin(a) * 118, 128 - Math.cos(a) * 118); g.stroke();
    }
    const hand = (a: number, len: number, w: number, col: string) => { g.strokeStyle = col; g.lineWidth = w; g.lineCap = 'round'; g.beginPath(); g.moveTo(128, 128); g.lineTo(128 + Math.sin(a) * len, 128 - Math.cos(a) * len); g.stroke(); };
    hand((10.2 / 12) * Math.PI * 2, 62, 9, '#22262a');
    hand((10 / 60) * Math.PI * 2, 92, 6, '#22262a');
    hand((38 / 60) * Math.PI * 2, 100, 2, '#d0402f');
  });
}

/** a pleated curtain: a sine-folded strip hanging from the track */
function curtainGeo(len: number, h: number, folds: number, depth: number) {
  const nx = Math.max(8, Math.round(folds * 8)), ny = 6;
  const pos: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let j = 0; j <= ny; j++) for (let i = 0; i <= nx; i++) {
    const u = i / nx, v = j / ny;
    pos.push(u * len, -v * h, Math.sin(u * folds * Math.PI * 2) * depth * (1 - 0.15 * v));
    uv.push(u * len, 1 - v * h);
  }
  for (let j = 0; j < ny; j++) for (let i = 0; i < nx; i++) {
    const a = j * (nx + 1) + i, b = a + 1, c = a + nx + 1, d = c + 1;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  return g;
}

export function buildRoom(): { group: THREE.Group; floor: THREE.Mesh } {
  const room = new THREE.Group();
  room.name = 'er-room';
  const { x0, x1, z0, z1, h } = ROOM;
  const W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2;

  const M = {
    wall: new THREE.MeshStandardMaterial({ color: WALL, roughness: 0.92 }),
    wainscot: new THREE.MeshStandardMaterial({ color: WAINSCOT, roughness: 0.85 }),
    rail: new THREE.MeshStandardMaterial({ color: RAIL, roughness: 0.5 }),
    skirting: new THREE.MeshStandardMaterial({ color: '#8f9a9b', roughness: 0.6 }),
    ceiling: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, map: ceilingTexture() }),
    led: new THREE.MeshBasicMaterial({ color: '#fbfcff', toneMapped: false }),
    ledFrame: new THREE.MeshStandardMaterial({ color: '#e2e4e6', roughness: 0.4, metalness: 0.3 }),
    steel: new THREE.MeshStandardMaterial({ color: '#c7ccd1', roughness: 0.28, metalness: 0.85 }),
    plastic: new THREE.MeshStandardMaterial({ color: '#eceeee', roughness: 0.45 }),
    darkPlastic: new THREE.MeshStandardMaterial({ color: '#3a4047', roughness: 0.5 }),
    o2: new THREE.MeshStandardMaterial({ color: '#2e9a52', roughness: 0.45 }),
    air: new THREE.MeshStandardMaterial({ color: '#e8c234', roughness: 0.45 }),
    vac: new THREE.MeshStandardMaterial({ color: '#f4f4f2', roughness: 0.4 }),
    red: new THREE.MeshStandardMaterial({ color: '#b5463e', roughness: 0.5 }),
    yellow: new THREE.MeshStandardMaterial({ color: '#f2c230', roughness: 0.5 }),
    blue: new THREE.MeshStandardMaterial({ color: '#3d6fb8', roughness: 0.5 }),
    cabinet: new THREE.MeshStandardMaterial({ color: '#f4f2ee', roughness: 0.5 }),
    counter: new THREE.MeshStandardMaterial({ color: '#9aa3a8', roughness: 0.35 }),
    clear: new THREE.MeshPhysicalMaterial({ color: '#dfe9ee', roughness: 0.1, transparent: true, opacity: 0.45, depthWrite: false }),
    curtain: new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.95, side: THREE.DoubleSide, map: canvasTex(128, 128, (g) => {
      g.fillStyle = '#c8dde3'; g.fillRect(0, 0, 128, 128);
      g.fillStyle = 'rgba(255,255,255,0.35)';
      for (let x = 0; x < 128; x += 32) g.fillRect(x, 0, 12, 128);
      g.fillStyle = '#e9f2f4'; g.fillRect(0, 0, 128, 22);
    }, [1, 1]) }),
  };
  const b = new Batch();
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

  // ---------- floor (its own mesh: it takes the contact shadow)
  const floorMat = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, map: floorTexture() });
  const floor = new THREE.Mesh(new THREE.PlaneGeometry(W, D), floorMat);
  floor.rotation.x = -Math.PI / 2;
  floor.position.set(cx, -0.002, cz);
  floor.receiveShadow = true;
  floor.name = 'floor';

  // ---------- walls: inward-facing planes, a mint lower band, the crash rail and a coved skirting
  const walls: { p: THREE.Vector3; ry: number; len: number }[] = [
    { p: v(cx, 0, z0), ry: 0, len: W },           // head wall, faces +z
    { p: v(cx, 0, z1), ry: Math.PI, len: W },     // foot wall
    { p: v(x0, 0, cz), ry: Math.PI / 2, len: D }, // patient's right
    { p: v(x1, 0, cz), ry: -Math.PI / 2, len: D },// patient's left
  ];
  for (const w of walls) {
    const rot = new THREE.Euler(0, w.ry, 0);
    const n = new THREE.Vector3(0, 0, 1).applyEuler(rot);
    const at = (y: number, out: number) => w.p.clone().addScaledVector(n, out).setY(y);
    b.add(new THREE.PlaneGeometry(w.len, h - 1.05), M.wall, at(1.05 + (h - 1.05) / 2, 0), rot);
    b.add(new THREE.PlaneGeometry(w.len, 1.05), M.wainscot, at(0.525, 0.001), rot);
    b.add(rboxGeo(w.len, 0.12, 0.035, 0.012), M.rail, at(0.92, 0.02), rot);
    b.add(rboxGeo(w.len, 0.1, 0.012, 0.004), M.skirting, at(0.05, 0.006), rot);
  }

  // ---------- ceiling: tiles and four LED panels
  const ceil = new THREE.PlaneGeometry(W, D);
  b.add(ceil, M.ceiling, v(cx, h, cz), new THREE.Euler(Math.PI / 2, 0, 0));
  for (const [px, pz] of [[-1.5, -0.6], [1.5, -0.6], [-1.5, 2.2], [1.5, 2.2]]) {
    b.add(rboxGeo(0.62, 0.025, 1.22, 0.006), M.ledFrame, v(px, h - 0.012, pz));
    b.add(new THREE.PlaneGeometry(0.58, 1.18), M.led, v(px, h - 0.026, pz), new THREE.Euler(Math.PI / 2, 0, 0));
  }

  // ---------- the headwall unit behind the bed (z0)
  const hz = z0 + 0.06;
  b.add(rboxGeo(2.6, 0.32, 0.11, 0.03), M.plastic, v(0, 1.42, hz));
  b.add(rboxGeo(2.62, 0.035, 0.115, 0.01), M.blue, v(0, 1.27, hz + 0.003));
  b.add(rboxGeo(2.4, 0.07, 0.07, 0.02), M.plastic, v(0, 1.98, z0 + 0.04)); // reading light
  b.add(new THREE.PlaneGeometry(2.3, 0.03), M.led, v(0, 1.95, z0 + 0.076), new THREE.Euler(-0.5, 0, 0));
  // gas outlets: oxygen ×2, air, vacuum on each side of the bed head
  const outlet = (x: number, mat: THREE.Material) => {
    b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 24), mat, v(x, 1.46, hz + 0.065), new THREE.Euler(Math.PI / 2, 0, 0));
    b.add(new THREE.CylinderGeometry(0.012, 0.014, 0.02, 16), M.steel, v(x, 1.46, hz + 0.08), new THREE.Euler(Math.PI / 2, 0, 0));
  };
  [[-1.15, M.o2], [-1.03, M.air], [-0.91, M.vac], [0.71, M.o2], [0.83, M.air], [0.95, M.vac]].forEach(([x, m]) => outlet(x as number, m as THREE.Material));
  // sockets and the nurse call
  for (const x of [-0.45, -0.32, 0.32, 0.45]) {
    b.add(rboxGeo(0.08, 0.08, 0.015, 0.008), M.vac, v(x, 1.36, hz + 0.062));
    b.add(rboxGeo(0.034, 0.034, 0.006, 0.003), M.darkPlastic, v(x, 1.36, hz + 0.071));
  }
  b.add(rboxGeo(0.07, 0.1, 0.02, 0.01), M.red, v(0, 1.4, hz + 0.065));
  // oxygen flowmeter (patient's left) with its tube
  b.add(rboxGeo(0.05, 0.05, 0.05, 0.01), M.steel, v(0.71, 1.46, hz + 0.12));
  b.add(new THREE.CylinderGeometry(0.018, 0.018, 0.16, 18), M.clear, v(0.71, 1.57, hz + 0.13));
  b.add(new THREE.CylinderGeometry(0.008, 0.008, 0.02, 12), M.o2, v(0.71, 1.66, hz + 0.13));
  // suction regulator and canister (patient's right)
  b.add(rboxGeo(0.07, 0.09, 0.05, 0.012), M.steel, v(-0.91, 1.52, hz + 0.12));
  b.add(new THREE.CylinderGeometry(0.03, 0.03, 0.012, 20), M.vac, v(-0.91, 1.53, hz + 0.152), new THREE.Euler(Math.PI / 2, 0, 0));
  b.add(rboxGeo(0.02, 0.32, 0.02, 0.006), M.steel, v(-0.91, 1.1, hz + 0.05));
  b.add(new THREE.CylinderGeometry(0.075, 0.07, 0.24, 28), M.clear, v(-0.91, 1.0, hz + 0.12));
  b.add(new THREE.CylinderGeometry(0.078, 0.078, 0.03, 28), M.blue, v(-0.91, 1.135, hz + 0.12));
  // sharps container, glove dispenser, sanitiser
  b.add(rboxGeo(0.2, 0.26, 0.14, 0.015), M.yellow, v(1.55, 1.25, z0 + 0.08));
  b.add(rboxGeo(0.21, 0.04, 0.15, 0.01), M.red, v(1.55, 1.395, z0 + 0.08));
  for (let k = 0; k < 3; k++) b.add(rboxGeo(0.26, 0.13, 0.09, 0.008), M.vac, v(1.55, 1.58 + k * 0.145, z0 + 0.05));
  for (let k = 0; k < 3; k++) b.add(rboxGeo(0.12, 0.022, 0.006, 0.004), [M.blue, M.darkPlastic, M.o2][k], v(1.55, 1.6 + k * 0.145, z0 + 0.097));
  b.add(rboxGeo(0.1, 0.2, 0.08, 0.02), M.plastic, v(-1.5, 1.35, z0 + 0.05));
  b.add(new THREE.CylinderGeometry(0.012, 0.012, 0.03, 12), M.steel, v(-1.5, 1.23, z0 + 0.08));
  // the clock (face is a separate textured mesh below)
  b.add(new THREE.CylinderGeometry(0.16, 0.16, 0.04, 40), M.darkPlastic, v(0, 2.42, z0 + 0.02), new THREE.Euler(Math.PI / 2, 0, 0));

  // ---------- vitals monitor on a wall arm (patient's left of the bed head)
  const mon = { x: 0.95, y: 1.82, z: z0 + 0.42 };
  b.add(rboxGeo(0.1, 0.16, 0.02, 0.01), M.plastic, v(1.15, 1.85, z0 + 0.015));
  {
    const a1 = barGeo(v(1.15, 1.85, z0 + 0.03), v(1.08, 1.84, z0 + 0.22), 0.016);
    b.add(a1.geo, M.steel, a1.pos, a1.rot);
    const a2 = barGeo(v(1.08, 1.84, z0 + 0.22), v(mon.x, mon.y, mon.z - 0.06), 0.014);
    b.add(a2.geo, M.steel, a2.pos, a2.rot);
  }
  const monRot = new THREE.Euler(-0.12, -0.28, 0);
  b.add(rboxGeo(0.42, 0.3, 0.06, 0.02), M.darkPlastic, v(mon.x, mon.y, mon.z), monRot);

  // ---------- curtain track (U round the bay) and the curtain on the patient's left, half drawn
  const tr = { x0: -1.75, x1: 1.85, z0: z0 + 0.25, z1: 2.15, y: h - 0.04 };
  for (const [a, c] of [[v(tr.x0, tr.y, tr.z1), v(tr.x1, tr.y, tr.z1)], [v(tr.x1, tr.y, tr.z0), v(tr.x1, tr.y, tr.z1)], [v(tr.x0, tr.y, tr.z0), v(tr.x0, tr.y, tr.z1)]] as const) {
    const t = barGeo(a, c, 0.012, 8);
    b.add(t.geo, M.steel, t.pos, t.rot);
  }
  const curtainH = h - 0.62;
  b.add(curtainGeo(1.6, curtainH, 7, 0.05), M.curtain, v(tr.x1, tr.y - 0.06, tr.z0 + 0.15), new THREE.Euler(0, -Math.PI / 2, 0));
  b.add(curtainGeo(0.45, curtainH, 5, 0.06), M.curtain, v(tr.x1 - 0.45, tr.y - 0.06, tr.z1), new THREE.Euler(0, 0, 0));
  b.add(curtainGeo(0.35, curtainH, 4, 0.06), M.curtain, v(tr.x0, tr.y - 0.06, tr.z0 + 0.1), new THREE.Euler(0, -Math.PI / 2, 0));

  // ---------- crash cart against the patient's left wall
  {
    const cx2 = x1 - 0.32, cz2 = -0.65;
    b.add(rboxGeo(0.55, 0.95, 0.75, 0.03), M.red, v(cx2, 0.6, cz2));
    b.add(rboxGeo(0.6, 0.04, 0.8, 0.015), M.darkPlastic, v(cx2, 1.09, cz2));
    for (let k = 0; k < 5; k++) {
      b.add(rboxGeo(0.012, 0.15, 0.68, 0.004), M.darkPlastic, v(cx2 - 0.28, 0.25 + k * 0.17, cz2));
      b.add(rboxGeo(0.02, 0.025, 0.24, 0.008), M.steel, v(cx2 - 0.295, 0.27 + k * 0.17, cz2));
    }
    for (const sz of [-1, 1]) for (const sx of [-1, 1]) b.add(new THREE.CylinderGeometry(0.04, 0.04, 0.03, 18), M.darkPlastic, v(cx2 + sx * 0.2, 0.04, cz2 + sz * 0.3), new THREE.Euler(0, 0, Math.PI / 2));
    // defibrillator on top
    b.add(rboxGeo(0.34, 0.22, 0.3, 0.03), M.yellow, v(cx2, 1.22, cz2 - 0.12));
    b.add(rboxGeo(0.2, 0.13, 0.01, 0.01), M.darkPlastic, v(cx2 - 0.172, 1.25, cz2 - 0.12), new THREE.Euler(0, Math.PI / 2, 0));
  }
  // ---------- counter with a sink and wall cupboards (patient's left wall, toward the foot)
  {
    const wx = x1 - 0.32, z = 1.55, len = 1.8;
    b.add(rboxGeo(0.6, 0.86, len, 0.01), M.cabinet, v(wx, 0.45, z));
    b.add(rboxGeo(0.64, 0.035, len + 0.04, 0.008), M.counter, v(wx, 0.9, z));
    for (let k = 0; k < 4; k++) b.add(rboxGeo(0.012, 0.12, 0.012, 0.004), M.steel, v(wx - 0.305, 0.72, z - len / 2 + 0.22 + k * 0.45));
    b.add(rboxGeo(0.4, 0.02, 0.5, 0.01), M.steel, v(wx - 0.02, 0.915, z + 0.4));
    { const t = barGeo(v(wx + 0.2, 0.92, z + 0.4), v(wx + 0.2, 1.15, z + 0.4), 0.012); b.add(t.geo, M.steel, t.pos, t.rot); }
    { const t = barGeo(v(wx + 0.2, 1.15, z + 0.4), v(wx + 0.02, 1.13, z + 0.4), 0.01); b.add(t.geo, M.steel, t.pos, t.rot); }
    b.add(rboxGeo(0.36, 0.7, len, 0.01), M.cabinet, v(x1 - 0.18, 1.85, z));
    for (let k = 0; k < 4; k++) b.add(rboxGeo(0.012, 0.66, 0.43, 0.004), M.plastic, v(x1 - 0.365, 1.85, z - len / 2 + 0.225 + k * 0.45));
    // supply bins on the counter
    for (let k = 0; k < 3; k++) b.add(rboxGeo(0.2, 0.12, 0.28, 0.01), [M.blue, M.vac, M.o2][k], v(wx + 0.12, 0.98, z - 0.6 + k * 0.3));
  }

  // ---------- examination light, folded up toward the ceiling over the patient's left
  {
    const base = v(0.9, h, 0.2);
    const t1 = barGeo(base, v(0.9, h - 0.35, 0.2), 0.025);
    b.add(t1.geo, M.plastic, t1.pos, t1.rot);
    const t2 = barGeo(v(0.9, h - 0.35, 0.2), v(1.35, h - 0.42, 0.55), 0.02);
    b.add(t2.geo, M.plastic, t2.pos, t2.rot);
    b.add(new THREE.CylinderGeometry(0.2, 0.17, 0.08, 36), M.plastic, v(1.35, h - 0.5, 0.55));
    b.add(new THREE.CircleGeometry(0.16, 36), M.led, v(1.35, h - 0.541, 0.55), new THREE.Euler(Math.PI / 2, 0, 0));
  }

  const statics = b.build('er-room-static', { cast: false, receive: false });
  // textured details that are not merged
  const monitor = new THREE.Mesh(new THREE.PlaneGeometry(0.37, 0.23), new THREE.MeshBasicMaterial({ map: monitorTexture(), toneMapped: false }));
  monitor.position.set(mon.x, mon.y, mon.z);
  monitor.rotation.copy(monRot);
  monitor.translateZ(0.031);
  const clock = new THREE.Mesh(new THREE.CircleGeometry(0.15, 40), new THREE.MeshBasicMaterial({ map: clockTexture() }));
  clock.position.set(0, 2.42, z0 + 0.041);
  for (const m of [monitor, clock]) { m.updateMatrix(); m.matrixAutoUpdate = false; }
  room.add(floor, statics, monitor, clock);
  return { group: room, floor };
}
