/**
 * The modesty gown: a cloth drape over the patient from a top edge down past the feet, hanging
 * over both sides of the mattress. On by default (the app may be used by or in front of minors).
 *
 * The cloth is a height field over the bed (world frame: +y up, bed along z, feet at +z): rays
 * cast down onto the skin (the arms' skin left out, so the arms lie on top of the gown), the
 * heights dilated and blurred so the cloth bridges the legs and the gaps beside the hips rather
 * than following every fold, then kept at least 1.2 cm above the skin. Two edges: at the belt
 * line (the iliac crests) for the bedside and the flanks, folded down to just above the pubic
 * symphysis for the suprapubic window — the genitalia stay covered either way. For a leg's
 * compression scan (DVT) the cloth is folded back off that leg from the groin down (`open`),
 * still covering the pelvis, the genitalia and the other leg.
 */
import * as THREE from 'three';
import { BED, fabricTexture } from './bed';

/** height of the topmost (non-arm) skin under a world point, or null */
export type SkinHeight = (x: number, z: number) => number | null;

const STEP = 0.012;          // grid spacing (m)
const LIFT = 0.012;          // cloth above the skin
const HANG = 0.24;           // how far it hangs over the mattress sides
const OUT = 0.012;           // the sides stand this far off the mattress

const material = (() => {
  const bump = typeof document !== 'undefined' ? fabricTexture() : null;
  if (bump) bump.repeat.set(10, 10);
  return new THREE.MeshStandardMaterial({ color: '#8fb2c8', roughness: 0.93, bumpMap: bump, bumpScale: 0.5, side: THREE.DoubleSide });
})();

export class Drape {
  readonly group = new THREE.Group();
  private meshes = new Map<string, THREE.Group>();

  constructor() {
    this.group.name = 'gown';
  }

