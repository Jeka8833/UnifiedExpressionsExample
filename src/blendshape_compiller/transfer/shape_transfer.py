"""Transfer blendshapes between two meshes with different topology.

Input: a neutral mesh of the *source* model plus any number of shape OBJs with the same
vertex order (for example expressions of another head model), and a neutral
*target* mesh (OBJ, or a GLB such as ``face.glb``). Output: the same shapes
on the target topology, as OBJ files and, for a GLB target, as extra morph targets.

Steps:

1. **Rigid fit.** A similarity transform (rotation, uniform scale, translation) that
   puts the target neutral onto the source neutral: from landmark pairs when given,
   otherwise from the two "nose tips" (extreme points along ``forward``), refined by
   ICP against the source surface.
2. **Non-rigid fit.** The aligned target is pulled onto the source surface
   (closest point, normal-compatible) while a Laplacian term keeps its displacement
   smooth; the stiffness is lowered step by step, so the target first follows the
   overall shape and only then the details (non-rigid ICP).
3. **Correspondence.** Each fitted target vertex gets the closest source triangle and
   its barycentric coordinates.
4. **Transfer.** Each source delta ``shape - neutral`` is sampled at those
   coordinates, rotated and scaled back into target space and added to the target
   neutral. Vertices without a trustworthy match get a harmonic fill from their
   neighbours.

The two neutral meshes must show the same thing (a face and a face); landmarks help
when proportions or poses differ a lot.
"""

from __future__ import annotations

import json
import logging
import re
from dataclasses import dataclass, field
from pathlib import Path

import numpy as np
import scipy.sparse as sp
from scipy.sparse.linalg import factorized
from scipy.spatial import cKDTree

from blendshape_compiller.face.obj_io import ObjMesh, read_obj, read_obj_vertices, write_obj

log = logging.getLogger(__name__)

_AXES = {"x": 0, "y": 1, "z": 2}


# --------------------------------------------------------------------------- geometry


def triangulate(faces: list[list[tuple[int, int | None, int | None]]]) -> np.ndarray:
    """Fan-triangulate OBJ polygons into an (F, 3) vertex-index array."""
    return np.asarray(
        [[p[0][0], p[k][0], p[k + 1][0]] for p in faces for k in range(1, len(p) - 1)],
        dtype=np.intp,
    ).reshape(-1, 3)


def face_normals(verts: np.ndarray, tris: np.ndarray) -> np.ndarray:
    n = np.cross(verts[tris[:, 1]] - verts[tris[:, 0]], verts[tris[:, 2]] - verts[tris[:, 0]])
    return n / np.maximum(np.linalg.norm(n, axis=1, keepdims=True), 1e-20)


def vertex_normals(verts: np.ndarray, tris: np.ndarray) -> np.ndarray:
    fn = np.cross(verts[tris[:, 1]] - verts[tris[:, 0]], verts[tris[:, 2]] - verts[tris[:, 0]])
    acc = np.zeros_like(verts)
    for k in range(3):
        np.add.at(acc, tris[:, k], fn)
    return acc / np.maximum(np.linalg.norm(acc, axis=1, keepdims=True), 1e-20)


def mean_edge_length(verts: np.ndarray, tris: np.ndarray) -> float:
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    return float(np.linalg.norm(verts[e[:, 0]] - verts[e[:, 1]], axis=1).mean())


def uniform_laplacian(n_verts: int, tris: np.ndarray) -> sp.csr_matrix:
    """``L = I - D^-1 A`` over mesh edges; isolated vertices get a zero row."""
    e = np.concatenate([tris[:, [0, 1]], tris[:, [1, 2]], tris[:, [2, 0]]])
    e = np.unique(np.sort(e, axis=1), axis=0)
    rows = np.concatenate([e[:, 0], e[:, 1]])
    cols = np.concatenate([e[:, 1], e[:, 0]])
    adj = sp.csr_matrix((np.ones(len(rows)), (rows, cols)), shape=(n_verts, n_verts))
    deg = np.asarray(adj.sum(axis=1)).ravel()
    inv = np.divide(1.0, deg, out=np.zeros_like(deg), where=deg > 0)
    return (sp.diags((deg > 0).astype(float)) - sp.diags(inv) @ adj).tocsr()


