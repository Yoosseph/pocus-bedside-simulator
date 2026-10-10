/**
 * The curvilinear probe and its scan plane.
 *
 * Probe model (procedural, metres): the footprint is an arc of radius 60 mm spanning the
 * engine's 65° field (a 64 mm face), a tapered handle above it, the cable leaving the top, and
 * the indicator ridge — orange, like the orientation dot on the image — on the indicator side.
 * Local frame: origin at the centre of the face, +X toward the indicator, +Y out of the skin
 * (opposite the beam), +Z the elevation axis.
 *
 * Scan plane: the image sector drawn in 3D where the engine computes it, textured with the
 * live ultrasound image, so the 3D view and the screen always show the same plane. It is
 * built in engine millimetres and placed with the engine → world matrix (which includes the
 * engine frame's x reflection, hence double-sided).
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import type { FrameResult } from '../ultrasound/types';
import type { ProbeKind } from '../scans/registry';

const R = 0.06;
const HALF = (32.5 * Math.PI) / 180;
/** where the probe's own cable stub ends (local) and which way it leaves */
const CABLE_END = new THREE.Vector3(0, 0.225, 0.008);
const CABLE_DIR = new THREE.Vector3(0, 1, 0.3).normalize();
/** the grip glow's opacity: idle, hover, held */
const GLOW = [0.22, 0.5, 0.75] as const;

/** the phased array (cardiac sector) and the linear array (vascular, pleura): a flat face of
 * the given width (m), the head tapering up to the same handle */
function flatShape(w: number): THREE.Shape {
  const s = new THREE.Shape(), h = w / 2, bow = w > 0.03 ? 0.0006 : 0.0012;
  s.moveTo(-h, 0.002);
  s.quadraticCurveTo(0, -bow, h, 0.002);
  s.bezierCurveTo(h + 0.003, 0.016, 0.019, 0.04, 0.017, 0.06);
  s.lineTo(-0.017, 0.06);
  s.bezierCurveTo(-0.019, 0.04, -h - 0.003, 0.016, -h, 0.002);
  return s;
}

function faceShape(): THREE.Shape {
  // the head's outline in its XY plane: the convex arc face at the bottom, tapering sides up to the handle
  const s = new THREE.Shape();
  const w = R * Math.sin(HALF), y0 = R - R * Math.cos(HALF);
  s.moveTo(-w, y0);
  for (let k = 1; k <= 24; k++) {
    const a = -HALF + (2 * HALF * k) / 24;
    s.lineTo(R * Math.sin(a), R - R * Math.cos(a));
  }
  s.bezierCurveTo(w + 0.004, y0 + 0.02, 0.019, 0.045, 0.017, 0.06);
  s.lineTo(-0.017, 0.06);
  s.bezierCurveTo(-0.019, 0.045, -w - 0.004, y0 + 0.02, -w, y0);
  return s;
}

export class Probe {
  readonly group = new THREE.Group();
  readonly scan = new THREE.Group();
  /** meshes the pointer can grab */
  readonly grab: THREE.Object3D[] = [];
  /** the probe's solid parts (the mattress dent is sized from these, not the grab capsule) */
  readonly solid: THREE.Object3D[] = [];
  private fan: THREE.Mesh<THREE.BufferGeometry, THREE.MeshBasicMaterial>;
  private fanEdge: THREE.LineLoop;
  private texture: THREE.CanvasTexture | null = null;
  private texSize = '';
  private fanKey = '';

