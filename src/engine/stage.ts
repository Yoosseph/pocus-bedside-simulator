/**
 * The stage: an emergency-department bay (room.ts; it replaced the Human Atlas studio — a pale
 * backdrop, a platform with rings — on 10 Oct 2026), image-based light from RoomEnvironment plus
 * a warm key, a cool rim and a soft hemisphere fill (Human Atlas' scene numbers). Soft contact
 * shadows are rendered once into a blurred texture (three.js' contact-shadows technique) and
 * refreshed only when the scene changes. Ambient occlusion (GTAO) is applied once the camera is
 * still, so moving stays fast.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';
import { EffectComposer } from 'three/examples/jsm/postprocessing/EffectComposer.js';
import { RenderPass } from 'three/examples/jsm/postprocessing/RenderPass.js';
import { GTAOPass } from 'three/examples/jsm/postprocessing/GTAOPass.js';
import { OutputPass } from 'three/examples/jsm/postprocessing/OutputPass.js';
import { HorizontalBlurShader } from 'three/examples/jsm/shaders/HorizontalBlurShader.js';
import { VerticalBlurShader } from 'three/examples/jsm/shaders/VerticalBlurShader.js';
import { buildRoom } from './room';

export const BACKDROP = '#e3e7e6';

/** darken a ground material by the contact-shadow texture (world x/z → texture u/v) */
export function receiveContactShadow(mat: THREE.MeshStandardMaterial, shadow: ContactShadow) {
  mat.onBeforeCompile = (shader) => {
    shader.uniforms.uShadowMap = { value: shadow.texture };
    shader.uniforms.uShadowSize = { value: new THREE.Vector2(shadow.w, shadow.h) };
    shader.vertexShader = shader.vertexShader
      .replace('void main() {', 'varying vec3 vShWorld;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vShWorld = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    shader.fragmentShader = shader.fragmentShader
      .replace('void main() {', 'uniform sampler2D uShadowMap; uniform vec2 uShadowSize; varying vec3 vShWorld;\nvoid main() {')
      .replace('#include <color_fragment>', `#include <color_fragment>
  // the shadow camera looks up from the floor: its image is mirrored in z
  vec2 shUv = vec2(vShWorld.x / uShadowSize.x + 0.5, 0.5 - vShWorld.z / uShadowSize.y);
  if (shUv.x > 0.0 && shUv.x < 1.0 && shUv.y > 0.0 && shUv.y < 1.0) {
    float sh = smoothstep(0.08, 0.9, texture2D(uShadowMap, shUv).a);
    vec2 edge = smoothstep(vec2(0.0), vec2(0.08), shUv) * smoothstep(vec2(0.0), vec2(0.08), 1.0 - shUv);
    diffuseColor.rgb *= 1.0 - 0.7 * sh * edge.x * edge.y;
  }`);
  };
  mat.customProgramCacheKey = () => 'ground-contact-shadow';
}

export function buildStage(scene: THREE.Scene, renderer: THREE.WebGLRenderer, shadow: ContactShadow) {
  // seen from outside the room (an orbit past its walls) the walls vanish: the backdrop then
  // matches the walls' tone
  scene.background = new THREE.Color(BACKDROP);
  scene.fog = new THREE.Fog(BACKDROP, 12, 26);
  const pmrem = new THREE.PMREMGenerator(renderer);
  const room = new RoomEnvironment();
  scene.environment = pmrem.fromScene(room, 0.04).texture;
  scene.environmentIntensity = 0.7;
  room.dispose();
  pmrem.dispose();

  scene.add(new THREE.HemisphereLight('#ffffff', '#a7acb2', 0.9));
  const key = new THREE.DirectionalLight('#fffaf4', 2.1);
  key.position.set(-2.4, 4.2, 2.6);
  const rim = new THREE.DirectionalLight('#e9f0ff', 1.4);
  rim.position.set(2.6, 2.4, -3.2);
  const fill = new THREE.DirectionalLight('#fff4ea', 0.45);
  fill.position.set(3, 1.2, 3);
  scene.add(key, rim, fill);

  // the emergency-department bay (room.ts); its floor takes the bed's contact shadow
  const er = buildRoom();
  receiveContactShadow(er.floor.material as THREE.MeshStandardMaterial, shadow);
  scene.add(er.group);
  // hidden while the contact shadow is drawn (the room is not what casts it)
  const ground: THREE.Object3D[] = [er.group];
  return { ground };
}

/** Soft contact shadow on the floor, rendered from below into a blurred texture. */
export class ContactShadow {
  readonly group = new THREE.Group();
  private rt: THREE.WebGLRenderTarget;
  private rtBlur: THREE.WebGLRenderTarget;
  private cam: THREE.OrthographicCamera;
  private depthMat: THREE.MeshDepthMaterial;
  private blurH = new THREE.ShaderMaterial(HorizontalBlurShader);
  private blurV = new THREE.ShaderMaterial(VerticalBlurShader);
  private quad: THREE.Mesh;
  dirty = true;
  get texture() { return this.rt.texture; }

  constructor(readonly w = 3.2, readonly h = 3.6, height = 1.4, res = 512) {
    this.rt = new THREE.WebGLRenderTarget(res, res);
    this.rt.texture.generateMipmaps = false;
    this.rtBlur = new THREE.WebGLRenderTarget(res, res);
    this.rtBlur.texture.generateMipmaps = false;
    this.cam = new THREE.OrthographicCamera(-w / 2, w / 2, h / 2, -h / 2, 0, height);
    this.cam.rotation.x = Math.PI / 2;
    this.group.add(this.cam);
    this.depthMat = new THREE.MeshDepthMaterial();
    this.depthMat.userData.darkness = { value: 1.2 };
    this.depthMat.onBeforeCompile = (shader) => {
      shader.uniforms.darkness = this.depthMat.userData.darkness;
      shader.fragmentShader = `uniform float darkness;\n${shader.fragmentShader.replace(
        'gl_FragColor = vec4( vec3( 1.0 - fragCoordZ ), opacity );',
        'gl_FragColor = vec4( vec3( 0.0 ), ( 1.0 - fragCoordZ ) * darkness );',
      )}`;
    };
    this.depthMat.depthTest = false;
    this.depthMat.depthWrite = false;
    this.blurH.depthTest = this.blurV.depthTest = false;
    this.quad = new THREE.Mesh(new THREE.PlaneGeometry(2, 2));
  }

  dispose() {
    this.rt.dispose();
    this.rtBlur.dispose();
    this.depthMat.dispose();
    this.blurH.dispose();
    this.blurV.dispose();
    this.quad.geometry.dispose();
  }

  private blur(renderer: THREE.WebGLRenderer, amount: number) {
    const cam = new THREE.OrthographicCamera(-1, 1, 1, -1, 0, 1);
    this.quad.material = this.blurH;
    this.blurH.uniforms.tDiffuse.value = this.rt.texture;
    this.blurH.uniforms.h.value = amount / 256;
    renderer.setRenderTarget(this.rtBlur);
    renderer.render(this.quad, cam);
    this.quad.material = this.blurV;
    this.blurV.uniforms.tDiffuse.value = this.rtBlur.texture;
    this.blurV.uniforms.v.value = amount / 256;
    renderer.setRenderTarget(this.rt);
    renderer.render(this.quad, cam);
  }

  /** re-render the shadow if something changed */
  update(renderer: THREE.WebGLRenderer, scene: THREE.Scene, hidden: THREE.Object3D[] = []) {
    if (!this.dirty) return;
    this.dirty = false;
    const bg = scene.background, fog = scene.fog, ov = scene.overrideMaterial;
    const was = hidden.map((o) => o.visible);
    hidden.forEach((o) => (o.visible = false));
    scene.background = null;
    scene.fog = null;
    scene.overrideMaterial = this.depthMat;
    const clear = renderer.getClearAlpha();
    const clearColor = renderer.getClearColor(new THREE.Color());
    const autoClear = renderer.autoClear;
    renderer.autoClear = true;
    renderer.setClearColor(0x000000, 0);
    renderer.setRenderTarget(this.rt);
    renderer.clear();
    renderer.render(scene, this.cam);
    scene.overrideMaterial = ov;
    this.blur(renderer, 1.2);
    this.blur(renderer, 0.5);
    renderer.setRenderTarget(null);
    renderer.setClearColor(clearColor, clear);
    renderer.autoClear = autoClear;
    scene.background = bg;
    scene.fog = fog;
    hidden.forEach((o, i) => (o.visible = was[i]));
  }
}

/**
 * Three ways to draw a frame:
 *   still  — straight to the canvas at the full pixel ratio;
 *   ao     — the same plus GTAO, once the camera has been still a moment;
 *   moving — into a smaller target (about 60 % of the pixel ratio) that is scaled onto the
 *            canvas. The canvas itself is never resized for this: switching the renderer's
 *            pixel ratio reallocated the drawing buffer twice per movement (a hitch each time).
 */
export class Pipeline {
  readonly composer: EffectComposer;
  private moving: EffectComposer | null = null;
  private gtao: GTAOPass;
  aoEnabled: boolean;

  constructor(private renderer: THREE.WebGLRenderer, scene: THREE.Scene, camera: THREE.PerspectiveCamera, aoEnabled: boolean, private movingRatio: number | null) {
    const rt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 4 });
    this.composer = new EffectComposer(renderer, rt);
    this.composer.addPass(new RenderPass(scene, camera));
    this.gtao = new GTAOPass(scene, camera, 1, 1);
    // 12 + 8 samples (were 16 + 16): the AO frame drawn once the camera stops was a visible hitch
    this.gtao.updateGtaoMaterial({ radius: 0.22, distanceExponent: 1.4, thickness: 1, scale: 1, samples: 12 });
    this.gtao.updatePdMaterial({ lumaPhi: 10, depthPhi: 2, normalPhi: 3, radius: 6, rings: 2, samples: 8 });
    this.gtao.blendIntensity = 0.85;
    if (new URLSearchParams(location.search).get('gtao') !== '0') this.composer.addPass(this.gtao);
    this.composer.addPass(new OutputPass());
    this.aoEnabled = aoEnabled;
    if (movingRatio != null) {
      // 2× MSAA while moving (4× when still): half the multisample bandwidth on the frames that
      // must be quick
      const mrt = new THREE.WebGLRenderTarget(1, 1, { type: THREE.HalfFloatType, samples: 2 });
      this.moving = new EffectComposer(renderer, mrt);
      this.moving.addPass(new RenderPass(scene, camera));
      this.moving.addPass(new OutputPass());
    }
  }

  dispose() {
    this.composer.dispose();
    this.gtao.dispose();
    this.moving?.dispose();
  }

  /** the render targets the scene is drawn into besides the canvas (for shader warm-up) */
  get targets(): THREE.WebGLRenderTarget[] {
    return [this.composer.renderTarget1, ...(this.moving ? [this.moving.renderTarget1] : [])];
  }

  /** the composers are sized here; the canvas is sized by the caller at the full pixel ratio */
  setSize(w: number, h: number, pixelRatio = this.renderer.getPixelRatio()) {
    this.composer.setPixelRatio(pixelRatio);
    this.composer.setSize(w, h);
    if (this.moving && this.movingRatio != null) {
      this.moving.setPixelRatio(this.movingRatio);
      this.moving.setSize(w, h);
    }
  }

  /** the moving frames' pixel ratio (adaptive resolution, Engine.adaptMoving) */
  setMovingRatio(r: number, w: number, h: number) {
    if (!this.moving || r === this.movingRatio) return;
    this.movingRatio = r;
    this.moving.setPixelRatio(r);
    this.moving.setSize(w, h);
  }
  get movingPixelRatio(): number | null { return this.movingRatio; }

  /** draws a frame; returns what was drawn */
  render(scene: THREE.Scene, camera: THREE.Camera, mode: 'still' | 'ao' | 'moving'): 'still' | 'ao' | 'moving' {
    if (mode === 'ao' && this.aoEnabled) { this.composer.render(); return 'ao'; }
    if (mode === 'moving' && this.moving) { this.moving.render(); return 'moving'; }
    this.renderer.render(scene, camera);
    return 'still';
  }
}