def _dot(a: np.ndarray, b: np.ndarray) -> np.ndarray:
    return np.einsum("...i,...i->...", a, b)


def closest_point_on_triangles(
    p: np.ndarray, a: np.ndarray, b: np.ndarray, c: np.ndarray
) -> np.ndarray:
    """Barycentric coords (..., 3) of the point of triangle abc closest to p (Ericson)."""
    ab, ac, ap = b - a, c - a, p - a
    bp, cp = p - b, p - c
    d1, d2 = _dot(ab, ap), _dot(ac, ap)
    d3, d4 = _dot(ab, bp), _dot(ac, bp)
    d5, d6 = _dot(ab, cp), _dot(ac, cp)
    va, vb, vc = d3 * d6 - d5 * d4, d5 * d2 - d1 * d6, d1 * d4 - d3 * d2

    def safe_div(x, y):
        return np.divide(x, y, out=np.zeros_like(x), where=np.abs(y) > 1e-30)

    denom = va + vb + vc
    v, w = safe_div(vb, denom), safe_div(vc, denom)
    bary = np.stack([1.0 - v - w, v, w], axis=-1)

    def put(mask, u0, u1, u2):
        nonlocal bary
        val = np.stack(np.broadcast_arrays(u0, u1, u2), axis=-1)
        bary = np.where(mask[..., None], val, bary)

    # Lowest priority first: each later region overrides the earlier ones.
    m = (va <= 0) & (d4 - d3 >= 0) & (d5 - d6 >= 0)
    t = safe_div(d4 - d3, (d4 - d3) + (d5 - d6))
    put(m, 0.0, 1.0 - t, t)
    m = (vb <= 0) & (d2 >= 0) & (d6 <= 0)
    t = safe_div(d2, d2 - d6)
    put(m, 1.0 - t, 0.0, t)
    put((d6 >= 0) & (d5 <= d6), 0.0, 0.0, 1.0)
    m = (vc <= 0) & (d1 >= 0) & (d3 <= 0)
    t = safe_div(d1, d1 - d3)
    put(m, 1.0 - t, t, 0.0)
    put((d3 >= 0) & (d4 <= d3), 0.0, 1.0, 0.0)
    put((d1 <= 0) & (d2 <= 0), 1.0, 0.0, 0.0)
    return bary


@dataclass
class SurfaceHit:
    tri: np.ndarray      # (N,) triangle index, -1 when no valid triangle
    bary: np.ndarray     # (N, 3)
    point: np.ndarray    # (N, 3)
    dist: np.ndarray     # (N,) inf when invalid
    valid: np.ndarray    # (N,) bool


class Surface:
    """Closest-point queries against a triangle mesh."""

    def __init__(self, verts: np.ndarray, tris: np.ndarray, candidates: int = 32):
        self.verts, self.tris = verts, tris
        self.normals = face_normals(verts, tris)
        self.tree = cKDTree(verts[tris].mean(axis=1))
        self.k = min(candidates, len(tris))

    def closest(
        self,
        pts: np.ndarray,
        normals: np.ndarray | None = None,
        min_cos: float = -1.0,
    ) -> SurfaceHit:
        _, cand = self.tree.query(pts, k=self.k)
        cand = cand.reshape(len(pts), -1)
        tv = self.verts[self.tris[cand]]                     # (N, K, 3, 3)
        bary = closest_point_on_triangles(pts[:, None, :], tv[..., 0, :], tv[..., 1, :], tv[..., 2, :])
        point = np.einsum("nkj,nkjd->nkd", bary, tv)
        dist = np.linalg.norm(point - pts[:, None, :], axis=-1)
        if normals is not None and min_cos > -1.0:
            cos = np.einsum("nkd,nd->nk", self.normals[cand], normals)
            dist = np.where(cos >= min_cos, dist, np.inf)
        best = np.argmin(dist, axis=1)
        r = np.arange(len(pts))
        d = dist[r, best]
        valid = np.isfinite(d)
        return SurfaceHit(
            tri=np.where(valid, cand[r, best], -1),
            bary=bary[r, best],
            point=point[r, best],
            dist=d,
            valid=valid,
        )


