/**
 * The imperative 3D engine (Dental Scope pattern): owns Three.js and the render loop,
 * subscribes to the app store, never re-renders React per frame. Renders on demand.
 */
import * as THREE from 'three';
import { acceleratedRaycast, computeBoundsTree, disposeBoundsTree } from 'three-mesh-bvh';
import { REGION_BY_ID, type RegionId } from '../anatomy/regions';
import { loadManifest, type GroupId, type Manifest } from '../anatomy/manifest';
import { actions, getState, setState, store, type AppState } from '../state/store';
import { groupsNeeded } from '../state/visibility';
import { Animator } from './animator';
import { AssetLoader } from './assets';
import { BED, FoleyKit, buildBed } from './bed';
import { Body } from './body';
import { CameraRig } from './camera';
import { Hotspots } from './hotspots';
import { buildStage } from './stage';

THREE.Mesh.prototype.raycast = acceleratedRaycast;
(THREE.BufferGeometry.prototype as unknown as { computeBoundsTree: typeof computeBoundsTree }).computeBoundsTree = computeBoundsTree;
(THREE.BufferGeometry.prototype as unknown as { disposeBoundsTree: typeof disposeBoundsTree }).disposeBoundsTree = disposeBoundsTree;

/** the bedside framing: from the patient's right, at the foot end, looking at the bed */
const BEDSIDE = {
  target: new THREE.Vector3(0, 0.66, 0.08),
  direction: new THREE.Vector3(-0.78, 0.62, 0.62).normalize(),
  /** portrait screens: from the foot end, so the bed's length runs up the screen */
  portrait: new THREE.Vector3(-0.32, 0.8, 0.75).normalize(),
  radius: 1.08,
};

export class Engine {
  readonly scene = new THREE.Scene();
  readonly animator = new Animator();
  readonly renderer: THREE.WebGLRenderer;
  readonly rig: CameraRig;
  body: Body | null = null;
  manifest: Manifest | null = null;
  readonly foley = new FoleyKit();
  private hotspots: Hotspots;
  private loader = new AssetLoader();
  private raycaster = new THREE.Raycaster();
  private pointer = new THREE.Vector2();
  private down: { x: number; y: number; t: number } | null = null;
  private needsRender = true;
  private lastT = performance.now();
  private raf = 0;
  private unsub: (() => void)[] = [];
  private resizeObs?: ResizeObserver;
  private size = { w: 1, h: 1 };
  private disposed = false;
  /** frames drawn (tests read it) */
  frames = 0;

