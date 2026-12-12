"""Original sectional wall and floor profiles. Unit envelopes fit existing instances.
Viewed in Blender by isolating named objects. UVs project in unit tile coordinates;
the game retains its own floor-specific photographic materials and per-instance tint.
"""
import bpy, bmesh
from pathlib import Path
root=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True); bpy.context.preferences.filepaths.save_version=0

def section(name, pieces):
    verts=[]; faces=[]
    for cx,cy,stations in pieces:
        start=len(verts)
        for z,w,d,ch in stations:
            poly=[(-w+ch,-d),(w-ch,-d),(w,-d+ch),(w,d-ch),(w-ch,d),(-w+ch,d),(-w,d-ch),(-w,-d+ch)]
            verts.extend((cx+x,cy+y,z) for x,y in poly)
        faces.append(tuple(start+i for i in reversed(range(8))))
        for k in range(len(stations)-1):
            for j in range(8):
                a=start+8*k;h=(j+1)%8;faces.append((a+j,a+h,a+h+8,a+j+8))
        faces.append(tuple(start+8*(len(stations)-1)+i for i in range(8)))
    me=bpy.data.meshes.new(name);me.from_pydata(verts,[],faces);me.update();uv=me.uv_layers.new(name='Continuous tile projection')
    for f in me.polygons:
        nx,ny,nz=f.normal;side=max(range(3),key=lambda i:abs(f.normal[i]));
        for li in f.loop_indices:
            x,y,z=me.vertices[me.loops[li].vertex_index].co
            uv.data[li].uv=(x+.5,y+.5) if side==2 else ((y+.5 if nx>0 else .5-y),z+.5) if side==0 else ((.5-x if ny>0 else x+.5),z+.5)
    ob=bpy.data.objects.new(name,me);bpy.context.scene.collection.objects.link(ob)

def floor(name,panels,joint):
    # A continuous substrate below the joints prevents light leaks from lower levels.
    pieces=[(0,0,[(-.5,.499,.499,.002),(-.48,.5,.5,.001),(.46,.5,.5,.001)])]
    for x,y,w,d in panels:
        pieces.append((x,y,[(.46,w-joint,d-joint,.001),(.487,w-joint,d-joint,.001),(.5,w-joint-.0014,d-joint-.0014,.002)]))
    section(name,pieces)
floor('BoilerPaving',[(-.25,-.25,.25,.25),(.25,-.25,.25,.25),(0,.25,.50,.25)],.0012)
floor('ArchiveTile',[(x,y,.25,.25) for x in (-.25,.25) for y in (-.25,.25)],.0006)
floor('RoofDeck',[(0,0,.50,.50)],.003)
for name,course in [('CastWall',True),('PlasterWall',False),('ParapetWall',True)]:
    rings=[(-.5,.499,.499,.002),(-.496,.5,.5,.0025)]
    if course:
        rings.extend([(h,w,w,.0025) for h,w in [(-.18,.5),(-.179,.4984),(-.176,.4984),(-.175,.5)]])
    rings.extend([(.494,.5,.5,.0025),(.5,.497,.497,.003)]);section(name,[(0,0,rings)])
bpy.ops.wm.save_as_mainfile(filepath=str(root/'art/blender/floor-wall-profiles.blend'),compress=True)
bpy.ops.export_scene.gltf(filepath=str(root/'dist/3d/assets/env/floor-wall-profiles.glb'),export_format='GLB',export_yup=True,export_animations=False)
