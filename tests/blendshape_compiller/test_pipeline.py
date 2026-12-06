from __future__ import annotations

import json
import struct
from pathlib import Path

import numpy as np

import pytest

from blendshape_compiller.blender.export_glb import (
    GlbExportConfig,
    GlbPrecision,
    run as run_export_glb,
)
from blendshape_compiller.face.decompose import DecomposeConfig, run as run_decompose
from blendshape_compiller.face.mappings import ONE_TO_ONE_MAPPINGS, SPLIT_GROUPS
from blendshape_compiller.face.verify import VerifyConfig, run as run_verify
from blendshape_compiller.svd.gltf import load_glb
from blendshape_compiller.svd.morph import extract_morph_targets
from blendshape_compiller.tongue.extract import TongueExtractConfig, run as run_tongue_extract


def _build_synthetic_face_grid_with_mouth_hole(
    extra_verts: int = 8, extra_faces: int = 4
) -> tuple[list[tuple[float, float, float]], list[tuple[float, float]], list[list[int]]]:
    """Create a synthetic quad face grid (-3..3 x -3..3) with a 2x2 mouth hole in the center."""
    nx, ny = 7, 7
    verts: list[tuple[float, float, float]] = []
    uvs: list[tuple[float, float]] = []
    for j in range(ny):
        for i in range(nx):
            x = float(i - 3)
            y = float(j - 3) - 0.5
            z = 0.2 * np.cos(x * 0.3)
            verts.append((x, y, float(z)))
            uvs.append((i / (nx - 1), j / (ny - 1)))

    faces: list[list[int]] = []
    for j in range(ny - 1):
        for i in range(nx - 1):
            if i in (2, 3) and j in (2, 3):
                continue
            v00 = j * nx + i
            v10 = j * nx + (i + 1)
            v11 = (j + 1) * nx + (i + 1)
            v01 = (j + 1) * nx + i
            faces.append([v00, v10, v11, v01])

    base_count = len(verts)
    for k in range(extra_verts):
        verts.append((10.0 + k * 0.1, 0.0, 0.0))
        uvs.append((0.0, 0.0))
    for k in range(extra_faces):
        a = base_count + (k % max(1, extra_verts - 2))
        faces.append([a, a + 1, a + 2])

    return verts, uvs, faces


def _write_obj(
    path: Path,
    verts: list[tuple[float, float, float]],
    uvs: list[tuple[float, float]],
    faces: list[list[int]],
) -> None:
    with path.open("w", encoding="utf-8") as f:
        f.write("mtllib face.mtl\n")
        for x, y, z in verts:
            f.write(f"v {x:.7f} {y:.7f} {z:.7f}\n")
        for u, v in uvs:
            f.write(f"vt {u:.6f} {v:.6f}\n")
        f.write("g face\nusemtl skin\ns 1\n")
        for face in faces:
            f.write("f " + " ".join(f"{v + 1}/{v + 1}" for v in face) + "\n")


