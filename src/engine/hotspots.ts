/**
 * Region hotspots: a ring lying on the skin over each scanning window, plus an HTML badge
 * placed by the engine every frame (no React per frame). Clicking one flies in.
 *
 * The badge is a small round number (the region's key; the legs, which have none, RL / LL)
 * sitting on its marker; the name opens out of it on hover — over the badge, the ring, or the
 * region's row in the dock. Until 10 Oct every marker carried a full-name pill: eleven pills on
 * markers a few cm apart had to be stacked, and the stack reshuffled whenever the view turned
 * (Yoseph: "they just keep bouncing around"). Badges are small enough to need no stacking, so
 * each stays fixed on its marker.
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
    const badge = region.key ?? region.label.split(' ').map((w) => w[0]).join('').toUpperCase();
    label.innerHTML = `<span class="hotspot-key">${badge}</span><span class="hotspot-name">${region.label}</span>`;
    label.setAttribute('aria-label', region.label);
    label.addEventListener('click', () => this.onPick(id));
    label.addEventListener('pointerenter', () => this.onHover(id));
    label.addEventListener('pointerleave', () => this.onHover(null));
    this.labelLayer.appendChild(label);
    this.spots.set(id, { id, group: g, ring, dot, hit, label, point: point.clone(), normal: normal.clone(), scale: 1 });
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
      s.label.style.display = show ? '' : 'none';
      if (!show) continue;
      // the badge sits on the marker's centre. Every badge shows from any camera position
      // (Yoseph: the user must see every region straight away): one on the far side of the body
      // is dimmed, one off screen is pinned to the edge of the view, pointing the way to it.
      camDir.copy(camera.position).sub(s.point).normalize();
      const facing = camDir.dot(s.normal);
      this.v.copy(s.point).addScaledVector(s.normal, 0.008).project(camera);
      let x = this.v.x, y = this.v.y;
      if (this.v.z > 1) { x = -x; y = -y; } // behind the camera: the projection is mirrored
      const off = this.v.z > 1 || Math.abs(x) > 1 || Math.abs(y) > 1;
      if (off) {
        const m = Math.max(Math.abs(x), Math.abs(y), 1e-6);
        x /= m; y /= m;
      }
      const m = 16; // keep the badge inside the view
      const px = Math.min(width - m, Math.max(m, (x * 0.5 + 0.5) * width));
      const py = Math.min(height - m, Math.max(m, (-y * 0.5 + 0.5) * height));
      placed.push({ s, x: px, y: py });
      s.label.classList.toggle('is-hover', s.id === hover);
      s.label.classList.toggle('is-behind', facing <= 0.05 || off);
      s.ring.material.opacity = facing > 0.05 ? 0.95 : 0.6;
    }
    // badges closer than a badge's width (the cardiac windows) are eased apart along the line
    // between them, each by half the overlap. A continuous function of where the markers are on
    // screen — no sorting, no stacking — so the badges move with the view, never jump.
    const D = 24;
    for (let it = 0; it < 4; it++) {
      for (let i = 0; i < placed.length; i++) for (let j = i + 1; j < placed.length; j++) {
        const a = placed[i], b = placed[j];
        let dx = b.x - a.x, dy = b.y - a.y;
        const d = Math.hypot(dx, dy);
        if (d >= D) continue;
        // coincident: a fixed direction (by order), so the pair parts the same way every frame
        if (d < 0.01) { dx = 1; dy = 0; } else { dx /= d; dy /= d; }
        const push = (D - d) / 2;
        a.x -= dx * push; a.y -= dy * push;
        b.x += dx * push; b.y += dy * push;
      }
    }
    // whole pixels: sub-pixel moves made the text shimmer while the camera turned
    for (const p of placed) p.s.label.style.transform = `translate(${Math.round(p.x)}px, ${Math.round(p.y)}px)`;
    return moving;
  }

  dispose() {
    for (const s of this.spots.values()) s.label.remove();
  }
}
