/**
 * The scanning loop (the original app's display scheme, now off the main thread):
 * a coarse image while the probe moves, the settled image ~150 ms after it stops, then the
 * 2× detail pass and, if the machine proved fast (2× under 500 ms), the 4× pass. Only one
 * request is in flight; a newer probe state supersedes an older one. The nearest standard view
 * and the "in this image" line are measured on the settled frame, as before.
 *
 * Several scans: each has its own engine in its own worker (EngineClient). The renal engine
 * starts with the app (the alignment and the renal case need it); the other scans' engines are
 * started by the 3D engine once the renal one is aligned (Engine.startScans). The probe always
 * drives the ACTIVE scan — the one whose region is inspected (store.scan).
 * High quality mode (store.quality): the moving images are 'live' (settled resolution) instead of
 * coarse; the settled image and its detail ladder still follow once the probe stops.
 * The lung's images move (breathing, the lung pulse): while a lung region is open the settled
 * image is redrawn continuously with the clock.
 */
import { EngineClient } from './client';
import type { EngineCase, EngineWindow, FrameResult, InitResult, ProbeState, Quality, V3, WindowInfo } from './types';
import { UltrasoundScreen } from './screen';
import { getState, setState, store } from '../state/store';
import { SCANS, type ScanId } from '../scans/registry';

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

/** the other scans' case line on the screen */
function scanCaseShort(scan: ScanId): string {
  const s = getState();
  if (scan === 'gastric') {
    const c = s.gastricCase;
    const what = c.contents === 'empty' ? (c.secretions ? `empty, ${c.secretions} mL secretions` : 'empty') : c.contents === 'solid' ? `solid, ${c.size}` : `clear fluid ${c.volume} mL`;
    return `${what} · ${c.age} y · ${c.weight} kg`;
  }
  if (scan === 'dvt') {
    const c = s.dvtCase;
    const clot = c.thrombus === 'none' ? 'no thrombus' : `thrombus: ${c.thrombus}, ${c.occlusion}, ${c.echogenicity}`;
    return `${c.leg} leg · ${clot}${c.mimic !== 'none' ? ` · ${c.mimic}` : ''}`;
  }
  if (scan === 'lung') return `${s.lung.caseName} · ${s.lung.probe} probe · gain ${s.lung.gain} %`;
  if (scan === 'cardiac') return 'normal heart';
  return '';
}

const POS_LABEL: Record<string, string> = { supine: 'Supine', rld: 'Right lateral', decubitus: 'Left lateral', trend: 'Trendelenburg', knee: 'Leg up' };

export class UltrasoundController {
  /** the renal engine (the app's first): the alignment, the kidneys, the bladder and the Foley */
  readonly client: EngineClient;
  private clients = new Map<ScanId, EngineClient>();
  private infos = new Map<ScanId, InitResult>();
  screen: UltrasoundScreen | null = null;
  /** called with every displayed frame (the 3D probe and scan plane follow it) */
  onFrame?: (f: FrameResult, image: HTMLCanvasElement, scan: ScanId) => void;
  /** the engine case changed (the 3D scene follows: Foley kit, organ sizes) */
  onCase?: (c: EngineCase) => void;
  /** another scan's case or position changed (its 3D solids follow) */
  onScanSetup?: (scan: ScanId) => void;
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
  private sex: 'm' | 'f';
  /** the animated scans' clock (s) */
  private t0 = performance.now();
  private live = 0;
  private lastNearest = 0;
  /** scans whose engine did not start, with the message to show while that scan is active */
  private failed = new Map<ScanId, string>();

  constructor() {
    this.sex = getState().sex === 'female' ? 'f' : 'm';
    this.client = new EngineClient(this.sex, 'renal');
    this.clients.set('renal', this.client);
    this.client.ready.then((info) => {
      this.infos.set('renal', info);
      setState({ usReady: true });
      if (getState().scan === 'renal') this.request('settled');
    }).catch((e) => this.fail('renal', e));
    let prev = getState();
    this.unsub = store.subscribe((s) => {
      if (s.labels !== prev.labels && this.screen) { this.screen.labels = s.labels; this.screen.draw(); }
      if (s.frozen !== prev.frozen) { this.updateText(); if (!s.frozen) this.request('settled'); }
      prev = s;
    });
  }

  /** start another scan's engine (idempotent); resolves with its InitResult */
  startScan(scan: ScanId): Promise<InitResult> {
    let c = this.clients.get(scan);
    if (!c) {
      c = new EngineClient(this.sex, scan);
      this.clients.set(scan, c);
      c.ready.then((info) => {
        this.infos.set(scan, info);
        if (getState().scan === scan) { setState({ usReady: true }); this.request('settled'); }
      }).catch((e) => this.fail(scan, e));
    }
    return c.ready;
  }