  constructor(private container: HTMLElement, labelLayer: HTMLElement) {
    this.renderer = new THREE.WebGLRenderer({ antialias: true, powerPreference: 'high-performance', preserveDrawingBuffer: false });
    this.renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, 2));
    this.renderer.outputColorSpace = THREE.SRGBColorSpace;
    this.renderer.toneMapping = THREE.NeutralToneMapping;
    this.renderer.toneMappingExposure = 1.0;
    this.renderer.shadowMap.enabled = true;
    this.renderer.shadowMap.type = THREE.VSMShadowMap;
    this.renderer.domElement.className = 'scene-canvas';
    container.appendChild(this.renderer.domElement);

    // honour reduced motion: camera moves jump instead of flying (also what the screenshot tests use)
    const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
    this.animator.reducedMotion = !!reduce?.matches;
    reduce?.addEventListener?.('change', (e) => (this.animator.reducedMotion = e.matches));
    const camera = new THREE.PerspectiveCamera(38, 1, 0.05, 40);
    this.rig = new CameraRig(camera, this.renderer.domElement, this.animator);
    this.rig.controls.addEventListener('change', () => (this.needsRender = true));
    this.rig.onUserInteract = () => actions.setHover(null);

    buildStage(this.scene, this.renderer);
    this.scene.add(buildBed(), this.foley.group);
    this.hotspots = new Hotspots(labelLayer, (id) => actions.selectRegion(id), (id) => actions.setHover(id));
    this.scene.add(this.hotspots.group);

    const el = this.renderer.domElement;
    el.addEventListener('pointerdown', this.onPointerDown);
    el.addEventListener('pointermove', this.onPointerMove);
    el.addEventListener('pointerup', this.onPointerUp);
    el.addEventListener('pointerleave', () => actions.setHover(null));
    window.addEventListener('keydown', this.onKey);
    this.resizeObs = new ResizeObserver(() => this.resize());
    this.resizeObs.observe(container);
    this.resize();
    this.frameBedside(0);
  }

  async start() {
    const s = getState();
    try {
      setState({ loading: { label: 'Patient', progress: 0 } });
      const manifest = await loadManifest(s.sex);
      if (this.disposed) return;
      this.manifest = manifest;
      const body = new Body(manifest, this.loader);
      this.body = body;
      this.scene.add(body.root);
      await body.loadGroup('skin', (p) => setState({ loading: { label: 'Patient', progress: p } }));
      if (this.disposed) return;
      body.skin?.geometry.computeBoundsTree?.();
      setState({ loaded: { ...getState().loaded, skin: true } });
      for (const id of Object.keys(manifest.anchors) as RegionId[]) {
        const a = manifest.anchors[id];
        this.hotspots.add(id, body.toWorld(a.point), body.dirToWorld(a.normal).normalize());
      }
      // the catheter runs to the urethral meatus: just below and in front of the suprapubic window
      const sp = manifest.anchors.suprapubic.point;
      this.foley.connect(body.toWorld([sp[0], sp[1] + 0.035, sp[2] - 0.075]));
      body.applyLayers(getState().layers);
      setState({ loading: null });
    } catch (e) {
      setState({ loading: null, error: e instanceof Error ? e.message : String(e) });
    }
    this.unsub.push(store.subscribe((st, prev) => this.onState(st, prev)));
    this.onState(getState(), { ...getState(), region: null });
    this.needsRender = true;
    this.loop();
  }

  // ------------------------------------------------------------------ state
  private onState(s: AppState, prev: AppState) {
    if (s.region !== prev.region) {
      if (s.region) this.flyToRegion(s.region);
      else this.frameBedside();
    }
    if (s.layers !== prev.layers || s.region !== prev.region) {
      this.ensureGroups(s);
      this.body?.applyLayers(s.layers);
    }
    this.needsRender = true;
  }

  private ensureGroups(s: AppState) {
    const body = this.body;
    if (!body || !this.manifest) return;
    const regionGroups: GroupId[] = s.region ? this.manifest.regions[s.region].groups : [];
    const need = groupsNeeded(s.layers, regionGroups).filter((g) => !getState().loaded[g]);
    for (const g of need) {
      setState({ loading: { label: labelFor(g), progress: 0 } });
      body.loadGroup(g, (p) => setState({ loading: { label: labelFor(g), progress: p } })).then(() => {
        setState({ loaded: { ...getState().loaded, [g]: true }, loading: null });
        body.applyLayers(getState().layers);
        this.needsRender = true;
      }).catch((e) => setState({ loading: null, error: `Could not load ${g}: ${e instanceof Error ? e.message : e}` }));
    }
  }

  // ------------------------------------------------------------------ camera
  frameBedside(duration = 1.2) {
    const portrait = this.rig.camera.aspect < 0.8;
    const dir = portrait ? BEDSIDE.portrait : BEDSIDE.direction;
    // a portrait screen frames the bed's length, not its bounding sphere's width
    const dist = this.rig.distanceFor(BEDSIDE.radius, portrait ? 0.8 : 1.08);
    if (duration <= 0) {
      this.rig.set(BEDSIDE.target.clone().addScaledVector(dir, dist), BEDSIDE.target);
      this.needsRender = true;
      return;
    }
    this.rig.focusSphere(BEDSIDE.target, BEDSIDE.radius, { direction: dir, distance: dist, duration });
  }

  flyToRegion(id: RegionId, duration = 1.2) {
    const body = this.body;
    const a = this.manifest?.anchors[id];
    if (!body || !a) return;
    const region = REGION_BY_ID[id];
    const p = body.toWorld(a.point);
    const n = body.dirToWorld(a.normal).normalize();
    // look slightly into the body, from the region's framing direction
    const center = p.clone().addScaledVector(n, -0.05);
    const dir = body.dirToWorld(region.frame.dir).normalize();
    this.rig.focusSphere(center, region.frame.radius, { direction: dir, duration, padding: 1.1 });
  }

  // ------------------------------------------------------------------ input
  private setPointer(e: PointerEvent) {
    const r = this.renderer.domElement.getBoundingClientRect();
    this.pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
  }
  private pickHotspot(): RegionId | null {
    this.raycaster.setFromCamera(this.pointer, this.rig.camera);
    const hits = this.raycaster.intersectObjects(this.hotspots.hitMeshes, false);
    if (!hits.length) return null;
    // the spot must not be hidden behind the body
    const skin = this.body?.skin;
    if (skin) {
      const s = this.raycaster.intersectObject(skin, false)[0];
      if (s && s.distance < hits[0].distance - 0.02) return null;
    }
    return hits[0].object.userData.region as RegionId;
  }
  private onPointerDown = (e: PointerEvent) => {
    this.down = { x: e.clientX, y: e.clientY, t: performance.now() };
  };
  private onPointerMove = (e: PointerEvent) => {
    if (e.pointerType !== 'mouse' || this.down) return;
    this.setPointer(e);
    const id = this.pickHotspot();
    actions.setHover(id);
    this.renderer.domElement.style.cursor = id ? 'pointer' : '';
  };
  private onPointerUp = (e: PointerEvent) => {
    const d = this.down;
    this.down = null;
    if (!d || Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6 || performance.now() - d.t > 500) return;
    this.setPointer(e);
    const id = this.pickHotspot();
    if (id) actions.selectRegion(id);
  };
  private onKey = (e: KeyboardEvent) => {
    const t = e.target as HTMLElement | null;
    if (t && (t.tagName === 'INPUT' || t.tagName === 'TEXTAREA' || t.isContentEditable)) return;
    if (e.metaKey || e.ctrlKey || e.altKey) return;
    const k = e.key.toLowerCase();
    const region = ['1', '2', '3'].includes(k) ? (['right-flank', 'left-flank', 'suprapubic'] as RegionId[])[+k - 1] : null;
    if (region) { actions.selectRegion(region); e.preventDefault(); return; }
    if (k === '0' || k === 'escape' || k === 'b') { actions.bedside(); e.preventDefault(); return; }
    if (k === 's') { actions.toggleLayer('skin'); e.preventDefault(); return; }
    if (k === 'k') { actions.toggleLayer('skeleton'); e.preventDefault(); return; }
    if (k === 'o') { actions.toggleLayer('organs'); e.preventDefault(); return; }
    if (k === '+' || k === '=') { this.rig.zoom(0.8); e.preventDefault(); return; }
    if (k === '-') { this.rig.zoom(1.25); e.preventDefault(); }
  };

  // ------------------------------------------------------------------ loop
  private resize() {
    const w = Math.max(1, this.container.clientWidth), h = Math.max(1, this.container.clientHeight);
    this.size = { w, h };
    this.renderer.setSize(w, h, false);
    this.rig.camera.aspect = w / h;
    this.rig.camera.updateProjectionMatrix();
    this.needsRender = true;
  }

  private loop = () => {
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
    if (!(this.needsRender || animating || moved || spots)) return;
    this.needsRender = false;
    this.renderer.render(this.scene, this.rig.camera);
    this.frames++;
    if (!getState().ready && this.body?.skin) setState({ ready: true });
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
    this.renderer.dispose();
    this.renderer.domElement.remove();
  }
}

function labelFor(g: GroupId): string {
  return { skin: 'Patient', skeleton: 'Skeleton', abdomen: 'Abdominal organs', pelvis: 'Pelvic organs' }[g];
}

export { BED };
