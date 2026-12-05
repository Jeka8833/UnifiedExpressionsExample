from __future__ import annotations

import numpy as np
import pytest

from blendshape_compiller.svd.gltf import GltfError, load_glb
from blendshape_compiller.svd.morph import extract_morph_targets

from .glb_builder import GlbBuilder, make_morph_glb

RNG = np.random.default_rng(1234)
NAMES = ("JawOpen", "MouthLeft", "MouthRight")


def _targets(k: int = 3, v: int = 5) -> list[np.ndarray]:
    # Round through float32: that's what the GLB stores.
    return [RNG.normal(size=(v, 3)).astype(np.float32).astype(np.float64) for _ in range(k)]


def test_matrix_layout(tmp_path) -> None:
    targets = _targets()
    path = make_morph_glb(tmp_path / "m.glb", np.zeros((5, 3)), targets, names=NAMES)
    morph = extract_morph_targets(load_glb(path))
    a = morph.to_matrix()

    assert a.shape == (5 * 3, 3)
    assert a.dtype == np.float64
    for k, delta in enumerate(targets):
        np.testing.assert_array_equal(a[:, k], delta.reshape(-1))
        # x0, y0, z0, x1, ...
        np.testing.assert_array_equal(a[0:3, k], delta[0])
        np.testing.assert_array_equal(a[3:6, k], delta[1])


def test_sparse_targets_match_dense(tmp_path) -> None:
    targets = _targets(v=8)
    for t in targets:
        t[::2] = 0.0  # make them genuinely sparse
    dense = make_morph_glb(tmp_path / "d.glb", np.zeros((8, 3)), targets)
    sparse = make_morph_glb(tmp_path / "s.glb", np.zeros((8, 3)), targets, sparse=True)
    np.testing.assert_array_equal(
        extract_morph_targets(load_glb(dense)).to_matrix(),
        extract_morph_targets(load_glb(sparse)).to_matrix(),
    )


@pytest.mark.parametrize("location", ["mesh", "primitive", "accessor"])
def test_target_names(tmp_path, location: str) -> None:
    path = make_morph_glb(
        tmp_path / "n.glb", np.zeros((5, 3)), _targets(), names=NAMES, names_location=location
    )
    assert extract_morph_targets(load_glb(path)).names == NAMES


def test_target_names_fall_back_to_indices(tmp_path) -> None:
    path = make_morph_glb(tmp_path / "n.glb", np.zeros((5, 3)), _targets(), names=None)
    assert extract_morph_targets(load_glb(path)).names == ("0", "1", "2")


def test_mismatched_target_names_are_ignored(tmp_path) -> None:
    path = make_morph_glb(tmp_path / "n.glb", np.zeros((5, 3)), _targets(), names=NAMES[:2])
    assert extract_morph_targets(load_glb(path)).names == ("0", "1", "2")


def _two_primitive_glb(tmp_path):
    builder = GlbBuilder()
    t_a = _targets(k=2, v=3)
    t_b = _targets(k=2, v=4)
    prims = []
    for targets in (t_a, t_b):
        pos = builder.add_accessor(np.zeros((len(targets[0]), 3)))
        prims.append(
            {
                "attributes": {"POSITION": pos},
                "targets": [{"POSITION": builder.add_accessor(t)} for t in targets],
            }
        )
    builder.add_mesh(prims, name="Multi", extras={"targetNames": ["a", "b"]})
    return builder.write(tmp_path / "multi.glb"), t_a, t_b


def test_primitives_are_concatenated(tmp_path) -> None:
    path, t_a, t_b = _two_primitive_glb(tmp_path)
    morph = extract_morph_targets(load_glb(path))
    assert morph.vertex_count == 7
    for k in range(2):
        np.testing.assert_array_equal(morph.deltas[k], np.vstack([t_a[k], t_b[k]]))


def test_target_without_position_is_zero(tmp_path) -> None:
    builder = GlbBuilder()
    pos = builder.add_accessor(np.zeros((2, 3)))
    delta = builder.add_accessor(np.ones((2, 3)))
    builder.add_mesh(
        [{"attributes": {"POSITION": pos}, "targets": [{"POSITION": delta}, {"NORMAL": delta}]}]
    )
    morph = extract_morph_targets(load_glb(builder.write(tmp_path / "x.glb")))
    np.testing.assert_array_equal(morph.to_matrix(), np.column_stack([np.ones(6), np.zeros(6)]))


def _multi_mesh_glb(tmp_path):
    builder = GlbBuilder()
    for name, value in (("Face", 1.0), ("Tongue", 2.0)):
        pos = builder.add_accessor(np.zeros((2, 3)))
        delta = builder.add_accessor(np.full((2, 3), value))
        builder.add_mesh(
            [{"attributes": {"POSITION": pos}, "targets": [{"POSITION": delta}]}], name=name
        )
    return load_glb(builder.write(tmp_path / "multi_mesh.glb"))


def test_several_meshes_require_selection(tmp_path) -> None:
    doc = _multi_mesh_glb(tmp_path)
    with pytest.raises(GltfError, match="several meshes"):
        extract_morph_targets(doc)
    assert extract_morph_targets(doc, "Tongue").deltas.max() == 2.0
    assert extract_morph_targets(doc, 0).deltas.max() == 1.0
    with pytest.raises(GltfError, match="no mesh named"):
        extract_morph_targets(doc, "Eyes")


def test_mesh_without_targets(tmp_path) -> None:
    builder = GlbBuilder()
    pos = builder.add_accessor(np.zeros((2, 3)))
    builder.add_mesh([{"attributes": {"POSITION": pos}}])
    with pytest.raises(GltfError, match="no mesh with morph targets"):
        extract_morph_targets(load_glb(builder.write(tmp_path / "x.glb")))
