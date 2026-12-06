"""Thin SVD with relative-tolerance truncation, pseudo-inverse and .npz export."""

from __future__ import annotations

import logging
from collections.abc import Sequence
from dataclasses import dataclass, field
from enum import Enum
from pathlib import Path

import numpy as np
import scipy.linalg

log = logging.getLogger(__name__)

DEFAULT_RCOND = 1e-10
DEFAULT_DIGITS = 20


class SvdBackend(str, Enum):
    """``scipy``: LAPACK float64 (fast). ``mpmath``: ``digits`` significant digits (slow)."""

    SCIPY = "scipy"
    MPMATH = "mpmath"


@dataclass(frozen=True)
class SvdResult:
    """Truncated SVD ``A ≈ U · diag(S) · Vt``.

    Shapes: U ``(N, rank)``, S ``(rank,)``, Vt ``(rank, K)``; all float64.
    ``discarded`` is how many singular values were dropped by the threshold.

    With the mpmath backend ``extended`` maps ``"U"``, ``"S"``, ``"Vt"``, ``"SVt"`` (and
    ``"pinv"`` if requested) to float64 expansions of shape ``(m, ...)``: the
    terms sum to the high-precision value and ``[0]`` equals the plain field.
    """

    U: np.ndarray
    S: np.ndarray
    Vt: np.ndarray
    rcond: float
    threshold: float
    discarded: int
    backend: SvdBackend = SvdBackend.SCIPY
    digits: int | None = None
    extended: dict[str, np.ndarray] = field(default_factory=dict, repr=False)

    @property
    def rank(self) -> int:
        return int(self.S.shape[0])

    def reconstruct(self) -> np.ndarray:
        """Return ``U · diag(S) · Vt`` (N × K)."""
        return (self.U * self.S) @ self.Vt

    def svt(self) -> np.ndarray:
        """Return ``diag(S) · Vt`` (rank × K): ``‖A·x − A·y‖ = ‖SVt·x − SVt·y‖``.

        The mpmath backend multiplies at working precision and rounds once.
        """
        if "SVt" in self.extended:
            return self.extended["SVt"][0]
        return self.S[:, None] * self.Vt

    def pinv(self) -> np.ndarray:
        """Return the pseudo-inverse ``V · diag(1/S) · Uᵀ`` (K × N)."""
        if "pinv" in self.extended:
            return self.extended["pinv"][0]
        return (self.Vt.T / self.S) @ self.U.T


def truncated_svd(
    a: np.ndarray,
    rcond: float = DEFAULT_RCOND,
    *,
    backend: SvdBackend | str = SvdBackend.SCIPY,
    digits: int = DEFAULT_DIGITS,
    pinv: bool = False,
    progress: bool = True,
    label: str = "",
) -> SvdResult:
    """Decompose ``a`` (N × K) and drop singular values below ``rcond * S[0]``.

    ``scipy`` backend: ``scipy.linalg.svd(..., full_matrices=False,
    lapack_driver='gesvd')`` in float64. ``mpmath`` backend: see
    :mod:`blendshape_compiller.svd.mp_decompose` — ``digits`` significant digits,
    a tqdm progress bar per stage, and ``pinv`` (if requested) computed at the
    same precision. Singular values that are (numerically) zero are always
    dropped, even with ``rcond=0``, because they would make the pseudo-inverse
    infinite.
    """
    backend = SvdBackend(backend)
    if digits < 1:
        raise ValueError(f"digits must be >= 1, got {digits}")
    if not np.isfinite(rcond) or rcond < 0:
        raise ValueError(f"rcond must be a finite non-negative number, got {rcond}")
    a = np.asarray(a, dtype=np.float64)
    if a.ndim != 2 or 0 in a.shape:
        raise ValueError(f"expected a non-empty 2-D matrix, got shape {a.shape}")

    u, s, vt = scipy.linalg.svd(a, full_matrices=False, lapack_driver="gesvd")
    if backend is SvdBackend.MPMATH:
        return _mpmath_svd(a, s, rcond, digits, pinv=pinv, progress=progress, label=label)

    threshold = float(rcond * s[0])
    keep = (s >= threshold) & (s > 0)  # s is sorted descending, so keep is a prefix
    rank = int(np.count_nonzero(keep))
    discarded = s.size - rank
    _log_discarded(s, rank, threshold, rcond)

    return SvdResult(
        U=np.ascontiguousarray(u[:, :rank]),
        S=np.ascontiguousarray(s[:rank]),
        Vt=np.ascontiguousarray(vt[:rank, :]),
        rcond=float(rcond),
        threshold=threshold,
        discarded=discarded,
    )


