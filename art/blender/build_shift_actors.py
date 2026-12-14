"""Build the rounds nurse or shift workers from the retained local fits.
Use blender --background --factory-startup --python-exit-code 1 --python <this file> -- nurse|workers.
New editable masters retain all original parts. Runtime mesh processing never
re-exports the authoritative bind matrices or hierarchy. The gown and cap
share the same new twill maps in the editable and runtime sets.
"""

import json
import struct
import sys
import tempfile
import zlib
from collections import defaultdict
from math import cos, pi, sin
from pathlib import Path

import bmesh
import bpy
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

ROOT = Path(__file__).resolve().parents[2]
sys.dont_write_bytecode = True
sys.path.insert(0, str(ROOT / 'scripts/blender'))
from worker_gltf import WorkerFile  # noqa: E402

ASSETS = ROOT / 'dist/3d/assets/creature'
ART = ROOT / 'art/blender'
MODE = sys.argv[sys.argv.index('--') + 1]
assert MODE in ('nurse', 'workers')
NURSE = MODE == 'nurse'
BASE = 'archive-nurse-detailed' if NURSE else 'late-worker'
OUT = 'archive-nurse-rounds' if NURSE else 'late-worker-shift'
SOURCE = ASSETS / (BASE + '.glb')
g = WorkerFile(SOURCE)
BONES = list(g.bone_ids)
TAU = pi * 2


def bl(p):
    return Vector((p[0], -p[2], p[1]))


def gl(p):
    return (p[0], p[2], -p[1])


def lin(s):
    c = int(s, 16)
    return tuple(
        ((v / 255 + 0.055) / 1.055) ** 2.4 if v > 10 else v / 255 / 12.92
        for v in ((c >> 16) & 255, (c >> 8) & 255, c & 255)
    )


class Cloth:
    def __init__(self, node_name):
        node = next(n for n in g.doc['nodes'] if n['name'] == node_name)
        p = g.doc['meshes'][node['mesh']]['primitives'][0]
        a = p['attributes']
        self.xyz = [bl(v) for v in g.read(a['POSITION'])]
        self.faces = g.read(p['indices']).reshape(-1, 3)
        self.skin = g.read(a['JOINTS_0'])
        self.w = g.read(a['WEIGHTS_0'])
        self.bvh = BVHTree.FromPolygons(self.xyz, self.faces, all_triangles=True)

    def face(self, x, z, d=0):
        p, _, _, _ = self.bvh.ray_cast((x, -0.65, z), (0, 1, 0))
        if p is None:
            raise ValueError(f'Fitting outside cloth at {x}, {z}')
        return p + Vector((0, -d, 0))

    def back(self, x, z, d=0):
        p, _, _, _ = self.bvh.ray_cast((x, 0.65, z), (0, -1, 0))
        if p is None:
            raise ValueError(f'Outside yoke at {x}, {z}')
        return p + Vector((0, d, 0))

    def vamp(self, x, forward, d):
        p, _, _, _ = self.bvh.ray_cast((x, -forward, 0.46), (0, 0, -1))
        if p is None:
            raise ValueError(f'Outside shoe at {x}, {forward}')
        return p + Vector((0, 0, d))

    def bind(self, p):
        hit, _, idx, _ = self.bvh.find_nearest(p)
        tri = self.faces[idx]
        abc = [self.xyz[i] for i in tri]
        weights = defaultdict(float)
        uvw = barycentric_transform(hit, *abc, Vector((1, 0, 0)), Vector((0, 1, 0)), Vector((0, 0, 1)))
        for vi, frac in zip(tri, uvw, strict=True):
            for ji, w in zip(self.skin[vi], self.w[vi], strict=True):
                if w > 0 and frac > 0:
                    weights[int(ji)] += frac * float(w)
        pairs = sorted(weights.items(), key=lambda i: -i[1])[:4]
        total = sum(w for _, w in pairs)
        assert total > 0
        return [(ji, w / total) for ji, w in pairs]


FINISH = {'Textile': (0.91, 0), 'Hardware': (0.42, 0.57), 'Enamel': (0.53, 0.06)}
parts = []


