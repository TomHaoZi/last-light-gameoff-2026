"""Author LAST LIGHT service-bench assets. Run one background Blender job at a time.
Inputs are immutable: original project hand master, workstation GLBs, and Will Evarts'
CC0 Pipe Wrench (Poly Haven). No network, rendering or external textures required.
"""

from math import cos, exp, pi, radians, sin, tau
from pathlib import Path

import bmesh
import bpy
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / "art/blender"
ENV = ROOT / "dist/3d/assets/env"
HANDS = ROOT / "dist/3d/assets/janitor"
V = Vector
brass, light, copper = "a38a56", "d9c9a2", "97664a"
steel, iron, red = "848e89", "383f40", "ac533d"


def game(p):
    x, y, z = p
    return (x, -z, y)


def color(hexcode):
    s = [int(hexcode[i : i + 2], 16) / 255 for i in (0, 2, 4)]
    return [v / 12.92 if v < 0.04045 else ((v + 0.055) / 1.055) ** 2.4 for v in s] + [1.0]


def finish(name, metallic, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get("Principled BSDF")
    p.inputs["Metallic"].default_value = metallic
    p.inputs["Roughness"].default_value = rough
    col = m.node_tree.nodes.new("ShaderNodeVertexColor")
    col.layer_name = "Finish"
    m.node_tree.links.new(col.outputs["Color"], p.inputs["Base Color"])
    return m


class Batch:
    """Hand-profiled shells, hollow annuli and chased outlines; no intersecting cube stamps."""

    def __init__(self, coords=game):
        self.xyz = coords
        self.v = []
        self.f = []
        self.paint = []
        self.smooth = []

    def face(self, corners, smooth=False):
        self.f.append(tuple(corners))
        self.smooth.append(smooth)

    def rings(self, rows, shades, close=False, cap=False, smooth=True):
        k, n = len(self.v), len(rows[0])
        for row, shade in zip(rows, shades):
            assert len(row) == n
            self.v.extend(self.xyz(p) for p in row)
            self.paint.extend(color(shade) * n)
        for j in range(len(rows) if close else len(rows) - 1):
            a = k + n * j
            b = k + n * ((j + 1) % len(rows))
            for i in range(n):
                self.face((a + i, a + (i + 1) % n, b + (i + 1) % n, b + i), smooth)
        if cap:
            self.face(reversed(range(k, k + n)))
            self.face(range(k + n * (len(rows) - 1), k + n * len(rows)))

    def tube(self, path, radii, tint, n=10, up=(0, 0, 1), cap=True):
        pts = list(map(V, path))
        rows = []
        for j, p in enumerate(pts):
            axis = (pts[min(len(pts) - 1, j + 1)] - pts[max(0, j - 1)]).normalized()
            a = axis.cross(V(up))
            if a.length < 0.001:
                a = axis.cross(V((0, 1, 0)))
            a.normalize()
            b = axis.cross(a)
            r = radii[j] if isinstance(radii, list) else radii
            u, v = (r, r) if isinstance(r, (float, int)) else r
            rows.append([p + a * (u * cos(tau * i / n)) + b * (v * sin(tau * i / n)) for i in range(n)])
        self.rings(rows, [tint] * len(rows), cap=cap)

    def turn(self, center, u, v, profile, n=48, close=False, cap=False):
        c = V(center)
        a = V(u)
        b = V(v)
        axis = a.cross(b)
        rows = []
        shades = []
        for r, depth, shade in profile:
            rows.append(
                [c + axis * depth + r * (cos(tau * i / n) * a + sin(tau * i / n) * b) for i in range(n)]
            )
            shades.append(shade)
        self.rings(rows, shades, close, cap)

    def build(self, name, mat):
        mesh = bpy.data.meshes.new(name)
        mesh.from_pydata(self.v, [], self.f)
        mesh.update()
        mesh.materials.append(mat)
        mesh.polygons.foreach_set("use_smooth", self.smooth)
        attr = mesh.color_attributes.new(name="Finish", type="BYTE_COLOR", domain="POINT")
        attr.data.foreach_set("color", self.paint)
        mesh.color_attributes.active_color = attr
        obj = bpy.data.objects.new(name, mesh)
        bpy.context.collection.objects.link(obj)
        return obj


def imported(filename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ENV / filename), import_pack_images=True)


