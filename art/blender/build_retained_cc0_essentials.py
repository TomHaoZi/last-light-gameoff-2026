"""Create an editable local library from the six retained CC0 runtime imports.
These are not upstream Blender masters and importing is not a new sculpt.
Isolate one named collection for editing/export; keep original asset coordinates.
"""
from pathlib import Path
import bpy, hashlib
root=Path(__file__).resolve().parents[2];bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
names=['compressor','dispatch-radio','fire-alarm','records-desk','records-lamp','roof-condenser'];scene=bpy.context.scene
for name in names:
    file=root/'dist/3d/assets/env'/(name+'.glb');prev=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(file));new=set(bpy.data.objects)-prev
    assert any(o.type=='MESH' for o in new),name
    col=bpy.data.collections.new('Edit · '+name);scene.collection.children.link(col);col['runtime_file']='assets/env/'+file.name;col['runtime_sha256']=hashlib.sha256(file.read_bytes()).hexdigest()
    for ob in new:
        for src in tuple(ob.users_collection):src.objects.unlink(ob)
        col.objects.link(ob)
    col.hide_viewport=(name!=names[0]);col.hide_render=col.hide_viewport
for im in bpy.data.images:
    if im.source=='FILE' and not im.packed_files: im.pack()
    if im.packed_files: im.filepath='//packed/'+bpy.path.clean_name(im.name)
scene['rights']='Poly Haven CC0 per assets/env/CREDITS.md; imports of retained delivery meshes, not upstream masters.'
scene['inspection']='Enable/isolate one Edit collection at a time. Geometry and transforms are not spread on a display grid.'
out=root/'art/blender/retained-cc0-essentials.blend';bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True);bpy.ops.wm.open_mainfile(filepath=str(out));assert all(any(ob.type=='MESH' for ob in bpy.data.collections['Edit · '+n].objects) for n in names);print('Reopened six editable CC0 collections; packed images:',sum(bool(im.packed_files) for im in bpy.data.images))