# A tile is real albedo + tangent-space relief, not baked fabric lighting.
# The same packed bytes accompany the native master and runtime material.
def weave_tiles():
    dim = 256
    y, x = np.indices((dim, dim))
    a = TAU * x / dim
    b = TAU * y / dim
    warp = np.cos(a * 40 + 0.23 * np.sin(2 * b))
    weft = np.cos(b * 53 + 0.35 * np.sin(3 * a))
    relief = 0.0014 * (warp * (0.60 + 0.4 * weft) + 0.40 * weft)
    luma = np.clip(
        0.96
        + 0.035 * warp * weft
        + 0.017 * np.sin(3 * a + b) * np.cos(a - 2 * b)
        + 0.012 * np.random.default_rng(2412).normal(size=x.shape),
        0.79,
        1,
    )
    normal = np.stack(
        (
            -(np.roll(relief, -1, 1) - np.roll(relief, 1, 1)) * 83,
            (np.roll(relief, -1, 0) - np.roll(relief, 1, 0)) * 83,
            np.ones_like(relief),
        ),
        axis=-1,
    )
    normal /= np.linalg.norm(normal, axis=2)[:, :, None]

    def png(values):
        v = (values * 255 + 0.5).astype('u1')

        def chunk(k, s):
            return struct.pack('>I', len(s)) + k + s + struct.pack('>I', zlib.crc32(k + s) & 0xFFFFFFFF)

        return (
            b'\x89PNG\r\n\x1a\n'
            + chunk(b'IHDR', struct.pack('>IIBBBBB', dim, dim, 8, 2, 0, 0, 0))
            + chunk(b'IDAT', zlib.compress(b''.join(b'\0' + r.tobytes() for r in v), 9))
            + chunk(b'IEND', b'')
        )

    maps = []
    for label, px in [
        ('Warp and weft', np.repeat(luma[:, :, None], 3, axis=2)),
        ('Woven relief', normal * 0.5 + 0.5),
    ]:
        raw = png(px)
        tex = g.texture(label, raw)
        with tempfile.TemporaryDirectory() as t:
            path = Path(t) / (label + '.png')
            path.write_bytes(raw)
            im = bpy.data.images.load(str(path))
            im.pack()
            im.filepath = '//' + path.name
        if len(maps):
            im.colorspace_settings.name = 'Non-Color'
        maps.append((im, tex))
    return maps


