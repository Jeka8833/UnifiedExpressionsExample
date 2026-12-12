"""Default paths, upstream asset URLs, and pipeline constants."""

from __future__ import annotations

from dataclasses import dataclass
from pathlib import Path

# Upstream asset locations
ICT_FACEKIT_REPO_URL = "https://github.com/USC-ICT/ICT-FaceKit.git"
ICT_FACEKIT_BRANCH = "master"
ICT_FACEKIT_ZIP_URL = "https://github.com/USC-ICT/ICT-FaceKit/archive/refs/heads/master.zip"

MAYA_ACE_REPO_URL = "https://github.com/NVIDIA/Maya-ACE.git"
MAYA_ACE_BRANCH = "release/2.0"
MAYA_ACE_MA_REL_PATH = "sample_project/maya_blendshape_v2/claire_arkit_v2_topo1.ma"
MAYA_ACE_MA_LFS_URL = (
    "https://media.githubusercontent.com/media/NVIDIA/Maya-ACE/"
    "release/2.0/sample_project/maya_blendshape_v2/claire_arkit_v2_topo1.ma"
)
MAYA_ACE_LICENSE_URL = (
    "https://raw.githubusercontent.com/NVIDIA/Maya-ACE/release/2.0/LICENSE.txt"
)

CLAIRE_HF_REPO_URL = "https://huggingface.co/nvidia/Audio2Face-3D-v2.3.1-Claire"
CLAIRE_TONGUE_NPZ_URL = (
    "https://huggingface.co/nvidia/Audio2Face-3D-v2.3.1-Claire/resolve/main/bs_tongue.npz"
)
CLAIRE_TONGUE_NPZ_SHA256 = (
    "82032cb3a4f08d1f6e543ce80e8d9587aca8394b8cc009384ef21db19a90450e"
)

# ICT-FaceKit crop: geometry #0 "Face" + #1 "Head and Neck" of the upstream README,
# i.e. vertex indices [0:11247] and polygon indices [0:11143] (both inclusive).
DEFAULT_MAX_VERTS = 11248
DEFAULT_MAX_FACES = 11144
# Frontal face area (the first 6706 vertices). The left/right and inner/outer split
# borders are measured on it, so adding the head and neck does not move them.
DEFAULT_SPLIT_LAYOUT_VERTS = 6706
DEFAULT_FACE_NEUTRAL = "generic_neutral_mesh.obj"
DEFAULT_TONGUE_NEUTRAL = "neutral.obj"

# Relative path that marks the repository root (src layout).
_PACKAGE_MARKER = Path("src") / "blendshape_compiller"


def find_project_root(start: Path | None = None) -> Path:
    """Locate the repository root so data/ and output/ never land inside src/.

    Searches upward from ``start`` (default: the current directory), then from
    this file's location (editable install), for a directory containing
    ``src/blendshape_compiller``. Falls back to the current directory.
    """
    for base in (start or Path.cwd(), Path(__file__)):
        base = base.resolve()
        for candidate in (base, *base.parents):
            if (candidate / _PACKAGE_MARKER).is_dir():
                return candidate
    return Path.cwd().resolve()


@dataclass(frozen=True)
class ProjectPaths:
    """Canonical project directory layout relative to workspace root."""

    root: Path
    data_dir: Path
    output_dir: Path

    @classmethod
    def from_root(
        cls,
        root: Path | None = None,
        data_dir: Path | None = None,
        output_dir: Path | None = None,
    ) -> ProjectPaths:
        base = (root or find_project_root()).resolve()
        return cls(
            root=base,
            data_dir=(data_dir or (base / "data" / "raw")).resolve(),
            output_dir=(output_dir or (base / "output")).resolve(),
        )

    @property
    def ict_repo_dir(self) -> Path:
        return self.data_dir / "ICT-FaceKit"

    @property
    def ict_facexmodel_dir(self) -> Path:
        return self.ict_repo_dir / "FaceXModel"

    @property
    def maya_ace_repo_dir(self) -> Path:
        return self.data_dir / "Maya-ACE"

    @property
    def maya_ace_ma_path(self) -> Path:
        return self.maya_ace_repo_dir / MAYA_ACE_MA_REL_PATH

    @property
    def claire_dir(self) -> Path:
        return self.data_dir / "Audio2Face-3D-v2.3.1-Claire"

    @property
    def bs_tongue_npz_path(self) -> Path:
        return self.claire_dir / "bs_tongue.npz"

    @property
    def face_decomposed_dir(self) -> Path:
        return self.output_dir / "face" / "decomposed"

    @property
    def tongue_obj_dir(self) -> Path:
        return self.output_dir / "tongue" / "obj"

    @property
    def blender_dir(self) -> Path:
        return self.output_dir / "blender"

    @property
    def face_decomposed_glb(self) -> Path:
        return self.blender_dir / "face.glb"

    @property
    def tongue_glb(self) -> Path:
        return self.blender_dir / "tongue.glb"

    @property
    def svd_dir(self) -> Path:
        return self.output_dir / "svd"

    @property
    def blender_import_script(self) -> Path:
        return self.blender_dir / "import_to_blender.py"

    @property
    def blender_scene(self) -> Path:
        return self.blender_dir / "facekit_blendshapes.blend"