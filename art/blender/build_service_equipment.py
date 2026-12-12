"""Original meter-scale equipment workshop. Design coordinates: X right, Y up, Z front.
The .blend keeps individual parts, legible fonts and workshop layout. Runtime meshes
are baked by assembly and response class, with no texture or font dependencies.
"""
from pathlib import Path
from math import sin, cos, pi, tau
from collections import defaultdict
import bpy, bmesh
from mathutils import Vector

ROOT=Path(__file__).resolve().parents[2]
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version=0
# sRGB paint samples, grouped by metal/roughness response for batching.
colors={'iron':('metal','4b5958'),'tin':('metal','9caaa6'),'alloy':('metal','828e8b'),
        'brass':('metal','b99a60'),'copper':('metal','aa795e'),'oxide':('paint','4b6864'),
        'olive':('paint','737768'),'red':('paint','a4533c'),'blued':('paint','343c3c'),
        'ivory':('paint','d6ccb0'),'ink':('matte','403c35'),'gasket':('matte','323531'),
        'wood':('matte','755946'),'cork':('matte','90785d'),'paper':('matte','d4c8ac'),
        'green':('matte','acb7a4'),'curry':('matte','d0b784'),'tube':('light','ffdab0')}
response={'metal':(.66,.39),'paint':(.22,.51),'matte':(.015,.86),'light':(.02,.4)}

def linear(h):
    s=[int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in s)+(1,)

def material(name,color,cls):
    m=bpy.data.materials.new(name);m.use_nodes=True;m.diffuse_color=color
    bs=m.node_tree.nodes['Principled BSDF'];bs.inputs['Base Color'].default_value=color
    bs.inputs['Metallic'].default_value,bs.inputs['Roughness'].default_value=response[cls]
    if cls=='light':
        bs.inputs['Emission Color'].default_value=color;bs.inputs['Emission Strength'].default_value=1.4
    return m
mats={k:material(k,linear(h),c) for k,(c,h) in colors.items()}
assemblies={}
def family(name,at):
    global coll,origin,parts
    coll=bpy.data.collections.new(name);bpy.context.scene.collection.children.link(coll)
    origin=bpy.data.objects.new(name+' datum',None);coll.objects.link(origin);origin.location=at
    parts=[];assemblies[name]=(origin,parts)

def place(name,data,m):
    o=bpy.data.objects.new(name,data);coll.objects.link(o);o.parent=origin
    data.materials.append(mats[m]);parts.append((o,m));return o

def pos(p):return (p[0],-p[2],p[1])
def mesh(name,m,vs,fs,edge=0,smooth=False):
    d=bpy.data.meshes.new(name);d.from_pydata([pos(v) for v in vs],[],fs);d.update()
    bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);
    if edge:bmesh.ops.bevel(bm,geom=bm.edges[:],offset=edge,segments=1,affect='EDGES',clamp_overlap=True)
    bm.to_mesh(d);bm.free()
    if smooth:
        for f in d.polygons:f.use_smooth=len(f.vertices)==4
    return place(name,d,m)

def prism(name,m,profile,span,axis='z',edge=0):
    n=len(profile);vs=[]
    for t in span:
        vs.extend((u,v,t) if axis=='z' else (t,v,u) if axis=='x' else (u,t,v) for u,v in profile)
    return mesh(name,m,vs,[tuple(range(n)),tuple(range(n,2*n))]+[(i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n)],edge)

def box(name,m,p,d,edge=.002):
    x,y,z=p;w,h,b=(v/2 for v in d)
    return prism(name,m,[(x-w,y-h),(x+w,y-h),(x+w,y+h),(x-w,y+h)],(z-b,z+b),edge=min(edge,w*.45,h*.45,b*.45))