def _mpmath_svd(
    a: np.ndarray,
    s_f64: np.ndarray,
    rcond: float,
    digits: int,
    *,
    pinv: bool,
    progress: bool,
    label: str,
) -> SvdResult:
    from blendshape_compiller.svd.mp_decompose import mp_svd

    res = mp_svd(a, rcond, digits, s_f64, pinv=pinv, progress=progress, label=label)
    rank = res["S"].shape[1]
    _log_discarded(res["s_all"], rank, res["threshold"], rcond)
    if rank:
        k = min(rank, s_f64.size)
        log.info(
            "mpmath vs scipy: max |S_mp - S_f64| / S[0] = %.3e",
            float(np.abs(res["S"][0, :k] - s_f64[:k]).max() / res["S"][0, 0]),
        )
    extended = {
        key: np.ascontiguousarray(res[key]) for key in ("U", "S", "Vt", "SVt", "pinv") if key in res
    }
    return SvdResult(
        U=extended["U"][0],
        S=extended["S"][0],
        Vt=extended["Vt"][0],
        rcond=float(rcond),
        threshold=res["threshold"],
        discarded=len(res["s_all"]) - rank,
        backend=SvdBackend.MPMATH,
        digits=digits,
        extended=extended,
    )


def _log_discarded(s: np.ndarray, rank: int, threshold: float, rcond: float) -> None:
    discarded = s.size - rank
    if discarded:
        log.info(
            "discarded %d of %d singular values below %.3e (rcond=%g * S[0]=%.6e): %s",
            discarded,
            s.size,
            threshold,
            rcond,
            s[0],
            np.array2string(s[rank:], precision=3, max_line_width=200, threshold=10),
        )
    else:
        log.info("discarded 0 of %d singular values (threshold %.3e)", s.size, threshold)


def save_npz(
    path: str | Path,
    result: SvdResult,
    names: Sequence[str],
    *,
    include_pinv: bool = False,
    matrix: np.ndarray | None = None,
    compress: bool = False,
) -> Path:
    """Write the decomposition to an ``.npz`` file.

    Keys: ``U``, ``S``, ``Vt``, ``SVt`` = diag(S)·Vt (float64), ``names`` (unicode string array —
    loadable without ``allow_pickle``), ``rank`` (int64 scalar), ``rcond``
    (float64 scalar); optional ``pinv`` (K × N) and ``A`` (N × K). With the
    mpmath backend the float64 values are the high-precision results rounded.
    """
    k = result.Vt.shape[1]
    if len(names) != k:
        raise ValueError(f"got {len(names)} names for {k} targets")

    arrays: dict[str, np.ndarray] = {
        "U": result.U,
        "S": result.S,
        "Vt": result.Vt,
        "SVt": result.svt(),
        "names": np.array(list(names), dtype=np.str_),
        "rank": np.array(result.rank, dtype=np.int64),
        "rcond": np.array(result.rcond, dtype=np.float64),
    }
    if include_pinv:
        arrays["pinv"] = result.pinv()
    if matrix is not None:
        arrays["A"] = np.asarray(matrix, dtype=np.float64)

    path = Path(path)
    path.parent.mkdir(parents=True, exist_ok=True)
    # Pass an open file so numpy does not append ".npz" to a different suffix.
    with path.open("wb") as fh:
        (np.savez_compressed if compress else np.savez)(fh, **arrays)
    return path