def save(name, target, author):
    sc = bpy.context.scene
    sc.unit_settings.system = "METRIC"
    sc["provenance"] = author
    bpy.context.preferences.filepaths.save_version = 0
    # Give packed images portable names even when a legacy master had a temporary URI.
    for i in bpy.data.images:
        if i.packed_file:
            # filepath_raw changes the portable reference without reloading pixels
            # from the long-deleted temporary file that the original sculpt used.
            ext = ".jpg" if bytes(i.packed_file.data[:3]) == b"\xff\xd8\xff" else ".png"
            i.filepath_raw = "//" + i.name + ext
            for pf in i.packed_files:
                pf.filepath = i.filepath_raw
    bpy.ops.wm.save_as_mainfile(filepath=str(MASTER / (name + ".blend")), compress=True, relative_remap=False)
    bpy.ops.export_scene.gltf(
        filepath=str(target / (name + ".glb")),
        export_format="GLB",
        export_yup=True,
        export_morph=True,
        export_attributes=target == HANDS,
        export_morph_normal=target == HANDS,
        export_cameras=False,
        export_lights=False,
        export_animations=False,
        export_extras=True,
        export_copyright=author,
    )


def attach_world(child, parent):
    bpy.context.view_layer.update()
    child.parent = parent
    child.matrix_parent_inverse = parent.matrix_world.inverted()


def split_cuff(gear):
    # Cuff, case and dial were baked together in the original. Separate entire
    # connected islands (not a slice through a surface) at the cuff binding.
    other = gear.copy()
    other.data = gear.data.copy()
    bpy.context.collection.objects.link(other)
    for obj, keep_cuff in [(other, True), (gear, False)]:
        bm = bmesh.new()
        bm.from_mesh(obj.data)
        todo = set(bm.verts)
        delete = []
        while todo:
            first = todo.pop()
            stack = [first]
            island = [first]
            while stack:
                v = stack.pop()
                for e in v.link_edges:
                    w = e.other_vert(v)
                    if w in todo:
                        todo.remove(w)
                        stack.append(w)
                        island.append(w)
            if (max(v.co.y for v in island) < -0.0145) != keep_cuff:
                delete.extend(island)
        bmesh.ops.delete(bm, geom=delete, context="VERTS")
        bm.to_mesh(obj.data)
        bm.free()
    other.name = "Janitor | bound cuff and sleeve seams"
    return other


def sculpt_hand(hand):
    # Sculpt the wear pads into the actual skin, with tapered valleys between
    # the phalanges. Offset along each POSED surface normal rather than the rest
    # normal: closed fingers retain the same outward cushion and grip clearance.
    me = hand.data
    keys = me.shape_keys.key_blocks
    basis = keys[0]
    skin = {i for f in me.polygons if f.material_index == 0 for i in f.vertices}
    fields = []
    for x, y, dx, dy, rad in [
        (-0.028, 0.091, -0.012, 0.080, 0.010),
        (-0.008, 0.096, -0.001, 0.087, 0.0105),
        (0.0125, 0.093, 0.008, 0.080, 0.0098),
        (0.0305, 0.084, 0.014, 0.067, 0.0082),
    ]:
        for t, level in ((0.17, 0.0009), (0.54, 0.0007), (0.88, 0.00085)):
            fields.append((x + t * dx, y + t * dy, rad * 0.69, 0.009, level))
        fields.append((x * 0.88, y - 0.007, rad, 0.010, 0.00125))
    fields += [(-0.026, 0.041, 0.010, 0.021, 0.00115), (0.025, 0.050, 0.010, 0.025, 0.00095)]
    amounts = {}
    for i in skin:
        x, y, z = basis.data[i].co
        n = me.vertices[i].normal
        if n.z < -0.22:
            val = (
                sum(h * exp(-(((x - cx) / rx) ** 2) - ((y - cy) / ry) ** 2) for cx, cy, rx, ry, h in fields)
                * (-n.z) ** 2
            )
        elif n.z > 0.22:
            # Give the metacarpal broad planes rather than four hard parallel
            # cords; narrower negative channels interrupt each long highlight.
            t = max(0, min(1, (y - 0.026) / 0.066))
            fade = sin(pi * t) ** 1.15
            val = 0
            for end in [-0.027, -0.008, 0.0125, 0.0305]:
                dx = x - end * (0.39 + 0.59 * t)
                val += fade * (
                    0.00068 * exp(-((dx / 0.0051) ** 2)) - 0.00028 * exp(-(((dx - 0.0046) / 0.0021) ** 2))
                )
            # Blend the bony wrist prominence into the long side of the hand.
            val = (val - 0.0012 * exp(-(((x - 0.022) / 0.0075) ** 2) - ((y - 0.004) / 0.011) ** 2)) * n.z**2
        else:
            continue
        if abs(val) > 1e-6:
            amounts[i] = val
    assert len(amounts) > 150
    normals = [key.normals_vertex_get() for key in keys]
    for key, arr in zip(keys, normals):
        for i, h in amounts.items():
            key.data[i].co += h * V(arr[i * 3 : i * 3 + 3])
    for i in amounts:
        me.vertices[i].co = basis.data[i].co
    return len(amounts)


