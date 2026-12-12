"""Three fitted workstation bodies; run as one background Blender job.
All dimensions in metres, +Z towards operator (converted to Blender Z-up by Batch).
The existing instrument GLBs remain separate, immutable assemblies.
"""
from pathlib import Path
from runpy import run_path
from math import pi, tau, cos, sin
import bpy
from mathutils import Vector as V

here = Path(__file__).resolve().parent
bench = run_path(str(here / 'build_service_bench_detail.py'))
Batch, game, finish, color, screw = [bench[k] for k in ('Batch','game','finish','color','screw')]
out = here.parents[1] / 'dist/3d/assets/env'
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
iron, grey, bronze, nickel, black = '3e4542','87938b','b19668','c1c0ab','292e30'
red, teal, brass = '9d4e38','526a63','aa8f63'
up=((1,0,0),(0,0,-1)); face=((1,0,0),(0,1,0)); axle=((0,1,0),(0,0,1))
mat=finish('Cast finish | enamel, exposed edges and oil',.40,.53)
bright=finish('Worked metal | burnished bearing faces',.65,.37)

# A rounded rim is profiled in depth; the colour rolls over its worn nose.
def rect(w,h,r):
    result=[]
    for xx,yy,a in [(1,1,0),(-1,1,90),(-1,-1,180),(1,-1,270)]:
        for s in range(5):
            t=(a+s*22.5)*pi/180
            result.append((xx*(w/2-r)+r*cos(t), yy*(h/2-r)+r*sin(t)))
    return result

def slab(g,c,axes,rings):
    a,b=map(V,axes); normal=a.cross(b)
    rows=[[V(c)+d*normal+a*x+b*y for x,y in rect(w,h,r)] for d,w,h,r,tint in rings]
    g.rings(rows,[k[-1] for k in rings],cap=True,smooth=False)

def plaque(g, x,y,z, w,h,base,edge, depth=.006):
    slab(g,(x,y,z),face,[(0,w-.003,h-.003,.005,base),(.002,w,h,.006,edge),(depth,w-.002,h-.002,.005,base)])

def line(g,path,r,shade,n=12):
    # Parallel transported frame keeps a bent return circular through its elbows.
    path=list(map(V,path)); t=(path[1]-path[0]).normalized(); u=min(map(V,[(1,0,0),(0,1,0),(0,0,1)]),key=lambda a:abs(t.dot(a)))
    rows=[]
    for i,p in enumerate(path):
        normal=(path[min(i+1,len(path)-1)]-path[max(0,i-1)]).normalized();u=(u-u.dot(normal)*normal).normalized();v=normal.cross(u)
        rows.append([p+r*(cos(j*tau/n)*u+sin(j*tau/n)*v) for j in range(n)])
    g.rings(rows,[shade]*len(rows),cap=True)

def turned(g,c,axes,profile,n=32):g.turn(c,*axes,profile,n,cap=True)

def spindle(g,c,r):
    turned(g,c,face,[(r*1.07,-.034,iron),(r*1.12,-.028,bronze),(r*1.12,-.021,nickel),(r*.80,-.020,grey),(r*.80,-.008,bronze),(r*.58,-.006,black),(r*.55,.002,grey)],32)

def lettering(root,txt,c,height):
    bpy.ops.object.text_add(location=game(c),rotation=(pi/2,0,0)); ob=bpy.context.object
    ob.data.body=txt;ob.data.size=height;ob.data.align_x='CENTER';ob.data.align_y='CENTER';ob.data.resolution_u=2
    bpy.ops.object.convert(target='MESH'); ob=bpy.context.object;ob.name=txt;ob.data.materials.append(mat)
    attr=ob.data.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='POINT');attr.data.foreach_set('color',color('dbd5b9')*len(ob.data.vertices));ob.data.color_attributes.active_color=attr;ob.parent=root

