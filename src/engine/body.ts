/**
 * The patient: parts loaded per group from public/models/<sex>/, placed supine on the bed.
 *
 * Frames
 *   body RAS (manifest, GLBs): metres, +X patient right, +Y anterior, +Z superior.
 *   world (Three.js): metres, +Y up; the bed along Z with the head at -Z, so the patient's
 *   anterior is +Y, superior is -Z and right is -X: world = (-x, y, -z) + offset — a proper
 *   rotation (180° about Y), no mirroring.
 */
import * as THREE from 'three';
import type { GroupId, Manifest, PartInfo, Vec3 } from '../anatomy/manifest';
import type { LayerId } from '../state/store';
import { resolvePart } from '../state/visibility';
import { AssetLoader } from './assets';
import { BED } from './bed';
import { createPartMaterial } from './materials';

export interface PartEntry {
  info: PartInfo;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
}

/** how far the body sinks into the mattress (m) */
const SINK = 0.012;
/** gap between the top of the head and the head end of the mattress (m) */
const HEAD_MARGIN = 0.07;

export class Body {
  readonly root = new THREE.Group();
  readonly parts = new Map<string, PartEntry>();
  private groupLoads = new Map<GroupId, Promise<void>>();
  private base: string;

  constructor(readonly manifest: Manifest, private loader: AssetLoader) {
    this.root.name = `body-${manifest.sex}`;
    this.base = `${import.meta.env.BASE_URL}models/${manifest.sex}/`;
    const skin = manifest.parts.find((p) => p.key === 'skin');
    if (!skin) throw new Error('manifest has no skin');
    const [lo, hi] = skin.bounds;
    // basis: RAS x → -X, y → +Y, z → -Z
    this.root.matrixAutoUpdate = false;
    const m = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
    const headWorldZ = -BED.length / 2 + HEAD_MARGIN;           // -zmax + tz = headWorldZ
    m.setPosition(0, BED.mattressTop - SINK - lo[1], headWorldZ + hi[2]);
    this.root.matrix.copy(m);
    this.root.matrixWorldNeedsUpdate = true;
  }

  /** body RAS point → world */
  toWorld(p: Vec3 | THREE.Vector3, out = new THREE.Vector3()): THREE.Vector3 {
    out.set(p instanceof THREE.Vector3 ? p.x : p[0], p instanceof THREE.Vector3 ? p.y : p[1], p instanceof THREE.Vector3 ? p.z : p[2]);
    return out.applyMatrix4(this.root.matrix);
  }
  /** body RAS direction → world */
  dirToWorld(d: Vec3, out = new THREE.Vector3()): THREE.Vector3 {
    return out.set(d[0], d[1], d[2]).transformDirection(this.root.matrix);
  }

  isLoaded(g: GroupId) {
    return this.groupLoads.has(g) && [...this.parts.values()].some((p) => p.info.group === g);
  }

  loadGroup(g: GroupId, onProgress?: (p: number) => void): Promise<void> {
    const existing = this.groupLoads.get(g);
    if (existing) return existing;
    const file = this.manifest.groups[g];
    const p = this.loader.load(this.base + file, onProgress).then((geos) => {
      for (const info of this.manifest.parts.filter((x) => x.group === g)) {
        const geo = geos.get(info.key);
        if (!geo) { console.warn(`missing geometry for ${info.key}`); continue; }
        const mesh = new THREE.Mesh(geo, createPartMaterial(info.key, info.system));
        mesh.name = info.key;
        mesh.castShadow = true;
        mesh.receiveShadow = g !== 'skin';
        mesh.userData.part = info.key;
        this.root.add(mesh);
        this.parts.set(info.key, { info, mesh });
      }
    });
    this.groupLoads.set(g, p);
    p.catch(() => this.groupLoads.delete(g));
    return p;
  }

  applyLayers(layers: Record<LayerId, boolean>) {
    for (const { info, mesh } of this.parts.values()) {
      const v = resolvePart(info, layers);
      mesh.visible = v.visible;
    }
  }

  get skin(): THREE.Mesh | undefined {
    return this.parts.get('skin')?.mesh;
  }
}
