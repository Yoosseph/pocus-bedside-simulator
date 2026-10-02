/**
 * The imperative 3D engine (Dental Scope pattern): owns Three.js and the render loop,
 * subscribes to the app store, never re-renders React per frame. Renders on demand.
 *
 * Frames
 *   body RAS (manifest, GLBs): metres, +X patient right, +Y anterior, +Z superior.
 *   world: metres, +Y up; the bed along Z with the head at -Z: world = (-x, y, -z) + offset.
 *   engine: Yuriy's body frame, mm, +x patient left, +y anterior, +z cranial (alignment.ts).
 */
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { REGION_BY_ID, type RegionId } from '../anatomy/regions';
import { loadManifest, type LayerId, type Manifest, type Vec3 } from '../anatomy/manifest';
import { LAYER_IDS, LOAD_ORDER } from '../anatomy/layers';
import { actions, getState, setState, store, type AppState } from '../state/store';
import { cutLayers, partFilter } from '../state/visibility';
import { Animator } from './animator';
import { AssetLoader } from './assets';
import { Anatomy } from './anatomy';
import { BED, DENT, FoleyKit, buildBed } from './bed';
import { CameraRig } from './camera';
import { Hotspots } from './hotspots';
import { Drape } from './drape';
import { Probe } from './probe';
import { EngineSolids3D } from './solids';
import { ContactShadow, Pipeline, buildStage } from './stage';
import { UltrasoundController } from '../ultrasound/controller';
import { engineDirToRAS, engineToRAS, fitSimilarity, rasToEngine, engineAxesToRAS, type Similarity } from '../ultrasound/alignment';
import { fitToSkin, skinGrid, type FitResult } from '../ultrasound/fit';
import { bladderMove, closestSkinFrom, insideShift, kidneyMove, organShape, type OrganMove, type OrganShape } from '../ultrasound/organs';
import type { EngineCase, EngineGeometry, EngineKidney, FrameResult } from '../ultrasound/types';
import { engineCase } from '../state/cases';
import { BVHBuilder } from './bvhBuilder';
import { PerfHud } from './perf';

THREE.Mesh.prototype.raycast = acceleratedRaycast;
THREE.BufferGeometry.prototype.computeBoundsTree = computeBoundsTree;
THREE.BufferGeometry.prototype.disposeBoundsTree = disposeBoundsTree;

const BEDSIDE = {
  target: new THREE.Vector3(0, 0.72, 0.02),
  direction: new THREE.Vector3(-0.78, 0.62, 0.52).normalize(),
  portrait: new THREE.Vector3(-0.3, 0.82, 0.72).normalize(),
  radius: 0.86,
};
/** how far below the skin the inspection cut-away is centred, and its radius (m) */
const CUT = { depth: 0.05, radius: 0.115 };

export class Engine {
  readonly scene = new THREE.Scene();
  readonly animator = new Animator();
  readonly renderer: THREE.WebGLRenderer;
  readonly rig: CameraRig;
  readonly us: UltrasoundController;
  anatomy: Anatomy | null = null;
  manifest: Manifest | null = null;
  /** engine → body RAS (rough fit, see alignment.ts) */
  sim: Similarity | null = null;
  readonly bodyRoot = new THREE.Group();
  readonly foley = new FoleyKit();
  readonly drape = new Drape();
  readonly probe = new Probe();
  /** the engine's ribs, bladder and Foley parts in the cut-away (solids.ts) */
  readonly solids = new EngineSolids3D();
  private hotspots: Hotspots;
  private pipeline: Pipeline;
  private shadow = new ContactShadow();
  private ground: THREE.Object3D[];
  private loader = new AssetLoader();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private down: { x: number; y: number; t: number } | null = null;
  private drag: { pointerId: number } | null = null;
  /** touch points on the canvas (for the two-finger twist) */
  private touches = new Map<number, { x: number; y: number }>();
  /** two-finger twist of the held probe: the angle between the fingers, and the not yet applied turn */
  private twist: { angle: number; acc: number } | null = null;
  private needsRender = true;
  private aoDue = false;
  private lastMotion = 0;
  private lastT = performance.now();
  private raf = 0;
  private unsub: (() => void)[] = [];
  private resizeObs?: ResizeObserver;
  private size = { w: 1, h: 1 };
  private dpr = { full: 1, moving: 1 };
  /** the last frame was drawn at the moving resolution (a full one is due once still) */
  private lowShown = false;
  private bvh = new BVHBuilder();
  private perf: PerfHud | null = null;
  private disposed = false;
  private tooltip: HTMLDivElement;
  private hoverT = 0;
  private hoverKey: string | null = null;
  /** world contact of the probe and the world beam direction (for the cut-away and the camera) */
  private contact = new THREE.Vector3();
  private beam = new THREE.Vector3(0, -1, 0);
  frames = 0;
  /** the user has moved the camera since the last automatic framing */
  private userMoved = false;
  /** when the scene was last drawn (tests wait for quiet) */
  lastRender = 0;

