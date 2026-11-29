"""Download upstream assets cleanly via huggingface_hub, httpx+tqdm, and git sparse-checkout."""

from __future__ import annotations

import os
import shutil
import subprocess
import zipfile
from pathlib import Path

import httpx
from huggingface_hub import hf_hub_download
from tqdm import tqdm

from blendshape_compiller.config import (
    ICT_FACEKIT_BRANCH,
    ICT_FACEKIT_REPO_URL,
    ICT_FACEKIT_ZIP_URL,
    MAYA_ACE_LICENSE_URL,
    MAYA_ACE_MA_LFS_URL,
    ProjectPaths,
)


def _download_http(url: str, dest: Path) -> None:
    dest.parent.mkdir(parents=True, exist_ok=True)
    tmp = dest.with_suffix(dest.suffix + ".part")
    with httpx.stream("GET", url, follow_redirects=True, timeout=120.0) as resp:
        resp.raise_for_status()
        total = int(resp.headers.get("Content-Length", 0)) or None
        with (
            tmp.open("wb") as f,
            tqdm(total=total, unit="B", unit_scale=True, unit_divisor=1024, desc=dest.name) as bar,
        ):
            for chunk in resp.iter_bytes(256 * 1024):
                f.write(chunk)
                bar.update(len(chunk))
    os.replace(tmp, dest)


def fetch_ict_facekit(paths: ProjectPaths, use_git: bool = True, force: bool = False) -> Path:
    neutral = paths.ict_facexmodel_dir / "generic_neutral_mesh.obj"
    if not force and neutral.is_file() and neutral.stat().st_size > 0:
        print(f"[SKIP] ICT-FaceKit ready: {paths.ict_facexmodel_dir}")
        return paths.ict_facexmodel_dir

    if paths.ict_repo_dir.exists():
        shutil.rmtree(paths.ict_repo_dir)

    if use_git and shutil.which("git"):
        print(f"Cloning sparse ICT-FaceKit -> {paths.ict_repo_dir}")
        paths.ict_repo_dir.parent.mkdir(parents=True, exist_ok=True)
        subprocess.run(
            [
                "git", "clone", "--depth", "1", "--filter=blob:none", "--sparse",
                "--branch", ICT_FACEKIT_BRANCH, ICT_FACEKIT_REPO_URL, str(paths.ict_repo_dir),
            ],
            check=True,
        )
        subprocess.run(
            ["git", "sparse-checkout", "set", "--no-cone", "/FaceXModel", "/LICENSE"],
            cwd=paths.ict_repo_dir,
            check=True,
        )
    else:
        zip_path = paths.data_dir / "_ict_facekit.zip"
        _download_http(ICT_FACEKIT_ZIP_URL, zip_path)
        paths.ict_repo_dir.mkdir(parents=True, exist_ok=True)
        with zipfile.ZipFile(zip_path) as zf:
            for member in zf.infolist():
                parts = Path(member.filename).parts
                if len(parts) >= 2 and parts[1] in ("FaceXModel", "LICENSE") and not member.is_dir():
                    out = paths.ict_repo_dir / Path(*parts[1:])
                    out.parent.mkdir(parents=True, exist_ok=True)
                    with zf.open(member) as src, out.open("wb") as dst:
                        shutil.copyfileobj(src, dst)
        zip_path.unlink(missing_ok=True)

    print(f"[OK] ICT-FaceKit -> {paths.ict_facexmodel_dir}")
    return paths.ict_facexmodel_dir


def fetch_maya_ace(paths: ProjectPaths, force: bool = False) -> Path:
    ma_path = paths.maya_ace_ma_path
    if not force and ma_path.is_file() and ma_path.stat().st_size > 1_000_000:
        print(f"[SKIP] Maya-ACE .ma ready: {ma_path}")
        return ma_path

    _download_http(MAYA_ACE_MA_LFS_URL, ma_path)
    lic = paths.maya_ace_repo_dir / "LICENSE.txt"
    if not lic.is_file():
        try:
            _download_http(MAYA_ACE_LICENSE_URL, lic)
        except httpx.HTTPError:
            pass
    print(f"[OK] Maya-ACE .ma -> {ma_path}")
    return ma_path


def fetch_claire_tongue(paths: ProjectPaths, force: bool = False) -> Path:
    paths.claire_dir.mkdir(parents=True, exist_ok=True)
    out = Path(
        hf_hub_download(
            repo_id="nvidia/Audio2Face-3D-v2.3.1-Claire",
            filename="bs_tongue.npz",
            local_dir=paths.claire_dir,
            force_download=force,
        )
    )
    print(f"[OK] Claire bs_tongue.npz -> {out}")
    return out


def fetch_all(
    paths: ProjectPaths,
    only: str = "all",
    use_git: bool = True,
    force: bool = False,
) -> None:
    paths.data_dir.mkdir(parents=True, exist_ok=True)
    if only in ("all", "face"):
        fetch_ict_facekit(paths, use_git=use_git, force=force)
    if only in ("all", "maya"):
        fetch_maya_ace(paths, force=force)
    if only in ("all", "tongue"):
        fetch_claire_tongue(paths, force=force)