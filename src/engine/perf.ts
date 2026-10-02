/**
 * `?perf=1`: a small overlay for finding hitches on a real GPU (SwiftShader cannot time the
 * scene). Shows the frame interval, the worst interval of the last 5 s, what was drawn per
 * second (moving / still / AO frames, contact-shadow passes), long main-thread tasks and the
 * number of compiled shader programs. A frame over 50 ms is logged to the console with what the
 * engine did in it; a new shader program is logged too.
 */
import type * as THREE from 'three';

type Kind = 'moving' | 'still' | 'ao' | 'shadow';

export class PerfHud {
  private el: HTMLDivElement;
  private last = 0;
  private marks: string[] = [];
  private counts: Record<Kind, number> = { moving: 0, still: 0, ao: 0, shadow: 0 };
  private intervals: { t: number; dt: number }[] = [];
  private longTasks: { t: number; ms: number }[] = [];
  private programs = 0;
  private obs: PerformanceObserver | null = null;
  private timer: number;
  private notes: string[] = [];

  constructor(container: HTMLElement, private renderer: THREE.WebGLRenderer) {
    this.el = document.createElement('div');
    this.el.className = 'perf-hud';
    Object.assign(this.el.style, {
      position: 'absolute', left: '8px', bottom: '56px', zIndex: '50', pointerEvents: 'none',
      font: '11px/1.35 ui-monospace, monospace', color: '#e8ecf2', background: 'rgba(20,24,32,.78)',
      padding: '6px 8px', borderRadius: '6px', whiteSpace: 'pre',
    } as CSSStyleDeclaration);
    container.appendChild(this.el);
    try {
      this.obs = new PerformanceObserver((list) => {
        for (const e of list.getEntries()) {
          this.longTasks.push({ t: e.startTime, ms: e.duration });
          console.warn(`[perf] long task ${Math.round(e.duration)} ms`);
        }
      });
      this.obs.observe({ type: 'longtask', buffered: true });
    } catch { /* longtask not supported (Firefox, Safari) */ }
    this.timer = window.setInterval(() => this.paint(), 500);
  }

  /** called at the top of every animation frame */
  frameStart() {
    const t = performance.now();
    if (this.last) {
      const dt = t - this.last;
      this.intervals.push({ t, dt });
      if (dt > 50) console.warn(`[perf] slow frame ${Math.round(dt)} ms; previous frame did: ${this.marks.join(', ') || 'nothing (not the 3D scene)'}`);
    }
    this.last = t;
    this.marks = [];
    const n = this.renderer.info.programs?.length ?? 0;
    if (n !== this.programs) {
      if (this.programs) console.warn(`[perf] shader programs ${this.programs} → ${n}`);
      this.programs = n;
    }
  }

  /** something the engine did this frame, and its CPU time (GPU time is not visible here) */
  mark(kind: Kind, ms: number) {
    this.counts[kind]++;
    this.marks.push(`${kind} ${ms.toFixed(1)} ms`);
  }

  note(text: string) {
    console.info(`[perf] ${text}`);
    this.notes.push(text);
    if (this.notes.length > 3) this.notes.shift();
  }

  private paint() {
    const t = performance.now();
    this.intervals = this.intervals.filter((x) => t - x.t < 5000);
    this.longTasks = this.longTasks.filter((x) => t - x.t < 5000);
    const recent = this.intervals.filter((x) => t - x.t < 1000);
    const avg = recent.length ? recent.reduce((s, x) => s + x.dt, 0) / recent.length : 0;
    const worst = this.intervals.reduce((m, x) => Math.max(m, x.dt), 0);
    const c = this.counts;
    this.el.textContent = [
      `frame ${avg.toFixed(1)} ms  worst(5s) ${worst.toFixed(0)} ms`,
      `drawn/0.5s  moving ${c.moving}  still ${c.still}  ao ${c.ao}  shadow ${c.shadow}`,
      `long tasks(5s) ${this.longTasks.length}${this.longTasks.length ? ` max ${Math.round(Math.max(...this.longTasks.map((x) => x.ms)))} ms` : ''}`,
      `shader programs ${this.programs}`,
      ...this.notes,
    ].join('\n');
    this.counts = { moving: 0, still: 0, ao: 0, shadow: 0 };
  }

  dispose() {
    clearInterval(this.timer);
    this.obs?.disconnect();
    this.el.remove();
  }
}
