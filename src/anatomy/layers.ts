/**
 * Anatomical layers, outer → inner. The order is the peel order: "Peel" removes the outermost
 * visible layer; inspecting a region cuts the outer layers away around its window.
 */
import type { LayerId } from './manifest';

export interface LayerDef {
  id: LayerId;
  label: string;
  swatch: string;
  /** shown when the app opens (Human Atlas style: the body without skin) */
  defaultOn: boolean;
  /** cut away in an inspected window at peel depth ≥ this (0 = never cut) */
  peelAt: number;
}

export const LAYER_DEFS: LayerDef[] = [
  { id: 'skin', label: 'Skin', swatch: '#e3bfa4', defaultOn: false, peelAt: 1 },
  { id: 'muscles', label: 'Muscles', swatch: '#a9483f', defaultOn: true, peelAt: 2 },
  { id: 'arteries', label: 'Arteries', swatch: '#c8382e', defaultOn: true, peelAt: 3 },
  { id: 'veins', label: 'Veins', swatch: '#3a62b8', defaultOn: true, peelAt: 3 },
  { id: 'nerves', label: 'Nerves', swatch: '#dcb44e', defaultOn: true, peelAt: 3 },
  { id: 'organs', label: 'Organs', swatch: '#b0705a', defaultOn: true, peelAt: 4 },
  { id: 'skeleton', label: 'Skeleton', swatch: '#e9e1cd', defaultOn: true, peelAt: 0 },
];

export const LAYER_IDS: LayerId[] = LAYER_DEFS.map((l) => l.id);

/** what each peel depth removes in the inspected window */
export const PEEL_STEPS = ['Nothing', 'Skin', 'Muscles', 'Vessels and nerves', 'Neighbouring organs'];

/** the order layers are downloaded: what the opening view shows first */
// the skin (0.5 MB, hidden by default) comes first: the probe sits on it and the alignment
// is measured on it
export const LOAD_ORDER: LayerId[] = ['skin', 'muscles', 'skeleton', 'organs', 'arteries', 'veins', 'nerves'];

export function defaultLayers(): Record<LayerId, boolean> {
  return Object.fromEntries(LAYER_DEFS.map((l) => [l.id, l.defaultOn])) as Record<LayerId, boolean>;
}

/** Peel: switch off the outermost visible layer (returns the new visibility). */
export function peel(layers: Record<LayerId, boolean>): Record<LayerId, boolean> {
  const out = { ...layers };
  const first = LAYER_IDS.find((id) => out[id] && id !== 'skeleton');
  if (first) {
    out[first] = false;
    // vessels and nerves go together
    if (first === 'arteries' || first === 'veins' || first === 'nerves') out.arteries = out.veins = out.nerves = false;
  }
  return out;
}

/** Restore: switch the innermost hidden layer above the visible ones back on. */
export function unpeel(layers: Record<LayerId, boolean>): Record<LayerId, boolean> {
  const out = { ...layers };
  const firstOn = LAYER_IDS.findIndex((id) => out[id]);
  const idx = firstOn < 0 ? LAYER_IDS.length - 1 : firstOn - 1;
  if (idx < 0) return out;
  const id = LAYER_IDS[idx];
  out[id] = true;
  if (id === 'arteries' || id === 'veins' || id === 'nerves') out.arteries = out.veins = out.nerves = true;
  return out;
}

/** is this layer cut away in the inspected window at this peel depth? */
export function cutAt(layer: LayerId, depth: number): boolean {
  const def = LAYER_DEFS.find((l) => l.id === layer)!;
  return def.peelAt > 0 && depth >= def.peelAt;
}
