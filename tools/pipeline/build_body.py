#!/usr/bin/env python3
"""
Male body asset build (BodyParts3D 3.0 STL → intermediate GLBs + manifest).

Source: the BodyParts3D 3.0 STL mirror (tools/pipeline/fetch_bodyparts3d.mjs). BodyParts3D 4.x
is not reachable from the build environment (dbarchive and Zenodo are blocked) and the 4.0
export in JFFTokki/female-atlas has no whole liver; 3.0 has every part the engine models.

    python3 tools/pipeline/build_body.py --bp3d tools/pipeline/raw/stl --out tools/pipeline/.cache/male
    node tools/pipeline/compress.mjs tools/pipeline/.cache/male public/models/male

Only what the ultrasound engine models is loaded: skin, torso and pelvic skeleton, liver,
spleen, kidneys, bladder, prostate and seminal vesicles, stomach and bowel, pancreas, aorta,
IVC, diaphragm, psoas. Arm bones are read only to find the shoulder, elbow and wrist joints
for posing the skin.

Coordinates
  BodyParts3D: millimetres, +X patient-left, -Y anterior, +Z superior (standing, feet at z≈0).
  Output ("body RAS"): metres, +X patient-RIGHT, +Y anterior, +Z superior — the BodyParts3D
  frame turned 180° about Z (a proper rotation, no mirroring). The app places the whole body
  on the bed with one transform; the engine alignment (phase 3) is another.

Pose ("mummy position", Yoseph 1 Oct 2026): the skin's arms are bent so they lie crossed over
the chest, clear of both flank windows. Linear blend skinning with smoothed weights: torso
(fixed), upper arm (about the shoulder) and forearm + hand (about the elbow).
"""
from __future__ import annotations

import argparse
import json
from pathlib import Path

import numpy as np
import trimesh
import fast_simplification as fs
from scipy.sparse import coo_matrix
from scipy.sparse.csgraph import connected_components

# ---------------------------------------------------------------------------
# What to build. key: (FMA id, display name, group, system, triangle budget)
# groups: skin (loaded with the bed), skeleton, abdomen, pelvis (loaded on region entry)
# ---------------------------------------------------------------------------
PARTS: dict[str, tuple[str, str, str, str, int]] = {
    "skin": ("7163", "Skin", "skin", "integumentary", 140_000),
    "liver": ("7197", "Liver", "abdomen", "digestive", 9000),
    "spleen": ("7196", "Spleen", "abdomen", "lymphatic", 3000),
    "kidney-right": ("7204", "Right kidney", "abdomen", "urinary", 5000),
    "kidney-left": ("7205", "Left kidney", "abdomen", "urinary", 5000),
    "stomach": ("7148", "Stomach", "abdomen", "digestive", 5000),
    "duodenum": ("7206", "Duodenum", "abdomen", "digestive", 3000),
    "jejunum": ("7207", "Jejunum", "abdomen", "digestive", 8000),
    "ileum": ("7208", "Ileum", "abdomen", "digestive", 8000),
    "colon": ("14543nsn", "Colon", "abdomen", "digestive", 9000),
    "pancreas": ("7198nsn", "Pancreas", "abdomen", "digestive", 3000),
    "aorta": ("3784", "Descending aorta", "abdomen", "arterial", 3000),
    "ivc": ("10951", "Inferior vena cava", "abdomen", "venous", 2000),
    "diaphragm": ("13295", "Diaphragm", "abdomen", "muscular", 8000),
    "psoas-right": ("22342", "Right psoas major", "abdomen", "muscular", 3000),
    "psoas-left": ("22343", "Left psoas major", "abdomen", "muscular", 3000),
    "bladder": ("15900", "Urinary bladder", "pelvis", "urinary", 3000),
    "prostate": ("9600", "Prostate", "pelvis", "reproductive", 1500),
    "seminal-vesicle-right": ("19387", "Right seminal vesicle", "pelvis", "reproductive", 1000),
    "seminal-vesicle-left": ("19388", "Left seminal vesicle", "pelvis", "reproductive", 1000),
    "rectum": ("14544", "Rectum", "pelvis", "digestive", 3000),
    "sacrum": ("16202", "Sacrum", "skeleton", "skeletal", 5000),
    "hip-right": ("16586", "Right hip bone", "skeleton", "skeletal", 6000),
    "hip-left": ("16587", "Left hip bone", "skeleton", "skeletal", 6000),
    "manubrium": ("7486", "Manubrium", "skeleton", "skeletal", 1500),
    "sternum": ("7487", "Body of sternum", "skeleton", "skeletal", 2000),
    "xiphoid": ("7488", "Xiphoid process", "skeleton", "skeletal", 600),
}
ORD = ["first", "second", "third", "fourth", "fifth", "sixth", "seventh", "eighth", "ninth", "tenth", "eleventh", "twelfth"]
RIB_R = ["7857", "7882", "7909", "7957", "8066", "8175", "8229", "8283", "8364", "8445", "8531", "8533"]
RIB_L = ["7987", "8012", "8039", "8148", "8093", "8202", "8256", "8310", "8391", "8472", "8532", "8534"]
CC_R = ["7875", "7886", "7913", "7976", "8070", "8194", "8248"]
CC_L = ["8005", "8031", "8058", "8167", "8112", "8221", "8275"]
for i in range(12):
    PARTS[f"rib-{i + 1}-right"] = (RIB_R[i], f"Right {ORD[i]} rib", "skeleton", "skeletal", 2000)
    PARTS[f"rib-{i + 1}-left"] = (RIB_L[i], f"Left {ORD[i]} rib", "skeleton", "skeletal", 2000)