def similarity_fit(
    src: np.ndarray, dst: np.ndarray, weights: np.ndarray | None = None, with_scale: bool = True
) -> tuple[float, np.ndarray, np.ndarray]:
    """Weighted Umeyama: ``dst ~= s * src @ R.T + t``."""
    w = np.ones(len(src)) if weights is None else weights
    w = w / w.sum()
    mu_s, mu_d = w @ src, w @ dst
    xs, xd = src - mu_s, dst - mu_d
    cov = (xd * w[:, None]).T @ xs
    u, sig, vt = np.linalg.svd(cov)
    d = np.ones(3)
    if np.linalg.det(u @ vt) < 0:
        d[2] = -1.0
    rot = u @ np.diag(d) @ vt
    var_s = float(w @ (xs**2).sum(axis=1))
    s = float((sig * d).sum() / var_s) if with_scale else 1.0
    return s, rot, mu_d - s * rot @ mu_s


def _rodrigues(omega: np.ndarray) -> np.ndarray:
    theta = float(np.linalg.norm(omega))
    if theta < 1e-15:
        return np.eye(3)
    k = omega / theta
    kx = np.array([[0, -k[2], k[1]], [k[2], 0, -k[0]], [-k[1], k[0], 0]])
    return np.eye(3) + np.sin(theta) * kx + (1 - np.cos(theta)) * kx @ kx


def similarity_step(
    x: np.ndarray,
    q: np.ndarray,
    nq: np.ndarray,
    w: np.ndarray,
    p2p: float = 0.1,
    lm_x: np.ndarray | None = None,
    lm_q: np.ndarray | None = None,
    lm_w: float = 0.0,
    with_scale: bool = True,
) -> tuple[float, np.ndarray, np.ndarray, np.ndarray]:
    """One Gauss-Newton step of similarity ICP (point-to-plane + a little point-to-point).

    Returns (scale, rot, center, shift) of the update ``x' = s R (x - c) + c + shift``.
    """
    c = (w @ x) / w.sum()
    xc = x - c

    def p2p_rows(pts: np.ndarray) -> np.ndarray:
        # omega x p = -[p]_x omega
        rows = np.zeros((len(pts), 3, 7))
        rows[:, 0, 1], rows[:, 0, 2] = pts[:, 2], -pts[:, 1]
        rows[:, 1, 0], rows[:, 1, 2] = -pts[:, 2], pts[:, 0]
        rows[:, 2, 0], rows[:, 2, 1] = pts[:, 1], -pts[:, 0]
        rows[:, :, 3] = pts
        rows[:, :, 4:] = np.eye(3)
        return rows

    a_pl = np.hstack([np.cross(xc, nq), _dot(nq, xc)[:, None], nq])
    b_pl = _dot(nq, q - x)
    ata = (a_pl * w[:, None]).T @ a_pl
    atb = (a_pl * w[:, None]).T @ b_pl
    a_pp = p2p_rows(xc)
    ata += p2p * np.einsum("n,nki,nkj->ij", w, a_pp, a_pp)
    atb += p2p * np.einsum("n,nki,nk->i", w, a_pp, q - x)
    if lm_x is not None and len(lm_x) and lm_w > 0:
        a_lm = p2p_rows(lm_x - c)
        ata += lm_w * np.einsum("nki,nkj->ij", a_lm, a_lm)
        atb += lm_w * np.einsum("nki,nk->i", a_lm, lm_q - lm_x)
    if not with_scale:
        ata[3, :], ata[:, 3], atb[3] = 0.0, 0.0, 0.0
        ata[3, 3] = 1.0
    p = np.linalg.solve(ata + 1e-12 * np.trace(ata) * np.eye(7), atb)
    return float(np.exp(p[3])), _rodrigues(p[:3]), c, p[4:]


# --------------------------------------------------------------------------- mesh IO


