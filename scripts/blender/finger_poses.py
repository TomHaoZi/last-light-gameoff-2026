"""Shape keys for Eli's hands. Curves are measured in mm on the original sculpt.
All calculations happen at export time. A ring on the finger, its nail and its
skin share one coordinate along the finger and the same rotating local frame.
"""

from math import cos, exp, pi, sin, sqrt

import numpy as np
from mathutils import Quaternion
from mathutils import Vector as V
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

# Rest landmarks (base x, base y, length, lateral spread, resting flexion).
DIGITS = [(-28, 91, 80, -12, 20), (-8, 96, 87, -1, 26), (12.5, 93, 80, 8, 34), (30.5, 84, 67, 14, 38)]
ROOTS = [V((x, y, 5)) for x, y, *_ in DIGITS]
THUMB = [
    V(p)
    for p in [
        (-21, 28, -3),
        (-33, 33, -4),
        (-44, 40, -6),
        (-53, 52, -7),
        (-59, 62, -9),
        (-62, 70, -13),
        (-67, 81, -16),
        (-70, 88, -17),
        (-71, 91, -17),
    ]
]
OPPOSITION = [
    V(p)
    for p in [
        (-21, 28, -3),
        (-32, 33, -9),
        (-39, 39, -19),
        (-44, 47, -33),
        (-44, 54, -44),
        (-41, 59, -52),
        (-34, 66, -60),
        (-26, 72.8, -62.3),
        (-22, 75, -62.35),
    ]
]


def smooth(t):
    t = max(0, min(1, t))
    return t * t * (3 - 2 * t)


def curve(points, t):
    """Interpolating cubic with free end tangents, used once per export."""
    n = len(points) - 1
    u = t * n
    j = min(n - 1, max(0, int(u)))
    f = u - j
    b, c = points[j : j + 2]
    a = points[j - 1] if j else 2 * b - c
    d = points[j + 2] if j + 1 < n else 2 * c - b
    return b + 0.5 * f * ((c - a) + f * ((2 * a - 5 * b + 4 * c - d) + f * (3 * (b - c) + d - a)))


def rest(index, t):
    if index == 4:
        return curve(THUMB, t)
    x, y, length, spread, bend = DIGITS[index]
    return V((x + spread * t, y + length * t, 5 + 4 * sin(pi * t) - bend * t * t))


def grip_path(i):
    if i == 4:
        return OPPOSITION
    # The MCP, middle and distal pads follow the changing section from the
    # rolled shoulder through the narrower stem. The smallest finger sits
    # close to the heel of the palm.
    root = ROOTS[i]
    x = root.x
    y = [86.2, 82.5, 78.4, 74.8][i]
    z = [-31.3, -29.5, -27.7, -26.3][i]
    w = [17.6, 18.8, 17.3, 15.7][i]
    tip = [-12.0, -15.8, -12.8, -6.4][i]
    fan = [-2.6, -1.1, 0.7, 2.4][i]
    return [
        root,
        V((x + fan * 0.32, root.y + (y + w - root.y) * 0.8, 0)),
        V((x + fan * 0.72, y + w, z * 0.49)),
        V((x + fan, y + w - 0.1, z + 3.2)),
        V((x + fan, y + w - 1.8, z - 8.9)),
        V((x + fan * 0.78, y + w * 0.56, z - 18.8)),
        V((x + fan * 0.46, y + tip * 0.1, z - 21.3)),
        V((x, y + tip, z - 19.1)),
    ]


GRIP = [grip_path(i) for i in range(5)]


def frame(i, p):
    # The rest curve has a slight dorsal arc. Project onto it to avoid
    # shearing the nail across the last phalanx when it bends.
    if i == 4:
        t = max(0, min(1, (p.y - p.x - 49) / 113))
    else:
        _, y, length, *_ = DIGITS[i]
        t = (p.y - y) / length
    for _ in range(3):
        t = max(0, min(1, t))
        tangent = (rest(i, t + 0.002) - rest(i, t - 0.002)) * 250
        t += (p - rest(i, t)).dot(tangent) / tangent.length_squared
    t = max(0, min(1, t))
    origin = rest(i, t)
    delta = p - origin
    d2 = delta.length_squared
    target = curve(GRIP[i], t)
    direction = curve(GRIP[i], t + 0.002) - curve(GRIP[i], t - 0.002)
    q = tangent.rotation_difference(direction)
    reach = smooth((p.y - 65) / 37) if i < 4 else smooth((t + 0.12) / 0.60)
    posed = p.lerp(target + q @ delta, reach)
    return (d2, posed, t)