  /**
   * build one variant: the gown from world z = zTop to the foot of the body (zEnd); `open`
   * folds it back off one leg: no cloth where world x lies beyond `x` on that side (`dir` −1:
   * x < open.x; +1: x > open.x) and z is past `z`
   */
  build(key: string, zTop: number, zEnd: number, height: SkinHeight, open?: { x: number; dir: 1 | -1; z: number }) {
    const old = this.meshes.get(key);
    if (old) { this.group.remove(old); old.traverse((o) => (o as THREE.Mesh).geometry?.dispose()); }
    const x0 = -BED.width / 2 - OUT, x1 = BED.width / 2 + OUT;
    const nx = Math.ceil((x1 - x0) / STEP) + 1, nz = Math.ceil((zEnd - zTop) / STEP) + 1;
    const base = BED.mattressTop + 0.004;
    // 1. the skin under each grid point
    const raw = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      const x = x0 + (i * (x1 - x0)) / (nx - 1), z = zTop + (j * (zEnd - zTop)) / (nz - 1);
      raw[j * nx + i] = Math.max(base, height(x, z) ?? base);
    }
    // 2. dilate (the cloth spans gaps narrower than ~7 cm), blur, keep it off the skin
    const R = 3;
    let h = new Float32Array(nx * nz);
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let m = base;
      for (let b = -R; b <= R; b++) for (let a = -R; a <= R; a++) {
        const ii = i + a, jj = j + b;
        if (ii >= 0 && ii < nx && jj >= 0 && jj < nz) m = Math.max(m, raw[jj * nx + ii] - 0.004 * (Math.abs(a) + Math.abs(b)));
      }
      h[j * nx + i] = m;
    }
    for (let pass = 0; pass < 10; pass++) {
      const o = new Float32Array(nx * nz);
      for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
        let s = 0, n = 0;
        for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
          const ii = i + a, jj = j + b;
          if (ii >= 0 && ii < nx && jj >= 0 && jj < nz) { s += h[jj * nx + ii]; n++; }
        }
        o[j * nx + i] = s / n;
      }
      h = o;
    }
    // never below the highest skin around a grid point (+ the lift): a thin peak (toes, a knee)
    // between two samples must not poke through the cloth between them
    for (let j = 0; j < nz; j++) for (let i = 0; i < nx; i++) {
      let m = raw[j * nx + i];
      for (let b = -1; b <= 1; b++) for (let a = -1; a <= 1; a++) {
        const ii = i + a, jj = j + b;
        if (ii >= 0 && ii < nx && jj >= 0 && jj < nz) m = Math.max(m, raw[jj * nx + ii]);
      }
      h[j * nx + i] = Math.max(h[j * nx + i], m + LIFT, base);
    }
    // the edges of the mattress: the cloth comes down onto it before it goes over the side
    for (let j = 0; j < nz; j++) for (const i of [0, 1, nx - 2, nx - 1]) h[j * nx + i] = Math.min(h[j * nx + i], base + (i === 0 || i === nx - 1 ? 0.012 : 0.016));   // over a catheter lying on the mattress
    // gentle folds: long low waves across the legs
    const fold = (x: number, z: number) => 0.0025 * Math.sin(z * 31 + x * 9) + 0.0015 * Math.sin(z * 57 - x * 23);

    // 3. the surface: the top grid, then the two sides and the foot hanging down
    const pos: number[] = [], uv: number[] = [], idx: number[] = [];
    /** the folded-back part (no cloth) */
    const bare = (x: number, z: number) => !!open && z > open.z && (x - open.x) * open.dir > 0;
    const grid = (cols: number, rows: number, at: (c: number, r: number) => [number, number, number]) => {
      const start = pos.length / 3;
      const P: [number, number, number][] = [];
      for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) {
        const p = at(c, r);
        P.push(p);
        pos.push(p[0], p[1], p[2]);
        uv.push(p[0] * 2 + p[1], p[2] * 2 + p[1]);
      }
      for (let r = 0; r < rows - 1; r++) for (let c = 0; c < cols - 1; c++) {
        const a = start + r * cols + c, b = a + 1, d = a + cols, e = d + 1;
        const q = [P[a - start], P[b - start], P[d - start], P[e - start]];
        if (open && bare((q[0][0] + q[3][0]) / 2, (q[0][2] + q[3][2]) / 2)) continue;
        idx.push(a, d, b, b, d, e);
      }
    };
    const X = (i: number) => x0 + (i * (x1 - x0)) / (nx - 1), Z = (j: number) => zTop + (j * (zEnd - zTop)) / (nz - 1);
    grid(nx, nz, (i, j) => [X(i), h[j * nx + i] + (h[j * nx + i] > base + 0.02 ? fold(X(i), Z(j)) : 0), Z(j)]);
    const drop = 8;
    for (const side of [0, nx - 1]) {
      const s = side === 0 ? -1 : 1;
      grid(nz, drop, (j, r) => { const t = r / (drop - 1); return [X(side) + s * 0.012 * Math.sin(t * Math.PI * 0.5), h[j * nx + side] - HANG * t, Z(j)]; });
    }
    // the foot: over the toes and down onto the mattress
    grid(nx, drop, (i, r) => { const t = r / (drop - 1); return [X(i), h[(nz - 1) * nx + i] * (1 - t) + (base + 0.002) * t, zEnd + 0.04 * t]; });
    const g = new THREE.BufferGeometry();
    g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3));
    g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2));
    g.setIndex(idx);
    g.computeVertexNormals();
    const cloth = new THREE.Mesh(g, material);
    cloth.castShadow = true;
    cloth.receiveShadow = true;
    cloth.name = `gown-${key}`;
    // the folded hem along the top edge
    const hem = new THREE.CatmullRomCurve3(Array.from({ length: nx }, (_, i) => new THREE.Vector3(X(i), h[i] + 0.003, zTop + 0.006)));
    const hemMesh = new THREE.Mesh(new THREE.TubeGeometry(hem, nx * 2, 0.006, 8, false), material);
    hemMesh.castShadow = true;
    const v = new THREE.Group();
    v.add(cloth, hemMesh);
    if (open) {
      // the fold along the opening: across the groin, then down the inside of the other leg
      const iz = Math.max(0, Math.min(nz - 1, Math.round((open.z - zTop) / ((zEnd - zTop) / (nz - 1)))));
      const ix = Math.max(0, Math.min(nx - 1, Math.round((open.x - x0) / ((x1 - x0) / (nx - 1)))));
      const across: THREE.Vector3[] = [], down: THREE.Vector3[] = [];
      for (let i = open.dir < 0 ? 0 : nx - 1; open.dir < 0 ? i <= ix : i >= ix; i -= open.dir) across.push(new THREE.Vector3(X(i), h[iz * nx + i] + 0.004, Z(iz)));
      for (let j = iz; j < nz; j++) down.push(new THREE.Vector3(X(ix), h[j * nx + ix] + 0.004, Z(j)));
      for (const pts of [across, down]) if (pts.length > 1) {
        const t = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts), pts.length * 2, 0.008, 8, false), material);
        t.castShadow = true;
        v.add(t);
      }
    }
    v.visible = false;
    this.group.add(v);
    this.meshes.set(key, v);
    // what the cloth's surface height is at a world point (for markers placed on it)
    v.userData.heightAt = (x: number, z: number) => {
      const i = Math.round((x - x0) / ((x1 - x0) / (nx - 1))), j = Math.round((z - zTop) / ((zEnd - zTop) / (nz - 1)));
      return i < 0 || i >= nx || j < 0 || j >= nz || bare(x, z) ? null : h[j * nx + i];
    };
  }

  /** show one variant (or none) */
  show(key: string | null) {
    for (const [k, m] of this.meshes) m.visible = k === key;
  }

  /** the cloth's height at a world point for a variant (null outside it) */
  heightAt(key: string, x: number, z: number): number | null {
    const m = this.meshes.get(key);
    return m ? (m.userData.heightAt as (x: number, z: number) => number | null)(x, z) : null;
  }

  get built() { return this.meshes.size > 0; }
}