def wheel(g):
    # Six swept, tapering cast spokes terminate within the scalloped wheel rim.
    n=96;rows=[];shades=[]
    for radius,d,flute,col in [(.131,.000,.004,'784631'),(.135,-.009,.005,'873f30'),(.149,-.011,.003,'844332'),(.157,-.005,.002,red),(.157,.004,.002,'b5674c'),(.149,.011,.003,'a5523a'),(.135,.010,.005,'a1563f')]:
        rows.append([((radius+flute*cos(i*tau*12/n))*cos(i*tau/n),(radius+flute*cos(i*tau*12/n))*sin(i*tau/n),d) for i in range(n)]);shades.append(col)
    # Ring grows outwards then returns on the upper face.
    g.rings(rows,shades,close=True)
    for k in range(6):
        rows=[]
        for j in range(10):
            t=j/9; a=tau*k/6+.36*t+.09*sin(t*pi);r=.023+.118*t;w=.009+.008*(1-t)**2+.003*t**3;d=.008-.003*t
            rows.append([((r)*cos(a)-w*cos(q*tau/10)*sin(a),r*sin(a)+w*cos(q*tau/10)*cos(a),-.024*(1-t)+d*sin(q*tau/10)) for q in range(10)])
        g.rings(rows,[red]*len(rows),cap=True)
    turned(g,(0,0,0),face,[(.025,-.037,iron),(.032,-.030,red),(.034,-.016,red),(.027,-.009,'ad6450'),(.024,-.006,bronze)],32)
    turned(g,(0,0,0),face,[(.017,-.007,bronze),(.018,-.005,nickel),(.018,.006,brass),(.014,.009,bronze)],6)

def pressure(g,a,root):
    # Splayed iron foot, neck with service cover, machined shoulders and a widened top shelf.
    slab(g,(0,0,0),up,[(0,.54,.44,.042,iron),(.018,.57,.46,.042,grey),(.046,.57,.46,.042,iron),(.065,.53,.425,.040,iron),(.087,.44,.33,.064,teal),(.19,.395,.32,.062,teal),(.46,.395,.32,.062,teal),(.51,.48,.39,.062,grey),(.56,.49,.40,.060,teal),(.987,.49,.40,.060,teal),(1.078,.43,.35,.047,teal),(1.128,.38,.30,.035,iron)])
    plaque(g,0,.288,.160,.264,.275,iron,grey)
    for x in [-.110,.110]:
        for y in [.176,.399]:screw(g,x,y,.166,.008,x*2+y)
    for j in range(5):plaque(g,0,.217+j*.029,.167,.154-j*.005,.013,teal,grey,.004)
    for x in [-.219,.219]:
        for z in [-.161,.161]:turned(g,(x,.048,z),up,[(.021,-.008,black),(.019,.001,grey),(.017,.012,bronze)],6)
    # Pressure takeoff and gland under the wheel; fixed hub ends at its bearing.
    turned(g,(0,.631,.199),face,[(.087,-.009,teal),(.085,.012,grey),(.069,.020,bronze),(.055,.032,teal),(.046,.047,grey),(.036,.054,bronze)],40)
    spindle(g,(0,.631,.276),.032);wheel(a)
    for angle in range(0,360,60):
        t=angle*pi/180;screw(g,.074*cos(t),.631+.074*sin(t),.212,.006,t)
    line(g,[(-.139,.502,.136),(-.140,.578,.180),(-.140,.622,.204),(-.145,.654,.220),(-.156,.680,.236),(-.160,.690,.258)],.012,'95664b',16)
    turned(g,(-.16,.69,.250),face,[(.018,-.012,grey),(.020,-.004,bronze),(.018,.008,bronze)],8)
    return (0,.631,.308)