def test_face_decompose_verify_and_glb(tmp_path: Path) -> None:
    raw_dir = tmp_path / "raw_face"
    dec_dir = tmp_path / "decomposed"
    glb_path = tmp_path / "out.glb"
    raw_dir.mkdir()
    (raw_dir / "face.mtl").write_text("newmtl skin\n", encoding="utf-8")

    verts, uvs, faces = _build_synthetic_face_grid_with_mouth_hole(extra_verts=6, extra_faces=4)
    face_verts_count = 49
    face_faces_count = len(faces) - 4

    neutral = np.asarray(verts, dtype=np.float64)
    _write_obj(raw_dir / "generic_neutral_mesh.obj", verts, uvs, faces)

    def write_delta_obj(stem: str, mask_fn, disp=(0.0, 0.1, 0.2)) -> None:
        arr = neutral.copy()
        for idx, (x, y, z) in enumerate(verts):
            if idx < face_verts_count and mask_fn(x, y, z):
                arr[idx] += np.asarray(disp)
        _write_obj(raw_dir / f"{stem}.obj", [tuple(r) for r in arr], uvs, faces)

    write_delta_obj(
        "mouthSmile_L", lambda x, y, z: x > 0.5 and -1.5 <= y <= 0.5, (0.05, 0.1, 0.0)
    )
    write_delta_obj(
        "mouthRollUpper", lambda x, y, z: abs(x) <= 1.5 and 0.0 <= y <= 1.5, (0.0, -0.05, -0.05)
    )
    write_delta_obj(
        "mouthRollLower", lambda x, y, z: abs(x) <= 1.5 and -2.0 <= y <= -0.5, (0.0, 0.05, -0.05)
    )
    write_delta_obj(
        "mouthFunnel", lambda x, y, z: abs(x) <= 2.0 and -2.0 <= y <= 1.5, (0.0, 0.0, 0.15)
    )
    write_delta_obj(
        "mouthPucker", lambda x, y, z: abs(x) <= 2.0 and -2.0 <= y <= 1.5, (-0.05, 0.0, 0.1)
    )
    write_delta_obj(
        "mouthLeft", lambda x, y, z: abs(x) <= 2.0 and -2.0 <= y <= 1.5, (0.12, 0.0, 0.0)
    )
    write_delta_obj(
        "mouthRight", lambda x, y, z: abs(x) <= 2.0 and -2.0 <= y <= 1.5, (-0.12, 0.0, 0.0)
    )
    write_delta_obj("browDown_L", lambda x, y, z: x > 0.0 and y > 1.5, (0.0, -0.1, 0.0))
    write_delta_obj("browDown_R", lambda x, y, z: x < 0.0 and y > 1.5, (0.0, -0.1, 0.0))
    for src_stem, _ in ONE_TO_ONE_MAPPINGS[:5]:
        if src_stem != "mouthSmile_L":
            write_delta_obj(src_stem, lambda x, y, z: y > 1.0, (0.0, 0.02, 0.0))

    run_decompose(
        DecomposeConfig(
            input_dir=raw_dir,
            output_dir=dec_dir,
            max_verts=face_verts_count,
            max_faces=face_faces_count,
        )
    )
    assert (dec_dir / "face.mtl").is_file()
    for _, parts in SPLIT_GROUPS:
        for p in parts:
            assert (dec_dir / f"{p}.obj").is_file()

    report = run_verify(
        VerifyConfig(
            input_dir=raw_dir,
            decomposed_dir=dec_dir,
            max_verts=face_verts_count,
            max_faces=face_faces_count,
            tolerance=1e-12,
        )
    )
    assert report.neutral_verts == face_verts_count
    assert report.neutral_faces == face_faces_count
    assert report.global_max_err <= 1e-12
    assert len(report.split_errors) == len(SPLIT_GROUPS)

    run_export_glb(GlbExportConfig(input_dir=dec_dir, output_glb=glb_path))
    data = glb_path.read_bytes()
    assert len(data) % 4 == 0
    magic, version, total_len = struct.unpack("<4sII", data[:12])
    assert magic == b"glTF"
    assert version == 2
    assert total_len == len(data)

    json_len, json_type = struct.unpack("<I4s", data[12:20])
    assert json_type == b"JSON"
    doc = json.loads(data[20 : 20 + json_len].decode("utf-8"))
    prim = doc["meshes"][0]["primitives"][0]
    assert "TEXCOORD_0" in prim["attributes"]
    assert len(prim["targets"]) == len(doc["meshes"][0]["extras"]["targetNames"])
    assert len(prim["targets"]) >= 20


