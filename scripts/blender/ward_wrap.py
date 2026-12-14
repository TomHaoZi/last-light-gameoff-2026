"""Conform a layered headdress to the retained MakeHuman head.

Work in metres, glTF axes. Use one radial field for the lining, gauze, seams
and all individual fibres. Separate shrinkwrap modifiers collapse the layers
together and lose the millimetre-scale relief from the original master.
"""

from math import pi, tau

import bpy
import numpy as np
from mathutils.bvhtree import BVHTree
from ward_tailoring import islands, ramp

LINING = 'Continuous inner linen wrap'
EDGE = 'Undyed gauze selvage'
WRAPS = (LINING, EDGE, 'Aged layered face wraps', 'Shadowed wrap seams')
CAP = ('Undyed folded cap twill', 'Faded ward embroidery')
DRESS_FORM = np.array([0.0, 1.718, 0.074])
HEAD = np.array([0.0, 1.690, 0.064])
SCALE = 0.808
LAT, LON = 112, 224


def envelope(asset, names):
    xyz, faces = [], []
    for node in asset.doc['nodes']:
        if 'mesh' not in node or node.get('extras', {}).get('nurseLod', 0):
            continue
        for part in asset.doc['meshes'][node['mesh']]['primitives']:
            if asset.doc['materials'][part['material']]['name'] not in names:
                continue
            p = asset.read(part['attributes']['POSITION'])
            f = asset.read(part['indices']).reshape(-1, 3)
            faces.extend((f[p[f, 1].min(axis=1) > 1.548] + len(xyz)).tolist())
            xyz.extend(p)
    assert faces, names
    return BVHTree.FromPolygons(xyz, faces, all_triangles=True)


def radii(mesh, origin, rays):
    def cast(axis):
        _, _, _, distance = mesh.ray_cast(origin + axis * 0.24, -axis, 0.238)
        return np.nan if distance is None else 0.24 - distance

    return np.array([cast(v) for v in rays.reshape(-1, 3)]).reshape(rays.shape[:2])


def smooth(values, steps):
    # A fold may bridge a hollow, but it can't pin itself to the ear canal.
    for _ in range(steps):
        values = 0.5 * values + 0.25 * np.roll(values, 1, 1) + 0.25 * np.roll(values, -1, 1)
        strip = np.pad(values, ((1, 1), (0, 0)), mode='edge')
        values = 0.5 * values + 0.25 * (strip[2:] + strip[:-2])
    return values


def pressure_field(form, skull):
    lat, lon = np.mgrid[-pi / 2 : pi / 2 : complex(LAT + 1), 0:LON]
    lon *= tau / LON
    ring = np.cos(lat)
    rays = np.stack((ring * np.sin(lon), np.sin(lat), ring * np.cos(lon)), axis=-1)
    old = radii(envelope(form, (LINING,)), DRESS_FORM, rays)
    new = radii(envelope(skull, ('Mineral skin', 'Clouded eyes')), HEAD, rays)
    # The dressing is pulled tighter around the eyes and mouth. The first
    # winding covers the bridge and cheekbone; later ones keep their pleats.
    x, y, z = np.moveaxis(HEAD + rays * new[..., None], -1, 0)

    def relief(u, v, w, h):
        return np.exp(-((u / w) ** 2 + (v / h) ** 2)) * np.clip((z - 0.095) * 23, 0, 1)

    padding = (
        0.007
        - 0.007 * relief(abs(x) - 0.034, y - 1.689 - 0.07 * x, 0.024, 0.011)
        + 0.003 * relief(abs(x) - 0.037, y - 1.711 + 0.09 * x, 0.023, 0.010)
        - 0.004 * relief(x + 0.002, y - 1.622 + 0.13 * x, 0.024, 0.005)
        + 0.003 * relief(x, y - 1.659, 0.013, 0.013)
    )
    slack = np.clip(new + padding - old * SCALE, -0.032, 0.031)
    # The neck is an open boundary. Relax the lower edge instead of letting
    # a ray through the opening pull a filament inside the collar.
    field = np.nan_to_num(slack) * np.clip((rays[..., 1] + 0.93) * 5, 0, 1)
    return smooth(field, 5)


def press_cap(points):
    x, y, z = points.T
    t = (x - 0.011) / 0.098
    return np.column_stack(
        (0.901 * x - 0.009, y - 0.020 - 0.034 * x, z + 0.033 + 0.059 * t**2 - 0.052 * t**4)
    )


def press_badge(points):
    p = press_cap(points)
    # Seat the lower stitch as well as the two tips in the curved band.
    p[:, 2] += -0.0106 + 0.153 * (p[:, 1] - 1.8)
    return p


