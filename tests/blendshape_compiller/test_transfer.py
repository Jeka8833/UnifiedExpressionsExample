from __future__ import annotations

from pathlib import Path

import numpy as np

from blendshape_compiller.face.obj_io import ObjMesh, read_obj_vertices, write_obj
from blendshape_compiller.transfer.shape_transfer import (
    TransferConfig,
    closest_point_on_triangles,
    run,
)


def _dome(x: np.ndarray, y: np.ndarray) -> np.ndarray:
    # A dome alone is rotationally symmetric; the two bumps pin down the alignment.
    return (
        3.0 * np.exp(-(x**2 + y**2) / 8.0)
        + 0.8 * np.exp(-((x + 1.5) ** 2 + (y - 1.0) ** 2) / 0.6)
        + 0.5 * np.exp(-((x - 0.5) ** 2 + (y + 1.8) ** 2) / 0.4)
    )


def _bump(p: np.ndarray) -> np.ndarray:
    """Smooth displacement field of the test shape, in source space."""
    w = 0.2 * np.exp(-((p[:, 0] - 1.0) ** 2 + p[:, 1] ** 2))
    return np.column_stack([0.3 * w, -0.5 * w, w])


def _grid(n: int, half: float) -> tuple[np.ndarray, list[list[tuple[int, None, None]]]]:
    xs = np.linspace(-half, half, n)
    x, y = np.meshgrid(xs, xs)
    v = np.column_stack([x.ravel(), y.ravel(), _dome(x.ravel(), y.ravel())])
    faces = []
    for j in range(n - 1):
        for i in range(n - 1):
            a, b, c, d = j * n + i, j * n + i + 1, (j + 1) * n + i + 1, (j + 1) * n + i
            faces.append([(a, None, None), (b, None, None), (c, None, None), (d, None, None)])
    return v, faces


def _mesh(v: np.ndarray, faces) -> ObjMesh:
    return ObjMesh(v, np.zeros((0, 2)), np.zeros((0, 3)), faces, [], [(None, None, None, None)] * len(faces))


def test_closest_point_on_triangles_regions() -> None:
    a, b, c = np.array([0.0, 0, 0]), np.array([1.0, 0, 0]), np.array([0.0, 1, 0])
    pts = np.array([[0.2, 0.2, 1.0], [-1.0, -1.0, 0.0], [2.0, -0.5, 0.0], [0.5, -1.0, 0.0], [1.0, 1.0, 0.0]])
    bary = closest_point_on_triangles(pts, a, b, c)
    got = bary @ np.stack([a, b, c])
    want = np.array([[0.2, 0.2, 0.0], [0, 0, 0], [1, 0, 0], [0.5, 0, 0], [0.5, 0.5, 0]])
    np.testing.assert_allclose(got, want, atol=1e-12)


def test_transfer_between_different_topologies(tmp_path: Path) -> None:
    # Source: fine grid over a dome. Target: coarser, smaller patch of the same dome,
    # rotated, scaled and moved, so the fit has to recover a similarity transform.
    src_v, src_f = _grid(61, 5.0)
    tgt_v_src_space, tgt_f = _grid(23, 3.0)
    ang = np.deg2rad(8.0)
    rot = np.array([[np.cos(ang), 0, np.sin(ang)], [0, 1, 0], [-np.sin(ang), 0, np.cos(ang)]])
    scale, shift = 0.8, np.array([10.0, -2.0, 1.0])
    tgt_v = scale * tgt_v_src_space @ rot.T + shift   # target = s R x_src + t

    write_obj(tmp_path / "src_neutral.obj", _mesh(src_v, src_f))
    write_obj(tmp_path / "src_bump.obj", _mesh(src_v + _bump(src_v), src_f))
    write_obj(tmp_path / "target.obj", _mesh(tgt_v, tgt_f))

    out = tmp_path / "out"
    shapes = run(
        TransferConfig(
            source_neutral=tmp_path / "src_neutral.obj",
            source_shapes=[tmp_path / "src_bump.obj"],
            target=tmp_path / "target.obj",
            output_dir=out,
            names={"src_bump": "Bump"},
        )
    )

    expected = scale * _bump(tgt_v_src_space) @ rot.T
    got = read_obj_vertices(out / "Bump.obj") - tgt_v
    np.testing.assert_allclose(shapes["Bump"], got, atol=1e-9)
    err = np.linalg.norm(got - expected, axis=1).max()
    assert err < 0.02 * np.linalg.norm(expected, axis=1).max(), err


def test_obj_target_with_base_glb_keeps_float64_deltas(tmp_path: Path) -> None:
    from pygltflib import GLTF2

    from blendshape_compiller.blender.export_glb import GlbExportConfig
    from blendshape_compiller.blender.export_glb import run as export_glb
    from blendshape_compiller.transfer.shape_transfer import _accessor_array

    src_v, src_f = _grid(41, 5.0)
    tgt_v, tgt_f = _grid(19, 3.0)
    tgt_v = tgt_v + np.array([1e-3, 0.0, 0.0]) / 3.0  # values that are not exact in float32
    write_obj(tmp_path / "src_neutral.obj", _mesh(src_v, src_f))
    write_obj(tmp_path / "src_bump.obj", _mesh(src_v + _bump(src_v), src_f))
    tgt_dir = tmp_path / "target"
    write_obj(tgt_dir / "neutral.obj", _mesh(tgt_v, tgt_f))
    export_glb(GlbExportConfig(tgt_dir, tmp_path / "base.glb", "neutral.obj"))

    out_glb = tmp_path / "out.glb"
    shapes = run(
        TransferConfig(
            source_neutral=tmp_path / "src_neutral.obj",
            source_shapes=[tmp_path / "src_bump.obj"],
            target=tgt_dir / "neutral.obj",
            output_dir=tmp_path / "out",
            output_glb=out_glb,
            base_glb=tmp_path / "base.glb",
            names={"src_bump": "Bump"},
        )
    )
    # OBJs keep the target's own float64 neutral and vertex order.
    np.testing.assert_array_equal(read_obj_vertices(tmp_path / "out" / "Bump.obj"), tgt_v + shapes["Bump"])

    g = GLTF2().load(str(out_glb))
    prim = g.meshes[0].primitives[0]
    assert g.meshes[0].extras["targetNames"] == ["Bump"]
    pos = _accessor_array(g, prim.attributes.POSITION)
    delta = _accessor_array(g, prim.targets[0].POSITION if hasattr(prim.targets[0], "POSITION") else prim.targets[0]["POSITION"])
    # Map GLB -> OBJ vertex through the exact float32 positions, then compare bit for bit.
    lut = {tgt_v[i].astype("<f4").tobytes(): i for i in range(len(tgt_v))}
    idx = np.asarray([lut[p.tobytes()] for p in pos])
    np.testing.assert_array_equal(delta, shapes["Bump"][idx].astype("<f4"))
