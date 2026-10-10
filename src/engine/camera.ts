/**
 * Camera rig: OrbitControls + smooth fly-to transitions (adapted from Dental Scope's
 * src/engine/camera.ts: the spherical-arc focus move and the tight clipping planes; the
 * dental fixed-pivot mode and view presets are dropped).
 */
import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';
import type { Animator } from './animator';

/** damping per frame at 60 fps (Phase 7 had 0.085 at rotateSpeed 0.7: reviewers found it slow) */
const DAMPING_60 = 0.2;

export interface FocusOptions {
  /** viewing direction (from target toward camera) */
  direction?: THREE.Vector3;
  padding?: number;
  distance?: number;
  duration?: number;
}

export class CameraRig {
  readonly camera: THREE.PerspectiveCamera;
  readonly controls: OrbitControls;
  private animator: Animator;
  onUserInteract?: () => void;

  constructor(camera: THREE.PerspectiveCamera, dom: HTMLElement, animator: Animator) {
    this.camera = camera;
    this.animator = animator;
    const c = new OrbitControls(camera, dom);
    c.enableDamping = true;
    // set per frame from the frame time (setFrameTime): the same glide at 30 fps as at 120
    c.dampingFactor = DAMPING_60;
    c.rotateSpeed = 1;
    c.zoomSpeed = 1.1;
    c.panSpeed = 1;
    c.screenSpacePanning = true;
    c.zoomToCursor = true;
    c.minDistance = 0.12;
    // the phone's portrait bedside framing needs ~5 m; past the room's walls they drop away
    // (room.ts: inward-facing only)
    c.maxDistance = 6.5;
    // never under the studio floor
    c.maxPolarAngle = THREE.MathUtils.degToRad(86);
    c.addEventListener('start', () => {
      this.animator.cancel('camera');
      this.onUserInteract?.();
    });
    this.controls = c;
  }

  /**
   * OrbitControls damps per frame, so at a low frame rate the camera glides on for longer and
   * feels slow to answer. Scale the factor so the glide lasts the same time at any frame rate.
   */
  setFrameTime(dt: number) {
    const frames = THREE.MathUtils.clamp(dt * 60, 0.25, 4);
    this.controls.dampingFactor = 1 - Math.pow(1 - DAMPING_60, frames);
  }

  distanceFor(radius: number, padding = 1.25): number {
    const fov = THREE.MathUtils.degToRad(this.camera.fov);
    const fitH = radius / Math.sin(fov / 2);
    const fitW = radius / Math.sin(Math.atan(Math.tan(fov / 2) * this.camera.aspect));
    return Math.max(fitH, fitW) * padding;
  }

  /** Fly so that the sphere (center, radius) fills the view; the camera arcs around the moving target. */
  focusSphere(center: THREE.Vector3, radius: number, opts: FocusOptions = {}, done?: () => void) {
    const cam = this.camera;
    const target0 = this.controls.target.clone();
    const pos0 = cam.position.clone();
    const dir = (opts.direction?.clone() ?? pos0.clone().sub(target0)).normalize();
    const dist = Math.max(opts.distance ?? this.distanceFor(radius, opts.padding ?? 1.3), this.controls.minDistance * 1.05);
    const target1 = center.clone();
    const pos1 = center.clone().addScaledVector(dir, dist);
    const s0 = new THREE.Spherical().setFromVector3(pos0.clone().sub(target0));
    const s1 = new THREE.Spherical().setFromVector3(pos1.clone().sub(target1));
    let dTheta = s1.theta - s0.theta;
    if (dTheta > Math.PI) dTheta -= Math.PI * 2;
    if (dTheta < -Math.PI) dTheta += Math.PI * 2;
    const tmp = new THREE.Spherical();
    const off = new THREE.Vector3();
    this.animator.run(
      'camera',
      opts.duration ?? 1.1,
      (k) => {
        this.controls.target.lerpVectors(target0, target1, k);
        tmp.radius = THREE.MathUtils.lerp(s0.radius, s1.radius, k);
        tmp.phi = THREE.MathUtils.lerp(s0.phi, s1.phi, k);
        tmp.theta = s0.theta + dTheta * k;
        off.setFromSpherical(tmp);
        cam.position.copy(this.controls.target).add(off);
        cam.lookAt(this.controls.target);
        this.updateClipping();
      },
      { done },
    );
  }

  /** Jump without animation (tests, first frame). */
  set(position: THREE.Vector3, target: THREE.Vector3) {
    this.animator.cancel('camera');
    this.controls.target.copy(target);
    this.camera.position.copy(position);
    this.camera.lookAt(target);
    this.updateClipping();
  }

  zoom(factor: number) {
    const off = this.camera.position.clone().sub(this.controls.target);
    const len = THREE.MathUtils.clamp(off.length() * factor, this.controls.minDistance, this.controls.maxDistance);
    const target = this.controls.target.clone();
    const from = off.length();
    this.animator.run('camera', 0.25, (k) => {
      off.setLength(THREE.MathUtils.lerp(from, len, k));
      this.camera.position.copy(target).add(off);
      this.updateClipping();
    });
  }

  updateClipping() {
    const d = this.camera.position.distanceTo(this.controls.target);
    // 6 % of the distance: the anatomy layers lie mm apart under the skin, and a 16-bit depth
    // buffer (WebGL allows it) needs a near plane this far out to keep them apart
    const near = Math.max(0.01, d * 0.06);
    const far = Math.max(30, d * 10);
    if (Math.abs(this.camera.near - near) > 1e-4 || this.camera.far !== far) {
      this.camera.near = near;
      this.camera.far = far;
      this.camera.updateProjectionMatrix();
    }
  }
}
