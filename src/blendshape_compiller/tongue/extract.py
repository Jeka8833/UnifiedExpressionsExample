"""Extract Claire tongue blendshapes from bs_tongue.npz + Maya .ma topology."""

from __future__ import annotations

import re
from dataclasses import dataclass
from pathlib import Path

import numpy as np


@dataclass
class TongueExtractConfig:
    """Configuration for extracting tongue OBJ blendshapes."""

    npz_path: Path
    ma_path: Path
    output_dir: Path
    scale: float = 1.0


def extract_mesh_faces_from_ma(ma_path: Path, n_verts: int) -> tuple[str, list[list[int]]]:
    """Find and reconstruct polygon faces for a mesh matching n_verts inside a .ma file."""
    if not ma_path.is_file():
        raise FileNotFoundError(f"Maya ASCII file not found: '{ma_path}'")

    ma_text = ma_path.read_text(encoding="utf-8", errors="ignore")
    if ma_text.startswith("version https://git-lfs.github.com/spec/v1"):
        raise ValueError(
            f"'{ma_path}' is an unresolved Git LFS pointer, not the actual .ma scene. "
            "Run `facekit fetch --force` to download the LFS object."
        )

    blocks = re.split(r"(?=^createNode\s+)", ma_text, flags=re.MULTILINE)
    best_faces: list[list[int]] | None = None
    best_name: str | None = None

    for block in blocks:
        m_name = re.match(r'^createNode\s+mesh\b[^\n;]*?-n\s+"([^"]+)"', block)
        if not m_name:
            continue
        name = m_name.group(1)

        vt_s = re.search(r'setAttr\b[^;]*?-s\s+(\d+)[^;]*?"\.vt\[', block)
        vt_count = int(vt_s.group(1)) if vt_s else None

        edges: dict[int, tuple[int, int]] = {}
        for m in re.finditer(
            r'setAttr\b[^;]*?"\.ed\[(\d+)(?::(\d+))?\]"([^;]*);',
            block,
            re.DOTALL,
        ):
            start = int(m.group(1))
            end = int(m.group(2)) if m.group(2) else start
            body = re.sub(r'-type\s+"[^"]*"', "", m.group(3))
            vals = [int(x) for x in body.split()]
            cnt = min(end - start + 1, len(vals) // 3)
            for k in range(cnt):
                edges[start + k] = (vals[3 * k], vals[3 * k + 1])

        if not edges:
            continue

        max_v = max(max(v0, v1) for v0, v1 in edges.values()) + 1
        if vt_count != n_verts and max_v != n_verts:
            continue

        fc_tokens: list[str] = []
        for m in re.finditer(
            r'setAttr\b[^;]*?"\.fc\[[^\]]+\]"([^;]*);', block, re.DOTALL
        ):
            body = re.sub(r'-type\s+"polyFaces"', "", m.group(1))
            fc_tokens.extend(body.split())

        faces: list[list[int]] = []
        i = 0
        while i < len(fc_tokens):
            tag = fc_tokens[i]
            if tag == "f":
                k = int(fc_tokens[i + 1])
                e_ids = [int(fc_tokens[i + 2 + j]) for j in range(k)]
                i += 2 + k
                v_loop: list[int] = []
                valid = True
                for eid in e_ids:
                    idx = eid if eid >= 0 else (-eid - 1)
                    if idx not in edges:
                        valid = False
                        break
                    v0, v1 = edges[idx]
                    v_loop.append(v0 if eid >= 0 else v1)
                if valid and len(v_loop) >= 3:
                    faces.append(v_loop)
            elif tag in ("h", "mf", "mh"):
                i += 2 + int(fc_tokens[i + 1])
            elif tag in ("mu", "mc"):
                i += 3 + int(fc_tokens[i + 2])
            else:
                i += 1

        if (
            best_faces is None
            or len(faces) > len(best_faces)
            or (len(faces) == len(best_faces) and "tongue" in name.lower())
        ):
            best_faces = faces
            best_name = name

    if not best_faces or best_name is None:
        raise RuntimeError(f"Mesh with {n_verts} vertices not found in '{ma_path}'")

    return best_name, best_faces


def _save_obj(path: Path, vertices: np.ndarray, faces: list[list[int]]) -> None:
    with path.open("w", encoding="utf-8") as f:
        # repr() of a float64 is the shortest string that round-trips exactly.
        for x, y, z in np.asarray(vertices, dtype=np.float64).tolist():
            f.write(f"v {x!r} {y!r} {z!r}\n")
        for face in faces:
            f.write("f " + " ".join(str(v + 1) for v in face) + "\n")


def run(cfg: TongueExtractConfig) -> list[Path]:
    """Extract neutral and all tongue pose OBJs from bs_tongue.npz and .ma topology."""
    if not cfg.npz_path.is_file():
        raise FileNotFoundError(f"NPZ file not found: '{cfg.npz_path}'")

    cfg.output_dir.mkdir(parents=True, exist_ok=True)

    with np.load(cfg.npz_path, allow_pickle=True) as data:
        # Source arrays are float32; widening to float64 is exact, and all
        # further math (neutral + delta, * scale) is done in float64.
        neutral = data["neutral"].astype(np.float64)
        n_verts = len(neutral)
        pose_names = [
            p.decode("utf-8") if isinstance(p, (bytes, bytearray)) else str(p)
            for p in data["poseNames"]
        ]

        best_name, best_faces = extract_mesh_faces_from_ma(cfg.ma_path, n_verts)
        print(
            f"Using topology '{best_name}': {n_verts} verts, {len(best_faces)} faces "
            f"(scale={cfg.scale})"
        )

        written: list[Path] = []
        neutral_out = cfg.output_dir / "neutral.obj"
        _save_obj(neutral_out, neutral * cfg.scale, best_faces)
        written.append(neutral_out)

        for pose in pose_names:
            if pose == "neutral":
                continue
            delta = data[pose].astype(np.float64)
            if delta.shape != neutral.shape:
                raise ValueError(
                    f"Pose '{pose}' shape {delta.shape} != neutral {neutral.shape}"
                )
            verts = (neutral + delta) * cfg.scale
            pose_out = cfg.output_dir / f"{pose}.obj"
            _save_obj(pose_out, verts, best_faces)
            written.append(pose_out)

    print(f"Done! Written {len(written)} tongue OBJ files -> '{cfg.output_dir}'")
    return written