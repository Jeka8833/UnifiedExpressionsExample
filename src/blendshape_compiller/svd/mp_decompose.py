"""High-precision SVD backend built on mpmath.

Running ``mpmath.svd_r`` on a 20 000 x 65 matrix in pure Python would take hours,
so the decomposition is split into an exact part and a small high-precision part:

1. ``A`` (float64) is converted *exactly* into Python integers ``A = A_int * 2**e``
   and the Gram matrix ``G = Aᵀ A`` is accumulated exactly (no rounding at all).
2. ``G`` (K x K) is diagonalised with ``mpmath.eigsy`` at a working precision of
   ``digits`` + guard digits, where the guard covers squaring the condition number:
   ``G = V diag(S²) Vᵀ``.
3. ``U = A V diag(1/S)`` and (optionally) ``pinv = V diag(1/S²) Vᵀ Aᵀ`` are formed
   with exact integer matrix products of fixed-point numbers.

Every result is returned as a float64 *expansion*: an array of shape ``(m, ...)``
whose terms sum to the high-precision value (``m = 2`` gives ~32 significant
digits). ``[0]`` is the correctly rounded float64 value.
"""

from __future__ import annotations

import logging
import math
from collections.abc import Iterator

import numpy as np
from tqdm import tqdm

log = logging.getLogger(__name__)

GUARD_DIGITS = 10
ROW_CHUNK = 512
_LOG2_10 = math.log2(10)


def expansion_terms(digits: int) -> int:
    """Number of float64 terms needed to carry ``digits`` significant decimal digits."""
    return max(1, math.ceil((digits * _LOG2_10 + 2) / 53))


def _chunks(n: int, desc: str, progress: bool) -> Iterator[slice]:
    with tqdm(total=n, desc=desc, unit="row", disable=not progress, leave=False) as bar:
        for start in range(0, n, ROW_CHUNK):
            stop = min(start + ROW_CHUNK, n)
            yield slice(start, stop)
            bar.update(stop - start)


def _to_fixed(a: np.ndarray) -> tuple[np.ndarray, int]:
    """Exact ``a == a_int * 2**exp`` with ``a_int`` an object array of Python ints."""
    mant, ex = np.frexp(a)  # a = mant * 2**ex, 0.5 <= |mant| < 1
    m53 = (mant * 2.0**53).astype(np.int64)  # exact: 53-bit mantissa
    nz = m53 != 0
    if not nz.any():
        return np.zeros(a.shape, dtype=object), 0
    shift = ex.astype(np.int64) - 53
    base = int(shift[nz].min())
    rel = np.where(nz, shift - base, 0)
    out = np.empty(a.shape, dtype=object)
    flat_m, flat_r, flat_o = m53.ravel(), rel.ravel(), out.reshape(-1)
    for i in range(flat_m.size):
        flat_o[i] = int(flat_m[i]) << int(flat_r[i])
    return out, base


def _fixed_to_float(i: int, k: int) -> float:
    """Correctly rounded float of ``i * 2**-k``."""
    return i / (1 << k) if k >= 0 else float(i << -k)


def _expand(i: int, k: int, m: int) -> list[float]:
    """Split ``i * 2**-k`` into ``m`` float64 terms (each the rounded remainder)."""
    terms = []
    for _ in range(m):
        if i == 0:
            terms.append(0.0)
            continue
        f = _fixed_to_float(i, k)
        terms.append(f)
        num, den = f.as_integer_ratio()  # den is a power of two
        d = den.bit_length() - 1
        if d <= k:
            i -= num << (k - d)
        else:
            i = (i << (d - k)) - num
            k = d
    return terms


def _expand_matrix(
    ints: np.ndarray, scales: np.ndarray, m: int, desc: str, progress: bool
) -> np.ndarray:
    """Expansion of ``ints[r, c] * 2**-scales[r, c]`` → float64 array ``(m, R, C)``."""
    rows, cols = ints.shape
    out = np.empty((m, rows, cols), dtype=np.float64)
    for sl in _chunks(rows, desc, progress):
        for r in range(sl.start, sl.stop):
            for c in range(cols):
                out[:, r, c] = _expand(ints[r, c], int(scales[r, c]), m)
    return out


