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
    expect(partFilter({ region: null, isolate: false, regions })({ key: 'x', arm: 'right', name: 'X' })).toBe(true);
  });
  it('moves the near arm out of the way while its flank is inspected', () => {
    const f = partFilter({ region: 'right-flank', isolate: false, regions });
    expect(f({ key: 'a', arm: 'right', name: 'A' })).toBe(false);
    expect(f({ key: 'b', arm: 'left', name: 'B' })).toBe(true);
  });
  it('isolates the region', () => {
    const f = partFilter({ region: 'right-flank', isolate: true, regions });
    expect(f({ key: 'rib12', name: 'Right twelfth rib' })).toBe(true);
    expect(f({ key: 'liver', name: 'Liver' })).toBe(false);
  });
});

describe('the gown', () => {
  it('hides the external genitalia everywhere while it is on, and only then', () => {
    for (const region of [null, 'suprapubic', 'right-flank'] as const) {
      for (const isolate of [false, true]) {
        const on = partFilter({ region, isolate, regions, gown: true }), off = partFilter({ region, isolate: false, regions });
        expect(on({ key: 'bl', name: 'Glans penis' })).toBe(false);
        expect(on({ key: 'bl', name: 'Pubic hair' })).toBe(false);
        expect(on({ key: 'bl', name: 'Right testis' })).toBe(false);
        expect(off({ key: 'bl', name: 'Glans penis' })).toBe(true);
      }
    }
    expect(partFilter({ region: null, isolate: false, regions, gown: true })({ key: 'bl', name: 'Urinary bladder' })).toBe(true);
  });
});

describe('regions', () => {
  it('keeps the three renal regions on the renal engine windows', () => {
    expect(REGIONS.filter((r) => r.scan === 'renal').map((r) => r.window).sort()).toEqual(['luq', 'pelvis', 'ruq']);
    expect(REGION_BY_ID['suprapubic'].views).toEqual(['bl-trans', 'bl-sag']);
    expect(REGIONS.filter((r) => r.scan === 'renal').flatMap((r) => r.views).sort()).toEqual(['bl-sag', 'bl-trans', 'lk-long', 'lk-short', 'rk-long', 'rk-short']);
  });
  it('gives every other scan its regions, each starting on one of its own views', () => {
    for (const scan of ['gastric', 'cardiac', 'lung', 'dvt'] as const) {
      const rs = REGIONS.filter((r) => r.scan === scan);
      expect(rs.length).toBeGreaterThan(0);
      for (const r of rs) { expect(r.views).toContain(r.startView); expect(r.parts).toBeTruthy(); }
    }
  });
  it('has unique keyboard shortcuts', () => {
    expect(regionForKey('2')?.id).toBe('left-flank');
    const keys = REGIONS.map((r) => r.key).filter(Boolean);
    expect(new Set(keys).size).toBe(keys.length);
  });
  it('moves the near arm out of the way for the chest and apical windows too', () => {
    const f = partFilter({ region: 'apical', isolate: false, regions });
    expect(f({ key: 'a', arm: 'left', name: 'A' })).toBe(false);
    expect(f({ key: 'b', arm: 'right', name: 'B' })).toBe(true);
  });
});
