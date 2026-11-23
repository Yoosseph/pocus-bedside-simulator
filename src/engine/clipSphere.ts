/**
 * Clip a material to a world-space sphere: fragments outside uClip (xyz centre, w radius) are
 * dropped; w ≤ 0 turns the clip off. Used by the engines' solids in the inspection cut-away.
 */
import * as THREE from 'three';

export type ClipUniform = { value: THREE.Vector4 };

export function clipToSphere(m: THREE.Material, clip: ClipUniform, key: string) {
  m.onBeforeCompile = (sh) => {
    sh.uniforms.uClip = clip;
    sh.vertexShader = sh.vertexShader
      .replace('void main() {', 'varying vec3 vClipW;\nvoid main() {')
      .replace('#include <begin_vertex>', '#include <begin_vertex>\n  vClipW = (modelMatrix * vec4(transformed, 1.0)).xyz;');
    sh.fragmentShader = sh.fragmentShader.replace('void main() {', `uniform vec4 uClip;
varying vec3 vClipW;
void main() {
  if (uClip.w > 0.0 && distance(vClipW, uClip.xyz) > uClip.w) discard;`);
  };
  m.customProgramCacheKey = () => key;
}

/** set the clip sphere, or turn it off (null) */
export function setClip(clip: ClipUniform, cut: { center: THREE.Vector3; radius: number } | null | undefined) {
  if (cut) clip.value.set(cut.center.x, cut.center.y, cut.center.z, cut.radius);
  else clip.value.w = 0;
}
