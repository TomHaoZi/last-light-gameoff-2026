"""LAST LIGHT | original site-specific fittings, in metres. No source asset imports.
Build with the project's serialized, bounded Blender runner. The editable gallery
retains each fabricated component. Runtime exports bake the same components into
one mesh per item with vertex finishes and three roughness/metalness families.
"""
from pathlib import Path
from math import sin, cos, tau, pi, sqrt
from zlib import crc32
import bpy, bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree

P = Path(__file__).resolve().parents[2]
BLEND = P/'art/blender/five-floor-atelier.blend'
ENV = P/'.tools/atelier/raw/assets/env'
ENV.mkdir(parents=True,exist_ok=True)
bpy.ops.wm.read_factory_settings(use_empty=True)
bpy.context.preferences.filepaths.save_version = 0
# Class, sRGB: color is baked linear for glTF. No photographic map dependency.
FINISH = {
    'iron':('metal','414d4c'), 'steel':('metal','99a8a5'), 'zinc':('metal','798b91'),
    'brass':('metal','be9759'), 'copper':('metal','a76b4e'), 'dark':('paint','32383a'),
    'teal':('paint','486764'), 'wine':('paint','813f43'), 'red':('paint','ab5b49'),
    'linen':('matte','b69c6c'), 'binding':('matte','715c49'), 'buff':('matte','d8bd8c'),
    'bone':('matte','dfd4b7'), 'walnut':('matte','6e5241'), 'maple':('matte','957559'),
    'sage':('matte','899989'), 'rubber':('matte','353738'), 'cream':('paint','d9ceaa'),
}
CLASS = {'metal':(.64,.38), 'paint':(.23,.48), 'matte':(.025,.83)}

def rgba(h):
    vals = [int(h[i:i+2],16)/255 for i in (0,2,4)]
    return tuple(v/12.92 if v<=.04045 else ((v+.055)/1.055)**2.4 for v in vals)+(1,)

def material(name, color, cls):
    m=bpy.data.materials.new(name); m.use_nodes=True; m.diffuse_color=color
    # Only the sewn canvas/matte group includes open sheets visible from both sides.
    m.use_backface_culling=cls!='matte'
    bs=m.node_tree.nodes.get('Principled BSDF'); bs.inputs['Base Color'].default_value=color
    bs.inputs['Metallic'].default_value,bs.inputs['Roughness'].default_value=CLASS[cls]
    return m

materials={k:material(k,rgba(h),cls) for k,(cls,h) in FINISH.items()}
parts={}; layouts={}; files={}; current=None; reverse=False

def family(name, file, station, wallward=False):
    global current,reverse
    current=name; reverse=wallward
    coll=bpy.data.collections.new(name); bpy.context.scene.collection.children.link(coll)
    origin=bpy.data.objects.new(name+' | assembly origin',None); coll.objects.link(origin)
    origin.empty_display_size=.10; origin.location=station
    if wallward:origin.rotation_euler.z=pi  # gallery front only; runtime axes stay wall-facing
    parts[name]=[]; layouts[name]=(coll,origin);files[name]=file

def mesh(name, finish, verts, faces, bevel=0, smooth=False):
    # Design space +Y up, +Z viewer. Office and archive point toward a wall in-game.
    coords=[(-x,z,y) if reverse else (x,-z,y) for x,y,z in verts]
    d=bpy.data.meshes.new(name);d.from_pydata(coords,[],faces);d.update()
    bm=bmesh.new();bm.from_mesh(d);bmesh.ops.recalc_face_normals(bm,faces=bm.faces[:]);
    if bevel:
        bmesh.ops.bevel(bm,geom=bm.edges[:],offset=bevel,segments=1,affect='EDGES',clamp_overlap=True)
    bm.to_mesh(d);bm.free()
    if smooth:
        for f in d.polygons: f.use_smooth=(len(f.vertices)==4)
    d.materials.append(materials[finish]);o=bpy.data.objects.new(name,d)
    coll,origin=layouts[current];coll.objects.link(o);o.parent=origin
    parts[current].append((o,finish));return o

def prism(name,mat,profile,depth,axis='z',bevel=0):
    # extrude a planar silhouette; profile axes are XY for Z, ZY for X, XZ for Y
    def pt(u,v,w): return (u,v,w) if axis=='z' else (w,v,u) if axis=='x' else (u,w,v)
    n=len(profile); vs=[pt(u,v,w) for w in depth for u,v in profile]; fs=[tuple(range(n)),tuple(range(n,n*2))]
    fs.extend((i,(i+1)%n,(i+1)%n+n,i+n) for i in range(n));return mesh(name,mat,vs,fs,bevel)