def jaw_tension(points):
    _, y, z = points.T
    return 0.82 * ramp(1.651, 1.596, y) * ramp(0.057, 0.132, z)


def rim_vertices(points, triangles):
    # The cap bindings and loose gauze threads share a material. Always move
    # all sides of a cord together, including the inside of a rolled edge.
    mask = np.zeros(len(points), bool)
    for patch in islands(len(points), triangles):
        if points[patch, 1].min() > 1.773 and np.ptp(points[patch, 0]) > 0.17:
            mask[patch] = True
    return mask


class Headdress:
    def __init__(self, form, skull):
        self.field = pressure_field(form, skull)

    def wrap(self, points):
        delta = points - DRESS_FORM
        radius = np.linalg.norm(delta, axis=1)
        direction = delta / radius[:, None]
        x, y, z = direction.T
        u = np.arctan2(x, z) * (LON / tau)
        v = (np.arcsin(y) / pi + 0.5) * LAT
        a, b = np.floor(u).astype(int), np.minimum(LAT - 1, v.astype(int))
        s, t = u - a, v - b

        def row(index):
            return (1 - s) * self.field[index, a] + s * self.field[index, a + 1]

        ease = (1 - t) * row(b) + t * row(b + 1)
        return HEAD + direction * (SCALE * radius + ease)[:, None]

    def master(self):
        for obj in bpy.context.scene.objects:
            if obj.type != 'MESH' or not obj.data.materials:
                continue
            role = obj.data.materials[0].name
            if role not in WRAPS + CAP:
                continue
            points = np.array([(v.co.x, v.co.z, -v.co.y) for v in obj.data.vertices])
            is_cap = role in CAP or obj.name.startswith('Cap ')
            shape = press_badge if role == CAP[1] else press_cap if is_cap else self.wrap
            fitted = shape(points)
            for vertex, (x, y, z) in zip(obj.data.vertices, fitted, strict=True):
                vertex.co = (x, -z, y)
            if not is_cap:
                jaw = obj.vertex_groups.get('jaw') or obj.vertex_groups.new(name='jaw')
                for i, tension in enumerate(jaw_tension(fitted)):
                    if tension > 0:
                        jaw.add([i], float(tension), 'REPLACE')
                        obj.vertex_groups['head'].add([i], 1 - float(tension), 'REPLACE')
            obj.data.update()

    def fit(self, asset):
        for mesh in asset.doc['meshes']:
            part = mesh['primitives'][0]
            role = asset.doc['materials'][part['material']]['name']
            if role not in WRAPS + CAP:
                continue
            attrs = part['attributes']
            p = asset.read(attrs['POSITION']).astype(float)
            n = asset.read(attrs['NORMAL']).astype(float)
            cap = np.full(len(p), role in CAP)
            if role == EDGE:
                cap = rim_vertices(p, asset.read(part['indices']).reshape(-1, 3))
            fit_cap = press_badge if role == CAP[1] else press_cap
            for take, deform in ((cap, fit_cap), (~cap, self.wrap)):
                if not take.any():
                    continue
                sample = p[take]
                # Transform normals by the cofactor matrix at each vertex.
                # Keep the original UV splits on the rolled and torn edges.
                a, b, c = (deform(sample + e) - deform(sample - e) for e in np.eye(3) * 1e-5)
                basis = np.stack((np.cross(b, c), np.cross(c, a), np.cross(a, b)), axis=1)
                normal = np.einsum('nij,ni->nj', basis, n[take])
                n[take] = normal / np.linalg.norm(normal, axis=1, keepdims=True)
                p[take] = deform(sample)
            assert np.isfinite(n).all(), role
            asset.replace(attrs['POSITION'], p)
            asset.replace(attrs['NORMAL'], n)
            # The mouth moves under the dressing; the eyes and cap stay fixed.
            tension = jaw_tension(p)
            if not tension.any():
                continue
            weights = asset.read(attrs['WEIGHTS_0'])
            links = asset.read(attrs['JOINTS_0'])
            assert np.all(links[:, 0] == asset.bone_ids['head'])
            weights[:, 0] = 1 - tension
            weights[:, 1] = tension
            links[:, 1] = asset.bone_ids['jaw']
            asset.replace(attrs['WEIGHTS_0'], weights)
            asset.replace(attrs['JOINTS_0'], links)


