/**
 * The scanning loop (the original app's display scheme, now off the main thread):
 * a coarse image while the probe moves, the settled image ~150 ms after it stops, then the
 * 2× detail pass and, if the machine proved fast (2× under 500 ms), the 4× pass. Only one
 * request is in flight; a newer probe state supersedes an older one. The nearest standard view
 * and the "in this image" line are measured on the settled frame, as before.
 */
import { EngineClient } from './client';
import type { EngineCase, EngineWindow, FrameResult, InitResult, ProbeState, Quality, V3, WindowInfo } from './types';
import { UltrasoundScreen } from './screen';
import { getState, setState, store } from '../state/store';

const wrap180 = (a: number) => ((((a + 180) % 360) + 360) % 360) - 180;

export function clampState(w: WindowInfo, s: ProbeState): ProbeState {
  const c = (x: number, lo: number, hi: number) => Math.max(lo, Math.min(hi, x));
  return {
    u: c(s.u, w.u[0], w.u[1]),
    v: c(s.v, w.v[0], w.v[1]),
    rot: c(wrap180(s.rot), -w.lim.rot, w.lim.rot),
    fan: c(s.fan, -w.lim.fan, w.lim.fan),
    rock: c(s.rock, -w.lim.rock, w.lim.rock),
    press: w.press ? c(s.press || 0, w.press[0], w.press[1]) : 0,
  };
}

const WIN_LABEL: Record<EngineWindow, string> = { ruq: 'Right flank', luq: 'Left flank', pelvis: 'Suprapubic' };
const stars = (n: number) => '★★★'.slice(0, n) + '☆☆☆'.slice(0, 3 - n);

/** which way the indicator points, in words (the original app's TorsoUI.indicatorSay, short form) */
export function indicatorSay(i: [number, number, number]): string {
  const ax = [
    { k: Math.abs(i[2]), s: i[2] > 0 ? 'head' : 'feet' },
    { k: Math.abs(i[1]), s: i[1] > 0 ? 'anterior' : 'posterior' },
    { k: Math.abs(i[0]), s: i[0] > 0 ? 'pt. left' : 'pt. right' },
  ].sort((a, b) => b.k - a.k);
  return ax[1].k > 0.45 ? `${ax[0].s} + ${ax[1].s}` : ax[0].s;
}

/** the case in a few words (the original screen's second line) */
export function caseShort(c: EngineCase): string {
  const k = (x: EngineCase['right']) => {
    const bits = [x.hydro === 'none' ? '' : `${x.hydro} hydro`, x.length < 100 || x.cortex < 7 || x.echo === 'increased' ? 'chronic' : '', x.extra && x.extra !== 'none' ? x.extra : ''];
    return bits.filter(Boolean).join(', ') || 'normal';
  };
  const foley = c.bladder.foley && c.bladder.foley !== 'none' ? ' + Foley' : '';
  return `R ${k(c.right)} · L ${k(c.left)} · bladder ${c.bladder.volume}${foley} · ${c.sex === 'm' ? 'male' : 'female'}`;
}

export class UltrasoundController {
  readonly client = new EngineClient(getState().sex === 'female' ? 'f' : 'm');
  info: InitResult | null = null;
  screen: UltrasoundScreen | null = null;
  /** called with every displayed frame (the 3D probe and scan plane follow it) */
  onFrame?: (f: FrameResult, image: HTMLCanvasElement) => void;
  /** the engine case changed (the 3D scene follows: Foley kit, organ sizes) */
  onCase?: (c: EngineCase) => void;
  /** a drag step was answered; clamped = the pointer is past the window's edge */
  onDrag?: (clamped: boolean) => void;
  private inflight = false;
  private dirty: Quality | null = null;
  private settleTimer = 0;
  private gen = 0;
  private anim = 0;
  private hd2ms: number | null = null;
  private last: FrameResult | null = null;
  private unsub: () => void;

