"""Original LAST LIGHT lift workshop. Blender 4.5; dimensions are metres in portal-local game coordinates (x,y up,z into cab).
Save the unmerged shop assembly before batching rigid metalwork by material for WebGL. No external textures.
"""
from pathlib import Path
from math import sin, cos, pi
import bpy, bmesh
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
scene=bpy.context.scene
scene.unit_settings.system='METRIC'
materials={}
def mat(name,rgb,metal,rough):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    s=m.node_tree.nodes.get('Principled BSDF'); s.inputs['Base Color'].default_value=(*rgb,1); s.inputs['Metallic'].default_value=metal; s.inputs['Roughness'].default_value=rough
    materials[name]=m;return m
steel=mat('Bead-blasted stainless',(.26,.29,.29),.64,.42); enamel=mat('Warm grey baked enamel',(.31,.27,.20),.25,.48); iron=mat('Parkerized dark frame',(.062,.071,.069),.45,.54); brass=mat('Satin bronze',(.44,.27,.115),.70,.35); rubber=mat('Graphite tread and seals',(.035,.038,.035),.02,.78); zinc=mat('Galvanized zinc',(.41,.43,.39),.64,.39)

def family(name):
    g=bpy.data.objects.new(name,None);scene.collection.objects.link(g);return g

def mesh(name,verts,faces,m,r=0):
    me=bpy.data.meshes.new(name); me.from_pydata([(x,-z,y) for x,y,z in verts],[],faces);me.materials.append(m)
    bm=bmesh.new();bm.from_mesh(me);bmesh.ops.recalc_face_normals(bm,faces=list(bm.faces))
    if r: bmesh.ops.bevel(bm,geom=list(bm.edges),offset=r,segments=3,affect='EDGES',clamp_overlap=True)
    bm.to_mesh(me);bm.free();me.update();ob=bpy.data.objects.new(name,me);scene.collection.objects.link(ob);ob.parent=group;return ob

def box(name,c,d,m,r=.003):
    x,y,z=c;w,h,t=[q/2 for q in d]
    return mesh(name,[(x+i*w,y+j*h,z+k*t) for k in (-1,1) for j in (-1,1) for i in (-1,1)],[(0,1,3,2),(4,5,7,6),(0,4,5,1),(1,5,7,3),(3,7,6,2),(2,6,4,0)],m,r)

def tube(name,points,r,m,n=16):
    points=list(map(Vector,points));t0=(points[1]-points[0]).normalized();hint=Vector((0,1,0)) if abs(t0.y)<.8 else Vector((0,0,1));u=t0.cross(hint).normalized();verts=[];faces=[]
    for i,p in enumerate(points):
        before=(p-points[i-1]).normalized() if i else t0
        after=(points[i+1]-p).normalized() if i<len(points)-1 else before
        t=(before+after).normalized();u=(u-t*u.dot(t)).normalized();v=t.cross(u)
        verts.extend(tuple(p+r*(u*cos(2*pi*j/n)+v*sin(2*pi*j/n))) for j in range(n))
        if i: faces.extend(((i-1)*n+j,(i-1)*n+(j+1)%n,i*n+(j+1)%n,i*n+j) for j in range(n))
    faces.extend([tuple(range(n)),tuple(range((len(points)-1)*n,len(points)*n))]);return mesh(name,verts,faces,m)

def ringrect(x,y,w,h,r):
    return [(x+i*(w/2-r)+r*cos((k+j/5)*pi/2),y+l*(h/2-r)+r*sin((k+j/5)*pi/2)) for k,(i,l) in enumerate(((1,1),(-1,1),(-1,-1),(1,-1))) for j in range(6)]

def rim(name,outer,inner,z,depth,m):
    n=len(outer); vs=[(x,y,z+s*depth/2) for s in (-1,1) for loop in (outer,inner) for x,y in loop];fs=[]
    for a,b in [(0,n),(n,n*3),(n*3,n*2),(n*2,0)]:
        for j in range(n):h=(j+1)%n;fs.append((a+j,a+h,b+h,b+j))
    return mesh(name,vs,fs,m)

