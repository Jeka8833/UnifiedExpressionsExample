"""Extract morph-target position deltas from a glTF mesh and build the SVD input matrix."""

from __future__ import annotations

import logging
from dataclasses import dataclass
from typing import Any

import numpy as np

from blendshape_compiller.svd.gltf import GltfDocument, GltfError

log = logging.getLogger(__name__)


@dataclass(frozen=True)
class MorphTargetSet:
    """Position deltas of every morph target of one mesh.

    ``deltas`` has shape ``(K, V, 3)``: K targets, V vertices, float64.
    When the mesh has several primitives, their vertices are concatenated in
    primitive order.
    """

    mesh_index: int
    mesh_name: str | None
    names: tuple[str, ...]
    deltas: np.ndarray

    @property
    def target_count(self) -> int:
        return self.deltas.shape[0]

    @property
    def vertex_count(self) -> int:
        return self.deltas.shape[1]

    def to_matrix(self) -> np.ndarray:
        """Return A with shape ``(V * 3, K)``.

        Column k is target k flattened as ``x0, y0, z0, x1, y1, z1, ...``.
        """
        k = self.target_count
        # (K, V, 3) -> (K, 3V) is row-major, i.e. x0,y0,z0,x1,...; the transpose
        # is Fortran-contiguous, which is the layout LAPACK wants anyway.
        return self.deltas.reshape(k, -1).T


def extract_morph_targets(doc: GltfDocument, mesh: int | str | None = None) -> MorphTargetSet:
    """Read POSITION deltas of all morph targets of a mesh.

    ``mesh`` selects the mesh by index or name. When omitted, the file must
    contain exactly one mesh with morph targets.
    """
    meshes: list[dict[str, Any]] = doc.json.get("meshes", [])
    mesh_index = _select_mesh(meshes, mesh)
    mesh_obj = meshes[mesh_index]
    primitives = mesh_obj.get("primitives", [])

    target_counts = {len(p.get("targets", [])) for p in primitives}
    if len(target_counts) != 1:
        raise GltfError(
            f"mesh {mesh_index}: primitives have different morph target counts {sorted(target_counts)}"
        )
    k = target_counts.pop()
    if k == 0:
        raise GltfError(f"mesh {mesh_index} has no morph targets")

    blocks: list[np.ndarray] = []  # each (K, V_p, 3)
    seen: set[tuple[int, ...]] = set()
    for p_index, prim in enumerate(primitives):
        position = prim.get("attributes", {}).get("POSITION")
        if position is None:
            raise GltfError(f"mesh {mesh_index} primitive {p_index} has no POSITION attribute")
        targets = prim["targets"]
        # Primitives that share the same vertex data (e.g. split only by
        # material) would otherwise duplicate rows of A.
        key = (int(position), *(int(t.get("POSITION", -1)) for t in targets))
        if key in seen:
            log.debug("mesh %d primitive %d shares vertex data, skipped", mesh_index, p_index)
            continue
        seen.add(key)

        vertex_count = int(doc.accessor(position)["count"])
        block = np.zeros((k, vertex_count, 3), dtype=np.float64)
        for t_index, target in enumerate(targets):
            acc_index = target.get("POSITION")
            if acc_index is None:
                continue  # target does not move positions of this primitive
            values = doc.read_accessor(acc_index)
            if values.shape != (vertex_count, 3):
                raise GltfError(
                    f"mesh {mesh_index} primitive {p_index} target {t_index}: POSITION has "
                    f"shape {values.shape}, expected ({vertex_count}, 3)"
                )
            block[t_index] = values
        blocks.append(block)

    deltas = np.concatenate(blocks, axis=1) if len(blocks) > 1 else blocks[0]
    names = _target_names(doc, mesh_obj, k)
    return MorphTargetSet(
        mesh_index=mesh_index,
        mesh_name=mesh_obj.get("name"),
        names=names,
        deltas=deltas,
    )


def _select_mesh(meshes: list[dict[str, Any]], mesh: int | str | None) -> int:
    if not meshes:
        raise GltfError("file contains no meshes")
    if isinstance(mesh, int):
        if not 0 <= mesh < len(meshes):
            raise GltfError(f"mesh index {mesh} out of range (have {len(meshes)})")
        return mesh
    if isinstance(mesh, str):
        matches = [i for i, m in enumerate(meshes) if m.get("name") == mesh]
        if not matches:
            available = [m.get("name") for m in meshes]
            raise GltfError(f"no mesh named {mesh!r}; available: {available}")
        if len(matches) > 1:
            raise GltfError(f"mesh name {mesh!r} is ambiguous (indices {matches})")
        return matches[0]

    with_targets = [
        i for i, m in enumerate(meshes) if any(p.get("targets") for p in m.get("primitives", []))
    ]
    if not with_targets:
        raise GltfError("file contains no mesh with morph targets")
    if len(with_targets) > 1:
        described = ", ".join(f"{i}={meshes[i].get('name')!r}" for i in with_targets)
        raise GltfError(f"several meshes have morph targets ({described}); choose one")
    return with_targets[0]


def _target_names(doc: GltfDocument, mesh_obj: dict[str, Any], k: int) -> tuple[str, ...]:
    """Resolve target names, falling back to indices ("0", "1", ...).

    Lookup order:
      1. ``mesh.extras.targetNames`` (the de-facto standard, Blender / three.js)
      2. ``primitive.extras.targetNames`` (some exporters put it there)
      3. per-target ``extras.name``, then the name of the target's POSITION accessor
    """
    candidates: list[tuple[str, Any]] = [("mesh.extras", _extras(mesh_obj).get("targetNames"))]
    for i, prim in enumerate(mesh_obj.get("primitives", [])):
        candidates.append((f"primitives[{i}].extras", _extras(prim).get("targetNames")))

    for source, names in candidates:
        if names is None:
            continue
        if isinstance(names, list) and len(names) == k and all(isinstance(n, str) for n in names):
            log.debug("target names taken from %s.targetNames", source)
            return tuple(names)
        log.warning("ignoring %s.targetNames: expected %d strings, got %r", source, k, names)

    targets = mesh_obj["primitives"][0]["targets"]
    per_target: list[str | None] = []
    for target in targets:
        name = _extras(target).get("name")
        if not isinstance(name, str) and target.get("POSITION") is not None:
            name = doc.accessor(int(target["POSITION"])).get("name")
        per_target.append(name if isinstance(name, str) and name else None)
    if all(per_target):
        log.debug("target names taken from per-target extras / accessor names")
        return tuple(per_target)  # type: ignore[arg-type]

    log.warning("no morph target names found, using indices")
    return tuple(str(i) for i in range(k))


def _extras(obj: dict[str, Any]) -> dict[str, Any]:
    extras = obj.get("extras")
    return extras if isinstance(extras, dict) else {}