@dataclass
class TargetMesh:
    verts: np.ndarray              # welded (V, 3)
    tris: np.ndarray               # (F, 3) into verts
    kind: str                      # "obj" | "glb"
    obj: ObjMesh | None = None
    gltf: object | None = None
    mesh_index: int = 0
    prim_index: int = 0
    unweld: np.ndarray | None = None  # GLB vertex -> welded vertex


def _accessor_array(gltf, index: int) -> np.ndarray:
    acc = gltf.accessors[index]
    if acc.sparse is not None:
        raise ValueError(f"Sparse accessor {index} is not supported")
    n_comp = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}[acc.type]
    dtype = np.dtype(
        {5120: "i1", 5121: "u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4", 5130: "<f8"}[
            acc.componentType
        ]
    )
    bv = gltf.bufferViews[acc.bufferView]
    blob = gltf.binary_blob()
    start = (bv.byteOffset or 0) + (acc.byteOffset or 0)
    item = dtype.itemsize * n_comp
    stride = bv.byteStride or item
    raw = np.frombuffer(blob, dtype=np.uint8, count=stride * (acc.count - 1) + item, offset=start)
    rows = np.lib.stride_tricks.as_strided(raw, shape=(acc.count, item), strides=(stride, 1))
    return np.ascontiguousarray(rows).view(dtype).reshape(acc.count, n_comp)


def _pick_glb_mesh(gltf, mesh: str | int | None) -> int:
    if mesh is not None:
        if isinstance(mesh, int) or str(mesh).isdigit():
            return int(mesh)
        for i, m in enumerate(gltf.meshes):
            if m.name == mesh:
                return i
        raise ValueError(f"GLB has no mesh named '{mesh}'")
    for i, m in enumerate(gltf.meshes):
        if any(p.targets for p in m.primitives):
            return i
    return 0


def load_target(path: Path, mesh: str | int | None = None) -> TargetMesh:
    if path.suffix.lower() == ".obj":
        obj = read_obj(path)
        return TargetMesh(obj.vertices.copy(), triangulate(obj.faces), "obj", obj=obj)
    if path.suffix.lower() not in (".glb", ".gltf"):
        raise ValueError(f"Unsupported target format: '{path}'")

    from pygltflib import GLTF2

    gltf = GLTF2().load(str(path))
    mi = _pick_glb_mesh(gltf, mesh)
    prims = gltf.meshes[mi].primitives
    if len(prims) != 1:
        log.warning("Mesh %d has %d primitives, using the first one", mi, len(prims))
    prim = prims[0]
    pos = _accessor_array(gltf, prim.attributes.POSITION).astype(np.float64)
    if prim.indices is None:
        idx = np.arange(len(pos))
    else:
        idx = _accessor_array(gltf, prim.indices).ravel().astype(np.intp)
    if prim.mode not in (None, 4):
        raise ValueError("Only triangle-list primitives are supported")
    # glTF splits vertices along UV seams; weld them back so the mesh is connected.
    welded, unweld = np.unique(pos, axis=0, return_inverse=True)
    unweld = unweld.ravel()
    tris = unweld[idx.reshape(-1, 3)]
    return TargetMesh(welded, tris, "glb", gltf=gltf, mesh_index=mi, unweld=unweld)


# --------------------------------------------------------------------------- pipeline


@dataclass
class TransferConfig:
    source_neutral: Path
    source_shapes: list[Path]
    target: Path
    output_dir: Path | None = None
    output_glb: Path | None = None
    # OBJ target only: the GLB of the same mesh to copy into ``output_glb`` with the new
    # morph targets (for example face.glb for its generic_neutral_mesh.obj).
    base_glb: Path | None = None
    target_mesh: str | int | None = None
    source_groups: list[str] | None = None
    landmarks: Path | None = None
    forward: str = "+z"
    init_scale: float = 1.0
    allow_scale: bool = True
    icp_iters: int = 100
    stiffness: tuple[float, ...] = (50.0, 20.0, 10.0, 5.0, 2.0, 1.0, 0.5)
    nricp_iters: int = 6
    normal_cos: float = 0.5
    smooth_iters: int = 0
    names: dict[str, str] = field(default_factory=dict)
    strip_prefix: str = ""
    strip_suffix: str = ""
    replace: bool = False
    min_delta: float = 0.0