def finger_binding(hand, mat):
    # The free index wears a cloth splint wrap. Project each point FROM the
    # phalanx interior, not across from the neighbouring middle finger. Carry
    # its surface coordinates into each key instead of guessing joint angles.
    mesh = hand.data
    mesh.calc_loop_triangles()
    tris = [tuple(t.vertices) for t in mesh.loop_triangles if t.material_index == 0]
    keys = mesh.shape_keys.key_blocks
    rest = [p.co.copy() for p in keys[0].data]
    tree = BVHTree.FromPolygons(rest, tris, all_triangles=True)
    bindings = []
    rows = []
    shades = []
    n = 44
    profiles = [
        (-0.0065, 0.0002, "91896b"),
        (-0.0060, 0.00072, "b2a27b"),
        (-0.0052, 0.00085, "b8a980"),
        (-0.0021, 0.00082, "b2a482"),
        (0.0008, 0.00069, "ae9f7b"),
        (0.0013, 0.00098, "9a906c"),
        (0.0018, 0.00135, "c6ba95"),
        (0.00245, 0.00141, "b7af8d"),
        (0.0054, 0.0012, "bdb595"),
        (0.0077, 0.00092, "b6ad89"),
        (0.0081, 0.00042, "958f71"),
    ]
    for j, (dy, thickness, shade) in enumerate(profiles):
        ring = []
        for i in range(n):
            a = -tau * i / n
            y = 0.115 + dy + 0.00185 * cos(a + 0.4) + 0.00033 * sin(3 * a + j * 0.11)
            f = (y - 0.091) / 0.08
            center = V((-0.028 - 0.012 * f, y, 0.005 + 0.004 * sin(pi * f) - 0.020 * f * f))
            hit, normal, idx, _ = tree.ray_cast(center, V((cos(a), 0, sin(a))), 0.030)
            assert hit is not None
            height = thickness + 0.00011 * cos(9 * a + j * 0.5)
            ring.append(hit + height * normal)
            bindings.append((hit, tris[idx], height))
        rows.append(ring)
        shades.append(shade)
    b = Batch(tuple)
    b.rings(rows, shades)
    obj = b.build("Free index | spiral linen binding", mat)
    obj.shape_key_add(name="Rest")
    for key in list(keys)[1:]:
        k = obj.shape_key_add(name=key.name)
        for p, (hit, inds, h) in zip(k.data, bindings):
            a, b, c = (key.data[i].co for i in inds)
            p.co = (
                barycentric_transform(hit, *(rest[i] for i in inds), a, b, c)
                + (b - a).cross(c - a).normalized() * h
            )
    return obj


