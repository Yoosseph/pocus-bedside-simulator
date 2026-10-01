import { describe, expect, it } from 'vitest';
import { groupsNeeded, layerOf, resolvePart } from './visibility';
import { REGIONS, REGION_BY_ID, regionForKey } from '../anatomy/regions';

describe('visibility', () => {
  it('maps groups to layers', () => {
    expect(layerOf('skin')).toBe('skin');
    expect(layerOf('skeleton')).toBe('skeleton');
    expect(layerOf('abdomen')).toBe('organs');
    expect(layerOf('pelvis')).toBe('organs');
  });
  it('hides a part whose layer is off', () => {
    const layers = { skin: true, skeleton: false, organs: true };
    expect(resolvePart({ group: 'skeleton' }, layers).visible).toBe(false);
    expect(resolvePart({ group: 'pelvis' }, layers)).toEqual({ visible: true, opacity: 1 });
  });
  it('always needs the skin (the probe collides with it even when hidden)', () => {
    expect(groupsNeeded({ skin: false, skeleton: false, organs: false }, [])).toContain('skin');
  });
  it('loads a region\'s groups on entry', () => {
    expect(groupsNeeded({ skin: true, skeleton: false, organs: false }, ['skeleton', 'pelvis']).sort()).toEqual(['pelvis', 'skeleton', 'skin']);
  });
});

describe('regions', () => {
  it('maps one-to-one onto the engine windows', () => {
    expect(REGIONS.map((r) => r.window).sort()).toEqual(['luq', 'pelvis', 'ruq']);
    expect(REGION_BY_ID['suprapubic'].views).toEqual(['bl-trans', 'bl-sag']);
  });
  it('covers the six views', () => {
    expect(REGIONS.flatMap((r) => r.views).sort()).toEqual(['bl-sag', 'bl-trans', 'lk-long', 'lk-short', 'rk-long', 'rk-short']);
  });
  it('has unique keyboard shortcuts', () => {
    expect(regionForKey('2')?.id).toBe('left-flank');
    expect(new Set(REGIONS.map((r) => r.key)).size).toBe(REGIONS.length);
  });
});
