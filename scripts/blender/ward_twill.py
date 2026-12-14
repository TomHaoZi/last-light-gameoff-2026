"""Pressed cotton twill shared by the cap and gown. All wear is in UV space."""

from math import tau
from pathlib import Path
from tempfile import TemporaryDirectory

import bpy
import numpy as np


def stain(rng, grid, warp, weft):
    """Periodic cubic interpolation, so adjacent fabric charts meet."""
    table = rng.uniform(-1, 1, (grid, grid)).astype('f')

    def interval(t):
        start = np.floor(t * grid)
        f = t * grid - start
        i = start.astype(int) % grid
        return i, (i + 1) % grid, f * f * (3 - 2 * f)

    i, j, s = interval(warp)
    k, row, t = interval(weft)
    return ((1 - s) * table[k, i] + s * table[k, j]) * (1 - t) + (
        (1 - s) * table[row, i] + s * table[row, j]
    ) * t


def twill():
    size = 2048
    rng = np.random.default_rng(1759)
    x = np.arange(size, dtype='f')[None, :] / size
    y = x.T
    pull = stain(rng, 9, x, y)
    bias = stain(rng, 26, x, y)
    wear = stain(rng, 71, x, y)
    lint = stain(rng, 229, x, y)
    # Two over, two under. Thread shows on the diagonal, but broad changes
    # in colour come from old washing and abrasion, not from the weave.
    warp = tau * (448 * x + 3.6 * pull + 0.34 * bias)
    weft = tau * (224 * y + 1.8 * bias + 0.43 * pull)
    rib = 0.5 + 0.47 * np.cos(0.25 * (warp - weft))
    yarn = np.cos(warp) * rib + np.cos(weft) * (1 - rib)
    nap = 0.019 * pull + 0.021 * bias + 0.024 * wear + 0.015 * lint + 0.012 * yarn
    tide = 0.45 * pull + 0.39 * bias + 0.19 * wear + 0.094 * lint
    wash = np.maximum(tide - 0.11, 0) + 0.14 * np.exp(-970 * (tide - 0.24) ** 2)
    colour = (0.636 + nap)[..., None] * np.array([1.0, 0.976, 0.878], dtype='f')
    colour -= wash[..., None] * np.array([0.133, 0.2, 0.225], dtype='f')
    yield 'Ivory twill 2K | baked', colour, False

    # Derive the tangent normal from the same weave plus longer pressed
    # pleats. Keep the existing 2K by 1K normal atlas and orientation.
    pleat = np.exp(-39 * (bias - 0.18 * pull) ** 2)
    height = (0.046 * yarn + 0.018 * lint + 0.19 * pleat + 0.21 * wear)[::2]
    dx = np.roll(height, 1, 1) - np.roll(height, -1, 1)
    dy = np.roll(height, 1, 0) - np.roll(height, -1, 0)
    normal = np.stack((dx, dy, np.ones_like(dx)), axis=2)
    normal /= np.linalg.norm(normal, axis=2, keepdims=True)
    yield 'Twill grain normal | baked', 0.5 + 0.5 * normal, True


def dress_twill(asset):
    """Replace the two packed images in both masters, retaining all UVs."""
    material = next(m for m in asset.doc['materials'] if m['name'] == 'Uniform dye | woven twill')
    for name, pixels, normal in twill():
        texture = (
            material['normalTexture'] if normal else material['pbrMetallicRoughness']['baseColorTexture']
        )
        image = asset.doc['images'][asset.doc['textures'][texture['index']]['source']]
        native = bpy.data.images[name]
        h, w, _ = pixels.shape
        assert tuple(native.size) == (w, h)
        scratch = bpy.data.images.new('Ward loom', w, h, alpha=False)
        scratch.colorspace_settings.name = 'Non-Color'
        rgba = np.dstack((pixels, np.ones((h, w), dtype='f')))
        scratch.pixels.foreach_set(rgba.ravel())
        with TemporaryDirectory() as folder:
            path = Path(folder) / ('Twill relief.png' if normal else 'Washed linen.jpg')
            scratch.filepath_raw = str(path)
            scratch.file_format = 'PNG' if normal else 'JPEG'
            scratch.save()
            data = path.read_bytes()
            cloth = bpy.data.images.load(str(path))
            cloth.colorspace_settings.name = native.colorspace_settings.name
            cloth.pack()
            cloth.filepath = '//' + path.name
        native.user_remap(cloth)
        bpy.data.images.remove(native)
        bpy.data.images.remove(scratch)
        cloth.name = name
        view = asset.doc['bufferViews'][image['bufferView']]
        view.update(byteOffset=len(asset.data), byteLength=len(data))
        asset.data.extend(data)
