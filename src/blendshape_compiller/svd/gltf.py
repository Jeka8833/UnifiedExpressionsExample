"""Minimal glTF 2.0 binary (.glb) reader.

Only what is needed to read morph targets is implemented: the GLB container
(header + JSON chunk + BIN chunk), buffers, buffer views and accessors
(including strided, normalized and sparse accessors).

Spec: https://registry.khronos.org/glTF/specs/2.0/glTF-2.0.html
"""

from __future__ import annotations

import base64
import json
import struct
from dataclasses import dataclass
from pathlib import Path
from typing import Any
from urllib.parse import unquote

import numpy as np

GLB_MAGIC = 0x46546C67  # b"glTF"
GLB_VERSION = 2
CHUNK_JSON = 0x4E4F534A  # b"JSON"
CHUNK_BIN = 0x004E4942  # b"BIN\0"

_HEADER = struct.Struct("<III")
_CHUNK_HEADER = struct.Struct("<II")

# componentType -> little-endian numpy dtype
COMPONENT_DTYPES: dict[int, np.dtype] = {
    5120: np.dtype("<i1"),  # BYTE
    5121: np.dtype("<u1"),  # UNSIGNED_BYTE
    5122: np.dtype("<i2"),  # SHORT
    5123: np.dtype("<u2"),  # UNSIGNED_SHORT
    5125: np.dtype("<u4"),  # UNSIGNED_INT
    5126: np.dtype("<f4"),  # FLOAT
    # Non-standard GL_DOUBLE, written by `export_glb --precision f64`.
    5130: np.dtype("<f8"),  # DOUBLE
}

FLOAT_COMPONENT_TYPES = frozenset({5126, 5130})

# accessor.type -> number of components.
# Matrix types are omitted: they need per-column alignment padding and never
# appear in morph targets.
TYPE_COMPONENTS: dict[str, int] = {"SCALAR": 1, "VEC2": 2, "VEC3": 3, "VEC4": 4}


class GltfError(ValueError):
    """Raised when a file is not a valid / supported glTF binary."""


@dataclass(frozen=True)
class GltfDocument:
    """Parsed glTF: the JSON document plus the raw bytes of every buffer."""

    json: dict[str, Any]
    buffers: tuple[bytes, ...]

    def accessor(self, index: int) -> dict[str, Any]:
        accessors = self.json.get("accessors", [])
        if not 0 <= index < len(accessors):
            raise GltfError(f"accessor index {index} out of range (have {len(accessors)})")
        return accessors[index]

    def read_accessor(self, index: int) -> np.ndarray:
        """Decode an accessor into a float64 array of shape ``(count, components)``.

        Normalized integer accessors are mapped to [-1, 1] / [0, 1] as the spec
        requires; sparse substitutions are applied on top of the dense base.
        """
        acc = self.accessor(index)
        try:
            component_type = int(acc["componentType"])
            count = int(acc["count"])
            acc_type = acc["type"]
        except KeyError as exc:
            raise GltfError(f"accessor {index} is missing required field {exc}") from None
        if acc_type not in TYPE_COMPONENTS:
            raise GltfError(f"accessor {index}: unsupported type {acc_type!r}")
        n_comp = TYPE_COMPONENTS[acc_type]
        normalized = bool(acc.get("normalized", False))

        if "bufferView" in acc:
            raw = self._read_view(
                acc["bufferView"],
                int(acc.get("byteOffset", 0)),
                component_type,
                count,
                n_comp,
                allow_stride=True,
            )
            values = _to_float64(raw, component_type, normalized)
        else:
            # Spec: an accessor without a bufferView is initialised with zeros.
            values = np.zeros((count, n_comp), dtype=np.float64)

        sparse = acc.get("sparse")
        if sparse is not None:
            self._apply_sparse(index, sparse, values, component_type, n_comp, normalized)
        return values

    # ------------------------------------------------------------------ internals

    def _apply_sparse(
        self,
        acc_index: int,
        sparse: dict[str, Any],
        values: np.ndarray,
        component_type: int,
        n_comp: int,
        normalized: bool,
    ) -> None:
        sparse_count = int(sparse["count"])
        if sparse_count == 0:
            return
        idx_info, val_info = sparse["indices"], sparse["values"]
        idx_type = int(idx_info["componentType"])
        if idx_type not in (5121, 5123, 5125):
            raise GltfError(f"accessor {acc_index}: invalid sparse index type {idx_type}")
        indices = self._read_view(
            idx_info["bufferView"],
            int(idx_info.get("byteOffset", 0)),
            idx_type,
            sparse_count,
            1,
            allow_stride=False,
        )[:, 0].astype(np.int64)
        if indices.min() < 0 or indices.max() >= len(values):
            raise GltfError(f"accessor {acc_index}: sparse index out of range")
        raw = self._read_view(
            val_info["bufferView"],
            int(val_info.get("byteOffset", 0)),
            component_type,
            sparse_count,
            n_comp,
            allow_stride=False,
        )
        values[indices] = _to_float64(raw, component_type, normalized)

    def _read_view(
        self,
        view_index: int,
        byte_offset: int,
        component_type: int,
        count: int,
        n_comp: int,
        *,
        allow_stride: bool,
    ) -> np.ndarray:
        dtype = COMPONENT_DTYPES.get(component_type)
        if dtype is None:
            raise GltfError(f"unsupported componentType {component_type}")
        views = self.json.get("bufferViews", [])
        if not 0 <= view_index < len(views):
            raise GltfError(f"bufferView index {view_index} out of range (have {len(views)})")
        view = views[view_index]
        buffer_index = int(view["buffer"])
        if not 0 <= buffer_index < len(self.buffers):
            raise GltfError(f"buffer index {buffer_index} out of range")
        buf = self.buffers[buffer_index]
        view_start = int(view.get("byteOffset", 0))
        view_len = int(view["byteLength"])
        if view_start + view_len > len(buf):
            raise GltfError(f"bufferView {view_index} exceeds buffer {buffer_index} length")
        data = memoryview(buf)[view_start : view_start + view_len]

        elem_size = dtype.itemsize * n_comp
        stride = int(view.get("byteStride", 0)) if allow_stride else 0
        stride = stride or elem_size
        if stride < elem_size:
            raise GltfError(f"bufferView {view_index}: byteStride {stride} < element {elem_size}")
        if count == 0:
            return np.zeros((0, n_comp), dtype=dtype)
        needed = byte_offset + stride * (count - 1) + elem_size
        if byte_offset < 0 or needed > view_len:
            raise GltfError(
                f"bufferView {view_index}: accessor needs {needed} bytes, view has {view_len}"
            )
        arr = np.ndarray(
            shape=(count, n_comp),
            dtype=dtype,
            buffer=data,
            offset=byte_offset,
            strides=(stride, dtype.itemsize),
        )
        return arr.copy()  # detach from the source buffer and make contiguous