class Bench:
    def __init__(self, dept, cloth, rig):
        self.name = dept
        self.cloth = cloth
        self.rig = rig
        self.collection = bpy.data.collections.new('Shift fittings | ' + dept)
        bpy.context.scene.collection.children.link(self.collection)

    def make(self, name, vs, fs, pigment, finish, far=True, anchor=None, smooth=True):
        m = bpy.data.meshes.new(name)
        m.from_pydata(vs, [], fs)
        m.update()
        bm = bmesh.new()
        bm.from_mesh(m)
        bmesh.ops.recalc_face_normals(bm, faces=list(bm.faces))
        bm.to_mesh(m)
        bm.free()
        for f in m.polygons:
            f.use_smooth = smooth
        o = bpy.data.objects.new(name, m)
        self.collection.objects.link(o)
        o.parent = self.rig
        matname = 'Shift ' + finish + ' | ' + pigment
        mat = bpy.data.materials.get(matname) or bpy.data.materials.new(matname)
        col = lin(pigment)
        mat.diffuse_color = (*col, 1)
        mat.use_nodes = True
        bsdf = mat.node_tree.nodes.get('Principled BSDF')
        bsdf.inputs['Base Color'].default_value = (*col, 1)
        rough, metal = FINISH[finish]
        bsdf.inputs['Roughness'].default_value = rough
        bsdf.inputs['Metallic'].default_value = metal
        m.materials.append(mat)
        if finish == 'Textile':
            tree = mat.node_tree
            if not bsdf.inputs['Base Color'].is_linked:
                tex = tree.nodes.new('ShaderNodeTexImage')
                tex.image = tiles[0][0]
                mix = tree.nodes.new('ShaderNodeMixRGB')
                mix.blend_type = 'MULTIPLY'
                mix.inputs[0].default_value = 1
                mix.inputs[1].default_value = (*col, 1)
                tree.links.new(tex.outputs['Color'], mix.inputs[2])
                tree.links.new(mix.outputs[0], bsdf.inputs['Base Color'])
                tex = tree.nodes.new('ShaderNodeTexImage')
                tex.image = tiles[1][0]
                nm = tree.nodes.new('ShaderNodeNormalMap')
                nm.inputs['Strength'].default_value = 0.62
                tree.links.new(tex.outputs['Color'], nm.inputs['Color'])
                tree.links.new(nm.outputs['Normal'], bsdf.inputs['Normal'])
            texcoords = m.uv_layers.new(name='UVMap')
            for face in m.polygons:
                axis = max(range(3), key=lambda i: abs(face.normal[i]))
                for idx in face.loop_indices:
                    x, y, z = m.vertices[m.loops[idx].vertex_index].co
                    u, v = ((y, z), (x, z), (x, y))[axis]
                    texcoords.data[idx].uv = (u * 13.0, v * 13.0)
        fixed = self.cloth.bind(anchor) if anchor is not None else None
        for v in m.vertices:
            for ji, w in fixed or self.cloth.bind(v.co):
                group = o.vertex_groups.get(BONES[ji]) or o.vertex_groups.new(name=BONES[ji])
                group.add([v.index], w, 'REPLACE')
        arm = o.modifiers.new('Transfer from fitted garment', 'ARMATURE')
        arm.object = self.rig
        o['visibleInDistanceCut'] = far
        parts.append((self.name, o, col, finish, far))
        return o

    def patch(self, name, cx, cz, w, h, depth, pigment, flap=False):
        # Double-faced sewn pouch: bulged centre, compressed gusset and a
        # scalloped mouth. Conform each panel station to the actual cloth.
        nx, nz = 12, 7
        vs = []
        fs = []
        for side in [0, 1]:
            for j in range(nz + 1):
                t = j / nz
                for i in range(nx + 1):
                    u = i / nx
                    s = 2 * u - 1
                    x = cx + s * w * 0.5 * (0.85 + 0.15 * t)
                    z = (
                        cz
                        + (t - 0.5) * h
                        + (0.008 if flap else 0.005) * s * s * (1 - t)
                        - 0.0028 * cos(s * pi / 2) * t
                    )
                    d = 0.0017 + side * (0.002 + depth * (1 - s * s) * (0.68 + 0.32 * sin(t * pi)))
                    vs.append(self.cloth.face(x, z, d))
        stride = (nx + 1) * (nz + 1)
        for j in range(nz):
            for i in range(nx):
                a = j * (nx + 1) + i
                b = a + nx + 1
                for k in (0, stride):
                    fs.append((k + a, k + a + 1, k + b + 1, k + b))
        edge = (
            list(range(nx + 1))
            + [j * (nx + 1) + nx for j in range(1, nz + 1)]
            + list(range(stride - 2, stride - nx - 2, -1))
            + [j * (nx + 1) for j in range(nz - 1, 0, -1)]
        )
        for a, b in zip(edge, edge[1:] + edge[:1], strict=True):
            fs.append((a, b, b + stride, a + stride))
        self.make(name, vs, fs, pigment, 'Textile')
        line = vs[stride:]
        self.tube(
            name + ' | turned welt', [line[i] for i in edge], 0.00135, 'bea57a', 'Textile', True, True
        )
        # Individually model running stitches rather than a stripe painted flat.
        for i in range(0, len(edge), 2):
            a = line[edge[i]]
            b = line[edge[(i + 1) % len(edge)]]
            self.tube(
                name + ' | waxed thread',
                [a.lerp(b, 0.18) + Vector((0, -0.001, 0)), a.lerp(b, 0.82) + Vector((0, -0.001, 0))],
                0.00059,
                'dbbc89',
                'Textile',
                False,
            )

    def tube(self, name, pts, r, col, finish, far=True, loop=False, anchor=None, sides=7):
        vv = []
        ff = []
        pts = list(map(Vector, pts))
        n = len(pts)
        for i, p in enumerate(pts):
            tangent = (
                pts[(i + 1) % n if loop else min(i + 1, n - 1)]
                - pts[(i - 1) % n if loop else max(i - 1, 0)]
            ).normalized()
            a = tangent.cross(Vector((0, 1, 0)))
            a = a.normalized() if a.length > 0.15 else tangent.cross(Vector((1, 0, 0))).normalized()
            b = tangent.cross(a).normalized()
            for j in range(sides):
                vv.append(p + r * (a * cos(j * TAU / sides) + b * sin(j * TAU / sides)))
        for i in range(n if loop else n - 1):
            for j in range(sides):
                ff.append(
                    (
                        i * sides + j,
                        i * sides + (j + 1) % sides,
                        ((i + 1) % n) * sides + (j + 1) % sides,
                        ((i + 1) % n) * sides + j,
                    )
                )
        if not loop:
            ff.extend((tuple(reversed(range(sides))), tuple(range((n - 1) * sides, n * sides))))
        return self.make(name, vv, ff, col, finish, far, anchor)

    def plate(self, name, frame, outline, profile, col, finish, far=True):
        # Successive inset loops form rolled edges, a genuine closed back and
        # a raised front instead of overlapping coplanar decals.
        pts = [frame(x * k, z * k, d) for k, d in profile for x, z in outline]
        n = len(outline)
        h = len(profile)
        faces = [tuple(reversed(range(n))), tuple(range(n * (h - 1), n * h))]
        for i in range(h - 1):
            for j in range(n):
                faces.append((i * n + j, i * n + (j + 1) % n, (i + 1) * n + (j + 1) % n, (i + 1) * n + j))
        self.make(name, pts, faces, col, finish, far, frame(0, 0, 0), False)

    def frame(self, x, z, depth, roll=0):
        f = self.cloth.face
        p = f(x, z, depth)
        right = (f(x + 0.004, z) - f(x - 0.004, z)).normalized()
        up = (f(x, z + 0.004) - f(x, z - 0.004)).normalized()
        normal = up.cross(right).normalized()
        if normal.y > 0:
            normal = -normal
        up = normal.cross(right).normalized()
        r = right * cos(roll) + up * sin(roll)
        u = up * cos(roll) - right * sin(roll)
        return lambda x, z, d: p + r * x + u * z + normal * d


def oval(rx, rz, n=48):
    return [(rx * cos(t * TAU / n), rz * sin(t * TAU / n)) for t in range(n)]