group=family('CabBody')
box('Folded floor pan',(0,-.043,.98),(1.84,.082,1.96),iron,.012);box('Bonded ribbed rubber insert',(0,-.001,1.01),(1.67,.014,1.76),rubber,.006)
for i in range(27):box('Fluted mat land',(-.78+i*.06,.008,1.01),(.018,.006,1.70),rubber,.002)
box('Ceiling tray',(0,2.58,.98),(1.84,.10,1.96),enamel,.016);box('Rear backing',(0,1.28,1.92),(1.84,2.56,.08),iron)
for j in (-1,0,1):
    box('Rear removable panel',(j*.56,1.37,1.887),(.552,2.30,.033),enamel,.012);box('Rear scuff plate',(j*.56,.19,1.861),(.548,.34,.019),steel,.006)
for side in (-1,1):
    box('Side backing',(side*.90,1.28,.98),(.08,2.56,1.94),iron)
    for j in range(4):
        p=.30+j*.45;box('Side panel folded edge',(side*.856,1.38,p),(.033,2.29,.44),enamel,.009);box('Brushed shoe plate',(side*.836,.19,p),(.015,.34,.436),steel,.004)
        for yy in (.07,.30): tube('Captive stud',[(side*.828,yy,p-.16),(side*.825,yy,p-.16)],.009,zinc,8)
    # A continuous swept return with wall flanges, not overlapping floating rail segments.
    tube('Returned side grab rail',[(side*x,.96,z) for x,z in [(.84,.38),(.808,.38),(.785,.391),(.774,.416),(.774,1.63),(.785,1.655),(.808,1.666),(.84,1.666)]],.023,brass,20)
    for z in (.38,1.666):tube('Escutcheon side',[(side*.841,.96,z),(side*.829,.96,z)],.041,steel,22)
    box('Front return jamb',(side*.824,1.22,.061),(.144,2.44,.126),iron,.010)
    tube('Front jamb reveal',[(side*.757,.02,.117),(side*.757,2.33,.117)],.013,steel)
for x in (-.64,.64):tube('Rear support flange',[(x,.96,1.872),(x,.96,1.85)],.046,steel,24)
tube('Rear return handrail',[(x,.96,z) for x,z in [(-.64,1.866),(-.64,1.817),(-.623,1.793),(-.60,1.785),(.60,1.785),(.623,1.793),(.64,1.817),(.64,1.866)]],.024,brass,24)
box('Indicator transom',(0,2.445,.065),(1.82,.25,.126),iron,.012);box('Recessed display bezel',(0,2.393,.121),(.795,.249,.021),brass,.009)
box('Ceiling diffuser collar',(0,2.514,1.02),(1.02,.054,.36),steel,.021)
for j in range(9):box('Return air folded louvre',(-.28+j*.07,2.511,1.61),(.032,.029,.31),iron,.008)
box('Lowered button station housing',(-.836,1.22,.40),(.066,.64,.27),iron,.018);box('Removable faceplate',(-.807,1.22,.40),(.012,.592,.239),brass,.006)
for i in range(5):
    y=1.40-i*.085;tube('Button bushing',[(-.802,y,.42),(-.793,y,.42)],.029,iron,24)
for y in (.955,1.48):
    for z in (.307,.492):tube('Faceplate fixing',[(-.801,y,z),(-.798,y,z)],.0065,zinc,8)
box('Intercom case',(-.55,1.36,1.84),(.222,.335,.072),iron,.016)
for j in range(8):box('Intercom louvre',(-.55,1.49-.013*j,1.797),(.14,.006,.012),steel,.002)
tube('Emergency call cap',[(-.55,1.27,1.804),(-.55,1.27,1.785)],.025,brass,24)
for z in (.012,.042,.072):box('Door sill guide',(0,.008,z),(1.57,.014,.012),zinc,.003)
# Apertures go continuously through the pressings, including both reverse faces.
for name,w,h,landing in [('CabLeaf',.76,2.34,False),('LandingLeaf',.775,2.38,True)]:
    group=family(name);cy=1.18 if not landing else 1.22;cx=.196
    outer=ringrect(0,cy,w,h,.012);hole=ringrect(cx,1.58,.127,.422,.025)
    rim('One-piece pierced pressing',outer,hole,0,.055 if not landing else .072,steel)
    for sign in (-1,1):
        z=sign*(.031 if not landing else .04);rim('Pressed vision bezel',ringrect(cx,1.58,.164,.459,.034),hole,z,.009,brass);rim('Recessed rubber channel',hole,ringrect(cx,1.58,.110,.404,.023),z,.012,rubber)
        box('Lower scuff panel',(0,.263,z),(w-.065,.40,.010),iron,.004)
        for x in (-w*.395,w*.395):
            for y in (.09,.432):tube('Scuff plate fixing',[(x,y,z),(x,y,z+sign*.008)],.007,zinc,8)
    for x in (-.032,0,.032):tube('Vision port screen vertical',[(cx+x,1.38,0),(cx+x,1.78,0)],.0018,iron,8)
    for j in range(8):tube('Vision port screen horizontal',[(cx-.054,1.405+j*.05,-.002),(cx+.054,1.405+j*.05,-.002)],.0018,iron,8)
    box('Compressible meeting stile',(w/2-.009,cy,0),(.019,h-.020,.066),rubber,.006)