def sleeve_patch(sleeve, mat):
    g = Batch(tuple)

    def surface(x, y, h):
        hit, p, n, _ = sleeve.ray_cast(V((x, y, 0.095)), V((0, 0, -1)), distance=0.20)
        assert hit, (x, y)
        return p + V((0, 0, h))

    # Skewed lozenge repair conforms to the folded outer sleeve. Several rings
    # ease the turned-under edge into a raised herringbone darn at the centre.
    xy = [
        (-0.012, -0.095),
        (-0.007, -0.099),
        (0.014, -0.095),
        (0.020, -0.090),
        (0.015, -0.072),
        (0.008, -0.070),
        (-0.012, -0.075),
    ]
    cx = sum(x for x, y in xy) / len(xy)
    cy = sum(y for x, y in xy) / len(xy)
    rows = [
        [surface(cx + (x - cx) * f, cy + (y - cy) * f, h) for x, y in xy]
        for f, h in [(1, 0.0005), (0.94, 0.00115), (0.64, 0.00145), (0.33, 0.0016), (0.06, 0.0017)]
    ]
    g.rings(rows, ["283e3d", "6b7362", "546858", "546453", "5b6859"], cap=False)
    g.face(range(len(g.v) - len(xy), len(g.v)))

    def sew_edge(start, end):
        xa, ya = start
        xb, yb = end

        def seam(t, height):
            x = cx + 0.905 * (xa + (xb - xa) * t - cx)
            y = cy + 0.905 * (ya + (yb - ya) * t - cy)
            return surface(x, y, height)

        # Three points per stitch lift the gold thread clear of the patch.
        for i in range(4):
            g.tube(
                [seam((i + 0.05) / 4, 0.0014), seam((i + 0.4) / 4, 0.00175), seam((i + 0.74) / 4, 0.0014)],
                0.00031,
                "b7aa83",
                5,
            )

    for start, end in zip(xy, xy[1:] + xy[:1]):
        sew_edge(start, end)
    for row in range(5):
        y = -0.089 + row * 0.0027
        for side in [-1, 1]:
            g.tube(
                [
                    surface(0.003, y, 0.00172),
                    surface(0.003 + side * 0.006, y + 0.0018, 0.0019),
                    surface(0.003 + side * 0.008, y + 0.0021, 0.00165),
                ],
                0.00043,
                "b39d72" if row % 2 else "948762",
                5,
            )
    return g.build("Free cuff | herringbone repair", mat)


def seat_tool_grip(hand):
    """Correct only the closed grip against the actual held tool, in sculpt space."""
    from mathutils import Matrix as M

    # Three uses intrinsic XYZ rotations. Transform the actual GLB vertices into
    # the hand's Blender basis, including the wrapped shank, before the fit.
    axes = M.Rotation(pi / 2, 4, "X")
    fit = (
        axes
        @ M.Translation((0.0051, -0.0284, -0.0795))
        @ M.Rotation(0.08, 4, "X")
        @ M.Rotation(-0.20, 4, "Y")
        @ M.Rotation(1.668, 4, "Z")
        @ M.Scale(0.89, 4)
        @ M.Translation((0, 0.123, 0))
        @ axes.inverted()
    )
    old = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(ENV / "roof-strike-wrench.glb"))
    imported = set(bpy.data.objects) - old
    tool = next(o for o in imported if o.type == "MESH")
    mesh = tool.data
    mesh.calc_loop_triangles()
    to_sculpt = fit @ axes
    to_tool = to_sculpt.inverted()
    tree = BVHTree.FromPolygons(
        [axes.inverted() @ tool.matrix_world @ v.co for v in mesh.vertices],
        [tuple(t.vertices) for t in mesh.loop_triangles],
        all_triangles=True,
    )
    # Cast inwards from outside each actual shaft cross-section. Nearest normals
    # on the scanned shank's folded lips are not reliable solid classifiers.
    key = hand.data.shape_keys.key_blocks["ToolGrip"]
    count = 0
    peak = 0
    for p in key.data:
        q = to_tool @ p.co
        if not -0.203 < q.y < -0.030:
            continue
        radial = V((q.x, 0, q.z))
        r = radial.length
        if r < 0.00001 or r > 0.034:
            continue
        direction = radial / r
        centre = V((0, q.y, 0))
        hit, _, _, _ = tree.ray_cast(centre + 0.045 * direction, -direction, 0.045)
        target = r if hit is None else max(r, (hit - centre).length + 0.00035)
        # The canvas is a real helix, not a closed solid. Interpolate its
        # dressed superellipse into the actual shank near the feathered ends.
        if -0.0805 < q.y < -0.0433:
            rho = ((abs(q.x) / 0.01675) ** 3.636 + (abs(q.z) / 0.01015) ** 3.636) ** (1 / 3.636)
            target = max(target, r + min(1, (q.y + 0.0805) / 0.003, (-0.0433 - q.y) / 0.003) * (r / rho - r))
        if target > r:
            delta = target - r
            p.co = to_sculpt @ (q + direction * delta)
            count += 1
            peak = max(peak, delta * 0.89)
    assert count > 20 and peak < 0.004, (count, peak)
    from finger_poses import pad_shadows

    grip_shape = (
        [fit @ tool.matrix_world @ v.co for v in mesh.vertices],
        [tuple(f.vertices) for f in mesh.loop_triangles],
    )
    pad_shadows(hand.data, grip_shape)
    print("ToolGrip contact corrections:", count, "peak metres:", peak, flush=True)
    for o in imported:
        bpy.data.objects.remove(o, do_unlink=True)
    bpy.ops.outliner.orphans_purge(do_recursive=True)