@dataclass
class Correspondence:
    tri: np.ndarray
    bary: np.ndarray
    valid: np.ndarray
    scale: float          # target -> source: x_s = scale * x_t @ rot.T + trans
    rot: np.ndarray
    trans: np.ndarray
    residual: np.ndarray  # distance from the fitted target vertex to the source surface


def _load_landmarks(path: Path) -> np.ndarray:
    data = json.loads(path.read_text(encoding="utf-8"))
    pairs = data.get("pairs", data) if isinstance(data, dict) else data
    arr = np.asarray([[int(p[0]), int(p[1])] for p in pairs], dtype=np.intp)
    if arr.ndim != 2 or arr.shape[1] != 2:
        raise ValueError(f"'{path}': expected a list of [source_index, target_index] pairs")
    return arr


def _forward_axis(spec: str) -> np.ndarray:
    m = re.fullmatch(r"([+-]?)([xyz])", spec.strip().lower())
    if not m:
        raise ValueError(f"Bad axis '{spec}', expected one of +x -x +y -y +z -z")
    v = np.zeros(3)
    v[_AXES[m.group(2)]] = -1.0 if m.group(1) == "-" else 1.0
    return v


def fit_correspondence(
    src_v: np.ndarray,
    src_tris: np.ndarray,
    tgt_v: np.ndarray,
    tgt_tris: np.ndarray,
    cfg: TransferConfig,
    landmarks: np.ndarray | None = None,
) -> Correspondence:
    surf = Surface(src_v, src_tris)
    edge = mean_edge_length(src_v, src_tris)
    used = np.unique(tgt_tris)

    # ---- 1. initial similarity
    if landmarks is not None and len(landmarks) >= 3:
        s, rot, t = similarity_fit(tgt_v[landmarks[:, 1]], src_v[landmarks[:, 0]],
                                   with_scale=cfg.allow_scale)
        log.info("Initial alignment from %d landmarks (scale %.4f)", len(landmarks), s)
    else:
        fwd = _forward_axis(cfg.forward)
        src_used = np.unique(src_tris)
        tip_s = src_v[src_used[np.argmax(src_v[src_used] @ fwd)]]
        tip_t = tgt_v[used[np.argmax(tgt_v[used] @ fwd)]]
        s, rot = cfg.init_scale, np.eye(3)
        t = tip_s - s * tip_t
        log.info("Initial alignment from the extreme points along %s", cfg.forward)

    def xf(s, rot, t):
        return s * tgt_v @ rot.T + t

    tgt_n0 = vertex_normals(tgt_v, tgt_tris)

    # Orientation check: if the windings disagree, flip the target normals.
    hit = surf.closest(xf(s, rot, t)[used])
    sign = 1.0 if np.median(np.einsum("nd,nd->n", surf.normals[hit.tri], tgt_n0[used] @ rot.T)) >= 0 else -1.0
    if sign < 0:
        log.warning("Target normals point the other way than the source normals, flipping them")

    # ---- 2. ICP (similarity, Gauss-Newton point-to-plane)
    has_lm = landmarks is not None and len(landmarks) > 0
    for it in range(cfg.icp_iters):
        x = xf(s, rot, t)[used]
        n = sign * tgt_n0[used] @ rot.T
        hit = surf.closest(x, n, cfg.normal_cos)
        ok = hit.valid
        if ok.sum() < 10:
            raise RuntimeError("ICP lost the surface: try landmarks, --init-scale or --forward")
        med = np.median(hit.dist[ok])
        ok &= hit.dist <= max(3.0 * med, edge)
        ds, drot, c, shift = similarity_step(
            x[ok], hit.point[ok], surf.normals[hit.tri[ok]], np.ones(ok.sum()),
            lm_x=xf(s, rot, t)[landmarks[:, 1]] if has_lm else None,
            lm_q=src_v[landmarks[:, 0]] if has_lm else None,
            lm_w=max(1.0, ok.sum() / 50.0),
            with_scale=cfg.allow_scale,
        )
        # x' = ds R' (s R y + t - c) + c + shift
        s_new, rot_new = ds * s, drot @ rot
        t_new = ds * drot @ (t - c) + c + shift
        delta = np.abs(xf(s_new, rot_new, t_new) - xf(s, rot, t)).max()
        s, rot, t = s_new, rot_new, t_new
        if delta < 1e-4 * edge:
            break
    x0 = xf(s, rot, t)
    hit = surf.closest(x0[used], sign * tgt_n0[used] @ rot.T, cfg.normal_cos)
    log.info(
        "Rigid fit: scale %.5f, %d ICP iterations, median distance %.4f (source units), "
        "%.1f%% matched",
        s, it + 1, np.median(hit.dist[hit.valid]), 100.0 * hit.valid.mean(),
    )

    # ---- 3. non-rigid ICP
    n_t = len(tgt_v)
    lap = uniform_laplacian(n_t, tgt_tris)
    ltl = (lap.T @ lap).tocsc()
    x = x0.copy()
    lm_w = 10.0
    for alpha in cfg.stiffness:
        for _ in range(cfg.nricp_iters):
            n = sign * vertex_normals(x, tgt_tris)
            hit = surf.closest(x, n, cfg.normal_cos)
            ok = hit.valid.copy()
            ok[np.setdiff1d(np.arange(n_t), used)] = False
            if ok.any():
                med = np.median(hit.dist[ok])
                ok &= hit.dist <= max(3.0 * med, 2.0 * edge)
            # minimise  alpha * |L (x - x0)|^2  +  sum_i w_i |x_i - c_i|^2
            w = ok.astype(float)
            rhs = alpha * (ltl @ x0) + np.where(ok[:, None], hit.point, 0.0)
            if landmarks is not None and len(landmarks):
                np.add.at(w, landmarks[:, 1], lm_w)
                np.add.at(rhs, landmarks[:, 1], lm_w * src_v[landmarks[:, 0]])
            mat = (alpha * ltl + sp.diags(w + 1e-8)).tocsc()
            solve = factorized(mat)
            x_new = np.column_stack([solve(rhs[:, k]) for k in range(3)])
            moved = np.abs(x_new - x).max()
            x = x_new
            if moved < 1e-3 * edge:
                break
        log.info("Non-rigid fit, stiffness %g: median distance %.4f, %.1f%% matched",
                 alpha, np.median(hit.dist[hit.valid]) if hit.valid.any() else np.nan,
                 100.0 * hit.valid[used].mean())

    # ---- 4. final correspondence
    n = sign * vertex_normals(x, tgt_tris)
    hit = surf.closest(x, n, cfg.normal_cos)
    loose = surf.closest(x)  # fall back to plain closest point where normals disagree
    valid = hit.valid.copy()
    valid[np.setdiff1d(np.arange(n_t), used)] = False
    tri = np.where(hit.valid, hit.tri, loose.tri)
    bary = np.where(hit.valid[:, None], hit.bary, loose.bary)
    residual = np.where(hit.valid, hit.dist, loose.dist)
    if valid.any():
        thr = max(4.0 * np.median(residual[valid]), 2.0 * edge)
        valid &= residual <= thr
    log.info(
        "Correspondence: %d/%d target vertices matched, median residual %.4f, max %.4f "
        "(source units)",
        valid.sum(), len(used), np.median(residual[valid]), residual[valid].max(),
    )
    return Correspondence(tri, bary, valid, s, rot, t, residual)