group=family('LandingFrame')
for side in (-1,1):
    box('Wrapped jamb channel',(side*.91,1.24,0),(.194,2.48,.277),iron,.011);box('Brushed reveal',(side*.902,1.25,-.141),(.15,2.40,.03),steel,.010);box('Edge bead',(side*.818,1.24,-.157),(.020,2.43,.025),brass,.006)
    for y in (.16,.82,1.67,2.31):tube('Countersunk jamb fixing',[(side*.903,y,-.156),(side*.903,y,-.161)],.008,zinc,12)
box('Landing header',(0,2.52,0),(2.02,.24,.34),iron,.010);box('Indicator architrave',(0,2.507,-.165),(1.89,.193,.068),steel,.012)
box('Landing sill',(0,.029,-.03),(1.86,.058,.32),iron,.006)
for z in (-.163,-.124,-.083,-.042,.0,.041):box('Landing sill runner',(0,.063,z),(1.65,.011,.013),brass,.003)
box('Call station shell',(-1.06,1.18,-.15),(.16,.34,.066),iron,.015);box('Call station face',(-1.06,1.18,-.187),(.133,.303,.015),brass,.007)
for y in (1.23,1.13):tube('Call bezel',[(-1.06,y,-.196),(-1.06,y,-.205)],.032,iron,24);tube('Call key',[(-1.06,y,-.202),(-1.06,y,-.212)],.023,zinc,24)
group=family('RoofHouse')
# Sheet clad enclosure, built open on the landing face. Standing seams wrap the visible roof edge.
for side in (-1,1):
    box('Shaft side masonry',(side*1.16,1.48,1.14),(.24,2.96,2.62),enamel,.013)
    box('Side coping drip',(side*1.295,2.96,1.14),(.054,.145,2.77),zinc,.008)
    for j in range(5):box('Side vertical standing seam',(side*1.281,1.53,.05+j*.52),(.035,2.76,.025),iron,.004)
box('Rear shaft masonry',(0,1.48,2.40),(2.56,2.96,.24),enamel,.013);box('Waterproof deck cap',(0,2.975,1.14),(2.65,.12,2.73),iron,.010)
for z in (-.234,2.51):box('Folded drip fascia',(0,2.955,z),(2.68,.145,.035),zinc,.006)
for j in range(7):box('Capped roof standing seam',(-1.20+j*.40,3.052,1.14),(.033,.046,2.68),zinc,.006)
box('Exhaust fan plinth',(0,3.12,.74),(1.22,.17,.90),iron,.02);box('Rain hood with overhang',(0,3.335,.74),(1.32,.093,1.01),zinc,.023)
for side in (-1,1):
    for j in range(3):box('Exhaust hood folded vane',(0,3.207+j*.028,.74+side*.406),(1.13,.019,.046),steel,.004)
group=family('ButtonCap');tube('Passenger button cap',[(-.009,0,0),(.009,0,0)],.022,brass,32)
scene.render.engine='CYCLES';scene['license']='Original LAST LIGHT project artwork';scene['units']='metres; portal origin at sill centre';scene['workshop']='Assemblies overlap at common local export origin. Isolate named parent to inspect.'
out=ROOT/'art/blender/passenger-lift-workshop.blend';bpy.ops.wm.save_as_mainfile(filepath=str(out),compress=True)
for g in [o for o in list(scene.objects) if o.type=='EMPTY']:
    for m in materials.values():
        parts=[o for o in g.children if o.type=='MESH' and o.data.materials[0]==m];
        if len(parts)>1:
            bpy.ops.object.select_all(action='DESELECT');[p.select_set(True) for p in parts];bpy.context.view_layer.objects.active=parts[0];bpy.ops.object.join();parts[0].name=g.name+' · '+m.name
bpy.ops.export_scene.gltf(filepath=str(ROOT/'dist/3d/assets/env/passenger-lift-workshop.glb'),export_format='GLB',export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_extras=False)
