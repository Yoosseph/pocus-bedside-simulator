/**
 * The ultrasound engine's own solids in the 3D cut-away (Phase 4/5).
 *
 * The meshes cannot agree with the image everywhere: the BodyParts3D ribs are not the engine's
 * rib bands (whose shadows the flank images show), and the bladder's size, shape and Foley
 * balloon are case parameters. Inside the inspected window the scene shows what the image is
 * computed from instead:
 *   - flanks: the engine's rib bands (10 mm, 30 mm pitch, oblique), drawn only inside the
 *     cut-away sphere; the mesh ribs are hidden there (Anatomy.setReplaced);
 *   - suprapubic: the engine's bladder (the case's shape and volume) with its wall see-through,
 *     the Foley balloon and shaft when the case has one, and the catheter on to the meatus;
 *     the mesh bladder is hidden.
 * Geometry arrives in engine millimetres (EngineSolids) and is placed with the engine → world
 * matrix (which includes the engine frame's reflection, hence double-sided materials).
 */
import * as THREE from 'three';
import type { EngineSolids } from '../ultrasound/types';
import { styleFor } from './styles';

/** fragments outside the world sphere uClip (xyz centre, w radius; w ≤ 0: no clip) are dropped */
function clipToSphere(m: THREE.Material, clip: { value: THREE.Vector4 }, key: string) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClip = clip;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vClipW;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vClipW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec4 uClip;
varying vec3 vClipW;
void main() {
  if (uClip.w > 0.0 && distance(vClipW, uClip.xyz) > uClip.w) discard;`);
  };
  m.customProgramCacheKey = () => key;
}

function gridMesh(pts: number[], rows: number, cols: number, mat: THREE.Material) {
  const idx: number[] = [];
  for (let i = 0; i < rows; i++) for (let j = 0; j < cols; j++) {
    const a = i * cols + j, b = i * cols + ((j + 1) % cols), c = a + cols, d = b + cols;
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(pts, 3));
  g.setIndex(idx);
  g.computeVertexNormals();
  return new THREE.Mesh(g, mat);
}

export class EngineSolids3D {
  readonly group = new THREE.Group();
  /** engine millimetres → world */
  private engine = new THREE.Group();
  private ribs = new THREE.Group();
  private bladder = new THREE.Group();
  private foley = new THREE.Group();
  /** the catheter from the engine's shaft to the meatus, in world */
  private link: THREE.Mesh | null = null;
  private clip = { value: new THREE.Vector4(0, 0, 0, 0) };
  private ribMat = new THREE.MeshStandardMaterial({ color: styleFor('bone').color, roughness: 0.65, side: THREE.DoubleSide });
  private wallMat = new THREE.MeshPhysicalMaterial({ color: styleFor('bladder').color, roughness: 0.4, transparent: true, opacity: 0.42, depthWrite: false, side: THREE.DoubleSide, clearcoat: 0.4 });
  private balloonMat = new THREE.MeshPhysicalMaterial({ color: '#f4ead0', roughness: 0.25, transparent: true, opacity: 0.92, clearcoat: 0.8 });
  private cathMat = new THREE.MeshPhysicalMaterial({ color: '#f3e7bd', roughness: 0.2, clearcoat: 0.6 });
  data: EngineSolids | null = null;

  constructor() {
    this.group.name = 'engine-solids';
    this.engine.matrixAutoUpdate = false;
    this.engine.add(this.ribs, this.bladder, this.foley);
    this.group.add(this.engine);
    clipToSphere(this.ribMat, this.clip, 'engine-ribs');
    this.ribs.visible = this.bladder.visible = this.foley.visible = false;
    this.bladder.renderOrder = 6;
  }

  /** new solids from the engine (after the alignment and after every case change) */
  set(data: EngineSolids, engineToWorld: THREE.Matrix4) {
    this.data = data;
    this.engine.matrix.copy(engineToWorld);
    this.engine.matrixWorldNeedsUpdate = true;
    for (const g of [this.ribs, this.bladder, this.foley]) {
      for (const c of [...g.children]) { g.remove(c); (c as THREE.Mesh).geometry?.dispose(); }
    }
    // ribs: a box-section band per run (4 corners per sample)
    for (const run of data.ribs) {
      const n = run.pts.length / 12, idx: number[] = [];
      for (let i = 0; i < n - 1; i++) for (let f = 0; f < 4; f++) {
        const a = i * 4 + f, b = i * 4 + ((f + 1) % 4), c = a + 4, d = b + 4;
        idx.push(a, b, c, b, d, c);
      }
      // the band's ends
      for (const e of [0, n - 1]) idx.push(e * 4, e * 4 + 1, e * 4 + 2, e * 4, e * 4 + 2, e * 4 + 3);
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(run.pts, 3));
      g.setIndex(idx);
      g.computeVertexNormals();
      const m = new THREE.Mesh(g, this.ribMat);
      m.name = `engine-rib-${run.k}-${run.side > 0 ? 'left' : 'right'}`;
      m.userData.side = run.side > 0 ? 'left' : 'right';
      this.ribs.add(m);
    }
    if (data.bladder) {
      const b = data.bladder;
      const wall = gridMesh(b.outer, b.rows, b.cols, this.wallMat);
      wall.name = 'engine-bladder';
      wall.renderOrder = 6;
      this.bladder.add(wall);
    }
    if (data.balloon) {
      const s = new THREE.Mesh(new THREE.SphereGeometry(data.balloon.r, 32, 20), this.balloonMat);
      s.position.set(...data.balloon.c);
      s.name = 'engine-balloon';
      this.foley.add(s);
    }
    if (data.shaft) {
      const a = new THREE.Vector3(...data.shaft.a), b = new THREE.Vector3(...data.shaft.b);
      const c = new THREE.Mesh(new THREE.CylinderGeometry(data.shaft.r, data.shaft.r, a.distanceTo(b), 16), this.cathMat);
      c.position.copy(a).add(b).multiplyScalar(0.5);
      c.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
      c.name = 'engine-shaft';
      this.foley.add(c);
    }
  }

  /** the catheter from the engine's shaft end on to the meatus (world), through `via` */
  linkTo(meatusInner: THREE.Vector3 | null, via: THREE.Vector3[]) {
    if (this.link) { this.group.remove(this.link); this.link.geometry.dispose(); this.link = null; }
    const s = this.data?.shaft;
    if (!s || !meatusInner) return;
    const end = new THREE.Vector3(...s.b).applyMatrix4(this.engine.matrix);
    const start = new THREE.Vector3(...s.a).lerp(new THREE.Vector3(...s.b), 0.92).applyMatrix4(this.engine.matrix);
    const r = s.r * new THREE.Vector3().setFromMatrixScale(this.engine.matrix).x;
    const curve = new THREE.CatmullRomCurve3([start, end, ...via, meatusInner], false, 'centripetal');
    this.link = new THREE.Mesh(new THREE.TubeGeometry(curve, 80, Math.abs(r), 10, false), this.cathMat);
    this.link.name = 'engine-catheter-link';
    this.link.visible = this.foley.visible;
    this.group.add(this.link);
  }

  /**
   * What is shown: ribs (the side being inspected, inside the cut sphere) and the bladder with
   * its Foley parts. `cut` is the world cut-away sphere (null: nothing is cut).
   */
  show(o: { ribs: 'left' | 'right' | null; bladder: boolean; foley: boolean; cut: { center: THREE.Vector3; radius: number } | null }) {
    this.ribs.visible = !!o.ribs && !!o.cut;
    for (const m of this.ribs.children) m.visible = m.userData.side === o.ribs;
    this.bladder.visible = o.bladder;
    this.foley.visible = o.bladder && o.foley;
    if (this.link) this.link.visible = this.foley.visible;
    if (o.cut) this.clip.value.set(o.cut.center.x, o.cut.center.y, o.cut.center.z, o.cut.radius);
    else this.clip.value.w = 0;
  }
}
