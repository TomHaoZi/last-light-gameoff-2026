"""LAST LIGHT / original RC46 threshold and archive kit. Blender -Y is game +Z."""
from collections import defaultdict
from math import pi
from pathlib import Path
from mathutils import Vector
import bpy

ROOT = Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
roots = []

def material(name, rgb, metal, rough, emission=0):
    m=bpy.data.materials.new(name); m.diffuse_color=(*rgb,1); m.use_nodes=True
    p=m.node_tree.nodes.get('Principled BSDF')
    for k,v in {'Base Color':(*rgb,1),'Metallic':metal,'Roughness':rough,'Emission Color':(*rgb,1),'Emission Strength':emission}.items(): p.inputs[k].default_value=v
    return m
iron=material('Blue-black cast iron',(.047,.074,.071),.56,.52)
steel=material('Grey zinc, brushed',(.21,.26,.25),.72,.43)
paint=material('Chipped enamel green',(.076,.139,.132),.34,.64)
copper=material('Seamed copper braid',(.32,.153,.077),.66,.42)
brass=material('Aged brass machine stock',(.36,.255,.12),.61,.44)
void=material('Carbon liner and gasket',(.022,.025,.023),.08,.83)
beige=material('Faded plaster-green lacquer',(.29,.34,.301),.12,.74)
amber=material('Wired amber indicator glass',(.91,.44,.12),.13,.4,.65)

def root(name):
    global active
    active=bpy.data.objects.new(name,None); bpy.context.collection.objects.link(active); roots.append(active)

def part(name,m,edge):
    o=bpy.context.object; o.name=name; o.parent=active; o.data.materials.append(m)
    if edge:
        bev=o.modifiers.new('Rounded manufactured edges','BEVEL'); bev.width=edge; bev.segments=2; bev.harden_normals=True
        o.modifiers.new('Weighted corner normals','WEIGHTED_NORMAL')
    return o

def box(name,m,at,size,edge=.006,tilt=0):
    bpy.ops.mesh.primitive_cube_add(size=1,location=at)
    o=bpy.context.object
    for v in o.data.vertices:
        v.co=Vector([v.co[i]*size[i] for i in range(3)])
    o.rotation_euler.x=tilt
    return part(name,m,edge)

def rod(name,m,a,b,r,segments=12):
    a,b=Vector(a),Vector(b)
    bpy.ops.mesh.primitive_cylinder_add(vertices=segments,radius=r,depth=(b-a).length,location=(a+b)/2)
    bpy.context.object.rotation_euler=(b-a).to_track_quat('Z','Y').to_euler()
    return part(name,m,.0014)

def screw(x,y,z,on_wall=False):
    end=(x,y-.009,z) if on_wall else (x,y,z-.009)
    rod('Bevelled recessed screw head',steel,(x,y,z),end,.015,10)
    xx,yy,zz=end
    box('Slot in screw head',void,(xx,yy-.0006 if on_wall else yy,zz if on_wall else zz-.0006),(.016,.001,.003) if on_wall else (.016,.003,.001),0)

root('WingBusway')
box('Pressed mounting rail',iron,(0,0,.092),(2.397,.182,.082),.009)
box('Extruded lower housing',paint,(0,0,.046),(2.375,.124,.080),.013)
box('Folded inspection seam',steel,(0,-.028,.005),(2.322,.021,.017),.004)
for x in (-.91,.91):
    box('Bridge clamp',steel,(x,0,.060),(.125,.206,.132),.009)
    box('Clamp saddle gasket',void,(x,0,.12),(.16,.22,.013),.003)
    for y in (-.07,.07): screw(x,y,.001)
for x in (-1.174,1.174):
    box('Sealed zinc splice sleeve',steel,(x,0,.040),(.048,.15,.093),.006)

root('WingReturnGrille')
box('Recessed sheet-metal plenum',iron,(0,0,.146),(.49,.41,.165),.017)
box('Inset gasket in the return opening',void,(0,0,.059),(.432,.349,.024),.012)
for y in (-.187,.187): box('Folded perimeter flange',steel,(0,y,.046),(.50,.042,.034),.006)
for x in (-.227,.227): box('Flange end return',steel,(x,0,.046),(.042,.348,.034),.006)
for i in range(9): box('Angled double fold louvre',paint,(0,(i-4)*.035,.047),(.383,.040,.013),.004,.48)
for x in (-.221,.221):
    for y in (-.182,.182): screw(x,y,.026)