  constructor(private container: HTMLElement, labelLayer: HTMLElement) {
    const params = new URLSearchParams(location.search);
    const low = params.get('quality') === 'low';
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: low });
    // dynamic resolution: full pixel ratio when still, about 60 % of it while anything moves
    // (a high-DPI screen otherwise shades 2.5× the pixels in every frame of a drag)
    this.dpr.full = Math.min(window.devicePixelRatio || 1, window.innerWidth < 768 ? 1.5 : 2);
    this.dpr.moving = Math.max(1, Math.round(this.dpr.full * 0.6 * 4) / 4);
    this.renderer.setPixelRatio(this.dpr.full);
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.ACESFilmicToneMapping;
    this.renderer.toneMappingExposure = 1.08;
    this.renderer.domElement.className = 'scene-canvas';
    container.appendChild(this.renderer.domElement);

    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.animator.reducedMotion = !!reduce?.matches;
    reduce?.addEventListener?.('change', (e) => (this.animator.reducedMotion = e.matches));
    const camera = new THREE.PerspectiveCamera(34, 1, 0.02, 40);
    this.rig = new CameraRig(camera, this.renderer.domElement, this.animator);
    this.rig.controls.addEventListener('change', () => { this.needsRender = true; this.motion(); });
    this.rig.onUserInteract = () => { this.userMoved = true; actions.setHover(null); };

    ({ ground: this.ground } = buildStage(this.scene, this.renderer, this.shadow));
    this.scene.add(this.shadow.group, buildBed(), this.foley.group, this.drape.group, this.bodyRoot, this.probe.group, this.probe.scan, this.solids.group);
    this.bodyRoot.matrixAutoUpdate = false;
    this.hotspots = new Hotspots(labelLayer, (id) => actions.selectRegion(id), (id) => actions.setHover(id));
    this.scene.add(this.hotspots.group);
    const mobile = window.innerWidth < 768 || /Mobi|Android/i.test(navigator.userAgent);
    this.pipeline = new Pipeline(this.renderer, this.scene, camera, !low && !mobile, this.dpr.moving < this.dpr.full ? this.dpr.moving : null);
    if (params.get('perf') === '1') this.perf = new PerfHud(container, this.renderer);

    this.tooltip = document.createElement('div');
    this.tooltip.className = 'part-tooltip';
    this.tooltip.hidden = true;
    container.appendChild(this.tooltip);

    this.us = new UltrasoundController();
    this.us.onFrame = (f, img) => this.onFrame(f, img);
    this.us.onDrag = (clamped) => { this.dragClamped = clamped; };
    this.us.onCase = (c) => this.applyCase(c);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointercancel', this.onPointerUp);
    el.addEventListener('pointerleave', () => { actions.setHover(null); this.setTooltip(null); });
    el.addEventListener('wheel', this.onWheel, { capture: true, passive: false });
    window.addEventListener('keydown', this.onKey);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.frameBedside(0);
  }

  // ------------------------------------------------------------------ start-up
  async start() {
    try {
      setState({ loading: { label: 'Anatomy', progress: 0 } });
      const manifest = await loadManifest(getState().sex);
      if (this.disposed) return;
      this.manifest = manifest;
      this.placeBody(manifest);
      const anatomy = new Anatomy(manifest, this.loader, `${import.meta.env.BASE_URL}models/${manifest.sex}/`);
      this.anatomy = anatomy;
      this.bodyRoot.add(anatomy.root);
      for (const id of Object.keys(manifest.anchors) as RegionId[]) {
        const a = manifest.anchors[id];
        this.hotspots.add(id, this.toWorld(a.point), this.dirToWorld(a.normal));
      }
      // the Foley kit: catheter into the urethral meatus; shown only when the case has a Foley
      const lmk = manifest.landmarks;
      if (lmk.meatus && lmk.meatusDir) this.foley.connect(this.toWorld(lmk.meatus), this.dirToWorld(lmk.meatusDir));
      this.foley.group.visible = false;
      this.unsub.push(store.subscribe((st, prev) => this.onState(st, prev)));
      this.applyVisibility(getState());
      this.loop();
      // the alignment needs the engine, the skin (fit) and the organs (moves); see align()
      this.us.client.ready.then((info) => {
        this.applyCase(info.case);
        this.align();
        // the patient's case (presets, the Edit case drawer) and the Foley (Layers panel; ?foley=1)
        this.pushCase(0);
      });
      // layers in order: what the opening view shows first
      let done = 0;
      for (const id of LOAD_ORDER) {
        setState({ loading: { label: labelOf(id), progress: done / LOAD_ORDER.length } });
        await anatomy.loadLayer(id, (p) => setState({ loading: { label: labelOf(id), progress: (done + p) / LOAD_ORDER.length } }));
        if (this.disposed) return;
        done++;
        setState({ loaded: { ...getState().loaded, [id]: true } });
        this.applyVisibility(getState());
        this.shadow.dirty = true;
        this.needsRender = true;
        if (id === 'skin') { anatomy.prepareRaycast('skin'); this.align(); this.buildDrape(); }
        if (id === 'organs') this.moveOrgans();
      }
      setState({ loading: null });
      this.scheduleBVH();
      this.warmShaders();
    } catch (e) {
      setState({ loading: null, error: e instanceof Error ? e.message : String(e) });
    }
  }

  /** build the pickers in a worker, one layer at a time (the skin's is built at load) */
  private scheduleBVH() {
    const todo = LAYER_IDS.filter((id) => id !== 'skin');
    const next = async () => {
      const a = this.anatomy;
      if (this.disposed || !todo.length || !a) return;
      const id = todo.shift()!;
      const t0 = performance.now();
      try { await a.prepareRaycastAsync(id, this.bvh); } catch { a.prepareRaycast(id); }
      this.perf?.note(`picker ${id} ${Math.round(performance.now() - t0)} ms (worker)`);
      void next();
    };
    void next();
  }

  /** compile the cut-away shader variants now, not on the first region or peel */
  private warmShaders() {
    const a = this.anatomy;
    if (!a || this.disposed) return;
    const t0 = performance.now(), p0 = this.renderer.info.programs?.length ?? 0;
    void a.warmCutShaders(this.renderer, this.rig.camera, this.scene, [null, ...this.pipeline.targets]).then(() => {
      this.perf?.note(`cut shaders warmed: +${(this.renderer.info.programs?.length ?? 0) - p0} programs, ${Math.round(performance.now() - t0)} ms`);
    });
  }

  // ------------------------------------------------------------------ alignment (phase 3)
  /** the fit report (window skin, landmarks, organ moves) — tests and the handoff read it */
  alignment: { fit: FitResult; organs: Record<string, OrganMove> } | null = null;
  private geometry: EngineGeometry | null = null;
  private aligning = false;

  /**
   * Fit the engine body to the windows' skin (fit.ts), once both the engine and the skin are in.
   * Until then a landmark fit stands in, so a region opened early still has a probe.
   */
  private async align() {
    const info = this.us.info, m = this.manifest, skin = this.anatomy?.layers.get('skin');
    if (!info || !m) return;
    const lm = m.landmarks, el = info.landmarks;
    if (!this.sim) {
      const keys = ['kidneyRight', 'kidneyLeft', 'xiphoidTip', 'symphysisTop'] as const;
      this.sim = fitSimilarity(
        Object.fromEntries(keys.map((k) => [k, engineAxesToRAS(el[k])])) as Record<string, Vec3>,
        Object.fromEntries(keys.map((k) => [k, lm[k]])) as Record<string, Vec3>,
      );
    }
    if (!skin?.bvh || this.alignment || this.aligning) return;
    this.aligning = true;
    const rough = this.sim;
    this.geometry = await this.us.client.geometry(skinGrid(info.windows, ['ruq', 'luq', 'pelvis']));
    if (this.disposed) return;
    const cast = (o: Vec3, d: Vec3, far: number): Vec3 | null => {
      const h = this.castSkin(this.toWorld(o), this.dirToWorld(d).normalize(), far);
      return h ? this.toRAS(h.point) : null;
    };
    const fit = fitToSkin(rough, this.geometry.skin, [
      { key: 'xiphoidTip', engine: el.xiphoidTip, body: lm.xiphoidTip, w: 0.25 },
      { key: 'symphysisTop', engine: el.symphysisTop, body: lm.symphysisTop, w: 0.25 },
    ], cast);
    this.sim = fit.sim;
    this.alignment = { fit, organs: {} };
    this.aligning = false;
    console.info('engine → body alignment: scale', fit.sim.s.toFixed(3), 'skin', JSON.stringify(Object.fromEntries(Object.entries(fit.skin).map(([w, f]) => [w, { meanMm: f.meanMm, sdMm: f.sdMm }]))), 'landmarks mm', fit.landmarksMm);
    this.moveOrgans();
    void this.fetchSolids();
    const last = this.us.lastFrame;
    if (last && getState().region) this.onFrame(last, this.us.screen?.image ?? document.createElement('canvas'));
  }

  // ------------------------------------------------------------------ the gown
  /**
   * Build the two gown variants once the skin is in: top edge at the belt line (the iliac
   * crests), and folded down to just above the pubic symphysis for the suprapubic window.
   */
  private buildDrape() {
    const a = this.anatomy, m = this.manifest, skin = a?.layers.get('skin');
    if (!a || !m || !skin) return;
    const attr = skin.mesh.geometry.getAttribute('partIndex');
    const arm = new Set(m.parts.map((p, i) => (p.arm ? i : -1)).filter((i) => i >= 0));
    const rc = new THREE.Raycaster(), down = new THREE.Vector3(0, -1, 0), o = new THREE.Vector3();
    skin.mesh.updateMatrixWorld(true);
    const height = (x: number, z: number) => {
      rc.set(o.set(x, BED.mattressTop + 1, z), down);
      rc.far = 1.2;
      const h = rc.intersectObject(skin.mesh, false).find((q) => q.face && !arm.has(attr.getX(q.face.a)));
      return h ? h.point.y : null;
    };
    const crest = Math.max(...m.parts.filter((p) => /hip bone|ilium/i.test(p.name)).map((p) => p.bounds[1][2]));
    const sym = m.landmarks.symphysisTop[2];
    const zAt = (rasZ: number) => this.toWorld([0, 0, rasZ]).z;
    const zEnd = zAt(0) + 0.03;
    // the catheter lies on the right thigh: routed over the skin now that the skin is in
    if (m.landmarks.meatus && m.landmarks.meatusDir) this.foley.connect(this.toWorld(m.landmarks.meatus), this.dirToWorld(m.landmarks.meatusDir), height);
    this.drape.build('belt', zAt(crest), zEnd, height);
    this.drape.build('pubic', zAt(sym + 0.012), zEnd, height);
    // the catheter runs under the gown (either fold)
    this.foley.under((x, z) => {
      // the lowest cloth around the point (the cloth is sampled on a 12 mm grid)
      let lo: number | null = null;
      for (const k of ['belt', 'pubic']) for (const [dx, dz] of [[0, 0], [-0.007, -0.007], [0.007, -0.007], [-0.007, 0.007], [0.007, 0.007]]) {
        const h = this.drape.heightAt(k, x + dx, z + dz);
        if (h != null) lo = lo == null ? h : Math.min(lo, h);
      }
      return lo;
    });
    this.showDrape(getState());
  }

  private showDrape(s: AppState) {
    if (!this.drape.built) return;
    const key = s.gown ? (s.region === 'suprapubic' ? 'pubic' : 'belt') : null;
    this.drape.show(key);
    // markers the gown covers sit on the cloth instead
    for (const id of Object.keys(this.manifest?.anchors ?? {}) as RegionId[]) {
      const p = this.toWorld(this.manifest!.anchors[id].point);
      const h = key ? this.drape.heightAt(key, p.x, p.z) : null;
      this.hotspots.placeOn(id, h != null && h > p.y - 0.004 ? new THREE.Vector3(p.x, h, p.z) : null);
    }
    this.shadow.dirty = true;
    this.needsRender = true;
  }

  /**
   * The patient's case (and the Foley, which is part of it for the engine) to the ultrasound
   * engine; the image and the 3D scene follow (applyCase). Slider drags are coalesced.
   */
  private caseTimer = 0;
  private pushCase(delay = 120) {
    clearTimeout(this.caseTimer);
    this.caseTimer = window.setTimeout(() => {
      if (!this.us.info || this.disposed) return;
      const s = getState();
      void this.us.setCase(engineCase(s.patientCase, s.foley) as Partial<EngineCase>);
    }, delay);
  }

  /** the 3D scene follows the engine case: the Foley kit, and the organ sizes (new geometry) */
  private async applyCase(c: EngineCase) {
    const foley = !!c.bladder.foley && c.bladder.foley !== 'none';
    this.foley.group.visible = foley;
    this.shadow.dirty = true;
    this.needsRender = true;
    if (this.alignment && this.us.info) {
      this.geometry = await this.us.client.geometry(skinGrid(this.us.info.windows, ['ruq', 'luq', 'pelvis']));
      this.moveOrgans();
      await this.fetchSolids();
    }
  }

  /** the engine's solids for the cut-away, placed with the current engine → world map */
  private async fetchSolids() {
    if (!this.sim || !this.us.info) return;
    const d = await this.us.client.solids();
    if (this.disposed || !this.sim) return;
    this.solids.set(d, this.engineToWorldMatrix());
    const m = this.manifest, lm = m?.landmarks;
    if (lm?.meatus && lm.meatusDir) {
      const meatus = this.toWorld(lm.meatus), dir = this.dirToWorld(lm.meatusDir).normalize();
      const inner = meatus.clone().addScaledVector(dir, -0.03);
      // the male urethra bends forward under the pubic symphysis; the female one runs straight
      const via = m!.sex === 'male' ? [this.toWorld([0, lm.symphysisTop[1] - 0.03, lm.symphysisTop[2] - 0.045])] : [];
      this.solids.linkTo(inner, via);
    }
    this.applyVisibility(getState());
    this.needsRender = true;
  }

  /** the mesh parts the engine's solids replace: the inspected flank's ribs (inside the cut) */
  private ribKeys(side: 'Right' | 'Left'): Set<string> {
    const re = new RegExp(`^${side} (first|second|third|fourth|fifth|sixth|seventh|eighth|ninth|tenth|eleventh|twelfth) rib$`, 'i');
    return new Set((this.manifest?.parts ?? []).filter((p) => re.test(p.name)).map((p) => p.key));
  }
  private bladderKeys(): Set<string> {
    const m = this.manifest;
    if (!m) return new Set();
    return new Set(m.groups?.bladder ?? m.parts.filter((p) => p.name === 'Urinary bladder').map((p) => p.key));
  }

  /** move the kidneys and the bladder to where the engine images them (organs.ts) */
  private moveOrgans() {
    const a = this.anatomy, m = this.manifest, al = this.alignment, g = this.geometry;
    if (!a || !m || !al || !g || !a.layers.get('organs')) return;
    const sim = al.fit.sim, key = (name: string) => m.parts.find((p) => p.name === name)?.key;
    const shift = (p: Vec3, win: string): Vec3 => { const d = al.fit.skin[win]?.shift ?? [0, 0, 0]; return [p[0] + d[0], p[1] + d[1], p[2] + d[2]]; };
    // each organ is a group of parts (her kidneys are modelled with their inner parts): shaped as
    // one, moved as one
    const groups = m.groups ?? { kidneyRight: [key('Right kidney')!], kidneyLeft: [key('Left kidney')!], bladder: [key('Urinary bladder')!] };
    const shapeOf = (keys: string[]) => { const v = a.partsVertices(keys); return v ? organShape(v, Array.from({ length: v.length / 3 }, (_, i) => i)) : null; };
    const kidney = (k: EngineKidney, win: string) => ({
      c: shift(engineToRAS(sim, k.c), win), L: engineDirToRAS(sim, k.eL), M: engineDirToRAS(sim, k.eM), A: engineDirToRAS(sim, k.eA),
      length: (2 * k.r[0] * sim.s) / 1000,
    });
    const jobs: [string, string[], (sh: OrganShape) => OrganMove][] = [
      ['kidneyRight', groups.kidneyRight, (sh) => kidneyMove(sh, kidney(g.kidneyRight, 'ruq'))],
      ['kidneyLeft', groups.kidneyLeft, (sh) => kidneyMove(sh, kidney(g.kidneyLeft, 'luq'))],
      ['bladder', groups.bladder, (sh) => bladderMove(sh, { c: shift(engineToRAS(sim, g.bladder.c), 'pelvis'), volume: g.bladder.mL * 1e-6 * sim.s ** 3 })],
    ];
    // the skin's nearest point and outward normal (for keeping moved organs inside the body)
    const skin = a.layers.get('skin')?.mesh.geometry as (THREE.BufferGeometry & { boundsTree?: { closestPointToPoint(p: THREE.Vector3, t: object): { point: THREE.Vector3; faceIndex: number } | null } }) | undefined;
    const target = {}, q = new THREE.Vector3();
    const skinMesh = a.layers.get('skin')?.mesh, rc = new THREE.Raycaster();
    const closest = skin?.boundsTree && skinMesh
      ? closestSkinFrom((p) => {
        const hit = skin.boundsTree!.closestPointToPoint(q.set(p[0], p[1], p[2]), target);
        return hit ? [hit.point.x, hit.point.y, hit.point.z] : null;
      }, (o, d) => {
        // parity through the whole skin layer (trunk + arms), in the mesh's own frame (body RAS)
        rc.set(new THREE.Vector3(...o).applyMatrix4(skinMesh.matrixWorld), new THREE.Vector3(...d).transformDirection(skinMesh.matrixWorld));
        rc.far = 3;
        return rc.intersectObject(skinMesh, false).map((h) => h.distance);
      })
      : () => null;
    const moved = new Map<string, { mat: THREE.Matrix4 | null; keys: string[] }>();
    for (const [name, keys, job] of jobs) {
      const sh = keys.length ? shapeOf(keys) : null;
      if (!sh) continue;
      const mv = job(sh);
      let mat = mv.moved ? new THREE.Matrix4().fromArray(mv.matrix) : null;
      if (mat) {
        const v = a.partsVertices(keys)!;
        const tmp = new THREE.Vector3();
        for (let i = 0; i < v.length; i += 3) { tmp.set(v[i], v[i + 1], v[i + 2]).applyMatrix4(mat).toArray(v, i); }
        const t = insideShift(v, closest);
        mv.insideMm = Math.round(Math.hypot(t[0], t[1], t[2]) * 1000);
        if (mv.insideMm) mat = new THREE.Matrix4().makeTranslation(t[0], t[1], t[2]).multiply(mat);
      }
      for (const k of keys) a.movePart(k, mat);
      al.organs[name] = mv;
      moved.set(name, { mat, keys });
    }
    this.followOrgans(moved);
    console.info('organ moves (offset mm before, angle °, scale, pushed inside mm):', JSON.stringify(Object.fromEntries(Object.entries(al.organs).map(([k, v]) => [k, [v.offsetMm, v.angleDeg, v.scale, v.insideMm ?? 0]]))));
    this.shadow.dirty = true;
    this.needsRender = true;
  }

  /**
   * What hangs on a moved organ follows it in part: the renal vessels, the adrenal gland and the
   * ureter take the kidney's move near the kidney, fading out over 6 cm; the ureter's lower end
   * takes the bladder's move the same way. (Moving them rigidly would tear them from the aorta,
   * the IVC and the bladder; not moving them left them short of the hilum.)
   */
  private followOrgans(moved: Map<string, { mat: THREE.Matrix4 | null; keys: string[] }>) {
    const a = this.anatomy, m = this.manifest;
    if (!a || !m) return;
    // each moved organ: its matrix and a sample of its original surface
    const organs = new Map<string, { mat: THREE.Matrix4; pts: Float32Array; rot: THREE.Matrix3 }>();
    for (const [name, { mat, keys }] of moved) {
      if (!mat) continue;
      const all = keys.map((k) => a.originalVertices(k)).filter(Boolean) as Float32Array[];
      const n = all.reduce((s2, v) => s2 + v.length / 3, 0), step = Math.max(1, Math.floor(n / 1500));
      const pts: number[] = [];
      let i = 0;
      for (const v of all) for (let j = 0; j < v.length; j += 3, i++) if (i % step === 0) pts.push(v[j], v[j + 1], v[j + 2]);
      organs.set(name, { mat, pts: new Float32Array(pts), rot: new THREE.Matrix3().getNormalMatrix(mat) });
    }
    const followers: { re: RegExp; organs: string[] }[] = (['Right', 'Left'] as const).map((side) => {
      const s2 = side.toLowerCase(), kid = side === 'Right' ? 'kidneyRight' : 'kidneyLeft';
      return {
        re: new RegExp(`^(${side} renal (artery|vein)|${side} ureter|${side} adrenal gland|${side} suprarenal vein|${side} (inferior|middle) suprarenal artery|(superior|inferior|posterior|anterior) (segmental branch|division) of ${s2} renal artery|trunk of ${s2} renal artery|ureteric segment of ${s2} renal artery)$`, 'i'),
        organs: [kid, 'bladder'],
      };
    });
    const smooth = (e0: number, e1: number, x: number) => { const t = Math.min(1, Math.max(0, (x - e0) / (e1 - e0))); return t * t * (3 - 2 * t); };
    const nearest = (pts: Float32Array, p: THREE.Vector3) => {
      let best = Infinity;
      for (let j = 0; j < pts.length; j += 3) { const dx = pts[j] - p.x, dy = pts[j + 1] - p.y, dz = pts[j + 2] - p.z, d = dx * dx + dy * dy + dz * dz; if (d < best) best = d; }
      return Math.sqrt(best);
    };
    const q = new THREE.Vector3(), dn = new THREE.Vector3();
    let n = 0;
    for (const part of m.parts) {
      const f = followers.find((x) => x.re.test(part.name));
      if (!f) continue;
      // the ureter follows the bladder at its lower end; everything else only the kidney
      const list = f.organs.filter((o) => organs.has(o) && (o !== 'bladder' || /ureter$/i.test(part.name))).map((o) => organs.get(o)!);
      if (!list.length) continue;
      a.warpPart(part.key, (p, nrm) => {
        let sw = 0;
        const acc = new THREE.Vector3(), accN = new THREE.Vector3();
        for (const o of list) {
          const w = 1 - smooth(0.004, 0.06, nearest(o.pts, p));
          if (w <= 0) continue;
          q.copy(p).applyMatrix4(o.mat).sub(p);
          acc.addScaledVector(q, w);
          dn.copy(nrm).applyMatrix3(o.rot).normalize().sub(nrm);
          accN.addScaledVector(dn, w);
          sw += w;
        }
        if (sw > 1) { acc.multiplyScalar(1 / sw); accN.multiplyScalar(1 / sw); }
        p.add(acc);
        nrm.add(accN).normalize();
      });
      n++;
    }
    if (n) console.info(`organ followers moved: ${n} parts (renal vessels, adrenals, ureters)`);
  }

  private placeBody(m: Manifest) {
    const skin = m.parts.find((p) => p.name === 'Skin') ?? m.parts[0];
    const [lo, hi] = skin.bounds;
    const sink = 0.012, headMargin = 0.08;
    const mat = new THREE.Matrix4().makeBasis(new THREE.Vector3(-1, 0, 0), new THREE.Vector3(0, 1, 0), new THREE.Vector3(0, 0, -1));
    mat.setPosition(0, BED.mattressTop - sink - lo[1], -BED.length / 2 + headMargin + hi[2]);
    this.bodyRoot.matrix.copy(mat);
    this.bodyRoot.matrixWorldNeedsUpdate = true;
    this.bodyRoot.updateMatrixWorld(true);
  }
  toWorld(p: Vec3, out = new THREE.Vector3()) { return out.set(p[0], p[1], p[2]).applyMatrix4(this.bodyRoot.matrix); }
  dirToWorld(d: Vec3, out = new THREE.Vector3()) { return out.set(d[0], d[1], d[2]).transformDirection(this.bodyRoot.matrix); }
  toRAS(w: THREE.Vector3): Vec3 {
    const p = w.clone().applyMatrix4(new THREE.Matrix4().copy(this.bodyRoot.matrix).invert());
    return [p.x, p.y, p.z];
  }
  /** engine millimetres → world (incl. the engine frame's reflection) */
  engineToWorldMatrix(): THREE.Matrix4 {
    const { R, s, t } = this.sim!;
    const m = new THREE.Matrix4().set(
      -s * R[0] / 1000, s * R[1] / 1000, s * R[2] / 1000, t[0],
      -s * R[3] / 1000, s * R[4] / 1000, s * R[5] / 1000, t[1],
      -s * R[6] / 1000, s * R[7] / 1000, s * R[8] / 1000, t[2],
      0, 0, 0, 1,
    );
    return new THREE.Matrix4().multiplyMatrices(this.bodyRoot.matrix, m);
  }

  // ------------------------------------------------------------------ state
  private onState(s: AppState, prev: AppState) {
    // ultrasound read-outs and loading progress change nothing in the 3D scene: redrawing for
    // them knocked the scene into its moving resolution and redid the AO frame (a hitch after
    // every settled image)
    if (onlyUiChanged(s, prev)) return;
    if (s.resetSeq !== prev.resetSeq && !s.region && !prev.region) this.frameBedside();
    if (s.foley !== prev.foley) this.pushCase(0);
    if (s.patientCase !== prev.patientCase) this.pushCase();
    if (s.gown !== prev.gown || s.region !== prev.region) this.showDrape(s);
    if (s.region !== prev.region) {
      if (s.region) {
        const r = REGION_BY_ID[s.region];
        this.us.enterWindow(r.window, r.startView);
        this.flyToRegion(s.region);
      } else {
        this.probe.hide();
        this.updateDent();
        this.frameBedside();
      }
    }
    if (s.layers !== prev.layers || s.region !== prev.region || s.isolate !== prev.isolate || s.peelDepth !== prev.peelDepth || s.gown !== prev.gown) {
      this.applyVisibility(s);
      this.shadow.dirty = true;
    }
    if (s.selected !== prev.selected) this.anatomy?.setHighlight(s.selected?.key ?? null);
    this.needsRender = true;
    this.motion();
  }

  private applyVisibility(s: AppState) {
    const a = this.anatomy;
    if (!a || !this.manifest) return;
    for (const id of LAYER_IDS) a.setLayerVisible(id, s.layers[id]);
    const show = partFilter({ region: s.region, isolate: s.isolate, regions: this.manifest.regions, gown: s.gown });
    // the suprapubic window shows the engine's bladder (the case's shape and volume) instead
    const engineBladder = s.region === 'suprapubic' && !!this.solids.data?.bladder;
    const bl = engineBladder ? this.bladderKeys() : null;
    a.setPartsVisible(bl ? (p) => show(p) && !bl.has(p.key) : show);
    if (s.region) a.setExempt(new Set(this.manifest.regions[s.region].targets));
    const ribSide = s.region === 'right-flank' ? 'Right' : s.region === 'left-flank' ? 'Left' : null;
    a.setReplaced(ribSide && this.solids.data && s.layers.skeleton ? this.ribKeys(ribSide) : new Set());
    this.updateCut();
  }

  private updateCut() {
    const a = this.anatomy, s = getState();
    if (!a) return;
    const foley = !!this.us.info && !!this.us.info.case.bladder.foley && this.us.info.case.bladder.foley !== 'none';
    const solids = (cut: { center: THREE.Vector3; radius: number } | null) => this.solids.show({
      ribs: s.region === 'right-flank' ? 'right' : s.region === 'left-flank' ? 'left' : null,
      bladder: s.region === 'suprapubic' && s.layers.organs, foley, cut,
    });
    if (!s.region || !this.probe.group.visible) { a.setCut(new Set(), null, CUT.radius); solids(null); return; }
    const c = this.contact.clone().addScaledVector(this.beam, CUT.depth);
    const r = this.toRAS(c);
    a.setCut(cutLayers(s.region, s.peelDepth), new THREE.Vector3(...r), CUT.radius);
    solids(s.layers.skeleton ? { center: c, radius: CUT.radius } : null);
  }

  // ------------------------------------------------------------------ the probe follows the engine
  /**
   * A frame's pose, in world: where the engine put the probe (snapped onto the mesh skin), the
   * skin normal there, and the scan plane's matrix. While the probe is dragged, this pose is
   * carried rigidly to the newest point under the pointer (see placeProbe), so the probe stays
   * under the hand at the display's frame rate while the image catches up.
   */
  private framePose: { contact: THREE.Vector3; normal: THREE.Vector3; beam: THREE.Vector3; ind: THREE.Vector3; scan: THREE.Matrix4 } | null = null;
  /** the newest skin point and normal under the dragging pointer (world) */
  private dragHit: { point: THREE.Vector3; normal: THREE.Vector3 } | null = null;
  /** the pointer is past the window's edge: the probe waits at the edge instead of following */
  private dragClamped = false;

  private onFrame(f: FrameResult, image: HTMLCanvasElement) {
    if (!this.sim || !getState().region) return;
    const p = f.pose;
    const contact = this.toWorld(engineToRAS(this.sim, p.surf));
    const beam = this.dirToWorld(engineDirToRAS(this.sim, p.n)).normalize();
    const ind = this.dirToWorld(engineDirToRAS(this.sim, p.i)).normalize();
    // sit the probe on the mesh skin: cast along the beam from outside
    let snapped = contact.clone();
    const normal = beam.clone().negate();
    const hit = this.castSkin(contact.clone().addScaledVector(beam, -0.12), beam, 0.3);
    if (hit) { snapped = hit.point; normal.copy(hit.normal); }
    const toWorld = new THREE.Matrix4().makeTranslation(snapped.x - contact.x, snapped.y - contact.y, snapped.z - contact.z).multiply(this.engineToWorldMatrix());
    // setFrame composes the image's own pose (apex, beam, lateral axis) with the engine → world map
    this.probe.setFrame(f, image, toWorld);
    this.framePose = { contact: snapped, normal, beam, ind, scan: this.probe.scan.matrix.clone() };
    this.placeProbe();
  }

  /** place the probe and the scan plane: the frame's pose, carried to the dragging point if any */
  private placeProbe() {
    const fp = this.framePose;
    if (!fp) return;
    const press = (getState().probe.press || 0) / 1000;
    let contact = fp.contact, beam = fp.beam, ind = fp.ind, scan = fp.scan;
    const d = this.drag && !this.dragClamped ? this.dragHit : null;
    if (d) {
      // the rigid motion that takes the frame's contact and skin normal to the pointer's
      const q = new THREE.Quaternion().setFromUnitVectors(fp.normal, d.normal);
      const m = new THREE.Matrix4().makeTranslation(d.point.x, d.point.y, d.point.z)
        .multiply(new THREE.Matrix4().makeRotationFromQuaternion(q))
        .multiply(new THREE.Matrix4().makeTranslation(-fp.contact.x, -fp.contact.y, -fp.contact.z));
      contact = d.point;
      beam = fp.beam.clone().applyQuaternion(q);
      ind = fp.ind.clone().applyQuaternion(q);
      scan = m.multiply(fp.scan);
    }
    const posed = !this.contact.equals(contact) || !this.beam.equals(beam) || !this.lastInd.equals(ind) || !this.lastScan.equals(scan);
    this.lastInd.copy(ind);
    this.lastScan.copy(scan);
    this.contact.copy(contact);
    this.beam.copy(beam);
    this.probe.place(contact.clone().addScaledVector(beam, press * 0.5), beam, ind);
    this.probe.scan.matrix.copy(scan);
    this.probe.scan.matrixWorldNeedsUpdate = true;
    this.updateDent();
    this.updateCut();
    this.needsRender = true;
    // a detail pass (same pose, sharper image on the scan plane) is a redraw in still quality,
    // not movement
    if (posed) this.motion(); else this.aoDue = true;
  }
  private lastInd = new THREE.Vector3();
  private lastScan = new THREE.Matrix4();

  /** the mattress gives way where the probe presses into it (bed.ts DENT) */
  private dentBox = new THREE.Box3();
  private updateDent() {
    const d = DENT.uDent.value;
    if (!this.probe.group.visible) { if (d.w) { d.w = 0; this.shadow.dirty = true; } return; }
    this.probe.group.updateMatrixWorld(true);
    // the probe's head and handle (not the cable, which only rests on the sheet)
    const box = this.dentBox.makeEmpty();
    for (const m of this.probe.grab) box.expandByObject(m);
    const sheetTop = BED.mattressTop + 0.0045;
    const depth = sheetTop - box.min.y + 0.006;
    if (depth <= 0.006) { if (d.w) { d.w = 0; this.shadow.dirty = true; } return; }
    const c = box.getCenter(new THREE.Vector3()), size = box.getSize(new THREE.Vector3());
    const x = c.x, z = c.z, r = Math.max(size.x, size.z) / 2 + 0.05, w = Math.min(0.08, depth);
    if (d.x === x && d.y === z && d.z === r && d.w === w) return;
    d.set(x, z, r, w);
    this.shadow.dirty = true;
  }

  /** first hit on the skin along a ray (world), with the world normal there */
  private castSkin(origin: THREE.Vector3, dir: THREE.Vector3, far = Infinity) {
    const rc = this.skinRay;
    rc.set(origin, dir);
    rc.far = far;
    return this.firstSkinHit(rc);
  }
  private skinRay = new THREE.Raycaster();
  private trunkIdx = -1;
  private trunkSkinIndex() {
    if (this.trunkIdx < 0 && this.anatomy && this.manifest) {
      const key = this.manifest.parts.find((p) => p.name === 'Skin')?.key;
      this.trunkIdx = key ? this.anatomy.index.get(key) ?? -1 : -1;
    }
    return this.trunkIdx;
  }
  private firstSkinHit(rc: THREE.Raycaster): { point: THREE.Vector3; normal: THREE.Vector3 } | null {
    const skin = this.anatomy?.layers.get('skin');
    if (!skin?.bvh) return null;
    // the trunk's skin only: the arms' skin (separate parts) lies against the flanks
    const trunk = this.trunkSkinIndex();
    const attr = skin.mesh.geometry.getAttribute('partIndex');
    const h = rc.intersectObject(skin.mesh, false).find((x) => x.face && attr.getX(x.face.a) === trunk);
    if (!h || !h.face) return null;
    const n = h.face.normal.clone().transformDirection(skin.mesh.matrixWorld);
    // the ray comes from outside: the outward normal faces back along it
    if (n.dot(rc.ray.direction) > 0) n.negate();
    return { point: h.point.clone(), normal: n };
  }

  // ------------------------------------------------------------------ camera
  frameBedside(duration = 1.2) {
    this.userMoved = false;
    const portrait = this.rig.camera.aspect < 0.8;
    const dir = portrait ? BEDSIDE.portrait : BEDSIDE.direction;
    const dist = this.rig.distanceFor(BEDSIDE.radius, portrait ? 0.82 : 1.05);
    if (duration <= 0) {
      this.rig.set(BEDSIDE.target.clone().addScaledVector(dir, dist), BEDSIDE.target);
      this.needsRender = true;
      return;
    }
    this.rig.focusSphere(BEDSIDE.target, BEDSIDE.radius, { direction: dir, distance: dist, duration });
  }

  flyToRegion(id: RegionId, duration = 1.2) {
    this.userMoved = false;
    const a = this.manifest?.anchors[id];
    if (!a) return;
    const region = REGION_BY_ID[id];
    const p = this.toWorld(a.point), n = this.dirToWorld(a.normal);
    const center = p.addScaledVector(n, -0.06);
    const dir = this.dirToWorld(region.frame.dir).normalize();
    // the ultrasound panel covers the right of a wide screen: aim a little to its left
    this.rig.focusSphere(center, region.frame.radius, { direction: dir, duration, padding: 1.05 });
  }

  // ------------------------------------------------------------------ input
  private setPointer(e: PointerEvent | WheelEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    this.raycaster.setFromCamera(this.pointer, this.rig.camera);
  }
  private hitProbe(): boolean {
    if (!this.probe.group.visible) return false;
    return this.raycaster.intersectObjects(this.probe.grab, false).length > 0;
  }
  private hitSkin() { return this.firstSkinHit(this.raycaster); }
  private pickHotspot(): RegionId | null {
    const hits = this.raycaster.intersectObjects(this.hotspots.hitMeshes, false);
    return hits.length ? (hits[0].object.userData.region as RegionId) : null;
  }

  /** pointer capture (throws for a pointer the browser does not know, e.g. a synthetic one) */
  private capture(id: number) {
    try { this.renderer.domElement.setPointerCapture(id); } catch { /* not a live pointer */ }
  }

  /** the angle (degrees, clockwise on screen) of the line between the first two touches */
  private touchAngle(): number {
    const [a, b] = [...this.touches.values()];
    return (Math.atan2(b.y - a.y, b.x - a.x) * 180) / Math.PI;
  }

  private onPointerDown = (e: PointerEvent) => {
    if (e.pointerType === 'touch') this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    // a second finger while one holds the probe: twist (the probe turns about its beam)
    if (this.drag && e.pointerType === 'touch' && this.touches.size === 2 && getState().region) {
      this.twist = { angle: this.touchAngle(), acc: 0 };
      this.dragHit = null;
      this.capture(e.pointerId);
      e.preventDefault();
      return;
    }
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
    if (!getState().region || !this.probe.group.visible) return;
    this.setPointer(e);
    // grab the probe — or the skin within 7 cm of it — to slide it
    let grab = this.hitProbe();
    if (!grab) {
      const s = this.hitSkin();
      grab = !!s && s.point.distanceTo(this.contact) < 0.07;
    }
    if (grab) {
      this.drag = { pointerId: e.pointerId };
      this.rig.controls.enabled = false;
      this.capture(e.pointerId);
      this.renderer.domElement.style.cursor = 'grabbing';
      this.setTooltip(null);
      e.preventDefault();
    }
  };

  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType === 'touch' && this.touches.has(e.pointerId)) this.touches.set(e.pointerId, { x: e.clientX, y: e.clientY });
    if (this.twist) {
      if (this.touches.size < 2) return;
      const a = this.touchAngle();
      let d = a - this.twist.angle;
      d = ((d + 540) % 360) - 180;
      this.twist.angle = a;
      this.twist.acc += d;
      // screen clockwise is a right-handed turn about the camera's forward axis; the engine's rot
      // turns the indicator the other way about the beam (measured: .checks/rotsign.mjs)
      const fwd = this.rig.camera.getWorldDirection(new THREE.Vector3());
      const sense = this.beam.dot(fwd) >= 0 ? 1 : -1;
      const step = Math.trunc(this.twist.acc);
      if (step) { this.twist.acc -= step; this.us.nudge('rot', -sense * step); }
      return;
    }
    this.setPointer(e);
    if (this.drag) {
      const s = this.hitSkin();
      if (s) {
        // the probe goes under the pointer now; the engine images it there as fast as it can
        this.dragHit = s;
        this.placeProbe();
        if (this.sim) this.us.dragTo(rasToEngine(this.sim, this.toRAS(s.point)));
      }
      return;
    }
    if (e.pointerType !== 'mouse' || this.down) return;
    const spot = this.pickHotspot();
    actions.setHover(spot);
    if (getState().region && this.hitProbe()) {
      this.renderer.domElement.style.cursor = 'grab';
      this.setTooltip(null);
      return;
    }
    this.renderer.domElement.style.cursor = spot ? 'pointer' : '';
    // part names under the cursor (throttled)
    const now = performance.now();
    if (now - this.hoverT < 60) return;
    this.hoverT = now;
    // nothing under the gown is named (the cloth is in the way)
    const cloth = this.drape.group.visible ? this.raycaster.intersectObject(this.drape.group, true)[0] : undefined;
    let hit = spot ? null : this.anatomy?.pick(this.raycaster) ?? null;
    if (hit && cloth && cloth.distance < this.raycaster.ray.origin.distanceTo(hit.point)) hit = null;
    this.setTooltip(hit ? { name: hit.part.name, system: hit.part.system, x: e.clientX, y: e.clientY, key: hit.part.key } : null);
  };

  private onPointerUp = (e: PointerEvent) => {
    this.touches.delete(e.pointerId);
    if (this.twist) {
      // the twist ends with either finger; the probe stays held by the one left on it
      this.twist = null;
      if (this.drag && this.drag.pointerId !== e.pointerId) return;
      if (this.drag && this.touches.size) {
        // the holding finger lifted first: the other finger now holds the probe
        this.drag = { pointerId: [...this.touches.keys()][0] };
        return;
      }
    }
    const d = this.down;
    this.down = null;
    if (this.drag) {
      this.drag = null;
      this.dragHit = null;
      this.dragClamped = false;
      this.rig.controls.enabled = true;
      this.renderer.domElement.style.cursor = '';
      return;
    }
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 500) return;
    this.setPointer(e);
    const spot = this.pickHotspot();
    if (spot) { actions.selectRegion(spot); return; }
    const cloth = this.drape.group.visible ? this.raycaster.intersectObject(this.drape.group, true)[0] : undefined;
    let hit = this.anatomy?.pick(this.raycaster) ?? null;
    if (hit && cloth && cloth.distance < this.raycaster.ray.origin.distanceTo(hit.point)) hit = null;
    actions.select(hit ? { key: hit.part.key, name: hit.part.name, system: hit.part.system } : null);
  };

  /** wheel over the probe turns it (the indicator); elsewhere it zooms */
  private onWheel = (e: WheelEvent) => {
    if (!getState().region || !this.probe.group.visible) return;
    this.setPointer(e);
    if (!this.hitProbe()) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    this.us.nudge('rot', e.deltaY > 0 ? 3 : -3);
  };

  private setTooltip(t: { name: string; system: string; x: number; y: number; key: string } | null) {
    const el = this.tooltip;
    if (!t) {
      if (!el.hidden) el.hidden = true;
      if (this.hoverKey && getState().selected?.key !== this.hoverKey) this.anatomy?.setHighlight(getState().selected?.key ?? null);
      this.hoverKey = null;
      this.needsRender = true;
      return;
    }
    const r = this.container.getBoundingClientRect();
    el.hidden = false;
    el.innerHTML = `<strong>${t.name.replace(/[<&]/g, '')}</strong><span>${t.system}</span>`;
    el.style.transform = `translate(${t.x - r.left + 14}px, ${t.y - r.top + 16}px)`;
    if (this.hoverKey !== t.key) {
      this.hoverKey = t.key;
      this.anatomy?.setHighlight(t.key, getState().selected?.key === t.key ? 1 : 0.45);
      this.needsRender = true;
    }
  }

  private onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.tagName === 'SELECT' || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const s = getState(), k = e.key, f = e.shiftKey ? 0.5 : 2;
    let handled = true;
    if (k === '1' || k === '2' || k === '3') actions.selectRegion((['right-flank', 'left-flank', 'suprapubic'] as RegionId[])[+k - 1]);
    else if (k === '0' || k === 'Escape' || k === 'b' || k === 'B') actions.bedside();
    else if (k === 'Home' || k === 'h' || k === 'H') actions.resetView();
    else if (k === 'p') actions.peel();
    else if (k === 'P') actions.unpeel();
    else if (k === 'i' || k === 'I') { if (s.region) actions.toggleIsolate(); }
    else if (k === 'l' || k === 'L') actions.toggleLabels();
    else if (s.region) {
      switch (k) {
        case 'ArrowUp': this.us.nudge('v', f); break;
        case 'ArrowDown': this.us.nudge('v', -f); break;
        case 'ArrowRight': this.us.nudge('u', f); break;
        case 'ArrowLeft': this.us.nudge('u', -f); break;
        case 'q': case 'Q': this.us.nudge('rot', -f); break;
        case 'e': case 'E': this.us.nudge('rot', f); break;
        case 'w': case 'W': this.us.nudge('fan', f); break;
        case 's': case 'S': this.us.nudge('fan', -f); break;
        case 'a': case 'A': this.us.nudge('rock', -f); break;
        case 'd': case 'D': this.us.nudge('rock', f); break;
        case 'z': case 'Z': this.us.nudge('press', -(e.shiftKey ? 1 : 4)); break;
        case 'x': case 'X': this.us.nudge('press', e.shiftKey ? 1 : 4); break;
        case '[': case '-': this.us.setDepth(s.depth - 10); break;
        case ']': case '=': this.us.setDepth(s.depth + 10); break;
        case 'f': case 'F': case ' ': this.us.toggleFreeze(); break;
        case 'r': case 'R': this.us.reset(); break;
        default: handled = false;
      }
    } else if (k === '+' || k === '=') this.rig.zoom(0.8);
    else if (k === '-') this.rig.zoom(1.25);
    else handled = false;
    if (handled) e.preventDefault();
  };

  // ------------------------------------------------------------------ loop
  private motion() { this.lastMotion = performance.now(); this.aoDue = true; }

  private resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.pipeline.setSize(w, h, this.dpr.full);
    this.rig.camera.aspect = w / h;
    this.rig.camera.updateProjectionMatrix();
    this.needsRender = true;
    this.motion();
    // the viewport changed shape (the ultrasound panel opened, a phone turned): keep the
    // automatic framing unless the user has taken the camera
    if (!this.userMoved && this.manifest) {
      const r = getState().region;
      if (r) this.flyToRegion(r, 0); else this.frameBedside(0);
    }
  }

  private loop = () => {
    this.perf?.frameStart();
    if (this.disposed) return;
    this.raf = requestAnimationFrame(this.loop);
    const t = performance.now();
    const dt = Math.min(0.05, (t - this.lastT) / 1000);
    this.lastT = t;
    const animating = this.animator.active;
    this.animator.tick(dt);
    const moved = this.rig.controls.update();
    const s = getState();
    const spots = this.hotspots.update(this.rig.camera, this.size.w, this.size.h, s.hoverRegion, s.region, dt);
    if (animating || moved || spots) this.motion();
    const still = t - this.lastMotion > 260;
    const aoNow = still && this.aoDue && this.pipeline.aoEnabled;
    // the contact shadow (a full extra pass over the body) is redrawn once things are still
    const shadowNow = still && this.shadow.dirty;
    if (!(this.needsRender || animating || moved || spots || aoNow || shadowNow || (this.lowShown && still))) return;
    this.needsRender = false;
    if (shadowNow) {
      const t0 = performance.now();
      this.shadow.update(this.renderer, this.scene, [...this.ground, this.probe.scan, this.hotspots.group]);
      this.perf?.mark('shadow', performance.now() - t0);
    }
    const t1 = performance.now();
    const drawn = this.pipeline.render(this.scene, this.rig.camera, aoNow ? 'ao' : still ? 'still' : 'moving');
    this.perf?.mark(drawn, performance.now() - t1);
    this.lowShown = drawn === 'moving';
    if (aoNow) this.aoDue = false;
    this.frames++;
    this.lastRender = performance.now();
    if (!getState().ready && getState().loaded.muscles) setState({ ready: true });
  };

  /** nothing moving and nothing loading (tests wait for this) */
  get idle(): boolean {
    return !this.animator.active && !getState().loading;
  }

  dispose() {
    this.disposed = true;
    cancelAnimationFrame(this.raf);
    this.unsub.forEach((u) => u());
    this.resizeObs?.disconnect();
    window.removeEventListener('keydown', this.onKey);
    this.hotspots.dispose();
    this.rig.controls.dispose();
    clearTimeout(this.caseTimer);
    this.us.dispose();
    this.bvh.dispose();
    this.perf?.dispose();
    this.renderer.dispose();
    this.renderer.domElement.remove();
    this.tooltip.remove();
  }
}

function labelOf(id: LayerId): string {
  return { skin: 'Skin', muscles: 'Muscles', arteries: 'Arteries', veins: 'Veins', nerves: 'Nerves', organs: 'Organs', skeleton: 'Skeleton' }[id];
}

/** store fields only the panels read: a change to them alone needs no 3D redraw */
const UI_ONLY = new Set<keyof AppState>(['indicator', 'nearest', 'inImage', 'loading', 'usReady', 'usError', 'targetView', 'frozen', 'ready', 'error']);
function onlyUiChanged(s: AppState, prev: AppState): boolean {
  let any = false;
  for (const k of Object.keys(s) as (keyof AppState)[]) {
    if (s[k] === prev[k]) continue;
    if (!UI_ONLY.has(k)) return false;
    any = true;
  }
  return any;
}
