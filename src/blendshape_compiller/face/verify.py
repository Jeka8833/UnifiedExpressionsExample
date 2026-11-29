"""Validate topology and additivity of decomposed blendshapes."""

from __future__ import annotations

from dataclasses import dataclass, field
from pathlib import Path

import numpy as np

from blendshape_compiller.config import (
    DEFAULT_FACE_NEUTRAL,
    DEFAULT_MAX_FACES,
    DEFAULT_MAX_VERTS,
)
from blendshape_compiller.face.mappings import ONE_TO_ONE_MAPPINGS, SPLIT_GROUPS
from blendshape_compiller.face.obj_io import ObjMesh, read_obj, read_obj_vertices


@dataclass
class VerifyConfig:
    input_dir: Path
    decomposed_dir: Path
    neutral_file: str = DEFAULT_FACE_NEUTRAL
    max_verts: int | None = DEFAULT_MAX_VERTS
    max_faces: int | None = DEFAULT_MAX_FACES
    tolerance: float = 1e-12


@dataclass
class VerifyReport:
    neutral_verts: int
    neutral_faces: int
    global_max_err: float
    checked_one_to_one: int
    split_errors: dict[str, float] = field(default_factory=dict)


def _check_topo(path: Path, obj: ObjMesh, ref: ObjMesh) -> None:
    if (
        len(obj.vertices) != len(ref.vertices)
        or len(obj.faces) != len(ref.faces)
        or len(obj.texcoords) != len(ref.texcoords)
        or len(obj.normals) != len(ref.normals)
    ):
        raise ValueError(f"Topology mismatch in '{path}'")
    if not np.all(np.isfinite(obj.vertices)):
        raise ValueError(f"NaN/Inf vertices in '{path}'")


def run(cfg: VerifyConfig) -> VerifyReport:
    orig_n = read_obj(
        cfg.input_dir / cfg.neutral_file,
        max_verts=cfg.max_verts,
        max_faces=cfg.max_faces,
    )
    dec_n = read_obj(cfg.decomposed_dir / cfg.neutral_file)
    _check_topo(cfg.decomposed_dir / cfg.neutral_file, dec_n, orig_n)

    n = len(orig_n.vertices)

    def _read_src(path: Path) -> np.ndarray:
        return read_obj_vertices(
            path,
            expected=None if cfg.max_verts is not None else n,
            max_verts=cfg.max_verts,
        )

    max_err = float(np.abs(orig_n.vertices - dec_n.vertices).max())
    print(f"Neutral check: v={n}, f={len(orig_n.faces)}, max_diff={max_err:.3e}")

    split_errors: dict[str, float] = {}
    for src_stem, parts in SPLIT_GROUPS:
        src_p = cfg.input_dir / f"{src_stem}.obj"
        if not src_p.is_file():
            continue
        src_verts = _read_src(src_p)

        sum_delta = np.zeros_like(orig_n.vertices)
        for part in parts:
            p = cfg.decomposed_dir / f"{part}.obj"
            obj = read_obj(p)
            _check_topo(p, obj, orig_n)
            sum_delta += obj.vertices - dec_n.vertices

        err = float(np.abs(sum_delta - (src_verts - orig_n.vertices)).max())
        split_errors[src_stem] = err
        max_err = max(max_err, err)
        status = "OK  " if err <= cfg.tolerance else "FAIL"
        print(f"[{status}] {src_stem:<16} | max_abs={err:.3e}")

    checked_1to1 = 0
    for src_stem, dst_stem in ONE_TO_ONE_MAPPINGS:
        src_p, dst_p = cfg.input_dir / f"{src_stem}.obj", cfg.decomposed_dir / f"{dst_stem}.obj"
        if src_p.is_file() and dst_p.is_file():
            src_verts = _read_src(src_p)
            dst = read_obj(dst_p)
            _check_topo(dst_p, dst, orig_n)
            max_err = max(max_err, float(np.abs(src_verts - dst.vertices).max()))
            checked_1to1 += 1

    print(f"1-to-1 checked: {checked_1to1} | global max_err={max_err:.3e}")
    if max_err > cfg.tolerance:
        raise AssertionError(f"max_err={max_err:.3e} > tolerance={cfg.tolerance:.3e}")

    return VerifyReport(
        neutral_verts=n,
        neutral_faces=len(orig_n.faces),
        global_max_err=max_err,
        checked_one_to_one=checked_1to1,
        split_errors=split_errors,
    )