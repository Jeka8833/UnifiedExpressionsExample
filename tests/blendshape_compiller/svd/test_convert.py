from __future__ import annotations

import logging
from pathlib import Path

import numpy as np
import pytest
from typer.testing import CliRunner

from blendshape_compiller.cli import app
from blendshape_compiller.svd.convert import SvdConfig, SvdConversionError, run

from .glb_builder import make_morph_glb

TOL = 1e-10
V = 25
NAMES = ["JawOpen", "JawLeft", "JawRight", "MouthClose"]
REPO_GLB_DIR = Path(__file__).resolve().parents[3] / "output" / "blender"


def _targets(k: int, seed: int = 0) -> list[np.ndarray]:
    rng = np.random.default_rng(seed)
    # Round through float32: that's what the GLB stores.
    return [
        rng.normal(scale=0.02, size=(V, 3)).astype(np.float32).astype(np.float64) for _ in range(k)
    ]


def _matrix(targets: list[np.ndarray]) -> np.ndarray:
    return np.column_stack([t.reshape(-1) for t in targets])


def _glb(directory: Path, name: str, targets: list[np.ndarray], **kwargs) -> Path:
    directory.mkdir(parents=True, exist_ok=True)
    return make_morph_glb(directory / name, np.zeros((V, 3)), targets, **kwargs)


def test_converts_every_glb_in_directory(tmp_path) -> None:
    src, dst = tmp_path / "blender", tmp_path / "svd"
    face = _targets(4, seed=1)
    tongue = _targets(2, seed=2)
    _glb(src, "face.glb", face, names=NAMES)
    _glb(src, "tongue.glb", tongue)
    (src / "notes.txt").write_text("not a model")

    outputs = run(SvdConfig(src, dst, pinv=True))

    assert outputs == [dst / "face.npz", dst / "tongue.npz"]
    assert sorted(p.name for p in dst.iterdir()) == ["face.npz", "tongue.npz"]
    for out, targets in zip(outputs, (face, tongue)):
        k = len(targets)
        with np.load(out, allow_pickle=False) as data:
            assert {"U", "S", "Vt", "SVt", "names", "rank", "pinv"} <= set(data.files)
            u, s, vt, pinv = data["U"], data["S"], data["Vt"], data["pinv"]
            assert u.dtype == s.dtype == vt.dtype == pinv.dtype == np.float64
            assert int(data["rank"]) == k
            assert u.shape == (V * 3, k) and s.shape == (k,) and vt.shape == (k, k)
            assert pinv.shape == (k, V * 3)
            np.testing.assert_allclose(u @ np.diag(s) @ vt, _matrix(targets), rtol=0, atol=TOL)
            np.testing.assert_allclose(pinv, vt.T @ np.diag(1 / s) @ u.T, rtol=1e-12, atol=0)
    with np.load(outputs[0]) as data:
        assert data["names"].tolist() == NAMES
    with np.load(outputs[1]) as data:
        assert data["names"].tolist() == ["0", "1"]


def test_defaults_store_no_pinv_or_matrix(tmp_path) -> None:
    _glb(tmp_path / "in", "a.glb", _targets(2))
    (out,) = run(SvdConfig(tmp_path / "in", tmp_path / "out"))
    with np.load(out, allow_pickle=False) as data:
        assert set(data.files) == {"U", "S", "Vt", "SVt", "names", "rank", "rcond"}


def test_save_matrix_from_sparse_glb(tmp_path) -> None:
    targets = _targets(3)
    for t in targets:
        t[5:] = 0
    _glb(tmp_path / "in", "s.glb", targets, sparse=True)
    (out,) = run(SvdConfig(tmp_path / "in", tmp_path / "out", save_matrix=True, compress=True))
    with np.load(out, allow_pickle=False) as data:
        np.testing.assert_array_equal(data["A"], _matrix(targets))