def _mpf_expand(x, m: int) -> list[float]:
    sign, man, exp, _ = x._mpf_  # mpf.man_exp drops the sign
    return _expand(-int(man) if sign else int(man), -int(exp), m)


def _to_scaled_ints(ctx, values, bits: int) -> tuple[list[int], int]:
    """Round a vector of mpf to ints with a shared scale keeping ``bits`` bits of the max."""
    mags = [ctx.mag(v) for v in values if v != 0]
    scale = bits - (max(mags) if mags else 0)
    return [int(ctx.nint(ctx.ldexp(v, scale))) for v in values], scale


def working_digits(digits: int, k: int, s0: float, cond: float) -> int:
    """Decimal digits for the eigen solve so that ``digits`` survive squaring ``cond``."""
    if s0 <= 0:
        return digits + GUARD_DIGITS
    extra = 2 * math.log10(max(cond, 1.0)) + math.log10(max(s0, 1.0)) + math.log10(k)
    return digits + GUARD_DIGITS + math.ceil(extra)


def _initial_cond(rcond: float, a: np.ndarray, s_f64: np.ndarray) -> float:
    """cond(kept part) guess: min of 1/rcond and the float64 estimate above its noise."""
    s0 = float(s_f64[0]) if s_f64.size else 0.0
    if s0 <= 0:
        return 1.0
    noise = s0 * np.finfo(np.float64).eps * max(a.shape)
    above = s_f64[s_f64 > noise]
    cond = s0 / float(above[-1]) * 10.0 if above.size else 1.0
    return min(cond, 1.0 / rcond) if rcond > 0 else cond


def _eigen(g_int: np.ndarray, g_exp: int, dps: int, desc: str, progress: bool):
    """``eigsy`` of the exact Gram matrix at ``dps``; eigenpairs sorted descending.

    Returns ``(ctx, s_all, vec_cols)`` where eigenvalues inside the solver noise
    (``<= K² · 2**-prec · λmax``) give ``s = 0``.
    """
    from mpmath.ctx_mp import MPContext

    k = g_int.shape[0]
    ctx = MPContext()
    ctx.dps = dps
    g = ctx.matrix(k, k)
    for i in range(k):
        for j in range(k):
            g[i, j] = ctx.mpf((int(g_int[i, j]), g_exp))
    with tqdm(total=1, desc=desc, disable=not progress, leave=False) as bar:
        lam, vec = ctx.eigsy(g)
        bar.update(1)
    order = sorted(range(k), key=lambda i: lam[i], reverse=True)
    lam_max = lam[order[0]]
    floor = lam_max * k * k * ctx.ldexp(1, -ctx.prec) if lam_max > 0 else ctx.mpf(0)
    s_all = [ctx.sqrt(lam[i]) if lam[i] > floor else ctx.mpf(0) for i in order]
    return ctx, s_all, vec, order


