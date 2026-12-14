"""Orthographic Cycles pass for the native Classic sprite sheets.
Run after the three workshop .blend builds. Supply output directory as the
first argument after --. pack-classic-castings.mjs resolves the colour ramps.
"""

import os
import sys
from math import cos, sin
from pathlib import Path

import bpy
from mathutils import Vector

root = Path(__file__).resolve().parents[2]
destination = Path(sys.argv[sys.argv.index("--") + 1])
destination.mkdir(parents=True, exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
scene = bpy.context.scene
scene.render.engine = "CYCLES"
scene.cycles.samples = 8
scene.cycles.use_denoising = True
scene.cycles.max_bounces = 4
scene.cycles.use_adaptive_sampling = False
scene.render.image_settings.file_format = "PNG"
scene.render.image_settings.color_mode = "RGBA"
scene.render.film_transparent = True
scene.view_settings.view_transform = "AgX"
scene.view_settings.look = "AgX - Medium High Contrast"
scene.world = bpy.data.worlds.new("Street bounce")
scene.world.use_nodes = True
world = scene.world.node_tree.nodes.get("Background")
world.inputs[0].default_value = (0.44, 0.54, 0.66, 1)


def p(x, y, z):
    return Vector((x, -z, y))


def item(a):
    o = bpy.data.objects.new(a.name, a)
    scene.collection.objects.link(o)
    return o


cam = item(bpy.data.cameras.new("Orthographic rostrum"))
cam.data.type = "ORTHO"
cam.data.clip_end = 256
scene.camera = cam
fixtures = []


def light(name, loc, aim, diameter, tint, watts, kind="AREA"):
    lamp = bpy.data.lights.new(name, kind)
    lamp.energy = watts
    lamp.color = tint
    if kind == "AREA":
        lamp.shape = "DISK"
        lamp.size = diameter
    else:
        lamp.shadow_soft_size = diameter
    o = item(lamp)
    o.location = p(*loc)
    o.rotation_euler = (p(*aim) - o.location).to_track_quat("-Z", "Y").to_euler()
    fixtures.append(o)


def clear():
    for lamp in fixtures:
        bpy.data.objects.remove(lamp, do_unlink=True)
    fixtures.clear()


def load(source):
    with bpy.data.libraries.load(str(root / "art/blender" / (source + ".blend")), link=False) as (
        data,
        added,
    ):
        added.collections = [name for name in data.collections if name.endswith(" | workshop")]
    for group in added.collections:
        scene.collection.children.link(group)
    for m in bpy.data.materials:
        if m.name.split(".")[0] in ["light", "alarm", "shade"]:
            node = m.node_tree.nodes.get("Principled BSDF")
            node.inputs["Emission Color"].default_value = m.diffuse_color
            node.inputs["Emission Strength"].default_value = 1.32 if m.name.startswith("light") else 0.34


def render(name, parts, at, extent, width, height, yaw=0, elev=0, exposure=0):
    if os.getenv("SHOTS") and name not in os.getenv("SHOTS").split(","):
        return
    for c in scene.collection.children:
        c.hide_render = c.name.split(" |")[0] not in parts
    aim = p(*at)
    cam.location = aim + p(sin(yaw) * cos(elev), sin(elev), cos(yaw) * cos(elev)) * max(19, extent * 2)
    cam.rotation_euler = (aim - cam.location).to_track_quat("-Z", "Y").to_euler()
    cam.data.ortho_scale = extent
    scene.render.resolution_x = width * 2
    scene.render.resolution_y = height * 2
    scene.render.resolution_percentage = 100
    scene.view_settings.exposure = exposure
    scene.render.filepath = str(destination / (name + ".png"))
    bpy.ops.render.render(write_still=True)


def key(target, size):
    x, y, z = target
    world.inputs[1].default_value = 0.374
    light(
        "Window",
        (x - 0.78 * size, y + 0.96 * size, z + 0.622 * size),
        target,
        size * 0.408,
        (1, 0.719, 0.455),
        41 * size * size,
    )
    light(
        "Rim",
        (x + size * 0.72, y + size * 0.47, z - size * 0.367),
        target,
        size * 0.25,
        (0.397, 0.7, 0.954),
        39 * size * size,
    )
    light(
        "Fill",
        (x + 0.29 * size, y - 0.069 * size, z + 1.21 * size),
        target,
        size,
        (0.471, 0.683, 0.914),
        9 * size * size,
    )


load("last-minute")
scene.cycles.samples = 14
parts = [
    "TimeRecorder",
    "Spindle",
    "TimeLever",
    "StrikeBar",
    "GaryLunch",
    "Bench",
    "BankLamp",
    "Booth",
    "CloakRoom",
    "Threshold",
]
for evening in (False, True):
    clear()
    world.inputs[1].default_value = 0.338 if not evening else 0.18
    light(
        "Glazed booth",
        (-2.47, 2.561, 1.181),
        (-1.31, 1.06, 0.248),
        1.07,
        (1, 0.777, 0.514) if not evening else (0.23, 0.39, 0.861),
        59 if not evening else 17,
    )
    light(
        "Banker",
        (-2.071, 1.47, 0.491),
        (-1.436, 1.169, 0.268),
        0.122,
        (1, 0.598, 0.217),
        7.65 if not evening else 0.92,
        "POINT",
    )
    light(
        "Threshold",
        (-0.217, 2.25, -0.223),
        (-1.48, 1.183, 0.217),
        0.705,
        (0.386, 0.733, 1),
        44 if not evening else 24,
    )
    light(
        "Fill",
        (-1.071, 1.73, 1.04),
        (-1.41, 1.37, 0.25),
        1.17,
        (1, 0.683, 0.364) if not evening else (0.405, 0.69, 1.0),
        7.62 if not evening else 5.47,
    )
    if evening:
        light("Fire", (-0.166, 1.43, 0.187), (-0.67, 1.23, 0.19), 0.219, (1, 0.133, 0.031), 11, "POINT")
    render("after" if evening else "before", parts, (-1.236, 1.313, 0.281), 1.921, 480, 270, 0, 0.047, 0.18)
clear()
key((-0.592, 1.023, 0.401), 0.57)
render("pail", ["GaryLunch"], (-0.592, 1.026, 0.401), 0.547, 188, 124, 0.227, 0.128)
clear()
key((-0.92, 1.035, 0.291), 3.09)
render(
    "desk",
    ["TimeRecorder", "Spindle", "TimeLever", "StrikeBar", "Bench", "BankLamp", "GaryLunch"],
    (-1.446, 0.993, 0.31),
    2.42,
    175,
    135,
    0,
    0.035,
    0.25,
)
clear()
key((1, 1.291, -2.65), 2.7)
render("doors", ["WestDoor", "EastDoor"], (1, 1.303, -2.65), 2.674, 134, 154)
scene.cycles.samples = 7
load("night-service")
load("west-district")
for name, group, at, span, w, h, az, el in [
    ("crane", ["TowerCrane", "CraneBlock"], (29.1, 20.33, 0), 42.48, 187, 219, 0.16, 0.04),
    ("tank", ["Reservoir"], (-22, 15.67, 0), 32.2, 81, 224, 0.24, 0.086),
    ("plant", ["DistrictBoilers"], (0, 16.24, 0), 33.27, 83, 235, -0.259, 0.03),
    ("cage", ["CagePendant"], (-3.8, 2.84, -4.19), 0.90, 56, 122, 0, -0.2),
    ("governor", ["ReturnGovernor"], (1, 1.13, 5.162), 2.10, 183, 161, -0.038, 0.018),
    ("papers", ["DispatchDesk"], (2.80, 1.0, 4.72), 0.817, 105, 58, -0.34, 0.183),
    ("call", ["ArchiveCall"], (7.15, 2.36, 4.4), 1.76, 33, 139, -0.226, 0.006),
    ("clock", ["DeptClock"], (5.5, 2.46, 4.86), 1.663, 77, 177, 0.008, -0.029),
]:
    clear()
    key(at, span)
    render(name, group, at, span, w, h, az, el, 0.48)