def harmonic_fill(values: np.ndarray, known: np.ndarray, lap: sp.csr_matrix) -> np.ndarray:
    """Replace values at unknown vertices with the harmonic interpolation of the known ones."""
    if known.all() or not known.any():
        return values
    unk = np.flatnonzero(~known)
    kn = np.flatnonzero(known)
    l_uu = lap[unk][:, unk].tocsc()
    l_uk = lap[unk][:, kn]
    rhs = -(l_uk @ values[kn])
    l_uu = l_uu + sp.identity(len(unk)) * 1e-9
    solve = factorized(l_uu.tocsc())
    out = values.copy()
    out[unk] = np.column_stack([solve(rhs[:, k]) for k in range(values.shape[1])])
    return out


def transfer_deltas(
    corr: Correspondence,
    src_tris: np.ndarray,
    src_delta: np.ndarray,
    lap: sp.csr_matrix,
    smooth_iters: int = 0,
) -> np.ndarray:
    """Source deltas (Vs, 3) -> target deltas (Vt, 3)."""
    tri_v = src_tris[np.maximum(corr.tri, 0)]
    d = np.einsum("nj,njd->nd", corr.bary, src_delta[tri_v])
    # x_s = s * x_t @ R.T + t  =>  d_t = d_s @ R / s
    d = d @ corr.rot / corr.scale
    d[~corr.valid] = 0.0
    d = harmonic_fill(d, corr.valid, lap)
    for _ in range(smooth_iters):
        d = d - 0.5 * (lap @ d)
    return d


