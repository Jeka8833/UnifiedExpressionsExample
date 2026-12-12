"""Decompose ARKit blendshapes into Unified Expressions using SciPy geodesic distances."""

from __future__ import annotations

import shutil
import sys
from collections import defaultdict
from dataclasses import dataclass
from pathlib import Path

import numpy as np
from scipy.sparse import csr_matrix
from scipy.sparse.csgraph import dijkstra

from blendshape_compiller.config import (
    DEFAULT_FACE_NEUTRAL,
    DEFAULT_MAX_FACES,
    DEFAULT_MAX_VERTS,
    DEFAULT_SPLIT_LAYOUT_VERTS,
)
from blendshape_compiller.face.mappings import ONE_TO_ONE_MAPPINGS
from blendshape_compiller.face.obj_io import ObjMesh, read_obj, read_obj_vertices, write_obj


@dataclass
class DecomposeConfig:
    input_dir: Path
    output_dir: Path
    neutral_file: str = DEFAULT_FACE_NEUTRAL
    max_verts: int | None = DEFAULT_MAX_VERTS
    max_faces: int | None = DEFAULT_MAX_FACES
    # Vertices [0:layout_verts] give the centre line and bounding box used for the split
    # borders; None = the whole cropped mesh.
    layout_verts: int | None = DEFAULT_SPLIT_LAYOUT_VERTS
    feather_x_ratio: float = 0.05
    mouth_feather_edges: float = 1.5
    feather_y_ratio: float = 0.015
    copy_unsplit: bool = True


def _smoothstep(edge0: float, edge1: float, x: np.ndarray | float) -> np.ndarray:
    arr = np.asarray(x, dtype=np.float64)
    if edge1 <= edge0:
        return np.where(arr >= edge0, 1.0, 0.0)
    t = np.clip((arr - edge0) / (edge1 - edge0), 0.0, 1.0)
    return t * t * (3.0 - 2.0 * t)


def _probe_centroid(
    neutral_verts: np.ndarray,
    folder: Path,
    probes: tuple[str, ...],
    max_verts: int | None = None,
) -> np.ndarray | None:
    expected = None if max_verts is not None else len(neutral_verts)
    for name in probes:
        p = folder / name
        if p.is_file():
            target = read_obj_vertices(p, expected=expected, max_verts=max_verts)
            disps = np.linalg.norm(target - neutral_verts, axis=1)
            max_d = float(disps.max())
            if max_d >= 1e-9:
                mask = disps >= 0.25 * max_d
                w = disps[mask]
                return (neutral_verts[mask] * w[:, None]).sum(axis=0) / w.sum()
    return None


