"""Build a double-faced records-office door. X=hinge to latch, Z=up, dimensions in metres.

Use the project Blender launcher. The .blend keeps every joinery/hardware piece;
only the delivery copy is batched by mounting datum and finish. The three existing
photographs are packed in the editable file, but not duplicated in the GLB.
"""
from pathlib import Path
from math import cos, sin, pi
import bpy
import bmesh
from mathutils import Vector

ROOT = Path(__file__).resolve().parents[2]
W, MID = 1.36, .68
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
scene = bpy.context.scene
scene.unit_settings.system = 'METRIC'
parts = {}
anchors = {'Field': 0., 'Pintle': 0., 'Mortise': W, 'Index': MID}
collections = {}
for k in anchors:
    coll = bpy.data.collections.new(k)
    scene.collection.children.link(coll)
    collections[k] = coll

def material(name, color, metal, rough):
    mat = bpy.data.materials.new(name)
    mat.diffuse_color = (*color, 1)
    mat.use_nodes = True
    shader = mat.node_tree.nodes.get('Principled BSDF')
    for prop, value in [('Base Color', (*color, 1)), ('Metallic', metal), ('Roughness', rough)]:
        shader.inputs[prop].default_value = value
    return mat

wood = material('Registry_Veneer', (.31,.13,.064), .025, .84)
ebon = material('Ebonised_bead', (.065,.035,.020), .08, .45)
brass = material('Satin_old_brass', (.46,.277,.105), .78, .34)
steel = material('Gunmetal', (.10,.107,.103), .71, .48)
shadow = material('Oxidised_recess', (.025,.023,.019), .55, .65)
card = material('Buff_index_card', (.56,.475,.31), 0, .89)
# Three real maps describe the same source surface. Use a plain quarter-sawn
# patch between its photographed studs for the raised fields and mouldings.
nt = wood.node_tree
pbsdf = nt.nodes.get('Principled BSDF')
for key, channel in [('color','Base Color'),('rough','Roughness'),('normal','Normal')]:
    path = ROOT/'dist/3d/assets/surfaces'/f'door-wood-{key}.jpg'
    image = bpy.data.images.load(str(path))
    image.colorspace_settings.name = 'sRGB' if key == 'color' else 'Non-Color'
    image.pack()
    image.filepath = '//../../dist/3d/assets/surfaces/' + path.name
    tex = nt.nodes.new('ShaderNodeTexImage'); tex.image = image
    tex.location = (-600, {'color':330,'normal':0,'rough':-320}[key])
    socket = tex.outputs['Color']
    if key == 'normal':
        nm = nt.nodes.new('ShaderNodeNormalMap'); nm.inputs['Strength'].default_value = .9
        nm.location = (-290,0); nt.links.new(socket,nm.inputs['Color']); socket = nm.outputs['Normal']
    nt.links.new(socket,pbsdf.inputs[channel])

# All dimensions use (x, height, signed face depth); front faces +Z in glTF.
def obj(group, label, coords, faces, mat, grain=None, smooth=False):
    verts = [(x,-d,h) for x,h,d in coords]
    me = bpy.data.meshes.new(label); me.from_pydata(verts, [], faces); me.update()
    # Closed lofts may be described from either face. Keep their normals outward.
    bm = bmesh.new(); bm.from_mesh(me); bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]); bm.to_mesh(me); bm.free()
    if mat == wood:
        uv = me.uv_layers.new(name='Joinery grain')
        xs, hs, ds = zip(*coords)
        for p in me.polygons:
            for li in p.loop_indices:
                v = me.vertices[me.loops[li].vertex_index].co
                x,h,d = v.x,v.z,-v.y
                # Project edges independently (no collapsed normal-map UVs).
                if abs(p.normal.y) > .5: a,b=x,h; aa,bb=xs,hs
                elif abs(p.normal.x) > .5: a,b=d,h; aa,bb=ds,hs
                else: a,b=x,d; aa,bb=xs,ds
                u=(a-min(aa))/max(.0001,max(aa)-min(aa)); v=(b-min(bb))/max(.0001,max(bb)-min(bb))
                if grain == 'cross': u,v=v,u
                uv.data[li].uv=(.301+u*.062, .556+v*.163)
    for p in me.polygons: p.use_smooth = smooth and len(p.vertices)==4
    ob = bpy.data.objects.new(label, me); collections[group].objects.link(ob)
    me.materials.append(mat); parts.setdefault((group,mat.name),[]).append(ob)
    return ob

