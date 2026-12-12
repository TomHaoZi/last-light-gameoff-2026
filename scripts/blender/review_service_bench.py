"""Offline GLB assembly photographs; no gameplay, browser or network. Run through Blender wrapper."""
from pathlib import Path
from math import pi
import bpy
from mathutils import Vector as V, Matrix as M

root=Path(__file__).resolve().parents[2];assets=root/'dist/3d/assets';out=root/'docs/evidence/model-workshop';out.mkdir(parents=True,exist_ok=True)
axes=M.Rotation(pi/2,4,'X')

def imported(path):
    previous=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(path));return [o for o in set(bpy.data.objects)-previous if not o.parent]

def area(pos,aim,power,size,tint):
    bpy.ops.object.light_add(type='AREA',location=pos);obj=bpy.context.object;obj.rotation_euler=(V(aim)-obj.location).to_track_quat('-Z','Y').to_euler();obj.data.energy=power;obj.data.shape='DISK';obj.data.size=size;obj.data.color=tint

def setup():
    bpy.ops.wm.read_factory_settings(use_empty=True);scene=bpy.context.scene;scene.render.engine='CYCLES';scene.cycles.samples=12;scene.cycles.use_denoising=True;scene.cycles.device='CPU'
    world=bpy.data.worlds.new('Overcast studio');scene.world=world;world.use_nodes=True;b=world.node_tree.nodes.get('Background');b.inputs[0].default_value=(.46,.52,.56,1);b.inputs[1].default_value=.38
    scene.render.resolution_x=1050;scene.render.resolution_y=590;scene.render.resolution_percentage=100;scene.render.image_settings.file_format='JPEG';scene.render.image_settings.quality=91
    return scene

def render(scene,loc,aim,width,filename,fit=False):
    bpy.ops.object.camera_add(location=loc);camera=bpy.context.object;camera.data.type='ORTHO';camera.data.ortho_scale=width;camera.data.clip_start=.005;camera.rotation_euler=(V(aim)-camera.location).to_track_quat('-Z','Y').to_euler();scene.camera=camera
    if fit:
        bpy.context.view_layer.update();inv=camera.matrix_world.inverted();points=[];dg=bpy.context.evaluated_depsgraph_get()
        for obj in scene.objects:
            if obj.type!='MESH' or obj.name.startswith('Plane'):continue
            ob=obj.evaluated_get(dg);pos=ob.matrix_world
            points.extend(inv@p for v in ob.data.vertices if (p:=pos@v.co).y>-.185)
        l,b=[min(p[i] for p in points) for i in (0,1)];r,t=[max(p[i] for p in points) for i in (0,1)]
        camera.location+=camera.matrix_world.to_quaternion()@V(((l+r)/2,(b+t)/2,0));camera.data.ortho_scale=1.08*max(r-l,(t-b)*scene.render.resolution_x/scene.render.resolution_y)
    scene.render.filepath=str(out/filename);bpy.ops.render.render(write_still=True)

def floor(height):
    bpy.ops.mesh.primitive_plane_add(size=200,location=(0,0,height));m=bpy.data.materials.new('Studio charcoal');m.diffuse_color=(.055,.065,.072,1);bpy.context.object.data.materials.append(m)

scene=setup()
for i,(key,x,y,z,angle) in enumerate([('pressure',.225,1.185,.015,125*pi/180),('timeclock',.198,1.006,.102,0),('flow',.202,1.181,.022,-.48)]):
    xx=(i-1)*.94
    stand=imported(assets/'env'/('station-'+key+'-stand.glb'))[0];stand.location.x+=xx
    action=next(o for o in stand.children_recursive if o.name.startswith('Action_'));action.rotation_euler.y=-angle if i==2 else 0
    parts=imported(assets/'env'/('station-'+key+'-service.glb'));mech=next(o for o in parts if o.name.startswith('Mechanism'))
    if i==0:mech.rotation_euler.y=-angle
    for part in parts:part.location+=V((xx+x,-z,y))
area((-1.6,-2.5,4),(0,0,.72),340,3.0,(1,.88,.71));area((3.2,-1.0,2.8),(0,0,.8),165,2.4,(.77,.89,1));area((.3,1.8,2.9),(0,0,.7),220,2,(1,.93,.77));floor(-.001)
render(scene,(1.22,-5.2,2.30),(0,0,.73),3.18,'service-cabinets-blender.jpg')

scene=setup();pair=imported(assets/'janitor/janitor-service-pair.glb');right=next(o for o in pair if o.name=='WatchHandAssembly');left=next(o for o in pair if o.name=='FreeHandAssembly');right.location.x=-.012;left.location=V((.185,.102,-.004));left.rotation_euler.z+=.31
for o in right.children_recursive:
    if o.type=='MESH' and o.data.shape_keys:
        # Three instances have independent morph weights; isolate shared Blender data to match.
        o.data=o.data.copy();o.data.shape_keys.key_blocks['ToolGrip'].value=1
socket=axes @ M.Translation((.0154,-.0292,-.112)) @ M.Rotation(.04,4,'X') @ M.Rotation(-.35,4,'Y') @ M.Rotation(1.73,4,'Z') @ M.Scale(.89,4) @ M.Translation((0,.123,0)) @ axes.inverted()
for p in imported(assets/'env/roof-strike-wrench-service.glb'):
    p.matrix_world=right.matrix_world @ socket @ p.matrix_world
area((-.40,-.46,.72),(0,0,0),18,.53,(1,.88,.76));area((.65,.24,.47),(0,0,0),12,.50,(.73,.88,1));area((-.42,.53,.39),(0,0,0),12,.41,(1,.89,.70));floor(-.20)
render(scene,(-.11,-.79,.64),(0,0,0),.88,'service-grip-blender.jpg',fit=True)
