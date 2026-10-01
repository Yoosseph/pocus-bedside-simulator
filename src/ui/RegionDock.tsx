/** Bottom navigation: the bedside and the three scanning regions (keys 0–3). */
import { REGIONS } from '../anatomy/regions';
import { actions, useApp } from '../state/store';
import { Icon } from './icons';

export function RegionDock() {
  const region = useApp((s) => s.region);
  const hover = useApp((s) => s.hoverRegion);
  return (
    <nav className="dock" aria-label="Regions">
      <button type="button" className={`dock-item ${region === null ? 'active' : ''}`} aria-pressed={region === null} onClick={() => actions.bedside()}>
        <Icon name="bed" /> <span>Bedside</span> <kbd>0</kbd>
      </button>
      <span className="dock-sep" aria-hidden />
      {REGIONS.map((r) => (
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
          <Icon name="probe" /> <span>{r.label}</span> <kbd>{r.key}</kbd>
        </button>
      ))}
    </nav>
  );
}