def roundrect(w, h, r):
    return [
        (cx + r * cos((k + i / 5) * pi / 2), cz + r * sin((k + i / 5) * pi / 2))
        for k, (cx, cz) in enumerate(
            [
                (w / 2 - r, h / 2 - r),
                (-w / 2 + r, h / 2 - r),
                (-w / 2 + r, -h / 2 + r),
                (w / 2 - r, -h / 2 + r),
            ]
        )
        for i in range(6)
    ]


def disc(w, name, F, x, z, rad, d, col, finish, far=True):
    def frame(u, v, distance):
        return F(x + u, z + v, distance)

    w.plate(
        name, frame, oval(rad, rad, 32), [(0.91, d - 0.001), (1, d), (0.93, d + 0.0007)], col, finish, far
    )


def dial(w, F, tag, r, brass, face, watch):
    anchor = F(0, 0, 0)
    w.plate(
        tag + ' | turned case',
        F,
        oval(r, r),
        [(0.79, -0.004), (0.97, -0.003), (1, -0.001), (1, 0.002), (0.94, 0.004)],
        brass,
        'Hardware',
    )
    w.plate(
        tag + ' | inset porcelain',
        F,
        oval(0.89 * r, 0.89 * r),
        [(1, 0.0035), (0.986, 0.0046)],
        face,
        'Enamel',
    )
    w.tube(
        tag + ' | rolled bezel',
        [F(x, z, 0.0048) for x, z in oval(0.91 * r, 0.91 * r)],
        0.0012,
        brass,
        'Hardware',
        True,
        True,
        anchor,
    )
    if watch:
        from ward_fob import hands

        hands(w, F, r)
    else:
        for i in range(17):
            angle = (-0.72 + i * 1.44 / 16) * pi
            major = i % 4 == 0
            ticks = [
                F(k * r * sin(angle), k * r * cos(angle), 0.0051)
                for k in ((0.65 if major else 0.75), 0.82)
            ]
            w.tube(
                tag + ' | graduation',
                ticks,
                0.00056 if major else 0.00035,
                '3d443d',
                'Enamel',
                False,
                anchor=anchor,
                sides=5,
            )
        w.tube(
            tag + ' | blued hand',
            [F(k * r * sin(-0.86), k * r * cos(-0.86), 0.0056) for k in (-0.14, 0.72)],
            0.00085,
            '404b4e',
            'Hardware',
            False,
            anchor=anchor,
        )
    disc(w, tag + ' | spindle', F, 0, 0, 0.002, 0.006, 'aa8b53', 'Hardware', False)


def nurse(w):
    # A pendant watch clipped upside down so its numbers face the wearer.
    from ward_fob import fittings, hang_fob

    mount = w.frame(0.074, 1.345, 0.0085, -0.09)
    dial(w, mount, 'Rounds fob', 0.026, 'ac8c62', 'e1d5ac', True)
    fittings(w, mount)
    hang_fob(g, w.rig, mount, parts)
    w.patch('Field dressing | canvas gusset', -0.090, 1.056, 0.102, 0.105, 0.009, '8f8774')
    # A folded top flap lies over the mouth, proud enough to cast its own shadow.
    w.patch('Field dressing | envelope flap', -0.090, 1.102, 0.096, 0.032, 0.013, 'aca18b', True)
    P = w.frame(-0.09, 1.096, 0.016)
    disc(w, 'Field dressing | press stud', P, 0, 0, 0.0053, 0.001, '8f795d', 'Hardware')
    for s in [-1, 1]:
        # Clinched keeper straps, directly under the fob/pouch hardware.
        path = [
            P(s * 0.011, 0.013 - 0.018 * t, 0.0008 + 0.0018 * sin(pi * t)) for t in np.linspace(0, 1, 8)
        ]
        w.tube('Press-stud tab | saddle stitch', path, 0.00065, 'ccc0a7', 'Textile', False)
    martingale(w)