def octagon(x0,x1,z0,z1,c):
    c=min(c,(x1-x0)*.48,(z1-z0)*.48)
    return [(x0+c,z0),(x1-c,z0),(x1,z0+c),(x1,z1-c),(x1-c,z1),(x0+c,z1),(x0,z1-c),(x0,z0+c)]

def profile(group,label,outline,stations,side,mat,grain=None,open_center=False):
    # Sections measured as (inset, depth); creates actual mitres and coves.
    x0,x1,z0,z1,c = outline; loops=[]
    for inset,depth in stations:
        loops.append([(x,z,side*depth) for x,z in octagon(x0+inset,x1-inset,z0+inset,z1-inset,max(.00025,c-inset*.52))])
    n=8; faces=[]
    for a in range(len(loops) if open_center else len(loops)-1):
        b=(a+1)%len(loops)
        faces += [(a*n+i,a*n+(i+1)%n,b*n+(i+1)%n,b*n+i) for i in range(n)]
    if not open_center: faces += [tuple(reversed(range(n))),tuple(range((len(loops)-1)*n,len(loops)*n))]
    return obj(group,label,sum(loops,[]),faces,mat,grain)

def plate(g,name,box,start,end,s,m,bevel=.001,grain=None):
    return profile(g,name,box,[(0,start),(0,end-bevel),(bevel,end)],s,m,grain)

def rail(g,name,x0,x1,h0,h1,s,mat,top,grain=None):
    return plate(g,name,(x0,x1,h0,h1,.003),.020,top,s,mat,.002,grain)

core=profile('Field','Continuous lipped oak core',(0,W,.02,2.30,.003),[(.002,-.022),(0,-.020),(0,.020),(.002,.022)],1,wood)

def tube(g,name,stations,section,mat,n=16):
    # Sweep circular/oval sections along a plane curve, preserving round bends.
    pts=[Vector(p) for p in stations]; coords=[]
    axis=Vector(section)
    for i,p in enumerate(pts):
        tangent=(pts[min(i+1,len(pts)-1)]-pts[max(0,i-1)]).normalized()
        other=tangent.cross(axis).normalized()
        for j in range(n):
            t=2*pi*j/n; coords.append(p+axis*cos(t)+other*axis.length*sin(t))
    faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(pts)-1) for j in range(n)]
    return obj(g,name,coords,faces+[tuple(reversed(range(n))),tuple(range(len(coords)-n,len(coords)))],mat,smooth=True)

def turn(g,name,center,ax,levels,mat,n=16):
    # Turned part with circular shoulders; coordinates in the same x,h,d system.
    axis=Vector(ax); u=axis.cross(Vector((1,0,0)) if abs(axis.x)<.5 else Vector((0,1,0))).normalized(); v=axis.cross(u)
    coords=[Vector(center)+axis*length+radius*(u*cos(2*pi*j/n)+v*sin(2*pi*j/n)) for length,radius in levels for j in range(n)]
    faces=[(i*n+j,i*n+(j+1)%n,(i+1)*n+(j+1)%n,(i+1)*n+j) for i in range(len(levels)-1) for j in range(n)]
    return obj(g,name,coords,faces+[tuple(reversed(range(n))),tuple(range(len(coords)-n,len(coords)))],mat,smooth=True)

def screw(g,label,x,h,depth,s,r=.0045):
    turn(g,label+' head',(x,h,s*depth),(0,0,s),[(0,r),(.0012,r),(.0018,r*.87)],brass,12)
    plate(g,label+' slot',(x-r*.70,x+r*.70,h-r*.14,h+r*.14,.0003),depth+.00178,depth+.00192,s,shadow,.00005)

