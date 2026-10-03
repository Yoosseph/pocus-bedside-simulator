/**
 * The other scans' engine geometry in the 3D scene (what the renal engine's ribs and bladder are
 * to the renal regions, solids.ts): surfaces taken from the scan's own engine, in its own
 * frame, placed with that engine's alignment.
 *   gastric — the stomach as the case distends it, the pancreas, the gallbladder: shown whole
 *             while the epigastric region is inspected (the mesh ones are hidden there);
 *   cardiac — the schematic heart, aorta, pulmonary artery and IVC: shown whole in the cardiac
 *             regions (the mesh heart is hidden there), see-through so the scan plane shows;
 *   lung    — the ribs, the lung, the liver/spleen, fluid and consolidation of the case: inside
 *             the cut-away sphere only (the mesh ribs are hidden there);
 *   DVT     — the femoral and popliteal vessels as the probe compresses them, and any thrombus:
 *             inside the cut-away sphere only (the mesh vessels are hidden there).
 * The surfaces are the engine's own classifier sampled on a grid (engine.worker.ts, surface
 * nets), or the DVT engine's vessel sections — so the 3D shows what the image is computed from.
 */
import * as THREE from 'three';
import type { ScanMesh } from '../ultrasound/types';
import type { ScanId } from '../scans/registry';

const STYLE: Record<string, { color: string; opacity: number; roughness: number }> = {
  stomach: { color: '#d98f7e', opacity: 0.62, roughness: 0.45 },
  pancreas: { color: '#e3c27a', opacity: 1, roughness: 0.6 },
  gallbladder: { color: '#6f9d4f', opacity: 0.85, roughness: 0.35 },
  heart: { color: '#b4403a', opacity: 0.5, roughness: 0.45 },
  artery: { color: '#c8382e', opacity: 1, roughness: 0.4 },
  pulmonary: { color: '#4f63b8', opacity: 1, roughness: 0.4 },
  vein: { color: '#3a62b8', opacity: 1, roughness: 0.4 },
  lung: { color: '#e7b3b0', opacity: 0.4, roughness: 0.7 },
  rib: { color: '#e9e1cd', opacity: 1, roughness: 0.65 },
  organ: { color: '#8a4b3a', opacity: 0.9, roughness: 0.55 },
  fluid: { color: '#5fa8d8', opacity: 0.55, roughness: 0.2 },
  clot: { color: '#5a1f1f', opacity: 1, roughness: 0.7 },
};

/** fragments outside the world sphere uClip (xyz centre, w radius; w ≤ 0: no clip) are dropped */
function clipped(m: THREE.Material, clip: { value: THREE.Vector4 }, key: string) {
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

export class ScanSolids3D {
  readonly group = new THREE.Group();
  private engine = new THREE.Group();
  private clip = { value: new THREE.Vector4(0, 0, 0, 0) };
  private mats = new Map<string, THREE.Material>();
  /** inside the cut-away sphere only (lung, DVT), or whole (gastric, cardiac) */
  readonly inCut: boolean;
  has = false;

  constructor(readonly scan: ScanId) {
    this.group.name = `engine-solids-${scan}`;
    this.inCut = scan === 'lung' || scan === 'dvt';
    this.engine.matrixAutoUpdate = false;
    this.group.add(this.engine);
    this.group.visible = false;
  }

  private material(style: string): THREE.Material {
    let m = this.mats.get(style);
    if (m) return m;
    const st = STYLE[style] ?? STYLE.organ;
    const see = st.opacity < 1;
    m = new THREE.MeshPhysicalMaterial({
      color: st.color, roughness: st.roughness, side: THREE.DoubleSide, clearcoat: 0.3,
      transparent: see, opacity: st.opacity, depthWrite: !see,
    });
    if (this.inCut) clipped(m, this.clip, `scan-solid-${this.scan}-${style}`);
    this.mats.set(style, m);
    return m;
  }

  /** new geometry from the engine (after the alignment, a case change, a press) */
  set(meshes: ScanMesh[], engineToWorld: THREE.Matrix4) {
    this.engine.matrix.copy(engineToWorld);
    this.engine.matrixWorldNeedsUpdate = true;
    for (const c of [...this.engine.children]) { this.engine.remove(c); (c as THREE.Mesh).geometry?.dispose(); }
    for (const m of meshes) {
      const g = new THREE.BufferGeometry();
      g.setAttribute('position', new THREE.BufferAttribute(m.pos, 3));
      g.setIndex(new THREE.BufferAttribute(m.idx, 1));
      g.computeVertexNormals();
      const mesh = new THREE.Mesh(g, this.material(m.style));
      mesh.name = m.name;
      mesh.renderOrder = (STYLE[m.style]?.opacity ?? 1) < 1 ? 7 : 0;
      this.engine.add(mesh);
    }
    this.has = meshes.length > 0;
  }

  /** shown while one of the scan's regions is inspected; `cut` the world cut-away sphere */
  show(on: boolean, cut: { center: THREE.Vector3; radius: number } | null) {
    this.group.visible = on && this.has && (!this.inCut || !!cut);
    if (cut) this.clip.value.set(cut.center.x, cut.center.y, cut.center.z, cut.radius);
    else this.clip.value.w = 0;
  }
}