for i in range(7):
    PARTS[f"costal-{i + 1}-right"] = (CC_R[i], f"Right {ORD[i]} costal cartilage", "skeleton", "skeletal", 800)
    PARTS[f"costal-{i + 1}-left"] = (CC_L[i], f"Left {ORD[i]} costal cartilage", "skeleton", "skeletal", 800)
VERT = [("T1", "9165"), ("T2", "9187"), ("T3", "9209"), ("T4", "9248"), ("T5", "9922"), ("T6", "9945"), ("T7", "9968"),
        ("T8", "9991"), ("T9", "10014"), ("T10", "10037"), ("T11", "10059"), ("T12", "10081"),
        ("L1", "13072"), ("L2", "13073"), ("L3", "13074"), ("L4", "13075"), ("L5", "13076")]
for name, fma in VERT:
    kind = "thoracic" if name[0] == "T" else "lumbar"
    PARTS[f"vertebra-{name}"] = (fma, f"{name} ({kind} vertebra)", "skeleton", "skeletal", 2500)

# region → groups loaded on entry, and the parts the region's "Isolate" keeps
REGIONS = {
    "right-flank": {"groups": ["skeleton", "abdomen"],
                    "isolate": ["liver", "kidney-right", "psoas-right", "diaphragm", "ivc", "aorta", "colon", "duodenum"]
                    + [f"rib-{i}-right" for i in range(8, 13)] + [f"vertebra-{v}" for v in ("T11", "T12", "L1", "L2", "L3")]},
    "left-flank": {"groups": ["skeleton", "abdomen"],
                   "isolate": ["spleen", "kidney-left", "psoas-left", "diaphragm", "aorta", "stomach", "colon", "pancreas"]
                   + [f"rib-{i}-left" for i in range(8, 13)] + [f"vertebra-{v}" for v in ("T11", "T12", "L1", "L2", "L3")]},
    "suprapubic": {"groups": ["skeleton", "abdomen", "pelvis"],
                   "isolate": ["bladder", "prostate", "seminal-vesicle-right", "seminal-vesicle-left", "rectum",
                               "sacrum", "hip-right", "hip-left", "ileum"]},
}

ARM_BONES = {"right": ("23130", "23464", "23467"), "left": ("23131", "23465", "23468")}  # humerus, radius, ulna


def load_stl(folder: Path, fma: str) -> trimesh.Trimesh:
    m = trimesh.load(folder / f"FMA{fma}.stl", force="mesh")
    m.merge_vertices()
    m.remove_unreferenced_vertices()
    return m


def decimate(m: trimesh.Trimesh, budget: int) -> trimesh.Trimesh:
    if len(m.faces) <= budget:
        return m
    v, f = fs.simplify(m.vertices.astype(np.float32), m.faces.astype(np.int32), target_reduction=1 - budget / len(m.faces))
    out = trimesh.Trimesh(v.astype(np.float64), f, process=True)
    out.remove_unreferenced_vertices()
    return out


