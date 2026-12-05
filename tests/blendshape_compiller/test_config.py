from __future__ import annotations

from pathlib import Path

from blendshape_compiller.config import ProjectPaths, find_project_root

REPO_ROOT = Path(__file__).resolve().parents[2]


def test_root_found_from_inside_package(monkeypatch) -> None:
    monkeypatch.chdir(REPO_ROOT / "src" / "blendshape_compiller")
    paths = ProjectPaths.from_root()
    assert paths.root == REPO_ROOT
    assert paths.data_dir == REPO_ROOT / "data" / "raw"
    assert paths.output_dir == REPO_ROOT / "output"


def test_root_found_from_unrelated_directory(tmp_path, monkeypatch) -> None:
    # Outside the repo the search falls back to the installed package location.
    monkeypatch.chdir(tmp_path)
    assert find_project_root() == REPO_ROOT


def test_root_of_another_checkout(tmp_path) -> None:
    (tmp_path / "src" / "blendshape_compiller").mkdir(parents=True)
    nested = tmp_path / "src" / "blendshape_compiller" / "face"
    nested.mkdir()
    assert find_project_root(nested) == tmp_path.resolve()


def test_explicit_dirs_override(tmp_path) -> None:
    paths = ProjectPaths.from_root(data_dir=tmp_path / "d", output_dir=tmp_path / "o")
    assert paths.data_dir == (tmp_path / "d").resolve()
    assert paths.output_dir == (tmp_path / "o").resolve()
