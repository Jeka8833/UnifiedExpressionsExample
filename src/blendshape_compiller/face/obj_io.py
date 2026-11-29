"""Minimal shared Wavefront OBJ reader/writer with optional in-memory cropping."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np


@dataclass
class ObjMesh:
    vertices: np.ndarray          # (V, 3) float64
    texcoords: np.ndarray         # (T, 2) float64
    normals: np.ndarray           # (N, 3) float64
    faces: list[list[tuple[int, int | None, int | None]]]  # 0-based (v, vt, vn)
    mtllibs: list[str]
    face_states: list[tuple[str | None, str | None, str | None, str | None]]


def resolve_idx(raw: str, count: int) -> int:
    idx = int(raw)
    if 0 < idx <= count:
        return idx - 1
    if idx < 0 and -idx <= count:
        return count + idx
    raise IndexError(f"OBJ index {idx} out of bounds ({count})")


def crop_mesh(
    mesh: ObjMesh, max_verts: int | None = None, max_faces: int | None = None
) -> ObjMesh:
    if max_verts is None and max_faces is None:
        return mesh

    v_limit = len(mesh.vertices) if max_verts is None else max_verts
    if len(mesh.vertices) < v_limit:
        raise ValueError(f"Mesh has {len(mesh.vertices)} verts (< {v_limit})")

    kept = [
        (face, st)
        for idx, (face, st) in enumerate(zip(mesh.faces, mesh.face_states))
        if (max_faces is None or idx < max_faces) and all(v < v_limit for v, _, _ in face)
    ]
    if not kept:
        raise ValueError("No faces left after cropping")

    used_vt = sorted({vt for face, _ in kept for _, vt, _ in face if vt is not None})
    used_vn = sorted({vn for face, _ in kept for _, _, vn in face if vn is not None})
    vt_map = {old: new for new, old in enumerate(used_vt)}
    vn_map = {old: new for new, old in enumerate(used_vn)}

    faces = [
        [
            (v, vt_map[vt] if vt is not None else None, vn_map[vn] if vn is not None else None)
            for v, vt, vn in face
        ]
        for face, _ in kept
    ]
    return ObjMesh(
        vertices=mesh.vertices[:v_limit].copy(),
        texcoords=mesh.texcoords[used_vt].copy() if used_vt else np.zeros((0, 2)),
        normals=mesh.normals[used_vn].copy() if used_vn else np.zeros((0, 3)),
        faces=faces,
        mtllibs=list(mesh.mtllibs),
        face_states=[st for _, st in kept],
    )


def read_obj(
    path: Path, max_verts: int | None = None, max_faces: int | None = None
) -> ObjMesh:
    verts, uvs, norms = [], [], []
    mtllibs, faces, face_states = [], [], []
    o = g = m = s = None

    with path.open("r", encoding="utf-8", errors="replace") as f:
        for raw_line in f:
            clean = raw_line.split("#", 1)[0].strip()
            parts = clean.split()
            kw = parts[0] if parts else ""

            if kw == "v":
                verts.append([float(parts[1]), float(parts[2]), float(parts[3])])
            elif kw == "vt":
                uvs.append([float(parts[1]), float(parts[2])])
            elif kw == "vn":
                norms.append([float(parts[1]), float(parts[2]), float(parts[3])])
            elif kw == "mtllib":
                mtllibs.append(clean[6:].strip())
            elif kw == "o":
                o = clean[1:].strip() or None
            elif kw == "g":
                g = clean[1:].strip() or None
            elif kw == "usemtl":
                m = clean[6:].strip() or None
            elif kw == "s":
                s = clean[1:].strip() or None
            elif kw == "f":
                poly = []
                for tok in parts[1:]:
                    sub = tok.split("/")
                    vi = resolve_idx(sub[0], len(verts))
                    vti = resolve_idx(sub[1], len(uvs)) if len(sub) >= 2 and sub[1] else None
                    vni = resolve_idx(sub[2], len(norms)) if len(sub) == 3 and sub[2] else None
                    poly.append((vi, vti, vni))
                if len(poly) < 3:
                    raise ValueError(f"Face with <3 vertices in '{path}'")
                faces.append(poly)
                face_states.append((o, g, m, s))

    mesh = ObjMesh(
        vertices=np.asarray(verts, dtype=np.float64),
        texcoords=np.asarray(uvs, dtype=np.float64) if uvs else np.zeros((0, 2)),
        normals=np.asarray(norms, dtype=np.float64) if norms else np.zeros((0, 3)),
        faces=faces,
        mtllibs=mtllibs,
        face_states=face_states,
    )
    return crop_mesh(mesh, max_verts=max_verts, max_faces=max_faces)


def read_obj_vertices(
    path: Path, expected: int | None = None, max_verts: int | None = None
) -> np.ndarray:
    verts = []
    with path.open("r", encoding="utf-8", errors="replace") as f:
        for line in f:
            clean = line.split("#", 1)[0].strip()
            if clean.startswith(("v ", "v\t")):
                p = clean.split()
                verts.append([float(p[1]), float(p[2]), float(p[3])])
                if max_verts is not None and len(verts) == max_verts:
                    break
    if max_verts is not None and len(verts) < max_verts:
        raise ValueError(f"'{path}': got {len(verts)} vertices (< {max_verts})")
    if expected is not None and len(verts) != expected:
        raise ValueError(f"'{path}': got {len(verts)} vertices, expected {expected}")
    return np.asarray(verts, dtype=np.float64)


def write_obj(
    path: Path,
    mesh: ObjMesh,
    vertices: np.ndarray | None = None,
    comment: str | None = None,
) -> None:
    verts = mesh.vertices if vertices is None else vertices
    if len(verts) != len(mesh.vertices):
        raise ValueError(f"Expected {len(mesh.vertices)} vertices, got {len(verts)}")

    lines: list[str] = []
    if comment:
        lines.append(f"# {comment}")
    lines.extend(f"mtllib {mtl}" for mtl in mesh.mtllibs)
    lines.extend(f"v {x} {y} {z}" for x, y, z in verts.tolist())
    lines.extend(f"vt {u} {v}" for u, v in mesh.texcoords.tolist())
    lines.extend(f"vn {nx} {ny} {nz}" for nx, ny, nz in mesh.normals.tolist())

    cur = (None, None, None, None)
    for face, st in zip(mesh.faces, mesh.face_states):
        if st[0] != cur[0] and st[0] is not None:
            lines.append(f"o {st[0]}")
        if st[1] != cur[1]:
            lines.append(f"g {st[1] or 'default'}")
        if st[2] != cur[2] and st[2] is not None:
            lines.append(f"usemtl {st[2]}")
        if st[3] != cur[3]:
            lines.append(f"s {st[3] or 'off'}")
        cur = st

        toks = []
        for v, vt, vn in face:
            if vt is not None and vn is not None:
                toks.append(f"{v + 1}/{vt + 1}/{vn + 1}")
            elif vt is not None:
                toks.append(f"{v + 1}/{vt + 1}")
            elif vn is not None:
                toks.append(f"{v + 1}//{vn + 1}")
            else:
                toks.append(str(v + 1))
        lines.append("f " + " ".join(toks))

    path.parent.mkdir(parents=True, exist_ok=True)
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")