def _geodesic_mouth_weights(
    mesh: ObjMesh,
    x_center: float,
    left_sign: float,
    y_hint: float,
    feather_edges: float,
    bbox_w: float,
    bbox_h: float,
) -> np.ndarray | None:
    verts = mesh.vertices
    n = len(verts)
    half_edges = {
        (face[k][0], face[(k + 1) % len(face)][0])
        for face in mesh.faces
        for k in range(len(face))
    }
    if not half_edges:
        return None

    he_arr = np.asarray(list(half_edges), dtype=np.intp)
    edge_lens = np.linalg.norm(verts[he_arr[:, 0]] - verts[he_arr[:, 1]], axis=1)
    graph = csr_matrix((edge_lens, (he_arr[:, 0], he_arr[:, 1])), shape=(n, n))

    next_map: dict[int, list[int]] = defaultdict(list)
    for a, b in half_edges:
        if (b, a) not in half_edges:
            next_map[a].append(b)

    loops: list[list[int]] = []
    for start in range(n):
        while next_map[start]:
            lp, curr = [start], next_map[start].pop()
            while curr != start and next_map[curr]:
                lp.append(curr)
                curr = next_map[curr].pop()
            if curr == start and len(lp) >= 6:
                loops.append(lp)

    candidates = []
    for lp in loops:
        pts = verts[lp]
        if (
            pts[:, 0].min() < x_center < pts[:, 0].max()
            and float(np.ptp(pts[:, 1])) < 0.45 * bbox_h
            and float(np.ptp(pts[:, 0])) < 0.75 * bbox_w
        ):
            candidates.append((abs(float(pts[:, 1].mean()) - y_hint), lp))

    if not candidates:
        return None

    lp = min(candidates, key=lambda x: x[0])[1]
    m = len(lp)
    sx = (verts[lp, 0] - x_center) * left_sign
    i_l, i_r = int(np.argmax(sx)), int(np.argmin(sx))
    if i_l == i_r:
        return None

    arc1 = [lp[(i_l + 1 + k) % m] for k in range((i_r - i_l - 1) % m)]
    arc2 = [lp[(i_r + 1 + k) % m] for k in range((i_l - i_r - 1) % m)]
    if not arc1 or not arc2:
        return None

    upper_rim, lower_rim = (
        (arc1, arc2) if verts[arc1, 1].mean() >= verts[arc2, 1].mean() else (arc2, arc1)
    )
    lp_arr = np.asarray(lp, dtype=np.intp)
    mean_edge = max(
        float(np.linalg.norm(verts[lp_arr] - verts[np.roll(lp_arr, -1)], axis=1).mean()),
        1e-6,
    )

    dist_u = dijkstra(graph, directed=False, indices=upper_rim, min_only=True)
    dist_l = dijkstra(graph, directed=False, indices=lower_rim, min_only=True)

    w_upper = np.full(n, 0.5)
    ok = np.isfinite(dist_u) & np.isfinite(dist_l)
    w_upper[ok] = _smoothstep(
        -feather_edges * mean_edge, feather_edges * mean_edge, dist_l[ok] - dist_u[ok]
    )
    w_upper[upper_rim] = 1.0
    w_upper[lower_rim] = 0.0
    return w_upper


