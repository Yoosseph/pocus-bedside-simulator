/**
 * The thin typed adapter between the app and one of Yuriy's engines, which runs unchanged in a
 * Web Worker (engine.worker.ts) — one worker per scan. The main thread never waits on it:
 * every call is a promise.
 */
import type { EngineGeometry, EngineSolids, EngineCase, EngineWindow, FrameResult, InitResult, NearestResult, PoseInfo, ProbeState, Quality, ScanSetup, V3, WorkerRequest } from './types';
import { SCANS, type ScanId } from '../scans/registry';

type Pending = { resolve: (v: any) => void; reject: (e: Error) => void };

export class EngineClient {
  private worker: Worker;
  private rid = 0;
  private pending = new Map<number, Pending>();
  readonly ready: Promise<InitResult>;

  constructor(sex: 'm' | 'f' = 'm', readonly scan: ScanId = 'renal') {
    this.worker = new Worker(new URL('./engine.worker.ts', import.meta.url), { type: 'classic', name: scan === 'renal' ? 'ultrasound-engine' : `ultrasound-${scan}` });
    this.worker.onmessage = (ev: MessageEvent<{ rid: number; ok: boolean; result?: unknown; error?: string }>) => {
      const p = this.pending.get(ev.data.rid);
      if (!p) return;
      this.pending.delete(ev.data.rid);
      if (ev.data.ok) p.resolve(ev.data.result);
      else p.reject(new Error(ev.data.error));
    };
    // a worker that fails to parse or throws at top level never answers: fail every waiting call
    // (above all `ready`) so the UI shows an error instead of "Starting…" forever
    this.worker.onerror = (e) => {
      console.error('ultrasound engine worker:', e.message);
      const err = new Error(e.message || 'worker error');
      for (const p of this.pending.values()) p.reject(err);
      this.pending.clear();
    };
    const base = new URL(import.meta.env.BASE_URL, location.href).href;
    this.ready = this.call<InitResult>({ type: 'init', base, sex, scan, files: SCANS[scan].files });
  }

  private call<T>(req: WorkerRequest): Promise<T> {
    const rid = ++this.rid;
    return new Promise<T>((resolve, reject) => {
      this.pending.set(rid, { resolve, reject });
      this.worker.postMessage({ rid, req });
    });
  }

  /** an image; null when a newer frame replaced this one, or when the footprint is off the body */
  async frame(win: EngineWindow, state: ProbeState, depth: number, quality: Quality, time?: number): Promise<FrameResult | null> {
    const r = await this.call<FrameResult | { superseded: true } | { offBody: true }>({ type: 'frame', win, state, depth, quality, time });
    return 'rgba' in r ? r : null;
  }
  nearest(win: EngineWindow, state: ProbeState) {
    return this.call<NearestResult>({ type: 'nearest', win, state });
  }
  pose(win: EngineWindow, state: ProbeState) {
    return this.call<PoseInfo | null>({ type: 'pose', win, state });
  }
  locate(win: EngineWindow, point: V3, v: number) {
    return this.call<{ u: number; v: number }>({ type: 'locate', win, point, v });
  }
  /** one drag step; null when a newer probe move superseded it */
  async drag(win: EngineWindow, point: V3, state: ProbeState, depth: number, lim: { u: [number, number]; v: [number, number] }, time?: number, quality: 'coarse' | 'live' = 'coarse') {
    const r = await this.call<{ u: number; v: number; clamped: boolean; frame: FrameResult | null } | { superseded: true }>({ type: 'drag', win, point, state, depth, lim, time, quality });
    return 'u' in r ? r : null;
  }
  geometry(grid: { win: EngineWindow; u: number; v: number }[]) {
    return this.call<EngineGeometry>({ type: 'geometry', grid });
  }
  solids() {
    return this.call<EngineSolids>({ type: 'solids' });
  }
  setCase(c: Partial<EngineCase>) {
    return this.call<EngineCase>({ type: 'setCase', c });
  }
  /** the scan's own case, the patient's position, the lung's probe and gain */
  setup(s: ScanSetup) {
    return this.call<{ position: string | null; scanCase?: Record<string, unknown>; targets?: Record<string, unknown> }>({ type: 'setup', s });
  }
  dispose() {
    this.worker.terminate();
  }
}