root('WingPanelBay')
box('Continuous veneered dado backing',paint,(0,-.025,.54),(2.398,.056,.867),.004)
for x in (-.79,0,.79):
    box('Recessed panel field',iron,(x,-.057,.55),(.685,.020,.584),.019)
    box('Raised veneer field with bevel',paint,(x,-.072,.55),(.632,.017,.532),.022)
    for z in (.251,.849): box('Mitered panel rail',beige,(x,-.054,z),(.704,.029,.018),.005)
    for dx in (-.351,.351): box('Mitered panel stile',beige,(x+dx,-.054,.55),(.018,.029,.594),.005)
box('Silhouette rail with beveled cap',paint,(0,-.043,.981),(2.398,.106,.081),.009)
box('Inset rail fillet',steel,(0,-.091,.964),(2.398,.018,.009),.002)
box('Gasket under stepped crown',iron,(0,-.015,2.884),(2.398,.053,.058),.006)
for y,z,d,h in [(-.031,2.923,.067,.046),(-.054,2.950,.062,.028),(-.027,2.971,.046,.019)]:
    box('Three-part stepped crown profile',beige,(0,y,z),(2.398,d,h),.006)

root('WingWallRelay')
box('Inset steel enclosure',iron,(0,-.035,0),(.325,.072,.53),.016)
box('Stamped access lid',paint,(0,-.075,0),(.277,.034,.478),.015)
box('Pressed recess beneath the pilot lamp',void,(0,-.097,.105),(.177,.014,.078),.009)
rod('Threaded bezel',(brass),(0,-.095,.105),(0,-.116,.105),.037,18)
rod('Inset amber pilot',amber,(0,-.113,.105),(0,-.129,.105),.026,18)
for z in (-.135,-.101,-.067): box('Stamped slots in steel lid',void,(0,-.093,z),(.151,.003,.009),.001)
for x in (-.104,.104):
    for z in (-.201,.207): screw(x,-.098,z,True)
rod('Sealed cable entry',brass,(0,-.038,.246),(0,-.038,.309),.039,10)
rod('Short armored feed',copper,(0,-.038,.303),(0,-.038,.534),.018,12)
for i in range(6): rod('Cable winding ridge',steel,(0,-.038,.319+i*.033),(0,-.038,.322+i*.033),.023,12)

root('ArchiveLatchPedestal')
box('Cast bolt-down plinth',iron,(0,0,.042),(.451,.439,.084),.014)
box('Formed welded pedestal',paint,(0,0,.458),(.252,.276,.836),.023)
box('Top load spreader',steel,(0,0,.824),(.367,.365,.107),.017)
box('Gasketed latch enclosure',iron,(0,0,.94),(.489,.499,.197),.021)
box('Red painted brake cover',copper,(0,0,1.042),(.405,.444,.030),.012)
for x in (-.16,.16):
    for y in (-.16,.16): rod('Captive top socket screw',steel,(x,y,1.051),(x,y,1.080),.018,10)
for x in (-.15,.15):
    for y in (-.14,.14): rod('Anchor nut with bevel',brass,(x,y,.078),(x,y,.103),.022,6)
for x in (-.136,.136):
    for z in (.28,.50,.72): box('Cast pedestal stiffener',steel,(x,0,z),(.024,.221,.025),.004)
box('Recessed lower access plate',iron,(0,.148,.344),(.180,.029,.305),.009)
for x in (-.068,.068):
    for z in (.222,.461): rod('Lower panel fastener',brass,(x,.162,z),(x,.171,z),.017,10)
rod('Padded lever collar',brass,(0,0,1.047),(0,0,1.081),.092,20)

root('LiftPortalBollard')
box('Recessed lift jamb reinforcement',iron,(0,0,.51),(.151,.126,1.02),.013)
box('Removable inspection cover',paint,(0,.063,.55),(.110,.037,.86),.011)
for z in (.20,.82):
    rod('Captive jamb bolt',steel,(0,.082,z),(0,.095,z),.020,10)
box('Stamped enclosure back',iron,(0,0,1.05),(.179,.138,.226),.016)
box('Wrapped lamp seal',void,(0,.069,1.056),(.112,.047,.129),.012)
box('Ribbed optical insert',amber,(0,.092,1.060),(.074,.030,.088),.011)
for x in (-.021,0,.021): box('Prismatic lens rib',amber,(x,.110,1.060),(.007,.005,.068),.002)