def gesture(i, p, t, grip, spread):
    # Each hinge inherits the previous bend. The pad is kept round at
    # the joint instead of assigning either side of a crease to a hard ID.
    q = p.copy()
    for pivot, amount in ((0.71, 0.51), (0.42, 0.72), (0, 0.54)):
        joint = rest(i, pivot)
        tangent = (rest(i, pivot + 0.025) - rest(i, pivot - 0.025)).normalized()
        axis = tangent.cross(V((0, 0, 1))).normalized()
        bend = smooth(((p - joint).dot(tangent) + 9) / 20)
        q = joint + Quaternion(axis, -amount * grip * bend) @ (q - joint)
    root = rest(i, 0)
    flex = root + Quaternion((0, 0, 1), spread * smooth((t + 0.12) / 0.4)) @ (q - root)
    return p.lerp(flex, smooth((t - 0.25) / 0.50)) if i == 4 else flex


def pose_hand(hand):
    keys = hand.data.shape_keys.key_blocks
    for n, v in enumerate(keys[0].data):
        p = v.co * 1000
        if p.y < 19:
            continue
        # Continuous weights across the web spaces. A hard x/y cut used
        # to assign one strip of the index knuckle to the rotating thumb.
        frames = [frame(i, p) for i in range(5)]
        nearest = min(f[0] for f in frames[:4])
        spread = 28 - 20 * smooth((p.y - 43) / 29)
        thumb = smooth(0.5 + (-p.x - (37 + 0.31 * (p.y - 39))) / spread)
        gains = [exp(-(d - nearest) / 62) if d - nearest <= 500 else 0 for d, _, _ in frames[:4]]
        scale = (1 - thumb) / sum(gains)
        weights = [scale * g for g in gains] + [thumb]
        grip, operate, brace = V(), V(), V()
        for i, (_, closed, t) in enumerate(frames):
            w = weights[i]
            if not w:
                continue
            grip += w * closed
            operate += w * gesture(i, p, t, 0.74 if i == 4 else 0.90 + i * 0.07, 0)
            brace += w * gesture(
                i,
                p,
                t,
                -0.252 if i == 4 else -0.34 * (0.90 + i * 0.07),
                -0.14 if i == 4 else (1.5 - i) * 0.115,
            )
        fade = smooth((p.y - 19) / 27)
        for name, position in [("ToolGrip", grip), ("Operate", operate), ("Brace", brace)]:
            keys[name].data[n].co = p.lerp(position, fade) / 1000


def relax_webbing(mesh):
    # Local/global as-rigid-as-possible fitting. The tendon guides describe
    # each pad, while shared web spaces need a single smooth surface which
    # preserves the width of the finger around a strongly flexed joint.

    mesh.calc_loop_triangles()
    faces = [tuple(f.vertices) for f in mesh.loop_triangles if f.material_index == 0]
    keys = mesh.shape_keys.key_blocks
    source = [v.co.copy() for v in keys[0].data]
    tree = BVHTree.FromPolygons(source, faces, all_triangles=True)
    ids = np.unique(faces)
    slots = set(ids)
    details = []
    for i, p in enumerate(source):
        if i not in slots:
            q, normal, j, _ = tree.find_nearest(p)
            details.append((i, faces[j], q, (p - q).dot(normal)))

    triangles = np.searchsorted(ids, faces)
    pairs = np.vstack([triangles[:, ab] for ab in ((0, 1), (1, 2), (2, 0))])
    a, b = np.unique(np.vstack([pairs, pairs[:, ::-1]]), axis=0).T
    bind = np.asarray(source)[ids]
    edges = bind[a] - bind[b]
    mass = (2.5e-6 + np.sum(edges**2, axis=1)) ** -0.84
    degree = np.bincount(a, weights=mass)[:, None]

    def gather(values):
        return np.stack([np.bincount(a, weights=column * mass) for column in values.T], axis=1)

    key = keys["ToolGrip"]
    goal = np.array([p.co for p in key.data])[ids]
    pos = goal.copy()
    weight = 0.017
    for _ in range(52):
        outer = (pos[a] - pos[b])[:, :, None] * edges[:, None, :]
        moment = gather(outer.reshape(-1, 9)).reshape(-1, 3, 3)
        left, _, right = np.linalg.svd(moment)
        left[:, :, -1] *= np.sign(np.linalg.det(left @ right))[:, None]
        rotation = left @ right
        ideal = np.einsum("ijk,ik->ij", 0.5 * (rotation[a] + rotation[b]), edges)
        corrected = (gather(pos[b] + ideal) / degree + weight * goal) / (1 + weight)
        pos += 0.83 * (corrected - pos)
    # Relax the inner surfaces between metacarpal and proximal pads.
    bend = np.maximum(
        np.exp(-(((bind[:, 0] + 0.044) / 0.013) ** 2) - ((bind[:, 1] - 0.066) / 0.015) ** 2),
        np.clip((-bind[:, 2] + 0.005) * 120, 0, 1) * np.clip((0.045 - np.abs(bind[:, 1] - 0.097)) * 65, 0, 1),
    )
    for _ in range(15):
        pos += 0.36 * bend[:, None] * (gather(pos[b]) / degree - pos)
    # A very short edge slipped over a knuckle still needs enough
    # neighbouring tissue. Distribute tensile strain around the web.
    lengths = np.linalg.norm(edges, axis=1)
    for _ in range(12):
        diff = pos[b] - pos[a]
        distance = np.linalg.norm(diff, axis=1)
        strain = np.maximum(0, 1 - np.minimum(1.65 * lengths, lengths + 0.0035) / distance)
        pos += 0.43 * gather(diff * strain[:, None]) / degree
    for i, p in zip(ids, pos):
        key.data[int(i)].co = V(p)
    for i, f, q, offset in details:
        tri = [key.data[j].co for j in f]
        normal = (tri[1] - tri[0]).cross(tri[2] - tri[0]).normalized()
        key.data[i].co = barycentric_transform(q, *(source[j] for j in f), *tri) + offset * normal


