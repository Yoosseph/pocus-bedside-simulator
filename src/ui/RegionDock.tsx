/**
 * Bottom navigation: the bedside, the scan (all of them, or renal, gastric, cardiac, lung, DVT)
 * and its regions (keys 0–9). Choosing a scan shows its regions here and its markers on the
 * body; "All" shows every scan's regions and markers at once, grouped by scan.
 */
import { REGIONS, type Region } from '../anatomy/regions';
import { SCANS, SCAN_ORDER } from '../scans/registry';
import { actions, useApp } from '../state/store';
import { Icon } from './icons';

function RegionButton({ r, compact }: { r: Region; compact?: boolean }) {
  const region = useApp((s) => s.region);
  const hover = useApp((s) => s.hoverRegion);
  return (
    <button
      type="button"
      className={`dock-item ${compact ? 'compact' : ''} ${region === r.id ? 'active' : ''} ${hover === r.id ? 'hover' : ''}`}
      aria-pressed={region === r.id}
      onClick={() => actions.selectRegion(r.id)}
      onPointerEnter={() => actions.setHover(r.id)}
      onPointerLeave={() => actions.setHover(null)}
      title={r.blurb}
    >
      {!compact && <Icon name="probe" />} <span>{r.label}</span> {r.key && <kbd>{r.key}</kbd>}
    </button>
  );
}

export function RegionDock() {
  const region = useApp((s) => s.region);
  const dockScan = useApp((s) => s.dockScan);
  const all = dockScan === 'all';
  return (
    <nav className={`dock ${all ? 'all' : ''}`} aria-label="Regions">
      <div className="dock-scans" role="tablist" aria-label="Scan">
        <button type="button" role="tab" aria-selected={all} className={`dock-scan ${all ? 'on' : ''}`} onClick={() => actions.setDockScan('all')} title="Every scan's regions at once">All</button>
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
        {all ? (
          <div className="dock-groups">
            {SCAN_ORDER.map((id) => (
              <div key={id} className="dock-group">
                <span className="dock-group-label">{SCANS[id].label}</span>
                {REGIONS.filter((r) => r.scan === id).map((r) => <RegionButton key={r.id} r={r} compact />)}
              </div>
            ))}
          </div>
        ) : REGIONS.filter((r) => r.scan === dockScan).map((r) => <RegionButton key={r.id} r={r} />)}
      </div>
    </nav>
  );
}