def timeclock(g,a,root):
    slab(g,(0,0,0),up,[(0,.55,.42,.024,iron),(.039,.58,.45,.024,black),(.059,.58,.45,.024,grey),(.073,.61,.47,.030,'566961'),(.768,.61,.47,.030,'68796d'),(.796,.626,.48,.029,'a3a48e'),(.809,.61,.47,.025,teal),(.975,.60,.46,.025,'56665d')])
    # Each front has a rolled reveal, recessed index card socket and a bowed metal pull.
    for j in range(4):
        y=.163+j*.168
        plaque(g,0,y,.236,.516,.154,iron,black)
        plaque(g,0,y,.242,.499,.143,'758473','a5a995')
        plaque(g,0,y+.031,.248,.123,.040,bronze,nickel);plaque(g,0,y+.031,.254,.106,.028,'c1b89e',black,.003)
        for x in [-.078,.078]:turned(g,(x,y-.023,.250),face,[(.016,-.002,iron),(.017,.002,nickel),(.013,.008,bronze)],20)
        line(g,[(-.078,y-.023,.257),(-.077,y-.018,.270),(-.067,y-.014,.282),(-.050,y-.014,.285),(.050,y-.014,.285),(.067,y-.014,.282),(.077,y-.018,.270),(.078,y-.023,.257)],.007,bronze,12)
    # Rocker pad on a cross-pin, well clear of the register card to its right.
    for x in [-.244,-.075]:
        turned(g,(x,1.040,.135),axle,[(.022,-.009,iron),(.023,-.006,bronze),(.023,.006,bronze),(.019,.009,nickel)],20)
        slab(g,(x,1.006,.134),up,[(0,.028,.058,.008,iron),(.008,.024,.055,.008,bronze),(.035,.014,.038,.006,grey)])
    turned(a,(0,0,0),axle,[(.010,-.094,nickel),(.011,-.087,iron),(.011,.087,iron),(.010,.094,nickel)],24)
    for x in [-.067,.067]:line(a,[(x,0,0),(x,.013,.027),(x,.025,.069),(x,.035,.123)],.0075,'a69573')
    slab(a,(0,.031,.110),up,[(0,.164,.067,.016,iron),(.006,.180,.077,.019,bronze),(.014,.180,.077,.019,'794c39'),(.020,.170,.068,.016,'a16e52')]);return (-.1595,1.04,.135)

def flow(g,a,root):
    slab(g,(0,0,0),up,[(0,.53,.41,.055,iron),(.022,.56,.43,.060,grey),(.056,.56,.43,.060,iron),(.073,.48,.35,.050,teal),(.099,.43,.31,.052,iron),(.704,.43,.31,.052,'587068'),(.741,.49,.365,.055,teal),(.767,.50,.38,.055,grey),(1.048,.50,.38,.055,'627a6f'),(1.082,.43,.32,.052,teal),(1.127,.38,.30,.045,iron)])
    # Exposed J return, threaded glands, removable priming screen and union flats.
    line(g,[(-.125,.106,.077),(-.190,.106,.077),(-.225,.112,.077),(-.250,.134,.077),(-.266,.166,.077),(-.272,.211,.077),(-.272,.543,.077),(-.272,.591,.089),(-.272,.633,.125),(-.272,.659,.172),(-.272,.67,.228),(-.272,.67,.258)],.027,'987458',20)
    for y in [.231,.509]:
        turned(g,(-.272,y,.077),up,[(.030,-.027,bronze),(.034,-.024,nickel),(.034,-.012,grey),(.041,-.010,bronze),(.041,.010,bronze),(.033,.012,nickel),(.030,.020,bronze)],8)
    turned(g,(-.272,.67,.240),face,[(.035,-.014,iron),(.040,-.008,bronze),(.040,.012,bronze),(.034,.019,grey)],8)
    plaque(g,0,.362,.155,.262,.412,iron,bronze)
    for j in range(9):plaque(g,0,.208+.036*j,.161,.184,.013,'627168',grey,.004)
    for x in [-.111,.111]:
        for y in [.181,.540]:screw(g,x,y,.161,.006,.6+y)
    # Eccentric lever and real stop ears, independent of the calibrated float above.
    turned(g,(.088,.626,.155),face,[(.055,-.009,iron),(.056,.009,bronze),(.047,.017,grey),(.036,.023,iron)],36)
    spindle(g,(.088,.626,.207),.026)
    turned(a,(0,0,0),face,[(.025,-.024,bronze),(.029,-.017,brass),(.027,.002,nickel),(.019,.005,brass)],24)
    line(a,[(0,0,-.009),(.003,.042,-.004),(.006,.074,.016),(.006,.102,.033)],.010,bronze,14)
    turned(a,(.006,.122,.033),up,[(.010,-.026,iron),(.016,-.022,'803e30'),(.018,-.014,red),(.018,.021,red),(.014,.029,'b16749'),(.010,.032,red)],24)
    return (.088,.626,.232)

