/**
 * Pure visibility resolver: which body parts are drawn, and how, for a given state.
 * One function so later modes (dive-in, Isolate, Real view) extend it in one place.
 */
import type { GroupId, PartInfo } from '../anatomy/manifest';
import type { LayerId } from './store';

export interface PartVisual {
  visible: boolean;
  opacity: number;
}

export function layerOf(group: GroupId): LayerId {
  if (group === 'skin') return 'skin';
  if (group === 'skeleton') return 'skeleton';
  return 'organs';
}

export function resolvePart(part: Pick<PartInfo, 'group'>, layers: Record<LayerId, boolean>): PartVisual {
  const on = layers[layerOf(part.group)];
  return { visible: on, opacity: on ? 1 : 0 };
}

/** Groups that must be loaded to show the current layers and region. */
export function groupsNeeded(layers: Record<LayerId, boolean>, regionGroups: GroupId[]): GroupId[] {
  const need = new Set<GroupId>(['skin', ...regionGroups]);
  if (layers.skeleton) need.add('skeleton');
  if (layers.organs) { need.add('abdomen'); need.add('pelvis'); }
  return [...need];
}