def box(name,mat,center,dims,bevel=.002):
    x,y,z=center;w,h,d=(v*.5 for v in dims)
    return prism(name,mat,[(x-w,y-h),(x+w,y-h),(x+w,y+h),(x-w,y+h)],(z-d,z+d),bevel=min(bevel,w*.25,h*.25,d*.25))

def lathe(name,mat,center,axis,profile,n=16,smooth=False):
    a=Vector(axis).normalized();u=a.orthogonal().normalized();v=a.cross(u);c=Vector(center)
    vs=[c+a*t+r*(cos(i*tau/n)*u+sin(i*tau/n)*v) for t,r in profile for i in range(n)]
    m=len(profile); fs=[tuple(range(n)),tuple(range((m-1)*n,m*n))]
    fs.extend((k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(m-1) for i in range(n))
    return mesh(name,mat,vs,fs,smooth=smooth)

def tube(name,mat,path,r=.012,n=8,closed=False):
    pts=[Vector(p) for p in path];m=len(pts);rings=[];normal=None
    for i,p in enumerate(pts):
        last=pts[(i-1)%m] if closed or i>0 else p; nxt=pts[(i+1)%m] if closed or i<m-1 else p
        a=((p-last).normalized()+(nxt-p).normalized()).normalized()
        normal=(normal-a*normal.dot(a)).normalized() if normal is not None and abs(normal.dot(a))<.98 else a.orthogonal().normalized()
        side=a.cross(normal);rings.extend(p+r*(cos(j*tau/n)*normal+sin(j*tau/n)*side) for j in range(n))
    fs=[(k*n+i,k*n+(i+1)%n,((k+1)%m)*n+(i+1)%n,((k+1)%m)*n+i) for k in range(m if closed else m-1) for i in range(n)]
    if not closed:fs.extend((tuple(range(n)),tuple(range((m-1)*n,m*n))))
    return mesh(name,mat,rings,fs,smooth=True)

def stamp(name,mat,text,x,y,z,h):
    # Tiny accession numerals are silk-screened geometry, not an emissive text plane.
    # Merge contiguous row pixels: the stamp uses the same finish draw as its frame.
    glyphs={'0':[7,5,5,5,7],'1':[2,6,2,2,7],'2':[7,1,7,4,7],
            '3':[7,1,7,1,7],'4':[5,5,7,1,1],'5':[7,4,7,1,7],
            '6':[7,4,7,5,7],'7':[7,1,2,2,2],'8':[7,5,7,5,7],
            '9':[7,5,7,1,7],'-':[0,0,7,0,0],'/':[1,1,2,4,4]}
    px=h/5;left=x-px*(len(text)*4-1)/2;vs=[];fs=[]
    for j,letter in enumerate(text):
        for row,bits in enumerate(glyphs[letter]):
            col=0
            while col<3:
                if not bits & (4>>col):col+=1;continue
                start=col;col+=1
                while col<3 and bits&(4>>col):col+=1
                x0=left+(j*4+start)*px;x1=left+(j*4+col)*px;y0=y+(1.5-row)*px;y1=y0+px
                pos=len(vs);vs.extend([(x0,y0,z),(x1,y0,z),(x1,y1,z),(x0,y1,z)]);fs.append(tuple(range(pos,pos+4)))
    mesh(name,mat,vs,fs)

def dial(name,x,y,z,r):
    lathe(name+' | rolled lip','brass',(x,y,z),(0,0,1),[(-.24*r,r*.91),(-.16*r,r),(0,r),(.04*r,.90*r)],24,True)
    lathe(name+' | dial face','cream',(x,y,z),(0,0,1),[(.042*r,.88*r),(.06*r,.88*r)],24)
    for i in range(11):
        a=(-.75+i*.15)*pi;outer=.81*r;inner=(.58 if i%2==0 else .66)*r
        tube(name+' | printed graduation','wine' if i>7 else 'dark',[(x+sin(a)*inner,y+cos(a)*inner,z+.078*r),(x+sin(a)*outer,y+cos(a)*outer,z+.078*r)],r*.022,4)
    prism(name+' | lancet','dark',[(x-.09*r,y-.085*r),(x+.52*r,y+.49*r),(x+.048*r,y-.10*r)],(z+.08*r,z+.11*r))
    lathe(name+' | spindle','brass',(x,y,z),(0,0,1),[(.12*r,.10*r),(.15*r,.09*r)],10)

family('SupplyUnion','boiler-bleed-manifold',(-3,0,1.7))
# Two socket shoulders which actually encircle the existing continuous horizontal pipe.
lathe('Tee | split casting','teal',(0,0,0),(1,0,0),[(-.194,.073),(-.179,.089),(-.149,.089),(-.138,.078),(-.059,.078),(-.039,.101),(.044,.101),(.064,.078),(.138,.078),(.149,.089),(.178,.089),(.194,.073)],16,True)
for sign in [-1,1]:
    lathe('Tee | faced coupling','brass',(sign*.198,0,0),(1,0,0),[(-.012,.083),(-.008,.091),(.009,.091),(.014,.082)],8)
lathe('Bleed | globe body','teal',(0,-.16,.052),(0,1,0),[(-.124,.041),(-.102,.060),(-.077,.047),(-.052,.071),(-.026,.092),(.017,.101),(.050,.084),(.070,.060),(.116,.055)],16,True)
lathe('Bonnet and packing gland','brass',(0,-.165,.055),(0,0,1),[(.048,.068),(.059,.078),(.078,.078),(.082,.047),(.106,.041),(.116,.030)],10)
tube('Stem | exposed square', 'steel',[(0,-.165,.157),(0,-.165,.229)],.018,6)
wheel=[]
for i in range(36):
    a=i*tau/36;r=.100+.005*cos(a*6);wheel.append((r*cos(a),-.165+r*sin(a),.224))
tube('Handwheel | six scalloped finger lands','wine',wheel,.012,8,True)
for i in range(3):
    a=i*tau/3;tube('Handwheel | bowed spoke','wine',[(0,-.165,.206),(.052*cos(a+.12),-.165+.052*sin(a+.12),.216),(.097*cos(a),-.165+.097*sin(a),.224)],.011,7)
lathe('Handwheel | keeper','brass',(0,-.165,.211),(0,0,1),[(0,.025),(.023,.022)],6)
tube('Instrument | curled siphon tube','copper',[(.079,-.142,.062),(.133,-.144,.093),(.176,-.171,.095),(.210,-.163,.096),(.223,-.134,.096),(.219,-.108,.096),(.193,-.080,.099),(.192,-.046,.099)],.012,9)
lathe('Instrument | case','iron',(.192,.006,.096),(0,0,1),[(-.02,.062),(-.014,.069),(.017,.070),(.030,.067)],20,True)
dial('Instrument',.192,.006,.127,.067)

# The keeper wire loops through a numbered seal on a crimped copper ferrule.
for s in [-1,1]:
    for x in [.113,.132]:
        lathe('Socket | packing rib','copper',(s*x,0,0),(1,0,0),[(-.004,.078),(-.002,.083),(.003,.083),(.005,.078)],16,True)
for a in range(6):
    t=a*tau/6
    lathe('Bonnet | captive nut','steel',(.060*cos(t),-.165+.060*sin(t),.132),(0,0,1),[(0,.009),(.01,.009),(.013,.006)],6)
tube('Tag | annealed tie','copper',[(-.135,-.066,.042),(-.145,-.073,.061),(-.156,-.119,.070),(-.163,-.122,.076),(-.181,-.078,.045)],.002,6)
prism('Tag | cut brass','brass',[(-.205,-.122),(-.19,-.111),(-.137,-.111),(-.124,-.122),(-.124,-.178),(-.205,-.178)],(.064,.069),bevel=.001)
stamp('Tag | line 17','dark','17',-.164,-.149,.070,.031)
lathe('Tag | eyelet','iron',(-.164,-.119,.069),(0,0,1),[(0,.006),(.003,.004)],10)

family('FurnishedDoorRoom','office-postal-bureau',(-1.6,0,0),True)
# Slender bureau: a shallow plinth, open pigeonholes, cast cup pulls and a writing shelf.
box('Bureau | inset toe','dark',(0,.045,0),(1.18,.09,.27),.010)
box('Bureau | lower carcass','walnut',(0,.424,-.002),(1.25,.68,.29),.012)
for side in [-1,1]:
    x=side*.612
    prism('Bureau | stepped cheek','maple',[(-.154,.08),(.145,.08),(.148,.73),(.163,.758),(.160,.806),(.116,.835),(.106,1.530),(.090,1.585),(-.154,1.585)],(x-.021,x+.021),'x',.004)
box('Bureau | recessed lining','walnut',(0,1.167,-.139),(1.19,.80,.025))
for y in [.80,1.032,1.264,1.496]:
    box('Sorter | shelf board','maple',(0,y,-.013),(1.19,.024,.253));box('Sorter | burnished nosing','brass',(0,y+.005,.111),(1.19,.028,.010))
for row in range(3):
    floor=.813+row*.232
    for i in range(1,5):
        x=-.593+i*.237
        prism('Sorter | scooped pigeonhole partition','walnut',[(-.132,floor),(.109,floor),(.106,floor+.038),(.079,floor+.054),(.058,floor+.095),(.054,floor+.189),(.039,floor+.211),(-.132,floor+.211)],(x-.006,x+.006),'x',.001)
    for col in range(5):
        if (row*5+col)%4==2: continue
        x=-.473+col*.237;ht=.03+.014*((row*3+col*2)%5);oz=.033+.008*((col+row)%3)
        box('Dockets | compressed folios','buff' if (col+row)%2 else 'bone',(x,floor+ht/2,oz-.044),(.194,ht,.175),.003)
        box('Dockets | cloth wrapper','sage' if col%2 else 'binding',(x,floor+ht+.004,oz-.038),(.201,.009,.185),.001)
        box('Dockets | fore-edge tab','bone',(x+.04,floor+ht+.003,oz+.060),(.062,.007,.023),.0008)
for i in range(2):
    for j in range(2):
        x=(-.29,.29)[i];y=.247+j*.287
        box('Drawer | recessed reveal','dark',(x,y,.144),(.569,.266,.012))
        box('Drawer | raised front','maple',(x,y,.151),(.549,.247,.022),.006)
        box('Drawer | brass card frame','brass',(x,y+.049,.167),(.173,.064,.012));box('Drawer | cream index slip','bone',(x,y+.051,.174),(.144,.042,.006))
        stamp('Index | accession number','binding',f'04-{1+j*2+i:02}',x,y+.051,.17725,.022)
        pp=[(x-.093,y-.045),(x-.090,y-.029),(x-.059,y-.007),(x+.059,y-.007),(x+.089,y-.029),(x+.093,y-.045)]
        prism('Drawer | shell pull','brass',pp,(.166,.190),bevel=.003)
box('Bureau | writing lip','walnut',(0,.761,.008),(1.306,.052,.336),.008)
box('Bureau | bevel crown','maple',(0,1.566,-.013),(1.306,.080,.301),.010)
box('Bureau | brass accession rail','brass',(0,1.560,.142),(1.234,.027,.010))

# Brass routing tabs, thumb-worn drawer stops and stacked ledger edges.
for j in range(3):
    for k in range(5):
        x=-.473+k*.237;y=.806+.232*j
        box('Sorter | brass ticket pocket','iron',(x,y,.119),(.107,.034,.009),0)
        box('Sorter | insert','cream',(x,y,.124),(.087,.023,.003),0)
        box('Sorter | route stripe','wine' if (k+2*j)%3 else 'teal',(x-.024,y,.126),(.016,.021,.002),0)

family('SealedFilmVault','crimson-film-vault',(0,0,0),True)
# Low, gasketed film store with circular drum, locking dogs and ventilated canister drawers.
box('Safe | recessed foot','dark',(0,.050,0),(1.10,.10,.256),.013)
prism('Safe | armored shell','wine',[(-.582,.088),(.582,.088),(.582,1.42),(.508,1.525),(-.508,1.525),(-.582,1.42)],(-.148,.108),bevel=.017)
for x in [-.523,.523]:
    box('Safe | rolled corner protection','iron',(x,.744,.116),(.057,1.295,.035),.010)
    for y in [.186,.743,1.323]:lathe('Safe | drive stud','zinc',(x,y,.136),(0,0,1),[(0,.012),(.005,.011)],6)
for side in [-1,1]:
    x=side*.242
    for i in range(2):
        y=.238+i*.212
        box('Magazine | shadow line','rubber',(x,y,.116),(.448,.194,.014))
        box('Magazine | can drawer','wine',(x,y,.129),(.430,.174,.025),.010)
        for dx in [-.153,-.113,.113,.153]: box('Magazine | vent slit','dark',(x+dx,y+.026,.143),(.013,.065,.005))
        tube('Magazine | bent wire bail','zinc',[(x-.069,y-.042,.144),(x-.069,y-.041,.169),(x-.053,y-.041,.177),(x+.053,y-.041,.177),(x+.069,y-.041,.166),(x+.069,y-.041,.144)],.006,7)
xc=-.12;yc=1.026
lathe('Drum | rolled pressure seal','iron',(xc,yc,.108),(0,0,1),[(0,.309),(.022,.322),(.039,.321),(.043,.292)],32,True)
lathe('Drum | dished face','red',(xc,yc,.145),(0,0,1),[(0,.284),(.01,.287),(.028,.264),(.033,.239),(.032,.171),(.041,.151),(.046,.071)],32,True)
for i in range(6):
    a=i*tau/6;x=xc+.289*cos(a);y=yc+.289*sin(a)
    lathe('Drum | closure dog','brass',(x,y,.147),(0,0,1),[(0,.021),(.016,.020)],6)
for i in range(3):
    a=i*tau/3+.28;tube('Lock | three-armed dog lever','zinc',[(xc,yc,.186),(xc+.132*cos(a+.15),yc+.132*sin(a+.15),.209),(xc+.180*cos(a),yc+.180*sin(a),.204)],.013,8)
lathe('Lock | triangular keeper','brass',(xc,yc,.190),(0,0,1),[(0,.043),(.023,.039)],6)
dial('Humidity register',.324,1.13,.144,.086)
box('Inspection plate','brass',(.328,.921,.120),(.189,.090,.019),.004)
stamp('Inspection plate | vault serial','dark','06-19',.328,.939,.1305,.022)
for i in range(2):box('Inspection plate | engraved bars','dark',(.31,.901+i*.012,.131),(.100-i*.017,.004,.002),0)
box('Dry vault | vent recess','dark',(0,1.425,.115),(.70,.079,.016),.009)
for i in range(15):box('Dry vault | punched ribs','wine',((i-7)*.045,1.425,.124),(.014,.075,.008),.001)

# Twin knuckles with a shared bronze pintle; indexed dial around lock wheel.
for y in [.827,1.216]:
    for j in [-1,0,1]:
        lathe('Vault | hinge barrel','zinc' if j==0 else 'iron',(-.442,y+.055*j,.157),(0,1,0),[(-.026,.023),(.026,.023)],10,True)
    lathe('Vault | through pin','brass',(-.442,y,.157),(0,1,0),[(-.091,.014),(.091,.014)],8)
    box('Vault | hinge strap','brass',(-.410,y,.158),(.072,.042,.014),0)
for i in range(24):
    a=i*tau/24
    r=.203 if i%3 else .192
    tube('Wheel | calibration stroke','brass' if i%3 else 'cream',[(xc+r*cos(a),yc+r*sin(a),.183),(xc+.221*cos(a),yc+.221*sin(a),.183)],.0035,4)
for k in range(4):
    x=.242 if k%2 else -.242;y=.237+(k//2)*.212
    box('Magazine | embossed strip','brass',(x,y+.038,.145),(.117,.043,.009),0)
    stamp('Magazine | exposure','dark',f'0{k+1}',x,y+.038,.150,.025)

family('RoofInspectionCover','roof-weather-port',(1.65,0,1.15))
# Pressed and folded rain hood, open from below. The metal is not a solid wedge.
prism('Weather flange | clipped plate','zinc',[(-.367,-.132),(-.339,-.16),(.339,-.16),(.367,-.132),(.367,.132),(.334,.16),(-.334,.16),(-.367,.132)],(-.004,.019),bevel=.003)
box('Port | recessed throat','dark',(0,-.005,.032),(.608,.249,.026),.010)
profile=[(.040,-.118),(.074,-.114),(.168,.035),(.177,.070),(.166,.096),(.090,.134),(.038,.136)]
for x in [-.302,.302]:prism('Canopy | folded end cheek','teal',profile,(x-.010,x+.010),'x',.002)
# Roof skin is swept along the folded upper edge only, leaving grille and drip lip unobstructed.
prism('Canopy | rolled brow','teal',[(.040,.136),(.091,.135),(.168,.098),(.180,.071),(.176,.047),(.164,.045),(.165,.069),(.157,.088),(.089,.123),(.042,.123)],(-.315,.315),'x',.002)
for i in range(5):
    h=-.103+i*.043
    prism('Port | hooked chevron baffle','zinc',[(.041,h+.008),(.077,h+.022),(.110,h-.008),(.109,h-.021),(.102,h-.020),(.101,h-.011),(.075,h+.012),(.041,h+.001)],(-.286,.286),'x',.0009)
for x in [-.336,.336]:
    for y in [-.113,.113]:lathe('Flange | captive fastener','brass',(x,y,.018),(0,0,1),[(0,.015),(.003,.017),(.009,.013)],6)
for x in [-.202,.202]:
    tube('Hood | hemmed stiffener','steel',[(x,.141,.044),(x,.139,.090),(x,.100,.169),(x,.077,.176)],.0035,6)

# Mesh insect screen under the weather brow and the folded copper drip edge.
for i in range(-10,11):
    tube('Vent | vertical screen','iron',[(i*.026,-.106,.049),(i*.026,.104,.049)],.0018,5)
for y in [-.088,-.042,.004,.050,.096]:
    tube('Vent | woven crossing','steel',[(-.281,y,.052),(.281,y,.052)],.0016,5)
tube('Vent | rolled drip bead','copper',[(-.316,.049,.174),(.316,.049,.174)],.004,9)
for s in [-1,1]:
    for y in [-.113,.113]:
        box('Bolt | milled slot','dark',(s*.336,y,.028),(.018,.003,.002),0)

family('AnnexSlingCart','annex-intake-furniture',(3.1,0,0))
# Mail carrier: load-bearing crossed frame, swivel forks and a sagging sewn sling.
def caster(x,z,r=.069):
    lathe('Caster | soft tread','rubber',(x,r,z),(1,0,0),[(-.026,r*.84),(-.022,r),(.022,r),(.026,r*.84)],16,True)
    for side in [-1,1]:
        q=x+side*.032
        prism('Caster | trailing fork','zinc',[(z-.014,r-.013),(z+.018,r-.016),(z+.044,r+.056),(z+.035,r+.082),(z+.012,r+.080)],(q-.004,q+.004),'x',.001)
        lathe('Caster | rolled hub','brass',(q,r,z),(side,0,0),[(-.002,.029),(.005,.026),(.008,.013)],10)
    lathe('Caster | swivel race','iron',(x,r+.075,z+.024),(0,1,0),[(0,.039),(.010,.041),(.024,.023)],12)
for x in [-.432,.432]:
    for z in [-.165,.165]:caster(x,z)
for z in [-.162,.162]:
    for s in [-1,1]:tube('Underframe | scissors','zinc',[(s*.433,.168,z),(s*.395,.225,z),(-s*.385,.793,z),(-s*.436,.838,z)],.014,9)
    lathe('Underframe | friction pivot','brass',(0,.515,z),(0,0,1),[(-.020,.029),(.021,.029)],10)
for x in [-.440,.440]:
    tube('Rim | rolled end tube','iron',[(x,.824,-.187),(x,.853,-.187),(x,.873,-.166),(x,.873,.166),(x,.853,.187),(x,.824,.187)],.016,8)
for z in [-.185,.185]:tube('Rim | load rail','iron',[(-.440,.842,z),(.440,.842,z)],.016,10)
# Double-walled open bag. Cloth changes profile across its span, with a narrow lip and visible inside.
for s in [-1,1]:
    xs=[-.388,-.313,-.21,-.11,0,.11,.21,.313,.388]; spans=[]
    for k,x in enumerate(xs):
        t=abs(x)/.388;dip=(1-t*t);ripple=.012*cos(k*2.1)
        spans.append([(x,.824-.064*dip,s*.18),(x*.96,.710-.072*dip,s*(.183+ripple)),(x*.86,.372-.049*dip,s*(.127+ripple)),(x*.82,.315-.022*dip,s*.103)])
    vs=[v for span in spans for v in span]; faces=[(k*4+j,k*4+j+1,(k+1)*4+j+1,(k+1)*4+j) for k in range(8) for j in range(3)]
    mesh('Carrier | draped canvas side','linen',vs,faces)
    tube('Carrier | stitched welting','binding',[a[0] for a in spans],.010,7)
    for x in [-.310,.310]:
        tube('Carrier | leather hanging loop','binding',[(x,.74,s*.188),(x,.823,s*.196),(x,.851,s*.183),(x,.845,s*.167),(x,.793,s*.165)],.013,6)
for s in [-1,1]:
    prism('Carrier | end gusset','binding',[(-.178,.82),(.178,.82),(.119,.407),(.100,.322),(-.100,.322),(-.119,.407)],(s*.338,s*.366),'x',.003)
box('Carrier | floor board','binding',(0,.326,0),(.662,.037,.211),.005)
for i in range(5):
    x=(i-2)*.122;h=.428+.038*sin(i*2.5)
    box('Carrier | buff dispatch packet','buff' if i%2==0 else 'sage',(x,.334+h/2,.011*sin(i*2)),(.105,h,.236),.004)
    box('Carrier | packet label','bone',(x,.337+h,.011*sin(i*2)),(.053,.008,.13),.001)

for side in [-1,1]:
    z=side*.198
    for x in [-.31,.31]:
        lathe('Loop | clinched rivet','brass',(x,.779,z),(0,0,side),[(0,.010),(.005,.009)],8)
    for j in range(-9,10):
        x=j*.032;y=.74+.064*(x/.388)**2
        tube('Sling | running stitch','bone',[(x-.009,y,z*.951),(x+.008,y,z*.951)],.0017,4)
    box('Sling | mail tag','binding',(.188,.618,side*.187),(.16,.073,.009),0)
    box('Sling | laundry slip','buff',(.188,.619,side*.193),(.139,.057,.005),0)
    for j in range(3):box('Slip | ruling','iron',(.188,.633-j*.014,side*.196),(.095-j*.019,.004,.002),0)

family('AnnexAidStand','annex-intake-furniture',(4.5,0,0))
# Medical dressing stand: freestanding kidney basin, enamel shelving, folded towels and bottles.
for x in [-.342,.342]:
    for z in [-.163,.163]:
        caster(x,z,.049);tube('Dressing stand | tubular post','zinc',[(x,.14,z+.024),(x,.84,z+.024)],.015,9)
for y in [.211,.501,.837]:
    box('Stand | hemmed tray','teal',(0,y,0),(.741,.037,.400),.010)
    for z in [-.195,.195]:box('Tray | protective lip','zinc',(0,y+.026,z),(.735,.028,.012),.002)
for i in range(3):
    x=-.135+.007*i;y=.251+i*.049
    box('Linen | folded towel','bone' if i!=1 else 'sage',(x,y,.01),(.377,.048,.276),.010)
    tube('Linen | rolled front hem','linen',[(x-.166,y+.004,.147),(x+.166,y+.004,.147)],.005,6)
for i,x in enumerate([-.241,-.115,.008,.153]):
    r=.041+.004*(i%2);y=.521
    lathe('Bottles | amber apothecary glass','copper',(x,y,-.035),(0,1,0),[(0,r*.83),(.009,r),(.135,r),(.158,r*.52),(.176,r*.47)],12,True)
    lathe('Bottles | porcelain stopper','cream',(x,y+.175,-.035),(0,1,0),[(0,r*.47),(.010,r*.56),(.021,r*.54)],10)
    box('Bottles | front label','bone',(x,y+.075,.005),(.049,.052,.006))
# Revolved asymmetric kidney bowl, including inside and rolled return edge.
profile=[(.0,.41),(.014,.63),(.057,.93),(.075,1.0),(.081,.987),(.077,.947),(.060,.90),(.020,.61),(.010,.39)]
vs=[];n=36
for h,r in profile:
    for i in range(n):
        a=tau*i/n;k=.23*max(0,sin(a))**4*max(0,1-2.6*abs(cos(a)))
        vs.append((-.073+.214*r*cos(a),.857+h,.008+.120*r*(sin(a)-k*1.75)))
fs=[tuple(range(n)),tuple(range((len(profile)-1)*n,len(profile)*n))]+[(k*n+i,k*n+(i+1)%n,(k+1)*n+(i+1)%n,(k+1)*n+i) for k in range(len(profile)-1) for i in range(n)]
mesh('Dressing stand | kidney basin','steel',vs,fs,smooth=True)
for z in [-.144,.144]:tube('Push handle | cranked upright','zinc',[(.317,.839,z),(.325,.912,z),(.361,.951,z),(.371,.957,z)],.011,8)
tube('Push handle | insulated grip','teal',[(.372,.957,-.15),(.372,.957,.15)],.017,10)

# The permanent frame replaces the complete generated wall slice, not just its trim.
# Keep the winding leaf, its animation and the closed-door collision independent.
for name,half,annex,station in [('RegistryPortal',1.20,False,(-1.8,2.8,0)),('TransferPortal',1.80,True,(1.8,2.8,0))]:
    family(name,'facility-portal-casings',station)
    slab='sage' if annex else 'maple'; trim='teal' if annex else 'walnut'
    for s in [-1,1]:
        w=half-.72; xc=s*(.72+w/2)
        # A stepped reveal surrounds the access opening; every body has a reverse face.
        box('Partition | solid return',slab,(xc,1.64,0),(w,3.28,.314),.002)
        for face in [-1,1]:
            z=face*.160
            box('Partition | plinth',trim,(xc,.087,z),(w,.174,.018),.003)
            box('Partition | chair rail',trim,(xc,1.05,z),(w,.060,.016),.003)
            box('Partition | inset lower panel',trim,(xc,.604,z),(w-.034,.820,.010),.002)
            box('Partition | raised field',slab,(xc,.607,z+face*.010),(w-.105,.715,.015),.009)
            # Shape profile is swept vertically in plan. Outside lip sits on the painted wall.
            section=[(.676,-.100),(.693,-.145),(.704,-.153),(.704,-.170),(.722,-.180),(.732,-.176),(.736,-.183),(.764,-.185),(.784,-.173),(.807,-.172),(.811,-.159),(.790,-.154),(.790,-.101)]
            prism('Jamb | rebated casing',trim,[(s*x,-face*d) for x,d in section],(.009,2.478),'y')
            box('Jamb | block foot',trim,(s*.750,.113,face*.145),(.142,.220,.086),.005)
            box('Jamb | return rosette',trim,(s*.745,2.500,face*.148),(.143,.136,.080),.005)
            lathe('Jamb | concentric corner boss','brass',(s*.745,2.5,face*.187),(0,0,face),[(0,.042),(.005,.045),(.011,.036),(.015,.027)],12)
        box('Jamb | painted stop',trim,(s*.704,1.236,0),(.055,2.472,.228),.004)
    box('Partition | head infill',slab,(0,2.933,0),(1.44,.694,.314),.002)
    box('Head | lintel core',trim,(0,2.524,0),(1.486,.17,.289),.004)
    for face in [-1,1]:
        for y,h,d,w,finish in [(2.463,.033,.026,1.479,trim),(2.493,.029,.022,1.474,slab),(2.530,.060,.031,1.486,trim),(2.578,.030,.047,1.646,trim),(2.603,.017,.055,1.664,'brass')]:
            box('Head | stepped architrave',finish,(0,y,face*(.156+d/2)),(w,h,d),.002)
        for sign in [-1,1]:
            # Fluted inlay and a corner ornament shaped like the clock at 17:59.
            x=sign*.748
            box('Jamb | inlaid line','brass',(x,1.347,face*.186),(.008,2.161,.005),0)
            for j in range(12):
                a=j*tau/12
                lathe('Rosette | hour stud','cream' if j in (0,6) else 'iron',(sign*.745+.029*sin(a),2.5+.029*cos(a),face*.201),(0,0,face),[(0,.0038),(.004,.0038)],5)
            tube('Rosette | minute','iron',[(sign*.745,2.5,face*.203),(sign*.745-.003,2.524,face*.203)],.002,5)
            tube('Rosette | hour','iron',[(sign*.745,2.5,face*.203),(sign*.745,2.484,face*.203)],.0025,5)
            for y in [.04,.181]:
                for x in [.714,.782]:lathe('Foot | brass rivet','brass',(sign*x,y,face*.188),(0,0,face),[(0,.007),(.004,.006)],6)
        # Keep the area at y=2.80 clear: the live room-name sign occupies that face.

# Save the native scene first. Site-specific mounting directions are recorded on the roots.
for name,(coll,origin) in layouts.items():
    origin['runtime_file']=files[name]+'.glb';origin['runtime_root']=name;origin['units']='metres'
bpy.context.scene.unit_settings.system='METRIC'
for screen in bpy.data.screens:
    for area in screen.areas:
        if area.type=='VIEW_3D':
            space=area.spaces.active;space.shading.color_type='MATERIAL';space.region_3d.view_distance=9
            space.region_3d.view_location=(.65,.75,1.13)
            space.region_3d.view_rotation=Vector((-.15,1,-.24)).to_track_quat('-Z','Y')
bpy.ops.wm.save_as_mainfile(filepath=str(BLEND),compress=True)

# Assembly to compact export. Each material group shares one physically based response;
# the modeled finish colors survive in the byte color stream, not dozens of draw calls.
runtime={};finishm={c:material('Facility '+c,(1,1,1,1),c) for c in CLASS}
for name,components in parts.items():
    verts=[];faces=[];smooth=[];colors=[];indices=[]; response=[]
    for o,finish in components:
        cls,h=FINISH[finish]
        if cls not in response:response.append(cls)
        d=o.data;off=len(verts);verts.extend(v.co[:] for v in d.vertices)
        # Slight batch-to-batch pigment/metal variation, never per-triangle noise.
        color=rgba(h);tone=.966+.067*(crc32(o.name.encode())%1000)/999
        colors.extend([tuple(min(1,v*tone) for v in color[:3])+(1,)]*len(d.vertices))
        for poly in d.polygons:
            faces.append(tuple(off+i for i in poly.vertices));smooth.append(poly.use_smooth);indices.append(response.index(cls))
    d=bpy.data.meshes.new(name+' | fitted skin');d.from_pydata(verts,[],faces);d.update()
    for cls in response:d.materials.append(finishm[cls])
    # Bake only short-range contact shading from the actual assembly. It grounds
    # the castings, drawers and fabric folds without adding tessellation or maps.
    tree=BVHTree.FromPolygons(verts,faces);occluded=[];radius=.065;samples=10
    hemi=[(sqrt((k+.5)/samples)*cos(k*2.39996),sqrt((k+.5)/samples)*sin(k*2.39996),sqrt(1-(k+.5)/samples)) for k in range(samples)]
    for vert,color in zip(d.vertices,colors):
        normal=vert.normal.copy();u=normal.orthogonal().normalized();v=normal.cross(u);base=vert.co+normal*.0008
        contact=0
        for dx,dy,dz in hemi:
            dist=tree.ray_cast(base,u*dx+v*dy+normal*dz,radius)[3]
            if dist is not None:contact+=1-dist/radius
        shade=1-.36*contact/samples
        occluded.extend((color[0]*shade,color[1]*shade,color[2]*shade,1))
    attr=d.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='POINT');d.color_attributes.active_color=attr
    attr.data.foreach_set('color',occluded)
    for i,poly in enumerate(d.polygons):poly.material_index=indices[i];poly.use_smooth=smooth[i]
    o=bpy.data.objects.new(name,d);bpy.context.scene.collection.objects.link(o);runtime[name]=o
    o['authored_components']=len(components);o['mount_units']='metres'
for file in dict.fromkeys(files.values()):
    bpy.ops.object.select_all(action='DESELECT')
    for name,o in runtime.items():
        if files[name]==file:o.select_set(True);bpy.context.view_layer.objects.active=o
    result=bpy.ops.export_scene.gltf(filepath=str(ENV/(file+'.glb')),export_format='GLB',use_selection=True,export_extras=True,export_yup=True,export_animations=False,export_cameras=False,export_lights=False,export_texcoords=False,export_vertex_color='ACTIVE')
    if result!={'FINISHED'}:raise RuntimeError('Export failed '+file)
    print('FACILITY_EXPORT',file,[(name,len(parts[name])) for name in parts if files[name]==file])