  constructor() {
    this.client.ready.then((info) => {
      this.info = info;
      setState({ usReady: true });
      this.request('settled');
    }).catch((e) => setState({ usError: `The ultrasound engine did not start: ${e.message}` }));
    let prev = getState();
    this.unsub = store.subscribe((s) => {
      if (s.labels !== prev.labels && this.screen) { this.screen.labels = s.labels; this.screen.draw(); }
      if (s.frozen !== prev.frozen) { this.updateText(); if (!s.frozen) this.request('settled'); }
      prev = s;
    });
  }

  attachScreen(canvas: HTMLCanvasElement) {
    this.screen = new UltrasoundScreen(canvas);
    this.screen.labels = getState().labels;
    if (this.last) { this.screen.setFrame(this.last); this.updateText(); }
  }
  detachScreen() { this.screen = null; }
  redraw() { this.screen?.draw(); }

  window(id: EngineWindow): WindowInfo | null { return this.info?.windows[id] ?? null; }

  /** move the probe (partial state, on the current or a new window) */
  set(partial: Partial<ProbeState>, win = getState().win, settle = true) {
    const w = this.window(win);
    if (!w || getState().frozen) return;
    this.cancelAnim();
    const base = win === getState().win ? getState().probe : w.home;
    const probe = clampState(w, { ...base, ...partial });
    setState({ win, probe, targetView: null });
    this.request('coarse');
    if (settle) this.settleSoon();
  }
  /**
   * Dragging the probe over the skin: the newest skin point (engine mm) is located and imaged
   * in one worker round trip. Points that arrive while one is in flight replace each other, so
   * the image follows the hand at the worker's pace and never queues up behind it.
   */
  dragTo(point: V3) {
    if (!this.info || getState().frozen) return;
    this.cancelAnim();
    this.dragPoint = point;
    this.pumpDrag();
  }
  private dragPoint: V3 | null = null;
  private dragBusy = false;
  private pumpDrag() {
    if (this.dragBusy || !this.dragPoint) return;
    const point = this.dragPoint;
    this.dragPoint = null;
    this.dragBusy = true;
    const { win, probe, depth } = getState();
    const w = this.window(win)!;
    const gen = ++this.gen;
    clearTimeout(this.settleTimer);
    this.client.drag(win, point, probe, depth, { u: w.u, v: w.v }).then((r) => {
      if (r && gen === this.gen && !getState().frozen) {
        setState({ probe: clampState(w, { ...getState().probe, u: r.u, v: r.v }), targetView: null });
        this.onDrag?.(r.clamped);
        if (r.frame) this.show(r.frame);
      }
    }).catch((e) => console.error(e)).finally(() => {
      this.dragBusy = false;
      if (this.dragPoint) this.pumpDrag();
      else this.settleSoon();
    });
  }
  nudge(key: keyof ProbeState, dv: number) {
    this.set({ [key]: (getState().probe[key] || 0) + dv } as Partial<ProbeState>);
  }
  setDepth(mm: number) {
    const w = this.window(getState().win);
    if (!w) return;
    setState({ depth: Math.max(w.depthRange[0], Math.min(w.depthRange[1], Math.round(mm / 10) * 10)) });
    this.request('coarse');
    this.settleSoon();
  }
  reset() {
    const w = this.window(getState().win);
    if (w) this.set({ ...w.home });
  }
  /** jump to a window's home, without animation (entering a region) */
  enterWindow(win: EngineWindow, viewId?: string) {
    const w = this.window(win);
    if (!w) return;
    this.cancelAnim();
    const c = viewId ? this.info!.canon[viewId] : null;
    const view = viewId ? this.info!.views.find((v) => v.id === viewId) : null;
    setState({ win, probe: clampState(w, c ? c.state : w.home), depth: view?.scoreDepth ?? w.depth, frozen: false, targetView: viewId ?? null });
    this.request('settled');
  }

