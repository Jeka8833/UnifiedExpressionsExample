"""Clean Typer CLI (`facekit`)."""

import logging
from pathlib import Path
from typing import Optional

import typer

from blendshape_compiller.blender.export_glb import GlbExportConfig, GlbPrecision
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
from blendshape_compiller.svd.convert import SvdConfig, SvdConversionError
from blendshape_compiller.svd.convert import run as run_svd
from blendshape_compiller.svd.decompose import DEFAULT_DIGITS, DEFAULT_RCOND, SvdBackend
from blendshape_compiller.tongue.extract import TongueExtractConfig
from blendshape_compiller.tongue.extract import run as run_tongue_extract
from blendshape_compiller.transfer.shape_transfer import TransferConfig
from blendshape_compiller.transfer.shape_transfer import run as run_transfer

app = typer.Typer(no_args_is_help=True, help="ICT-FaceKit + Claire Tongue Blender pipeline")
face_app = typer.Typer(no_args_is_help=True, help="ICT-FaceKit face mesh commands")
tongue_app = typer.Typer(no_args_is_help=True, help="Claire tongue blendshape commands")
app.add_typer(face_app, name="face")
app.add_typer(tongue_app, name="tongue")


PRECISION_HELP = (
    "Float precision of GLB buffers. f32: standard glTF (web inspector, Blender). "
    "f64: lossless non-standard GL_DOUBLE (5130), readable only by the SVD step."
)


def _paths(data_dir: Optional[Path], output_dir: Optional[Path]) -> ProjectPaths:
    return ProjectPaths.from_root(data_dir=data_dir, output_dir=output_dir)


def _export_face_glb(paths: ProjectPaths, scale: float, precision: GlbPrecision) -> None:
    run_export_glb(
        GlbExportConfig(
            paths.face_decomposed_dir,
            paths.face_decomposed_glb,
            DEFAULT_FACE_NEUTRAL,
            "ICT_FaceKit_Decomposed",
            scale=scale,
            precision=precision,
        )
    )


def _export_tongue_glb(paths: ProjectPaths, scale: float, precision: GlbPrecision) -> None:
    run_export_glb(
        GlbExportConfig(
            paths.tongue_obj_dir,
            paths.tongue_glb,
            DEFAULT_TONGUE_NEUTRAL,
            "Claire_Tongue",
            "ClaireTongueMaterial",
            (0.78, 0.34, 0.38, 1.0),
            0.35,
            scale=scale,
            precision=precision,
        )
    )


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
    skip_svd: bool = False,
    no_git: bool = False,
    force_fetch: bool = False,
    face_scale: float = 1.0,
    tongue_scale: float = 1.0,
    precision: GlbPrecision = typer.Option(GlbPrecision.F32, help=PRECISION_HELP),
    data_dir: Optional[Path] = None,
    output_dir: Optional[Path] = None,
) -> None:
    """Run the entire pipeline end-to-end (fetch -> process -> verify -> GLB -> SVD)."""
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
            _export_face_glb(paths, face_scale, precision)

    if not skip_tongue:
        run_tongue_extract(
            TongueExtractConfig(
                paths.bs_tongue_npz_path, paths.maya_ace_ma_path, paths.tongue_obj_dir
            )
        )
        if not skip_glb:
            _export_tongue_glb(paths, tongue_scale, precision)

    if not skip_svd:
        _run_svd(SvdConfig(paths.blender_dir, paths.svd_dir))


@app.command()
def glb(
    precision: GlbPrecision = typer.Option(GlbPrecision.F32, help=PRECISION_HELP),
    skip_face: bool = False,
    skip_tongue: bool = False,
    face_scale: float = 1.0,
    tongue_scale: float = 1.0,
    output_dir: Optional[Path] = None,
) -> None:
    """Re-export already processed face/tongue OBJs to GLB (no fetch, no SVD)."""
    paths = _paths(None, output_dir)
    if not skip_face:
        _export_face_glb(paths, face_scale, precision)
    if not skip_tongue:
        _export_tongue_glb(paths, tongue_scale, precision)


def _run_svd(cfg: SvdConfig) -> None:
    try:
        run_svd(cfg)
    except SvdConversionError as exc:
        typer.echo(str(exc), err=True)
        raise typer.Exit(1) from None