def martingale(w):
    """Turned drill, a two-slot brass slide and two domed anchor studs."""
    span, count = 0.114, 32

    def surface(x, rise=0, lift=0):
        u = x / span
        height = 1.163 + 0.008 * u * u + rise
        # The two pinned ends lie flat. The woven centre lifts into the
        # buckle instead of following each narrow pleat under tension.
        ease = 0.001 + 0.003 * cos(u * pi * 0.5) ** 2
        return w.cloth.back(x, height, ease + lift)

    profile = [(-0.012, 0), (0.012, 0), (0.012, 0.003), (0, 0.0038), (-0.012, 0.003)]
    width = count + 1
    vertices = [surface(x, rise, d) for rise, d in profile for x in np.linspace(-span, span, width)]
    faces = []
    for row in range(len(profile)):
        for i in range(count):
            a = row * width + i
            b = (row + 1) % len(profile) * width + i
            faces.append((a, a + 1, b + 1, b))
    for end in (0, count):
        faces.append(tuple(end + j * width for j in range(len(profile))))
    w.make('Skirt back | shaped martingale', vertices, faces, '544138', 'Textile')
    for row in (2, 4):
        edge = vertices[row * width : (row + 1) * width]
        w.tube('Martingale | turned cord', edge, 0.0011, '83674a', 'Textile', sides=6)

    # Seat the studs on the local tangent planes, with the rolled heads
    # proud of the twill. Keep the metalwork on its own rigid attachment.
    for x in (-0.100, 0.100):
        p = surface(x, 0, 0.0039)
        right = (surface(x + 0.005) - surface(x - 0.005)).normalized()
        up = surface(x, 0.005) - surface(x, -0.005)
        normal = up.cross(right).normalized()
        up = right.cross(normal)

        def frame(u, v, d, p=p, right=right, up=up, normal=normal):
            return p + u * right + v * up + d * normal

        disc(w, 'Martingale | anchoring stud', frame, 0, 0, 0.005, 0.001, 'b19669', 'Hardware')

    # Curved through the sagittal plane to keep the slide off the cloth.
    def slide(x, h):
        return Vector((x, 0.056 - 0.37 * h, 1.163 + h))

    loop = [slide(x, h) for x, h in roundrect(0.043, 0.029, 0.004)]
    pivot = slide(0, 0)
    w.tube('Martingale | folded brass slide', loop, 0.0016, 'a7895a', 'Hardware', False, True, pivot)
    w.tube(
        'Martingale | centre stay',
        [slide(0, -0.014), slide(0, 0.014)],
        0.00135,
        '785a36',
        'Hardware',
        False,
        anchor=pivot,
    )


def worker(w):
    dept = w.name
    f = w.cloth.face
    if dept == 'boiler':
        F = w.frame(-0.083, 1.366, 0.010, 0.10)
        dial(w, F, 'Boiler examiner gauge', 0.032, '977c56', 'cabb94', False)
        end = F(0, -0.032, -0.002)
        path = [end] + [
            f(-0.077 + 0.018 * sin(t * pi * 1.45), 1.322 - 0.106 * t, 0.007)
            for t in np.linspace(0, 1, 16)
        ]
        w.tube('Gauge | looped rubber hose', path, 0.0042, '47413a', 'Enamel')
        w.patch('Pressure ticket pocket', -0.064, 1.172, 0.083, 0.080, 0.007, '68624b')
    if dept == 'office':
        w.patch('Ledger breast welt', 0.093, 1.374, 0.087, 0.073, 0.009, '554f49')
        F = w.frame(0.092, 1.414, 0.013, -0.095)
        for i in range(3):

            def sub(x, z, d, i=i):
                return F(x - 0.005 * i, z + 0.002 * i, d + 0.001 * i)

            w.plate(
                'Folded archive receipt',
                sub,
                roundrect(0.048, 0.017, 0.0012),
                [(1, -0.0004), (0.998, 0.0004)],
                ['aba28c', 'beb092', 'ccbd9d'][i],
                'Enamel',
            )
        for i in range(3):
            z = 0.003 + 0.0032 * i
            w.tube(
                'Archive receipt | ruled ink',
                [F(-0.016, z, 0.0027), F(0.009 - i * 0.002, z, 0.0027)],
                0.00039,
                '807259',
                'Enamel',
                False,
            )
        for x in [-0.025, 0.027]:

            def pos(z, d, x=x):
                return F(x, z, d)

            w.tube(
                'Fountain pen cap',
                [pos(-0.009, 0.003), pos(0.023, 0.003), pos(0.025, 0.003)],
                0.0036,
                '464943',
                'Enamel',
            )
            w.tube(
                'Fountain pen | sprung clip',
                [pos(0.021, 0.005), pos(0.021, 0.008), pos(0.018, 0.009), pos(-0.001, 0.008)],
                0.00095,
                'b2a485',
                'Hardware',
                False,
            )
            w.tube(
                'Fountain pen | ferrule',
                [pos(0.014, 0.003), pos(0.017, 0.003)],
                0.00395,
                'ae9770',
                'Hardware',
                False,
            )
    if dept == 'roof':
        w.patch('Transceiver | web carrier', -0.106, 1.166, 0.092, 0.101, 0.011, '64614c')
        F = w.frame(-0.106, 1.213, 0.014, 0.08)
        w.plate(
            'Transceiver | moulded shell',
            F,
            roundrect(0.067, 0.095, 0.008),
            [(0.94, -0.005), (1, -0.002), (1, 0.006), (0.94, 0.010)],
            '4d5148',
            'Enamel',
        )
        w.plate(
            'Transceiver | speaker recess',
            F,
            roundrect(0.052, 0.037, 0.004),
            [(1, 0.009), (0.94, 0.0106)],
            '333b35',
            'Enamel',
        )
        for i in range(6):
            z = -0.014 + i * 0.0055
            half_width = 0.019 if i in (0, 5) else 0.023
            w.tube(
                'Transceiver | raised louvre',
                [F(-half_width, z, 0.011), F(0, z, 0.012), F(half_width, z, 0.011)],
                0.0015,
                '848474',
                'Enamel',
                i % 2 == 0,
            )
        w.tube(
            'Transceiver | aerial',
            [F(-0.022, 0.044, 0), F(-0.022, 0.054, 0), F(-0.019, 0.099, 0)],
            0.0032,
            '454940',
            'Enamel',
        )
        for x in (-0.023, 0.023):
            disc(
                w,
                'Transceiver | recessed fixing',
                F,
                x,
                0.036,
                0.0033,
                0.011,
                'aaa38b',
                'Hardware',
                False,
            )
        disc(w, 'Transceiver | channel dial', F, -0.012, 0.033, 0.007, 0.012, '3a403b', 'Enamel')
        w.tube(
            'Channel dial | ivory witness',
            [F(-0.012, 0.033, 0.0133), F(-0.009, 0.036, 0.0133)],
            0.0008,
            'd7c99d',
            'Enamel',
            False,
        )
        w.tube(
            'Transceiver | side key',
            [F(0.034, 0.010, 0.004), F(0.034, 0.028, 0.004)],
            0.0038,
            '945940',
            'Enamel',
        )


