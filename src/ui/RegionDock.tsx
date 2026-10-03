/**
 * Bottom navigation: the bedside, the scan (renal, gastric, cardiac, lung, DVT) and that scan's
 * regions (keys 0–9). Choosing a scan shows its regions here and its markers on the body.
 */
import { REGIONS } from '../anatomy/regions';
import { SCANS, SCAN_ORDER } from '../scans/registry';
import { actions, useApp } from '../state/store';
import { Icon } from './icons';

export function RegionDock() {
  const region = useApp((s) => s.region);
  const hover = useApp((s) => s.hoverRegion);
  const dockScan = useApp((s) => s.dockScan);
  return (
    <nav className="dock" aria-label="Regions">
      <div className="dock-scans" role="tablist" aria-label="Scan">
        {SCAN_ORDER.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={dockScan === id} className={`dock-scan ${dockScan === id ? 'on' : ''}`} onClick={() => actions.setDockScan(id)} title={SCANS[id].sub}>
            {SCANS[id].label}
          </button>
        ))}
      </div>
      <div className="dock-row">
        <button type="button" className={`dock-item ${region === null ? 'active' : ''}`} aria-pressed={region === null} onClick={() => actions.bedside()}>
          <Icon name="bed" /> <span>Bedside</span> <kbd>0</kbd>
        </button>
        <span className="dock-sep" aria-hidden />
        {REGIONS.filter((r) => r.scan === dockScan).map((r) => (
          <button
            key={r.id}
            type="button"
            className={`dock-item ${region === r.id ? 'active' : ''} ${hover === r.id ? 'hover' : ''}`}
            aria-pressed={region === r.id}
            onClick={() => actions.selectRegion(r.id)}
            onPointerEnter={() => actions.setHover(r.id)}
            onPointerLeave={() => actions.setHover(null)}
            title={r.blurb}
          >
            <Icon name="probe" /> <span>{r.label}</span> {r.key && <kbd>{r.key}</kbd>}
          </button>
        ))}
      </div>
    </nav>
  );
}