@app.command()
def svd(
    input_dir: Optional[Path] = typer.Option(None, help="Directory with .glb files [output/blender]"),
    output_dir: Optional[Path] = typer.Option(None, help="Directory for .npz results [output/svd]"),
    rcond: float = typer.Option(
        DEFAULT_RCOND, min=0.0, help="Drop singular values below rcond * S[0]"
    ),
    pinv: bool = typer.Option(False, help="Also store pinv = V diag(1/S) U^T (K x N)"),
    save_matrix: bool = typer.Option(False, help="Also store the input matrix A (N x K)"),
    compress: bool = typer.Option(False, help="Write compressed .npz files"),
    mesh: Optional[str] = typer.Option(
        None, help="Mesh index or name, if a file has several meshes with morph targets"
    ),
    backend: SvdBackend = typer.Option(
        SvdBackend.SCIPY, help="scipy: float64 LAPACK (fast); mpmath: high precision (slow)"
    ),
    digits: int = typer.Option(
        DEFAULT_DIGITS, min=1, help="Significant decimal digits for --backend mpmath"
    ),
) -> None:
    """Convert every .glb morph-target set into SVD matrices (U, S, Vt, names, rank) as .npz."""
    paths = _paths(None, None)
    _run_svd(
        SvdConfig(
            input_dir or paths.blender_dir,
            output_dir or paths.svd_dir,
            rcond=rcond,
            pinv=pinv,
            save_matrix=save_matrix,
            compress=compress,
            mesh=int(mesh) if mesh is not None and mesh.isdigit() else mesh,
            backend=backend,
            digits=digits,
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


@app.command()
def transfer(
    source_neutral: Path = typer.Argument(..., help="Neutral OBJ of the source model"),
    target: Path = typer.Argument(..., help="Neutral of the target model: .obj or .glb"),
    shapes: list[Path] = typer.Option(
        [], "--shape", "-s", help="Source shape OBJ (same vertex order as the neutral); repeatable"
    ),
    shape_glob: Optional[str] = typer.Option(
        None, help="Glob for source shapes, relative to the neutral's folder, e.g. '*_HeadOnly.obj'"
    ),
    output_dir: Optional[Path] = typer.Option(None, "--out", "-o", help="Write OBJs here"),
    output_glb: Optional[Path] = typer.Option(
        None, help="Write a copy of the GLB target (or of --base-glb) with the shapes added as morph targets"
    ),
    base_glb: Optional[Path] = typer.Option(
        None,
        help="OBJ target only: GLB exported from that OBJ, copied to --output-glb; the shapes are "
        "computed on the float64 OBJ and stored with one float32 rounding",
    ),
    target_mesh: Optional[str] = typer.Option(None, help="GLB mesh index or name"),
    source_group: list[str] = typer.Option(
        [], help="Use only these OBJ groups of the source neutral as the surface; repeatable"
    ),
    landmarks: Optional[Path] = typer.Option(
        None, help="JSON list of [source_vertex, target_vertex] pairs (0-based)"
    ),
    forward: str = typer.Option("+z", help="Axis the faces look along (initial alignment)"),
    init_scale: float = typer.Option(1.0, help="Target -> source scale guess (e.g. 100 for m -> cm)"),
    no_scale: bool = typer.Option(False, help="Rigid fit without uniform scale"),
    normal_cos: float = typer.Option(0.5, help="Min cosine between matched normals"),
    smooth: int = typer.Option(0, help="Laplacian smoothing passes over the transferred deltas"),
    strip_prefix: str = typer.Option("", help="Remove this prefix from shape names"),
    strip_suffix: str = typer.Option("", help="Remove this suffix from shape names"),
    rename: list[str] = typer.Option([], help="OLD=NEW shape name; repeatable"),
    replace: bool = typer.Option(False, help="Overwrite GLB morph targets with the same name"),
) -> None:
    """Transfer blendshapes from one mesh to another with a different topology."""
    paths = list(shapes)
    if shape_glob:
        paths += sorted(source_neutral.parent.glob(shape_glob))
    paths = [p for p in dict.fromkeys(paths) if p.resolve() != source_neutral.resolve()]
    if not paths:
        raise typer.BadParameter("No source shapes: pass --shape or --shape-glob")
    if output_dir is None and output_glb is None:
        raise typer.BadParameter("Pass --out and/or --output-glb")
    names = {}
    for item in rename:
        old, sep, new = item.partition("=")
        if not sep:
            raise typer.BadParameter(f"--rename expects OLD=NEW, got '{item}'")
        names[old.strip()] = new.strip()
    run_transfer(
        TransferConfig(
            source_neutral=source_neutral,
            source_shapes=paths,
            target=target,
            output_dir=output_dir,
            output_glb=output_glb,
            base_glb=base_glb,
            target_mesh=int(target_mesh) if target_mesh and target_mesh.isdigit() else target_mesh,
            source_groups=source_group or None,
            landmarks=landmarks,
            forward=forward,
            init_scale=init_scale,
            allow_scale=not no_scale,
            normal_cos=normal_cos,
            smooth_iters=smooth,
            names=names,
            strip_prefix=strip_prefix,
            strip_suffix=strip_suffix,
            replace=replace,
        )
    )


def main() -> None:
    logging.basicConfig(level=logging.INFO, format="%(levelname)s %(name)s: %(message)s")
    app()