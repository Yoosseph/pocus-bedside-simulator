/**
 * Anatomy palette: a calm studio look in the spirit of Human Atlas — matte, slightly warm,
 * each system its own hue, nothing saturated. One material per part so later phases can fade
 * or highlight parts individually.
 */
import * as THREE from 'three';
import type { System } from '../anatomy/manifest';

const SYSTEM_COLOR: Record<System, string> = {
  integumentary: '#e6c3a9',
  skeletal: '#ece2cf',
  digestive: '#c9826f',
  urinary: '#b5584a',
  reproductive: '#c98d86',
  lymphatic: '#8c4a5a',
  arterial: '#c4473f',
  venous: '#4d68a8',
  muscular: '#b4574d',
};

/** per-part overrides where one system colour would read wrong */
const PART_COLOR: Record<string, string> = {
  liver: '#8f3f32',
  spleen: '#7e3a4f',
  'kidney-right': '#a9493d',
  'kidney-left': '#a9493d',
  bladder: '#d8b26e',
  stomach: '#d29a86',
  pancreas: '#e2c27f',
  colon: '#d4a28f',
  jejunum: '#dcaa96',
  ileum: '#dcaa96',
  duodenum: '#d8a48d',
  rectum: '#c98c7b',
  diaphragm: '#b8645a',
};

export function colorFor(key: string, system: System): THREE.Color {
  const hex = PART_COLOR[key] ?? (key.startsWith('costal-') ? '#cfdcd8' : SYSTEM_COLOR[system]);
  return new THREE.Color(hex);
}

export function createPartMaterial(key: string, system: System): THREE.MeshStandardMaterial {
  if (system === 'integumentary') {
    const m = new THREE.MeshPhysicalMaterial({
      color: colorFor(key, system),
      roughness: 0.62,
      metalness: 0,
      sheen: 0.25,
      sheenRoughness: 0.8,
      sheenColor: new THREE.Color('#ffd8c2'),
    });
    return m;
  }
  return new THREE.MeshStandardMaterial({
    color: colorFor(key, system),
    roughness: system === 'skeletal' ? 0.72 : 0.5,
    metalness: 0,
  });
}
