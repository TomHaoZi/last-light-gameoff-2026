"""Original bevel, casting, spun-profile and AO exporter for the 17:59 sets.
Import only inside an isolated Blender authoring job. One scene per process.
Geometry is expressed in metres, game +Y up and +Z toward camera.
"""

from math import cos, pi, sin, sqrt, tau
from pathlib import Path
from random import Random

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree

root = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
rand = Random(1759)
families = {
    "Casting": (
        0.41,
        0.34,
        {
            "jade": "24504a",
            "ridge": "316258",
            "night": "112532",
            "black": "162027",
            "tide": "365456",
            "maroon": "711d19",
            "brick": "a33421",
            "box": "7c3325",
            "chip": "a95f3d",
            "teal": "1b5c51",
            "bottle": "497662",
        },
    ),
    "Hardware": (
        0.30,
        0.80,
        {
            "brass": "c08c46",
            "lit": "e6c381",
            "copper": "a56a42",
            "tin": "aab5b6",
            "rust": "6e432a",
            "coal": "354044",
            "gun": "53605d",
        },
    ),
    "Soft": (
        0.75,
        0.025,
        {
            "cable": "111919",
            "ink": "10191a",
            "plaster": "61675f",
            "wainscot": "2b4545",
            "umber": "22180f",
            "oak": "694432",
            "walnut": "4e2c21",
            "hide": "461f15",
            "saddle": "995c31",
            "linen": "ddd3bc",
            "paper": "c59f69",
            "card": "a78052",
            "cream": "e6d8ac",
            "grout": "293335",
            "felt": "1e3736",
            "hall": "233532",
            "boots": "171312",
        },
    ),
    "Glow": (0.27, 0.1, {"light": "ffc976"}),
    "Signal": (0.25, 0.1, {"alarm": "ff361b"}),
    "Lamp enamel": (0.32, 0.04, {"shade": "236850"}),
}


def rgb(h):
    return tuple(
        (u / 12.92 if u <= 0.04045 else ((u + 0.055) / 1.055) ** 2.4)
        for u in (int(h[i : i + 2], 16) / 255 for i in range(0, 6, 2))
    ) + (1.0,)


def material(name, col, r, m):
    x = bpy.data.materials.new(name)
    x.diffuse_color = col
    x.use_nodes = True
    p = x.node_tree.nodes.get("Principled BSDF")
    for slot, value in [("Base Color", col), ("Roughness", r), ("Metallic", m)]:
        p.inputs[slot].default_value = value
    return x


swatch = {
    k: (name, material(k, rgb(col), r, m), rgb(col))
    for name, (r, m, palette) in families.items()
    for k, col in palette.items()
}
runtime_mats = {name: material(name, (1, 1, 1, 1), r, m) for name, (r, m, _) in families.items()}
assemblies = {}
pivot = None


def xyz(p):
    x, y, z = p
    return Vector((x, -z, y))


def assembly(name, centre=(0, 0, 0)):
    global pivot
    coll = bpy.data.collections.new(name + " | workshop")
    bpy.context.scene.collection.children.link(coll)
    axis = bpy.data.objects.new(name + " pivot", None)
    coll.objects.link(axis)
    axis.location = xyz(centre)
    axis.empty_display_size = 0.04
    assemblies[name] = pivot = (axis, coll, [])


def part(name, finish, points, faces, bevel=0, segments=2, smooth=False):
    axis, coll, pieces = pivot
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata([xyz(p) - axis.location for p in points], [], faces)
    mesh.update()
    bm = bmesh.new()
    bm.from_mesh(mesh)
    bmesh.ops.recalc_face_normals(bm, faces=bm.faces[:])
    if bevel:
        bmesh.ops.bevel(
            bm,
            geom=[e for e in bm.edges if e.calc_face_angle(0) > 0.38],
            offset=bevel,
            segments=segments,
            affect="EDGES",
            clamp_overlap=True,
        )
    bm.to_mesh(mesh)
    bm.free()
    if smooth:
        for face in mesh.polygons:
            face.use_smooth = len(face.vertices) == 4
    mesh.materials.append(swatch[finish][1])
    obj = bpy.data.objects.new(name, mesh)
    coll.objects.link(obj)
    obj.parent = axis
    pieces.append((obj, finish))
    return obj