  constructor() {
    this.group.name = 'probe';
    const shell = new THREE.MeshPhysicalMaterial({ color: '#eef1f4', roughness: 0.32, clearcoat: 0.6, clearcoatRoughness: 0.25 });
    const grip = new THREE.MeshStandardMaterial({ color: '#3c4450', roughness: 0.65 });
    const lens = new THREE.MeshStandardMaterial({ color: '#2a2f36', roughness: 0.35, metalness: 0.1 });
    const accent = new THREE.MeshStandardMaterial({ color: '#f2ae2e', roughness: 0.4, emissive: '#5a3a00', emissiveIntensity: 0.4 });

    const head = new THREE.Mesh(this.headGeometry('curvilinear'), shell);
    const lensMesh = new THREE.Mesh(this.lensGeometry('curvilinear'), lens);
    this.head = head;
    this.lens = lensMesh;
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.085, 0.026, 4, 0.011), grip);
    handle.position.set(0, 0.1, 0);
    // the grip: a ribbed rubber sleeve in the accent colour round the middle of the handle, so
    // it is plain where the hand goes. Its glow (a back-face shell) brightens when the pointer
    // is over the probe and while the probe is held (setGrip).
    const sleeveMat = new THREE.MeshStandardMaterial({ color: '#1f8a9e', roughness: 0.7 });
    const sleeve = new THREE.Mesh(new RoundedBoxGeometry(0.0345, 0.052, 0.0285, 4, 0.0115), sleeveMat);
    sleeve.position.set(0, 0.1, 0);
    const ribs = new THREE.Group();
    for (let k = 0; k < 6; k++) {
      const rib = new THREE.Mesh(new RoundedBoxGeometry(0.0362, 0.0024, 0.0302, 2, 0.001), grip);
      rib.position.set(0, 0.0805 + k * 0.0078, 0);
      ribs.add(rib);
    }
    this.glowMat = new THREE.MeshBasicMaterial({ color: '#39d0e6', transparent: true, opacity: GLOW[0], side: THREE.BackSide, depthWrite: false, toneMapped: false });
    const glow = new THREE.Mesh(new RoundedBoxGeometry(0.046, 0.066, 0.04, 4, 0.016), this.glowMat);
    glow.position.set(0, 0.1, 0);
    glow.renderOrder = 2;
    // what the pointer grabs: a generous invisible capsule round the head and handle, so a
    // press that lands a few millimetres off the plastic still takes the probe
    const hit = new THREE.Mesh(new THREE.CapsuleGeometry(0.03, 0.11, 4, 12), new THREE.MeshBasicMaterial({ visible: false }));
    hit.position.set(0, 0.075, 0);
    hit.name = 'probe-hit';
    this.group.add(sleeve, ribs, glow, hit);
    sleeve.castShadow = true;
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.02, 0.028, 3, 0.008), shell);
    neck.position.set(0, 0.062, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 20), shell);
    cap.position.set(0, 0.155, 0);
    // indicator ridge on the +X side of the head
    const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.004, 0.026, 0.008, 2, 0.0018), accent);
    ridge.position.set(R * Math.sin(HALF) + 0.0045, 0.035, 0);
    ridge.rotation.z = -0.12;
    this.ridge = ridge;
    // cable: leaves the top and curves away
    // only the strain relief's few centimetres: the rest of the cable runs to the machine
    // (usMachine.ts cableTo, from cableEnd along cableDir)
    const cablePath = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.165, 0), new THREE.Vector3(0, 0.2, 0.002), CABLE_END.clone()]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cablePath, 12, 0.0045, 10, false), grip);
    for (const m of [head, lensMesh, handle, neck, cap, ridge, cable]) { m.castShadow = true; this.group.add(m); }
    this.grab.push(head, handle, neck, lensMesh, sleeve, hit);
    this.solid.push(head, handle, neck, lensMesh);

    // scan plane
    this.fan = new THREE.Mesh(new THREE.BufferGeometry(), new THREE.MeshBasicMaterial({
      color: '#ffffff', transparent: true, opacity: 0.94, side: THREE.DoubleSide, depthWrite: false, toneMapped: false,
    }));
    this.fan.renderOrder = 10;
    this.fanEdge = new THREE.LineLoop(new THREE.BufferGeometry(), new THREE.LineBasicMaterial({ color: '#7fd3ff', transparent: true, opacity: 0.85 }));
    this.fanEdge.renderOrder = 11;
    this.scan.add(this.fan, this.fanEdge);
    this.scan.matrixAutoUpdate = false;
    this.group.visible = false;
    this.scan.visible = false;
  }

  private glowMat!: THREE.MeshBasicMaterial;
  /** 0 idle, 1 the pointer is over it, 2 held */
  private gripState = 0;
  /** show where to hold: 0 idle, 1 hover, 2 held; true when the look changed (redraw) */
  setGrip(state: 0 | 1 | 2): boolean {
    if (state === this.gripState) return false;
    this.gripState = state;
    this.glowMat.opacity = GLOW[state];
    return true;
  }

  private head!: THREE.Mesh;
  private lens!: THREE.Mesh;
  private ridge!: THREE.Mesh;
  kind: ProbeKind = 'curvilinear';

  private headGeometry(kind: ProbeKind) {
    const shape = kind === 'curvilinear' ? faceShape() : flatShape(kind === 'linear' ? 0.046 : 0.024);
    const depth = kind === 'phased' ? 0.016 : kind === 'linear' ? 0.012 : 0.022;
    const g = new THREE.ExtrudeGeometry(shape, { depth, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 3, curveSegments: 16 });
    g.translate(0, 0, -depth / 2);
    return g;
  }
  private lensGeometry(kind: ProbeKind) {
    if (kind === 'curvilinear') {
      // the acoustic lens: a dark strip on the arc face
      const g = new THREE.CylinderGeometry(R + 0.0006, R + 0.0006, 0.02, 48, 1, true, -HALF, 2 * HALF);
      g.rotateX(Math.PI / 2);
      g.translate(0, R, 0);
      return g;
    }
    const w = kind === 'linear' ? 0.044 : 0.02, d = kind === 'linear' ? 0.009 : 0.013;
    const g = new THREE.BoxGeometry(w, 0.0016, d);
    g.translate(0, 0.0004, 0);
    return g;
  }
  /** the probe in the hand: curvilinear (abdominal), phased (cardiac), linear (vascular, pleura) */
  setKind(kind: ProbeKind) {
    if (kind === this.kind) return;
    this.kind = kind;
    this.head.geometry.dispose();
    this.head.geometry = this.headGeometry(kind);
    this.lens.geometry.dispose();
    this.lens.geometry = this.lensGeometry(kind);
    const x = kind === 'curvilinear' ? R * Math.sin(HALF) + 0.0045 : kind === 'linear' ? 0.0275 : 0.0155;
    this.ridge.position.set(x, kind === 'curvilinear' ? 0.035 : 0.022, 0);
    this.ridge.rotation.z = kind === 'curvilinear' ? -0.12 : -0.2;
  }

  /** the end of the probe's cable stub and its direction, world (the machine's cable joins it) */
  cableEnd(): { end: THREE.Vector3; dir: THREE.Vector3 } {
    this.group.updateMatrixWorld(true);
    return { end: CABLE_END.clone().applyMatrix4(this.group.matrixWorld), dir: CABLE_DIR.clone().transformDirection(this.group.matrixWorld) };
  }

  /** place the probe: contact point, beam direction (into the body) and indicator direction, world */
  place(contact: THREE.Vector3, beam: THREE.Vector3, indicator: THREE.Vector3) {
    const y = beam.clone().negate().normalize();
    const x = indicator.clone().sub(y.clone().multiplyScalar(indicator.dot(y))).normalize();
    const z = new THREE.Vector3().crossVectors(x, y);
    this.group.quaternion.setFromRotationMatrix(new THREE.Matrix4().makeBasis(x, y, z));
    this.group.position.copy(contact);
    this.group.visible = true;
  }

  /** the scan plane for a frame; `engineToWorld` maps engine millimetres to world */
  setFrame(f: FrameResult, image: HTMLCanvasElement, engineToWorld: THREE.Matrix4) {
    const key = `${f.depth}|${f.R}|${f.half}|${f.W}|${f.H}|${f.px}|${f.pxY ?? ''}|${f.lin ?? 0}`;
    if (key !== this.fanKey) { this.buildFan(f); this.fanKey = key; }
    // the pose: apex + n·y + L·x, as echo.js computes every pixel
    const { apex, n, L } = f.pose;
    const a = new THREE.Vector3(...apex), nn = new THREE.Vector3(...n), ll = new THREE.Vector3(...L);
    const nrm = new THREE.Vector3().crossVectors(ll, nn);
    const local = new THREE.Matrix4().makeBasis(ll, nn, nrm).setPosition(a);
    this.scan.matrix.multiplyMatrices(engineToWorld, local);
    this.scan.matrixWorldNeedsUpdate = true;
    // a texture's GPU storage is fixed at its first upload: when the canvas changes size (coarse
    // → settled → 2×/4×), a new texture is needed or the upload overflows (GL_INVALID_VALUE)
    const size = `${image.width}x${image.height}`;
    if (!this.texture || this.texture.image !== image || size !== this.texSize) {
      this.texSize = size;
      this.texture?.dispose();
      this.texture = new THREE.CanvasTexture(image);
      this.texture.colorSpace = THREE.SRGBColorSpace;
      this.texture.minFilter = THREE.LinearFilter;
      this.texture.generateMipmaps = false;
      this.fan.material.map = this.texture;
      this.fan.material.needsUpdate = true;
    }
    this.texture.needsUpdate = true;
    this.scan.visible = true;
  }

  /** the image's region (engine mm, apex-based x along L, y along the beam): an annular sector, or the linear array's rectangle */
  private buildFan(f: FrameResult) {
    const segA = 48, segR = 16, D = f.depth, halfW = (f.W * f.px) / 2, wmm = f.W * f.px, hmm = f.H * (f.pxY ?? f.px);
    const lin = f.lin || 0;
    const at = (i: number, j: number): [number, number] => {
      if (lin) return [-lin / 2 + (lin * i) / segA, (D * j) / segR];
      const rho = f.R + (D * j) / segR, ang = -f.half + (2 * f.half * i) / segA;
      return [rho * Math.sin(ang), rho * Math.cos(ang)];
    };
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= segR; j++) {
      for (let i = 0; i <= segA; i++) {
        const [x, y] = at(i, j);
        pos.push(x, y, 0);
        uv.push((x + halfW) / wmm, 1 - (y - f.yTop) / hmm);
      }
    }
    for (let j = 0; j < segR; j++) for (let i = 0; i < segA; i++) {
      const a = j * (segA + 1) + i, b = a + 1, c = a + segA + 1, d = c + 1;
      idx.push(a, c, b, b, c, d);
    }
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    this.fan.geometry.dispose();
    this.fan.geometry = g;
    const edge: number[] = [];
    for (let i = 0; i <= segA; i++) edge.push(...at(i, 0), 0);
    for (let i = segA; i >= 0; i--) edge.push(...at(i, segR), 0);
    this.fanEdge.geometry.dispose();
    this.fanEdge.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edge, 3));
  }

  hide() {
    this.group.visible = false;
    this.scan.visible = false;
  }
}
