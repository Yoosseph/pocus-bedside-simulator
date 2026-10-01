/**
 * Procedural hospital bed, Foley catheter and drainage bag.
 * World frame: metres, Y up, the bed's long axis along Z with the head end at -Z; the
 * patient's right is -X (see body.ts). Everything is built from primitives so it stays
 * light and licence-free.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';

export const BED = {
  width: 0.92,
  length: 2.02,
  mattressTop: 0.64,
  mattressThick: 0.16,
};

const mat = {
  mattress: new THREE.MeshStandardMaterial({ color: '#dde5ec', roughness: 0.92 }),
  sheet: new THREE.MeshStandardMaterial({ color: '#f4f6f8', roughness: 0.95 }),
  frame: new THREE.MeshStandardMaterial({ color: '#c3c9d0', roughness: 0.45, metalness: 0.55 }),
  panel: new THREE.MeshStandardMaterial({ color: '#eceef1', roughness: 0.6 }),
  trim: new THREE.MeshStandardMaterial({ color: '#9aa6b2', roughness: 0.5, metalness: 0.2 }),
  caster: new THREE.MeshStandardMaterial({ color: '#4a5058', roughness: 0.7 }),
};

function box(w: number, h: number, d: number, r: number, m: THREE.Material) {
  const mesh = new THREE.Mesh(new RoundedBoxGeometry(w, h, d, 3, r), m);
  mesh.castShadow = true;
  mesh.receiveShadow = true;
  return mesh;
}
function bar(a: THREE.Vector3, b: THREE.Vector3, r: number, m: THREE.Material) {
  const len = a.distanceTo(b);
  const mesh = new THREE.Mesh(new THREE.CylinderGeometry(r, r, len, 16), m);
  mesh.position.copy(a).add(b).multiplyScalar(0.5);
  mesh.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  mesh.castShadow = true;
  return mesh;
}

export function buildBed(): THREE.Group {
  const g = new THREE.Group();
  g.name = 'bed';
  const { width: W, length: L, mattressTop: top, mattressThick: t } = BED;
  // mattress with a fitted sheet on top
  const mattress = box(W, t, L, 0.045, mat.mattress);
  mattress.position.set(0, top - t / 2, 0);
  const sheet = box(W + 0.004, 0.02, L + 0.004, 0.01, mat.sheet);
  sheet.position.set(0, top - 0.008, 0);
  mattress.name = 'mattress';
  g.add(mattress, sheet);
  // deck and frame
  const deck = box(W + 0.04, 0.06, L + 0.04, 0.012, mat.frame);
  deck.position.set(0, top - t - 0.03, 0);
  g.add(deck);
  const yLow = 0.16;
  const corners = [[-1, -1], [1, -1], [-1, 1], [1, 1]] as const;
  for (const [sx, sz] of corners) {
    const x = sx * (W / 2 - 0.06), z = sz * (L / 2 - 0.12);
    g.add(bar(new THREE.Vector3(x, yLow, z), new THREE.Vector3(x, top - t - 0.05, z), 0.022, mat.frame));
    const caster = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 0.035, 20), mat.caster);
    caster.rotation.z = Math.PI / 2;
    caster.position.set(x, 0.05, z);
    caster.castShadow = true;
    g.add(caster, bar(new THREE.Vector3(x, 0.09, z), new THREE.Vector3(x, yLow, z), 0.012, mat.frame));
  }
  // lower frame rails (side and cross)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 - 0.06);
    g.add(bar(new THREE.Vector3(x, yLow, -L / 2 + 0.12), new THREE.Vector3(x, yLow, L / 2 - 0.12), 0.02, mat.frame));
  }
  for (const sz of [-1, 1]) {
    const z = sz * (L / 2 - 0.12);
    g.add(bar(new THREE.Vector3(-W / 2 + 0.06, yLow, z), new THREE.Vector3(W / 2 - 0.06, yLow, z), 0.02, mat.frame));
  }
  // head and foot boards
  const head = box(W + 0.06, 0.52, 0.045, 0.02, mat.panel);
  head.position.set(0, top + 0.06, -L / 2 - 0.05);
  const headTrim = box(W + 0.08, 0.04, 0.06, 0.015, mat.trim);
  headTrim.position.set(0, top + 0.33, -L / 2 - 0.05);
  const foot = box(W + 0.06, 0.36, 0.045, 0.02, mat.panel);
  foot.position.set(0, top - 0.02, L / 2 + 0.05);
  const footTrim = box(W + 0.08, 0.04, 0.06, 0.015, mat.trim);
  footTrim.position.set(0, top + 0.17, L / 2 + 0.05);
  g.add(head, headTrim, foot, footTrim);
  // side rails, lowered on both sides (the probe works from either side)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.03);
    const y = top - 0.11;
    for (const [z0, z1] of [[-0.92, -0.18], [0.05, 0.78]]) {
      const rail = new THREE.Group();
      rail.add(bar(new THREE.Vector3(x, y, z0), new THREE.Vector3(x, y, z1), 0.014, mat.trim));
      rail.add(bar(new THREE.Vector3(x, y - 0.1, z0), new THREE.Vector3(x, y - 0.1, z1), 0.012, mat.trim));
      for (let k = 0; k <= 4; k++) {
        const z = z0 + ((z1 - z0) * k) / 4;
        rail.add(bar(new THREE.Vector3(x, y - 0.1, z), new THREE.Vector3(x, y, z), 0.008, mat.trim));
      }
      rail.name = sx < 0 ? 'rail-right' : 'rail-left';
      g.add(rail);
    }
  }
  return g;
}

/** Urine drainage bag hanging from the patient's right lower rail, with the catheter to the patient. */
export class FoleyKit {
  readonly group = new THREE.Group();
  private urine: THREE.Mesh;
  private tube: THREE.Mesh | null = null;
  private tubeMat = new THREE.MeshPhysicalMaterial({ color: '#f1e3b0', roughness: 0.25, transparent: true, opacity: 0.8 });
  /** connector at the top of the bag (world) */
  readonly bagPort: THREE.Vector3;
  private static readonly BAG = { w: 0.2, h: 0.27, d: 0.035 };

