/**
 * Region navigation, a column on the right of the 3D view (phone: a bar at the bottom): the
 * bedside, the scan filter (all of them, or renal, gastric, cardiac, lung, DVT) and the scans'
 * regions stacked in groups (keys 0–9). The filter also picks which markers the body shows.
 * While a region is open with All, only that region's scan group stays.
 */
import { REGIONS, type Region } from '../anatomy/regions';
import { SCANS, SCAN_ORDER } from '../scans/registry';
import { actions, useApp } from '../state/store';
import { Icon } from './icons';

function RegionButton({ r }: { r: Region }) {
  const region = useApp((s) => s.region);
  const hover = useApp((s) => s.hoverRegion);
  return (
    <button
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
  );
}

export function RegionDock() {
  const region = useApp((s) => s.region);
  const dockScan = useApp((s) => s.dockScan);
  const all = dockScan === 'all';
  const shown = all ? SCAN_ORDER : SCAN_ORDER.filter((id) => id === dockScan);
  return (
    <nav className={`dock ${all ? 'all' : ''}`} aria-label="Regions">
      <button type="button" className={`dock-item dock-bed ${region === null ? 'active' : ''}`} aria-pressed={region === null} onClick={() => actions.bedside()}>
        <Icon name="bed" /> <span>Bedside</span> <kbd>0</kbd>
      </button>
      <div className="dock-scans" role="tablist" aria-label="Scan">
        <button type="button" role="tab" aria-selected={all} className={`dock-scan ${all ? 'on' : ''}`} onClick={() => actions.setDockScan('all')} title="Every scan's regions at once">All</button>
        {SCAN_ORDER.map((id) => (
          <button key={id} type="button" role="tab" aria-selected={dockScan === id} className={`dock-scan ${dockScan === id ? 'on' : ''}`} onClick={() => actions.setDockScan(id)} title={SCANS[id].sub}>
            {SCANS[id].label}
          </button>
        ))}
      </div>
      <div className="dock-groups">
        {shown.map((id) => (
          <div key={id} className="dock-group" role="group" aria-label={SCANS[id].label}>
            <span className="dock-group-label">{SCANS[id].label}</span>
            {REGIONS.filter((r) => r.scan === id).map((r) => <RegionButton key={r.id} r={r} />)}
          </div>
        ))}
      </div>
    </nav>
  );
}
