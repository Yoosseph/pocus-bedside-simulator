/**
 * The dimmed room. Only what surrounds the patient gets darker: the surfaces' own colours are
 * scaled, the lights are left alone, so the anatomy, the probe and the screens look the same in
 * both themes. The light theme dims a little less than the dark one.
 */
import * as THREE from 'three';

/** how much of its colour (linear) each surrounding keeps when fully dimmed */
export const DIM = { room: 0.16, bed: 0.32, machine: 0.28, cloth: 0.36 } as const;
/** how far each interface theme goes toward that (0 = as lit, 1 = fully dimmed) */
export const DIM_AMOUNT = { light: 0.75, dark: 1 } as const;

type Tinted = THREE.Material & { color: THREE.Color };
/** a material's colour before any dimming; shared, as the gown's material outlives an engine */
const original = new WeakMap<THREE.Material, THREE.Color>();

export class RoomDimmer {
  private roots: { root: THREE.Object3D; keep: number; screens: boolean }[] = [];
  private tones: { color: THREE.Color; base: THREE.Color }[] = [];
  /** 0 = as lit, 1 = dimmed */
  amount = 0;

  /** the backdrop and the fog go with the walls */
  constructor(scene: THREE.Scene) {
    for (const color of [scene.background, scene.fog?.color]) {
      if (color instanceof THREE.Color) this.tones.push({ color, base: color.clone() });
    }
  }

  /** `screens`: unlit surfaces (displays, indicator lights) stay as bright as they are */
  add(root: THREE.Object3D, keep: number, screens = true) {
    this.roots.push({ root, keep, screens });
  }

  set(amount: number) {
    this.amount = amount;
    const k = (keep: number) => 1 - (1 - keep) * amount;
    for (const t of this.tones) t.color.copy(t.base).multiplyScalar(k(DIM.room));
    for (const { root, keep, screens } of this.roots) root.traverse((o) => {
      const m = (o as THREE.Mesh).material;
      for (const mat of (Array.isArray(m) ? m : m ? [m] : []) as Tinted[]) {
        if (!mat.color || (screens && (mat as THREE.Material as THREE.MeshBasicMaterial).isMeshBasicMaterial)) continue;
        let base = original.get(mat);
        if (!base) original.set(mat, (base = mat.color.clone()));
        mat.color.copy(base).multiplyScalar(k(keep));
      }
    });
  }
}