# ---------------------------------------------------------------------------
# Posing the skin
# ---------------------------------------------------------------------------
def smoothstep(e0, e1, x):
    t = np.clip((x - e0) / (e1 - e0), 0, 1)
    return t * t * (3 - 2 * t)


def joints(folder: Path, side: str):
    hu, ra, ul = (load_stl(folder, f).vertices for f in ARM_BONES[side])
    shoulder = hu[hu[:, 2] > hu[:, 2].max() - 15].mean(0)
    elbow = (hu[hu[:, 2] < hu[:, 2].min() + 15].mean(0) + ul[ul[:, 2] > ul[:, 2].max() - 15].mean(0)) / 2
    wrist = (ra[ra[:, 2] < ra[:, 2].min() + 12].mean(0) + ul[ul[:, 2] < ul[:, 2].min() + 12].mean(0)) / 2
    return shoulder, elbow, wrist


def rot_between(a, b):
    """Smallest rotation taking unit vector a to unit vector b (3×3)."""
    a = a / np.linalg.norm(a); b = b / np.linalg.norm(b)
    v = np.cross(a, b); c = float(np.dot(a, b))
    if np.linalg.norm(v) < 1e-9:
        return np.eye(3)
    k = np.array([[0, -v[2], v[1]], [v[2], 0, -v[0]], [-v[1], v[0], 0]])
    return np.eye(3) + k + k @ k * (1 / (1 + c))


def axis_angle(k, th):
    k = np.asarray(k, float) / np.linalg.norm(k)
    K = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(th) * K + (1 - np.cos(th)) * K @ K


def seg_param(p, a, b):
    ab = b - a
    t = ((p - a) @ ab) / (ab @ ab)
    return t, np.linalg.norm(p - (a + np.clip(t, 0, 1)[:, None] * ab), axis=1)


def laplacian_smooth(values, mesh, iters):
    """Average each vertex's value with its neighbours (weights only, never positions)."""
    n = len(mesh.vertices)
    e = mesh.edges_unique
    deg = np.bincount(e.ravel(), minlength=n).astype(float)
    deg[deg == 0] = 1
    for _ in range(iters):
        acc = np.zeros_like(values)
        np.add.at(acc, e[:, 0], values[e[:, 1]])
        np.add.at(acc, e[:, 1], values[e[:, 0]])
        values = 0.5 * values + 0.5 * acc / deg[:, None] if values.ndim == 2 else 0.5 * values + 0.5 * acc / deg
    return values


