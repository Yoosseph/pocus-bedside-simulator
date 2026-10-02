/**
 * Main-thread side of bvh.worker.ts: one worker, jobs in turn. `build` resolves with a MeshBVH
 * for the geometry (indirect: the index is left as it is). Without workers it builds in place.
 */
import * as THREE from 'three';
import { MeshBVH } from 'three-mesh-bvh';

type Reply = { id: number; roots?: ArrayBuffer[]; indirectBuffer?: Uint32Array | Uint16Array | null; error?: string };

export class BVHBuilder {
  private worker: Worker | null = null;
  private seq = 0;
  private pending = new Map<number, { geometry: THREE.BufferGeometry; resolve: (b: MeshBVH) => void; reject: (e: Error) => void }>();

  constructor() {
    try {
      this.worker = new Worker(new URL('./bvh.worker.ts', import.meta.url), { type: 'module', name: 'bvh' });
      this.worker.onmessage = (e: MessageEvent<Reply>) => this.reply(e.data);
      this.worker.onerror = () => this.failAll();
    } catch {
      this.worker = null;
    }
  }

  build(geometry: THREE.BufferGeometry): Promise<MeshBVH> {
    if (!this.worker) return Promise.resolve(new MeshBVH(geometry, { indirect: true }));
    const id = ++this.seq;
    const position = (geometry.getAttribute('position').array as Float32Array).slice();
    const idx = geometry.getIndex();
    const index = idx ? (idx.array as Uint32Array | Uint16Array).slice() : null;
    return new Promise<MeshBVH>((resolve, reject) => {
      this.pending.set(id, { geometry, resolve, reject });
      const transfer: Transferable[] = [position.buffer];
      if (index) transfer.push(index.buffer);
      this.worker!.postMessage({ id, position, index }, transfer);
    });
  }

  private reply(r: Reply) {
    const job = this.pending.get(r.id);
    if (!job) return;
    this.pending.delete(r.id);
    if (r.error || !r.roots) { job.reject(new Error(r.error ?? 'no BVH')); return; }
    const index = job.geometry.getIndex();
    const bvh = MeshBVH.deserialize(
      { version: 1, roots: r.roots, index: index ? index.array : null, indirectBuffer: r.indirectBuffer ?? null } as never,
      job.geometry,
      { setIndex: false },
    );
    job.resolve(bvh);
  }

  /** the worker died: build what is left on the main thread */
  private failAll() {
    this.worker?.terminate();
    this.worker = null;
    for (const [, job] of this.pending) job.resolve(new MeshBVH(job.geometry, { indirect: true }));
    this.pending.clear();
  }

  dispose() {
    this.worker?.terminate();
    this.worker = null;
    this.pending.clear();
  }
}
