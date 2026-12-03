#!/usr/bin/env python3
"""Scan GLB files and maintain site/models/models.json for the web viewer."""

from __future__ import annotations

import argparse
import json
import shutil
import struct
from pathlib import Path
from typing import Any

KNOWN_PRESETS: dict[str, dict[str, Any]] = {
    "face_decomposed.glb": {
        "id": "face_decomposed",
        "title": "ICT-FaceKit Decomposed (Unified Expressions)",
        "category": "face",
        "description": "Face mesh with ARKit blendshapes geodesically decomposed into VRCFT Unified Expressions.",
        "visibleByDefault": True,
        "vrcftRole": "face",
        "transform": {"position": [0.0, 0.0, 0.0], "rotation": [0.0, 0.0, 0.0], "scale": 1.0},
        "materialDefaults": {"color": "#d1b8ab", "roughness": 0.65},
        "license": "ICT-FaceKit (USC-ICT)",
    },
    "tongue.glb": {
        "id": "tongue",
        "title": "Claire Tongue Blendshapes",
        "category": "tongue",
        "description": "16 directional and shape tongue blendshapes extracted from Audio2Face-3D Claire + Maya-ACE topology.",
        "visibleByDefault": False,
        "vrcftRole": "tongue",
        "transform": {"position": [0.0, -3.2, 2.2], "rotation": [0.0, 0.0, 0.0], "scale": 0.85},
        "materialDefaults": {"color": "#c75761", "roughness": 0.35},
        "license": "NVIDIA Audio2Face-3D Claire / Maya-ACE",
    },
}


def inspect_glb(glb_path: Path) -> dict[str, Any]:
    """Read basic mesh and morph target metadata from a GLB binary without external deps."""
    raw = glb_path.read_bytes()
    size_bytes = len(raw)
    if len(raw) < 20 or raw[:4] != b"glTF":
        return {"sizeBytes": size_bytes, "morphCount": 0, "targetNames": []}

    json_len, json_type = struct.unpack("<I4s", raw[12:20])
    if json_type != b"JSON" or 20 + json_len > len(raw):
        return {"sizeBytes": size_bytes, "morphCount": 0, "targetNames": []}

    doc = json.loads(raw[20 : 20 + json_len].decode("utf-8"))
    target_names: list[str] = []
    vert_count = 0
    tri_count = 0

    for mesh in doc.get("meshes", []):
        extras = mesh.get("extras") or {}
        if isinstance(extras.get("targetNames"), list):
            for name in extras["targetNames"]:
                normalized = str(name)
                if normalized not in target_names:
                    target_names.append(normalized)
        for prim in mesh.get("primitives", []):
            attrs = prim.get("attributes", {})
            if "POSITION" in attrs:
                vert_count += int(doc["accessors"][attrs["POSITION"]].get("count", 0))
            if "indices" in prim:
                tri_count += int(doc["accessors"][prim["indices"]].get("count", 0)) // 3
            if not target_names and prim.get("targets"):
                for idx, target in enumerate(prim["targets"]):
                    pos_idx = target.get("POSITION")
                    name = doc["accessors"][pos_idx].get("name") if pos_idx is not None else None
                    target_names.append(name or f"target_{idx}")

    return {
        "sizeBytes": size_bytes,
        "verts": vert_count,
        "tris": tri_count,
        "morphCount": len(target_names),
        "targetNames": target_names,
    }


def build_manifest(models_dir: Path, sync_from: Path | None = None) -> Path:
    models_dir.mkdir(parents=True, exist_ok=True)
    if sync_from is not None and sync_from.is_dir():
        for src in sorted(sync_from.glob("*.glb")):
            dst = models_dir / src.name
            if src.resolve() != dst.resolve():
                shutil.copy2(src, dst)
                print(f"[SYNC] {src} -> {dst}")

    manifest_path = models_dir / "models.json"
    existing_by_file: dict[str, dict[str, Any]] = {}
    if manifest_path.is_file():
        try:
            old = json.loads(manifest_path.read_text(encoding="utf-8"))
            for item in old.get("models", []):
                if "filename" in item:
                    existing_by_file[item["filename"]] = item
        except (json.JSONDecodeError, OSError):
            pass

    glb_files = sorted(models_dir.glob("*.glb"))
    ordered = sorted(
        glb_files,
        key=lambda path: (
            0 if path.name == "face_decomposed.glb" else 1 if path.name == "tongue.glb" else 2,
            path.name,
        ),
    )
    entries: list[dict[str, Any]] = []
    for glb in ordered:
        stats = inspect_glb(glb)
        preset = KNOWN_PRESETS.get(glb.name, {})
        prev = existing_by_file.get(glb.name, {})
        stem = glb.stem
        entry = {
            "id": prev.get("id") or preset.get("id") or stem.lower().replace(" ", "_"),
            "filename": glb.name,
            "url": f"./models/{glb.name}",
            "title": prev.get("title") or preset.get("title") or stem.replace("_", " ").title(),
            "category": prev.get("category") or preset.get("category") or "custom",
            "description": prev.get("description") or preset.get("description") or f"Custom GLB blendshape asset ({glb.name}).",
            "visibleByDefault": prev.get("visibleByDefault", preset.get("visibleByDefault", False)),
            "vrcftRole": prev.get("vrcftRole") or preset.get("vrcftRole") or "custom",
            "transform": prev.get("transform") or preset.get("transform") or {
                "position": [0.0, 0.0, 0.0], "rotation": [0.0, 0.0, 0.0], "scale": 1.0,
            },
            "materialDefaults": prev.get("materialDefaults") or preset.get("materialDefaults") or {
                "color": "#c9c4be", "roughness": 0.55,
            },
            "license": prev.get("license") or preset.get("license") or "Custom",
            "stats": stats,
        }
        entries.append(entry)

    payload = {"schemaVersion": 1, "models": entries}
    manifest_path.write_text(json.dumps(payload, indent=2, ensure_ascii=False) + "\n", encoding="utf-8")
    print(f"[OK] Wrote {manifest_path} ({len(entries)} model(s))")
    return manifest_path


def main() -> None:
    parser = argparse.ArgumentParser(description="Generate site/models/models.json from GLB files.")
    parser.add_argument("--models-dir", type=Path, default=Path(__file__).resolve().parent / "models")
    parser.add_argument("--sync-from", type=Path, default=None, help="Optional folder (e.g. output/blender) to copy *.glb from")
    args = parser.parse_args()
    build_manifest(args.models_dir, sync_from=args.sync_from)


if __name__ == "__main__":
    main()