def pose_mummy(skin: trimesh.Trimesh, folder: Path, report: dict) -> trimesh.Trimesh:
    """Bend both arms so the forearms lie crossed over the chest (BodyParts3D frame, mm)."""
    V = skin.vertices.copy()
    out = V.copy()
    zsorted = V[:, 2]
    # anterior chest surface (most negative y) near the midline, for placing the forearms
    chest = V[(np.abs(V[:, 0]) < 110) & (zsorted > 1080) & (zsorted < 1260)]
    chest_y = chest[:, 1].min()
    sides = {"right": -1.0, "left": 1.0}
    weights = {}
    for side, sx in sides.items():
        S, E, W = joints(folder, side)
        mask_side = (V[:, 0] * sx) > 0
        # the hand extends beyond the wrist along the forearm
        T = W + (W - E) / np.linalg.norm(W - E) * 200.0
        tU, dU = seg_param(V, S, E)
        tF, dF = seg_param(V, E, T)
        # arm membership: below the armpit the arm is separated from the trunk (and, lower
        # down, from the hip and thigh) by an air gap. For every 5 mm band of height the gap is
        # found as the widest empty interval of |x| between the trunk and the arm; bands where
        # the arm touches (the armpit, the hand on the thigh) take the gap of their neighbours.
        # A distance test alone fails here: the hips are wider than the chest.
        ax = np.abs(V[:, 0])
        near = mask_side & (np.minimum(dU, dF) < 110)
        zs = np.arange(np.floor(V[:, 2].min()), S[2] + 5, 5.0)
        gap = np.full(len(zs), np.nan)
        for i, z in enumerate(zs):
            band = mask_side & (np.abs(V[:, 2] - z) < 4) & (ax > 90)
            arm_x = ax[band & near & (np.minimum(dU, dF) < 45)]
            if len(arm_x) < 3:
                continue
            xs = np.sort(ax[band])
            inner = arm_x.min()
            xs_in = xs[xs <= inner + 1]
            if len(xs_in) < 2:
                continue
            d = np.diff(xs_in)
            k = int(np.argmax(d))
            if d[k] > 5:
                gap[i] = (xs_in[k] + xs_in[k + 1]) / 2
        ok = ~np.isnan(gap)
        gap = np.interp(zs, zs[ok], gap[ok])
        gap_v = np.interp(V[:, 2], zs, gap)
        armpit_z = S[2] - 0.45 * (S[2] - E[2])
        below = V[:, 2] < armpit_z
        lateral = smoothstep(gap_v - 3, gap_v + 3, ax)
        # inner arm skin faces the trunk across a narrow gap, so also accept skin close to the bone axis
        close = np.minimum(dU, dF) < 42
        cand = near & below & ((lateral > 0.5) | close)
        # keep only the candidates connected to the wrist: trunk-wall vertices that pass the
        # gap test next to the armpit (where the gap is interpolated) form separate islands
        e = skin.edges_unique
        e = e[cand[e[:, 0]] & cand[e[:, 1]]]
        n = len(V)
        g = coo_matrix((np.ones(len(e)), (e[:, 0], e[:, 1])), shape=(n, n))
        _, lab = connected_components(g, directed=False)
        # arm pieces hug the bone axis (mean distance ~20-40 mm); trunk islands lie further out.
        # (The decimated arm can itself come apart along a seam, so keep every arm-like piece.)
        dd = np.minimum(dU, dF)
        arm = np.zeros(n, bool)
        for l in np.unique(lab[cand]):
            sel = cand & (lab == l)
            if sel.sum() >= 20 and dd[sel].mean() < 45:
                arm |= sel
        report.setdefault("islandsDropped", {})[side] = int(cand.sum() - arm.sum())
        # the shoulder: weight ramps up along the humerus, lateral to the trunk only
        halfw = np.abs(S[0]) - 18.0
        lat_sh = smoothstep(halfw - 12, halfw + 6, ax)
        junction = near & ~below & (tU > -0.15) & (dU < 120)
        along = smoothstep(0.0, 0.45, tU)
        m = np.where(arm, 1.0, 0.0)
        m = np.maximum(m, np.where(junction, np.maximum(lat_sh, smoothstep(58, 44, dU)) * along, 0.0))
        f = np.where(arm, smoothstep(0.88, 1.06, tU), 0.0)
        # the hand bends at the wrist so it rests toward the opposite shoulder instead of pointing away
        tw = np.linalg.norm(W - E) / np.linalg.norm(T - E)
        h = np.where(arm, smoothstep(tw - 0.03, tw + 0.07, tF), 0.0) * f
        weights[side] = (m, f, h, S, E, W, T, below, arm)
    # smooth the weights over the surface so the bends have no seams
    for side in sides:
        m, f, h, S, E, W, T, below, arm = weights[side]
        mf = laplacian_smooth(np.stack([m, f, h], 1), skin, 12)
        # below the armpit the arm is a separate piece: keep it rigid and the trunk untouched
        # (smoothing would bleed part of the arm's motion into the trunk wall it lay against)
        ms = np.clip(mf[:, 0], 0, 1)
        deep = arm & (V[:, 2] < S[2] - 0.45 * (S[2] - E[2]) - 45)      # well below the armpit
        m2 = np.where(below & ~arm, 0.0, np.where(deep, 1.0, ms))
        weights[side] = (m2, np.clip(mf[:, 1], 0, 1), np.clip(mf[:, 2], 0, 1), S, E, W, T)

    for side, sx in sides.items():
        m, f, h, S, E, W, T = weights[side]
        lu = np.linalg.norm(E - S)
        # upper arm: forward (flexion ~40°) and a little inward, elbow in front of the lower chest
        dU1 = np.array([-sx * 0.05, -0.62, -0.78]); dU1 /= np.linalg.norm(dU1)
        RU = rot_between(E - S, dU1)
        E1 = S + dU1 * lu
        # forearm: across the chest toward the opposite shoulder; the left forearm lies on top
        lift = 0.0 if side == "right" else 1.0
        target = np.array([-sx * 40.0, chest_y - 40 - 36 * lift, 1120.0 + 40 * lift])
        dF1 = target - E1; dF1 /= np.linalg.norm(dF1)
        RF = rot_between(RU @ (W - E), dF1)
        pU = (V - S) @ RU.T + S
        pF = ((V - E) @ RU.T) @ RF.T + E1
        W1 = E1 + dF1 * np.linalg.norm(W - E)
        k = np.cross(dF1, [0.0, 1.0, 0.0]); k /= np.linalg.norm(k)      # +y is posterior: bend toward the body
        RH = axis_angle(k, np.radians(55))
        pH = (pF - W1) @ RH.T + W1
        posed = (1 - f)[:, None] * pU + f[:, None] * ((1 - h)[:, None] * pF + h[:, None] * pH)
        out = out + m[:, None] * (posed - V)
        report[side] = {"shoulder": S.round(1).tolist(), "elbow": E.round(1).tolist(), "wrist": W.round(1).tolist(),
                        "elbowPosed": E1.round(1).tolist(), "verticesMoved": int((m > 0.01).sum())}
    report["chestY"] = float(chest_y)
    # The trunk wall the hanging arms used to cover (armpit and lateral chest) carries folded,
    # creased triangles in the source mesh. Now that it is in view, iron it: Laplacian smoothing
    # of positions, feathered in from the edge of that patch, never touching the moved arm.
    e = skin.edges_unique
    n = len(V)
    deg = np.bincount(e.ravel(), minlength=n).astype(float); deg[deg == 0] = 1
    wsm = np.zeros(n)
    for side, sx in sides.items():
        m, f, h, S, E, W, T = weights[side]
        tU, dU = seg_param(V, S, E)
        dU = np.minimum(dU, seg_param(V, E, T)[1])
        zone = ((V[:, 0] * sx) > 0) & (m < 0.05) & (dU < 95) & (V[:, 2] > E[2] - 160) & (V[:, 2] < S[2] - 25)
        feather = smoothstep(95, 60, dU) * smoothstep(E[2] - 160, E[2] - 100, V[:, 2]) * smoothstep(S[2] - 25, S[2] - 70, V[:, 2])
        wsm = np.maximum(wsm, np.where(zone, feather, 0.0))
    for _ in range(80):
        acc = np.zeros_like(out)
        np.add.at(acc, e[:, 0], out[e[:, 1]])
        np.add.at(acc, e[:, 1], out[e[:, 0]])
        out = out + (0.6 * wsm)[:, None] * (acc / deg[:, None] - out)
    report["ironed"] = int((wsm > 0.01).sum())
    posed = skin.copy()
    posed.vertices = out
    return posed