def turned(name,m,c,axis,profile,n=20,smooth=True):
    a=Vector(axis).normalized();u=a.orthogonal().normalized();v=a.cross(u);vs=[]
    for t,r in profile:
        vs.extend(Vector(c)+a*t+r*(cos(i*tau/n)*u+sin(i*tau/n)*v) for i in range(n))
    h=len(profile);fs=[tuple(range(n)),tuple(range((h-1)*n,h*n))]
    fs.extend((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(h-1) for i in range(n))
    return mesh(name,m,vs,fs,smooth=smooth)

F=(0,0,1);U=(0,1,0);X=(1,0,0)
def route(name,m,coords,r=.018,n=9,loop=False):
    pts=[Vector(p) for p in coords];vs=[];u=None;k=len(pts)
    for i,p in enumerate(pts):
        a=((p-pts[i-1]).normalized() if i or loop else Vector((0,0,0)))+((pts[(i+1)%k]-p).normalized() if i+1<k or loop else Vector((0,0,0)))
        a.normalize();u=(u-a*u.dot(a)).normalized() if u is not None and abs(a.dot(u))<.96 else a.orthogonal().normalized();v=a.cross(u)
        vs.extend(p+r*(u*cos(j*tau/n)+v*sin(j*tau/n)) for j in range(n))
    fs=[(i*n+j,i*n+(j+1)%n,((i+1)%k)*n+(j+1)%n,((i+1)%k)*n+j) for i in range(k if loop else k-1) for j in range(n)]
    if not loop:fs.extend((tuple(range(n)),tuple(range((k-1)*n,k*n))))
    return mesh(name,m,vs,fs,smooth=True)

def text(name,content,x,y,z,h,m='ivory',angle=0):
    d=bpy.data.curves.new(name,'FONT');d.body=content;d.size=h;d.align_x='CENTER';d.align_y='CENTER';d.resolution_u=2
    o=place(name,d,m);o.location=pos((x,y,z));o.rotation_euler=(pi/2,-angle,0)

def stud(x,y,z,r=.019):
    turned('Cup washer','iron',(x,y,z),F,[(0,r*1.28),(.003,r*1.32),(.006,r*1.1)],12)
    turned('Hex fastener','brass',(x,y,z+.004),F,[(0,r),(.012,r),(.015,r*.82)],6,False)

def plaque(label,x,y,z,w,h,sub=None):
    box('Maker plate · '+label,'brass',(x,y,z),(w,h,.017),.006)
    box('Vitreous enamel insert','blued',(x,y,z+.010),(w-.026,h-.018,.007))
    text('Maker lettering',label,x,y+(h*.14 if sub else 0),z+.014,h*(.45 if sub else .67))
    if sub:text('Workshop serial',sub,x,y-h*.24,z+.014,h*.24)
    for s in (-1,1):stud(x+s*(w/2-.019),y,z+.012,.008)

def wheel(x,y,z,r,clock=0):
    turned('Packing nut and square stem','brass',(x,y,z),F,[(-.088,r*.44),(-.053,r*.44),(-.048,r*.21),(-.01,r*.19)],8,False)
    path=[]
    for i in range(40):
        a=i*tau/40;v=r*(1+.025*cos(5*a));path.append((x+cos(a)*v,y+sin(a)*v,z))
    route('Scalloped iron handwheel','red',path,r*.106,8,True)
    for i in range(5):
        a=clock+i*tau/5;route('Dissected curved spoke','red',[(x,y,z-.019),(x+cos(a+.24)*r*.50,y+sin(a+.24)*r*.50,z-.012),(x+cos(a)*r,y+sin(a)*r,z)],r*.077,7)
    turned('Handwheel crown nut','brass',(x,y,z),F,[(-.022,r*.24),(.013,r*.24),(.024,r*.16)],6,False)

def dial(x,y,z,r,idx):
    turned('Spun gauge case','blued',(x,y,z),F,[(-.108,r*.8),(-.081,r*1.02),(-.008,r*1.04),(.015,r*.99)],32)
    turned('Rolled bezel','brass',(x,y,z),F,[(-.009,r),(.008,r*1.03),(.023,r*.98),(.025,r*.92)],40)
    turned('Ivory dial','ivory',(x,y,z),F,[(.024,r*.923),(.027,r*.925)],40)
    for i in range(31):
        a=pi*(-.77+1.54*i/30);ri=r*(.68 if i%5==0 else .79);ro=.87*r
        route('Dial redline' if i>24 else 'Dial graduation','red' if i>24 else 'ink',[(x+ri*sin(a),y+ri*cos(a),z+.029),(x+ro*sin(a),y+ro*cos(a),z+.029)],r*(.011 if i%5==0 else .006),4)
        if i%5==0:text('Gauge numeral',str(i//5*2),x+r*.55*sin(a),y+r*.55*cos(a),z+.031,r*.23,'ink')
    # Match the original two fixed readings: P-19 up/right, P-20 up/left.
    a=(.51,-1.02)[idx];v=Vector((sin(a),cos(a)));p=Vector((x,y));n=Vector((v.y,-v.x))
    prism('Counterweighted needle','red',[p-v*r*.20-n*r*.048,p+v*r*.76,p-v*r*.20+n*r*.048],(z+.034,z+.039))
    stud(x,y,z+.039,.017);text('Gauge model',('P-19 / IN','P-20 / OUT')[idx],x,y-r*.42,z+.03,r*.20,'ink')

family('PR19Regulator',(-5,0,0))
box('Rear seal','gasket',(0,1.43,.039),(2.48,1.65,.09),.027)
profile=[(-1.20,.65),(-1.20,2.13),(-1.10,2.24),(1.10,2.24),(1.20,2.13),(1.20,.65),(1.08,.60),(-1.08,.60)]
prism('Pressed instrument backplate','oxide',profile,(.072,.184),edge=.015)
box('Inset gauge fascia','olive',(0,1.47,.193),(2.25,1.40,.04),.013)
plaque('PR-19   MANIFOLD',0,2.01,.228,1.10,.195,'B2   /   BOILER PRESSURE')
for i,s in enumerate((-1,1)):
    x=s*.65;out=s*.99
    for y in (.85,2.10):stud(s*1.09,y,.217)
    box('Machined pedestal foot','iron',(x,.048,.34),(.53,.083,.58),.014)
    turned('Cast regulator pedestal','oxide',(x,0,.34),U,[(.09,.186),(.13,.190),(.16,.147),(.39,.114),(.44,.145),(.47,.143)],18)
    route('Return elbow','oxide',[(x,.45,.34),(x,.58,.34),(x+s*.042,.65,.36),(out-s*.063,.78,.39),(out,.84,.39),(out,.98,.39)],.065,14)
    turned('Split flange and neck','brass',(x,.50,.34),U,[(-.05,.091),(-.035,.11),(-.022,.11),(-.019,.076),(-.015,.108),(0,.108),(.032,.071)],16)
    for a in range(6):
        ang=tau*a/6;turned('Threaded stud','iron',(x+.091*sin(ang),.50,.34+.091*cos(ang)),U,[(0,.012),(.014,.012)],6,False)
    turned('Isolator globe','oxide',(out,.96,.35),F,[(-.06,.06),(-.035,.103),(.019,.118),(.067,.089),(.09,.067)],20)
    wheel(out,.96,.51,.148,i*.61)
    route('Instrument impulse line','copper',[(x,.79,.398),(x,1.04,.398),(x+s*.05,1.10,.395),(x+s*.05,1.19,.395),(x,1.25,.39),(x,1.33,.39)],.028,10)
    turned('Instrument rubber stand-off','gasket',(x,1.53,.212),F,[(0,.149),(.045,.140),(.056,.153),(.077,.153)],20)
    dial(x,1.53,.390,.257,i)
    route('Armoured feed','brass',[(x,1.75,.28),(x,2.16,.28),(x+s*.029,2.22,.26),(x+s*.15,2.33,.17),(x+s*.18,2.40,.13)],.038,12)
    turned('Compression ferrule','alloy',(x,2.13,.28),U,[(-.025,.061),(.025,.061)],8,False)
turned('Cross header','oxide',(0,.78,.353),X,[(-.99,.064),(-.94,.087),(-.77,.087),(-.75,.067),(.75,.067),(.77,.087),(.94,.087),(.99,.064)],20)
for x in [-.29,.29]:turned('Header flange','alloy',(x,.78,.353),X,[(-.025,.099),(-.014,.107),(-.005,.104),(.004,.092),(.008,.104),(.026,.104)],16)
route('Flexible service loop','gasket',[(-.25,.78,.27),(-.24,.55,.292),(-.18,.46,.33),(-.06,.43,.34),(.14,.44,.34),(.22,.50,.31),(.26,.77,.27)],.018)
# Tamper seal, punched inspection docket and reset legend distinguish this
# regulator from the shorter two-branch return. All markings are geometry.
stud(.034,1.76,.215,.013)
route('Docket · twisted lock wire','copper',[(.034,1.76,.233),(.034,1.779,.245),(.018,1.785,.25),(-.014,1.746,.252),(-.077,1.653,.253),(-.09,1.61,.253),(-.078,1.59,.251),(-.058,1.607,.253),(-.044,1.65,.252),(.034,1.76,.233)],.0035,6)
prism('Docket · clipped chipboard corners','paper',[(-.163,1.62),(-.130,1.664),(-.039,1.671),(-.009,1.633),(-.024,1.436),(-.176,1.429)],(.242,.248),edge=.001)
turned('Docket · grommet','brass',(-.079,1.638,.249),F,[(0,.013),(.004,.012)],12)
text('Calibration docket number','CAL / 19',-.092,1.574,.251,.031,'ink',.046)
text('Calibration stamp','PASSED',-.096,1.499,.251,.025,'red',.046)
box('Signal lamps · escutcheon','blued',(0,1.23,.218),(.457,.145,.013),.004)
text('Annunciator engraved legend','LOW      SET      HI',0,1.173,.226,.026)
for i,x in enumerate([-.14,0,.14]):
    turned('Annunciator bezel','iron',(x,1.24,.214),F,[(0,.045),(.028,.045),(.032,.039)],16)
    turned('Set lamp lens',['ivory','red','oxide'][i],(x,1.24,.24),F,[(0,.027),(.016,.029),(.026,.019)],16)
box('Inspection light hood','iron',(-.83,2.248,.29),(.42,.075,.24),.012)
box('Phase-bound lamp diffuser','tube',(-.83,2.205,.29),(.34,.020,.17),.004)

family('RivetedServicePortal',(0,0,0))
box('Header folded web','iron',(0,3.112,.00),(4.88,.202,.24),.012)
for y in [3.024,3.183]:box('Channel flange','oxide',(0,y,.071),(4.88,.046,.18),.006)
for i in range(21):stud((i-10)*.224,3.13,.126,.018)
for s in (-1,1):
    x=s*2.397
    box('Box-section jamb','iron',(x,1.54,.025),(.182,3.08,.248),.012)
    for u in [-.062,.062]:box('Raised jamb return','oxide',(x+u,1.49,.151),(.031,2.99,.039),.004)
    for y in [.12,.68,1.37,2.08,2.78]:stud(x,y,.154,.020)
    for y in [.14,2.88]:
        box('Jamb splice fishplate','alloy',(x,y,.162),(.177,.24,.030),.006)
        for dy in [-.070,.071]:stud(x,y+dy,.178,.018)
    prism('Riveted header knee','oxide',[(x-s*.080,2.76),(x+s*.083,2.76),(x+s*.083,3.126),(x-s*.318,3.126),(x-s*.318,3.05)],(.15,.185),edge=.006)
    for dx,dy in [(0,2.86),(0,3.055),(-s*.24,3.07)]:stud(x+dx,dy,.186,.021)
plaque('B2  /  SERVICE',-.46,3.029,.164,1.01,.139)
# Warning chevrons silk-screened on the face of the narrow jambs; uneven
# broken edges expose the older oxide coat rather than a clean repeating bar.
for s in [-1,1]:
    x=s*2.397
    box('Jamb · faded hazard strip','blued',(x,1.05,.162),(.086,.49,.009))
    for i in range(5):
        y=.835+i*.09
        prism('Worn ochre diagonal','curry',[(x-.039,y+.027),(x+.038,y+.074),(x+.038,y+.044),(x+.011,y+.026),(x+.006,y+.030),(x-.039,y+.002)],(.167,.168))
for m,z,r,y in [('oxide',.211,.037,2.92),('gasket',.231,.019,2.85)]:
    route('Protected jog over lintel',m,[(2.383,2.15,z),(2.383,y-.19,z),(2.35,y-.09,z),(2.26,y-.022,z),(2.12,y,z),(1.22,y,z),(1.09,y+.02,z),(.999,y+.091,z),(.922,3.22,z)],r,10)
for x in [1.32,1.92]:
    box('Two-hole saddle strap','alloy',(x,2.906,.21),(.051,.203,.093),.006)
    stud(x,2.986,.258,.012)

family('TwinCoolingReturn',(4.8,0,0))
box('Gasketed back pan','blued',(0,1.10,.085),(1.80,1.87,.166),.023)
box('Rolled edge access cover','oxide',(0,1.14,.185),(1.72,1.76,.094),.015)
plaque('RETURN MANIFOLD',0,1.83,.252,1.36,.183,'LOW PRESSURE   /   KEEP CLEAR')
for i,s in enumerate([-1,1]):
    x=s*.47
    for y in [.39,1.92]:stud(s*.80,y,.234)
    route('Copper return riser','copper',[(x,.28,.389),(x,1.42,.389),(x,1.51,.362),(x,1.61,.230),(x,1.69,.195),(x,2.35,.195)],.044,14)
    turned('Cast return globe','oxide',(x,1.04,.39),U,[(-.21,.061),(-.18,.082),(-.14,.067),(-.093,.062),(-.047,.086),(0,.114),(.046,.101),(.093,.074),(.143,.066),(.15,.081),(.18,.081)],18)
    turned('Service bonnet','brass',(x,1.04,.395),F,[(0,.092),(.044,.088),(.06,.065),(.083,.065)],8,False)
    wheel(x,1.04,.54,.12,i*.54)
    for y,z in [(.59,.389),(2.05,.195)]:
        box('Offset wall saddle','alloy',(x,y,z-.039),(.225,.060,.11),.008)
        turned('Clamped band','alloy',(x,y,z),U,[(-.024,.049),(-.018,.055),(.018,.055),(.024,.049)],16)
    plaque('A' if i==0 else 'B',x+.158,1.37,.248,.127,.103)
    for j in range(4):box('Finned thermal shield','iron',(s*.157,.65+j*.111,.255),(.183,.035,.046),.006)
box('Lower sill','alloy',(0,.31,.291),(1.56,.095,.185),.010)
plaque('CWR   /   02',0,1.395,.241,.42,.095)
for s in [-1,1]:
    # Each direction is independently stencilled on a small riser marker.
    x=.47*s;y=.744;box('Riser ID strap','ivory',(x,y,.432),(.081,.142,.010),.003)
    prism('Flow arrow','ink',[(x-.007,y-.046*s),(x+.007,y-.046*s),(x+.007,y+.013*s),(x+.022,y+.013*s),(x,y+.049*s),(x-.022,y+.013*s),(x-.007,y+.013*s)],(.438,.439))

family('ArchiveSuspension',(10,0,0))
# One unit, mounted twice at the exact light-source stations.
for z in [-.139,.139]:
    box('Longitudinal tray angle','iron',(0,3.177,z),(5.64,.097,.033),.004)
    box('Rolled lip along tray','alloy',(0,3.224,z),(5.63,.012,.047),.002)
for i in range(21):box('Ladder tray punched crossbar','oxide',((i-10)*.267,3.138,0),(.060,.025,.283),.003)
for i,(z,m) in enumerate([(-.077,'gasket'),(-.028,'copper'),(.037,'gasket'),(.083,'olive')]):
    route('Bunched armoured cable',m,[((j-16)*.171,3.17+.005*cos(j*.58+i),z+.010*sin(j*.56+i)) for j in range(33)],.016,8)
for x in [-2.35,-1.1,0,1.1,2.35]:
    route('Looped cable cleat','brass',[(x,3.149,-.115),(x,3.187,-.114),(x,3.202,-.09),(x,3.203,.09),(x,3.187,.113),(x,3.149,.113)],.009,7)
for s in (-1,1):
    x=s*1.78
    for end in [-1,1]:
        u=x+.505*end
        turned('Threaded drop rod','alloy',(u,3.054,0),U,[(-.082,.013),(.082,.013)],10)
        for y in [2.985,3.123]:turned('Drop rod locknut','brass',(u,y,0),U,[(-.008,.027),(.008,.027)],6,False)
    prism('Folded reflector housing','olive',[(-.184,2.885),(-.184,2.923),(-.123,2.996),(-.095,3.009),(.095,3.009),(.123,2.996),(.184,2.923),(.184,2.885),(.159,2.89),(.101,2.959),(-.101,2.959),(-.159,2.89)],(x-.757,x+.757),'x',.003)
    for z in [-.073,.073]:
        turned('Fluorescent tube','tube',(x,2.877,z),X,[(-.656,.022),(-.647,.025),(.647,.025),(.656,.022)],12)
        for end in [-1,1]:
            turned('Crimped ferrule','alloy',(x+end*.651,2.877,z),X,[(-.015,.027),(.015,.027)],12)
            box('Ceramic lampholder','ivory',(x+end*.691,2.90,z),(.061,.088,.073),.007)
    for end in [-1,1]:box('Folded end cleat','iron',(x+end*.724,2.924,0),(.031,.083,.32),.004)

family('ShiftHandoverBoard',(14.6,0,0))
box('Rear board pan','blued',(0,1.69,.075),(1.93,1.26,.10),.020)
box('Inset cork field','cork',(0,1.69,.131),(1.83,1.11,.029),.009)
# Embedded pores vary in direction/scale; one mesh and one shared matte draw.
from random import Random
rng=Random(194);flecks=[];faces=[]
for j in range(860):
    x=rng.uniform(-.887,.887);y=rng.uniform(1.16,2.21);r=rng.uniform(.0007,.0038);n=len(flecks)
    flecks.extend([(x-r*1.6,y-r*.2,.1457),(x-r*.4,y+r*.6,.1457),(x+r,y-r*.5,.1457)])
    faces.append((n,n+1,n+2))
mesh('Pitted natural cork and old pinpricks','wood',flecks,faces)
for s in (-1,1):
    box('Lacquered lower/upper rail','wood',(0,1.69+s*.552,.146),(1.85,.070,.082),.009)
    box('Lacquered stile','wood',(s*.913,1.69,.146),(.069,1.17,.083),.009)
    for y in [1.17,2.20]:stud(s*.914,y,.19,.012)
plaque('PUBLIC REGISTER   /   F4',0,2.211,.186,1.14,.104)
for i,(cx,cy,angle,m,heading,code) in enumerate([(-.55,1.738,-.055,'paper','EVENING SHIFT','LOG  /  04'),(0,1.674,.039,'green','KEY SIGNOUT','KEY  /  19'),(.55,1.727,-.035,'curry','17:59','LAST ENTRY')]):
    # Flat print field, actual rolled bottom edge and a small folded corner.
    zz=.163+i*.002;w=.428;h=.595
    def pt(u,v,z):return (cx+u*cos(angle)-v*sin(angle),cy+u*sin(angle)+v*cos(angle),z)
    rows=[(h*.5,0),(-h*.28,0),(-h*.39,.006),(-h*.48,.020),(-h*.495,.029)]
    vs=[pt(u,v,zz+dz+.002*(u>0)) for v,dz in rows for u in [-w/2,w/2]]
    mesh('Curled carbon copy · '+heading,m,vs,[(0,2,3,1),(2,4,5,3),(4,6,7,5),(6,8,9,7)])
    def line(u,v,u2,v2,r,finish='ink'):
        route('Ruled shop form',finish,[pt(u,v,zz+.003),pt(u2,v2,zz+.003)],r,4)
    for v,label,size in [(.158,heading,.048),(.103,code,.028)]:
        tx,ty,tz=pt(0,v,zz+.004);text('Printed register heading',label,tx,ty,tz,size,'ink',angle)
    for j in range(6):
        v=.057-j*.041;line(-.172,v,.171,v,.0018)
        if (j+i)%2==0:
            route('Carbon pencil entry','ink',[pt(-.106+k*.011,v+.011+.004*sin(k*1.91+i+j),zz+.006) for k in range(8+i)],.0021,5)
    line(.079,.056,.079,-.146,.0016)
    px,py,pz=pt(0,.248,zz+.004)
    turned('Punched reinforcement and thumbtack','red',(px,py,pz),F,[(0,.019),(.004,.020),(.010,.011),(.019,.014),(.024,.011)],14)
# Shallow cast pencil ledge and retained grease pencil
prism('Folded pencil gutter','alloy',[(.142,1.146),(.142,1.115),(.218,1.115),(.229,1.134),(.223,1.141),(.212,1.127),(.154,1.127),(.154,1.146)],(-.68,.68),'x',.002)
turned('Grease pencil','red',(.31,1.139,.19),X,[(-.108,.001),(-.092,.009),(.105,.009)],6,False)

family('CondenserSpringStand',(18,0,0))
for s in (-1,1):
    x=s*.335
    box('Galvanized base skid','alloy',(x,.023,-.013),(.166,.042,.616),.006)
    box('Channel cap','iron',(x,.248,-.013),(.162,.038,.616),.006)
    for end in (-1,1):
        z=-.013+end*.209
        for y in [.065,.210]:
            turned('Pressed spring seat','oxide',(x,y,z),U,[(-.018,.073),(-.012,.078),(.011,.078),(.016,.064)],16)
        path=[(x+.044*cos(i*tau/12),.073+i*.129/45,z+.044*sin(i*tau/12)) for i in range(46)]
        route('Exposed isolator coil','iron',path,.010,8)
        turned('Captive stud','brass',(x,.14,z),U,[(-.086,.013),(.088,.013)],8)
    for end in (-1,1):turned('Foot anchor','brass',(x,.044,-.013+end*.28),U,[(0,.017),(.010,.017)],6,False)

family('TransferSignCase',(20,0,1.8))
# Original printed insert sits inside this pressed bezel, readable from both sides.
for s in (-1,1):
    box('Double-sided rolled sign rail','oxide',(0,s*.148,0),(1.004,.032,.065),.004)
    box('Sign end extrusion','iron',(s*.490,0,0),(.026,.296,.061),.004)
    for z in [-.027,.027]:
        box('Brushed face lip','alloy',(0,s*.147,z),(.972,.011,.010),.002)
    for y in [-.130,.130]:stud(s*.479,y,.031,.007)
    box('Hanger attachment foot','brass',(s*.352,.172,0),(.070,.021,.056),.003)

family('TransferSignDrops',(20,0,2.0))
for s in [-1,1]:
    x=s*.352;turned('Suspension cable','alloy',(x,0,0),U,[(0,.006),(1,.006)],7)
    for y in [.036,.973]:turned('Swaged crimp sleeve','brass',(x,y,0),U,[(-.024,.015),(-.018,.018),(.018,.018),(.024,.013)],8,False)
    box('Ceiling shoe','iron',(x,.99,0),(.078,.018,.069),.002)

# Preserve the edit gallery; only the separate runtime scene is merged.
bpy.context.view_layer.update()
bpy.ops.wm.save_as_mainfile(filepath=str(ROOT/'art/blender/service-equipment.blend'),compress=True)
deps=bpy.context.evaluated_depsgraph_get();baked=[]
classes={k:material('Equipment '+k,(1,1,1,1),k) for k in response}
for name,(datum,pieces) in assemblies.items():
    vs=[];fs=[];draw=[];tints=[]
    for o,m in pieces:
        obj=o.evaluated_get(deps);d=obj.to_mesh();T=datum.matrix_world.inverted()@obj.matrix_world;start=len(vs)
        vs.extend(T@v.co for v in d.vertices);tints.extend([linear(colors[m][1])]*len(d.vertices));group=colors[m][0]
        fs.extend(tuple(start+i for i in face.vertices) for face in d.polygons);draw.extend((group,f.use_smooth) for f in d.polygons)
        obj.to_mesh_clear()
    d=bpy.data.meshes.new(name+' optimized');d.from_pydata(vs,[],fs);d.update()
    order=list(dict.fromkeys(k for k,s in draw));[d.materials.append(classes[k]) for k in order]
    for face,(k,s) in zip(d.polygons,draw):face.material_index=order.index(k);face.use_smooth=s
    tint=d.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='POINT')
    tint.data.foreach_set('color',[f for col in tints for f in col]);d.color_attributes.active_color=tint
    ob=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(ob);ob['fabricated_parts']=len(pieces);baked.append(ob)
bpy.ops.object.select_all(action='DESELECT')
for o in baked:o.select_set(True)
bpy.context.view_layer.objects.active=baked[0]
bpy.ops.export_scene.gltf(filepath=str(ROOT/'dist/3d/assets/env/service-equipment.glb'),use_selection=True,export_format='GLB',export_yup=True,export_extras=True,export_texcoords=False,export_animations=False,export_vertex_color='ACTIVE',export_all_vertex_colors=False)
