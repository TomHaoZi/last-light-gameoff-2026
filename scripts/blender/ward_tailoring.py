"""Fit the uniform in the same rest pose on the native rig and both game cuts."""

import bpy
import numpy as np

# Spread the back pleats over the curve of the hips. A smooth displacement
# field keeps the original darts, UV seams and bone groups on both cuts.
BACK_FALL = np.array([0, 0.79, -0.155])


def ramp(start, end, value):
    u = np.clip((value - start) / (end - start), 0, 1)
    return u * u * (3 - 2 * u)


def hip_ease(points):
    x, height, forward = points.T
    fall = ramp(0.799, 1.055, height) * ramp(1.265, 1.115, height)
    rear = ramp(0.088, -0.020, forward)
    return rear * fall * (forward + 0.090 - 0.054 * (x / 0.17) ** 2)


def skirt_weights(points):
    # Transfer the impulse of a high knee into the free hem. Cross the
    # centre using both thighs, so a stride cannot split the front pleat.
    x, height, _ = points.T
    lift = ramp(0.997, 0.603, height)
    share = ramp(-0.107, 0.107, x)
    follow = lift * (0.609 + 0.139 * ramp(0.014, 0.104, abs(x)))
    return np.column_stack((1 - follow, share * follow, (1 - share) * follow))


SKIRT_BONES = ('root', 'upperleg01.L', 'upperleg01.R')


# A front pressed from a strip of drill. Sample the high point across the
# full 40 mm panel so neither the studs nor its stitches sink into a dart.
PANEL = 'Uniform dye | folded placket'
THREAD = 'Uniform dye | piping and stitching'
SNAPS = 'Tarnished pewter hardware'
SKIN = 'Mineral skin'
GOWN = 'Uniform dye | woven twill'


def press_line(cloth):
    heights = np.linspace(0.836, 1.416, 117)
    edge = np.array(
        [max(-cloth.face(x, h).y for x in (-0.022, -0.012, 0, 0.010, 0.018)) for h in heights]
    )
    # Turn gently over the chest and leave 5 mm of seam allowance.
    profile = np.convolve(edge, [0.08, 0.22, 0.4, 0.22, 0.08], mode='same')
    return heights, np.maximum(edge, profile) + 0.005


def fit_lining(points):
    # Continue the covered part of the upper leg to the inside of the
    # skirt. Taper it under the hips. Leave the knee and calf alone.
    x, height, z = points.T
    inset = ramp(0.548, 0.664, height) * (height < 0.81)
    x -= (x - np.sign(x) * 0.11) * 0.31 * inset
    z -= (0.035 + 0.29 * (z - 0.06)) * inset
    height += (0.196 - 0.55 * np.maximum(height - 0.664, 0)) * inset


def turn_cuffs(points):
    # Carry the rolled edge and its saddle stitches towards the elbow.
    x, height, z = points.T
    arm = abs(x) - 0.176
    along = 0.685 * arm - 0.728 * (height - 1.437)
    radial = 0.728 * arm + 0.685 * (height - 1.437)
    sleeve = (radial * radial + (z - 0.038) ** 2 < 0.075**2) & (along < 0.19)
    slack = 0.030 * sleeve * ramp(0.075, 0.161, along)
    x += np.sign(x) * 0.685 * slack
    height -= 0.728 * slack


def tailor_front(name, points, profile):
    x, h, depth = points.T
    select = (abs(x) < 0.026) & (depth > 0.135)
    if name == PANEL:
        depth[select] = np.interp(h[select], *profile)
    elif name == THREAD:
        group = np.rint((1.399 - h) / 0.0069)
        for stitch in np.unique(group[select]):
            thread = select & (group == stitch)
            depth[thread] += 0.0013 + np.interp(h[thread], *profile) - depth[thread].mean()
    elif name == SNAPS:
        group = np.rint((1.372 - h) / 0.084)
        for row in np.unique(group[select]):
            disc = group == row
            depth[disc] += np.interp(1.372 - row * 0.084, *profile) - depth[disc].min()
    return select


