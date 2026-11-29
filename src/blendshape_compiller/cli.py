"""Clean Typer CLI (`facekit`)."""

from pathlib import Path
from typing import Optional

import typer

from blendshape_compiller.blender.export_glb import GlbExportConfig
from blendshape_compiller.blender.export_glb import run as run_export_glb
from blendshape_compiller.config import (
    DEFAULT_FACE_NEUTRAL,
    DEFAULT_MAX_FACES,
    DEFAULT_MAX_VERTS,
    DEFAULT_TONGUE_NEUTRAL,
    ProjectPaths,
)
from blendshape_compiller.face.decompose import DecomposeConfig
from blendshape_compiller.face.decompose import run as run_decompose
from blendshape_compiller.face.verify import VerifyConfig
from blendshape_compiller.face.verify import run as run_verify
from blendshape_compiller.fetch import fetch_all
from blendshape_compiller.tongue.extract import TongueExtractConfig
from blendshape_compiller.tongue.extract import run as run_tongue_extract

app = typer.Typer(no_args_is_help=True, help="ICT-FaceKit + Claire Tongue Blender pipeline")
face_app = typer.Typer(no_args_is_help=True, help="ICT-FaceKit face mesh commands")
tongue_app = typer.Typer(no_args_is_help=True, help="Claire tongue blendshape commands")
app.add_typer(face_app, name="face")
app.add_typer(tongue_app, name="tongue")


def _paths(data_dir: Optional[Path], output_dir: Optional[Path]) -> ProjectPaths:
    return ProjectPaths.from_root(data_dir=data_dir, output_dir=output_dir)


@app.command()
def fetch(
    only: str = typer.Option("all", help="all | face | maya | tongue"),
    no_git: bool = typer.Option(
        False, help="Use HTTPS zip instead of git sparse-checkout for ICT-FaceKit"
    ),
    force: bool = typer.Option(False, help="Re-download existing files"),
    data_dir: Optional[Path] = None,
) -> None:
    """Download upstream assets (ICT-FaceKit, Maya-ACE .ma, Claire bs_tongue.npz)."""
    fetch_all(_paths(data_dir, None), only=only, use_git=not no_git, force=force)


@app.command()
def run(
    skip_fetch: bool = False,
    skip_face: bool = False,
    skip_tongue: bool = False,
    skip_glb: bool = False,
    skip_blend: bool = False,
    no_git: bool = False,
    force_fetch: bool = False,
    face_scale: float = 1.0,
    tongue_scale: float = 1.0,
    animate_shapekeys: bool = False,
    blender_bin: Optional[Path] = None,
    data_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> None:
    """Run the entire pipeline end-to-end (fetch -> process -> verify -> GLB)."""
    paths = _paths(data_dir, output_dir)

    if not skip_fetch:
        if not skip_face:
            fetch_all(paths, only="face", use_git=not no_git, force=force_fetch)
        if not skip_tongue:
            fetch_all(paths, only="maya", use_git=not no_git, force=force_fetch)
            fetch_all(paths, only="tongue", use_git=not no_git, force=force_fetch)

    if not skip_face:
        run_decompose(DecomposeConfig(paths.ict_facexmodel_dir, paths.face_decomposed_dir))
        run_verify(VerifyConfig(paths.ict_facexmodel_dir, paths.face_decomposed_dir))
        if not skip_glb:
            run_export_glb(
                GlbExportConfig(
                    paths.face_decomposed_dir,
                    paths.face_decomposed_glb,
                    DEFAULT_FACE_NEUTRAL,
                    "ICT_FaceKit_Decomposed",
                    scale=face_scale,
                )
            )

    if not skip_tongue:
        run_tongue_extract(
            TongueExtractConfig(
                paths.bs_tongue_npz_path, paths.maya_ace_ma_path, paths.tongue_obj_dir
            )
        )
        if not skip_glb:
            run_export_glb(
                GlbExportConfig(
                    paths.tongue_obj_dir,
                    paths.tongue_glb,
                    DEFAULT_TONGUE_NEUTRAL,
                    "Claire_Tongue",
                    "ClaireTongueMaterial",
                    (0.78, 0.34, 0.38, 1.0),
                    0.35,
                    scale=tongue_scale,
                )
            )


@face_app.command("decompose")
def face_decompose(
    input_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
    max_verts: Optional[int] = DEFAULT_MAX_VERTS,
    max_faces: Optional[int] = DEFAULT_MAX_FACES,
) -> None:
    paths = _paths(None, None)
    run_decompose(
        DecomposeConfig(
            input_dir or paths.ict_facexmodel_dir,
            output_dir or paths.face_decomposed_dir,
            max_verts=max_verts,
            max_faces=max_faces,
        )
    )


@face_app.command("verify")
def face_verify(
    input_dir: Optional[Path] = None,
    decomposed: Optional[Path] = None,
    max_verts: Optional[int] = DEFAULT_MAX_VERTS,
    max_faces: Optional[int] = DEFAULT_MAX_FACES,
    tolerance: float = 1e-12,
) -> None:
    paths = _paths(None, None)
    run_verify(
        VerifyConfig(
            input_dir or paths.ict_facexmodel_dir,
            decomposed or paths.face_decomposed_dir,
            max_verts=max_verts,
            max_faces=max_faces,
            tolerance=tolerance,
        )
    )


@tongue_app.command("extract")
def tongue_extract(
    npz: Optional[Path] = None,
    ma: Optional[Path] = None,
    output_dir: Optional[Path] = None,
    scale: float = 1.0,
) -> None:
    paths = _paths(None, None)
    run_tongue_extract(
        TongueExtractConfig(
            npz or paths.bs_tongue_npz_path,
            ma or paths.maya_ace_ma_path,
            output_dir or paths.tongue_obj_dir,
            scale,
        )
    )


def main() -> None:
    app()