def footwear(w):
    """Fit physical laces/straps to each shoe upper, not to a guessed box."""
    shoe = w.cloth.vamp
    for side in (-1, 1):
        cx = (0.203 if NURSE else 0.19) * side
        if NURSE:
            # Broad curved instep strap, closed at both sides, with a wrapped
            # rectangular buckle and projecting tongue on the lateral quarter.
            vs = []
            fs = []
            n = 17
            for row in range(4):
                for t in np.linspace(0, 1, n):
                    x = cx + side * (-0.034 + 0.066 * t)
                    fwd = 0.121 - 0.027 * t + (0.005 if row in (1, 2) else -0.005)
                    vs.append(shoe(x, fwd, 0.001 if row < 2 else 0.004))
            for row in range(4):
                for i in range(n - 1):
                    a = row * n + i
                    b = (row + 1) % 4 * n + i
                    fs.append((a, a + 1, b + 1, b))
            for i in (0, n - 1):
                fs.append(tuple(i + j * n for j in range(4)))
            w.make('Ward shoe | leather instep strap', vs, fs, '756353', 'Enamel')
            w.tube(
                'Ward shoe | rolled buckle frame',
                [
                    shoe(cx + side * (0.021 + x), 0.099 + z, 0.0058)
                    for x, z in roundrect(0.014, 0.018, 0.003)
                ],
                0.0016,
                'aa9372',
                'Hardware',
                True,
                True,
            )
            w.tube(
                'Ward shoe | buckle tongue',
                [shoe(cx + side * 0.021, y, 0.0071) for y in (0.093, 0.098, 0.106)],
                0.001,
                'a2947d',
                'Hardware',
                False,
            )
        else:
            rows = {'boiler': 5, 'office': 3, 'roof': 4}[w.name]
            lace = {'boiler': '6a5b49', 'office': '534d46', 'roof': '8d7055'}[w.name]
            yy = np.linspace(0.067, 0.131, rows)
            for i, y in enumerate(yy):
                for sign in (-1, 1):
                    x = cx + sign * 0.015
                    w.tube(
                        'Boot | punched eyelet',
                        [shoe(x + dx, y + dy, 0.0029) for dx, dy in oval(0.0033, 0.0037, 12)],
                        0.0009,
                        '927f68',
                        'Hardware',
                        False,
                        True,
                        sides=5,
                    )
                    if w.name == 'office' and sign == 1:
                        continue
                    if w.name != 'office' and i == rows - 1:
                        continue
                    target = y if w.name == 'office' else yy[i + 1]
                    line = [
                        shoe(
                            x - sign * 0.03 * t,
                            y + (target - y) * t,
                            0.0038 + 0.0018 * sin(pi * t) * (1 if sign == 1 else 0.28),
                        )
                        for t in np.linspace(0, 1, 8)
                    ]
                    w.tube(
                        'Boot | ' + ('bar lace' if w.name == 'office' else 'cross lace'),
                        line,
                        0.0017,
                        lace,
                        'Textile',
                        i % 2 == 0,
                    )


# The .blend is the native multi-piece authoring source; all newly modelled
# component vertices are actually weighted to the existing deform groups.
bpy.ops.wm.open_mainfile(filepath=str(ART / (BASE + '.blend' if NURSE else 'late-workers.blend')))
if NURSE:
    from ward_tailoring import (
        GOWN,
        THREAD,
        press_line,
        tailor_master,
        tailor_runtime,
        thin_stitches,
    )
    from ward_twill import dress_twill
    from ward_wrap import LINING, Headdress, folded_crown

    dress_twill(g)
    headdress = Headdress(g, WorkerFile(ASSETS / 'mourning-clerk-human.glb'))
    headdress.fit(g)
    headdress.master()
    line = press_line(Cloth('Detailed nurse | ' + GOWN))
    tailor_runtime(g, line)
    tailor_master(line)
