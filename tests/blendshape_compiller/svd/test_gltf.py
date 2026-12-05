from __future__ import annotations

import struct

import numpy as np
import pytest

from blendshape_compiller.svd.gltf import GltfError, load_glb, parse_glb

from .glb_builder import FLOAT, SHORT, UNSIGNED_SHORT, GlbBuilder


def _doc(builder: GlbBuilder):
    return parse_glb(builder.to_bytes())


def test_reads_float_vec3_as_float64() -> None:
    values = np.arange(12, dtype=np.float32).reshape(4, 3) / 7
    builder = GlbBuilder()
    acc = builder.add_accessor(values)
    out = _doc(builder).read_accessor(acc)
    assert out.dtype == np.float64
    np.testing.assert_array_equal(out, values.astype(np.float64))


def test_interleaved_view_with_byte_stride() -> None:
    pos = np.arange(9, dtype=np.float32).reshape(3, 3)
    nrm = -np.arange(9, dtype=np.float32).reshape(3, 3) - 100
    interleaved = np.hstack([pos, nrm]).astype("<f4").tobytes()
    builder = GlbBuilder()
    view = builder.add_view(interleaved, stride=24)
    a = builder.add_raw_accessor(bufferView=view, componentType=FLOAT, count=3, type="VEC3")
    b = builder.add_raw_accessor(
        bufferView=view, byteOffset=12, componentType=FLOAT, count=3, type="VEC3"
    )
    doc = _doc(builder)
    np.testing.assert_array_equal(doc.read_accessor(a), pos)
    np.testing.assert_array_equal(doc.read_accessor(b), nrm)


def test_normalized_signed_short() -> None:
    raw = np.array([[-32768, 0, 32767], [16384, -16384, 1]], dtype=np.int16)
    builder = GlbBuilder()
    acc = builder.add_accessor(raw, component_type=SHORT, normalized=True)
    out = _doc(builder).read_accessor(acc)
    expected = np.maximum(raw / 32767.0, -1.0)
    np.testing.assert_allclose(out, expected, rtol=0, atol=0)
    assert out.min() == -1.0


def test_accessor_without_buffer_view_is_zero() -> None:
    builder = GlbBuilder()
    acc = builder.add_raw_accessor(componentType=FLOAT, count=5, type="VEC3")
    np.testing.assert_array_equal(_doc(builder).read_accessor(acc), np.zeros((5, 3)))


def test_sparse_without_base() -> None:
    dense = np.zeros((6, 3), dtype=np.float32)
    dense[1] = [1, 2, 3]
    dense[4] = [-4, 5, -6]
    builder = GlbBuilder()
    acc = builder.add_sparse_accessor(dense)
    np.testing.assert_array_equal(_doc(builder).read_accessor(acc), dense)


def test_sparse_overrides_dense_base() -> None:
    base = np.ones((4, 3), dtype=np.float32)
    builder = GlbBuilder()
    view = builder.add_view(base.tobytes())
    idx_view = builder.add_view(np.array([0, 3], dtype="<u2").tobytes())
    val_view = builder.add_view(np.array([[9, 9, 9], [7, 7, 7]], dtype="<f4").tobytes())
    acc = builder.add_raw_accessor(
        bufferView=view,
        componentType=FLOAT,
        count=4,
        type="VEC3",
        sparse={
            "count": 2,
            "indices": {"bufferView": idx_view, "componentType": UNSIGNED_SHORT},
            "values": {"bufferView": val_view},
        },
    )
    expected = base.astype(np.float64)
    expected[0] = 9
    expected[3] = 7
    np.testing.assert_array_equal(_doc(builder).read_accessor(acc), expected)


def test_accessor_overrunning_view_is_rejected() -> None:
    builder = GlbBuilder()
    view = builder.add_view(np.zeros(6, dtype="<f4").tobytes())  # 2 x VEC3
    acc = builder.add_raw_accessor(bufferView=view, componentType=FLOAT, count=3, type="VEC3")
    with pytest.raises(GltfError, match="needs"):
        _doc(builder).read_accessor(acc)


def test_unknown_chunk_is_ignored() -> None:
    builder = GlbBuilder()
    acc = builder.add_accessor(np.eye(3, dtype=np.float32))
    data = bytearray(builder.to_bytes())
    extra = struct.pack("<II", 4, 0x12345678) + b"abcd"
    data += extra
    struct.pack_into("<I", data, 8, len(data))
    np.testing.assert_array_equal(parse_glb(bytes(data)).read_accessor(acc), np.eye(3))


@pytest.mark.parametrize(
    ("mutate", "message"),
    [
        (lambda d: b"glTX" + d[4:], "magic"),
        (lambda d: d[:4] + struct.pack("<I", 1) + d[8:], "version"),
        (lambda d: d[: len(d) // 2], "truncated"),
        (lambda d: d[:6], "too small"),
    ],
)
def test_invalid_container(mutate, message: str) -> None:
    builder = GlbBuilder()
    builder.add_accessor(np.zeros((1, 3)))
    with pytest.raises(GltfError, match=message):
        parse_glb(mutate(builder.to_bytes()))


def test_load_glb_from_disk(tmp_path) -> None:
    builder = GlbBuilder()
    acc = builder.add_accessor(np.full((2, 3), 0.5, dtype=np.float32))
    path = builder.write(tmp_path / "x.glb")
    np.testing.assert_array_equal(load_glb(path).read_accessor(acc), np.full((2, 3), 0.5))