root('WingRoomFrame')
for x in (-1.155,1.155):
    box('Boxed bearing jamb',iron,(x,0,1.257),(.094,.196,2.514),.012)
    box('Narrow rebated guide rail',steel,(x,.082,1.255),(.041,.044,2.49),.005)
    for z in (.22,1.26,2.23): screw(x,-.104,z,True)
box('Motor and roll-up headbox',paint,(0,0,2.647),(2.397,.246,.228),.018)
box('Rubber seal under headbox',void,(0,0,2.529),(2.33,.147,.051),.01)
box('Service cover face',steel,(0,-.134,2.647),(2.17,.025,.157),.009)
for x in (-1,-.46,.46,1): screw(x,-.147,2.649,True)

root('WingRoomLeaf')
for i in range(14):
    z=.102+i*.171
    box('Rolled shutter slat with rounded shoulders',paint,(0,0,z),(2.222,.085,.169),.014)
    box('Interlocking zinc seam',steel,(0,-.045,z-.074),(2.213,.019,.013),.004)
box('Self-sealing rail at bottom edge',iron,(0,0,.038),(2.235,.107,.072),.012)
for y in (-.083,.083):
    box('Recessed rectangular pull plate',steel,(0,y,1.09),(.28,.054,.14),.01)
    box('Blackened pocket behind pull bar',void,(0,y+(-.03 if y<0 else .03),1.09),(.195,.008,.08),.01)
    rod('Brushed pull bar',brass,(-.09,y*1.47,1.084),(.09,y*1.47,1.084),.015,14)

root('WingDoglegStairs')
box('Central poured concrete landing',iron,(0,0,.27),(2.378,2.4,.54),.006)
box('Landing floor top mat',paint,(0,0,.55),(2.379,2.398,.02),.005)
for sign in (-1,1):
    for i in range(4):
        y=sign*(1.5+.6*i); h=.56-.14*i
        box('Solid checked tread and closed riser',iron,(0,y,(h-.019)/2),(2.378,.6,h-.019),.004)
        box('Worn traction plate',paint,(0,y,h-.012),(2.373,.578,.024),.005)
        box('Bevelled brass stair nosing',brass,(0,y+sign*.278,h-.014),(2.342,.043,.027),.004)
        for x in (-.95,-.47,0,.47,.95): screw(x,y+sign*.247,h-.001)
    for x in (-1.02,1.02):
        rod('Steel stair handrail',steel,(x,sign*1.48,1.43),(x,sign*3.56,.953),.027,16)
        rod('Welded rail support at top',iron,(x,sign*1.52,.56),(x,sign*1.52,1.43),.021)
        rod('Welded rail support at foot',iron,(x,sign*3.50,.14),(x,sign*3.50,.97),.021)
for x in (-1.02,1.02): rod('Level balcony handrail',steel,(x,-1.49,1.43),(x,1.49,1.43),.027,16)

for i,o in enumerate(roots): o.location=((i%3-1)*3.30,-(i//3)*3.0,0)
for workspace in bpy.data.workspaces:
    for screen in workspace.screens:
        for area in screen.areas:
            if area.type=='VIEW_3D':
                area.spaces.active.region_3d.view_location=(0,-2,.85)
                area.spaces.active.region_3d.view_distance=12
                area.spaces.active.shading.color_type='MATERIAL'
bpy.context.preferences.filepaths.save_version=0
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/blender/threshold-detail-rc46.blend'),compress=True)
for o in roots:
    o.location=(0,0,0); groups=defaultdict(list)
    for p in o.children:
        bpy.ops.object.select_all(action='DESELECT'); p.select_set(True); bpy.context.view_layer.objects.active=p
        for mod in list(p.modifiers): bpy.ops.object.modifier_apply(modifier=mod.name)
        groups[p.data.materials[0]].append(p)
    for m,parts in groups.items():
        bpy.ops.object.select_all(action='DESELECT')
        for p in parts: p.select_set(True)
        bpy.context.view_layer.objects.active=parts[0]
        if len(parts)>1: bpy.ops.object.join()
        bpy.context.object.name=o.name+' / '+m.name
bpy.ops.export_scene.gltf(filepath=str(ROOT/'dist/3d/assets/env/threshold-detail-rc46.glb'),export_format='GLB')
