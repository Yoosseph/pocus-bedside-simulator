/**
 * Pure visibility rules: which parts are drawn and which layers are cut in the inspected
 * window, for a given state. One place so later modes extend it.
 */
import type { LayerId, PartInfo } from '../anatomy/manifest';
import { LAYER_IDS, cutAt } from '../anatomy/layers';
import { REGION_BY_ID, type RegionId } from '../anatomy/regions';

export interface VisibilityContext {
  region: RegionId | null;
  isolate: boolean;
  /** region → part keys to keep when isolating, and those never cut away */
  regions: Partial<Record<RegionId, { targets: string[]; isolate: string[] }>>;
  /** the gown is on: the external genitalia are not drawn at all (the gown covers them too,
   * but with the skin off the camera could look under it) */
  gown?: boolean;
  /** an arm hidden as well (the patient is turned on its side: the upper arm is raised out of the way) */
  hideArm?: 'right' | 'left' | null;
}

/** external genitalia and pubic hair (hidden while the gown is on) */
export const GENITAL = /penis|glans|scrot|testis|epididym|spermatic cord|pubic hair|vulva|labium|labia|clitor|mons pubis|prepuce|dartos|bulbospongios|ischiocavernos|cremaster/i;


/** a predicate for the parts shown (layer visibility is applied per layer mesh, not here) */
export function partFilter(ctx: VisibilityContext): (p: Pick<PartInfo, 'key' | 'arm' | 'name'>) => boolean {
  const covered = ctx.gown ? (p: Pick<PartInfo, 'name'>) => GENITAL.test(p.name) : () => false;
  const raised = ctx.hideArm ?? null;
  if (!ctx.region) return (p) => !covered(p) && !(raised && p.arm === raised);
  const r = ctx.regions[ctx.region] ?? { targets: [], isolate: [] };
  const arm = REGION_BY_ID[ctx.region]?.arm;
  if (ctx.isolate) {
    const keep = new Set([...r.isolate, ...r.targets]);
    return (p) => keep.has(p.key) && !covered(p);
  }
  // the arm on the inspected side is moved out of the way (hidden)
  return (p) => !(arm && p.arm === arm) && !(raised && p.arm === raised) && !covered(p);
}

/** the layers cut away around the probe while a region is inspected */
export function cutLayers(region: RegionId | null, peelDepth: number): Set<LayerId> {
  if (!region) return new Set();
  return new Set(LAYER_IDS.filter((id) => cutAt(id, peelDepth)));
}
