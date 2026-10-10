/**
 * The scanning window drawn on the skin: where the probe can go in the open region.
 *
 * The engine keeps the probe inside its window's (u, v) range (controller.clampState); a drag
 * past the edge stops the probe there. Without a mark the stop looked like a glitch. The mark is
 * the window's whole range sampled on the engine's skin (TEE Body.surface, via the worker's
 * `geometry` request), carried onto the mesh skin, drawn as a faint fill with a clear border.
 * The border turns amber while the pointer is past the edge (setAlert).
 *
 * Built in the patient's frame (it rolls with the patient); the caller hands it points already
 * on the mesh skin, in that frame.
 */
import * as THREE from 'three';

const COLOR = '#39d0e6';
const ALERT = '#f2ae2e';
/** lift off the skin (m) so the mark does not fight the skin's depth */
const LIFT = 0.0025;

export interface MarkGrid {
  /** samples per side (n × n), row-major: index = i * n + j, i along u, j along v */
  n: number;
  /** a point (patient frame) and its outward normal, or null where the window has no skin */
  pts: ({ p: THREE.Vector3; n: THREE.Vector3 } | null)[];
}

export class WindowMark {
  readonly group = new THREE.Group();
  private fillMat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.13, depthWrite: false, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 });
  private lineMat = new THREE.MeshBasicMaterial({ color: COLOR, transparent: true, opacity: 0.9, depthWrite: false });
  private alert = false;
  /** what the mark was built for (scan, window, leg…): the caller skips a rebuild of the same */
  key = '';

  constructor() {
    this.group.name = 'window-mark';
    this.group.visible = false;
    this.group.renderOrder = 4;
  }

  clear() {
    for (const c of [...this.group.children]) {
      this.group.remove(c);
      (c as THREE.Mesh).geometry?.dispose();
    }
    this.group.visible = false;
    this.key = '';
  }

  build(grid: MarkGrid, key: string) {
    this.clear();
    this.key = key;
    const { n, pts } = grid;
    const at = (i: number, j: number) => pts[i * n + j];
    const lifted = (q: { p: THREE.Vector3; n: THREE.Vector3 }) => q.p.clone().addScaledVector(q.n, LIFT);
    // the fill: every cell whose four corners are on the skin
    const pos: number[] = [], idx: number[] = [], vi = new Map<number, number>();
    const vert = (i: number, j: number) => {
      const k = i * n + j;
      let v = vi.get(k);
      if (v == null) { const q = lifted(at(i, j)!); v = pos.length / 3; pos.push(q.x, q.y, q.z); vi.set(k, v); }
      return v;
    };
    for (let i = 0; i < n - 1; i++) for (let j = 0; j < n - 1; j++) {
      if (!at(i, j) || !at(i + 1, j) || !at(i, j + 1) || !at(i + 1, j + 1)) continue;
      const a = vert(i, j), b = vert(i + 1, j), c = vert(i, j + 1), d = vert(i + 1, j + 1);
      idx.push(a, b, c, b, d, c);
    }
    if (idx.length) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
      g.setIndex(idx);
      const fill = new THREE.Mesh(g, this.fillMat);
      fill.renderOrder = 4;
      this.group.add(fill);
    }
    // the border: the four edges walked round, broken where the window leaves the skin
    const ring: [number, number][] = [];
    for (let j = 0; j < n; j++) ring.push([0, j]);
    for (let i = 1; i < n; i++) ring.push([i, n - 1]);
    for (let j = n - 2; j >= 0; j--) ring.push([n - 1, j]);
    for (let i = n - 2; i >= 0; i--) ring.push([i, 0]);
    ring.push([0, 1]);
    let run: THREE.Vector3[] = [];
    const flush = () => {
      if (run.length >= 2) {
        const curve = new THREE.CatmullRomCurve3(run, false, 'centripetal');
        const tube = new THREE.Mesh(new THREE.TubeGeometry(curve, Math.max(8, run.length * 4), 0.0018, 6, false), this.lineMat);
        tube.renderOrder = 5;
        this.group.add(tube);
      }
      run = [];
    };
    for (const [i, j] of ring) {
      const q = at(i, j);
      if (q) run.push(q.p.clone().addScaledVector(q.n, LIFT * 1.6)); else flush();
    }
    flush();
    this.group.visible = this.group.children.length > 0;
  }

  /** amber border while the pointer is past the window's edge; true when the look changed */
  setAlert(on: boolean): boolean {
    if (on === this.alert) return false;
    this.alert = on;
    this.lineMat.color.set(on ? ALERT : COLOR);
    this.fillMat.color.set(on ? ALERT : COLOR);
    this.fillMat.opacity = on ? 0.2 : 0.13;
    return true;
  }
}