def make_hands():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT / "art/characters/janitor.blend"))
    obj = bpy.data.objects
    hand = obj["Janitor | callused hand"]
    sleeve = obj["Janitor | twill coverall, articulated folds"]
    gear = obj["Janitor | stitched cuff, strap and watch dial"]
    cuff = split_cuff(gear)
    print("Sculpted palm vertices per pose:", sculpt_hand(hand), flush=True)
    import sys

    sys.path.insert(0, str(ROOT / "scripts/blender"))
    from finger_poses import check_interpolations, pose_hand, relax_webbing

    pose_hand(hand)
    relax_webbing(hand.data)
    seat_tool_grip(hand)
    check_interpolations(hand.data)
    worn = finish("Bench | burnished instrument fittings", 0.78, 0.34)
    cloth = finish("Bench | waxed linen and darned drill", 0.02, 0.88)
    g = Batch(tuple)
    cx, cy, cz = 0, -0.003, 0.0235
    # Cut an alternating scallop into the bezel rim, below the lip of the crystal.
    rows = []
    cols = []
    n = 120
    for radius, z, groove, c in [
        (0.01718, 0.0005, 0.00010, "777b72"),
        (0.01768, 0.0008, 0.00049, "aaa799"),
        (0.01758, 0.00132, 0.00047, "b4b5a5"),
        (0.01699, 0.00178, 0.00007, "818a81"),
    ]:
        rows.append(
            [
                (
                    cx + (radius + groove * (i % 2)) * cos(tau * i / n),
                    cy + (radius + groove * (i % 2)) * sin(tau * i / n),
                    cz + z,
                )
                for i in range(n)
            ]
        )
        cols.append(c)
    g.rings(rows, cols, smooth=False)
    # Crown machined on a horizontal spindle; alternating teeth are a single continuous shell.
    rows = []
    for x, r in [(0.0182, 0.00175), (0.0187, 0.00234), (0.02045, 0.00237), (0.0208, 0.00188)]:
        rows.append(
            [
                (
                    x,
                    cy + (r + 0.00023 * (i % 2)) * cos(tau * i / 32),
                    0.0225 + (r + 0.00023 * (i % 2)) * sin(tau * i / 32),
                )
                for i in range(32)
            ]
        )
    g.rings(rows, ["62625b", brass, "bbab80", brass], cap=True, smooth=False)
    # Buckle and working tongue follow the side of the wrist away from the dial.
    g.tube(
        [
            (-0.029, -0.0115, 0.009),
            (-0.031, -0.010, 0.0088),
            (-0.0337, -0.010, 0.002),
            (-0.034, -0.009, -0.002),
            (-0.034, 0.002, -0.002),
            (-0.033, 0.003, 0.002),
            (-0.031, 0.002, 0.009),
            (-0.029, 0.001, 0.0095),
        ],
        0.0011,
        steel,
        10,
        up=(1, 0, 0),
    )
    g.tube(
        [(-0.034, -0.0036, -0.002), (-0.0348, -0.0038, 0.0025), (-0.0315, -0.0038, 0.0098)],
        0.00069,
        light,
        8,
        up=(1, 0, 0),
    )
    watch_detail = g.build("Janitor | scalloped bezel crown and buckle", worn)

    def empty(name):
        root = bpy.data.objects.new(name, None)
        bpy.context.collection.objects.link(root)
        root.empty_display_size = 0.03
        return root

    left, right = empty("FreeHandAssembly"), empty("WatchHandAssembly")
    for source in [hand, cuff, sleeve]:
        linked = source.copy()
        linked.name = "Free | " + source.name.split("|")[-1].strip()
        bpy.context.collection.objects.link(linked)
        linked.parent = left
    sleeve_patch(sleeve, cloth).parent = left
    finger_binding(hand, cloth).parent = left
    for part in [hand, cuff, sleeve, gear, obj["JanitorMinute"], obj["Janitor | nickel case"], watch_detail]:
        part.parent = right
    # Both editable hands sit apart on the bench. Runtime resets only the bench spacing.
    left.scale.x = -1
    left.location.x = -0.17
    right.location.x = 0.17
    save(
        "janitor-service-pair", HANDS, "LAST LIGHT original janitor character and service-bench refinements."
    )


