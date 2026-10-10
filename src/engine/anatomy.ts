/**
 * The whole-body anatomy: one merged mesh per layer (skin, muscles, arteries, veins, nerves,
 * organs, skeleton), every vertex tagged with its part's index. Per-part colour, roughness,
 * fibre grain, visibility, highlight and "never cut" flags live in small float textures the
 * shader reads by part index — so thousands of parts cost seven draw calls, and hiding,
 * isolating or highlighting a part is a texel write.
 *
 * The tissue shading follows Dental Scope's tissue material (src/engine/materials.ts there):
 * a faint fibre grain on muscle, silhouette darkening, a highlight rim, and darker back faces
 * so a cut-open structure reads as cut. New here: the inspection cut-away — every fragment of
 * a cut layer inside a sphere around the probe is discarded, except the parts the region is
 * about.
 *
 * Geometry is in body RAS metres (+x patient right, +y anterior, +z superior); `root` carries
 * the placement on the bed.
 */
import * as THREE from 'three';
import { mergeGeometries } from 'three/examples/jsm/utils/BufferGeometryUtils.js';
import type { LayerId, Manifest, PartInfo } from '../anatomy/manifest';
import { LAYER_IDS } from '../anatomy/layers';
import { AssetLoader } from './assets';
import { styleFor } from './styles';
import type { BVHBuilder } from './bvhBuilder';

export interface LayerEntry {
  id: LayerId;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshPhysicalMaterial>;
  cut: { value: number };
  bvh: boolean;
  /** bumped by every vertex rewrite (a BVH built from an older copy is refitted) */
  version: number;
  /** each part's vertices in the merged geometry */
  ranges: Map<string, { start: number; count: number }>;
}

export interface PartHit {
  part: PartInfo;
  point: THREE.Vector3;
  layer: LayerId;
}

const STATE = { VISIBLE: 0, HIGHLIGHT: 1, EXEMPT: 2, REPLACED: 3 } as const;

/**
 * How each layer's tissue reads (10 Oct 2026, "more realistic and sharper"): a thin wet
 * clearcoat on living tissue (the sheen of a dissected muscle or a serosa), a per-part shade
 * variation so neighbouring muscles and organs separate (none on the skin: its parts would show
 * seams), low-frequency mottling, and the silhouette darkening (edge) that outlines each part.
 */
const TISSUE: Record<LayerId, { clearcoat: number; ccRough: number; vary: number; mottle: number; edge: number }> = {
  skin: { clearcoat: 0, ccRough: 0.5, vary: 0, mottle: 0.05, edge: 0.12 },
  muscles: { clearcoat: 0.3, ccRough: 0.4, vary: 0.16, mottle: 0.1, edge: 0.36 },
  arteries: { clearcoat: 0.45, ccRough: 0.3, vary: 0.06, mottle: 0.05, edge: 0.3 },
  veins: { clearcoat: 0.45, ccRough: 0.3, vary: 0.06, mottle: 0.05, edge: 0.3 },
  nerves: { clearcoat: 0.2, ccRough: 0.45, vary: 0.05, mottle: 0.04, edge: 0.3 },
  organs: { clearcoat: 0.5, ccRough: 0.3, vary: 0.08, mottle: 0.16, edge: 0.32 },
  skeleton: { clearcoat: 0.05, ccRough: 0.6, vary: 0.05, mottle: 0.1, edge: 0.14 },
};
function tissueMaterial(layer: LayerId) {
  const t = TISSUE[layer];
  return new THREE.MeshPhysicalMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0, side: THREE.DoubleSide, clearcoat: t.clearcoat, clearcoatRoughness: t.ccRough });
}

export class Anatomy {
  readonly root = new THREE.Group();
  readonly layers = new Map<LayerId, LayerEntry>();
  readonly index = new Map<string, number>();
  private width: number;
  private colorTex: THREE.DataTexture;
  private stateTex: THREE.DataTexture;
  private fibreTex: THREE.DataTexture;
  private state: Float32Array;
  /** shared by every layer material */
  readonly uniforms = {
    uCutCenter: { value: new THREE.Vector3() },
    uCutRadius: { value: 0.12 },
    uTime: { value: 0 },
  };
  private loads = new Map<LayerId, Promise<LayerEntry>>();

