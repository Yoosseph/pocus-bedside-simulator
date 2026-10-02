/**
 * Builds a layer's raycast BVH off the main thread (the muscle layer alone blocked the page for
 * hundreds of milliseconds when built in idle callbacks). Indirect, so the geometry's index is
 * never reordered: nothing has to be uploaded to the GPU again when the BVH comes back.
 */
import { BufferAttribute, BufferGeometry } from 'three';
import { MeshBVH } from 'three-mesh-bvh';

interface Job { id: number; position: Float32Array; index: Uint32Array | Uint16Array | null }

self.onmessage = (e: MessageEvent<Job>) => {
  const { id, position, index } = e.data;
  try {
    const g = new BufferGeometry();
    g.setAttribute('position', new BufferAttribute(position, 3));
    if (index) g.setIndex(new BufferAttribute(index, 1));
    const bvh = new MeshBVH(g, { indirect: true });
    const s = MeshBVH.serialize(bvh, { cloneBuffers: false }) as { roots: ArrayBuffer[]; indirectBuffer: Uint32Array | Uint16Array | null };
    const transfer: Transferable[] = [...s.roots];
    if (s.indirectBuffer) transfer.push(s.indirectBuffer.buffer as ArrayBuffer);
    (self as unknown as Worker).postMessage({ id, roots: s.roots, indirectBuffer: s.indirectBuffer }, transfer);
  } catch (err) {
    (self as unknown as Worker).postMessage({ id, error: err instanceof Error ? err.message : String(err) });
  }
};