def mp_svd(
    a: np.ndarray,
    rcond: float,
    digits: int,
    s_f64: np.ndarray,
    *,
    pinv: bool = False,
    progress: bool = True,
    label: str = "",
) -> dict:
    """High-precision truncated SVD of float64 ``a`` (see module docstring).

    ``s_f64`` are float64 singular values used only to pick the working precision.
    Returns a dict with float64 expansions ``U`` (m,N,r), ``S`` (m,r), ``Vt`` (m,r,K),
    ``SVt`` = diag(S)·Vt (m,r,K),
    optional ``pinv`` (m,K,N) and the float values ``s_all``, ``threshold``, ``dps``.
    """
    n, k = a.shape
    m = expansion_terms(digits)
    s0_f64 = float(s_f64[0]) if s_f64.size else 0.0
    dps = working_digits(digits, k, s0_f64, _initial_cond(rcond, a, s_f64))
    prefix = f"{label}: " if label else ""

    # 1. Exact Gram matrix.
    a_int, a_exp = _to_fixed(a)
    g_int = np.zeros((k, k), dtype=object)
    for sl in _chunks(n, f"{prefix}Gram A^T A", progress):
        blk = a_int[sl]
        g_int += blk.T @ blk

    # 2. Eigen-decomposition in mpmath. Raise the precision until it covers the
    # actual condition number of the kept part. With rcond=0, values lost in the
    # solver noise get one retry at higher precision (exact zeros stay zero).
    for attempt in range(4):
        log.info("%smpmath eigsy: %d digits requested, working precision %d", prefix, digits, dps)
        desc = f"{prefix}mpmath eigsy {k}x{k} @ {dps} digits"
        ctx, s_all, vec, order = _eigen(g_int, 2 * a_exp, dps, desc, progress)
        threshold = rcond * s_all[0]
        kept = [(i, s) for i, s in zip(order, s_all) if s > 0 and s >= threshold]
        if not kept:
            break
        need = working_digits(digits, k, float(kept[0][1]), float(kept[0][1] / kept[-1][1]))
        noisy = rcond == 0 and attempt == 0 and len(kept) < k
        if need <= dps and not noisy:
            break
        dps = max(need, 2 * dps if noisy else dps + 1)
    keep = [i for i, _ in kept]
    s_keep = [s for _, s in kept]
    r = len(keep)

    s_exp = np.zeros((m, r))
    vt_exp = np.zeros((m, r, k))
    svt_exp = np.zeros((m, r, k))  # diag(S)·Vt, multiplied at working precision
    for j, (col, s) in enumerate(kept):
        s_exp[:, j] = _mpf_expand(s, m)
        for row in range(k):
            vt_exp[:, j, row] = _mpf_expand(vec[row, col], m)
            svt_exp[:, j, row] = _mpf_expand(s * vec[row, col], m)
    out = {
        "s_all": np.array([float(s) for s in s_all]),
        "threshold": float(threshold),
        "dps": dps,
        "S": s_exp,
        "Vt": vt_exp,
        "SVt": svt_exp,
    }

    bits = ctx.prec + 16
    # 3. U = A · W, W = V diag(1/S), one fixed-point scale per column.
    w_int = np.empty((k, r), dtype=object)
    w_scale = np.empty(r, dtype=np.int64)
    for j, (col, s) in enumerate(zip(keep, s_keep)):
        ints, scale = _to_scaled_ints(ctx, [vec[row, col] / s for row in range(k)], bits)
        w_int[:, j] = ints
        w_scale[j] = scale
    u_int = np.empty((n, r), dtype=object)
    for sl in _chunks(n, f"{prefix}U = A V / S", progress):
        u_int[sl] = a_int[sl] @ w_int
    u_scales = np.broadcast_to(w_scale - a_exp, (n, r))
    out["U"] = _expand_matrix(u_int, u_scales, m, f"{prefix}pack U", progress)

    # 4. pinv = M · Aᵀ, M = V diag(1/S²) Vᵀ, one fixed-point scale per row.
    if pinv:
        m_int = np.empty((k, k), dtype=object)
        m_scale = np.empty(k, dtype=np.int64)
        inv_lam = [1 / (s * s) for s in s_keep]
        for row in range(k):
            vals = [
                ctx.fsum(vec[row, c] * il * vec[col, c] for c, il in zip(keep, inv_lam))
                for col in range(k)
            ]
            m_int[row], m_scale[row] = _to_scaled_ints(ctx, vals, bits)
        p_int = np.empty((k, n), dtype=object)
        for sl in _chunks(n, f"{prefix}pinv = V S^-2 V^T A^T", progress):
            p_int[:, sl] = m_int @ a_int[sl].T
        p_scales = np.broadcast_to((m_scale - a_exp)[:, None], (k, n))
        out["pinv"] = _expand_matrix(p_int, p_scales, m, f"{prefix}pack pinv", progress)

    return out