tiles = weave_tiles()
shoes = Cloth('Detailed nurse | Worn ward shoes' if NURSE else 'Service boots')
for dept in ['nurse'] if NURSE else ['boiler', 'office', 'roof']:
    r = bpy.data.objects['Mourning Clerk' if NURSE else 'Late worker — ' + dept.title()]
    assert set(BONES) <= set(b.name for b in r.data.bones)
    surface = Cloth('Detailed nurse | Uniform dye | woven twill' if NURSE else 'Clothing ' + dept)
    w = Bench(dept, surface, r)
    (nurse if NURSE else worker)(w)
    if NURSE:
        w.cloth = Cloth('Detailed nurse | Undyed folded cap twill')
        folded_crown(w)
    w.cloth = shoes
    footwear(w)
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(ART / (OUT + '.blend')), compress=True)

# Batch detail pieces by finish. Original skin order, shader/dye material names,
# transforms and inverse bind matrices are preserved. The fob follows them.
node_by_name = {n['name']: i for i, n in enumerate(g.doc['nodes'])}
lod = 'nurseLod' if NURSE else 'workerLod'
for finish, (rough, metal) in FINISH.items():
    material = dict(
        name='Shift | ' + finish, pbrMetallicRoughness=dict(roughnessFactor=rough, metallicFactor=metal)
    )
    if finish == 'Textile':
        material['pbrMetallicRoughness']['baseColorTexture'] = {'index': tiles[0][1]}
        material['normalTexture'] = {'index': tiles[1][1], 'scale': 0.62}
    mid = g.add('materials', material)
    for dept in sorted(set(p[0] for p in parts)):
        parent = node_by_name['Mourning Clerk' if NURSE else 'uniform_' + dept]
        for level in (0, 1):
            pp = []
            nn = []
            cc = []
            jj = []
            ww = []
            uv = []
            ix = []
            for job, o, col, group, far in parts:
                if dept != job or finish != group or (level and not far):
                    continue
                m = o.data
                m.calc_loop_triangles()
                mapping = {}
                for tri in m.loop_triangles:
                    for loopi in tri.loops:
                        vi = m.loops[loopi].vertex_index
                        v = m.vertices[vi]
                        n = m.corner_normals[loopi].vector
                        tc = m.uv_layers.active.data[loopi].uv if m.uv_layers.active else (v.co.x, v.co.z)
                        texcoord = (tc[0], 1 - tc[1])
                        key = (vi, tuple(round(a, 5) for a in n), texcoord)
                        if key not in mapping:
                            mapping[key] = len(pp)
                            pp.append(gl(v.co))
                            nn.append(gl(n))
                            cc.append(col)
                            uv.append(texcoord)
                            ws = [(g.bone_ids[o.vertex_groups[h.group].name], h.weight) for h in v.groups]
                            assert 0 < len(ws) <= 4
                            jj.append(([a for a, b in ws] + [0] * 4)[:4])
                            ww.append(([b for a, b in ws] + [0] * 4)[:4])
                        ix.append(mapping[key])
            if not ix:
                continue
            assert len(pp) < 65536
            name = f'{dept.title()} shift fitting | {finish} | L{level}'
            g.attach(name, parent, mid, pp, nn, cc, jj, ww, ix, uv)
            g.doc['nodes'][-1]['extras'] = {lod: level}