def sew(bench, name, panel, pigment):
    """Cut UVs along the true length of each warp and weft."""
    rows, cols, _ = panel.shape
    faces = [(i, i + 1, i + cols + 1, i + cols) for i in range((rows - 1) * cols) if i % cols != cols - 1]
    obj = bench.make('Cap | ' + name, panel.reshape(-1, 3), faces, pigment, 'Textile')
    uv = obj.data.uv_layers.active.data
    dist = []
    for axis in (1, 0):
        edges = np.diff(panel, axis=axis)
        lengths = np.linalg.norm(edges, axis=2).mean(axis=1 - axis)
        dist.append(np.r_[0.0, lengths.cumsum() * 13])
    for loop in obj.data.loops:
        r, c = divmod(loop.vertex_index, cols)
        uv[loop.index].uv = dist[0][c], dist[1][r]


def close_side(bench, band, top, sign):
    """Join both edges with a gusset that turns under at the back."""
    width = len(top)
    t = np.linspace(0, 1, width)
    start, end = band[0], top[-1]
    seam = np.linspace(start, end, width)
    seam[:, 0] += sign * 0.016 * np.sin(t * pi)
    seam[:, 1] += 0.008 * np.sin(t * pi)
    seam[:, 2] -= 0.012 * np.sin(t * pi)
    # Each station at the band must hit the original vertex exactly.
    panel = np.linspace(seam, top, len(band))
    panel += (band - panel[:, 0])[:, None, :] * (1 - t[None, :, None])
    for k, row in enumerate(panel[1:-1], 1):
        row[:, 0] += sign * (0.005 - 0.001 * k) * np.sin(t * pi)
    # A short, folded end prevents a zero-area tip at the last station.
    panel[:, -1] = np.linspace(end + [0.0013 * sign, -0.001, -0.002], end, len(band))
    sew(bench, 'folded side gore', panel, '9b8772')
    bench.tube('Cap | piped return', panel[0], 0.0019, '7b6756', 'Textile', sides=5)
    # Heads of two slightly tarnished cap pins in the lower fold.
    point = panel[1, 2]
    shape = [(0, 0.004), (0.0018, 0.0046), (0.0024, 0.0026), (0.0027, 0.0011)]
    circles = [
        [point + [s * sign, r * np.cos(a), r * np.sin(a)] for a in np.arange(12) * tau / 12]
        for s, r in shape
    ]
    faces = [
        (k + j, k + (j + 1) % 12, k + 12 + (j + 1) % 12, k + 12 + j)
        for k in (0, 12, 24)
        for j in range(12)
    ]
    faces += [tuple(range(12)), tuple(range(36, 48))]
    bench.make('Cap | bar pin', np.vstack(circles), faces, '79613d', 'Hardware', far=False)


def folded_crown(bench):
    """Gather the back of the cap into a turned hem, sewn to row four."""
    rows, width = 13, 29
    brim = np.array(bench.cloth.xyz).reshape(-1, width, 3)
    # Control stations in Blender axes from the cap band over the skull.
    u = np.linspace(-1.0, 1.0, width)
    start = brim[4]
    x = start[:, 0]
    shoulder = np.column_stack((x * 0.99, -0.064 + 0.052 * u * u, 1.845 - 0.016 * u * u))
    crown = np.column_stack((x * 0.83, 0.025 - 0.008 * u * u, 1.843 - 0.055 * u * u))
    hem = np.column_stack((x * 0.66, 0.052 - 0.016 * u * u, 1.752 - 0.020 * u * u))

    def row(t):
        s = 1 - t
        p = start * s**3 + shoulder * (3 * t * s * s) + crown * (3 * t * t * s) + hem * t**3
        gather = (0.0018 + 0.0014 * t) * np.sin(5 * pi * u + 2 * t) * np.sin(pi * t) ** 2
        p[:, 1] += t * gather
        p[:, 2] += s * gather
        return p

    rings = np.stack([row(t) for t in np.linspace(0, 1, rows + 1)])
    sew(bench, 'gathered crown', rings, 'ae9d83')
    for side, sign in ((0, -1), (-1, 1)):
        close_side(bench, brim[:5, side], rings[:, side], sign)
        bench.tube(
            'Crown | rolled binding', [*brim[:4, side], *rings[:, side]], 0.0021, 'b8aa97', 'Textile'
        )
    bench.tube('Crown | nape turn', hem, 0.0026, '837362', 'Textile')
    for col in (9, 19):
        bench.tube('Crown | pressed tuck', rings[:, col], 0.0012, '907c63', 'Textile', far=False)
    # A dark folded return behind the thin front panel occludes the seam
    # even in a close shot from above.
    inside = np.stack([brim[5], brim[4], brim[3]])
    inside[:, :, 1] += 0.0012
    sew(bench, 'turned facing', inside, '897867')