def test_degenerate_targets_reduce_rank_and_log(tmp_path, caplog) -> None:
    targets = _targets(3)
    targets.append(targets[0].copy())
    _glb(tmp_path / "in", "d.glb", targets)
    with caplog.at_level(logging.INFO):
        (out,) = run(SvdConfig(tmp_path / "in", tmp_path / "out"))
    assert "discarded 1 of 4" in caplog.text
    with np.load(out) as data:
        assert int(data["rank"]) == 3


def test_zero_rcond_keeps_all(tmp_path) -> None:
    _glb(tmp_path / "in", "z.glb", _targets(5))
    (out,) = run(SvdConfig(tmp_path / "in", tmp_path / "out", rcond=0.0))
    with np.load(out) as data:
        assert int(data["rank"]) == 5


def test_broken_file_does_not_stop_batch(tmp_path) -> None:
    src = tmp_path / "in"
    _glb(src, "a_good.glb", _targets(2))
    (src / "b_bad.glb").write_bytes(b"not a glb at all")
    _glb(src, "c_good.glb", _targets(3))

    with pytest.raises(SvdConversionError, match="b_bad.glb") as exc:
        run(SvdConfig(src, tmp_path / "out"))
    assert list(exc.value.failures) == [src / "b_bad.glb"]
    assert sorted(p.name for p in (tmp_path / "out").iterdir()) == ["a_good.npz", "c_good.npz"]


def test_missing_input_dir(tmp_path) -> None:
    with pytest.raises(FileNotFoundError):
        run(SvdConfig(tmp_path / "nope", tmp_path / "out"))


def test_cli_svd_command(tmp_path) -> None:
    src, dst = tmp_path / "in", tmp_path / "out"
    _glb(src, "face.glb", _targets(3), names=NAMES[:3])
    args = ["svd", "--input-dir", str(src), "--output-dir", str(dst), "--pinv", "--rcond", "0"]
    result = CliRunner().invoke(app, args)
    assert result.exit_code == 0, result.output
    with np.load(dst / "face.npz") as data:
        assert "pinv" in data.files
        assert float(data["rcond"]) == 0.0


def test_cli_svd_reports_failures(tmp_path) -> None:
    src = tmp_path / "in"
    src.mkdir()
    (src / "bad.glb").write_bytes(b"junk")
    result = CliRunner().invoke(
        app, ["svd", "--input-dir", str(src), "--output-dir", str(tmp_path / "out")]
    )
    assert result.exit_code == 1


def test_cli_rejects_negative_rcond(tmp_path) -> None:
    result = CliRunner().invoke(app, ["svd", "--input-dir", str(tmp_path), "--rcond", "-1"])
    assert result.exit_code == 2


def test_repository_models(tmp_path) -> None:
    if not any(REPO_GLB_DIR.glob("*.glb")):
        pytest.skip(f"no .glb files in {REPO_GLB_DIR}")
    outputs = run(SvdConfig(REPO_GLB_DIR, tmp_path, pinv=True, save_matrix=True))
    assert len(outputs) == len(list(REPO_GLB_DIR.glob("*.glb")))
    for out in outputs:
        with np.load(out, allow_pickle=False) as data:
            a, u, s, vt = data["A"], data["U"], data["S"], data["Vt"]
            assert len(data["names"]) == a.shape[1]
            np.testing.assert_allclose((u * s) @ vt, a, rtol=0, atol=TOL)


def test_cli_svd_mpmath_backend(tmp_path) -> None:
    src, dst = tmp_path / "in", tmp_path / "out"
    _glb(src, "face.glb", _targets(3), names=NAMES[:3])
    args = ["svd", "--input-dir", str(src), "--output-dir", str(dst), "--pinv"]
    result = CliRunner().invoke(app, [*args, "--backend", "mpmath", "--digits", "25"])
    assert result.exit_code == 0, result.output
    with np.load(dst / "face.npz") as data:
        assert set(data.files) == {"U", "S", "Vt", "SVt", "names", "rank", "rcond", "pinv"}