def extrude(label, m, shape, bounds, axis="z", bevel=0, segments=2):
    n = len(shape)
    pts = [
        (x, y, t) if axis == "z" else (x, t, y) if axis == "y" else (t, y, x)
        for t in bounds
        for x, y in shape
    ]
    faces = [tuple(range(n)), tuple(range(n, 2 * n))] + [
        (i, (i + 1) % n, n + (i + 1) % n, n + i) for i in range(n)
    ]
    part(label, m, pts, faces, bevel, segments)


def box(name, m, c, d, b=0.0015, seg=2):
    x, y, z = c
    a, k, h = [v * 0.5 for v in d]
    extrude(
        name,
        m,
        [(x - a, y - k), (x + a, y - k), (x + a, y + k), (x - a, y + k)],
        (z - h, z + h),
        "z",
        min(a * 0.78, k * 0.78, h * 0.78, b),
        seg,
    )


def path(name, m, line, r=0.005, n=10, closed=False):
    line = [Vector(p) for p in line]
    count = len(line)
    vs = []
    u = None
    for i, p in enumerate(line):
        tang = (
            line[(i + 1) % count if closed else min(count - 1, i + 1)]
            - line[(i - 1) % count if closed else max(0, i - 1)]
        ).normalized()
        u = (tang.orthogonal() if u is None else u - tang * tang.dot(u)).normalized()
        v = tang.cross(u).normalized()
        for j in range(n):
            a = tau * j / n
            vs.append(p + (u * cos(a) + v * sin(a)) * r)
    faces = []
    for i in range(count if closed else count - 1):
        a = i * n
        b = ((i + 1) % count) * n
        faces.extend((a + j, b + j, b + (j + 1) % n, a + (j + 1) % n) for j in range(n))
    if not closed:
        faces.extend((tuple(range(n)), tuple(range((count - 1) * n, count * n))))
    part(name, m, vs, faces, smooth=True)


def spin(name, m, c, profile, axis=(0, 0, 1), steps=32):
    axis = Vector(axis).normalized()
    u = axis.orthogonal().normalized()
    v = axis.cross(u)
    origin = Vector(c)
    vs = [
        origin + t * axis + r * (u * cos(tau * j / steps) + v * sin(tau * j / steps))
        for t, r in profile
        for j in range(steps)
    ]
    last = len(vs) - steps
    fs = [tuple(range(steps)), tuple(range(last, last + steps))]
    fs.extend(
        (a + j, a + (j + 1) % steps, a + steps + (j + 1) % steps, a + steps + j)
        for a in range(0, last, steps)
        for j in range(steps)
    )
    part(name, m, vs, fs, smooth=True)


def circle(name, m, c, r, t, n=80):
    x, y, z = c
    path(name, m, [(x + r * sin(j * tau / n), y + r * cos(j * tau / n), z) for j in range(n)], t, 10, True)


def rivet(x, y, z, r=0.006, finish="brass"):
    spin("Slotted machine screw", finish, (x, y, z), [(0, r), (0.22 * r, r), (0.4 * r, 0.78 * r)], steps=12)
    angle = rand.uniform(0, pi)
    path(
        "Recess",
        "ink",
        [(x + f * r * cos(angle), y + f * r * sin(angle), z + 0.40 * r) for f in (-0.65, 0.65)],
        0.093 * r,
        5,
    )


def frame(name, m, x, y, z, w, h, d, a, b=0.001):
    for side in (-1, 1):
        box(name + " rail", m, (x, y + side * (h - a) / 2, z), (w, a, d), b)
        box(name + " stile", m, (x + side * (w - a) / 2, y, z), (a, h - 2 * a, d), b)