def region_anchors(skin_bp: trimesh.Trimesh, parts_bp: dict[str, trimesh.Trimesh]) -> dict:
    """Hotspot points on the posed skin, BodyParts3D frame (mm), before the RAS turn.
    Right flank: mid-axillary line (engine window ruq, phi0 -90°) at the right kidney's height.
    Left flank: posterior axillary line (luq, phi0 115°) at the left kidney's height.
    Suprapubic: anterior midline 30 mm above the top of the pubic symphysis (pelvis window)."""
    def trunk_axis(z):
        v = skin_bp.vertices
        band = v[(np.abs(v[:, 2] - z) < 8) & (np.abs(v[:, 0]) < 120)]
        return np.array([0.0, band[:, 1].mean(), z])

    def cast(origin, direction):
        d = direction / np.linalg.norm(direction)
        locs, _, tri = skin_bp.ray.intersects_location([origin], [d])
        if not len(locs):
            raise RuntimeError(f"no skin hit from {origin} along {d}")
        k = int(np.argmax(((locs - origin) @ d)))          # outermost hit = the skin surface
        # the surface normal averaged over 30 mm (one face's normal is noisy on this mesh)
        near = np.linalg.norm(skin_bp.triangles_center - locs[k], axis=1) < 30
        n = (skin_bp.face_normals[near] * skin_bp.area_faces[near][:, None]).sum(0)
        return locs[k], n / np.linalg.norm(n)

    out = {}
    zr = parts_bp["kidney-right"].bounds.mean(0)[2]
    zl = parts_bp["kidney-left"].bounds.mean(0)[2]
    phi = np.radians(115)
    hips = np.vstack([parts_bp["hip-right"].vertices, parts_bp["hip-left"].vertices])
    sym_top = hips[np.abs(hips[:, 0]) < 25][:, 2].max()
    zp = sym_top + 30
    # BodyParts3D: +x patient left, -y anterior
    # BodyParts3D: +x patient left, -y anterior. "phi from the anterior midline toward the
    # left" is therefore (sin phi, -cos phi, 0): for 115° that is (0.906, +0.423) — posterolateral.
    dirs = {"right-flank": (zr, np.array([-1.0, 0, 0])),
            "left-flank": (zl, np.array([np.sin(phi), -np.cos(phi), 0])),
            "suprapubic": (zp, np.array([0, -1.0, 0]))}
    for key, (z, d) in dirs.items():
        p, n = cast(trunk_axis(z), d)
        out[key] = {"point": p, "normal": n}
    return out


