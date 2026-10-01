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
import { AssetLoader } from './assets';
import { styleFor } from './styles';

export interface LayerEntry {
  id: LayerId;
  mesh: THREE.Mesh<THREE.BufferGeometry, THREE.MeshStandardMaterial>;
  cut: { value: number };
  bvh: boolean;
}

export interface PartHit {
  part: PartInfo;
  point: THREE.Vector3;
  layer: LayerId;
}

const STATE = { VISIBLE: 0, HIGHLIGHT: 1, EXEMPT: 2 } as const;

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
      for (const [key, g] of geos) {
        const i = this.index.get(key);
        if (i == null) continue;
        const idx = new Float32Array(g.getAttribute('position').count).fill(i);
        g.setAttribute('partIndex', new THREE.BufferAttribute(idx, 1));
        list.push(g);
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
      mesh.receiveShadow = true;
      this.root.add(mesh);
      const entry: LayerEntry = { id, mesh, cut, bvh: false };
      this.layers.set(id, entry);
      return entry;
    });
    this.loads.set(id, p);
    p.catch(() => this.loads.delete(id));
    return p;
  }

  private material(layer: LayerId, cut: { value: number }) {
    const m = new THREE.MeshStandardMaterial({ color: '#ffffff', roughness: 0.55, metalness: 0, side: THREE.DoubleSide });
    const u = {
      ...this.uniforms,
      uCut: cut,
      uColorTex: { value: this.colorTex },
      uStateTex: { value: this.stateTex },
      uFibreTex: { value: this.fibreTex },
      uTexW: { value: this.width },
      uEdge: { value: layer === 'skin' ? 0.12 : layer === 'skeleton' ? 0.14 : 0.3 },
      // the skin is drawn 2 mm proud of itself: the source muscles and veins touch it in places
      uInflate: { value: layer === 'skin' ? 0.002 : 0 },
      uHiColor: { value: new THREE.Color('#3b6df0') },
    };
    m.userData.uniforms = u;
    m.onBeforeCompile = (shader) => {
      Object.assign(shader.uniforms, u);
      shader.vertexShader = shader.vertexShader
        .replace(
          'void main() {',
          `attribute float partIndex;
uniform sampler2D uColorTex; uniform sampler2D uStateTex; uniform sampler2D uFibreTex; uniform float uTexW; uniform float uInflate;
varying vec3 vPartColor; varying float vRough; varying vec4 vState; varying vec4 vFibre; varying vec3 vBodyPos;
void main() {
  vec2 tuv = vec2((partIndex + 0.5) / uTexW, 0.5);
  vec4 pc = texture2D(uColorTex, tuv);
  vPartColor = pc.rgb; vRough = pc.a;
  vState = texture2D(uStateTex, tuv);
  vFibre = texture2D(uFibreTex, tuv);
  vBodyPos = position;`,
        )
        .replace('#include <begin_vertex>', '#include <begin_vertex>\n  transformed += normalize(objectNormal) * uInflate;');
      shader.fragmentShader = shader.fragmentShader
        .replace(
          'void main() {',
          `uniform vec3 uCutCenter; uniform float uCutRadius; uniform float uCut; uniform float uEdge; uniform vec3 uHiColor;
varying vec3 vPartColor; varying float vRough; varying vec4 vState; varying vec4 vFibre; varying vec3 vBodyPos;
float anHash(vec3 p) { p = fract(p * 0.3183099 + 0.1); p *= 17.0; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float anNoise(vec3 x) {
  vec3 i = floor(x); vec3 f = fract(x); f = f * f * (3.0 - 2.0 * f);
  return mix(mix(mix(anHash(i), anHash(i + vec3(1,0,0)), f.x), mix(anHash(i + vec3(0,1,0)), anHash(i + vec3(1,1,0)), f.x), f.y),
             mix(mix(anHash(i + vec3(0,0,1)), anHash(i + vec3(1,0,1)), f.x), mix(anHash(i + vec3(0,1,1)), anHash(i + vec3(1,1,1)), f.x), f.y), f.z);
}
void main() {
  if (vState.x < 0.5) discard;
  float cutD = 2.0;
  if (uCut > 0.5 && vState.z < 0.5) {
    cutD = distance(vBodyPos, uCutCenter) / uCutRadius;
    if (cutD < 1.0) discard;
  }`,
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
  diffuseColor.rgb = vPartColor;
  if (vFibre.w > 0.0) {
    // fibre grain: noise squeezed across the fibre axis and stretched along it (body metres)
    vec3 ax = normalize(vFibre.xyz);
    vec3 q = vBodyPos - ax * dot(vBodyPos, ax) * 0.85;
    float n = anNoise(q * 900.0) * 0.6 + anNoise(q * 2300.0) * 0.4;
    float broad = anNoise(vBodyPos * 60.0);
    diffuseColor.rgb *= 1.0 + vFibre.w * 0.55 * (n - 0.5) + 0.12 * (broad - 0.5);
  }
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
    m.customProgramCacheKey = () => 'anatomy-tissue';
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

  /** cut-away on a layer: everything of it inside the sphere is removed (in body RAS) */
  setCut(layers: Set<LayerId>, center: THREE.Vector3 | null, radius: number) {
    for (const e of this.layers.values()) e.cut.value = center && layers.has(e.id) ? 1 : 0;
    if (center) this.uniforms.uCutCenter.value.copy(center);
    this.uniforms.uCutRadius.value = radius;
  }

  // ------------------------------------------------------------------ picking
  /** build the raycast acceleration structure of a layer (call when idle) */
  prepareRaycast(id: LayerId) {
    const e = this.layers.get(id);
    if (!e || e.bvh) return;
    e.mesh.geometry.computeBoundsTree();
    e.bvh = true;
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
      if (entry.cut.value > 0.5 && this.state[i * 4 + STATE.EXEMPT] < 0.5) {
        local.copy(h.point).applyMatrix4(inv);
        if (local.distanceTo(this.uniforms.uCutCenter.value) < this.uniforms.uCutRadius.value) continue;
      }
      return { part: this.manifest.parts[i], point: h.point.clone(), layer: entry.id };
    }
    return null;
  }
}