for s,face in [(1,'Hall'),(-1,'Room')]:
    g='Field'
    rail(g,face+' hinge stile',.002,.105,.023,2.297,s,wood,.037)
    rail(g,face+' lock stile',W-.125,W-.002,.023,2.297,s,wood,.037)
    for name,z0,z1 in [('top',2.13,2.297),('index',1.44,1.61),('lock',.82,.94),('shoe',.023,.26)]:
        rail(g,face+' '+name+' cross rail',.105,W-.125,z0,z1,s,wood,.036,'cross')
    # Paired upper lights, long middle and ankle field, with stepped ogee glazing beads.
    rail(g,face+' centre muntin',.655,.690,1.61,2.13,s,wood,.035)
    for name,x0,x1,z0,z1 in [('upper left',.105,.655,1.61,2.13),('upper right',.690,W-.125,1.61,2.13),('upper file',.105,W-.125,.94,1.44),('lower file',.105,W-.125,.26,.82)]:
        rim=(x0,x1,z0,z1,.044)
        profile(g,face+' '+name+' cockbead',rim,[(0,.021),(0,.033),(.005,.039),(.009,.040),(.014,.036),(.018,.030),(.026,.027),(.026,.021)],s,ebon,open_center=True)
        profile(g,face+' '+name+' raised field',rim,[(.024,.0218),(.025,.028),(.046,.031),(.065,.039),(.07,.0395)],s,wood)
    plate(g,face+' folded kick guard',(.075,W-.075,.052,.205,.018),.036,.041,s,steel,.002)
    for x in [.092,W-.092]:
        for h in [.07,.186]: screw(g,face+' guard rivet',x,h,.041,s)
    # File-card receiver: two folded lips, dark bed, buff insert and stamped bars.
    g='Index'; c=MID
    plate(g,face+' label bed',(c-.111,c+.111,1.463,1.584,.014),.036, .045,s,shadow,.002)
    profile(g,face+' brass label rim',(c-.111,c+.111,1.463,1.584,.014),[(0,.041),(.002,.049),(.009,.051),(.013,.046),(.013,.042)],s,brass,open_center=True)
    plate(g,face+' replaceable index card',(c-.096,c+.096,1.478,1.569,.004),.044,.0465,s,card,.0005)
    for j,w in enumerate([.077,.110,.048]):
        h=1.542-.012*j
        plate(g,face+' ruled archive stamp',(c-.067,c-.067+w,h,h+.002,.0005),.0465,.047,s,ebon,.0002)
    # Long stepped backplate, spindle rose, bent return-to-door lever and keyway.
    g='Mortise'; x=W-.072
    plate(g,face+' bevelled lock escutcheon',(x-.033,x+.033,.935,1.196,.013),.037,.046,s,brass,.003)
    plate(g,face+' recessed escutcheon well',(x-.026,x+.026,.951,1.179,.010),.045,.047,s,steel,.001)
    for h in [.949,1.181]: screw(g,face+' lock screw',x,h,.046,s)
    turn(g,face+' stepped lever rose',(x,1.111,s*.047),(0,0,s),[(0,.024),(.004,.024),(.007,.020),(.009,.017),(.014,.016)],brass,24)
    trace=[(x,1.111,s*.060),(x,1.111,s*.079),(x-.004,1.111,s*.088),(x-.013,1.111,s*.094),(x-.029,1.111,s*.096),(x-.098,1.111,s*.095),(x-.115,1.111,s*.093),(x-.123,1.111,s*.087),(x-.126,1.111,s*.078)]
    tube(g,face+' swan return lever',trace,(0,.010,0),brass)
    turn(g,face+' cylinder rim',(x,1.007,s*.047),(0,0,s),[(0,.015),(.002,.015),(.004,.012)],brass,20)
    plate(g,face+' ward slot',(x-.002,x+.002,1.000,1.014,.001),.051,.0516,s,shadow,.0002)