  /** glide to a standard view's calibrated state (the original "Go to a view") */
  goToView(id: string, ms = 1100) {
    const info = this.info;
    if (!info) return;
    const c = info.canon[id], view = info.views.find((v) => v.id === id);
    if (!c || !view) return;
    if (getState().frozen) setState({ frozen: false });
    if (c.window !== getState().win) { this.enterWindow(c.window, id); return; }
    this.cancelAnim();
    const from = { ...getState().probe }, to = c.state, w = this.window(c.window)!;
    const dRot = wrap180(to.rot - from.rot);
    const t0 = performance.now();
    setState({ depth: view.scoreDepth, targetView: id });
    const step = (now: number) => {
      const f = Math.min(1, (now - t0) / ms), e = f < 0.5 ? 2 * f * f : 1 - Math.pow(-2 * f + 2, 2) / 2;
      const s: ProbeState = {
        u: from.u + (to.u - from.u) * e, v: from.v + (to.v - from.v) * e, rot: from.rot + dRot * e,
        fan: from.fan + (to.fan - from.fan) * e, rock: from.rock + (to.rock - from.rock) * e, press: from.press + ((to.press || 0) - from.press) * e,
      };
      setState({ probe: clampState(w, s) });
      this.request(f < 1 ? 'coarse' : 'settled');
      if (f < 1) this.anim = requestAnimationFrame(step);
      else this.anim = 0;
    };
    this.anim = requestAnimationFrame(step);
  }
  private cancelAnim() { if (this.anim) { cancelAnimationFrame(this.anim); this.anim = 0; } }

  /** change the engine case (partial, deep-merged by Renal.setCase); the image is redone */
  async setCase(c: Partial<EngineCase>) {
    if (!this.info) await this.client.ready;
    const next = await this.client.setCase(c);
    this.info!.case = next;
    this.onCase?.(next);
    this.updateText();
    this.request('settled');
    return next;
  }

  toggleFreeze() { setState({ frozen: !getState().frozen }); }

  private settleSoon() {
    clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.request('settled'), 150);
  }

  /** ask for an image; coalesces while one is in flight */
  request(q: Quality) {
    if (!this.info || getState().frozen) return;
    if (this.inflight) {
      // a pending settled request outranks a coarse one
      if (!this.dirty || q !== 'coarse') this.dirty = q;
      return;
    }
    this.inflight = true;
    const gen = ++this.gen;
    const { win, probe, depth } = getState();
    this.client.frame(win, probe, depth, q).then((f) => {
      this.inflight = false;
      if (f && gen === this.gen) this.show(f);
      if (q === 'hd2' && f) this.hd2ms = f.ms;
      const next = this.dirty;
      this.dirty = null;
      if (next) { this.request(next); return; }
      if (!f) return;
      // the detail ladder after a settled frame
      if (q === 'settled') {
        setState({ indicator: indicatorSay(f.pose.i) });
        this.client.nearest(win, probe).then((n) => setState({ nearest: n, inImage: f.inImage ?? '' })).then(() => this.updateText());
        this.request('hd2');
      } else if (q === 'hd2' && this.hd2ms != null && this.hd2ms < 500) this.request('hd4');
    }).catch((e) => { this.inflight = false; console.error(e); });
  }

  private show(f: FrameResult) {
    if (getState().frozen) return;
    this.last = f;
    if (this.screen) { this.screen.setFrame(f); this.updateText(); }
    else this.offscreen().setFrame(f);
    this.onFrame?.(f, (this.screen ?? this.offscreen()).image);
  }
  private off: UltrasoundScreen | null = null;
  private offscreen() { return (this.off ??= new UltrasoundScreen(document.createElement('canvas'))); }

  private updateText() {
    const s = getState(), n = s.nearest;
    const scr = this.screen;
    if (!scr) return;
    scr.text = {
      title: `Supine · ${WIN_LABEL[s.win]}`,
      sub: this.info ? caseShort(this.info.case) : '',
      nearest: n?.view ? `≈ ${n.view.short} ${stars(n.stars)}` : 'no standard view',
      nearestOk: !!n?.view,
      frozen: s.frozen,
    };
    scr.draw();
  }

  get lastFrame() { return this.last; }

  dispose() {
    this.unsub();
    this.cancelAnim();
    clearTimeout(this.settleTimer);
    this.client.dispose();
  }
}
