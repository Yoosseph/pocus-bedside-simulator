/**
 * The scans as the app uses them, checked against their engines (loaded in Node exactly as the
 * workers load them: the shared js/ files + scans/<id>/js, tools/scan-load.js):
 *   - every region's views and start view exist in its engine and are shown to the learner;
 *   - the registry's load order is scan.json's;
 *   - the lung cases the app offers are the engine's own.
 */
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { describe, expect, it } from 'vitest';
import { REGIONS } from '../anatomy/regions';
import { SCANS } from './registry';
import { LUNG_CASES } from '../state/scanCases';

const require = createRequire(import.meta.url);
const ROOT = join(__dirname, '..', '..');
const scanLoad = require(join(ROOT, 'tools', 'scan-load.js'));
const load = (id: string) => scanLoad(join(ROOT, 'scans', id));

describe('scans', () => {
  for (const id of ['gastric', 'cardiac', 'dvt'] as const) {
    it(`${id}: every region view exists in the engine and is shown`, () => {
      const T = load(id), V = T.Views;
      const shown = new Set(V.LIST.filter((v: { id: string }) => (V.shown ? V.shown(v) : true)).map((v: { id: string }) => v.id));
      for (const r of REGIONS.filter((x) => x.scan === id)) {
        expect(shown.has(r.startView)).toBe(true);
        expect(T.TTE.WINDOWS[r.window]).toBeTruthy();
        for (const v of r.views) expect(V.BY ? !!V.BY[v] : true, `${id} view ${v}`).toBe(true);
      }
    });
  }
  it('lung: the zones and cases are the engine’s', () => {
    const T = load('lung');
    const zones = T.Lung.zones.map((z: { id: string }) => z.id).sort();
    expect(REGIONS.filter((r) => r.scan === 'lung').flatMap((r) => r.views).sort()).toEqual(zones);
    expect(LUNG_CASES.map((c) => c.id).sort()).toEqual(T.Lung.cases.map((c: { id: string }) => c.id).sort());
    for (const c of LUNG_CASES) expect(T.Lung.cases.find((x: { id: string }) => x.id === c.id).name).toBe(c.name);
  });
  it('the registry loads each scan in scan.json order', () => {
    for (const id of ['gastric', 'cardiac', 'dvt', 'lung'] as const) {
      const m = scanLoad.manifest(join(ROOT, 'scans', id));
      expect(SCANS[id].files).toEqual(m.files.map((f: string) => (m.shared.includes(f) ? `engine/${f}.js` : `engine/${id}/${f}.js`)));
    }
  });
});