def _shape_name(path: Path, cfg: TransferConfig) -> str:
    stem = path.stem
    if cfg.strip_prefix and stem.startswith(cfg.strip_prefix):
        stem = stem[len(cfg.strip_prefix):]
    if cfg.strip_suffix and stem.endswith(cfg.strip_suffix):
        stem = stem[: -len(cfg.strip_suffix)]
    return cfg.names.get(stem, cfg.names.get(path.stem, stem))


def glb_for_obj_target(glb_path: Path, obj_verts: np.ndarray, mesh: str | int | None = None) -> TargetMesh:
    """Open ``glb_path`` and map each of its vertices to a vertex of an OBJ target.

    A GLB exported from the OBJ stores every position as the float32 rounding of the OBJ
    float64 value (UV seams only duplicate vertices), so the match is exact, not nearest.
    The returned ``unweld`` maps GLB vertex -> OBJ vertex, so the deltas computed on the
    float64 OBJ go to the GLB with a single float32 rounding.
    """
    glb = load_target(glb_path, mesh)
    pos = _accessor_array(
        glb.gltf, glb.gltf.meshes[glb.mesh_index].primitives[glb.prim_index].attributes.POSITION
    )
    if pos.dtype != np.dtype("<f4"):
        raise ValueError(f"'{glb_path}': only float32 positions can be matched to the OBJ")
    keys = np.ascontiguousarray(obj_verts, dtype="<f4").view("V12").ravel()
    uniq, first, counts = np.unique(keys, return_index=True, return_counts=True)
    if (counts > 1).any():
        raise ValueError("OBJ target has vertices that coincide in float32, GLB mapping is ambiguous")
    glb_keys = np.ascontiguousarray(pos).view("V12").ravel()
    at = np.searchsorted(uniq, glb_keys)
    at[at == len(uniq)] = 0
    if not np.array_equal(uniq[at], glb_keys):
        missing = int((uniq[at] != glb_keys).sum())
        raise ValueError(
            f"'{glb_path}': {missing} GLB vertices are not float32 copies of OBJ vertices "
            "(was the GLB exported from this OBJ with scale 1?)"
        )
    glb.unweld = first[at]
    return glb


