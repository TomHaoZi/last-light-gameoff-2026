"""Refine the project's own CC0-derived nurse; no extracted game assets.
Run with Blender 4.5 LTS, from the project (never from a downloaded directory).
Keeps the previous editable model and GLB intact. Outputs a new detailed model.
"""
import bpy
import math
import json
from pathlib import Path
from collections import defaultdict
from mathutils import Vector
from mathutils.bvhtree import BVHTree
import bmesh
import numpy as np

ROOT = Path(__file__).resolve().parents[2]
SOURCE = ROOT / 'art/blender/archive-nurse.blend'
EDITABLE = ROOT / 'art/blender/archive-nurse-detailed.blend'
OUTPUT = ROOT / 'dist/3d/assets/creature/archive-nurse-detailed.glb'
bpy.ops.wm.open_mainfile(filepath=str(SOURCE))
rig = bpy.data.objects['Mourning Clerk']
rig['nurseProfile'] = 'ward-nurse-detailed-20261208'
rig['provenance'] = 'LAST LIGHT original nurse redesign, MakeHuman CC0 foundation; not a Konami asset'
rig.data.pose_position = 'REST'
original_meshes = [o for o in rig.children if o.type == 'MESH']
original_vertices = sum(len(o.data.vertices) for o in original_meshes)

# Subdivision carries the existing skin weights and UVs. It improves the real
# silhouette of fingers, knees, fitted sleeves, skirt and wrapped head, rather
# than tessellating a screen-space effect. Fine seam objects stay individually
# editable and are not repeatedly subdivided.
for obj in original_meshes:
    relevant = (obj.name in ['Continuous face and body', 'Ward uniform | shaped skirt and bodice',
                            'Continuous under-wrap head sculpt', 'Archive shoes']
                or obj.name.startswith('Tailored sleeve') or obj.name.startswith('Overlap '))
    if not relevant:
        continue
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    sub = obj.modifiers.new('Sculpt-ready anatomical and cloth curvature', 'SUBSURF')
    sub.subdivision_type = 'CATMULL_CLARK'
    sub.levels = sub.render_levels = 1
    bpy.ops.object.modifier_apply(modifier=sub.name)
    if obj.name != 'Continuous face and body' and obj.name != 'Archive shoes':
        solid = obj.modifiers.new('Real textile edge thickness', 'SOLIDIFY')
        solid.thickness = .0014 if 'Overlap' in obj.name else .0022
        solid.offset = 0
        # The head has an explicit inner sculpt, but thin sheets still need
        # actual turned edges. Runtime joins below keep the editable pieces.
        bpy.ops.object.modifier_apply(modifier=solid.name)
    for face in obj.data.polygons:
        face.use_smooth = True

# A single continuous field deforms ALL wrap layers, seams and the underlying
# head together. This leaves no disconnected bands or floating stitches.
def head_sculpt(p):
    x, y, z = p
    if z < 1.565:
        return p
    envelope = min(1, max(0, (z - 1.565) / .055))
    front = math.exp(-((y + .095) / .10) ** 2)
    left_fold = math.exp(-((x + .063) / .046) ** 2 - ((z - 1.716) / .048) ** 2)
    right_fold = math.exp(-((x - .064) / .036) ** 2 - ((z - 1.666) / .041) ** 2)
    crease = math.sin(z * 61 + x * 17) * .0015 * front
    return Vector((x + envelope * (.0055 * math.sin((z - 1.59) * 16) + .004 * right_fold),
                   y - envelope * (.013 * left_fold - .006 * right_fold + crease),
                   z + envelope * (.004 * left_fold - .003 * right_fold)))

for obj in original_meshes:
    is_head = (obj.name.startswith(('Overlap ', 'Bandage ', 'Crown ', 'Cap ', 'Faded ward', 'Continuous under-wrap')))
    if is_head:
        for v in obj.data.vertices:
            v.co = head_sculpt(v.co)
    if obj.name == 'Ward uniform | shaped skirt and bodice':
        for v in obj.data.vertices:
            x, y, z = v.co
            waist = math.exp(-((z - 1.02) / .14) ** 2)
            hem = math.exp(-((z - .64) / .075) ** 2)
            fold = .0031 * math.sin(x * 51 + z * 19) * waist + .0042 * math.sin(x * 39 + 1.7) * hem
            v.co.y += fold * (1 if y >= 0 else -1)
            v.co.z += .0026 * math.sin(x * 31 + y * 9) * hem
    # Subdivision shrinks fitted shells. Restore physical ease after smoothing
    # so sleeve crowns and the fitted bodice cannot expose jagged skin patches.
    if obj.name.startswith('Tailored sleeve') or obj.name == 'Ward uniform | shaped skirt and bodice':
        normals = [v.normal.copy() for v in obj.data.vertices]
        for vertex, normal in zip(obj.data.vertices, normals):
            vertex.co += normal * (.0055 if obj.name.startswith('Tailored sleeve') else .0035)
    obj.data.update()