roots=[]
for i,(key,builder,h,front,code) in enumerate([
        ('pressure',pressure,1.185,.271,'PR  /  19'),('timeclock',timeclock,1.006,.276,'R E G  /  04'),('flow',flow,1.181,.250,'W  /  33')]):
    root=bpy.data.objects.new('Cabinet_'+key,None);bpy.context.collection.objects.link(root);s=Batch();a=Batch()
    pivot=builder(s,a,root)
    # A continuous shelf supports both feet of each measuring instrument; its
    # underside overhang is carried by the broad neck, not a floating plinth.
    d=.50 if i==1 else .405
    rim=[(h-(.031 if i==1 else .060),.61,d-.048,.028,iron),(h-.024,.648,d-.018,.035,'617068'),(h-.020,.668,d,.038,grey),(h-.006,.668,d,.038,iron),(h,.660,d-.008,.035,'8d9481')]
    if i==1:slab(s,(.038,0,0),up,rim)
    else:
        # Genuine open socket: radial correspondence between a near-rectangular
        # rim and a round hole. Include straight-edge samples for even radial spacing.
        rows=[];shades=[]
        for y,w,dep,r,tint in rim:
            ring=rect(w,dep,r);dense=[]
            for j,(x,z) in enumerate(ring):
                xx,zz=ring[(j+1)%len(ring)];count=9 if j%5==4 else 1
                dense.extend((.038+x+(xx-x)*k/count,y,-z-(zz-z)*k/count) for k in range(count))
            rows.append(dense);shades.append(tint)
        for radius,y,tint in [(.060,h,bronze),(.058,h+.003,nickel),(.049,h+.004,bronze),(.047,h,black),(.047,rim[0][0],iron)]:
            rows.append([(x*radius/(x*x+z*z)**.5,y,z*radius/(x*x+z*z)**.5) for x,_,z in rows[len(rim)-1]]);shades.append(tint)
        s.rings(rows,shades,close=True,smooth=False)
    if i==1:turned(s,(0,1.006,0),up,[(.052,0,grey),(.046,.009,bronze),(.030,.016,iron),(.026,.123,teal),(.056,.13,bronze),(.058,.143,grey)],32)
    # Dynamic handover label remains in Three, with a mechanically fastened tray beneath it.
    plaque(s,0,.863,front-.021,.468,.145,iron,bronze,.018)
    # Two stamped brackets bridge the gap to the cabinet; the tray is not floating.
    for x in [-.19,.19]:slab(s,(x,.80,front-.048),up,[(0,.024,.094,.005,iron),(.129,.024,.094,.005,grey)])
    for x in [-.221,.221]:screw(s,x,.863,front-.003,.005,.60)
    # Fit a separate small cast serial badge below the tray.
    plaque(s,.0,.762,front-.038,.122,.033,iron,bronze,.006);lettering(root,code,(0,.762,front-.031),.013)
    body=s.build('Stand_'+key,mat);body.parent=root;ctrl=a.build('Action_'+key,bright);ctrl.location=game(pivot);ctrl.parent=root
    bpy.ops.object.select_all(action='DESELECT')
    for obj in [root,*root.children_recursive]:obj.select_set(True)
    bpy.ops.export_scene.gltf(filepath=str(out/('station-'+key+'-stand.glb')),export_format='GLB',use_selection=True,export_animations=False,export_cameras=False,export_lights=False,export_copyright='LAST LIGHT original workstation cabinets and operating hardware.')
    roots.append(root)
for i,root in enumerate(roots):root.location.x=(i-1)*1.03
bpy.context.scene['note']='Cabinet local origin at floor centre, +Z in game towards operator. Stand actions rotate about their own bearing. Service instruments mount separately.'
bpy.ops.wm.save_as_mainfile(filepath=str(here/'workstation-service-cabinets.blend'),compress=True)
