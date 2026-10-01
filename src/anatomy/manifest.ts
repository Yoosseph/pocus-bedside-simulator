/** Shape of public/models/<sex>/manifest.json (written by tools/pipeline/build_body.py). */
import type { RegionId } from './regions';

export type Vec3 = [number, number, number];
export type GroupId = 'skin' | 'skeleton' | 'abdomen' | 'pelvis';
export type System =
  | 'integumentary' | 'skeletal' | 'digestive' | 'urinary' | 'reproductive'
  | 'lymphatic' | 'arterial' | 'venous' | 'muscular';

export interface PartInfo {
  key: string;
  name: string;
  fma: string;
  group: GroupId;
  system: System;
  triangles: number;
  centre: Vec3;
  bounds: [Vec3, Vec3];
  /** fitted from another source (female gaps, phase 7) */
  derived: boolean;
}

export interface Manifest {
  sex: 'male' | 'female';
  source: string;
  /** body RAS, metres: +X patient right, +Y anterior, +Z superior */
  frame: string;
  parts: PartInfo[];
  groups: Record<GroupId, string>;
  regions: Record<RegionId, { groups: GroupId[]; isolate: string[] }>;
  anchors: Record<RegionId, { point: Vec3; normal: Vec3 }>;
  files?: Record<string, number>;
}

export async function loadManifest(sex: 'male' | 'female'): Promise<Manifest> {
  const res = await fetch(`${import.meta.env.BASE_URL}models/${sex}/manifest.json`);
  if (!res.ok) throw new Error(`Could not load the ${sex} body manifest (${res.status})`);
  return res.json();
}