def screw(g, x, y, z, size, phase=0):
    g.turn(
        (x, y, z),
        (1, 0, 0),
        (0, 1, 0),
        [(size, 0, iron), (size, 0.0016, steel), (size * 0.80, 0.0026, light)],
        16,
        cap=True,
    )
    dx = size * 0.68 * cos(phase)
    dy = size * 0.68 * sin(phase)
    g.tube([(x - dx, y - dy, z + 0.00265), (x + dx, y + dy, z + 0.00265)], size * 0.093, "424343", 5)


def pressure(g):
    c = (-0.033, 0.208, 0.028)
    # Spun rear drum, folded-over bright lip and a gasket enclosing the dial.
    g.turn(
        c,
        (1, 0, 0),
        (0, 1, 0),
        [
            (0.067, -0.047, iron),
            (0.075, -0.044, "464b43"),
            (0.078, -0.037, "676955"),
            (0.078, -0.003, "767b68"),
            (0.077, 0, brass),
        ],
        64,
        cap=True,
    )
    g.turn(
        c,
        (1, 0, 0),
        (0, 1, 0),
        [
            (0.077, 0.004, iron),
            (0.079, 0.011, brass),
            (0.077, 0.017, "bdab7c"),
            (0.074, 0.021, light),
            (0.071, 0.020, "6d705e"),
            (0.0709, 0.016, iron),
        ],
        72,
        close=True,
    )
    # Fine copper siphon loops behind the face and clear of the valve lever.
    path = [(-0.114, 0.089, -0.004), (-0.116, 0.112, -0.007), (-0.116, 0.131, -0.021)]
    for i in range(34):
        a = -pi + tau * 1.62 * i / 33
        path.append((-0.093 + 0.023 * cos(a), 0.142 + 0.021 * sin(a), -0.026 - 0.013 * i / 33))
    path.extend([(-0.077, 0.163, -0.038), (-0.063, 0.177, -0.031), (-0.050, 0.185, -0.021)])
    g.tube(path, 0.0037, copper, 12)
    for x, y, z in [(-0.114, 0.098, -0.004), (-0.113, 0.105, -0.005)]:
        g.turn(
            (x, y, z),
            (1, 0, 0),
            (0, 0, -1),
            [(0.007, -0.002, brass), (0.008, -0.001, light), (0.008, 0.003, brass), (0.0065, 0.004, brass)],
            6,
            cap=True,
        )
    for i in range(3):
        a = radians(60 + 120 * i)
        screw(g, c[0] + 0.074 * cos(a), c[1] + 0.074 * sin(a), 0.049, 0.0025, a)


