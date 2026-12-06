from __future__ import annotations

import mpmath
import numpy as np
import pytest

from blendshape_compiller.svd.decompose import SvdBackend, save_npz, truncated_svd
from blendshape_compiller.svd.mp_decompose import expansion_terms


def _matrix(n: int = 30, k: int = 5, seed: int = 0) -> np.ndarray:
    rng = np.random.default_rng(seed)
    a = rng.normal(scale=0.02, size=(n, k)).astype(np.float32).astype(np.float64)
    a[:, -1] = a[:, 0] + 1e-6 * a[:, 1]  # dependent up to rounding: S[-1] ~ 1e-18 * S[0]
    return a


def _reference(a: np.ndarray, dps: int = 80):
    with mpmath.workdps(dps):
        u, s, v = mpmath.svd_r(mpmath.matrix(a.tolist()), full_matrices=False)
    return u, s, v


def _sum(expansion: np.ndarray) -> np.ndarray:
    total = np.zeros(expansion.shape[1:], dtype=object)
    for term in expansion:
        total = total + np.vectorize(mpmath.mpf, otypes=[object])(term)
    return total


@pytest.mark.parametrize("digits", [20, 40])
def test_matches_mpmath_svd_to_requested_digits(digits: int) -> None:
    a = _matrix()
    res = truncated_svd(a, rcond=0.0, backend="mpmath", digits=digits, pinv=True, progress=False)
    assert res.backend is SvdBackend.MPMATH and res.rank == 5
    m = expansion_terms(digits)
    assert res.extended["U"].shape == (m, 30, 5)
    u_ref, s_ref, v_ref = _reference(a)
    tol = mpmath.mpf(10) ** -digits
    with mpmath.workdps(80):
        s = _sum(res.extended["S"])
        u = _sum(res.extended["U"])
        vt = _sum(res.extended["Vt"])
        svt = _sum(res.extended["SVt"])
        pinv = _sum(res.extended["pinv"])
        for j in range(5):
            assert abs(s[j] - s_ref[j]) <= tol * s_ref[0]
            sign = 1 if vt[j, 0] * v_ref[j, 0] > 0 else -1
            assert max(abs(sign * vt[j, c] - v_ref[j, c]) for c in range(5)) <= tol
            assert max(abs(sign * u[r, j] - u_ref[r, j]) for r in range(30)) <= tol
            svt_ref = [s_ref[j] * v_ref[j, c] for c in range(5)]
            assert max(abs(sign * svt[j, c] - svt_ref[c]) for c in range(5)) <= tol * s_ref[0]
        pinv_ref = mpmath.matrix(5, 30)  # V · diag(1/S) · Uᵀ
        for i in range(5):
            for c in range(30):
                pinv_ref[i, c] = mpmath.fsum(v_ref[j, i] * u_ref[c, j] / s_ref[j] for j in range(5))
        scale = max(abs(x) for x in pinv_ref)
        assert (
            max(abs(pinv[i, j] - pinv_ref[i, j]) for i in range(5) for j in range(30))
            <= tol * scale
        )


def test_float_part_is_close_to_scipy() -> None:
    a = _matrix(k=4)
    a[:, -1] = np.arange(30) * 0.01  # well conditioned
    mp_res = truncated_svd(a, backend="mpmath", progress=False)
    f64 = truncated_svd(a)
    np.testing.assert_allclose(mp_res.S, f64.S, rtol=1e-12)
    np.testing.assert_allclose(mp_res.reconstruct(), a, atol=1e-15)
    np.testing.assert_allclose(mp_res.pinv(), f64.pinv(), rtol=1e-9, atol=1e-9)


def test_duplicate_column_is_dropped_even_with_zero_rcond() -> None:
    a = _matrix(k=4)
    a[:, -1] = a[:, 1]
    res = truncated_svd(a, rcond=0.0, backend="mpmath", progress=False)
    assert res.rank == 3 and res.discarded == 1


def test_zero_matrix() -> None:
    res = truncated_svd(np.zeros((6, 2)), rcond=0.0, backend="mpmath", progress=False)
    assert res.rank == 0 and res.U.shape == (6, 0) and res.Vt.shape == (0, 2)


def test_save_npz_stores_only_float64_values(tmp_path) -> None:
    res = truncated_svd(_matrix(k=3), backend="mpmath", pinv=True, progress=False)
    path = save_npz(tmp_path / "x.npz", res, ["a", "b", "c"], include_pinv=True)
    with np.load(path, allow_pickle=False) as data:
        assert set(data.files) == {"U", "S", "Vt", "SVt", "names", "rank", "rcond", "pinv"}
        np.testing.assert_array_equal(data["S"], res.S)
        np.testing.assert_array_equal(data["pinv"], res.pinv())


def test_invalid_digits() -> None:
    with pytest.raises(ValueError, match="digits"):
        truncated_svd(np.eye(2), backend="mpmath", digits=0)


def test_svt_is_correctly_rounded_product() -> None:
    a = _matrix(k=4)
    res = truncated_svd(a, rcond=0.0, backend="mpmath", digits=20, progress=False)
    with mpmath.workdps(60):
        exact = _sum(res.extended["S"])[:, None] * _sum(res.extended["Vt"])
    np.testing.assert_array_equal(res.svt(), np.vectorize(float)(exact))
    f64 = truncated_svd(a, rcond=0.0)
    np.testing.assert_allclose(res.svt().T @ res.svt(), a.T @ a, rtol=0, atol=1e-15)
    np.testing.assert_allclose(np.abs(res.svt()), np.abs(f64.svt()), atol=1e-9)
