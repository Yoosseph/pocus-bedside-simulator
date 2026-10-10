/**
 * The ultrasound machine the probe belongs to: a cart-based scanner at the head end of the bed,
 * on the patient's right (where the operator stands), brand-neutral and procedural.
 *
 * What it shows, from the floor up: a wheeled base with brakes; the tower (vents, a thermal
 * printer slot, three probe connector ports on its front, a storage bin); the console on a lift
 * column — trackball with its select keys, the big Freeze key, gain/depth knobs, the eight TGC
 * sliders, an alphanumeric keyboard, a touch screen; probe holders either side with the two
 * other probes (phased array, linear) parked and their cables looped down to their ports; a gel
 * bottle; the main monitor on an articulated arm showing the LIVE image the probe is making.
 *
 * The active probe's cable runs from its port to the probe in the hand (cableTo), sagging
 * between the bed and the cart. While no region is open the probe is parked in the left holder
 * and the cable loops down to it instead.
 *
 * Local frame: origin on the floor under the cart's centre, +Z the operator's side (front),
 * Y up; metres.
 */
import * as THREE from 'three';
import { Batch, barGeo, canvasTex, rboxGeo } from './kit';
import { BED } from './bed';

const SHELL = '#eef0f0';

function touchTexture() {
  return canvasTex(512, 320, (g) => {
    g.fillStyle = '#0d1418';
    g.fillRect(0, 0, 512, 320);
    const labels = ['B', 'M', 'Color', 'PW', 'Depth', 'Gain', 'Focus', 'Zoom', 'Preset', 'Measure', 'Calc', 'Report', 'Probe', 'Review', 'Store', 'Print'];
    g.font = 'bold 22px sans-serif';
    g.textAlign = 'center';
    g.textBaseline = 'middle';
    labels.forEach((t, k) => {
      const x = 16 + (k % 4) * 122, y = 16 + Math.floor(k / 4) * 74;
      g.fillStyle = k === 0 ? '#2f7fc1' : '#1f2c35';
      g.beginPath();
      g.roundRect(x, y, 110, 60, 10);
      g.fill();
      g.fillStyle = '#d8e6ef';
      g.fillText(t, x + 55, y + 31);
    });
  });
}

/** the monitor's UI round the image (static): header, side read-outs, the TGC curve */
function uiTexture() {
  return canvasTex(1024, 640, (g) => {
    g.fillStyle = '#020405';
    g.fillRect(0, 0, 1024, 640);
    g.fillStyle = '#0f1a22';
    g.fillRect(0, 0, 1024, 46);
    g.fillStyle = '#cfe2ee';
    g.font = 'bold 24px sans-serif';
    g.fillText('ABDOMEN   C5-1', 18, 31);
    g.textAlign = 'right';
    g.fillText('MI 1.1   TIs 0.4', 1006, 31);
    g.textAlign = 'left';
    g.font = '20px sans-serif';
    g.fillStyle = '#9fb6c4';
    ['Gain  52', 'DR  66', 'Freq  4.0 MHz', 'FR  28 Hz', 'Focus  ▸', 'Harm  On'].forEach((t, k) => g.fillText(t, 22, 110 + k * 40));
    g.strokeStyle = '#5a7686';
    g.lineWidth = 2;
    g.beginPath();
    for (let k = 0; k <= 8; k++) { const y = 120 + k * 52, x = 980 - Math.sin(k / 8 * Math.PI) * 18; if (k) g.lineTo(x, y); else g.moveTo(x, y); }
    g.stroke();
    g.fillStyle = '#0f1a22';
    g.fillRect(0, 594, 1024, 46);
    g.fillStyle = '#9fb6c4';
    g.fillText('Live', 18, 624);
  });
}

