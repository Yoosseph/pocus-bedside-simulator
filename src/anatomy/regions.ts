/**
 * Scanning regions. Each region is one of the ultrasound engine's surface windows
 * (js/windows.js); adding a region means adding a window and its views to the engine side
 * and an entry here. The 3D anchor (where the hotspot sits on the skin) comes from the
 * body's manifest, computed by tools/pipeline/build_body.py.
 */
export type RegionId = 'right-flank' | 'left-flank' | 'suprapubic';
export type EngineWindow = 'ruq' | 'luq' | 'pelvis';

export interface Region {
  id: RegionId;
  /** the engine window this region scans through */
  window: EngineWindow;
  label: string;
  /** what the region is for, one line */
  blurb: string;
  /** keyboard shortcut */
  key: string;
  /** views in this region (engine Views ids), for later phases */
  views: string[];
  /**
   * Camera framing on entry: the sphere to fit (radius, m) and the direction to look from, in
   * body RAS (+x patient right, +y anterior = up on the bed, +z head).
   */
  frame: { radius: number; dir: [number, number, number] };
  /** the engine view the probe starts on when the region is inspected */
  startView: string;
}

export const REGIONS: Region[] = [
  {
    id: 'right-flank', window: 'ruq', label: 'Right flank', key: '1',
    blurb: 'Right kidney, long and short axis, with the liver beside it.',
    views: ['rk-long', 'rk-short'], frame: { radius: 0.34, dir: [1, 0.42, -0.06] }, startView: 'rk-long',
  },
  {
    id: 'left-flank', window: 'luq', label: 'Left flank', key: '2',
    blurb: 'Left kidney, long and short axis, with the spleen beside it.',
    views: ['lk-long', 'lk-short'], frame: { radius: 0.34, dir: [-1, 0.38, -0.1] }, startView: 'lk-long',
  },
  {
    id: 'suprapubic', window: 'pelvis', label: 'Suprapubic', key: '3',
    blurb: 'Bladder, transverse and sagittal; Foley balloon.',
    views: ['bl-trans', 'bl-sag'], frame: { radius: 0.34, dir: [0.45, 1, -0.6] }, startView: 'bl-trans',
  },
];

export const REGION_BY_ID: Record<RegionId, Region> = Object.fromEntries(REGIONS.map((r) => [r.id, r])) as Record<RegionId, Region>;

export function regionForKey(key: string): Region | undefined {
  return REGIONS.find((r) => r.key === key);
}