  constructor(readonly manifest: Manifest, private loader: AssetLoader, private base: string) {
    this.root.name = `anatomy-${manifest.sex}`;
    const n = manifest.parts.length;
    this.width = THREE.MathUtils.ceilPowerOfTwo(Math.max(2, n));
    const color = new Float32Array(this.width * 4);
    const fibre = new Float32Array(this.width * 4);
    this.state = new Float32Array(this.width * 4);
    const c = new THREE.Color();
    manifest.parts.forEach((p, i) => {
      this.index.set(p.key, i);
      const st = styleFor(p.style);
      c.set(st.color).convertSRGBToLinear();
      color.set([c.r, c.g, c.b, st.roughness], i * 4);
      const f = p.fibre ?? [0, 0, 1];
      fibre.set([f[0], f[1], f[2], st.grain ?? 0], i * 4);
      this.state[i * 4 + STATE.VISIBLE] = 1;
    });
    const tex = (data: Float32Array) => {
      const t = new THREE.DataTexture(data, this.width, 1, THREE.RGBAFormat, THREE.FloatType);
      t.minFilter = t.magFilter = THREE.NearestFilter;
      t.needsUpdate = true;
      return t;
    };
    this.colorTex = tex(color);
    this.fibreTex = tex(fibre);
    this.stateTex = tex(this.state);
  }

  part(key: string): PartInfo | undefined {
    const i = this.index.get(key);
    return i == null ? undefined : this.manifest.parts[i];
  }

  // ------------------------------------------------------------------ loading
  loadLayer(id: LayerId, onProgress?: (p: number) => void): Promise<LayerEntry> {
    const existing = this.loads.get(id);
    if (existing) return existing;
    const p = this.loader.load(this.base + this.manifest.files[id].file, onProgress).then((geos) => {
      const list: THREE.BufferGeometry[] = [];
      const ranges = new Map<string, { start: number; count: number }>();
      let start = 0;
      for (const [key, g] of geos) {
        const i = this.index.get(key);
        if (i == null) continue;
        const count = g.getAttribute('position').count;
        const idx = new Float32Array(count).fill(i);
        g.setAttribute('partIndex', new THREE.BufferAttribute(idx, 1));
        list.push(g);
        ranges.set(key, { start, count });
        start += count;
      }
      const merged = mergeGeometries(list, false);
      list.forEach((g) => g.dispose());
      if (!merged) throw new Error(`could not merge the ${id} layer`);
      merged.computeBoundingSphere();
      merged.computeBoundingBox();
      const cut = { value: 0 };
      const mesh = new THREE.Mesh(merged, this.material(id, cut));
      mesh.name = `layer-${id}`;
      mesh.userData.layer = id;
      mesh.castShadow = id !== 'skin';
      // outer layers first: what they cover then fails the depth test before any shading
      mesh.renderOrder = LAYER_IDS.indexOf(id);
      mesh.receiveShadow = true;
      this.root.add(mesh);
      const entry: LayerEntry = { id, mesh, cut, bvh: false, version: 0, ranges };
      this.layers.set(id, entry);
      return entry;
    });
    this.loads.set(id, p);
    p.catch(() => this.loads.delete(id));
    return p;
  }

