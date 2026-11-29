"""Export a directory of OBJ blendshapes to GLB using pygltflib."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

import numpy as np
from pygltflib import (
    ARRAY_BUFFER,
    ELEMENT_ARRAY_BUFFER,
    FLOAT,
    SCALAR,
    UNSIGNED_INT,
    VEC2,
    VEC3,
    Accessor,
    Asset,
    Attributes,
    Buffer,
    BufferView,
    GLTF2,
    Material,
    Mesh,
    Node,
    PbrMetallicRoughness,
    Primitive,
    Scene,
)

from blendshape_compiller.config import DEFAULT_FACE_NEUTRAL
from blendshape_compiller.face.obj_io import read_obj, read_obj_vertices


@dataclass
class GlbExportConfig:
    input_dir: Path
    output_glb: Path
    neutral_file: str = DEFAULT_FACE_NEUTRAL
    mesh_name: str = "ICT_FaceKit_Decomposed"
    material_name: str = "FaceMaterial"
    base_color: tuple[float, float, float, float] = (0.82, 0.72, 0.67, 1.0)
    roughness: float = 0.65
    scale: float = 1.0


def _smooth_normals(verts: np.ndarray, tris: np.ndarray) -> np.ndarray:
    acc = np.zeros_like(verts, dtype=np.float64)
    if len(tris):
        fn = np.cross(verts[tris[:, 1]] - verts[tris[:, 0]], verts[tris[:, 2]] - verts[tris[:, 0]])
        for k in range(3):
            np.add.at(acc, tris[:, k], fn)
    lens = np.linalg.norm(acc, axis=1, keepdims=True)
    out = np.where(lens > 1e-12, acc / np.maximum(lens, 1e-12), [0.0, 0.0, 1.0])
    return out.astype("<f4")


def _f32_minmax(arr: np.ndarray) -> tuple[list[float], list[float]]:
    if not len(arr):
        return [0.0, 0.0, 0.0], [0.0, 0.0, 0.0]
    return [float(str(x)) for x in arr.min(axis=0)], [float(str(x)) for x in arr.max(axis=0)]


def run(cfg: GlbExportConfig) -> Path:
    base = read_obj(cfg.input_dir / cfg.neutral_file)
    base_pos = (base.vertices * cfg.scale).astype("<f4")
    tris_raw = [
        [poly[0], poly[k], poly[k + 1]]
        for poly in base.faces
        for k in range(1, len(poly) - 1)
    ]
    tris_v = np.asarray([[v for v, _, _ in t] for t in tris_raw], dtype=np.intp)
    normals = _smooth_normals(base.vertices, tris_v)

    has_uv = len(base.texcoords) > 0 and all(vt is not None for t in tris_raw for _, vt, _ in t)
    uv_flipped = np.column_stack([base.texcoords[:, 0], 1.0 - base.texcoords[:, 1]]).astype("<f4") if has_uv else None

    # Deduplicate (v_idx, vt_idx) for glTF UV seams
    vert_map: dict[tuple[int, int | None], int] = {}
    orig_v, uv_idx, indices = [], [], []
    for tri in tris_raw:
        for v, vt, _ in tri:
            key = (v, vt if has_uv else None)
            if key not in vert_map:
                vert_map[key] = len(orig_v)
                orig_v.append(v)
                if has_uv:
                    uv_idx.append(vt)  # type: ignore[arg-type]
            indices.append(vert_map[key])

    orig_v_arr = np.asarray(orig_v, dtype=np.intp)
    idx_arr = np.asarray(indices, dtype="<u4")
    pos_arr = np.ascontiguousarray(base_pos[orig_v_arr], dtype="<f4")
    norm_arr = np.ascontiguousarray(normals[orig_v_arr], dtype="<f4")

    blob = bytearray()
    buffer_views: list[BufferView] = []
    accessors: list[Accessor] = []

    def add_acc(data: np.ndarray, comp_type: int, acc_type: str, target: int, min_v=None, max_v=None, name=None) -> int:
        raw = data.tobytes()
        bv = len(buffer_views)
        buffer_views.append(BufferView(buffer=0, byteOffset=len(blob), byteLength=len(raw), target=target))
        blob.extend(raw)
        acc = len(accessors)
        accessors.append(Accessor(bufferView=bv, componentType=comp_type, count=len(data), type=acc_type, min=min_v, max=max_v, name=name))
        return acc

    acc_idx = add_acc(idx_arr, UNSIGNED_INT, SCALAR, ELEMENT_ARRAY_BUFFER, [0], [max(0, len(orig_v) - 1)])
    pos_min, pos_max = _f32_minmax(pos_arr)
    acc_pos = add_acc(pos_arr, FLOAT, VEC3, ARRAY_BUFFER, pos_min, pos_max)
    acc_norm = add_acc(norm_arr, FLOAT, VEC3, ARRAY_BUFFER)
    attrs = Attributes(POSITION=acc_pos, NORMAL=acc_norm)
    if uv_flipped is not None:
        uv_arr = np.ascontiguousarray(uv_flipped[np.asarray(uv_idx, dtype=np.intp)], dtype="<f4")
        attrs.TEXCOORD_0 = add_acc(uv_arr, FLOAT, VEC2, ARRAY_BUFFER)

    targets, target_names = [], []
    for path in sorted(p for p in cfg.input_dir.glob("*.obj") if p.name != cfg.neutral_file):
        t_pos = (read_obj_vertices(path, len(base.vertices)) * cfg.scale).astype("<f4")
        deltas = np.ascontiguousarray(t_pos[orig_v_arr] - pos_arr, dtype="<f4")
        d_min, d_max = _f32_minmax(deltas)
        acc_mt = add_acc(deltas, FLOAT, VEC3, ARRAY_BUFFER, d_min, d_max, name=path.stem)
        targets.append(Attributes(POSITION=acc_mt))
        target_names.append(path.stem)

    gltf = GLTF2(
        asset=Asset(version="2.0", generator="facekit-blendshapes"),
        scene=0,
        scenes=[Scene(nodes=[0])],
        nodes=[Node(mesh=0, name=cfg.mesh_name)],
        materials=[
            Material(
                name=cfg.material_name,
                pbrMetallicRoughness=PbrMetallicRoughness(
                    baseColorFactor=list(cfg.base_color),
                    metallicFactor=0.0,
                    roughnessFactor=cfg.roughness,
                ),
                doubleSided=True,
            )
        ],
        meshes=[
            Mesh(
                name=cfg.mesh_name,
                primitives=[Primitive(attributes=attrs, indices=acc_idx, material=0, targets=targets)],
                weights=[0.0] * len(targets) if targets else [],
                extras={"targetNames": target_names} if targets else {},
            )
        ],
        buffers=[Buffer(byteLength=len(blob))],
        bufferViews=buffer_views,
        accessors=accessors,
    )
    gltf.set_binary_blob(bytes(blob))
    cfg.output_glb.parent.mkdir(parents=True, exist_ok=True)
    gltf.save_binary(str(cfg.output_glb))

    print(f"GLB: '{cfg.output_glb}' (verts: {len(orig_v)}, tris: {len(idx_arr) // 3}, shape_keys: {len(target_names)})")
    return cfg.output_glb