# Generate optimized body meshes in Blender on a disposable, image-free copy.
# Import/export only this scratch scene, then transplant the evaluated geometry
# with its original per-material UVs/colors and remapped joint palette. No body
# bones or transforms from a glTF round trip enter the final runtime asset.
with tempfile.TemporaryDirectory() as tmp:
    tmp = Path(tmp)
    scratch = WorkerFile(SOURCE)
    if NURSE:
        headdress.fit(scratch)
        tailor_runtime(scratch, line)
    scratch.doc['images'] = []
    scratch.doc['textures'] = []
    scratch.doc['materials'] = [{'name': f'Cut {i}'} for i, _ in enumerate(scratch.doc['materials'])]
    scratch.save(tmp / 'body.glb')
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(
        filepath=str(tmp / 'body.glb'), merge_vertices=False, bone_heuristic='BLENDER'
    )
    rig = next(o for o in bpy.context.scene.objects if o.type == 'ARMATURE')
    rig.data.pose_position = 'REST'
    cuts = {}
    orig_nodes = list(enumerate(g.doc['nodes']))
    for ni, node in orig_nodes:
        if 'mesh' not in node or 'shift fitting' in node['name']:
            continue
        src = g.doc['meshes'][node['mesh']]['primitives'][0]
        old_count = g.doc['accessors'][src['indices']]['count'] // 3
        # Keep the L0 seam, garment edges, nails, cap and feet in native detail.
        # Reduce redundant coplanar/hidden triangles rather than upsampling them.
        if NURSE:
            lv = node['extras'][lod]
            material = g.doc['materials'][src['material']]['name']
            ratio = (0.55 if old_count > 40000 else 1) if lv == 0 else (0.37 if old_count > 500 else 0.8)
            if material == LINING:
                # Only exposed in the narrow gaps between layers.
                ratio = 0.17 if lv == 0 else 0.14
        else:
            node.setdefault('extras', {})[lod] = 0
            ratio = 0.32 if old_count > 4000 else 0.46
        if ratio >= 1:
            continue
        obj = bpy.data.objects[node['name']]
        obj.name = f'BodyCut{ni}'
        if NURSE and lv and material == THREAD:
            thin_stitches(obj.data)
            ratio = 1.0
        dec = obj.modifiers.new('Distance and silhouette budget', 'DECIMATE')
        dec.ratio = ratio
        dec.use_collapse_triangulate = True
        bpy.context.view_layer.objects.active = obj
        bpy.ops.object.modifier_move_to_index(modifier=dec.name, index=0)
        bpy.ops.object.modifier_apply(modifier=dec.name)
        if NURSE:
            bpy.ops.object.vertex_group_limit_total(group_select_mode='ALL', limit=4)
            bpy.ops.object.vertex_group_normalize_all(lock_active=False)
            assert not obj.data.validate(), node['name']
        cuts[obj.name] = (ni, src)
        assert len(obj.data.polygons) > 0
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    for name in cuts:
        bpy.data.objects[name].select_set(True)
    bpy.ops.export_scene.gltf(
        filepath=str(tmp / 'cuts.glb'),
        export_format='GLB',
        use_selection=True,
        export_animations=False,
        export_vertex_color='ACTIVE',
        export_cameras=False,
        export_lights=False,
    )
    cut = WorkerFile(tmp / 'cuts.glb')
    jmap = np.array([g.bone_ids[b] for b in cut.bone_ids])
    parents = {ch: i for i, n in enumerate(g.doc['nodes']) for ch in n.get('children', [])}
    for n in cut.doc['nodes']:
        if n['name'] not in cuts:
            continue
        ni, src = cuts.pop(n['name'])
        node = g.doc['nodes'][ni]
        p = cut.doc['meshes'][n['mesh']]['primitives'][0]
        attrs = {}
        for key, ai in p['attributes'].items():
            a = cut.doc['accessors'][ai]
            vals = cut.read(ai)
            if key == 'JOINTS_0':
                vals = jmap[vals]
            attrs[key] = g.accessor(
                vals,
                a['type'],
                a['componentType'],
                bounds=(key == 'POSITION'),
                normalized=a.get('normalized', False),
            )
        assert set(src['attributes']) <= attrs.keys(), (
            node['name'],
            src['attributes'].keys(),
            attrs.keys(),
        )
        orig = g.doc['accessors'][src['attributes']['POSITION']]
        curr = g.doc['accessors'][attrs['POSITION']]
        assert max(abs(np.array(orig[k]) - curr[k]).max() for k in ('min', 'max')) < 0.015, (
            node['name'],
            orig,
            curr,
        )
        a = cut.doc['accessors'][p['indices']]
        indices = g.accessor(cut.read(p['indices']), 'SCALAR', a['componentType'], 34963)
        template = dict(material=src['material'], indices=indices, attributes=attrs)
        if NURSE:
            g.doc['meshes'][node['mesh']]['primitives'] = [template]
        else:
            name = node['name'] + ' | distance'
            mi = g.add('meshes', dict(name=name, primitives=[template]))
            idx = g.add('nodes', dict(name=name, mesh=mi, skin=0, extras={lod: 1}))
            g.doc['nodes'][parents[ni]]['children'].append(idx)
    assert not cuts, cuts

# Eliminate obsolete attribute streams after replacement while keeping image
# bytes and shared accessors once. Both source models contain no baked clips.
doc = g.doc
assert not doc.get('animations')
used = set()
for m in doc['meshes']:
    for p in m['primitives']:
        used.update(p['attributes'].values())
        used.add(p['indices'])
used.update(s['inverseBindMatrices'] for s in doc['skins'])
amap = {old: i for i, old in enumerate(sorted(used))}
doc['accessors'] = [doc['accessors'][old] for old in sorted(used)]
for m in doc['meshes']:
    for p in m['primitives']:
        p['indices'] = amap[p['indices']]
        p['attributes'] = {k: amap[v] for k, v in p['attributes'].items()}
for s in doc['skins']:
    s['inverseBindMatrices'] = amap[s['inverseBindMatrices']]
items = doc['accessors'] + doc['images']
used = sorted({i['bufferView'] for i in items})
vmap = {old: i for i, old in enumerate(used)}
doc['bufferViews'] = [doc['bufferViews'][i] for i in used]
for item in items:
    item['bufferView'] = vmap[item['bufferView']]
doc['asset'].setdefault('extras', {})['modelPass'] = (
    'Rounds and shift fittings; original geometry and Blender collapse LODs'
)
g.save(ASSETS / (OUT + '.glb'))
print(
    'ACTOR_PASS',
    json.dumps(
        {
            'file': OUT,
            'bones': len(g.bone_ids),
            'pieces': len(parts),
            'bytes': (ASSETS / (OUT + '.glb')).stat().st_size,
        }
    ),
    flush=True,
)
