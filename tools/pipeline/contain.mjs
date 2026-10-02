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
const PARITY_DIRS = [[1, 0.13, 0.07], [-1, 0.11, -0.05], [0.09, 1, 0.12], [-0.07, -1, 0.1], [0.1, -0.08, 1]].map(([x, y, z]) => new THREE.Vector3(x, y, z).normalize());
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
    // several escapes, not one: from inside the head a ray or two can leave through an eye or
    // the mouth; a missed outer face in a deep fold only hands its vertices to its neighbours.
    // Both sides are tried: the source normals point outward on most of the skin but inward on
    // some stretches (the male feet), so the side that sees out is the outward one.
    const centre = a.clone().add(b).add(c).multiplyScalar(1 / 3);
    const sees = (sign) => {
      q.copy(centre).addScaledVector(n, 0.001 * sign);
      let e = 0;
      for (const d of dirs) {
        if (d.dot(n) * sign < -0.2) continue;        // back through the face itself
        rc.set(q, d); rc.far = 3;
        if (!rc.intersectObject(allMesh, false).length && ++e >= MIN_ESCAPES) break;
      }
      return e;
    };
    let escapes = sees(1);
    if (escapes < MIN_ESCAPES && sees(-1) >= MIN_ESCAPES) { n.negate(); escapes = MIN_ESCAPES; }
    if (escapes >= MIN_ESCAPES) { outer.push(i0, i1, i2); faceN.set([n.x, n.y, n.z], (outer.length / 3 - 1) * 3); }
  }
  const OI = new Uint32Array(outer), ON = faceN.slice(0, outer.length);
  const og = new THREE.BufferGeometry();
  og.setAttribute('position', new THREE.BufferAttribute(SP, 3));
  og.setIndex(new THREE.BufferAttribute(OI, 1));
  // indirect: face indices returned are the original outer-face indices (ON is indexed by them)
  const obvh = new MeshBVH(og, { indirect: true });
  if (process.env.CONTAIN_DEBUG) { let lo = 0, loOut = 0; for (let t = 0; t < nt; t++) if ((SP[SI[t * 3] * 3 + 2] + SP[SI[t * 3 + 1] * 3 + 2] + SP[SI[t * 3 + 2] * 3 + 2]) / 3 < 0.1) lo++; for (let t = 0; t < OI.length / 3; t++) if (SP[OI[t * 3] * 3 + 2] < 0.1) loOut++; log(`feet (z < 0.1): ${lo} faces, ${loOut} outer`); }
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
  const exactPass = () => {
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
  };
  exactPass(); exactPass();
  // triangles: all their corners lie 3 mm under, but a long triangle can still cut through a
  // concave stretch of skin (the armpit): where a triangle's centre or an edge's midpoint is
  // above the margin's half, its corners go deeper by what is missing (three rounds)
  let triPushed = 0;
  const tn = new THREE.Vector3(), bestN = new THREE.Vector3();
  for (let round = 0; round < 3; round++) {
    for (const p of candidates) {
      const g = geo.get(p.key), P = g.P, I = g.I;
      deepHead = DEEP_HEAD.test(p.name);
      // only triangles with a corner within 2 cm of the skin can reach it
      const near = new Uint8Array(P.length / 3);
      for (let i = 0; i < P.length; i += 3) { const d = depthAt(P[i], P[i + 1], P[i + 2], tn); near[i / 3] = d != null && d < 0.02 ? 1 : 0; }
      for (let t = 0; t < I.length; t += 3) {
        if (!near[I[t]] && !near[I[t + 1]] && !near[I[t + 2]]) continue;
        const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3;
        let worst = Infinity;
        for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
          const d = depthAt(P[A] * wa + P[B] * wb + P[C] * wc, P[A + 1] * wa + P[B + 1] * wb + P[C + 1] * wc, P[A + 2] * wa + P[B + 2] * wb + P[C + 2] * wc, tn);
          if (d != null && d < worst) { worst = d; bestN.copy(tn); }
        }
        if (worst >= margin / 2) continue;
        const k = margin - worst;
        for (const X of [A, B, C]) { P[X] -= bestN.x * k; P[X + 1] -= bestN.y * k; P[X + 2] -= bestN.z * k; }
        triPushed++;
      }
    }
  }
  // a corner pushed for a triangle can come near another stretch of skin (the armpit): the
  // vertex pass once more
  exactPass(); exactPass();
  log(`triangles pushed under (their middles crossed the skin): ${triPushed}`);
  const after = measure();
  log(`pushed: ${pushes.length / 6} too shallow, ${moved} moved by the field, ${exact} placed exactly (${((Date.now() - t0) / 1000).toFixed(0)} s)`);
  log(`after: ${after.outside} vertices outside the skin (worst ${after.worstMm} mm), ${after.shallow} shallower than ${margin * 1000} mm`);
  // triangles: their vertices are all ≥ 3 mm under, but a long triangle can still cross the skin
  if (process.env.CONTAIN_DEBUG) {
    const tri = new Map(); let tot = 0, nn2 = new THREE.Vector3();
    for (const p of candidates) {
      const g = geo.get(p.key), P = g.P, I = g.I;
      deepHead = DEEP_HEAD.test(p.name);
      for (let t = 0; t < I.length; t += 3) {
        const A = I[t] * 3, B = I[t + 1] * 3, C = I[t + 2] * 3;
        for (const [wa, wb, wc] of [[1 / 3, 1 / 3, 1 / 3], [0.5, 0.5, 0], [0, 0.5, 0.5], [0.5, 0, 0.5]]) {
          const d = depthAt(P[A] * wa + P[B] * wb + P[C] * wc, P[A + 1] * wa + P[B + 1] * wb + P[C + 1] * wc, P[A + 2] * wa + P[B + 2] * wb + P[C + 2] * wc, nn2);
          if (d != null && d < 0) { tot++; tri.set(p.name, (tri.get(p.name) ?? 0) + 1); break; }
        }
      }
    }
    log(`triangles crossing the skin: ${tot} in ${tri.size} parts: ${[...tri.entries()].sort((x, y) => y[1] - x[1]).slice(0, 12).map(([k, x]) => `${k} ${x}`).join(', ')}`);
  }
  // strays: vertices far outside the body (more than 5 cm from the nearest outer skin), which
  // the pass above does not touch (it trusts only 12 mm); a warp gone wrong shows up here
  const strays = new Map();
  for (const p of parts) {
    if (isSkinSurface(p) || p.layer === 'skin' || EXEMPT_STYLE.has(p.style) || p.system === 'sensory') continue;
    const P = geo.get(p.key).P;
    for (let i = 0; i < P.length; i += 3) {
      if (P[i + 2] > chin) continue;
      v.set(P[i], P[i + 1], P[i + 2]);
      // (the third argument of closestPointToPoint is an early-out distance, not a minimum)
      const hit = obvh.closestPointToPoint(v, target);
      if (!hit || hit.distance < 0.05) continue;
      // inside or out by ray parity through all the skin (a shell's two surfaces, < 6 mm apart,
      // count once), the majority of five directions
      let odd = 0;
      for (const d of PARITY_DIRS) {
        rc.set(v, d); rc.far = 3; rc.firstHitOnly = false;
        const ds = rc.intersectObject(allMesh, false).map((h) => h.distance).sort((a, b) => a - b);
        let n = 0, last = -1;
        for (const x of ds) { if (last < 0 || x - last > 0.006) n++; last = x; }
        if (n % 2) odd++;
      }
      rc.firstHitOnly = true;
      if (odd < 3) strays.set(p.name, (strays.get(p.name) ?? 0) + 1);
    }
  }
  const nStray = [...strays.values()].reduce((a, b) => a + b, 0);
  log(`strays (> 5 cm outside the body): ${nStray}${nStray ? ' in ' + [...strays.entries()].slice(0, 10).map(([k, x]) => `${k} ${x}`).join(', ') : ''}`);
  return { outerFaces: OI.length / 3, skinFaces: nt, before, after, strays: nStray };
}
