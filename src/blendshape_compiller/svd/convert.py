"""Batch-convert every .glb in a directory into SVD-ready .npz files.

For each ``<name>.glb`` the morph-target position deltas are stacked into
A (3 * vertices x targets), decomposed with a truncated SVD and written to
``<output_dir>/<name>.npz`` (keys: U, S, Vt, names, rank, rcond [, pinv, A]).
"""

from __future__ import annotations

import logging
from dataclasses import dataclass
from pathlib import Path

from blendshape_compiller.svd.decompose import (
    DEFAULT_DIGITS,
    DEFAULT_RCOND,
    SvdBackend,
    save_npz,
    truncated_svd,
)
from blendshape_compiller.svd.gltf import GltfError, load_glb
from blendshape_compiller.svd.morph import extract_morph_targets

log = logging.getLogger(__name__)


class SvdConversionError(RuntimeError):
    """Raised after a batch run when one or more files could not be converted."""

    def __init__(self, failures: dict[Path, str]) -> None:
        self.failures = failures
        listing = "\n".join(f"  {path.name}: {reason}" for path, reason in failures.items())
        super().__init__(f"{len(failures)} file(s) failed SVD conversion:\n{listing}")


@dataclass
class SvdConfig:
    input_dir: Path
    output_dir: Path
    rcond: float = DEFAULT_RCOND
    pinv: bool = False
    save_matrix: bool = False
    compress: bool = False
    mesh: int | str | None = None
    backend: SvdBackend = SvdBackend.SCIPY
    digits: int = DEFAULT_DIGITS
    progress: bool = True


def convert_file(
    glb_path: Path,
    output_path: Path,
    *,
    rcond: float = DEFAULT_RCOND,
    pinv: bool = False,
    save_matrix: bool = False,
    compress: bool = False,
    mesh: int | str | None = None,
    backend: SvdBackend | str = SvdBackend.SCIPY,
    digits: int = DEFAULT_DIGITS,
    progress: bool = True,
) -> Path:
    """Convert one .glb file into one .npz file."""
    targets = extract_morph_targets(load_glb(glb_path), mesh)
    a = targets.to_matrix()
    log.info(
        "%s: mesh %d (%s), %d vertices, %d targets -> A is %d x %d",
        glb_path.name,
        targets.mesh_index,
        targets.mesh_name,
        targets.vertex_count,
        targets.target_count,
        *a.shape,
    )

    result = truncated_svd(
        a,
        rcond=rcond,
        backend=backend,
        digits=digits,
        pinv=pinv,
        progress=progress,
        label=glb_path.name,
    )
    if result.rank:
        log.info(
            "%s: rank %d, S[0]=%.6e, S[-1]=%.6e, max |A - U S Vt| = %.3e",
            glb_path.name,
            result.rank,
            result.S[0],
            result.S[-1],
            abs(result.reconstruct() - a).max(),
        )
    else:
        log.warning("%s: all morph targets are zero, rank 0", glb_path.name)

    return save_npz(
        output_path,
        result,
        targets.names,
        include_pinv=pinv,
        matrix=a if save_matrix else None,
        compress=compress,
    )


def run(cfg: SvdConfig) -> list[Path]:
    """Convert every ``*.glb`` in ``cfg.input_dir`` into ``cfg.output_dir/<stem>.npz``.

    A broken file does not stop the batch; all failures are reported together
    via :class:`SvdConversionError` once the remaining files are done.
    """
    if not cfg.input_dir.is_dir():
        raise FileNotFoundError(f"GLB directory not found: {cfg.input_dir}")
    glb_files = sorted(p for p in cfg.input_dir.iterdir() if p.suffix.lower() == ".glb")
    if not glb_files:
        log.warning("no .glb files in %s", cfg.input_dir)
        return []

    outputs: list[Path] = []
    failures: dict[Path, str] = {}
    for glb_path in glb_files:
        output_path = cfg.output_dir / f"{glb_path.stem}.npz"
        try:
            convert_file(
                glb_path,
                output_path,
                rcond=cfg.rcond,
                pinv=cfg.pinv,
                save_matrix=cfg.save_matrix,
                compress=cfg.compress,
                mesh=cfg.mesh,
                backend=cfg.backend,
                digits=cfg.digits,
                progress=cfg.progress,
            )
        except (GltfError, OSError, ValueError) as exc:
            log.error("%s: %s", glb_path.name, exc)
            failures[glb_path] = str(exc)
            continue
        print(f"SVD: '{output_path}'")
        outputs.append(output_path)

    if failures:
        raise SvdConversionError(failures)
    return outputs