def fit_rounds(role, points, line, normals=None):
    if role == SKIN:
        fit_lining(points)
        return None
    if role in (GOWN, THREAD):
        turn_cuffs(points)
    if role == GOWN:
        mask = points[:, 1] < 0.995
        if normals is not None:
            # Inverse transpose of the rank-one edit preserves the authored
            # normal splits on both faces of the hem and across UV seams.
            delta = 1e-5
            gradient = np.column_stack(
                [
                    (hip_ease(points + axis) - hip_ease(points - axis)) / (2 * delta)
                    for axis in np.eye(3) * delta
                ]
            )
            jacobian = 1 + gradient @ BACK_FALL
            assert jacobian.min() > 0.1, 'The waist fold turned inside out'
            used = np.any(gradient != 0, axis=1)
            normals[used] -= gradient[used] * ((normals[used] @ BACK_FALL) / jacobian[used])[:, None]
            normals[used] /= np.maximum(1e-12, np.linalg.norm(normals[used], axis=1, keepdims=True))
        points += hip_ease(points)[:, None] * BACK_FALL
    else:
        mask = tailor_front(role, points, line) & (points[:, 1] < 0.995)
    return mask


def tailor_runtime(source, line):
    for mesh in source.doc['meshes']:
        part = mesh['primitives'][0]
        role = source.doc['materials'][part['material']]['name']
        if role not in (SKIN, GOWN, PANEL, THREAD, SNAPS):
            continue
        attrs = part['attributes']
        p = source.read(attrs['POSITION']).astype(float)
        n = source.read(attrs['NORMAL']).astype(float)
        mask = fit_rounds(role, p, line, n)
        source.replace(attrs['POSITION'], p)
        source.replace(attrs['NORMAL'], n)
        if mask is None or not mask.any():
            continue
        joints = source.read(attrs['JOINTS_0'])
        weights = source.read(attrs['WEIGHTS_0'])
        joints[mask] = [source.bone_ids[name] for name in SKIRT_BONES] + [0]
        weights[mask, :3] = skirt_weights(p[mask])
        weights[mask, 3] = 0
        source.replace(attrs['JOINTS_0'], joints)
        source.replace(attrs['WEIGHTS_0'], weights)


def tailor_master(line):
    roles = {
        'Ward uniform | shaped skirt and bodice': GOWN,
        'Continuous face and body': SKIN,
        'Tailored sleeve | R': GOWN,
        'Tailored sleeve | L': GOWN,
        'Rolled sleeve cuff | R': THREAD,
        'Rolled sleeve cuff | L': THREAD,
        'Cuff saddle stitch': THREAD,
        'Front fabric overlap': PANEL,
        'Individual saddle stitches': THREAD,
        'Pewter dress snap': SNAPS,
    }
    for obj in bpy.context.scene.objects:
        role = roles.get(obj.name.split('.')[0])
        if not role:
            continue
        mesh = obj.data
        points = np.array([(v.co.x, v.co.z, -v.co.y) for v in mesh.vertices])
        mask = fit_rounds(role, points, line)
        for v, p in zip(mesh.vertices, points, strict=True):
            v.co = (p[0], -p[2], p[1])
        mesh.update()
        if mask is None or not mask.any():
            continue
        groups = [obj.vertex_groups.get(b) or obj.vertex_groups.new(name=b) for b in SKIRT_BONES]
        for index, weights in zip(np.nonzero(mask)[0], skirt_weights(points[mask]), strict=True):
            v = mesh.vertices[int(index)]
            for old in [link.group for link in v.groups]:
                obj.vertex_groups[old].remove([v.index])
            for group, weight in zip(groups, weights, strict=True):
                group.add([v.index], float(weight), 'REPLACE')


def islands(count, triangles):
    """Yield disjoint index sets even when several articles share a material."""
    graph = [set() for _ in range(count)]
    remaining = set(range(count))
    for face in triangles:
        for i in face:
            graph[i].update(face)
    while remaining:
        stack = [remaining.pop()]
        patch = set(stack)
        while stack:
            added = graph[stack.pop()] - patch
            patch.update(added)
            stack.extend(added)
        remaining.difference_update(patch)
        yield list(patch)


def thin_stitches(mesh):
    """Retain the continuous piping, lapels and every third placket stitch.

    The far cut already has three to four vertices per stitch. A second
    collapse creates zero-area triangles there and at the rolled cuffs.
    """
    import bmesh

    bm = bmesh.new()
    bm.from_mesh(mesh)
    bm.verts.ensure_lookup_table()
    discard = []
    for patch in islands(len(mesh.vertices), (f.vertices for f in mesh.polygons)):
        if len(patch) >= 5:
            continue
        stitch = [bm.verts[i] for i in patch]
        height = sum(v.co.z for v in stitch) / len(stitch)
        if abs(stitch[0].co.x) > 0.23 or round((1.399 - height) / 0.0069) % 3:
            discard.extend(stitch)
    bmesh.ops.delete(bm, geom=discard, context='VERTS')
    bm.to_mesh(mesh)
    bm.free()
