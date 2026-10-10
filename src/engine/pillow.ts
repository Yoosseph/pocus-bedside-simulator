/**
 * The pillow under the patient's head, shaped to the body.
 *
 * Lying flat on the mattress, the back of the head is 6–7 cm above the sheet (the shoulders
 * and back are lower): without a pillow the head floated, and the female's long hair hung
 * from it down to the sheet like a curtain. The pillow fills that gap: a soft cushion whose top
 * stands 2.5 cm above the back of the head (HEAD_SINK) and gives way under everything lying on
 * it — the head, its hair, the neck, the shoulders — read from the skin layer (BVH) by casting
 * up from below. Its edges round down to the sheet.
 *
 * Built in body RAS (it lives under the body's root, so it rolls with the patient): +x patient
 * right, +y anterior (up for a supine patient), +z superior. The female hair generator
 * (tools/pipeline/female_hair.mjs) lays her long hair on the same surface: keep PILLOW in step.
 */
import * as THREE from 'three';
import { fabricTexture } from './bed';

/** the pillow's numbers (metres, body RAS); female_hair.mjs uses HEAD_SINK and the sheet rule */
export const PILLOW = {
  /** the pillow's top above the lowest point of the back of the head */
  HEAD_SINK: 0.025,
  /** Engine.placeBody sinks the body 12 mm into the mattress; the sheet is 4.5 mm over it */
  SHEET: 0.012 + 0.0045,
  halfWidth: 0.31,
  /** from the crown down toward the shoulders, and past the crown */
  below: 0.27,
  above: 0.07,
  step: 0.008,
};

/**
 * @param geo   the skin layer's merged geometry (body RAS, with a BVH: `boundsTree`)
 * @param trunk the trunk skin's vertex range in it (the head is found there)
 * @param lowY  the skin's lowest y (what lies on the sheet)
 */
export function buildPillow(geo: THREE.BufferGeometry, trunk: { start: number; count: number }, lowY: number): THREE.Mesh | null {
  const bvh = (geo as THREE.BufferGeometry & { boundsTree?: { raycastFirst: (r: THREE.Ray, side?: THREE.Side) => THREE.Intersection | null } }).boundsTree;
  if (!bvh) return null;
  const pos = geo.getAttribute('position');
  let zTop = -Infinity;
  for (let i = trunk.start; i < trunk.start + trunk.count; i++) zTop = Math.max(zTop, pos.getZ(i));
  let headMin = Infinity;
  for (let i = trunk.start; i < trunk.start + trunk.count; i++) if (pos.getZ(i) > zTop - 0.2 && Math.abs(pos.getX(i)) < 0.12) headMin = Math.min(headMin, pos.getY(i));
  const sheet = lowY + PILLOW.SHEET;
  const H = headMin + PILLOW.HEAD_SINK;
  if (!(H > sheet + 0.01)) return null;
  const { halfWidth: hw, below, above, step } = PILLOW;
  const z0 = zTop - below, z1 = zTop + above;
  const nx = Math.round((2 * hw) / step) + 1, nz = Math.round((z1 - z0) / step) + 1;
  const ray = new THREE.Ray(), upDir = new THREE.Vector3(0, 1, 0);
  const smooth = (a: number, b: number, x: number) => { const t = Math.min(1, Math.max(0, (x - a) / (b - a))); return t * t * (3 - 2 * t); };
  const top = new Float32Array(nx * nz);
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    const x = -hw + i * step, z = z0 + k * step;
    // a soft box: full height inside, rounding down to the sheet over its last 7 cm
    const edge = Math.min(hw - Math.abs(x), z - z0, z1 - z);
    let y = sheet + (H - sheet) * (0.08 + 0.92 * Math.sqrt(smooth(0, 0.07, edge)));
    // whatever lies on it presses it down
    ray.set(new THREE.Vector3(x, sheet - 0.05, z), upDir);
    const h = bvh.raycastFirst(ray, THREE.DoubleSide);
    // (only what sinks in: the long hair's edge, lying a few mm on the pillow and dipping into it,
    // must not press a groove of its own)
    if (h && h.point.y < y - 0.004) y = Math.min(y, h.point.y - 0.0015);
    top[i * nz + k] = Math.max(sheet + 0.0015, y);
  }
  // the dent's walls soften: a light blur, never rising above what presses on it
  const blurred = top.slice();
  for (let i = 1; i < nx - 1; i++) for (let k = 1; k < nz - 1; k++) {
    let s = 0;
    for (const [a, b] of [[0, 0], [1, 0], [-1, 0], [0, 1], [0, -1]]) s += top[(i + a) * nz + k + b];
    blurred[i * nz + k] = Math.min(top[i * nz + k], s / 5 + 0.0008);
  }
  const P: number[] = [], uv: number[] = [], idx: number[] = [];
  for (let i = 0; i < nx; i++) for (let k = 0; k < nz; k++) {
    P.push(-hw + i * step, blurred[i * nz + k], z0 + k * step);
    uv.push(i / (nx - 1), k / (nz - 1));
  }
  for (let i = 0; i < nx - 1; i++) for (let k = 0; k < nz - 1; k++) {
    const a = i * nz + k, b = (i + 1) * nz + k, c = a + 1, d = b + 1;
    // facing +y
    idx.push(a, c, b, b, c, d);
  }
  const g = new THREE.BufferGeometry();
  g.setAttribute('position', new THREE.Float32BufferAttribute(P, 3));
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
  g.setIndex(idx);
  g.computeVertexNormals();
  const bump = fabricTexture();
  bump.repeat.set(5, 3);
  const mat = new THREE.MeshStandardMaterial({ color: '#f1efea', roughness: 0.92, bumpMap: bump, bumpScale: 0.5, side: THREE.DoubleSide });
  const mesh = new THREE.Mesh(g, mat);
  mesh.name = 'pillow';
  mesh.receiveShadow = true;
  mesh.castShadow = true;
  return mesh;
}