def clock(g):
    # Side access hatch: bent louvre lips have open dark throats and a rolled back edge.
    for side in [-1, 1]:
        for j in range(7):
            y = 0.102 + j * 0.017
            path = []
            for i in range(11):
                f = i / 10
                s = sin(pi * f) ** 0.54
                z = -0.082 + 0.068 * f
                path.append(
                    [
                        (side * (0.1095 + d * s), y + dy * s, z)
                        for d, dy in [
                            (0.0001, -0.003),
                            (0.0022, -0.003),
                            (0.0053, 0.0002),
                            (0.0050, 0.0026),
                            (0.0002, 0.0054),
                        ]
                    ]
                )
            # rim tapers to 8% instead of collapsing all five corners to one vertex
            path[0] = [
                (side * (0.1095 + d * 0.08), y + dy * 0.08, -0.082)
                for d, dy in [
                    (0.0001, -0.003),
                    (0.0022, -0.003),
                    (0.0053, 0.0002),
                    (0.005, 0.0026),
                    (0.0002, 0.0054),
                ]
            ]
            path[-1] = [(x, yy, -0.014) for x, yy, _ in path[0]]
            if side < 0:
                path = [r[::-1] for r in path]
            g.rings(path, ["3e5652"] * 11, cap=True, smooth=False)
    # Side-by-side infeed rollers and exposed ends of the brass axles.
    for x in [-0.073, 0.073]:
        g.turn(
            (x, 0.093, 0.034),
            (0, 1, 0),
            (0, 0, 1),
            [
                (0.004, -0.011, brass),
                (0.004, -0.007, light),
                (0.008, -0.006, iron),
                (0.009, -0.004, "494843"),
                (0.009, 0.004, "494843"),
                (0.008, 0.006, iron),
                (0.004, 0.007, brass),
                (0.004, 0.010, light),
            ],
            18,
            cap=True,
        )
    for x in [-0.087, 0.087]:
        for y in [0.174, 0.236]:
            screw(g, x, y, 0.018 if y > 0.2 else 0.015, 0.0026, 1.2 + x * 3)
    # Moving register: deep brass-tinted eyelet surrounds, not circles stuck in space.
    moving = Batch()
    u = (1, 0, 0)
    v = V((0, 0.033, -0.073)).normalized()
    normal = V(u).cross(v)
    for x in [-0.064, 0.064]:
        for j in range(6):
            f = 0.12 + 0.14 * j
            c = V((x, 0.107 - 0.033 * f, 0.015 + 0.073 * f)) + normal * 0.00045
            moving.turn(
                c,
                u,
                v,
                [
                    (0.0027, 0, "938563"),
                    (0.0025, 0.0003, "c9b88d"),
                    (0.00175, 0.00038, "80765e"),
                    (0.0015, 0.0001, "5c5546"),
                ],
                12,
                cap=True,
            )
    return moving


def flow(g):
    # Rotameter glass edge in profile (no transmissive pass); nested, flared
    # bronze glands hold the inspection tube against the cream calibrated scale.
    u, v = (1, 0, 0), (0, 0, -1)
    for y, s in [(0.113, 1), (0.244, -1)]:
        g.turn(
            (-0.012, y, 0.035),
            u,
            v,
            [
                (0.012, -0.001 * s, iron),
                (0.014, 0.001 * s, brass),
                (0.014, 0.005 * s, "ae9a70"),
                (0.011, 0.006 * s, steel),
                (0.010, 0.008 * s, "5e766f"),
            ][::s],
            18,
            cap=True,
        )
    # Thin crescent-shaped glass, open toward the moving red flag, striped specular edge.
    for side in [-1, 1]:
        path = []
        for i in range(11):
            t = i / 10
            r = 0.008 + 0.0015 * t
            path.append(
                [
                    (-0.012 + side * r * cos(a), 0.120 + t * 0.116, 0.034 + r * sin(a))
                    for a in (-1.22, -0.7, -0.20, 0.23, 0.64)
                ]
            )
        if side > 0:
            path = [row[::-1] for row in path]
        g.rings(path, ["88a39a"] * 11, smooth=True)
    for y in [0.112, 0.243]:
        for x in [-0.050, 0.032]:
            screw(g, x, y, 0.021, 0.0031, 1.0 if x > 0 else -0.4)
    # U-shaped service return with two unions, unmistakable silhouette above the bypass spool.
    path = [
        (0.067, 0.192, -0.02),
        (0.067, 0.204, -0.02),
        (0.065, 0.210, -0.021),
        (0.060, 0.215, -0.022),
        (0.052, 0.218, -0.023),
        (0.040, 0.218, -0.024),
    ]
    g.tube(path, 0.0034, copper, 12)
    for y in [0.191, 0.197]:
        g.turn(
            (0.067, y, -0.02),
            u,
            v,
            [(0.005, -0.0015, brass), (0.006, -0.001, light), (0.006, 0.0015, brass)],
            8,
            cap=True,
        )
    # The float is inside the glass; its external magnetic telltale rides in
    # front of the crescents rather than cutting through both glass walls.
    from mathutils import Matrix

    bpy.data.objects["Mechanism"].data.transform(Matrix.Translation(game((0, 0, 0.015))))
    for x in [-0.034, 0.010]:
        g.tube([(x, 0.120, 0.046), (x, 0.236, 0.046)], 0.0021, steel, 12, up=(1, 0, 0))
        for y in [0.120, 0.236]:
            g.tube([(x, y, 0.024), (x, y, 0.048)], 0.0031, brass, 10, up=(1, 0, 0))
    m = Batch()
    m.turn(
        (-0.012, 0.142, 0.0345),
        u,
        v,
        [
            (0.003, -0.011, iron),
            (0.006, -0.008, "917655"),
            (0.0068, -0.002, light),
            (0.005, 0.003, brass),
            (0.0035, 0.009, steel),
        ],
        24,
        cap=True,
    )
    return m