/** a parked probe (simplified): curvilinear, phased or linear head on the common handle */
function parkedProbe(kind: 'curvilinear' | 'phased' | 'linear', shell: THREE.Material, grip: THREE.Material, lens: THREE.Material): THREE.Group {
  const g = new THREE.Group();
  const handle = new THREE.Mesh(rboxGeo(0.032, 0.085, 0.026, 0.011), grip);
  handle.position.y = 0.1;
  const neck = new THREE.Mesh(rboxGeo(0.036, 0.02, 0.028, 0.008), shell);
  neck.position.y = 0.062;
  let head: THREE.Mesh;
  if (kind === 'curvilinear') {
    head = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.06, 0.024, 32, 1, false, -0.57, 1.14), shell);
    head.rotation.x = Math.PI / 2;
    head.position.y = 0.06;
    head.scale.set(1, 1, 1);
  } else {
    const w = kind === 'linear' ? 0.05 : 0.028;
    head = new THREE.Mesh(rboxGeo(w, 0.05, kind === 'linear' ? 0.014 : 0.018, 0.005), shell);
    head.position.y = 0.025;
  }
  const face = new THREE.Mesh(rboxGeo(kind === 'curvilinear' ? 0.06 : kind === 'linear' ? 0.048 : 0.024, 0.004, 0.016, 0.0015), lens);
  face.position.y = kind === 'curvilinear' ? 0.004 : 0.001;
  const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 16), shell);
  cap.position.y = 0.155;
  g.add(handle, neck, head, face, cap);
  g.traverse((o) => { (o as THREE.Mesh).castShadow = true; });
  return g;
}

export class UltrasoundMachine {
  readonly group = new THREE.Group();
  /** the active probe's port (world, after place) and the cable's way out of it */
  private port = new THREE.Vector3();
  private portOut = new THREE.Vector3();
  private cable: THREE.Mesh;
  private cableMat = new THREE.MeshStandardMaterial({ color: '#3c4450', roughness: 0.65 });
  private parked!: THREE.Group;
  private parkTop = new THREE.Vector3();
  private live: THREE.Mesh<THREE.PlaneGeometry, THREE.MeshBasicMaterial>;
  private liveTex: THREE.CanvasTexture | null = null;
  private liveSize = '';
  private lastEnd = new THREE.Vector3(1e9, 0, 0);
  private screenBox = { w: 0.47, h: 0.28 };