  constructor() {
    this.group.name = 'foley';
    const { w, h, d } = FoleyKit.BAG;
    const x = -(BED.width / 2 + 0.06);
    const yTop = BED.mattressTop - 0.16;
    const z = 0.42;
    const bag = new THREE.Mesh(
      new RoundedBoxGeometry(d, h, w, 4, 0.016),
      new THREE.MeshPhysicalMaterial({ color: '#eef3f6', roughness: 0.18, transparent: true, opacity: 0.42, depthWrite: false }),
    );
    bag.position.set(x, yTop - h / 2, z);
    bag.renderOrder = 2;
    this.urine = new THREE.Mesh(
      new RoundedBoxGeometry(d * 0.7, 1, w * 0.88, 2, 0.008),
      new THREE.MeshStandardMaterial({ color: '#e3bf4e', roughness: 0.35, transparent: true, opacity: 0.85 }),
    );
    this.urine.position.set(x, 0, z);
    // graduation marks
    const marks = new THREE.Group();
    for (let k = 1; k <= 5; k++) {
      const m = new THREE.Mesh(new THREE.BoxGeometry(0.002, 0.0015, k % 5 === 0 ? 0.05 : 0.03), new THREE.MeshBasicMaterial({ color: '#6c7682' }));
      m.position.set(x - d / 2 - 0.001, yTop - h + (h * 0.9 * k) / 5, z + w / 2 - 0.04);
      marks.add(m);
    }
    // hanger hooks over the rail
    const hookMat = new THREE.MeshStandardMaterial({ color: '#8c96a1', roughness: 0.4, metalness: 0.5 });
    for (const dz of [-w / 2 + 0.03, w / 2 - 0.03]) {
      const hook = new THREE.Mesh(new THREE.TorusGeometry(0.018, 0.003, 8, 20, Math.PI * 1.3), hookMat);
      hook.position.set(x + 0.012, yTop + 0.03, z + dz);
      hook.rotation.y = Math.PI / 2;
      marks.add(hook);
    }
    this.bagPort = new THREE.Vector3(x, yTop + 0.005, z - w / 2 + 0.035);
    this.group.add(bag, this.urine, marks);
    this.setFill(0.35);
  }

  /** 0…1 of the bag's height filled with urine */
  setFill(f: number) {
    const { h } = FoleyKit.BAG;
    const yTop = BED.mattressTop - 0.16;
    const hh = Math.max(0.004, h * 0.92 * THREE.MathUtils.clamp(f, 0, 1));
    this.urine.scale.y = hh;
    this.urine.position.y = yTop - h + 0.008 + hh / 2;
    this.urine.visible = f > 0.005;
  }

  /** Route the catheter from the bag over the mattress edge to `meatus` (world). */
  connect(meatus: THREE.Vector3) {
    if (this.tube) {
      this.group.remove(this.tube);
      this.tube.geometry.dispose();
    }
    const p0 = this.bagPort.clone();
    const edge = new THREE.Vector3(-(BED.width / 2) + 0.02, BED.mattressTop + 0.02, meatus.z + 0.18);
    const pts = [
      p0,
      p0.clone().add(new THREE.Vector3(0.0, 0.1, -0.04)),
      new THREE.Vector3(-(BED.width / 2) - 0.03, BED.mattressTop - 0.02, (p0.z + edge.z) / 2),
      edge,
      new THREE.Vector3(meatus.x - 0.06, BED.mattressTop + 0.05, meatus.z + 0.12),
      meatus.clone().add(new THREE.Vector3(-0.015, 0.0, 0.03)),
      meatus.clone(),
    ];
    const curve = new THREE.CatmullRomCurve3(pts, false, 'centripetal');
    this.tube = new THREE.Mesh(new THREE.TubeGeometry(curve, 120, 0.0045, 10, false), this.tubeMat);
    this.tube.castShadow = true;
    this.tube.name = 'catheter';
    this.group.add(this.tube);
  }
}
