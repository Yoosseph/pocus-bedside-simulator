/**
 * Keep the inner anatomy inside the skin.
 *
 * The sources put some structures in or through the skin: superficial veins and nerves of the
 * limbs and neck, the odd muscle edge. With the skin layer on they poke out. Every vertex of a
 * non-skin part that lies outside the skin, or less than `margin` under it, is pushed to `margin`
 * under it along the skin's outward normal. The pushes are spread as a smooth field (σ 1 cm)
 * over all vertices nearby, so a vessel or a thin muscle sheet moves as a whole instead of being
 * flattened onto the skin; what the averaged field leaves too shallow is then placed exactly.
 *
 * The outer surface. The male source skin is a closed thin shell (two surfaces ~2 mm apart, each
 * with its normals pointing away from the shell wall); the female skin is one surface. A skin
 * face is "outer" when a point just off it along its normal can see out: at least three of 26 rays
 * from it escape the body without hitting skin. From a point inside the body every ray hits skin.
 *
 * Geometry is body RAS, metres. Mutates geo[key].P (positions) and recomputes nothing else —
 * normals stay the source's (a few mm of translation does not change them meaningfully).
 */
import * as THREE from 'three';
import { MeshBVH, acceleratedRaycast } from 'three-mesh-bvh';

THREE.Mesh.prototype.raycast = acceleratedRaycast;

/** parts that legitimately reach the surface or sit in openings (eyes, teeth, hair) */
const EXEMPT_STYLE = new Set(['hair', 'eye', 'eye-clear', 'sclera', 'tooth']);
const MIN_ESCAPES = 3;
/**
 * In the head the skin is open at the eyes, nostrils and mouth: from the orbit, the nasal cavity
 * or the skull base the nearest "outer" skin is across an opening, so those structures would be
 * pushed the wrong way. They are left where the source has them (above the chin only).
 */
const DEEP_HEAD = /ethmoid|sphenoid|palatine|vomer|maxilla|zygomatic|optic|oculomotor|ciliary|rectus|oblique|check ligament|nasociliary|trochlear|abducent|ophthalmic|frontal nerve|ethmoidal|levator palpebrae|lacrimal|tarsal|orbit|tensor veli|levator veli|pterygo|cerebr|carotid|communicating|gyrus|sulcus|lobe|nasal cavity|concha|turbinate|tongue|lingual|tooth|teeth|gingiv|palat|pharyn|uvula|tonsil|eyeball|retina|choroid|cochlea|vestibul|tympan|ossicle|malleus|incus|stapes|auditory|semicircular|brain|pons|medulla|cerebell|hypophys|pituitar/i;
const isSkinSurface = (p) => p.layer === 'skin' && (/^Skin\b/.test(p.name) || p.style === 'lip');

function sphereDirs(n) {
  const out = [], g = Math.PI * (3 - Math.sqrt(5));
  for (let i = 0; i < n; i++) {
    const y = 1 - (2 * (i + 0.5)) / n, r = Math.sqrt(1 - y * y);
    out.push(new THREE.Vector3(Math.cos(g * i) * r, y, Math.sin(g * i) * r));
  }
  return out;
}

/**
 * @param {{ parts: object[], geo: Map<string, {P: Float32Array, N: Float32Array, I: Uint32Array}>,
 *   margin?: number, log?: (s: string) => void, skip?: (part: object) => boolean }} o
 * @returns {{ outerFaces: number, skinFaces: number, before: object, after: object }}
 */
