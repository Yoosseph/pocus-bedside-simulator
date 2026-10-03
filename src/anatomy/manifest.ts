/** Shape of public/models/<sex>/manifest.json (written by tools/pipeline/build_atlas.mjs). */
import type { RegionId } from './regions';

export type Vec3 = [number, number, number];
export type LayerId = 'skin' | 'muscles' | 'arteries' | 'veins' | 'nerves' | 'organs' | 'skeleton';

export interface PartInfo {
  key: string;
  name: string;
  fma: string;
  /** source system (BodyParts3D / Human Atlas wording) */
  system: string;
  layer: LayerId;
  /** visual style (styles.ts) */
  style: string;
  triangles: number;
  bounds: [Vec3, Vec3];
  centre: Vec3;
  /** rough fibre direction (muscles, tendons) for the shader's grain */
  fibre?: Vec3;
  /** part of an arm (hidden on that side while its flank is inspected) */
  arm?: 'right' | 'left';
}

export interface Manifest {
  sex: 'male' | 'female';
  source: string;
  /** body RAS, metres: +X patient right, +Y anterior, +Z superior */
  frame: string;
  layers: LayerId[];
  files: Record<LayerId, { file: string; bytes: number; parts: number; triangles: number }>;
  parts: PartInfo[];
  /** the renal regions' hotspots (the other scans' are placed from their engines) */
  anchors: Partial<Record<RegionId, { point: Vec3; normal: Vec3 }>>;
  landmarks: {
    kidneyRight: Vec3; kidneyLeft: Vec3; bladder: Vec3; xiphoidTip: Vec3; symphysisTop: Vec3;
    /** external urethral meatus (the Foley's entry) and the direction the catheter leaves it */
    meatus?: Vec3; meatusDir?: Vec3;
  };
  /** renal regions from the pipeline; the other scans' regions are added at load (Engine.resolveRegions) */
  regions: Partial<Record<RegionId, { targets: string[]; isolate: string[] }>>;
  /** parts that move together in the alignment (a kidney with its internal parts, the bladder's pieces) */
  groups?: { kidneyRight: string[]; kidneyLeft: string[]; bladder: string[] };
}

export async function loadManifest(sex: 'male' | 'female'): Promise<Manifest> {
  const res = await fetch(`${import.meta.env.BASE_URL}models/${sex}/manifest.json`);
  if (!res.ok) throw new Error(`Could not load the ${sex} body manifest (${res.status})`);
  return res.json();
}
