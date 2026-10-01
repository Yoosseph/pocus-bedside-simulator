/**
 * Staged GLB loading (adapted from Dental Scope's src/engine/assets.ts). Each GLB holds one
 * node per part key; geometry is in body RAS metres.
 */
import * as THREE from 'three';
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader.js';
import { MeshoptDecoder } from 'three/examples/jsm/libs/meshopt_decoder.module.js';

/** Convert quantized attributes to plain Float32 so node transforms can be baked in. */
function toFloatGeometry(src: THREE.BufferGeometry): THREE.BufferGeometry {
  const geo = new THREE.BufferGeometry();
  for (const name of ['position', 'normal'] as const) {
    const a = src.getAttribute(name) as THREE.BufferAttribute | THREE.InterleavedBufferAttribute | undefined;
    if (!a) continue;
    const arr = new Float32Array(a.count * 3);
    for (let i = 0; i < a.count; i++) {
      arr[i * 3] = a.getX(i);
      arr[i * 3 + 1] = a.getY(i);
      arr[i * 3 + 2] = a.getZ(i);
    }
    geo.setAttribute(name, new THREE.BufferAttribute(arr, 3));
  }
  if (src.index) geo.setIndex(src.index);
  return geo;
}

export class AssetLoader {
  private loader = new GLTFLoader();
  private inflight = new Map<string, Promise<Map<string, THREE.BufferGeometry>>>();

  constructor() {
    this.loader.setMeshoptDecoder(MeshoptDecoder);
  }

  /** Load a GLB and return geometry by node name. Deduplicates concurrent requests. */
  load(url: string, onProgress?: (p: number) => void): Promise<Map<string, THREE.BufferGeometry>> {
    const existing = this.inflight.get(url);
    if (existing) return existing;
    const p = new Promise<Map<string, THREE.BufferGeometry>>((resolve, reject) => {
      this.loader.load(
        url,
        (gltf) => {
          const out = new Map<string, THREE.BufferGeometry>();
          gltf.scene.updateMatrixWorld(true);
          gltf.scene.traverse((o) => {
            const mesh = o as THREE.Mesh;
            if (!mesh.isMesh) return;
            const geo = toFloatGeometry(mesh.geometry as THREE.BufferGeometry);
            if (!mesh.matrixWorld.equals(new THREE.Matrix4())) geo.applyMatrix4(mesh.matrixWorld);
            const key = mesh.name && !mesh.name.startsWith('mesh_') ? mesh.name : mesh.parent?.name || mesh.name;
            if (!geo.getAttribute('normal')) geo.computeVertexNormals();
            geo.computeBoundingBox();
            geo.computeBoundingSphere();
            out.set(key, geo);
          });
          onProgress?.(1);
          resolve(out);
        },
        (ev) => {
          if (ev.total) onProgress?.(Math.min(0.99, ev.loaded / ev.total));
        },
        (err) => {
          this.inflight.delete(url);
          reject(err);
        },
      );
    });
    this.inflight.set(url, p);
    return p;
  }
}