export function keepUnderSkin({ parts, geo, margin = 0.003, log = console.log, skip = () => false }) {
  const t0 = Date.now();
  // above the chin the deep structures (DEEP_HEAD) are left alone; CONTAIN_NOHEAD=1 skips the
  // whole head
  let chin = Infinity;
  for (const p of parts.filter((x) => /^mandible$|^(right|left) (half of )?mandible/i.test(x.name))) {
    const P = geo.get(p.key).P;
    for (let i = 2; i < P.length; i += 3) chin = Math.min(chin, P[i]);
  }
  if (!isFinite(chin)) throw new Error('contain: no mandible part (the head limit)');
  log(`head limit (lowest point of the mandible): z ${chin.toFixed(3)} m`);
  const headSkip = !!process.env.CONTAIN_NOHEAD;
  // ---- the skin surfaces, merged
  const skins = parts.filter(isSkinSurface);
  let nv = 0, nt = 0;
  for (const p of skins) { nv += geo.get(p.key).P.length / 3; nt += geo.get(p.key).I.length / 3; }
  const SP = new Float32Array(nv * 3), SN = new Float32Array(nv * 3), SI = new Uint32Array(nt * 3);
  let ov = 0, ot = 0;
  for (const p of skins) {
    const g = geo.get(p.key);
    SP.set(g.P, ov * 3); SN.set(g.N, ov * 3);
    for (let i = 0; i < g.I.length; i++) SI[ot * 3 + i] = g.I[i] + ov;
    ov += g.P.length / 3; ot += g.I.length / 3;
  }
  const all = new THREE.BufferGeometry();
  all.setAttribute('position', new THREE.BufferAttribute(SP, 3));
  all.setIndex(new THREE.BufferAttribute(SI.slice(), 1));
  all.boundsTree = new MeshBVH(all);
  const allMesh = new THREE.Mesh(all, new THREE.MeshBasicMaterial({ side: THREE.DoubleSide }));

  // ---- outer faces: a point 1 mm off the face along its normal sees out
  const dirs = sphereDirs(26), rc = new THREE.Raycaster();
  rc.firstHitOnly = true;
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), n = new THREE.Vector3(), q = new THREE.Vector3();
  const outer = [];
  const faceN = new Float32Array(nt * 3);
  for (let t = 0; t < nt; t++) {
    const i0 = SI[t * 3], i1 = SI[t * 3 + 1], i2 = SI[t * 3 + 2];
    a.fromArray(SP, i0 * 3); b.fromArray(SP, i1 * 3); c.fromArray(SP, i2 * 3);
    n.set(SN[i0 * 3] + SN[i1 * 3] + SN[i2 * 3], SN[i0 * 3 + 1] + SN[i1 * 3 + 1] + SN[i2 * 3 + 1], SN[i0 * 3 + 2] + SN[i1 * 3 + 2] + SN[i2 * 3 + 2]);
    if (n.lengthSq() < 1e-12) continue;
    n.normalize();
    q.copy(a).add(b).add(c).multiplyScalar(1 / 3).addScaledVector(n, 0.001);
    // several escapes, not one: from inside the head a ray or two can leave through an eye or
    // the mouth; a missed outer face in a deep fold only hands its vertices to its neighbours
    let escapes = 0;
    for (const d of dirs) {
      if (d.dot(n) < -0.2) continue;                // back through the face itself
      rc.set(q, d); rc.far = 3;
      if (!rc.intersectObject(allMesh, false).length && ++escapes >= MIN_ESCAPES) break;
    }
    if (escapes >= MIN_ESCAPES) { outer.push(i0, i1, i2); faceN.set([n.x, n.y, n.z], (outer.length / 3 - 1) * 3); }
  }
  const OI = new Uint32Array(outer), ON = faceN.slice(0, outer.length);
  const og = new THREE.BufferGeometry();
  og.setAttribute('position', new THREE.BufferAttribute(SP, 3));
  og.setIndex(new THREE.BufferAttribute(OI, 1));
  // indirect: face indices returned are the original outer-face indices (ON is indexed by them)
  const obvh = new MeshBVH(og, { indirect: true });
  log(`skin: ${nt} faces, ${OI.length / 3} outer (${((Date.now() - t0) / 1000).toFixed(0)} s)`);

  // ---- depth of every candidate vertex under the outer skin
  const target = {}, v = new THREE.Vector3();
  const candidates = parts.filter((p) => !isSkinSurface(p) && p.layer !== 'skin' && !EXEMPT_STYLE.has(p.style) && p.system !== 'sensory' && !skip(p));
  /** depth (m, > 0 under the skin) and outward normal at the closest outer skin point, or null */
  let deepHead = false;
  const depthAt = (x, y, z, out) => {
    if (z > chin && (headSkip || deepHead)) return null;
    v.set(x, y, z);
    const hit = obvh.closestPointToPoint(v, target, 0, 0.05);
    if (!hit) return null;
    const f = hit.faceIndex * 3;
    out.set(ON[f], ON[f + 1], ON[f + 2]);
    const d = -(x - hit.point.x) * out.x - (y - hit.point.y) * out.y - (z - hit.point.z) * out.z;
    // more than 12 mm "outside" is not a structure poking out but a wrong nearest face: where
    // the thighs or an arm and the flank touch, or across a gap in the source shell
    return d < -0.012 ? null : d;
  };
  const measure = () => {
    const per = new Map(), headOut = new Map();
    let shallow = 0, outside = 0, worst = 0;
    const nn = new THREE.Vector3();
    for (const p of candidates) {
      const P = geo.get(p.key).P;
      deepHead = DEEP_HEAD.test(p.name);
      let s = 0, o = 0;
      for (let i = 0; i < P.length; i += 3) {
        const d = depthAt(P[i], P[i + 1], P[i + 2], nn);
        if (d == null) continue;
        if (d < margin - 0.0005) s++;
        if (d < 0) { o++; worst = Math.min(worst, d); }
        if (process.env.CONTAIN_DEBUG && d < 0 && P[i + 2] > chin) headOut.set(p.name, (headOut.get(p.name) ?? 0) + 1);
      }
      if (o) per.set(p.name, o);
      shallow += s; outside += o;
    }
    if (process.env.CONTAIN_DEBUG) log('head: ' + [...headOut.entries()].sort((x, y) => y[1] - x[1]).map(([k, x]) => `${k} ${x}`).join(', '));
    const top = [...per.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12);
    return { shallow, outside, worstMm: +(worst * 1000).toFixed(1), parts: per.size, top };
  };
  const before = measure();
  log(`before: ${before.outside} vertices outside the skin in ${before.parts} parts (worst ${before.worstMm} mm), ${before.shallow} shallower than ${margin * 1000} mm`);
  log(`  most: ${before.top.map(([k, x]) => `${k} ${x}`).join(', ')}`);

  // ---- pushes, spread as a smooth field
  const nn = new THREE.Vector3();
  const pushes = [];
  for (const p of candidates) {
    const P = geo.get(p.key).P;
    deepHead = DEEP_HEAD.test(p.name);
    for (let i = 0; i < P.length; i += 3) {
      const d = depthAt(P[i], P[i + 1], P[i + 2], nn);
      if (d == null || d >= margin) continue;
      const k = margin - d;
      pushes.push(P[i], P[i + 1], P[i + 2], -nn.x * k, -nn.y * k, -nn.z * k);
    }
  }
  const cell = 0.02, grid = new Map(), key = (x, y, z) => `${Math.floor(x / cell)},${Math.floor(y / cell)},${Math.floor(z / cell)}`;
  for (let i = 0; i < pushes.length; i += 6) { const k = key(pushes[i], pushes[i + 1], pushes[i + 2]); if (!grid.has(k)) grid.set(k, []); grid.get(k).push(i); }
  const s2 = 0.01 * 0.01;
  let moved = 0;
  for (const p of candidates) {
    const P = geo.get(p.key).P;
    for (let i = 0; i < P.length; i += 3) {
      const x = P[i], y = P[i + 1], z = P[i + 2];
      const cx = Math.floor(x / cell), cy = Math.floor(y / cell), cz = Math.floor(z / cell);
      let sw = 0, dx = 0, dy = 0, dz = 0;
      for (let i1 = -1; i1 <= 1; i1++) for (let i2 = -1; i2 <= 1; i2++) for (let i3 = -1; i3 <= 1; i3++) {
        const list = grid.get(`${cx + i1},${cy + i2},${cz + i3}`);
        if (!list) continue;
        for (const j of list) {
          const ex = x - pushes[j], ey = y - pushes[j + 1], ez = z - pushes[j + 2];
          const w = Math.exp(-(ex * ex + ey * ey + ez * ez) / s2);
          if (w < 1e-3) continue;
          sw += w; dx += w * pushes[j + 3]; dy += w * pushes[j + 4]; dz += w * pushes[j + 5];
        }
      }
      if (!sw) continue;
      const dd = Math.max(1, sw);
      P[i] = x + dx / dd; P[i + 1] = y + dy / dd; P[i + 2] = z + dz / dd;
      moved++;
    }
  }
  // what the field left too shallow goes exactly to the margin (two rounds: a push can bring a
  // vertex near another stretch of skin)
  let exact = 0;
  for (let round = 0; round < 2; round++) {
    for (const p of candidates) {
      const P = geo.get(p.key).P;
      deepHead = DEEP_HEAD.test(p.name);
      for (let i = 0; i < P.length; i += 3) {
        const d = depthAt(P[i], P[i + 1], P[i + 2], nn);
        if (d == null || d >= margin - 0.0004) continue;
        const k = margin - d;
        P[i] -= nn.x * k; P[i + 1] -= nn.y * k; P[i + 2] -= nn.z * k;
        exact++;
      }
    }
  }
  const after = measure();
  log(`pushed: ${pushes.length / 6} too shallow, ${moved} moved by the field, ${exact} placed exactly (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  log(`after: ${after.outside} vertices outside the skin (worst ${after.worstMm} mm), ${after.shallow} shallower than ${margin * 1000} mm`);
  return { outerFaces: OI.length / 3, skinFaces: nt, before, after };
}