def stations(only=None):
    for name, build in [("station-pressure", pressure), ("station-timeclock", clock), ("station-flow", flow)]:
        if only is not None and name not in only:
            continue
        imported(name + ".glb")
        g = Batch()
        moving = build(g)
        m = finish("Service | burnished bronze and pewter", 0.53, 0.39)
        g.build(
            {
                "station-pressure": "Bourdon drum, bezel and siphon",
                "station-timeclock": "Louvers, axles and infeed rollers",
                "station-flow": "Inspection glass, packing glands and return",
            }[name],
            m,
        )
        if moving:
            obj = moving.build("Register eyelets" if name == "station-timeclock" else "Metering float", m)
            attach_world(obj, bpy.data.objects["Mechanism"])
        save(
            name + "-service",
            ENV,
            "LAST LIGHT original workstation instrument and service-bench refinements.",
        )


def wrench():
    imported("roof-strike-wrench.glb")
    g = Batch()
    linen = finish("Tool | waxed canvas and worn selvedge", 0.04, 0.86)

    # Narrow, repaired wrapping above the player's grip. A continuous bias-cut
    # tape strip travels around a rounded flat shank; alternating crests are
    # geometric, not a repeated image, and leave the tool head and eye untouched.
    def spindle(a, h, bulge=0):
        rx = 0.0153 + bulge
        rz = 0.0087 + bulge

        def oval(v):
            return (1 if v >= 0 else -1) * abs(v) ** 0.55

        return (rx * oval(cos(a)), h, rz * oval(sin(a)))

    winding = []
    n = 44
    turns = 5
    for i in range(n * turns + 1):
        a = tau * i / n
        mid = -0.077 + 0.006 * i / n
        winding.append(
            [
                spindle(a, mid + d, b)
                for d, b in [
                    (-0.0031, -0.00015),
                    (-0.0027, 0.00055),
                    (-0.0015, 0.00072),
                    (0.0014, 0.00042),
                    (0.0033, 0.00028),
                ]
            ]
        )
    g.rings(
        [row[::-1] for row in winding],
        ["857b61" if (i // n) % 2 else "7c735c" for i in range(len(winding))],
        smooth=True,
    )
    # Whipped retaining loops cast separate, very fine highlights on both edges.
    for h in [-0.077, -0.075, -0.047, -0.046]:
        g.tube([spindle(tau * i / n, h, 0.00078) for i in range(n + 1)], 0.00045, "b39c71", 6, up=(0, 1, 0))
    g.build("Service tool | spiral canvas whipping", linen)
    save(
        "roof-strike-wrench-service",
        ENV,
        "Will Evarts, Pipe Wrench, Poly Haven (CC0); local LAST LIGHT service wrapping. https://polyhaven.com/a/pipe_wrench",
    )


if __name__ == "__main__":
    import sys

    choices = {"hands", "wrench", "station-pressure", "station-timeclock", "station-flow"}
    selected = set(sys.argv[sys.argv.index("--") + 1 :]) if "--" in sys.argv else choices
    if selected - choices:
        raise ValueError(selected - choices)
    if "hands" in selected:
        make_hands()
    if "wrench" in selected:
        wrench()
    stations(selected)