def pad_shadows(mesh, prop):
    # Include the skin, finger crevices and the carried object. Each
    # factor is in [0,1]. Only three scalar fields survive into the GLB.
    mesh.calc_loop_triangles()
    faces = [tuple(t.vertices) for t in mesh.loop_triangles if t.material_index == 0]
    keys = mesh.shape_keys.key_blocks
    rays = []
    for i in range(32):
        radius = sqrt((i + 0.5) / 32)
        rays.append((radius * cos(i * 2.399963), radius * sin(i * 2.399963), sqrt(1 - radius**2)))
    for name, channel in [("Rest", "_relaxed"), ("Operate", "_curled"), ("ToolGrip", "_holding")]:
        key = keys[name]
        positions = [p.co.copy() for p in key.data]
        triangles = faces
        if name == "ToolGrip":
            verts, tris = prop
            triangles = faces + [tuple(j + len(key.data) for j in tri) for tri in tris]
            positions += verts
        tree = BVHTree.FromPolygons(positions, triangles, all_triangles=True)
        normals = key.normals_vertex_get()
        factors = []
        for i, point in enumerate(key.data):
            n = V(normals[3 * i : 3 * i + 3]).normalized()
            p = point.co + 0.00026 * n
            u = n.orthogonal().normalized()
            v = n.cross(u)
            total = 0.0
            for x, y, z in rays:
                distance = tree.ray_cast(p, u * x + v * y + n * z, 0.038)[3]
                if distance is not None:
                    total += (1.0 - distance / 0.038) ** 1.5
            factors.append(round(total * 128 / len(rays)) / 128)
        for _ in range(2):
            smoothed = factors.copy()
            for edge in mesh.edges:
                a, b = edge.vertices
                delta = (factors[b] - factors[a]) * 0.066
                smoothed[a] += delta
                smoothed[b] -= delta
            factors = smoothed
        layer = mesh.attributes.new(channel, "FLOAT", "POINT")
        layer.data.foreach_set("value", [min(1, max(0, round(f * 127) / 127)) for f in factors])


def check_interpolations(mesh):
    """Sweep the three live hand shapes and the separate, fully held pose."""
    mesh.calc_loop_triangles()
    keys = mesh.shape_keys.key_blocks
    faces = [tuple(f.vertices) for f in mesh.loop_triangles if f.material_index == 0]
    vertex_sets = [set(f) for f in faces]

    def contacts(points):
        surface = BVHTree.FromPolygons(points, faces, all_triangles=True)
        return sum(
            1 for a, b in surface.overlap(surface) if a < b and vertex_sets[a].isdisjoint(vertex_sets[b])
        )

    # Both hands blend between Rest, Operate and Brace. The prop and its
    # complete grip appear together. No unlocked frame interpolates to it.
    poses = {key.name: np.asarray([p.co for p in key.data]) * 1000 for key in keys}
    failures = []
    for i in range(11):
        for j in range(11 - i):
            positions = (10 - i - j) * poses["Rest"] + i * poses["Operate"] + j * poses["Brace"]
            count = contacts(positions / 10)
            if count:
                failures.append((i, j, count))
    held = contacts(poses["ToolGrip"])
    print("Hand sweep: 66 blends + closed hand. Overlaps", failures, held, flush=True)
    assert not failures and not held