def _to_float64(raw: np.ndarray, component_type: int, normalized: bool) -> np.ndarray:
    out = raw.astype(np.float64)
    if normalized and component_type not in FLOAT_COMPONENT_TYPES:
        info = np.iinfo(raw.dtype)
        out /= info.max
        if info.min < 0:  # signed: max(c / MAX, -1.0)
            np.maximum(out, -1.0, out=out)
    return out


def parse_glb(data: bytes, base_dir: Path | None = None) -> GltfDocument:
    """Parse the bytes of a .glb file.

    ``base_dir`` is used to resolve buffers that reference external files.
    """
    if len(data) < _HEADER.size:
        raise GltfError("file too small for a GLB header")
    magic, version, length = _HEADER.unpack_from(data, 0)
    if magic != GLB_MAGIC:
        raise GltfError("not a glTF binary (bad magic)")
    if version != GLB_VERSION:
        raise GltfError(f"unsupported GLB version {version} (expected {GLB_VERSION})")
    if length > len(data):
        raise GltfError(f"truncated GLB: header says {length} bytes, got {len(data)}")

    document: dict[str, Any] | None = None
    bin_chunk: bytes | None = None
    offset = _HEADER.size
    while offset + _CHUNK_HEADER.size <= length:
        chunk_len, chunk_type = _CHUNK_HEADER.unpack_from(data, offset)
        start = offset + _CHUNK_HEADER.size
        end = start + chunk_len
        if end > length:
            raise GltfError("truncated GLB chunk")
        if document is None:
            if chunk_type != CHUNK_JSON:
                raise GltfError("first GLB chunk must be JSON")
            try:
                document = json.loads(bytes(data[start:end]).decode("utf-8"))
            except (UnicodeDecodeError, json.JSONDecodeError) as exc:
                raise GltfError(f"invalid JSON chunk: {exc}") from None
        elif chunk_type == CHUNK_BIN and bin_chunk is None:
            bin_chunk = bytes(data[start:end])
        # Unknown chunk types must be ignored per spec.
        offset = end
    if document is None:
        raise GltfError("GLB has no JSON chunk")

    buffers = []
    for i, buf in enumerate(document.get("buffers", [])):
        uri = buf.get("uri")
        if uri is None:
            if i != 0 or bin_chunk is None:
                raise GltfError(f"buffer {i} has no uri and no GLB BIN chunk backs it")
            content = bin_chunk
        else:
            content = _load_uri(uri, base_dir)
        if len(content) < int(buf.get("byteLength", 0)):
            raise GltfError(f"buffer {i} is shorter than its byteLength")
        buffers.append(content)
    return GltfDocument(json=document, buffers=tuple(buffers))


def _load_uri(uri: str, base_dir: Path | None) -> bytes:
    if uri.startswith("data:"):
        header, _, payload = uri.partition(",")
        if not header.endswith(";base64"):
            raise GltfError("only base64 data URIs are supported")
        return base64.b64decode(payload)
    if base_dir is None:
        raise GltfError(f"external buffer {uri!r} cannot be resolved without a base directory")
    return (base_dir / unquote(uri)).read_bytes()


def load_glb(path: str | Path) -> GltfDocument:
    """Read and parse a .glb file from disk."""
    path = Path(path)
    return parse_glb(path.read_bytes(), base_dir=path.parent)
