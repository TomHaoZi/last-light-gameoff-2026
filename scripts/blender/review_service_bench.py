"""Offline GLB assembly photographs; no gameplay, browser or network. Run through Blender wrapper."""

from math import pi
from pathlib import Path

import bpy
from mathutils import Matrix as M
from mathutils import Vector as V

root = Path(__file__).resolve().parents[2]
assets = root / "dist/3d/assets"
out = root / "docs/evidence/model-workshop"
out.mkdir(parents=True, exist_ok=True)
axes = M.Rotation(pi / 2, 4, "X")


def imported(path):
    if not path.is_file():
        raise FileNotFoundError(path)
    previous = set(bpy.data.objects)
    bpy.ops.import_scene.gltf(filepath=str(path))
    return [o for o in set(bpy.data.objects) - previous if not o.parent]


def area(pos, aim, power, size, tint):
    bpy.ops.object.light_add(type="AREA", location=pos)
    obj = bpy.context.object
    obj.rotation_euler = (V(aim) - obj.location).to_track_quat("-Z", "Y").to_euler()
    obj.data.energy = power
    obj.data.shape = "DISK"
    obj.data.size = size
    obj.data.color = tint


def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True)
    scene = bpy.context.scene
    scene.render.engine = "CYCLES"
    scene.cycles.samples = 12
    scene.cycles.use_denoising = True
    scene.cycles.device = "CPU"
    world = bpy.data.worlds.new("Overcast studio")
    scene.world = world
    world.use_nodes = True
    b = world.node_tree.nodes.get("Background")
    b.inputs[0].default_value = (0.46, 0.52, 0.56, 1)
    b.inputs[1].default_value = 0.38
    scene.render.resolution_x = 1050
    scene.render.resolution_y = 590
    scene.render.resolution_percentage = 100
    scene.render.image_settings.file_format = "JPEG"
    scene.render.image_settings.quality = 91
    return scene


def render(scene, loc, aim, width, filename, fit=False):
    bpy.ops.object.camera_add(location=loc)
    camera = bpy.context.object
    camera.data.type = "ORTHO"
    camera.data.ortho_scale = width
    camera.data.clip_start = 0.005
    camera.rotation_euler = (V(aim) - camera.location).to_track_quat("-Z", "Y").to_euler()
    scene.camera = camera
    if fit:
        bpy.context.view_layer.update()
        inv = camera.matrix_world.inverted()
        points = []
        dg = bpy.context.evaluated_depsgraph_get()
        for obj in scene.objects:
            if obj.type != "MESH" or obj.name.startswith("Plane"):
                continue
            ob = obj.evaluated_get(dg)
            pos = ob.matrix_world
            points.extend(inv @ p for v in ob.data.vertices if (p := pos @ v.co).y > -0.185)
        left, bottom = [min(p[i] for p in points) for i in (0, 1)]
        right, top = [max(p[i] for p in points) for i in (0, 1)]
        camera.location += camera.matrix_world.to_quaternion() @ V(
            ((left + right) / 2, (bottom + top) / 2, 0)
        )
        camera.data.ortho_scale = 1.08 * max(
            right - left, (top - bottom) * scene.render.resolution_x / scene.render.resolution_y
        )
    scene.render.filepath = str(out / filename)
    bpy.ops.render.render(write_still=True)


def floor(height):
    bpy.ops.mesh.primitive_plane_add(size=200, location=(0, 0, height))
    m = bpy.data.materials.new("Studio charcoal")
    m.diffuse_color = (0.055, 0.065, 0.072, 1)
    bpy.context.object.data.materials.append(m)


scene = setup()
for i, (key, x, y, z, angle) in enumerate(
    [
        ("pressure", 0.225, 1.185, 0.015, 125 * pi / 180),
        ("timeclock", 0.198, 1.006, 0.102, 0),
        ("flow", 0.202, 1.181, 0.022, -0.48),
    ]
):
    xx = (i - 1) * 0.94
    stand = imported(assets / "env" / ("station-" + key + "-stand.glb"))[0]
    stand.location.x += xx
    action = next(o for o in stand.children_recursive if o.name.startswith("Action_"))
    action.rotation_euler.y = -angle if i == 2 else 0
    parts = imported(assets / "env" / ("station-" + key + "-service.glb"))
    mech = next(o for o in parts if o.name.startswith("Mechanism"))
    if i == 0:
        mech.rotation_euler.y = -angle
    for part in parts:
        part.location += V((xx + x, -z, y))
area((-1.6, -2.5, 4), (0, 0, 0.72), 340, 3.0, (1, 0.88, 0.71))
area((3.2, -1.0, 2.8), (0, 0, 0.8), 165, 2.4, (0.77, 0.89, 1))
area((0.3, 1.8, 2.9), (0, 0, 0.7), 220, 2, (1, 0.93, 0.77))
floor(-0.001)
render(scene, (1.22, -5.2, 2.30), (0, 0, 0.73), 3.18, "service-cabinets-blender.jpg")

scene = setup()
pair = imported(assets / "janitor/janitor-service-pair.glb")
right = next(o for o in pair if o.name == "WatchHandAssembly")
left = next(o for o in pair if o.name == "FreeHandAssembly")
right.location.x = -0.012
left.location = V((0.185, 0.102, -0.004))
left.rotation_euler.z += 0.31
for o in right.children_recursive:
    if o.type == "MESH" and o.data.shape_keys:
        # Three instances have independent morph weights; isolate shared Blender data to match.
        o.data = o.data.copy()
        o.data.shape_keys.key_blocks["ToolGrip"].value = 1
socket = (
    axes
    @ M.Translation((0.0051, -0.0284, -0.0795))
    @ M.Rotation(0.08, 4, "X")
    @ M.Rotation(-0.20, 4, "Y")
    @ M.Rotation(1.668, 4, "Z")
    @ M.Scale(0.89, 4)
    @ M.Translation((0, 0.123, 0))
    @ axes.inverted()
)
for p in imported(assets / "env/roof-strike-wrench-service.glb"):
    p.matrix_world = right.matrix_world @ socket @ p.matrix_world
area((-0.40, -0.46, 0.72), (0, 0, 0), 18, 0.53, (1, 0.88, 0.76))
area((0.65, 0.24, 0.47), (0, 0, 0), 12, 0.50, (0.73, 0.88, 1))
area((-0.42, 0.53, 0.39), (0, 0, 0), 12, 0.41, (1, 0.89, 0.70))
floor(-0.20)
render(scene, (-0.11, -0.79, 0.64), (0, 0, 0), 0.88, "service-grip-blender.jpg", fit=True)
