/** Human Atlas style layer stack: outer → inner, eye toggles, peel and restore. */
import { LAYER_DEFS } from '../anatomy/layers';
import { actions, useApp } from '../state/store';
import { Icon } from './icons';

export function LayersPanel() {
  const layers = useApp((s) => s.layers);
  const loaded = useApp((s) => s.loaded);
  const open = useApp((s) => s.layersOpen);
  const selected = useApp((s) => s.selected);
  const foley = useApp((s) => s.foley);
  const gown = useApp((s) => s.gown);
  return (
    <section className={`panel layers ${open ? 'open' : ''}`} aria-label="Anatomy layers">
      <button type="button" className="layers-toggle" onClick={() => actions.toggleLayersSheet()} aria-expanded={open}>
        <Icon name="layers" /> Layers
      </button>
      <div className="layers-body">
        <div className="panel-head">
          <h2 className="panel-title">Anatomy</h2>
          <span className="panel-meta">outer → inner</span>
        </div>
        <ul className="layer-list">
          {LAYER_DEFS.map((l, i) => (
            <li key={l.id}>
              <button
                type="button"
                className={`layer ${layers[l.id] ? 'on' : ''} ${loaded[l.id] ? '' : 'pending'}`}
                aria-pressed={layers[l.id]}
                onClick={() => actions.toggleLayer(l.id)}
                title={layers[l.id] ? `Hide ${l.label.toLowerCase()}` : `Show ${l.label.toLowerCase()}`}
              >
                <span className="depth">{i + 1}</span>
                <span className="swatch" style={{ background: l.swatch }} />
                <span className="layer-name">{l.label}</span>
                <Icon name={layers[l.id] ? 'eye' : 'eye-off'} />
              </button>
            </li>
          ))}
        </ul>
        <div className="panel-head equipment-head">
          <h2 className="panel-title">Equipment</h2>
        </div>
        <ul className="layer-list">
          <li>
            <button
              type="button"
              className={`layer ${gown ? 'on' : ''}`}
              aria-pressed={gown}
              onClick={() => actions.toggleGown()}
              title={gown ? 'Take the gown off (the lower body and genitalia show)' : 'Cover the lower body and genitalia with a gown'}
            >
              <span className="depth" />
              <span className="swatch" style={{ background: '#8fb2c8' }} />
              <span className="layer-name">Gown</span>
              <Icon name={gown ? 'eye' : 'eye-off'} />
            </button>
          </li>
          <li>
            <button
              type="button"
              className={`layer ${foley ? 'on' : ''}`}
              aria-pressed={foley}
              onClick={() => actions.toggleFoley()}
              title={foley ? 'Remove the Foley catheter' : 'Put in a Foley catheter (the balloon shows in the bladder image)'}
            >
              <span className="depth" />
              <span className="swatch" style={{ background: '#e5bd3e' }} />
              <span className="layer-name">Foley catheter</span>
              <Icon name={foley ? 'eye' : 'eye-off'} />
            </button>
          </li>
        </ul>
        <div className="peel-row">
          <button type="button" className="btn" onClick={() => actions.peel()} title="Remove the outermost visible layer (P)">
            <Icon name="peel" /> Peel
          </button>
          <button type="button" className="btn" onClick={() => actions.unpeel()} title="Put the last removed layer back (Shift+P)">
            <Icon name="restore" /> Restore
          </button>
          <button type="button" className="btn ghost" onClick={() => actions.resetLayers()} title="Back to the opening layers">
            Reset
          </button>
        </div>
        {selected && (
          <div className="selected-card">
            <div className="selected-head">
              <strong>{selected.name}</strong>
              <button type="button" className="icon-btn" aria-label="Clear selection" onClick={() => actions.select(null)}><Icon name="close" /></button>
            </div>
            <span className="selected-sys">{selected.system}</span>
          </div>
        )}
      </div>
    </section>
  );
}