  constructor() {
    this.group.name = 'ultrasound-machine';
    this.cable = new THREE.Mesh(new THREE.BufferGeometry(), this.cableMat);
    this.cable.name = 'probe-cable';
    this.cable.castShadow = true;
    this.cable.frustumCulled = false;
    // world coordinates: kept out of the cart's transform
    this.cable.matrixAutoUpdate = false;
    const M = {
      shell: new THREE.MeshPhysicalMaterial({ color: SHELL, roughness: 0.38, clearcoat: 0.4, clearcoatRoughness: 0.4 }),
      grey: new THREE.MeshStandardMaterial({ color: '#b9c0c6', roughness: 0.45 }),
      dark: new THREE.MeshStandardMaterial({ color: '#2b3138', roughness: 0.55 }),
      key: new THREE.MeshStandardMaterial({ color: '#d9dde0', roughness: 0.5 }),
      keyDark: new THREE.MeshStandardMaterial({ color: '#4a525b', roughness: 0.5 }),
      accent: new THREE.MeshStandardMaterial({ color: '#2f7fc1', roughness: 0.45 }),
      freeze: new THREE.MeshStandardMaterial({ color: '#3a9a5b', roughness: 0.45, emissive: '#0d3a1c', emissiveIntensity: 0.6 }),
      steel: new THREE.MeshStandardMaterial({ color: '#c7ccd1', roughness: 0.28, metalness: 0.85 }),
      tire: new THREE.MeshStandardMaterial({ color: '#23272c', roughness: 0.85 }),
      ball: new THREE.MeshPhysicalMaterial({ color: '#1c2a3a', roughness: 0.15, clearcoat: 1 }),
      // (no `transmission`: it makes three.js draw the whole scene twice per frame)
      gel: new THREE.MeshPhysicalMaterial({ color: '#7fb8e8', roughness: 0.2, transparent: true, opacity: 0.9, clearcoat: 0.5 }),
      lens: new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.35 }),
      led: new THREE.MeshBasicMaterial({ color: '#7ad3ff', toneMapped: false }),
    };
    const b = new Batch();
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z);

    // ---------- base and casters
    b.add(rboxGeo(0.56, 0.08, 0.66, 0.035), M.grey, v(0, 0.14, 0));
    b.add(rboxGeo(0.58, 0.03, 0.68, 0.014), M.dark, v(0, 0.105, 0));
    for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
      const x = sx * 0.23, z = sz * 0.27;
      b.add(new THREE.CylinderGeometry(0.045, 0.045, 0.03, 24), M.tire, v(x, 0.045, z), new THREE.Euler(0, 0, Math.PI / 2));
      b.add(new THREE.CylinderGeometry(0.02, 0.02, 0.034, 16), M.steel, v(x, 0.045, z), new THREE.Euler(0, 0, Math.PI / 2));
      b.add(rboxGeo(0.044, 0.05, 0.06, 0.01), M.grey, v(x, 0.085, z - 0.01));
      // brake tabs on the front pair
      if (sz > 0) b.add(rboxGeo(0.04, 0.012, 0.05, 0.004), sx > 0 ? M.freeze : M.keyDark, v(x, 0.11, z + 0.045));
    }
    // ---------- tower
    b.add(rboxGeo(0.44, 0.52, 0.46, 0.04), M.shell, v(0, 0.44, -0.02));
    for (const sx of [-1, 1]) for (let k = 0; k < 7; k++) b.add(rboxGeo(0.004, 0.012, 0.3, 0.002), M.dark, v(sx * 0.221, 0.3 + k * 0.03, -0.04));
    // printer slot and a storage bin
    b.add(rboxGeo(0.2, 0.06, 0.02, 0.008), M.dark, v(0.08, 0.6, 0.21));
    b.add(rboxGeo(0.16, 0.004, 0.005, 0.001), M.keyDark, v(0.08, 0.62, 0.222));
    b.add(rboxGeo(0.3, 0.12, 0.012, 0.01), M.grey, v(0, 0.26, 0.215));
    // probe connector ports (front, left): three sockets, the first carries the active probe
    const ports: THREE.Vector3[] = [];
    for (let k = 0; k < 3; k++) {
      const p = v(-0.15 + k * 0.075, 0.47, 0.21);
      b.add(rboxGeo(0.06, 0.1, 0.02, 0.006), M.dark, p);
      b.add(rboxGeo(0.05, 0.085, 0.03, 0.008), M.keyDark, p.clone().add(v(0, 0, 0.022)));
      b.add(rboxGeo(0.012, 0.03, 0.008, 0.002), M.steel, p.clone().add(v(0.018, 0.02, 0.04)));
      ports.push(p.clone().add(v(0, -0.03, 0.04)));
    }
    // ---------- lift column and console
    b.add(rboxGeo(0.2, 0.12, 0.2, 0.02), M.dark, v(0, 0.76, -0.05));
    const tilt = new THREE.Euler(0.14, 0, 0);
    const deckY = 0.86;
    b.add(rboxGeo(0.66, 0.06, 0.48, 0.03), M.shell, v(0, deckY, 0.03), tilt);
    // the console's top surface, in its tilted frame
    const top = (x: number, z: number, up = 0) => {
      const p = v(x, 0.03 + up, z).applyEuler(tilt);
      return p.add(v(0, deckY, 0.03));
    };
    b.add(rboxGeo(0.6, 0.006, 0.42, 0.004), M.grey, top(0, 0, 0.002), tilt);
    // trackball, its ring and select keys
    b.add(new THREE.TorusGeometry(0.03, 0.006, 10, 32), M.keyDark, top(0, 0.1, 0.004), new THREE.Euler(Math.PI / 2 + 0.14, 0, 0));
    b.add(new THREE.SphereGeometry(0.025, 24, 16), M.ball, top(0, 0.1, 0.002));
    for (const sx of [-1, 1]) b.add(rboxGeo(0.04, 0.012, 0.03, 0.005), M.key, top(sx * 0.065, 0.1, 0.008), tilt);
    b.add(rboxGeo(0.06, 0.014, 0.04, 0.007), M.freeze, top(0.13, 0.16, 0.008), tilt);
    b.add(rboxGeo(0.045, 0.012, 0.03, 0.006), M.accent, top(-0.13, 0.16, 0.007), tilt);
    // knobs: gain (large), depth, focus, and a row of mode keys
    b.add(new THREE.CylinderGeometry(0.022, 0.024, 0.022, 24), M.keyDark, top(-0.13, 0.08, 0.012), tilt);
    for (const [x, z] of [[-0.2, 0.06], [-0.2, 0.13], [0.2, 0.06], [0.2, 0.13]]) b.add(new THREE.CylinderGeometry(0.014, 0.015, 0.018, 18), M.keyDark, top(x, z, 0.01), tilt);
    for (let k = 0; k < 6; k++) b.add(rboxGeo(0.034, 0.01, 0.022, 0.004), k === 0 ? M.accent : M.key, top(-0.12 + k * 0.048, 0.025, 0.006), tilt);
    // TGC slider bank (right)
    for (let k = 0; k < 8; k++) {
      b.add(rboxGeo(0.004, 0.003, 0.07, 0.001), M.dark, top(0.12 + k * 0.018, -0.06, 0.003), tilt);
      b.add(rboxGeo(0.012, 0.012, 0.01, 0.003), M.key, top(0.12 + k * 0.018, -0.06 + Math.sin(k / 7 * Math.PI) * 0.018, 0.009), tilt);
    }
    // keyboard (left/back)
    for (let r = 0; r < 4; r++) for (let c = 0; c < 10; c++) b.add(rboxGeo(0.014, 0.007, 0.013, 0.003), M.key, top(-0.27 + c * 0.0165 + (r % 2) * 0.006, -0.12 + r * 0.0165, 0.005), tilt);
    // touch screen at the back of the console
    const tsRot = new THREE.Euler(-0.55, 0, 0);
    const tsPos = v(0, deckY + 0.13, -0.17);
    b.add(rboxGeo(0.32, 0.21, 0.025, 0.012), M.dark, tsPos, tsRot);
    // front handle
    {
      const a = top(-0.25, 0.27, -0.01), c = top(0.25, 0.27, -0.01);
      const t = barGeo(a, c, 0.011); b.add(t.geo, M.steel, t.pos, t.rot);
      for (const p of [a, c]) { const s = barGeo(p, p.clone().add(v(0, 0, -0.06)), 0.009); b.add(s.geo, M.steel, s.pos, s.rot); }
    }
    // probe holders either side with the gel bottle
    const holders = [v(-0.37, deckY + 0.02, 0.06), v(0.37, deckY + 0.02, 0.06), v(0.37, deckY + 0.02, -0.08)];
    for (const h of holders) {
      b.add(new THREE.CylinderGeometry(0.03, 0.026, 0.07, 20, 1, true), M.grey, h);
      b.add(rboxGeo(0.06, 0.012, 0.06, 0.004), M.grey, h.clone().add(v(0, -0.035, 0)));
    }
    const gelP = v(-0.37, deckY + 0.02, -0.08);
    b.add(new THREE.CylinderGeometry(0.03, 0.026, 0.07, 20, 1, true), M.grey, gelP);
    b.add(new THREE.CylinderGeometry(0.026, 0.026, 0.13, 20), M.gel, gelP.clone().add(v(0, 0.04, 0)));
    b.add(new THREE.ConeGeometry(0.012, 0.035, 16), M.shell, gelP.clone().add(v(0, 0.122, 0)));
    // ---------- monitor post, arm and monitor
    const post = barGeo(v(0, deckY + 0.04, -0.22), v(0, deckY + 0.34, -0.22), 0.022);
    b.add(post.geo, M.grey, post.pos, post.rot);
    const arm = barGeo(v(0, deckY + 0.34, -0.22), v(0, deckY + 0.42, -0.12), 0.02);
    b.add(arm.geo, M.grey, arm.pos, arm.rot);
    const monC = v(0, deckY + 0.55, -0.1), monRot = new THREE.Euler(-0.08, 0, 0);
    b.add(rboxGeo(0.54, 0.36, 0.045, 0.018), M.dark, monC, monRot);
    b.add(rboxGeo(0.16, 0.1, 0.05, 0.012), M.dark, monC.clone().add(v(0, -0.02, -0.045)), monRot);
    // a power LED under the screen
    b.add(new THREE.CircleGeometry(0.003, 10), M.led, monC.clone().add(v(0.24, -0.163, 0.025)), monRot);
    // cable hooks on the tower's left side
    for (const z of [-0.12, 0.08]) b.add(new THREE.TorusGeometry(0.025, 0.006, 8, 16, Math.PI), M.grey, v(-0.23, 0.7, z), new THREE.Euler(0, Math.PI / 2, Math.PI / 2));
    this.group.add(b.build('us-machine-static'));

    // ---------- the screens (textured, not merged)
    const ui = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.31), new THREE.MeshBasicMaterial({ map: uiTexture(), toneMapped: false }));
    ui.position.copy(monC);
    ui.rotation.copy(monRot);
    ui.translateZ(0.0235);
    this.live = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), new THREE.MeshBasicMaterial({ color: '#ffffff', toneMapped: false }));
    this.live.position.copy(ui.position);
    this.live.rotation.copy(monRot);
    this.live.translateZ(0.0008);
    this.live.visible = false;
    const touch = new THREE.Mesh(new THREE.PlaneGeometry(0.29, 0.18), new THREE.MeshBasicMaterial({ map: touchTexture(), toneMapped: false }));
    touch.position.copy(tsPos);
    touch.rotation.copy(tsRot);
    touch.translateZ(0.0135);
    this.group.add(ui, this.live, touch);

    // ---------- parked probes with their cables looped down to their ports
    const pShell = new THREE.MeshPhysicalMaterial({ color: '#eef1f4', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const pGrip = this.cableMat;
    const kinds = ['curvilinear', 'phased', 'linear'] as const;
    kinds.forEach((kind, k) => {
      const h = holders[k];
      const p = parkedProbe(kind, pShell, pGrip, M.lens);
      // head down in the cup, the handle up; the cable leaves the top
      p.position.copy(h).add(v(0, -0.028, 0));
      this.group.add(p);
      const capTop = p.position.clone().add(v(0, 0.17, 0));
      if (k === 0) { this.parked = p; this.parkTop.copy(capTop); return; }
      const port = ports[k], side = Math.sign(h.x);
      const loop = new THREE.CatmullRomCurve3([
        capTop, capTop.clone().add(v(side * 0.03, 0.06, 0)), v(h.x + side * 0.1, deckY + 0.05, h.z + 0.04), v(h.x + side * 0.06, 0.42, h.z + 0.12), v(h.x * 0.6, 0.22, 0.32), v(port.x, 0.3, port.z + 0.12), port.clone().add(v(0, -0.02, 0.04)), port,
      ], false, 'centripetal');
      const t = new THREE.Mesh(new THREE.TubeGeometry(loop, 80, 0.0045, 8, false), this.cableMat);
      t.castShadow = true;
      this.group.add(t);
    });
    this.port.copy(ports[0]);
    this.portOut.copy(ports[0]).add(v(0, -0.06, 0.1));
    this.group.traverse((o) => { o.castShadow = o.castShadow || (o as THREE.Mesh).isMesh; });
  }

  /** stand the cart in the world (position on the floor, yaw) */
  place(x: number, z: number, yaw: number) {
    this.group.position.set(x, 0, z);
    this.group.rotation.y = yaw;
    this.group.updateMatrixWorld(true);
  }

  /** the live image on the monitor (null: the probe is parked, the screen shows its frame only) */
  setImage(image: HTMLCanvasElement | null) {
    if (!image) { this.live.visible = false; return; }
    const size = `${image.width}x${image.height}`;
    if (!this.liveTex || this.liveTex.image !== image || size !== this.liveSize) {
      this.liveSize = size;
      this.liveTex?.dispose();
      this.liveTex = new THREE.CanvasTexture(image);
      this.liveTex.colorSpace = THREE.SRGBColorSpace;
      this.liveTex.minFilter = THREE.LinearFilter;
      this.liveTex.generateMipmaps = false;
      this.live.material.map = this.liveTex;
      this.live.material.needsUpdate = true;
      // fit the image into the screen's image area (inside the UI's header, footer and read-outs)
      const aw = this.screenBox.w * 0.68, ah = this.screenBox.h * 0.8, a = image.width / image.height;
      const w = Math.min(aw, ah * a), h = w / a;
      this.live.scale.set(w, h, 1);
    }
    this.liveTex.needsUpdate = true;
    this.live.visible = true;
  }

  /**
   * The cable from the port to the probe in the hand: `end` is where the probe's own cable stub
   * ends and `dir` the stub's direction there (world); null parks the probe in its holder.
   * `surface(x, z)` is the top of whatever lies on the bed there (the patient's skin, the gown;
   * null off the patient): a cable that has to cross the patient lies over them instead of
   * passing through. Returns true when the cable was rebuilt.
   */
  cableTo(end: THREE.Vector3 | null, dir?: THREE.Vector3, surface?: (x: number, z: number) => number | null): boolean {
    this.group.updateMatrixWorld(true);
    const port = this.port.clone().applyMatrix4(this.group.matrixWorld);
    const out = this.portOut.clone().applyMatrix4(this.group.matrixWorld);
    const R = 0.0045, top = BED.mattressTop + R + 0.004;
    let pts: THREE.Vector3[];
    if (!end) {
      if (this.lastEnd.x === 1e9 + 1) return false;
      this.lastEnd.set(1e9 + 1, 0, 0);
      this.parked.visible = true;
      const topP = this.parkTop.clone().applyMatrix4(this.group.matrixWorld);
      const low = out.clone().add(new THREE.Vector3(0, -0.22, 0));
      const away = topP.clone().sub(port).setY(0).normalize();
      pts = [topP, topP.clone().add(new THREE.Vector3(0, 0.07, 0)).addScaledVector(away, 0.04), topP.clone().addScaledVector(away, 0.12).setY(topP.y - 0.05), low.clone().lerp(topP, 0.4).setY(0.3), low, out, port];
    } else {
      if (this.lastEnd.distanceToSquared(end) < 4e-6) return false;
      this.lastEnd.copy(end);
      this.parked.visible = false;
      const d = (dir ?? new THREE.Vector3(0, 1, 0)).clone().normalize();
      const a = end.clone().addScaledVector(d, 0.08);
      const side = Math.sign(port.x) || 1, edgeX = side * (BED.width / 2 + 0.07);
      const zEdge = a.z + (port.z - a.z) * 0.35;
      pts = [end.clone(), a];
      // a probe low on the far side from the cart (a flank: the handle points at the mattress)
      // takes the cable down to the mattress and round the head end, away from the window
      if (a.x * side < 0 && a.y < BED.mattressTop + 0.15 && Math.abs(a.x) > 0.12) {
        const headZ = -BED.length / 2 + 0.075, x0 = a.x + Math.sign(a.x) * 0.03;
        // on the mattress, or on the patient where they are in the way (the head, a shoulder)
        const lay = (x: number, z: number) => { const h = surface?.(x, z) ?? null; return new THREE.Vector3(x, Math.max(top, h == null ? top : h + R + 0.004), z); };
        pts.push(new THREE.Vector3(x0, Math.max(top, a.y - 0.02), a.z - 0.06));
        pts.push(lay(x0, (a.z + headZ) / 2));
        pts.push(lay(x0 * 0.6, headZ));
        pts.push(lay(0, headZ - 0.01));
        pts.push(lay(edgeX * 0.6, headZ));
        pts.push(new THREE.Vector3(edgeX, top - 0.01, headZ + 0.05));
        pts.push(new THREE.Vector3(edgeX + side * 0.08, 0.42, (headZ + out.z) / 2 + 0.1));
        pts.push(out, port);
        return this.setCurve(pts);
      }
      // across the bed to its edge on the cart's side, lying on whatever is there
      const n = 28, ys: number[] = [], xz: [number, number][] = [];
      for (let k = 1; k <= n; k++) {
        const t = k / n, x = THREE.MathUtils.lerp(a.x, edgeX, t), z = THREE.MathUtils.lerp(a.z, zEdge, t);
        const onBed = Math.abs(x) < BED.width / 2 && Math.abs(z) < BED.length / 2;
        const h = surface?.(x, z) ?? null;
        let y = THREE.MathUtils.lerp(a.y, top, t);
        if (onBed) y = Math.max(y, top);
        if (h != null) y = Math.max(y, h + R + 0.004);
        ys.push(y);
        xz.push([x, z]);
      }
      // rise ahead of a bulge rather than through it: each height is the highest of its neighbours
      const lifted = ys.map((_, k) => Math.max(...ys.slice(Math.max(0, k - 2), k + 3)));
      for (let k = 0; k < n; k += 2) pts.push(new THREE.Vector3(xz[k][0], lifted[k], xz[k][1]));
      // over the edge, sagging between the bed and the cart, up into the port
      pts.push(new THREE.Vector3(edgeX, top - 0.01, zEdge));
      pts.push(new THREE.Vector3(edgeX + side * 0.08, 0.42, (zEdge + out.z) / 2));
      pts.push(out, port);
    }
    return this.setCurve(pts);
  }

  private setCurve(pts: THREE.Vector3[]): boolean {
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    const geo = new THREE.TubeGeometry(curve, 140, 0.0045, 8, false);
    this.cable.geometry.dispose();
    this.cable.geometry = geo;
    return true;
  }

  /** the cable mesh (world coordinates; add it to the scene, not to the cart) */
  get cableMesh(): THREE.Mesh { return this.cable; }
}