def test_tongue_extract_from_synthetic_ma_and_npz(tmp_path: Path) -> None:
    npz_path = tmp_path / "bs_tongue.npz"
    ma_path = tmp_path / "claire_arkit_v2_topo1.ma"
    out_dir = tmp_path / "tongue_out"

    neutral = np.array(
        [[0.0, 0.0, 0.0], [1.0, 0.0, 0.0], [1.0, 0.0, 1.0], [0.0, 0.0, 1.0]],
        dtype=np.float32,
    )
    tongue_out = np.array(
        [[0.0, 0.0, 0.5], [0.0, 0.0, 0.5], [0.0, 0.0, 1.0], [0.0, 0.0, 1.0]],
        dtype=np.float32,
    )
    np.savez(
        npz_path,
        neutral=neutral,
        poseNames=np.array(["neutral", "tongueOut"]),
        tongueOut=tongue_out,
    )

    ma_content = """//Maya ASCII 2022 scene
createNode mesh -n "tongueShape" -p "tongue";
    setAttr -s 4 ".vt[0:3]" 0 0 0 1 0 0 1 0 1 0 0 1;
    setAttr -s 4 ".ed[0:3]" 0 1 0 1 2 0 2 3 0 3 0 0;
    setAttr -s 1 ".fc[0]" -type "polyFaces"
        f 4 0 1 2 3;
"""
    ma_path.write_text(ma_content, encoding="utf-8")

    written = run_tongue_extract(
        TongueExtractConfig(npz_path=npz_path, ma_path=ma_path, output_dir=out_dir, scale=1.0)
    )
    assert len(written) == 2
    assert (out_dir / "neutral.obj").is_file()
    tongue_obj = (out_dir / "tongueOut.obj").read_text(encoding="utf-8")
    assert "f 1 2 3 4" in tongue_obj
    assert "v 0.0 0.0 2.0" in tongue_obj


def _write_plain_obj(path: Path, verts: np.ndarray, faces: list[list[int]]) -> None:
    lines = [f"v {x!r} {y!r} {z!r}" for x, y, z in verts.tolist()]
    lines += ["f " + " ".join(str(v + 1) for v in face) for face in faces]
    path.write_text("\n".join(lines) + "\n", encoding="utf-8")


@pytest.mark.parametrize("precision", list(GlbPrecision))
def test_glb_morph_deltas_are_computed_in_float64(tmp_path: Path, precision: GlbPrecision) -> None:
    # Large absolute coordinates + tiny deltas: casting positions to float32
    # before subtracting would wipe the delta out completely.
    base = np.array([[1000.0, 0.0, 0.0], [1001.0, 0.0, 0.0], [1000.0, 1.0, 0.0]])
    delta = np.array([[1e-7, -3e-9, 0.0], [0.0, 2.5e-8, 0.0], [0.0, 0.0, 1e-10]])
    faces = [[0, 1, 2]]
    _write_plain_obj(tmp_path / "neutral.obj", base, faces)
    _write_plain_obj(tmp_path / "Shape.obj", base + delta, faces)

    glb_path = tmp_path / "out.glb"
    run_export_glb(
        GlbExportConfig(tmp_path, glb_path, "neutral.obj", precision=precision)
    )
    doc = load_glb(glb_path)
    assert doc.json["asset"]["extras"]["floatPrecision"] == precision.value
    pos_acc = doc.json["meshes"][0]["primitives"][0]["attributes"]["POSITION"]
    expected_type = 5126 if precision is GlbPrecision.F32 else 5130
    assert doc.json["accessors"][pos_acc]["componentType"] == expected_type
    for view in doc.json["bufferViews"]:
        assert view.get("byteOffset", 0) % precision.dtype.itemsize == 0
    # The BIN chunk payload itself starts aligned in the file, too.
    raw = glb_path.read_bytes()
    json_len = struct.unpack("<I", raw[12:16])[0]
    assert (20 + json_len + 8) % precision.dtype.itemsize == 0

    got = extract_morph_targets(doc).deltas[0]
    exact = (base + delta) - base
    if precision is GlbPrecision.F64:
        np.testing.assert_array_equal(got, exact)
        np.testing.assert_array_equal(doc.read_accessor(pos_acc), base)
    else:
        # One float32 rounding of the delta itself (relative ~6e-8).
        np.testing.assert_allclose(got, exact, rtol=1e-7, atol=0.0)