# ---------------------------------------------------------------------------
def to_body_ras(m: trimesh.Trimesh) -> trimesh.Trimesh:
    """BodyParts3D mm (L, P, S) → body RAS metres (R, A, S): 180° about Z, /1000."""
    v = m.vertices.copy()
    v[:, 0] *= -1
    v[:, 1] *= -1
    out = trimesh.Trimesh(v / 1000.0, m.faces.copy(), process=False)
    out.fix_normals()
    return out


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--bp3d", required=True, type=Path)
    ap.add_argument("--out", required=True, type=Path)
    ap.add_argument("--skin-budget", type=int, default=None)
    a = ap.parse_args()
    a.out.mkdir(parents=True, exist_ok=True)
    groups: dict[str, trimesh.Scene] = {}
    manifest = {"sex": "male", "source": "BodyParts3D 3.0 (DBCLS), CC BY 4.0", "frame": "body RAS, metres: +X patient right, +Y anterior, +Z superior",
                "parts": [], "regions": REGIONS, "groups": {}, "pose": {}}
    bp_meshes: dict[str, trimesh.Trimesh] = {}
    for key, (fma, name, group, system, budget) in PARTS.items():
        m = load_stl(a.bp3d, fma)
        src = len(m.faces)
        if key == "skin":
            if a.skin_budget:
                budget = a.skin_budget
            # keep the one body surface (the source carries ~500 tiny loose shards), decimate
            # (posing works on the coarse mesh), then pose
            m = max(m.split(only_watertight=False), key=lambda c: len(c.faces))
            m = decimate(m, budget)
            m = pose_mummy(m, a.bp3d, manifest["pose"])
        else:
            m = decimate(m, budget)
        bp_meshes[key] = m
        r = to_body_ras(m)
        c = r.bounds.mean(0)
        groups.setdefault(group, trimesh.Scene()).add_geometry(r, node_name=key, geom_name=key)
        manifest["parts"].append({"key": key, "name": name, "fma": f"FMA{fma}", "group": group, "system": system,
                                  "triangles": int(len(r.faces)), "sourceTriangles": int(src),
                                  "centre": [round(float(x), 4) for x in c],
                                  "bounds": [[round(float(x), 4) for x in r.bounds[0]], [round(float(x), 4) for x in r.bounds[1]]],
                                  "derived": False})
        print(f"{key:24s} {src:8d} → {len(r.faces):6d} tris  [{group}]")
    anchors = region_anchors(bp_meshes["skin"], bp_meshes)
    manifest["anchors"] = {}
    for k, an in anchors.items():
        p = an["point"] * np.array([-1, -1, 1]) / 1000.0
        n = an["normal"] * np.array([-1, -1, 1])
        manifest["anchors"][k] = {"point": [round(float(x), 4) for x in p], "normal": [round(float(x), 4) for x in n / np.linalg.norm(n)]}
    print("anchors:", json.dumps(manifest["anchors"]))
    for g, scene in groups.items():
        path = a.out / f"{g}.glb"
        scene.export(path, include_normals=True)
        manifest["groups"][g] = f"{g}.glb"
        print(f"wrote {path} ({path.stat().st_size / 1e6:.1f} MB)")
    (a.out / "manifest.json").write_text(json.dumps(manifest, indent=1))
    print("pose:", json.dumps(manifest["pose"]))


if __name__ == "__main__":
    main()