def _write_glb(target: TargetMesh, shapes: dict[str, np.ndarray], out: Path, replace: bool) -> None:
    from pygltflib import ARRAY_BUFFER, FLOAT, Accessor, Attributes, BufferView

    gltf = target.gltf
    mesh = gltf.meshes[target.mesh_index]
    prim = mesh.primitives[target.prim_index]
    extras = mesh.extras if isinstance(mesh.extras, dict) else {}
    names = list(extras.get("targetNames", []))
    targets = list(prim.targets or [])
    weights = list(mesh.weights or [0.0] * len(targets))
    if len(names) < len(targets):
        names += [f"target_{i}" for i in range(len(names), len(targets))]

    blob = bytearray(gltf.binary_blob() or b"")
    for name, delta in shapes.items():
        data = np.ascontiguousarray(delta[target.unweld], dtype="<f4")
        while len(blob) % 4:
            blob.append(0)
        gltf.bufferViews.append(
            BufferView(buffer=0, byteOffset=len(blob), byteLength=data.nbytes, target=ARRAY_BUFFER)
        )
        blob.extend(data.tobytes())
        gltf.accessors.append(
            Accessor(
                bufferView=len(gltf.bufferViews) - 1,
                componentType=FLOAT,
                count=len(data),
                type="VEC3",
                min=[float(str(v)) for v in data.min(axis=0)],
                max=[float(str(v)) for v in data.max(axis=0)],
                name=name,
            )
        )
        attr = Attributes(POSITION=len(gltf.accessors) - 1)
        if name in names:
            if not replace:
                raise ValueError(f"GLB already has a morph target '{name}' (use --replace)")
            targets[names.index(name)] = attr
        else:
            names.append(name)
            targets.append(attr)
            weights.append(0.0)

    prim.targets = targets
    mesh.weights = weights
    mesh.extras = {**extras, "targetNames": names}
    gltf.buffers[0].byteLength = len(blob)
    gltf.set_binary_blob(bytes(blob))
    out.parent.mkdir(parents=True, exist_ok=True)
    gltf.save_binary(str(out))
    log.info("GLB: '%s' (%d morph targets)", out, len(targets))


def run(cfg: TransferConfig) -> dict[str, np.ndarray]:
    src = read_obj(cfg.source_neutral)
    if cfg.source_groups:
        keep = [f for f, st in zip(src.faces, src.face_states) if st[1] in cfg.source_groups]
        if not keep:
            raise ValueError(f"No faces in source groups {cfg.source_groups}")
        src_tris = triangulate(keep)
    else:
        src_tris = triangulate(src.faces)
    src_v = src.vertices

    target = load_target(cfg.target, cfg.target_mesh)
    log.info("Source: %d verts, %d tris; target: %d verts, %d tris (%s)",
             len(src_v), len(src_tris), len(target.verts), len(target.tris), target.kind)

    landmarks = _load_landmarks(cfg.landmarks) if cfg.landmarks else None
    corr = fit_correspondence(src_v, src_tris, target.verts, target.tris, cfg, landmarks)
    lap = uniform_laplacian(len(target.verts), target.tris)

    shapes: dict[str, np.ndarray] = {}
    for path in cfg.source_shapes:
        if path.resolve() == cfg.source_neutral.resolve():
            continue
        name = _shape_name(path, cfg)
        sv = read_obj_vertices(path, expected=len(src_v))
        src_delta = sv - src_v
        d = transfer_deltas(corr, src_tris, src_delta, lap, cfg.smooth_iters)
        if cfg.min_delta > 0:
            d[np.linalg.norm(d, axis=1) < cfg.min_delta] = 0.0
        shapes[name] = d
        log.info("%-28s source max |d| %.4f -> target max |d| %.4f",
                 name, np.linalg.norm(src_delta, axis=1).max(), np.linalg.norm(d, axis=1).max())

    if cfg.output_dir is not None:
        cfg.output_dir.mkdir(parents=True, exist_ok=True)
        if target.kind == "obj":
            for name, d in shapes.items():
                write_obj(cfg.output_dir / f"{name}.obj", target.obj, target.verts + d,
                          comment=f"{name}, transferred blendshape")
        else:
            faces = [[(int(v), None, None) for v in t] for t in target.tris]
            mesh = ObjMesh(target.verts, np.zeros((0, 2)), np.zeros((0, 3)), faces, [],
                           [(None, None, None, None)] * len(faces))
            for name, d in shapes.items():
                write_obj(cfg.output_dir / f"{name}.obj", mesh, target.verts + d,
                          comment=f"{name}, transferred blendshape")
        log.info("Wrote %d OBJ files to '%s'", len(shapes), cfg.output_dir)

    if cfg.output_glb is not None:
        if target.kind == "glb":
            _write_glb(target, shapes, cfg.output_glb, cfg.replace)
        elif cfg.base_glb is None:
            raise ValueError("--output-glb needs a GLB target, or --base-glb with an OBJ target")
        else:
            glb = glb_for_obj_target(cfg.base_glb, target.verts, cfg.target_mesh)
            _write_glb(glb, shapes, cfg.output_glb, cfg.replace)
    return shapes