  private material(layer: LayerId, cut: { value: number }) {
    const m = tissueMaterial(layer);
    const u = {
      ...this.uniforms,
      uCut: cut,
      uColorTex: { value: this.colorTex },
      uStateTex: { value: this.stateTex },
      uFibreTex: { value: this.fibreTex },
      uTexW: { value: this.width },
      uEdge: { value: TISSUE[layer].edge },
      uVary: { value: TISSUE[layer].vary },
      uMottle: { value: TISSUE[layer].mottle },
      // no longer inflated: the pipeline keeps everything 3 mm under the skin (contain.mjs), and
      // pushing vertices along split normals opened pinholes along the female skin's seams
      uInflate: { value: 0 },
      uHiColor: { value: new THREE.Color('#3b6df0') },
    };
    m.userData.uniforms = u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace(
          'void main() {',
          `attribute float partIndex;
uniform sampler2D uColorTex; uniform sampler2D uStateTex; uniform sampler2D uFibreTex; uniform float uTexW; uniform float uInflate; uniform float uVary;
varying vec3 vPartColor; varying float vRough; varying vec4 vState; varying vec4 vFibre; varying vec3 vBodyPos;
void main() {
  vec2 tuv = vec2((partIndex + 0.5) / uTexW, 0.5);
  vec4 pc = texture2D(uColorTex, tuv);
  vPartColor = pc.rgb; vRough = pc.a;
  // each part a little lighter or darker, a little warmer or cooler, so neighbours separate
  float ph = fract(sin(partIndex * 12.9898 + 78.233) * 43758.5453);
  float ph2 = fract(sin(partIndex * 39.3468 + 11.135) * 24634.6345);
  vPartColor *= 1.0 + uVary * (ph - 0.5);
  vPartColor.r *= 1.0 + uVary * 0.5 * (ph2 - 0.5);
  vState = texture2D(uStateTex, tuv);
  vFibre = texture2D(uFibreTex, tuv);
  vBodyPos = position;`,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(objectNormal) * uInflate;')
        // a hidden part is moved outside the clip volume instead of discarded per fragment:
        // without discard the GPU keeps its early depth test, and hidden parts cost nothing
        .replace('#include <fog_vertex>', '#include <fog_vertex>\n  if (vState.x < 0.5) gl_Position = vec4(2.0, 2.0, 2.0, 1.0);');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          `uniform vec3 uCutCenter; uniform float uCutRadius; uniform float uCut; uniform float uEdge; uniform vec3 uHiColor; uniform float uMottle;
varying vec3 vPartColor; varying float vRough; varying vec4 vState; varying vec4 vFibre; varying vec3 vBodyPos;
float anHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float anNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(anHash(i), anHash(i + vec3(1,0,0)), f.x), mix(anHash(i + vec3(0,1,0)), anHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(anHash(i + vec3(0,0,1)), anHash(i + vec3(1,0,1)), f.x), mix(anHash(i + vec3(0,1,1)), anHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  float cutD = 2.0;
#ifdef ANATOMY_CUT
  // only a layer being cut (or holding parts the engine's solids replace in the cut) is compiled
  // with discard (it costs the early depth test)
  if (vState.z < 0.5 && (uCut > 0.5 || vState.w > 0.5)) {
    cutD = distance(vBodyPos, uCutCenter) / uCutRadius;
    if (cutD < 1.0) discard;
  }
#endif`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  diffuseColor.rgb = vPartColor;
  if (vFibre.w > 0.0) {
    // fibre grain: noise squeezed across the fibre axis and stretched along it (body metres)
    vec3 ax = normalize(vFibre.xyz);
    vec3 q = vBodyPos - ax * dot(vBodyPos, ax) * 0.85;
    // octaves finer than a pixel only shimmer: fade them out by the pixel's size in the body
    float fw = length(fwidth(vBodyPos));
    float w1 = 1.0 - smoothstep(0.35, 1.0, fw * 900.0), w2 = 1.0 - smoothstep(0.35, 1.0, fw * 2300.0);
    float n = 0.5;
    if (w1 > 0.0) n = mix(0.5, anNoise(q * 900.0), w1) * 0.6 + (w2 > 0.0 ? mix(0.5, anNoise(q * 2300.0), w2) : 0.5) * 0.4;
    float broad = anNoise(vBodyPos * 60.0);
    diffuseColor.rgb *= 1.0 + vFibre.w * 0.55 * (n - 0.5) + 0.12 * (broad - 0.5);
  }
  // low-frequency mottling (blood supply, fat, the serosa's sheen is not uniform)
  diffuseColor.rgb *= 1.0 + uMottle * (anNoise(vBodyPos * 45.0) - 0.5) + uMottle * 0.5 * (anNoise(vBodyPos * 140.0) - 0.5);
  // the rim of a cut: a thin darker band where the cut-away begins
  if (cutD < 1.06) diffuseColor.rgb *= 0.72;`,
        )
        .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\n  roughnessFactor = vRough;')
        .replace(
          '#include <dithering_fragment>',
          `#include <dithering_fragment>
  {
    vec3 vdir = normalize(vViewPosition);
    float fres = pow(1.0 - clamp(abs(dot(normalize(vNormal), vdir)), 0.0, 1.0), 2.2);
    gl_FragColor.rgb *= 1.0 - uEdge * fres;
    vec3 hi = linearToOutputTexel(vec4(uHiColor, 1.0)).rgb;
    gl_FragColor.rgb = mix(gl_FragColor.rgb, hi, vState.y * (0.22 + 0.6 * fres));
    // inside surfaces (seen through a cut): darker, so the opening reads as an opening
    if (!gl_FrontFacing) gl_FragColor.rgb *= 0.55;
  }`,
        );
    };
    m.customProgramCacheKey = () => (m.defines && 'ANATOMY_CUT' in m.defines ? 'anatomy-tissue-cut' : 'anatomy-tissue');
    return m;
  }

  // ------------------------------------------------------------------ state
  setLayerVisible(id: LayerId, on: boolean) {
    const e = this.layers.get(id);
    if (e) e.mesh.visible = on;
  }

  private flush() { this.stateTex.needsUpdate = true; }

  /** visibility of every part from a predicate (true = shown) */
  setPartsVisible(fn: (p: PartInfo) => boolean) {
    this.manifest.parts.forEach((p, i) => (this.state[i * 4 + STATE.VISIBLE] = fn(p) ? 1 : 0));
    this.flush();
  }

  setExempt(keys: Set<string>) {
    this.manifest.parts.forEach((p, i) => (this.state[i * 4 + STATE.EXEMPT] = keys.has(p.key) ? 1 : 0));
    this.flush();
  }

  setHighlight(key: string | null, amount = 1) {
    for (let i = 0; i < this.manifest.parts.length; i++) this.state[i * 4 + STATE.HIGHLIGHT] = 0;
    if (key) {
      const i = this.index.get(key);
      if (i != null) this.state[i * 4 + STATE.HIGHLIGHT] = amount;
    }
    this.flush();
  }

  isPartShown(i: number): boolean {
    return this.state[i * 4 + STATE.VISIBLE] > 0.5;
  }

  /** layers holding parts that the engine's solids replace inside the cut (setReplaced) */
  private replacedLayers = new Set<LayerId>();

  /**
   * Parts the engine's own solids stand in for inside the cut-away (the ribs on the flanks):
   * removed inside the cut sphere even when their layer is not cut.
   */
  setReplaced(keys: Set<string>) {
    this.replacedLayers.clear();
    this.manifest.parts.forEach((p, i) => {
      const on = keys.has(p.key);
      this.state[i * 4 + STATE.REPLACED] = on ? 1 : 0;
      if (on) this.replacedLayers.add(p.layer);
    });
    this.flush();
  }

  /** cut-away on a layer: everything of it inside the sphere is removed (in body RAS) */
  setCut(layers: Set<LayerId>, center: THREE.Vector3 | null, radius: number) {
    for (const e of this.layers.values()) {
      e.cut.value = center && layers.has(e.id) ? 1 : 0;
      const on = !!center && (layers.has(e.id) || this.replacedLayers.has(e.id));
      // presence of the define, not its value: it is set to '' and '' is falsy (that bug left the
      // cut-away compiled in after leaving a region)
      const m = e.mesh.material, has = !!m.defines && 'ANATOMY_CUT' in m.defines;
      if (on !== has) {
        m.defines = { ...(m.defines ?? {}) };
        if (on) m.defines.ANATOMY_CUT = '1'; else delete m.defines.ANATOMY_CUT;
        m.needsUpdate = true;
      }
    }
    if (center) this.uniforms.uCutCenter.value.copy(center);
    this.uniforms.uCutRadius.value = radius;
  }

  // ------------------------------------------------------------------ organ moves
  private original = new Map<string, { p: Float32Array; n: Float32Array }>();

  /** several parts' vertices, concatenated (null if any is not loaded) */
  partsVertices(keys: string[]): Float32Array | null {
    const all = keys.map((k) => this.partVertices(k));
    if (all.some((v) => !v)) return null;
    const out = new Float32Array(all.reduce((s, v) => s + v!.length, 0));
    let o = 0;
    for (const v of all) { out.set(v!, o); o += v!.length; }
    return out;
  }

  /** a part's vertices (body RAS), or null when its layer is not loaded */
  partVertices(key: string): Float32Array | null {
    const part = this.part(key), e = part && this.layers.get(part.layer);
    const r = e?.ranges.get(key);
    if (!e || !r) return null;
    const src = this.original.get(key)?.p;
    return src ? src.slice() : (e.mesh.geometry.getAttribute('position').array as Float32Array).slice(r.start * 3, (r.start + r.count) * 3);
  }

  /**
   * Move one part rigidly (the matrix may carry a uniform scale) by rewriting its vertices in the
   * merged layer — the picker's BVH is refitted, so picking stays exact. Always applied to the
   * part's original vertices: moving again replaces the move, null restores the part.
   */
  movePart(key: string, m: THREE.Matrix4 | null) {
    const part = this.part(key), e = part && this.layers.get(part.layer);
    const r = e?.ranges.get(key);
    if (!e || !r) return false;
    const g = e.mesh.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal') as THREE.BufferAttribute;
    let o = this.original.get(key);
    if (!o) {
      o = { p: (pos.array as Float32Array).slice(r.start * 3, (r.start + r.count) * 3), n: (nor.array as Float32Array).slice(r.start * 3, (r.start + r.count) * 3) };
      this.original.set(key, o);
    }
    const nm = new THREE.Matrix3().getNormalMatrix(m ?? new THREE.Matrix4());
    const v = new THREE.Vector3();
    for (let i = 0; i < r.count; i++) {
      v.fromArray(o.p, i * 3);
      if (m) v.applyMatrix4(m);
      v.toArray(pos.array as Float32Array, (r.start + i) * 3);
      v.fromArray(o.n, i * 3);
      if (m) v.applyMatrix3(nm).normalize();
      v.toArray(nor.array as Float32Array, (r.start + i) * 3);
    }
    this.rewritten(e, r);
    return true;
  }

  /**
   * Deform one part vertex by vertex (from its original vertices): `f` rewrites each position and
   * normal in place (body RAS). For parts that follow a moved organ only partly — the renal
   * vessels and the ureter near the kidney. null restores the part.
   */
  warpPart(key: string, f: ((p: THREE.Vector3, n: THREE.Vector3) => void) | null) {
    const part = this.part(key), e = part && this.layers.get(part.layer);
    const r = e?.ranges.get(key);
    if (!e || !r) return false;
    const g = e.mesh.geometry, pos = g.getAttribute('position') as THREE.BufferAttribute, nor = g.getAttribute('normal') as THREE.BufferAttribute;
    let o = this.original.get(key);
    if (!o) {
      o = { p: (pos.array as Float32Array).slice(r.start * 3, (r.start + r.count) * 3), n: (nor.array as Float32Array).slice(r.start * 3, (r.start + r.count) * 3) };
      this.original.set(key, o);
    }
    const v = new THREE.Vector3(), n = new THREE.Vector3();
    for (let i = 0; i < r.count; i++) {
      v.fromArray(o.p, i * 3); n.fromArray(o.n, i * 3);
      if (f) f(v, n);
      v.toArray(pos.array as Float32Array, (r.start + i) * 3);
      n.toArray(nor.array as Float32Array, (r.start + i) * 3);
    }
    this.rewritten(e, r);
    return true;
  }

  /**
   * A part's vertices were rewritten: upload only its range, and recompute the bounds and refit
   * the picker once per layer after the current batch of moves (an organ move rewrites a dozen
   * parts; each used to recompute the whole layer's bounds and refit its BVH).
   */
  private rewritten(e: LayerEntry, r: { start: number; count: number }) {
    const g = e.mesh.geometry;
    for (const name of ['position', 'normal']) {
      const a = g.getAttribute(name) as THREE.BufferAttribute;
      a.addUpdateRange(r.start * 3, r.count * 3);
      a.needsUpdate = true;
    }
    e.version++;
    if (!this.boundsDue.size) queueMicrotask(() => this.flushBounds());
    this.boundsDue.add(e);
  }
  private boundsDue = new Set<LayerEntry>();
  private flushBounds() {
    for (const e of this.boundsDue) {
      const g = e.mesh.geometry;
      g.computeBoundingSphere();
      g.computeBoundingBox();
      (g as THREE.BufferGeometry & { boundsTree?: { refit(): void } }).boundsTree?.refit();
    }
    this.boundsDue.clear();
  }

  /** a part's original vertices (before any move), or the current ones if never moved */
  originalVertices(key: string): Float32Array | null {
    return this.original.get(key)?.p.slice() ?? this.partVertices(key);
  }

  // ------------------------------------------------------------------ picking
  /** build the raycast acceleration structure of a layer (call when idle) */
  prepareRaycast(id: LayerId) {
    const e = this.layers.get(id);
    if (!e || e.bvh) return;
    e.mesh.geometry.computeBoundsTree();
    e.bvh = true;
  }

  /** the same, built in a worker (the page keeps running); resolves when the layer can be picked */
  async prepareRaycastAsync(id: LayerId, builder: BVHBuilder) {
    const e = this.layers.get(id);
    if (!e || e.bvh) return;
    const g = e.mesh.geometry, v = e.version;
    const bvh = await builder.build(g);
    if (e.bvh || !this.layers.has(id)) return;
    // vertices rewritten while the worker was building (an organ move): refit to them
    if (e.version !== v) bvh.refit();
    (g as THREE.BufferGeometry & { boundsTree?: unknown }).boundsTree = bvh;
    e.bvh = true;
  }

  /**
   * Compile the cut-away variant of the tissue shader before it is first needed (entering a
   * region or peeling a layer used to stall on the compile). Proxy materials with the define,
   * one per layer, are compiled for the canvas and for the post-processing targets; they are
   * kept so their programs stay cached.
   */
  private warm: THREE.Mesh[] = [];
  warmCutShaders(renderer: THREE.WebGLRenderer, camera: THREE.Camera, scene: THREE.Scene, targets: (THREE.WebGLRenderTarget | null)[]): Promise<unknown> {
    const group = new THREE.Group();
    group.matrixAutoUpdate = false;
    group.matrixWorld.copy(this.root.matrixWorld);
    for (const e of this.layers.values()) {
      if (this.warm.some((m) => m.userData.layer === e.id)) continue;
      const src = e.mesh.material;
      // same parameters as material() (not clone(): that deep-copies userData, textures included)
      const m = tissueMaterial(e.id);
      m.defines = { ...(src.defines ?? {}), ANATOMY_CUT: '1' };
      m.onBeforeCompile = src.onBeforeCompile;
      m.customProgramCacheKey = () => 'anatomy-tissue-cut';
      const mesh = new THREE.Mesh(e.mesh.geometry, m);
      mesh.userData.layer = e.id;
      mesh.matrixAutoUpdate = false;
      mesh.frustumCulled = false;
      group.add(mesh);
      this.warm.push(mesh);
    }
    if (!group.children.length) return Promise.resolve();
    group.updateMatrixWorld(true);
    const prev = renderer.getRenderTarget();
    const jobs: Promise<unknown>[] = [];
    try {
      for (const t of targets) {
        renderer.setRenderTarget(t);
        // compileAsync does its synchronous part (program creation) right here
        jobs.push(renderer.compileAsync(group, camera, scene).catch(() => undefined));
      }
    } finally {
      renderer.setRenderTarget(prev);
    }
    return Promise.all(jobs);
  }

  /** the nearest visible, uncut part under the ray */
  pick(raycaster: THREE.Raycaster): PartHit | null {
    const meshes = [...this.layers.values()].filter((e) => e.mesh.visible && e.bvh).map((e) => e.mesh);
    if (!meshes.length) return null;
    const hits = raycaster.intersectObjects(meshes, false);
    const inv = new THREE.Matrix4().copy(this.root.matrixWorld).invert();
    const local = new THREE.Vector3();
    for (const h of hits) {
      const mesh = h.object as THREE.Mesh;
      const attr = mesh.geometry.getAttribute('partIndex');
      if (!h.face || !attr) continue;
      const i = attr.getX(h.face.a);
      if (!this.isPartShown(i)) continue;
      const entry = this.layers.get(mesh.userData.layer as LayerId)!;
      if ((entry.cut.value > 0.5 || this.state[i * 4 + STATE.REPLACED] > 0.5) && this.state[i * 4 + STATE.EXEMPT] < 0.5) {
        local.copy(h.point).applyMatrix4(inv);
        if (local.distanceTo(this.uniforms.uCutCenter.value) < this.uniforms.uCutRadius.value) continue;
      }
      return { part: this.manifest.parts[i], point: h.point.clone(), layer: entry.id };
    }
    return null;
  }
}
