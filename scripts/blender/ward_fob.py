"""Add one hinge to the preserved body palette. No extra mesh or draw."""

from math import cos, pi, sin, tau

import bpy
import numpy as np
from mathutils import Matrix

NAME = 'RoundsFob'
PARENT = 'spine02'


def hands(bench, frame, radius):
    # The watch faces its wearer. Both hands stopped at the time on Gary's card.
    for i in range(60):
        angle = tau * i / 60
        hour = i % 5 == 0
        width = 0.00049 if hour else 0.00021
        marks = [
            frame(r * radius * sin(angle), r * radius * cos(angle), 0.00476)
            for r in ((0.64 if hour else 0.783), 0.832)
        ]
        bench.tube('Rounds fob | chapter ring', marks, width, '373b35', 'Enamel', False, sides=4)
    for name, angle, length, width, depth in (
        ('minute', pi - tau / 60, 0.745, 0.00058, 0.00561),
        ('hour', -tau / 720, 0.455, 0.00102, 0.00513),
    ):

        def pointer(x, y, z, angle=angle, depth=depth):
            return frame(x * cos(angle) + y * sin(angle), y * cos(angle) - x * sin(angle), depth + z)

        shape = [
            (-0.68 * width, -0.004),
            (-width, 0.52 * length * radius),
            (0, length * radius),
            (width, 0.52 * length * radius),
            (0.68 * width, -0.004),
        ]
        bench.plate(
            'Rounds fob | ' + name,
            pointer,
            shape,
            [(1, -0.00013), (1, 0.0001), (0.9, 0.00023)],
            '253542',
            'Hardware',
            False,
        )
    bench.tube(
        'Rounds fob | noon',
        [frame(i, -0.0149, 0.00478) for i in (-0.0014, 0.0014)],
        0.00037,
        '953f2d',
        'Enamel',
        False,
    )


def fittings(bench, frame):
    # Interlocked links and an eye set into the case. The terminal link
    # passes through the pin in the fixed bar, where the hinge sits.
    def metal(label, line, wire, tone='b09064', loop=False, fine=False):
        bench.tube('Rounds fob | ' + label, line, wire, tone, 'Hardware', not fine, loop, sides=8)

    for i in range(3):
        points = []
        for k in range(20):
            a = tau * k / 20
            x = 0.0038 * cos(a)
            y = 0.031 + 0.0075 * i + 0.0056 * sin(a)
            points.append(frame(0, y, x) if i == 1 else frame(x, y, 0))
        metal('oval link', points, 0.00087, loop=True)
    metal('bow', [frame(0, y, 0) for y in (0.024, 0.0264)], 0.0023, '977653')
    metal('brooch bar', [frame(x, 0.053, 0) for x in (-0.015, 0, 0.016)], 0.00335)
    for x in (-0.011, 0.011):
        metal('brooch post', [frame(x, 0.053, z) for z in (-0.016, 0)], 0.0016, '896944')
    metal('winding stem', [frame(x, 0, 0) for x in (-0.028, -0.025)], 0.00155)
    metal('knurled crown', [frame(x, 0, 0) for x in (-0.0294, -0.0276)], 0.0032, '866947')
    for i in range(12):
        y, z = 0.00315 * sin(tau * i / 12), 0.00315 * cos(tau * i / 12)
        metal('ridge', [frame(x, y, z) for x in (-0.02935, -0.02769)], 0.00028, 'c8a678', fine=True)


def hang_fob(asset, rig, frame, parts):
    assert NAME not in asset.bone_ids and NAME not in rig.data.bones
    pin = frame(0, 0.05, 0)
    up = (pin - frame(0, 0, 0)).normalized()
    out = (frame(0, 0.05, 0.02) - pin).normalized()
    right = up.cross(out).normalized()
    assert (
        rig.matrix_world.translation.length < 0.0001 and abs(rig.matrix_world.to_scale().x - 1) < 0.0001
    )
    bpy.ops.object.select_all(action='DESELECT')
    rig.select_set(True)
    bpy.context.view_layer.objects.active = rig
    bpy.ops.object.mode_set(mode='EDIT')
    bones = rig.data.edit_bones
    joint = bones.new(NAME)
    joint.head, joint.tail = pin, pin + up * 0.029
    joint.parent = bones[PARENT]
    joint.align_roll(out)
    bpy.ops.object.mode_set(mode='OBJECT')
    # Pin the bar to the chest. Chain, porcelain and all moving metalwork
    # share one rigid frame so the hands can never slide off the dial.
    for _, part, *_ in parts:
        if not part.name.startswith('Rounds fob | '):
            continue
        part.vertex_groups.clear()
        bone = PARENT if 'brooch' in part.name else NAME
        part.vertex_groups.new(name=bone).add(list(range(len(part.data.vertices))), 1, 'REPLACE')

    def gl(axis):
        return (axis.x, axis.z, -axis.y)

    bind = Matrix([gl(right), gl(up), gl(out)]).transposed().to_4x4()
    bind.translation = gl(pin)
    skin = asset.doc['skins'][0]
    inverse = asset.read(skin['inverseBindMatrices'])
    parent = asset.bone_ids[PARENT]
    local = Matrix(inverse[parent].reshape(4, 4).T.tolist()) @ bind
    q = local.to_quaternion().normalized()
    node = asset.add(
        'nodes', dict(name=NAME, translation=list(local.translation), rotation=[q.x, q.y, q.z, q.w])
    )
    asset.doc['nodes'][skin['joints'][parent]]['children'].append(node)
    asset.bone_ids[NAME] = len(skin['joints'])
    skin['joints'].append(node)
    palette = np.vstack((inverse, np.asarray(bind.inverted()).T.ravel()))
    skin['inverseBindMatrices'] = asset.accessor(palette, 'MAT4', target=None)
