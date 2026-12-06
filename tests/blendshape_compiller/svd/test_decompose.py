from __future__ import annotations

import logging

import numpy as np
import pytest

from blendshape_compiller.svd.decompose import save_npz, truncated_svd
from blendshape_compiller.svd.gltf import load_glb
from blendshape_compiller.svd.morph import extract_morph_targets

from .glb_builder import make_morph_glb

TOL = 1e-10


def _glb_matrix(tmp_path, targets) -> np.ndarray:
    v = len(targets[0])
    path = make_morph_glb(tmp_path / "t.glb", np.zeros((v, 3)), targets)
    return extract_morph_targets(load_glb(path)).to_matrix()


def _random_targets(k: int, v: int, seed: int = 0) -> list[np.ndarray]:
    rng = np.random.default_rng(seed)
    return [rng.normal(scale=0.01, size=(v, 3)) for _ in range(k)]


def test_reconstruction_from_glb(tmp_path) -> None:
    a = _glb_matrix(tmp_path, _random_targets(k=6, v=40))
    result = truncated_svd(a)
    assert result.U.dtype == result.S.dtype == result.Vt.dtype == np.float64
    np.testing.assert_allclose(result.reconstruct(), a, rtol=0, atol=TOL)
    np.testing.assert_allclose((result.U * result.S) @ result.Vt, a, rtol=0, atol=TOL)


def test_zero_rcond_full_rank_for_independent_targets(tmp_path) -> None:
    a = _glb_matrix(tmp_path, _random_targets(k=7, v=30))
    result = truncated_svd(a, rcond=0.0)
    assert result.rank == a.shape[1] == 7
    assert result.discarded == 0
    assert result.U.shape == (90, 7) and result.Vt.shape == (7, 7)


def test_duplicate_target_reduces_rank(tmp_path, caplog) -> None:
    targets = _random_targets(k=4, v=30)
    targets.append(targets[1].copy())  # two identical targets
    a = _glb_matrix(tmp_path, targets)

    with caplog.at_level(logging.INFO, logger="blendshape_compiller.svd"):
        result = truncated_svd(a)  # default rcond=1e-10
    assert result.rank == 4
    assert result.discarded == 1
    assert "discarded 1 of 5" in caplog.text
    # Dropping a ~1e-17 singular value does not hurt the reconstruction.
    np.testing.assert_allclose(result.reconstruct(), a, rtol=0, atol=TOL)


def test_threshold_is_relative_to_largest_singular_value() -> None:
    rng = np.random.default_rng(3)
    q_left, _ = np.linalg.qr(rng.normal(size=(12, 3)))
    q_right, _ = np.linalg.qr(rng.normal(size=(3, 3)))
    s = np.array([5.0, 5e-3, 5e-12])
    a = (q_left * s) @ q_right.T

    assert truncated_svd(a, rcond=1e-10).rank == 2  # 5e-12 < 1e-10 * 5
    assert truncated_svd(a, rcond=1e-2).rank == 1  # 5e-3 < 1e-2 * 5
    assert truncated_svd(a, rcond=0.0).rank == 3
    # Singular values are accurate to ~eps * S[0] in absolute terms.
    np.testing.assert_allclose(truncated_svd(a, rcond=0.0).S, s, rtol=0, atol=1e-14)


def test_pinv_matches_numpy() -> None:
    a = np.column_stack([t.reshape(-1) for t in _random_targets(k=5, v=20, seed=7)])
    result = truncated_svd(a)
    pinv = result.pinv()
    assert pinv.shape == (5, 60)
    np.testing.assert_allclose(pinv, np.linalg.pinv(a), rtol=1e-9, atol=1e-9)
    np.testing.assert_allclose(pinv @ a, np.eye(5), rtol=0, atol=TOL)


def test_pinv_of_rank_deficient_matrix_matches_numpy() -> None:
    cols = [t.reshape(-1) for t in _random_targets(k=3, v=10, seed=11)]
    a = np.column_stack(cols + [cols[0] + cols[2]])
    result = truncated_svd(a)
    assert result.rank == 3
    np.testing.assert_allclose(result.pinv(), np.linalg.pinv(a, rcond=1e-10), atol=1e-8)


def test_zero_matrix_has_rank_zero() -> None:
    result = truncated_svd(np.zeros((9, 2)), rcond=0.0)
    assert result.rank == 0
    assert result.U.shape == (9, 0) and result.Vt.shape == (0, 2)
    np.testing.assert_array_equal(result.reconstruct(), np.zeros((9, 2)))


@pytest.mark.parametrize("rcond", [-1e-3, float("nan"), float("inf")])
def test_invalid_rcond(rcond: float) -> None:
    with pytest.raises(ValueError, match="rcond"):
        truncated_svd(np.eye(3), rcond=rcond)


def test_save_npz_round_trip(tmp_path) -> None:
    a = np.column_stack([t.reshape(-1) for t in _random_targets(k=3, v=4)])
    result = truncated_svd(a)
    path = save_npz(tmp_path / "out.svd.npz", result, ["a", "b", "c"], include_pinv=True)
    assert path.name == "out.svd.npz"
    with np.load(path, allow_pickle=False) as data:
        assert set(data.files) == {"U", "S", "Vt", "SVt", "names", "rank", "rcond", "pinv"}
        assert data["names"].tolist() == ["a", "b", "c"]
        assert int(data["rank"]) == 3
        np.testing.assert_array_equal(data["pinv"], result.pinv())
        np.testing.assert_array_equal(data["SVt"], result.S[:, None] * result.Vt)
        # ‖A·x‖ == ‖SVt·x‖: the projection onto U drops nothing.
        x = np.array([0.3, -1.2, 0.7])
        assert np.isclose(np.linalg.norm(a @ x), np.linalg.norm(data["SVt"] @ x), rtol=1e-12)


def test_save_npz_rejects_wrong_name_count(tmp_path) -> None:
    result = truncated_svd(np.eye(3))
    with pytest.raises(ValueError, match="names"):
        save_npz(tmp_path / "x.npz", result, ["a"])