# Remove only the concealed skin immediately under the weighted garment.
# Hidden-body removal is stable through bending (the same skeleton owns both),
# unlike pushing the whole exposed body inward. Hands, neck and legs stay intact.
cloth_objects = [o for o in original_meshes if o.name.startswith('Tailored sleeve') or o.name == 'Ward uniform | shaped skirt and bodice']
cloth_vertices, cloth_faces = [], []
for obj in cloth_objects:
    base = len(cloth_vertices)
    cloth_vertices.extend(v.co.copy() for v in obj.data.vertices)
    cloth_faces.extend(tuple(base+i for i in p.vertices) for p in obj.data.polygons)
cloth_surface = BVHTree.FromPolygons(cloth_vertices, cloth_faces)
body = bpy.data.objects['Continuous face and body']
mesh = bmesh.new()
mesh.from_mesh(body.data)
hidden = []
for face in mesh.faces:
    centre = face.calc_center_median()
    if not .65 < centre.z < 1.51:
        continue
    nearest, normal, _, distance = cloth_surface.find_nearest(centre)
    if nearest is not None and distance < .022 and (centre-nearest).dot(normal) < .003:
        hidden.append(face)
bmesh.ops.delete(mesh, geom=hidden, context='FACES')
mesh.to_mesh(body.data)
mesh.free()
print('Concealed garment skin faces removed:', len(hidden), flush=True)

# Cloth-specific micro-roughness. Existing photograph-derived skin and source
# fabric charts remain; normals are not painted into the albedo or emissive.
def packed_image(name, pixels, color_space='Non-Color'):
    height, width = pixels.shape[:2]
    image = bpy.data.images.new(name, width, height, alpha=False)
    image.colorspace_settings.name = color_space
    rgba = np.dstack((np.clip(pixels, 0, 1), np.ones((height, width), dtype='float32')))
    image.pixels.foreach_set(rgba.astype('float32').ravel())
    image.pack()
    return image

size = 1024
y, x = np.mgrid[0:size, 0:size].astype('float32') / size
rng = np.random.default_rng(51208)
weave = .012 * np.sin(x * 2450) * np.cos(y * 2040)
wear = .045 * np.sin(x * 41 + y * 18) * np.cos(y * 29)
rough = np.clip(.79 + weave + wear + rng.normal(0, .005, (size, size)), .61, .94)
rough_map = packed_image('Ward twill | varied dry roughness', np.repeat(rough[:, :, None], 3, axis=2))
for material in bpy.data.materials:
    if not material.use_nodes:
        continue
    node = material.node_tree.nodes.get('Principled BSDF')
    if not node:
        continue
    if 'Uniform dye' in material.name or 'cap twill' in material.name:
        tex = material.node_tree.nodes.new('ShaderNodeTexImage')
        tex.image = rough_map
        material.node_tree.links.new(tex.outputs['Color'], node.inputs['Roughness'])
        node.inputs['Specular IOR Level'].default_value = .27
    if 'wrap' in material.name.lower() or 'gauze' in material.name.lower():
        node.inputs['Roughness'].default_value = .88
        node.inputs['Specular IOR Level'].default_value = .22
    if 'Mineral skin' == material.name:
        node.inputs['Roughness'].default_value = .64
        node.inputs['Specular IOR Level'].default_value = .32
        # glTF already multiplies exported COLOR_0. Avoid double-applying the
        # Blender-only vertex-pigment preview node used by the old sculpt file.
        source = next((n for n in material.node_tree.nodes if n.type == 'TEX_IMAGE' and n.image and
                       n.image.colorspace_settings.name == 'sRGB'), None)
        if source:
            material.node_tree.links.new(source.outputs['Color'], node.inputs['Base Color'])

# Small free cloth ends are real weighted ribbons, not transparent planes over
# the head. They attach to the same head bone and remain bounded during motion.
cloth = bpy.data.materials.get('Aged layered face wraps')
seam = bpy.data.materials.get('Undyed gauze selvage')