def run(cfg: DecomposeConfig) -> Path:
    neutral_path = cfg.input_dir / cfg.neutral_file
    neutral = read_obj(neutral_path, max_verts=cfg.max_verts, max_faces=cfg.max_faces)
    verts = neutral.vertices
    n = len(verts)

    def _read_src(path: Path) -> np.ndarray:
        return read_obj_vertices(
            path,
            expected=None if cfg.max_verts is not None else n,
            max_verts=cfg.max_verts,
        )

    layout = verts[: n if cfg.layout_verts is None else min(cfg.layout_verts, n)]
    x_center = float(layout[:, 0].mean())
    bbox_w = max(float(np.ptp(layout[:, 0])), 1e-6)
    bbox_h = max(float(np.ptp(layout[:, 1])), 1e-6)
    y_min = float(layout[:, 1].min())

    c_l = _probe_centroid(
        verts,
        cfg.input_dir,
        ("mouthSmile_L.obj", "eyeBlink_L.obj", "browInnerUp_L.obj"),
        cfg.max_verts,
    )
    left_sign = 1.0 if (c_l is None or c_l[0] >= x_center) else -1.0
    c_u = _probe_centroid(
        verts, cfg.input_dir, ("mouthRollUpper.obj", "mouthUpperUp_L.obj"), cfg.max_verts
    )
    c_d = _probe_centroid(
        verts, cfg.input_dir, ("mouthRollLower.obj", "mouthLowerDown_L.obj"), cfg.max_verts
    )
    y_mouth = (
        0.5 * (c_u[1] + c_d[1])
        if (c_u is not None and c_d is not None)
        else y_min + 0.28 * bbox_h
    )

    feather_x = cfg.feather_x_ratio * bbox_w
    feather_y = cfg.feather_y_ratio * bbox_h
    w_upper = _geodesic_mouth_weights(
        neutral, x_center, left_sign, y_mouth, cfg.mouth_feather_edges, bbox_w, bbox_h
    )
    if w_upper is None:
        print("WARN: mouth hole contour not found, using y_mouth plane", file=sys.stderr)
        w_upper = _smoothstep(-feather_y, feather_y, verts[:, 1] - y_mouth)

    w_left = _smoothstep(-feather_x, feather_x, (verts[:, 0] - x_center) * left_sign)
    w_right, w_lower = 1.0 - w_left, 1.0 - w_upper

    cfg.output_dir.mkdir(parents=True, exist_ok=True)
    write_obj(
        cfg.output_dir / cfg.neutral_file,
        neutral,
        comment=f"ICT-FaceKit cropped neutral (vertices: {n}, faces: {len(neutral.faces)})",
    )
    for mtl in cfg.input_dir.glob("*.mtl"):
        shutil.copy2(mtl, cfg.output_dir / mtl.name)

    splits = [
        ("mouthFunnel", [
            ("LipFunnelUpperLeft", w_upper * w_left),
            ("LipFunnelUpperRight", w_upper * w_right),
            ("LipFunnelLowerLeft", w_lower * w_left),
            ("LipFunnelLowerRight", w_lower * w_right),
        ]),
        ("mouthPucker", [
            ("LipPuckerUpperLeft", w_upper * w_left),
            ("LipPuckerUpperRight", w_upper * w_right),
            ("LipPuckerLowerLeft", w_lower * w_left),
            ("LipPuckerLowerRight", w_lower * w_right),
        ]),
        ("mouthRollUpper", [("LipSuckUpperLeft", w_left), ("LipSuckUpperRight", w_right)]),
        ("mouthRollLower", [("LipSuckLowerLeft", w_left), ("LipSuckLowerRight", w_right)]),
        ("mouthLeft", [("MouthUpperLeft", w_upper), ("MouthLowerLeft", w_lower)]),
        ("mouthRight", [("MouthUpperRight", w_upper), ("MouthLowerRight", w_lower)]),
    ]

    for src_stem, named_weights in splits:
        src_path = cfg.input_dir / f"{src_stem}.obj"
        if not src_path.is_file():
            continue
        delta = _read_src(src_path) - verts
        for name, w in named_weights:
            write_obj(
                cfg.output_dir / f"{name}.obj",
                neutral,
                verts + w[:, None] * delta,
                f"{src_stem} -> {name}",
            )
        print(f"SPLIT: {src_stem}.obj -> {[k for k, _ in named_weights]}")

    for src_stem, (med, lat) in (
        ("browDown_L", ("BrowPinchLeft", "BrowLowererLeft")),
        ("browDown_R", ("BrowPinchRight", "BrowLowererRight")),
    ):
        src_path = cfg.input_dir / f"{src_stem}.obj"
        if not src_path.is_file():
            continue
        src_v = _read_src(src_path)
        disps = np.linalg.norm(src_v[: len(layout)] - layout, axis=1)
        max_d = float(disps.max())
        mask = disps >= 0.1 * max_d
        mid_x = 0.15 * bbox_w
        if max_d > 0.0 and np.any(mask):
            order = np.argsort(np.abs(layout[mask, 0] - x_center), kind="mergesort")
            xs, ds = np.abs(layout[mask, 0] - x_center)[order], disps[mask][order]
            hits = np.flatnonzero(np.cumsum(ds) >= 0.25 * ds.sum())
            if len(hits):
                mid_x = float(xs[hits[0]])
        w_lat = _smoothstep(
            -1.6 * feather_x, 1.6 * feather_x, np.abs(verts[:, 0] - x_center) - mid_x
        )
        for name, w in ((med, 1.0 - w_lat), (lat, w_lat)):
            write_obj(
                cfg.output_dir / f"{name}.obj",
                neutral,
                verts + w[:, None] * (src_v - verts),
                f"{src_stem} -> {name}",
            )
        print(f"SPLIT: {src_stem}.obj -> [{med}, {lat}]")

    if cfg.copy_unsplit:
        written = 0
        for src_stem, dst_stem in ONE_TO_ONE_MAPPINGS:
            src = cfg.input_dir / f"{src_stem}.obj"
            if src.is_file():
                write_obj(
                    cfg.output_dir / f"{dst_stem}.obj",
                    neutral,
                    _read_src(src),
                    f"{src_stem} -> {dst_stem}",
                )
                written += 1
        print(f"COPY: wrote 1-to-1 blendshapes: {written}")

    return cfg.output_dir