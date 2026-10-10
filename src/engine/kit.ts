/**
 * Small helpers for the procedural props (room.ts, usMachine.ts): a batcher that merges static
 * pieces by material (one draw call per material instead of one per piece), rounded boxes,
 * bars between two points, and canvas textures.
 */
import * as THREE from 'three';
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';

/** collects geometry per material, then merges each material's pieces into one mesh */
export class Batch {
  private parts = new Map<THREE.Material, THREE.BufferGeometry[]>();
  private m = new THREE.Matrix4();
  private q = new THREE.Quaternion();
  private s = new THREE.Vector3(1, 1, 1);

  /** add a geometry at a position (and rotation); the geometry is consumed */
  add(geo: THREE.BufferGeometry, mat: THREE.Material, pos: THREE.Vector3Like = { x: 0, y: 0, z: 0 }, rot?: THREE.Euler | THREE.Quaternion) {
    if (rot instanceof THREE.Euler) this.q.setFromEuler(rot); else if (rot) this.q.copy(rot); else this.q.identity();
    this.m.compose(new THREE.Vector3(pos.x, pos.y, pos.z), this.q, this.s);
    // merging needs the same attributes everywhere: position, normal, uv
    const g = geo.index ? geo.toNonIndexed() : geo;
    if (g !== geo) geo.dispose();
    if (!g.getAttribute('normal')) g.computeVertexNormals();
    if (!g.getAttribute('uv')) g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array(g.getAttribute('position').count * 2), 2));
    for (const k of Object.keys(g.attributes)) if (k !== 'position' && k !== 'normal' && k !== 'uv') g.deleteAttribute(k);
    g.applyMatrix4(this.m);
    const list = this.parts.get(mat) ?? [];
    list.push(g);
    this.parts.set(mat, list);
    return g;
  }

  /** one mesh per material; static (no matrix updates) */
  build(name: string, opts: { cast?: boolean; receive?: boolean } = {}): THREE.Group {
    const g = new THREE.Group();
    g.name = name;
    for (const [mat, list] of this.parts) {
      const merged = mergeGeometries(list, false);
      list.forEach((x) => x.dispose());
      if (!merged) continue;
      merged.computeBoundingSphere();
      const mesh = new THREE.Mesh(merged, mat);
      mesh.castShadow = opts.cast ?? true;
      mesh.receiveShadow = opts.receive ?? true;
      mesh.matrixAutoUpdate = false;
      g.add(mesh);
    }
    this.parts.clear();
    g.matrixAutoUpdate = false;
    return g;
  }
}

/**
 * Merge a built group's static meshes per material into one mesh each (the bed was ~100 draw
 * calls of small rounded boxes). Meshes `keep` says yes to stay as they are.
 */
export function mergeStatic(group: THREE.Group, keep: (m: THREE.Mesh) => boolean = () => false): THREE.Group {
  group.updateMatrixWorld(true);
  const inv = new THREE.Matrix4().copy(group.matrixWorld).invert();
  const b = new Batch();
  const kept: THREE.Object3D[] = [];
  const m = new THREE.Matrix4(), pos = new THREE.Vector3(), q = new THREE.Quaternion(), sc = new THREE.Vector3();
  group.traverse((o) => {
    const mesh = o as THREE.Mesh;
    if (!mesh.isMesh) return;
    if (keep(mesh) || Array.isArray(mesh.material)) { kept.push(mesh); return; }
    m.multiplyMatrices(inv, mesh.matrixWorld);
    const geo = mesh.geometry.clone();
    // scale is baked into the geometry; Batch places it by position and rotation
    m.decompose(pos, q, sc);
    geo.scale(sc.x, sc.y, sc.z);
    b.add(geo, mesh.material as THREE.Material, pos, q);
  });
  const out = b.build(group.name);
  for (const k of kept) {
    k.updateMatrixWorld(true);
    const local = new THREE.Matrix4().multiplyMatrices(inv, k.matrixWorld);
    k.removeFromParent();
    local.decompose(k.position, k.quaternion, k.scale);
    out.add(k);
  }
  out.matrixAutoUpdate = true;
  return out;
}

export const rboxGeo = (w: number, h: number, d: number, r: number, seg = 3) => new RoundedBoxGeometry(w, h, d, seg, Math.min(r, w / 2 - 1e-4, h / 2 - 1e-4, d / 2 - 1e-4));

/** a cylinder between two points */
export function barGeo(a: THREE.Vector3, b: THREE.Vector3, r: number, seg = 14): { geo: THREE.BufferGeometry; pos: THREE.Vector3; rot: THREE.Quaternion } {
  const geo = new THREE.CylinderGeometry(r, r, a.distanceTo(b), seg);
  const rot = new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), b.clone().sub(a).normalize());
  return { geo, pos: a.clone().add(b).multiplyScalar(0.5), rot };
}

/** a canvas texture drawn by `draw` (sRGB colour) */
export function canvasTex(w: number, h: number, draw: (g: CanvasRenderingContext2D) => void, repeat?: [number, number]): THREE.CanvasTexture {
  const c = document.createElement('canvas');
  c.width = w;
  c.height = h;
  draw(c.getContext('2d')!);
  const t = new THREE.CanvasTexture(c);
  t.colorSpace = THREE.SRGBColorSpace;
  t.anisotropy = 4;
  if (repeat) { t.wrapS = t.wrapT = THREE.RepeatWrapping; t.repeat.set(repeat[0], repeat[1]); }
  return t;
}

/** a seeded random (props look the same on every load) */
export function rng(seed = 1) {
  let s = seed >>> 0;
  return () => ((s = (s * 1664525 + 1013904223) >>> 0) / 4294967296);
}