def ribbon(name, start, length, width, twist, material):
    vertices, faces, uvs = [], [], []
    for i in range(17):
        t = i / 16
        centre = Vector(start) + Vector((.008 * math.sin(t * 4.5), -.012 * t + .006 * math.sin(t * 5), -length * t))
        for side in [-1, 1]:
            roll = twist * t
            vertices.append(centre + Vector((side * width * .5 * math.cos(roll), side * width * .5 * math.sin(roll), 0)))
            uvs.append(((side + 1) / 2, t))
        if i:
            a = 2 * i
            faces.append((a - 2, a - 1, a + 1, a))
    mesh = bpy.data.meshes.new(name)
    mesh.from_pydata(vertices, [], faces)
    mesh.update()
    obj = bpy.data.objects.new(name, mesh)
    bpy.context.collection.objects.link(obj)
    obj.parent = rig
    obj.data.materials.append(material)
    group = obj.vertex_groups.new(name='head')
    group.add(list(range(len(vertices))), 1, 'REPLACE')
    layer = mesh.uv_layers.new(name='UVMap')
    for face in mesh.polygons:
        face.use_smooth = True
        for loop, vertex in zip(face.loop_indices, face.vertices):
            layer.data[loop].uv = uvs[vertex]
    arm = obj.modifiers.new('Shared nurse skeleton', 'ARMATURE')
    arm.object = rig
    solid = obj.modifiers.new('Frayed cloth thickness', 'SOLIDIFY')
    solid.thickness = .0009
    bpy.context.view_layer.objects.active = obj
    bpy.ops.object.modifier_apply(modifier=solid.name)
    return obj

for i, values in enumerate([
    ((-.099, -.106, 1.667), .060, .012, 1.3),
    ((.112, -.075, 1.704), .048, .009, -.8),
    ((-.083, -.118, 1.632), .035, .006, .6),
]):
    ribbon('Weighted loose wrap end %02d' % i, *values, cloth if i != 2 else seam)

rig.data.pose_position = 'POSE'
rig.show_in_front = False
bpy.context.scene['asset_identity'] = 'Original detailed ward nurse; Silent Hill nurse visual reference, not an official asset'
bpy.ops.file.pack_all()
bpy.context.preferences.filepaths.save_version = 0
bpy.ops.wm.save_as_mainfile(filepath=str(EDITABLE), compress=True)

# Join by finish only for the runtime export. The saved .blend retains all
# seams, wraps, folds and individual parts with their weight groups editable.
for obj in list(rig.children):
    if obj.type != 'MESH':
        continue
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    if len(obj.data.materials) > 1:
        bpy.ops.mesh.separate(type='MATERIAL')

groups = defaultdict(list)
for obj in list(rig.children):
    if obj.type == 'MESH' and len(obj.data.materials) == 1:
        groups[obj.data.materials[0]].append(obj)
for material, objects in groups.items():
    bpy.ops.object.select_all(action='DESELECT')
    for obj in objects:
        if obj.data.uv_layers.active:
            obj.data.uv_layers.active.name = 'UVMap'
        obj.select_set(True)
    bpy.context.view_layer.objects.active = objects[0]
    if len(objects) > 1:
        bpy.ops.object.join()
    bpy.context.object.name = 'Detailed nurse | ' + material.name

bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for obj in rig.children:
    if obj.type == 'MESH':
        obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format='GLB', use_selection=True,
                         export_yup=True, export_animations=False, export_extras=True,
                         export_copyright='LAST LIGHT original ward nurse; MakeHuman foundation CC0; no Konami assets',
                         export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
meshes = [o for o in rig.children if o.type == 'MESH']
# Export a lower-distance skin with identical materials and bone order. It
# retains the same authored silhouette; close encounters always use full detail.
# Both levels live in one GLB, so maps and the source download are shared.
for obj in meshes:
    obj['nurseLod'] = 0
for original in list(meshes):
    obj = original.copy()
    obj.data = original.data.copy()
    bpy.context.collection.objects.link(obj)
    obj.parent = rig
    obj.name = 'Nurse distance skin | ' + original.name
    obj['nurseLod'] = 1
    bpy.ops.object.select_all(action='DESELECT')
    obj.select_set(True)
    bpy.context.view_layer.objects.active = obj
    decimate = obj.modifiers.new('Screen-space distance detail', 'DECIMATE')
    decimate.ratio = .24
    decimate.use_collapse_triangulate = True
    bpy.ops.object.modifier_apply(modifier=decimate.name)
bpy.ops.object.select_all(action='DESELECT')
rig.select_set(True)
for obj in rig.children:
    if obj.type == 'MESH': obj.select_set(True)
bpy.context.view_layer.objects.active = rig
bpy.ops.export_scene.gltf(filepath=str(OUTPUT), export_format='GLB', use_selection=True,
                         export_yup=True, export_animations=False, export_extras=True,
                         export_copyright='LAST LIGHT original ward nurse; MakeHuman foundation CC0; no Konami assets',
                         export_vertex_color='ACTIVE', export_cameras=False, export_lights=False)
print('NURSE_REFINEMENT', json.dumps({'sourceVertices': original_vertices,
      'exportVerticesBeforeUVSplits': sum(len(o.data.vertices) for o in meshes),
      'runtimeMeshes': len(meshes), 'bones': len(rig.data.bones),
      'source': EDITABLE.name, 'output': OUTPUT.name, 'bytes': OUTPUT.stat().st_size}))
