/**
 * Region hotspots: a ring lying on the skin over each scanning window, plus an HTML label
 * placed by the engine every frame (no React per frame). Clicking one flies in.
 */
import * as THREE from 'three';
import { REGIONS, type RegionId } from '../anatomy/regions';

export const ACCENT = '#2f6fde';

interface Spot {
  id: RegionId;
  group: THREE.Group;
  ring: THREE.Mesh<THREE.RingGeometry, THREE.MeshBasicMaterial>;
  dot: THREE.Mesh<THREE.CircleGeometry, THREE.MeshBasicMaterial>;
  hit: THREE.Mesh;
  label: HTMLButtonElement;
  point: THREE.Vector3;
  normal: THREE.Vector3;
  scale: number;
  /** the label's lift above its marker to clear its neighbours (px), eased */
  lift: number;
  /** stacking order: the region's key (fixed, so labels never swap places as the view turns) */
  order: number;
}

export class Hotspots {
  readonly group = new THREE.Group();
  private spots = new Map<RegionId, Spot>();
  /** no markers at all (the patient is turned on its side for a lateral position) */
  suppressed = false;
  /** only these regions' markers (the dock's scan); null: all */
  only: Set<RegionId> | null = null;
  private v = new THREE.Vector3();

  constructor(private labelLayer: HTMLElement, private onPick: (id: RegionId) => void, private onHover: (id: RegionId | null) => void) {
    this.group.name = 'hotspots';
  }

  add(id: RegionId, point: THREE.Vector3, normal: THREE.Vector3) {
    if (this.spots.has(id)) return;
    const g = new THREE.Group();
    g.position.copy(point).addScaledVector(normal, 0.006);
    g.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), normal);
    const ring = new THREE.Mesh(
      new THREE.RingGeometry(0.03, 0.038, 48),
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.95, side: THREE.DoubleSide, depthWrite: false }),
    );
    const dot = new THREE.Mesh(
      new THREE.CircleGeometry(0.013, 32),
      new THREE.MeshBasicMaterial({ color: ACCENT, transparent: true, opacity: 0.9, side: THREE.DoubleSide, depthWrite: false }),
    );
    const hit = new THREE.Mesh(new THREE.CircleGeometry(0.07, 16), new THREE.MeshBasicMaterial({ visible: false, side: THREE.DoubleSide }));
    hit.userData.region = id;
    ring.renderOrder = dot.renderOrder = 5;
    g.add(ring, dot, hit);
    this.group.add(g);
    const region = REGIONS.find((r) => r.id === id)!;
    const label = document.createElement('button');
    label.type = 'button';
    label.className = 'hotspot-label';
    label.dataset.region = id;
    label.innerHTML = `${region.key ? `<span class="hotspot-key">${region.key}</span>` : ''}${region.label}`;
    label.addEventListener('click', () => this.onPick(id));
    label.addEventListener('pointerenter', () => this.onHover(id));
    label.addEventListener('pointerleave', () => this.onHover(null));
    this.labelLayer.appendChild(label);
    this.spots.set(id, { id, group: g, ring, dot, hit, label, point: point.clone(), normal: normal.clone(), scale: 1, lift: 0, order: Number(region.key) || REGIONS.indexOf(region) + 100 });
  }

  /** lay a marker on another surface (the gown) at a world point, or back on the skin (null) */
  placeOn(id: RegionId, at: THREE.Vector3 | null) {
    const s = this.spots.get(id);
    if (!s) return;
    if (at) { s.group.position.copy(at).add(new THREE.Vector3(0, 0.004, 0)); s.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), new THREE.Vector3(0, 1, 0)); }
    else { s.group.position.copy(s.point).addScaledVector(s.normal, 0.006); s.group.quaternion.setFromUnitVectors(new THREE.Vector3(0, 0, 1), s.normal); }
  }

  get hitMeshes(): THREE.Object3D[] {
    return [...this.spots.values()].filter((s) => s.hit.visible).map((s) => s.hit);
  }

  /** Per-frame: animate hover scale and place labels. Returns true while still animating. */
  update(camera: THREE.PerspectiveCamera, width: number, height: number, hover: RegionId | null, active: RegionId | null, dt: number): boolean {
    let moving = false;
    const camDir = new THREE.Vector3();
    const placed: { s: Spot; x: number; y: number }[] = [];
    for (const s of this.spots.values()) {
      // the inspected region's marker gives way to the probe
      const show = s.id !== active && !this.suppressed && (!this.only || this.only.has(s.id));
      s.group.visible = show;
      s.hit.visible = show;
      const target = s.id === hover ? 1.35 : 1;
      const k = 1 - Math.exp(-dt * 14);
      s.scale += (target - s.scale) * k;
      if (Math.abs(target - s.scale) > 0.002) moving = true;
      s.group.scale.setScalar(s.scale);
      // label: above the spot on screen. Every marker's label shows from any camera position
      // (Yoseph: the user must see every region straight away): one on the far side of the body
      // is dimmed, one off screen is pinned to the edge of the view, pointing the way to it.
      camDir.copy(camera.position).sub(s.point).normalize();
      const facing = camDir.dot(s.normal);
      this.v.copy(s.point).addScaledVector(s.normal, 0.05).project(camera);
      let x = this.v.x, y = this.v.y;
      if (this.v.z > 1) { x = -x; y = -y; } // behind the camera: the projection is mirrored
      const off = this.v.z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1;
      if (off) {
        const m = Math.max(Math.abs(x), Math.abs(y), 1e-6);
        x /= m; y /= m;
      }
      const visible = show;
      s.label.style.display = visible ? '' : 'none';
      if (visible) {
        const mx = 70, mt = 34, mb = 8; // keep the whole pill inside the view
        const px = Math.min(width - mx, Math.max(mx, (x * 0.5 + 0.5) * width));
        const py = Math.min(height - mb, Math.max(mt, (-y * 0.5 + 0.5) * height - 6));
        placed.push({ s, x: px, y: py });
        s.label.classList.toggle('is-hover', s.id === hover);
        s.label.classList.toggle('is-behind', facing <= 0.05 || off);
      }
      const op = visible && facing > 0.05 ? 0.95 : 0.6;
      s.ring.material.opacity = op;
    }
    // labels of windows close together (the cardiac three) must not cover each other: stack
    // them upward, keeping each over its marker's x. The stacking order is fixed (the region's
    // key) and each label eases to its new lift: sorting by screen y each frame and jumping by
    // a whole label made them swap and shake while the camera turned (Yoseph, 10 Oct).
    placed.sort((a, b) => a.s.order - b.s.order);
    // W, H: a pill's width and height with a little air (the pills are 32–34 px tall)
    const W = 122, H = 35, done: { x: number; y: number }[] = [];
    const ease = 1 - Math.exp(-dt * 10);
    for (const p of placed) {
      let y = p.y;
      for (let guard = 0; guard < 8; guard++) {
        const hit = done.find((q) => Math.abs(q.x - p.x) < W && Math.abs(q.y - y) < H);
        if (!hit) break;
        y = hit.y - H;
      }
      done.push({ x: p.x, y });
      const target = p.y - y;
      p.s.lift += (target - p.s.lift) * ease;
      if (Math.abs(target - p.s.lift) > 0.5) moving = true; else p.s.lift = target;
      p.s.label.style.transform = `translate(-50%, -100%) translate(${p.x.toFixed(1)}px, ${(p.y - p.s.lift).toFixed(1)}px)`;
    }
    return moving;
  }

  dispose() {
    for (const s of this.spots.values()) s.label.remove();
  }
}
