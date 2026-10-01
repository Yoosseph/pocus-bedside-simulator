import { describe, expect, it } from 'vitest';
import { cutLayers, partFilter } from './visibility';
import { REGIONS, REGION_BY_ID, regionForKey } from '../anatomy/regions';
import { defaultLayers, peel, unpeel, cutAt } from '../anatomy/layers';

const regions = {
  'right-flank': { targets: ['kR'], isolate: ['kR', 'rib12'] },
  'left-flank': { targets: ['kL'], isolate: ['kL'] },
  suprapubic: { targets: ['bl'], isolate: ['bl'] },
};

describe('layers', () => {
  it('opens without skin, everything else on (Human Atlas style)', () => {
    const l = defaultLayers();
    expect(l.skin).toBe(false);
    expect(l.muscles && l.skeleton && l.organs && l.arteries && l.veins && l.nerves).toBe(true);
  });
  it('peels outer → inner, vessels and nerves together, never the skeleton', () => {
    let l = { ...defaultLayers(), skin: true };
    l = peel(l); expect(l.skin).toBe(false);
    l = peel(l); expect(l.muscles).toBe(false);
    l = peel(l); expect([l.arteries, l.veins, l.nerves]).toEqual([false, false, false]);
    l = peel(l); expect(l.organs).toBe(false);
    l = peel(l); expect(l.skeleton).toBe(true);
    l = unpeel(l); expect(l.organs).toBe(true);
    l = unpeel(l); expect([l.arteries, l.veins, l.nerves]).toEqual([true, true, true]);
  });
  it('cuts by peel depth and never cuts bone', () => {
    expect(cutAt('skin', 1)).toBe(true);
    expect(cutAt('muscles', 1)).toBe(false);
    expect(cutAt('organs', 4)).toBe(true);
    expect(cutAt('skeleton', 4)).toBe(false);
    expect([...cutLayers('right-flank', 3)].sort()).toEqual(['arteries', 'muscles', 'nerves', 'skin', 'veins']);
    expect(cutLayers(null, 4).size).toBe(0);
  });
});

describe('part visibility', () => {
  it('shows everything at the bedside', () => {
    expect(partFilter({ region: null, isolate: false, regions })({ key: 'x', arm: 'right' })).toBe(true);
  });
  it('moves the near arm out of the way while its flank is inspected', () => {
    const f = partFilter({ region: 'right-flank', isolate: false, regions });
    expect(f({ key: 'a', arm: 'right' })).toBe(false);
    expect(f({ key: 'b', arm: 'left' })).toBe(true);
  });
  it('isolates the region', () => {
    const f = partFilter({ region: 'right-flank', isolate: true, regions });
    expect(f({ key: 'rib12' })).toBe(true);
    expect(f({ key: 'liver' })).toBe(false);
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