Y = (0, 1, 0)
X = (1, 0, 0)


def build_export(group, axis, pieces):
    points = []
    fcs = []
    smooth = []
    key = []
    colors = []
    materials = []
    for item, finish in pieces:
        family, _, rgba = swatch[finish]
        if family not in materials:
            materials.append(family)
        idx = materials.index(family)
        off = len(points)
        m = item.data
        points.extend(v.co.copy() for v in m.vertices)
        variation = rand.uniform(0.948, 1.049)
        colors.extend([tuple(c * variation for c in rgba[:3])] * len(m.vertices))
        for poly in m.polygons:
            fcs.append(tuple(off + i for i in poly.vertices))
            smooth.append(poly.use_smooth)
            key.append(idx)
    data = bpy.data.meshes.new(group + " grouped")
    data.from_pydata(points, [], fcs)
    data.update()
    for name in materials:
        data.materials.append(runtime_mats[name])
    for face, mat, soft in zip(data.polygons, key, smooth):
        face.material_index = mat
        face.use_smooth = soft
    # Fixed low-discrepancy rays give repeatable contact at screws and seams.
    tree = BVHTree.FromPolygons(points, fcs)
    rgb_flat = []
    dirs = [
        (
            sqrt((i + 0.5) / 12) * cos(i * 2.39996),
            sqrt((i + 0.5) / 12) * sin(i * 2.39996),
            sqrt(1 - (i + 0.5) / 12),
        )
        for i in range(12)
    ]
    for vert, col in zip(data.vertices, colors):
        n = vert.normal.copy()
        u = n.orthogonal().normalized()
        v = n.cross(u)
        p = vert.co + n * 0.00018
        amount = 0
        for a, b, c in dirs:
            distance = tree.ray_cast(p, u * a + v * b + n * c, 0.061)[3]
            if distance is not None:
                amount += 1 - distance / 0.061
        shade = 1 - 0.62 * amount / 12
        rgb_flat.extend([col[0] * shade, col[1] * shade, col[2] * shade, 1])
    attr = data.color_attributes.new(name="Patina", type="BYTE_COLOR", domain="POINT")
    attr.data.foreach_set("color", rgb_flat)
    data.color_attributes.active_color = attr
    o = bpy.data.objects.new(group, data)
    bpy.context.scene.collection.objects.link(o)
    o.location = axis.location
    o["fabricated_parts"] = len(pieces)
    print(group, len(pieces), "items /", len(points), "vertices")
    return o


def publish(stem):
    target = root / ("dist/3d/assets/env/" + stem + ".glb")
    source = root / ("art/blender/" + stem + ".blend")
    # Save the editable workshop before flattening draw groups. Keep component
    # names and clean paths in the .blend. No linked libraries or external maps.
    bpy.context.scene.unit_settings.system = "METRIC"
    bpy.context.view_layer.update()
    if (not source.exists() and not target.exists()) or "--replace" in __import__("sys").argv:
        bpy.ops.wm.save_as_mainfile(filepath=str(source), compress=True, check_existing=False)
    else:
        raise RuntimeError("Regenerating " + stem + " requires -- --replace")
    bpy.ops.object.select_all(action="DESELECT")
    for name, (axis, _, pieces) in assemblies.items():
        o = build_export(name, axis, pieces)
        o.select_set(True)
        bpy.context.view_layer.objects.active = o
    result = bpy.ops.export_scene.gltf(
        filepath=str(target),
        export_format="GLB",
        use_selection=True,
        export_extras=True,
        export_yup=True,
        export_animations=False,
        export_cameras=False,
        export_lights=False,
        export_texcoords=False,
        export_vertex_color="ACTIVE",
    )
    if result != {"FINISHED"}:
        raise RuntimeError(result)
    print(
        stem + " exported",
        target.stat().st_size,
        "bytes",
        sum(len(items) for _, _, items in assemblies.values()),
        "parts",
    )