for i,h in enumerate([.32,1.16,2.04]):
    g='Pintle'; prefix=f'Hinge {i+1} '
    plate(g,prefix+'set leaf',(.004,.071,h-.072,h+.072,.007),.036,.041,-1,steel,.0015)
    for dz in [-.047,0,.047]: screw(g,prefix+'countersink',.052,h+dz,.041,-1)
    # Datum exactly on swing axis; cap diameter never stretches with wide doors.
    for j in range(3):
        turn(g,prefix+f'rolled knuckle {j+1}',(0,h-.071+j*.048,0),(0,1,0),[(0,.011),(.002,.014),(.043,.014),(.046,.012)],steel,16)
    turn(g,prefix+'pintle',(0,h-.077,0),(0,1,0),[(0,.010),(.002,.015),(.007,.015),(.010,.008),(.148,.008),(.150,.016),(.154,.015),(.157,.010)],brass,20)
    # Wrapped hinge web physically meets the barrel and rear hinge leaf.
    obj(g,prefix+'folded web',[(x,z,d) for z in (h-.068,h+.068) for x,d in ((0,-.006),(.011,-.004),(.023,-.039),(.012,-.040))],[(0,1,2,3),(4,5,6,7),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],steel)

# Mortised latch plate and ramped tongue read in profile when the leaf swings.
g='Mortise'
def edge_block(name,outline,x0,x1,mat):
    loop=octagon(*outline); verts=[(x,h,d) for x in (x0,x1) for d,h in loop]; n=len(loop)
    return obj(g,name,verts,[tuple(reversed(range(n))),tuple(range(n,n*2))]+[(i,(i+1)%n,n+(i+1)%n,n+i) for i in range(n)],mat)
edge_block('Edge faceplate',(-.020,.020,.941,1.173,.006),W-.0005,W+.0015,steel)
obj(g,'Bevelled latch tongue',[(x,h,d) for h in (1.079,1.112) for x,d in ((W+.001,-.009),(W+.013,-.009),(W+.013,-.005),(W+.002,.010))],[(0,1,2,3),(4,5,6,7),(0,4,5,1),(1,5,6,2),(2,6,7,3),(3,7,4,0)],brass)

# Friendly initial perspective and source organization; no cameras or lights exported.
from mathutils import Euler
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active; space.region_3d.view_rotation=Euler((1.48,0,-.27)).to_quaternion()
            space.region_3d.view_distance=3.85; space.region_3d.view_location=(MID,0,1.16)
            space.shading.color_type='MATERIAL'; space.overlay.show_floor=False
source=ROOT/'art/blender/registry-double-face.blend'
bpy.ops.wm.save_as_mainfile(filepath=str(source),compress=True)
# Replace only the in-memory delivery copy. Source includes complete PBR nodes.
for link in list(nt.links):
    if link.to_node==pbsdf and link.to_socket.name in ('Base Color','Normal','Roughness'):
        nt.links.remove(link)
# Keep the fallback walnut colour when the standalone GLB is viewed outside
# the game; its in-game veneer replaces this swatch with the original maps.
for (g,mat),items in parts.items():
    bpy.ops.object.select_all(action='DESELECT')
    for ob in items: ob.select_set(True)
    active=items[0]; bpy.context.view_layer.objects.active=active
    if len(items)>1: bpy.ops.object.join()
    active.name=f'{g}_{mat}'; active.data.name=active.name
    active['doorDatum']=g
    # Hardware vertices become local to the mounting line, not the hinge.
    for vertex in active.data.vertices: vertex.co.x -= anchors[g]
    active.location.x=anchors[g]
path=ROOT/'dist/3d/assets/env/registry-double-face.glb'
bpy.ops.export_scene.gltf(filepath=str(path),export_format='GLB',export_extras=True,export_yup=True,export_cameras=False,export_lights=False,export_animations=False)
print(f'Door source: {source}; packed mesh asset: {path} ({path.stat().st_size} bytes)')
