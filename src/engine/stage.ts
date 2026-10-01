/**
 * The studio: a light, calm stage — pale floor fading into a pale background, soft key light
 * with soft shadows, a cool fill and an image-based ambient from RoomEnvironment.
 */
import * as THREE from 'three';
import { RoomEnvironment } from 'three/examples/jsm/environments/RoomEnvironment.js';

export const STAGE = {
  background: '#eef0f3',
  floor: '#e6e9ed',
};

export function buildStage(scene: THREE.Scene, renderer: THREE.WebGLRenderer): { key: THREE.DirectionalLight } {
  scene.background = new THREE.Color(STAGE.background);
  scene.fog = new THREE.Fog(STAGE.background, 7, 16);

  const pmrem = new THREE.PMREMGenerator(renderer);
  scene.environment = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
  scene.environmentIntensity = 0.55;
  pmrem.dispose();

  const hemi = new THREE.HemisphereLight('#ffffff', '#c9c4bb', 0.55);
  const key = new THREE.DirectionalLight('#fff6ec', 1.6);
  key.position.set(-2.2, 4.2, 1.6);
  key.castShadow = true;
  key.shadow.mapSize.set(2048, 2048);
  key.shadow.radius = 6;
  key.shadow.blurSamples = 16;
  key.shadow.bias = -0.0004;
  key.shadow.normalBias = 0.02;
  const sc = key.shadow.camera;
  sc.left = -1.6; sc.right = 1.6; sc.top = 1.6; sc.bottom = -1.6; sc.near = 1; sc.far = 9;
  key.target.position.set(0, 0.5, 0);
  const fill = new THREE.DirectionalLight('#e3ecff', 0.55);
  fill.position.set(3, 2.5, -2);
  const rim = new THREE.DirectionalLight('#ffffff', 0.35);
  rim.position.set(0.5, 3, -4);
  scene.add(hemi, key, key.target, fill, rim);

  const floor = new THREE.Mesh(
    new THREE.CircleGeometry(14, 72),
    new THREE.MeshStandardMaterial({ color: STAGE.floor, roughness: 0.95, metalness: 0 }),
  );
  floor.rotation.x = -Math.PI / 2;
  floor.receiveShadow = true;
  floor.name = 'floor';
  scene.add(floor);
  return { key };
}
