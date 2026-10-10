/**
 * Anatomy colours and surface qualities, in the anatomy-atlas convention (Human Atlas):
 * muscles brick red with a fibre grain, arteries red, veins blue, nerves yellow, bone ivory.
 * Matte, slightly warm, never saturated; living tissue a touch glossier (anatomy.ts TISSUE adds
 * a thin wet clearcoat and per-part shade variation).
 */
export interface Style {
  color: string;
  roughness: number;
  /** fibre grain strength (0…1), stretched along the part's fibre axis */
  grain?: number;
}

export const STYLES: Record<string, Style> = {
  skin: { color: '#e2b79a', roughness: 0.6 },
  hair: { color: '#5a4332', roughness: 0.62, grain: 0.6 },
  lip: { color: '#c98a80', roughness: 0.5 },
  muscle: { color: '#a7423a', roughness: 0.55, grain: 0.7 },
  tendon: { color: '#e8e2d6', roughness: 0.4, grain: 0.45 },
  artery: { color: '#c9352b', roughness: 0.42 },
  vein: { color: '#2f5fbf', roughness: 0.45 },
  nerve: { color: '#e0b84a', roughness: 0.5 },
  brain: { color: '#e6c3b6', roughness: 0.6 },
  bone: { color: '#ece4d1', roughness: 0.72 },
  cartilage: { color: '#c9dcd7', roughness: 0.45 },
  tooth: { color: '#f2eee4', roughness: 0.35 },
  liver: { color: '#7f3328', roughness: 0.42 },
  kidney: { color: '#9a3f35', roughness: 0.42 },
  bladder: { color: '#d7b06a', roughness: 0.45 },
  ureter: { color: '#d4a56a', roughness: 0.45 },
  spleen: { color: '#723047', roughness: 0.42 },
  gallbladder: { color: '#5f8a4c', roughness: 0.4 },
  pancreas: { color: '#e0b77a', roughness: 0.55 },
  gut: { color: '#d4927f', roughness: 0.42 },
  mesentery: { color: '#ecd29a', roughness: 0.55 },
  gland: { color: '#c48c4f', roughness: 0.5 },
  reproductive: { color: '#c7867c', roughness: 0.5 },
  heart: { color: '#9e3d36', roughness: 0.45, grain: 0.4 },
  cavity: { color: '#6e2a2a', roughness: 0.6 },
  valve: { color: '#e8d6c4', roughness: 0.45 },
  airway: { color: '#d8b7b2', roughness: 0.5 },
  eye: { color: '#d8dcdf', roughness: 0.35 },
  'eye-clear': { color: '#c9dde6', roughness: 0.15 },
  sclera: { color: '#f1efe8', roughness: 0.3 },
  duct: { color: '#9bbf6a', roughness: 0.45 },
  organ: { color: '#c48d7c', roughness: 0.5 },
};

export function styleFor(key: string): Style {
  return STYLES[key] ?? STYLES.organ;
}
