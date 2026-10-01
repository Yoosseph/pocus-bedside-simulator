/**
 * Pure visibility rules: which parts are drawn and which layers are cut in the inspected
 * window, for a given state. One place so later modes extend it.
 */
import type { LayerId, PartInfo } from '../anatomy/manifest';
import { LAYER_IDS, cutAt } from '../anatomy/layers';
import type { RegionId } from '../anatomy/regions';

export interface VisibilityContext {
  region: RegionId | null;
  isolate: boolean;
  /** region → part keys to keep when isolating, and those never cut away */
  regions: Record<RegionId, { targets: string[]; isolate: string[] }>;
}

const ARM_SIDE: Partial<Record<RegionId, 'right' | 'left'>> = { 'right-flank': 'right', 'left-flank': 'left' };

/** a predicate for the parts shown (layer visibility is applied per layer mesh, not here) */
export function partFilter(ctx: VisibilityContext): (p: Pick<PartInfo, 'key' | 'arm'>) => boolean {
  if (!ctx.region) return () => true;
  const r = ctx.regions[ctx.region];
  const arm = ARM_SIDE[ctx.region];
  if (ctx.isolate) {
    const keep = new Set([...r.isolate, ...r.targets]);
    return (p) => keep.has(p.key);
  }
  // the arm on the inspected side is moved out of the way (hidden)
  return (p) => !(arm && p.arm === arm);
}

/** the layers cut away around the probe while a region is inspected */
export function cutLayers(region: RegionId | null, peelDepth: number): Set<LayerId> {
  if (!region) return new Set();
  return new Set(LAYER_IDS.filter((id) => cutAt(id, peelDepth)));
}