  /** an engine that did not start: say so while its scan is the active one (not only in the console) */
  private fail(scan: ScanId, e: unknown) {
    const msg = `The ${scan === 'renal' ? '' : `${SCANS[scan].label.toLowerCase()} `}ultrasound engine did not start: ${(e instanceof Error ? e.message : String(e)).split('\n')[0]}`;
    console.error(`${scan} engine:`, e);
    this.failed.set(scan, msg);
    if (getState().scan === scan) setState({ usError: msg, usReady: false });
  }
  clientFor(scan: ScanId): EngineClient | null { return this.clients.get(scan) ?? null; }
  infoFor(scan: ScanId): InitResult | null { return this.infos.get(scan) ?? null; }

  /** the active scan's engine and what it said at start */
  get scan(): ScanId { return getState().scan; }
  get active(): EngineClient { return this.clients.get(this.scan) ?? this.client; }
  get info(): InitResult | null { return this.infos.get(this.scan) ?? null; }
  get renalInfo(): InitResult | null { return this.infos.get('renal') ?? null; }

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
    this.request(this.moveQ());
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
    const scan = this.scan;
    clearTimeout(this.settleTimer);
    this.active.drag(win, point, probe, depth, { u: w.u, v: w.v }, this.clock(), this.moveQ() as 'coarse' | 'live').then((r) => {
      if (r && gen === this.gen && !getState().frozen && scan === this.scan) {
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
    this.request(this.moveQ());
    this.settleSoon();
  }
  reset() {
    const w = this.window(getState().win);
    if (w) this.set({ ...w.home });
  }
  /** jump to a window's home (or a view's calibrated state), without animation (entering a region) */
  enterWindow(win: EngineWindow, viewId?: string, scan: ScanId = this.scan) {
    if (scan !== getState().scan) {
      this.last = null;
      setState({ scan, nearest: null, inImage: '', usReady: this.infos.has(scan), usError: this.failed.get(scan) ?? null, measure: null });
    }
    const info = this.infos.get(scan);
    if (!info) {
      // its engine is still starting: open on the window's home once it is in
      setState({ win, targetView: viewId ?? null, frozen: false });
      // a failure is reported by startScan (usError); nothing to open then
      this.startScan(scan).then(() => { if (getState().scan === scan && getState().win === win) this.enterWindow(win, viewId, scan); }, () => {});
      return;
    }
    const w = info.windows[win];
    if (!w) return;
    this.cancelAnim();
    const c = viewId ? info.canon[viewId] : null;
    const view = viewId ? info.views.find((v) => v.id === viewId) : null;
    if (view?.position) this.setPosition(scan, view.position);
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
    if (view.position) this.setPosition(this.scan, view.position);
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
      this.request(f < 1 ? this.moveQ() : 'settled');
      if (f < 1) this.anim = requestAnimationFrame(step);
      else this.anim = 0;
    };
    this.anim = requestAnimationFrame(step);
  }
  private cancelAnim() { if (this.anim) { cancelAnimationFrame(this.anim); this.anim = 0; } }

  /** change the engine case (partial, deep-merged by Renal.setCase); the image is redone */
  async setCase(c: Partial<EngineCase>) {
    if (!this.renalInfo) await this.client.ready;
    const next = await this.client.setCase(c);
    this.renalInfo!.case = next;
    this.onCase?.(next);
    this.updateText();
    if (this.scan === 'renal') this.request('settled');
    return next;
  }

  /** another scan's case (gastric, DVT, lung: case id, probe and gain) */
  async setScanCase(scan: ScanId, c: Record<string, unknown>, extra: { probe?: string; gain?: number } = {}) {
    const client = this.clients.get(scan);
    if (!client) return;
    await client.ready;
    const r = await client.setup({ case: c, ...extra });
    const info = this.infos.get(scan);
    if (info) info.scanCase = r.scanCase;
    if (scan === 'gastric' && r.targets) setState({ gastricTargets: r.targets as never });
    this.onScanSetup?.(scan);
    this.updateText();
    if (scan === this.scan) { this.request('settled'); }
  }
  /** the patient's position for a scan's engine (gastric: supine / rld; cardiac: decubitus / supine / null = the window's own) */
  setPosition(scan: ScanId, position: string | null) {
    const pos = { ...getState().positions, [scan]: position };
    if (getState().positions[scan] === position) return;
    setState({ positions: pos });
    const client = this.clients.get(scan);
    if (!client) return;
    void client.ready.then(() => client.setup({ position })).then(() => {
      this.onScanSetup?.(scan);
      if (scan === this.scan) { this.updateText(); this.request('settled'); }
    });
  }

  toggleFreeze() { setState({ frozen: !getState().frozen, calipers: null }); if (this.screen) { this.screen.calipers = []; this.screen.draw(); } }

  /**
   * Gastric Measure (the gastric app's calipers): on the frozen image, two clicks across the
   * antrum's outer wall give d₁, two more d₂; a fifth click starts again.
   */
  caliperAt(e: PointerEvent) {
    const scr = this.screen, s = getState();
    if (!scr || s.scan !== 'gastric' || !s.frozen) return;
    const r = (e.target as HTMLElement).getBoundingClientRect();
    const p = scr.toImage(e.clientX - r.left, e.clientY - r.top);
    if (!p) return;
    const pts = scr.calipers.length >= 4 ? [p] : [...scr.calipers, p];
    scr.calipers = pts;
    scr.draw();
    const pairs: { a: [number, number]; b: [number, number] }[] = [];
    for (let k = 0; k + 1 < pts.length; k += 2) pairs.push({ a: pts[k], b: pts[k + 1] });
    setState({ calipers: pairs });
  }
  clearCalipers() { if (this.screen) { this.screen.calipers = []; this.screen.draw(); } setState({ calipers: null }); }

  /** the image quality while the probe moves: coarse (Standard) or the settled resolution (High) */
  private moveQ(): Quality { return getState().quality === 'high' ? 'live' : 'coarse'; }

  private settleSoon() {
    clearTimeout(this.settleTimer);
    this.settleTimer = window.setTimeout(() => this.request('settled'), 150);
  }

  /** the animated scans' time (s); 0 for the still ones */
  private clock() { return SCANS[this.scan].kind === 'lung' ? (performance.now() - this.t0) / 1000 : undefined; }

  /** ask for an image; coalesces while one is in flight */
  request(q: Quality) {
    if (!this.info || getState().frozen) return;
    if (this.inflight) {
      // a pending settled request outranks a moving (coarse / live) one
      const moving = (x: Quality) => x === 'coarse' || x === 'live';
      if (!this.dirty || !moving(q) || moving(this.dirty)) this.dirty = q;
      return;
    }
    this.inflight = true;
    const gen = ++this.gen;
    const { win, probe, depth } = getState();
    const scan = this.scan;
    const animated = SCANS[scan].kind === 'lung';
    this.active.frame(win, probe, depth, q, this.clock()).then((f) => {
      this.inflight = false;
      const current = scan === this.scan;
      if (f && gen === this.gen && current) this.show(f);
      if (q === 'hd2' && f) this.hd2ms = f.ms;
      const next = this.dirty;
      this.dirty = null;
      if (next) { this.request(next); return; }
      if (!f || !current) return;
      // the detail ladder after a settled frame
      if (q === 'settled') {
        setState({ indicator: indicatorSay(f.pose.i), measure: f.measure ?? null });
        const now = performance.now();
        if (!animated || now - this.lastNearest > 700) {
          this.lastNearest = now;
          this.active.nearest(win, probe).then((n) => setState({ nearest: n, inImage: f.inImage ?? '' })).then(() => this.updateText());
        }
        if (animated) this.keepLive();
        else this.request('hd2');
      } else if (q === 'hd2' && this.hd2ms != null && this.hd2ms < 500) this.request('hd4');
    }).catch((e) => { this.inflight = false; console.error(e); });
  }

  /** the lung breathes: the next settled frame as soon as this one is shown, while a region is open */
  private keepLive() {
    cancelAnimationFrame(this.live);
    this.live = requestAnimationFrame(() => {
      const s = getState();
      if (!s.region || s.frozen || SCANS[this.scan].kind !== 'lung') return;
      this.request('settled');
    });
  }

  private show(f: FrameResult) {
    if (getState().frozen) return;
    this.last = f;
    if (this.screen) { this.screen.setFrame(f); this.updateText(); }
    else this.offscreen().setFrame(f);
    this.onFrame?.(f, (this.screen ?? this.offscreen()).image, this.scan);
  }
  private off: UltrasoundScreen | null = null;
  private offscreen() { return (this.off ??= new UltrasoundScreen(document.createElement('canvas'))); }

  private updateText() {
    const s = getState(), n = s.nearest;
    const scr = this.screen;
    if (!scr) return;
    const scan = this.scan, info = this.info;
    const winName = info?.windows[s.win]?.name ?? '';
    const pos = scan === 'cardiac' ? (s.positions.cardiac ?? info?.windows[s.win]?.pos ?? 'supine') : scan === 'gastric' ? (s.positions.gastric ?? 'supine')
      : scan === 'dvt' && s.win === 'popliteal' ? 'knee' : 'supine';
    scr.text = {
      title: `${POS_LABEL[pos] ?? pos} · ${winName}`,
      sub: scan === 'renal' ? (this.renalInfo ? caseShort(this.renalInfo.case) : '') : scanCaseShort(scan),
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
    cancelAnimationFrame(this.live);
    clearTimeout(this.settleTimer);
    for (const c of this.clients.values()) c.dispose();
  }
}
