/** On-screen probe controls: tilt pad (fan / rock), rotation knob, compression slider. */
import { useRef } from 'react';
import { useApp } from '../state/store';
import { useEngine } from './context';

export function TiltPad() {
  const engine = useEngine();
  const probe = useApp((s) => s.probe);
  const win = useApp((s) => s.win);
  const ref = useRef<HTMLDivElement>(null);
  const lim = engine?.us.window(win)?.lim ?? { fan: 60, rock: 60, rot: 180 };
  const set = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    const x = ((e.clientX - r.left) / r.width) * 2 - 1, y = ((e.clientY - r.top) / r.height) * 2 - 1;
    engine?.us.set({ rock: Math.max(-1, Math.min(1, x)) * lim.rock, fan: -Math.max(-1, Math.min(1, y)) * lim.fan });
  };
  const px = (probe.rock / lim.rock) * 50 + 50, py = (-probe.fan / lim.fan) * 50 + 50;
  return (
    <div
      ref={ref}
      className="tilt-pad"
      role="slider"
      aria-label="Tilt: fan up/down, rock left/right"
      aria-valuetext={`fan ${Math.round(probe.fan)}°, rock ${Math.round(probe.rock)}°`}
      tabIndex={0}
      onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); set(e); }}
      onPointerMove={(e) => { if (e.buttons) set(e); }}
      onDoubleClick={() => engine?.us.set({ fan: 0, rock: 0 })}
    >
      <span className="pad-axis h" /><span className="pad-axis v" />
      <span className="pad-tag t">fan</span><span className="pad-tag l">rock ◀</span><span className="pad-tag r">▶ rock</span>
      <span className="pad-dot" style={{ left: `${px}%`, top: `${py}%` }} />
    </div>
  );
}

export function RotateKnob() {
  const engine = useEngine();
  const rot = useApp((s) => s.probe.rot);
  const ref = useRef<HTMLDivElement>(null);
  const start = useRef<{ a: number; rot: number } | null>(null);
  const angle = (e: React.PointerEvent) => {
    const r = ref.current!.getBoundingClientRect();
    return (Math.atan2(e.clientX - (r.left + r.width / 2), -(e.clientY - (r.top + r.height / 2))) * 180) / Math.PI;
  };
  return (
    <div
      ref={ref}
      className="knob"
      role="slider"
      aria-label="Rotate the probe"
      aria-valuenow={Math.round(rot)}
      tabIndex={0}
      onPointerDown={(e) => { (e.target as HTMLElement).setPointerCapture(e.pointerId); start.current = { a: angle(e), rot }; }}
      onPointerMove={(e) => {
        if (!e.buttons || !start.current) return;
        let d = angle(e) - start.current.a;
        if (d > 180) d -= 360; if (d < -180) d += 360;
        // clockwise on screen = the probe turned clockwise (negative rot in the engine)
        engine?.us.set({ rot: start.current.rot - d });
      }}
      onPointerUp={() => (start.current = null)}
      onDoubleClick={() => engine?.us.set({ rot: 0 })}
    >
      <span className="knob-face" style={{ transform: `rotate(${-rot}deg)` }}>
        <span className="knob-mark" />
      </span>
      <span className="knob-val">{Math.round(rot)}°</span>
    </div>
  );
}

export function PressSlider({ max = 40, label = 'Press' }: { max?: number; label?: string }) {
  const engine = useEngine();
  const press = useApp((s) => s.probe.press);
  return (
    <label className="press">
      <span className="ctl-label">{label}</span>
      <input type="range" min={0} max={max} step={max > 20 ? 1 : 0.25} value={press} onChange={(e) => engine?.us.set({ press: +e.target.value })} aria-label="Compression (mm)" />
    </label>
  );
}
