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

const R = 0.06;
const HALF = (32.5 * Math.PI) / 180;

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

    const head = new THREE.Mesh(new THREE.ExtrudeGeometry(faceShape(), { depth: 0.022, bevelEnabled: true, bevelSize: 0.0025, bevelThickness: 0.0025, bevelSegments: 3, curveSegments: 16 }), shell);
    head.geometry.translate(0, 0, -0.011);
    // the acoustic lens: a dark strip on the arc face
    const lensGeo = new THREE.CylinderGeometry(R + 0.0006, R + 0.0006, 0.02, 48, 1, true, -HALF, 2 * HALF);
    lensGeo.rotateX(Math.PI / 2);
    lensGeo.translate(0, R, 0);
    const lensMesh = new THREE.Mesh(lensGeo, lens);
    const handle = new THREE.Mesh(new RoundedBoxGeometry(0.032, 0.085, 0.026, 4, 0.011), grip);
    handle.position.set(0, 0.1, 0);
    const neck = new THREE.Mesh(new RoundedBoxGeometry(0.036, 0.02, 0.028, 3, 0.008), shell);
    neck.position.set(0, 0.062, 0);
    const cap = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.012, 0.03, 20), shell);
    cap.position.set(0, 0.155, 0);
    // indicator ridge on the +X side of the head
    const ridge = new THREE.Mesh(new RoundedBoxGeometry(0.004, 0.026, 0.008, 2, 0.0018), accent);
    ridge.position.set(R * Math.sin(HALF) + 0.0045, 0.035, 0);
    ridge.rotation.z = -0.12;
    // cable: leaves the top and curves away
    const cablePath = new THREE.CatmullRomCurve3([new THREE.Vector3(0, 0.165, 0), new THREE.Vector3(0, 0.23, 0.01), new THREE.Vector3(0.02, 0.3, 0.06), new THREE.Vector3(0.06, 0.34, 0.16)]);
    const cable = new THREE.Mesh(new THREE.TubeGeometry(cablePath, 40, 0.0045, 10, false), grip);
    for (const m of [head, lensMesh, handle, neck, cap, ridge, cable]) { m.castShadow = true; this.group.add(m); }
    this.grab.push(head, handle, neck, lensMesh);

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
    const key = `${f.depth}|${f.R}|${f.half}|${f.W}|${f.H}|${f.px}`;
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

  /** the image's annular sector (engine mm, apex-based x along L, y along the beam) */
  private buildFan(f: FrameResult) {
    const segA = 48, segR = 16, D = f.depth, halfW = (f.W * f.px) / 2, hmm = f.H * f.px;
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    for (let j = 0; j <= segR; j++) {
      const rho = f.R + (D * j) / segR;
      for (let i = 0; i <= segA; i++) {
        const ang = -f.half + (2 * f.half * i) / segA;
        const x = rho * Math.sin(ang), y = rho * Math.cos(ang);
        pos.push(x, y, 0);
        uv.push((x + halfW) / (f.W * f.px), 1 - (y - f.yTop) / hmm);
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
    for (let i = 0; i <= segA; i++) { const ang = -f.half + (2 * f.half * i) / segA; edge.push(f.R * Math.sin(ang), f.R * Math.cos(ang), 0); }
    for (let i = segA; i >= 0; i--) { const ang = -f.half + (2 * f.half * i) / segA; edge.push((f.R + D) * Math.sin(ang), (f.R + D) * Math.cos(ang), 0); }
    this.fanEdge.geometry.dispose();
    this.fanEdge.geometry = new THREE.BufferGeometry().setAttribute('position', new THREE.Float32BufferAttribute(edge, 3));
  }

  hide() {
    this.group.visible = false;
    this.scan.visible = false;
  }
}
