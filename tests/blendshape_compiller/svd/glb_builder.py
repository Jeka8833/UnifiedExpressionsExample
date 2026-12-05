"""Tiny GLB writer for tests.

Deliberately independent from ``blendshape_compiller.svd.gltf`` (plain ``struct`` + JSON)
so the reader is tested against an encoder it does not share code with.
"""

from __future__ import annotations

import json
import struct
from collections.abc import Sequence
from pathlib import Path
from typing import Any

import numpy as np

FLOAT = 5126
UNSIGNED_SHORT = 5123
SHORT = 5122

_TYPES = {1: "SCALAR", 2: "VEC2", 3: "VEC3", 4: "VEC4"}
_DTYPES = {5120: "<i1", 5121: "<u1", 5122: "<i2", 5123: "<u2", 5125: "<u4", 5126: "<f4"}


def _pad4(data: bytes | bytearray, fill: bytes = b"\x00") -> bytes:
    return bytes(data) + fill * ((-len(data)) % 4)


class GlbBuilder:
    def __init__(self) -> None:
        self.bin = bytearray()
        self.buffer_views: list[dict[str, Any]] = []
        self.accessors: list[dict[str, Any]] = []
        self.meshes: list[dict[str, Any]] = []

    def add_view(self, data: bytes, *, stride: int | None = None) -> int:
        self.bin.extend(b"\x00" * ((-len(self.bin)) % 4))
        view: dict[str, Any] = {"buffer": 0, "byteOffset": len(self.bin), "byteLength": len(data)}
        if stride:
            view["byteStride"] = stride
        self.bin.extend(data)
        self.buffer_views.append(view)
        return len(self.buffer_views) - 1

    def add_raw_accessor(self, **fields: Any) -> int:
        self.accessors.append(fields)
        return len(self.accessors) - 1

    def add_accessor(
        self,
        values: np.ndarray,
        *,
        component_type: int = FLOAT,
        normalized: bool = False,
        name: str | None = None,
    ) -> int:
        values = np.asarray(values)
        if values.ndim == 1:
            values = values[:, None]
        view = self.add_view(values.astype(_DTYPES[component_type]).tobytes())
        fields: dict[str, Any] = {
            "bufferView": view,
            "componentType": component_type,
            "count": len(values),
            "type": _TYPES[values.shape[1]],
        }
        if normalized:
            fields["normalized"] = True
        if name is not None:
            fields["name"] = name
        return self.add_raw_accessor(**fields)

    def add_sparse_accessor(self, dense: np.ndarray, *, name: str | None = None) -> int:
        """Encode a VEC3 float accessor as sparse (no base bufferView)."""
        dense = np.asarray(dense, dtype=np.float64)
        nonzero = np.flatnonzero(np.any(dense != 0, axis=1))
        fields: dict[str, Any] = {
            "componentType": FLOAT,
            "count": len(dense),
            "type": "VEC3",
        }
        if len(nonzero):
            fields["sparse"] = {
                "count": len(nonzero),
                "indices": {
                    "bufferView": self.add_view(nonzero.astype("<u2").tobytes()),
                    "componentType": UNSIGNED_SHORT,
                },
                "values": {"bufferView": self.add_view(dense[nonzero].astype("<f4").tobytes())},
            }
        if name is not None:
            fields["name"] = name
        return self.add_raw_accessor(**fields)

    def add_mesh(self, primitives: list[dict[str, Any]], **fields: Any) -> int:
        self.meshes.append({"primitives": primitives, **fields})
        return len(self.meshes) - 1

    def to_bytes(self) -> bytes:
        doc: dict[str, Any] = {
            "asset": {"version": "2.0", "generator": "tests"},
            "buffers": [{"byteLength": len(self.bin)}],
            "bufferViews": self.buffer_views,
            "accessors": self.accessors,
            "meshes": self.meshes,
            "nodes": [{"mesh": i} for i in range(len(self.meshes))],
            "scenes": [{"nodes": list(range(len(self.meshes)))}],
            "scene": 0,
        }
        json_chunk = _pad4(json.dumps(doc).encode("utf-8"), b" ")
        bin_chunk = _pad4(self.bin)
        total = 12 + 8 + len(json_chunk) + 8 + len(bin_chunk)
        return b"".join(
            [
                struct.pack("<III", 0x46546C67, 2, total),
                struct.pack("<II", len(json_chunk), 0x4E4F534A),
                json_chunk,
                struct.pack("<II", len(bin_chunk), 0x004E4942),
                bin_chunk,
            ]
        )

    def write(self, path: Path) -> Path:
        path.write_bytes(self.to_bytes())
        return path


def make_morph_glb(
    path: Path,
    base: np.ndarray,
    targets: Sequence[np.ndarray],
    *,
    names: Sequence[str] | None = None,
    names_location: str = "mesh",  # "mesh" | "primitive" | "accessor" | "none"
    sparse: bool = False,
) -> Path:
    """Write a single-mesh, single-primitive GLB with the given morph targets."""
    builder = GlbBuilder()
    position = builder.add_accessor(base)
    target_refs = []
    for i, delta in enumerate(targets):
        acc_name = names[i] if names is not None and names_location == "accessor" else None
        if sparse:
            acc = builder.add_sparse_accessor(delta, name=acc_name)
        else:
            acc = builder.add_accessor(delta, name=acc_name)
        target_refs.append({"POSITION": acc})

    primitive: dict[str, Any] = {"attributes": {"POSITION": position}, "targets": target_refs}
    mesh_fields: dict[str, Any] = {"name": "TestMesh"}
    if names is not None and names_location == "mesh":
        mesh_fields["extras"] = {"targetNames": list(names)}
    if names is not None and names_location == "primitive":
        primitive["extras"] = {"targetNames": list(names)}
    builder.add_mesh([primitive], **mesh_fields)
    return builder.write(path)
