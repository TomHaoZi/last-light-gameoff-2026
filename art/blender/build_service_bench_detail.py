"""Author LAST LIGHT service-bench assets. Run one background Blender job at a time.
Inputs are immutable: original project hand master, workstation GLBs, and Will Evarts'
CC0 Pipe Wrench (Poly Haven). No network, rendering or external textures required.
"""
from math import pi, tau, sin, cos, exp, radians
from pathlib import Path

import bpy
import bmesh
from mathutils import Vector
from mathutils.bvhtree import BVHTree
from mathutils.geometry import barycentric_transform

ROOT = Path(__file__).resolve().parents[2]
MASTER = ROOT / 'art/blender'
ENV = ROOT / 'dist/3d/assets/env'
HANDS = ROOT / 'dist/3d/assets/janitor'
V = Vector
brass, light, copper = 'a38a56', 'd9c9a2', '97664a'
steel, iron, red = '848e89', '383f40', 'ac533d'

def game(p):
    x, y, z = p
    return (x, -z, y)

def color(hexcode):
    s = [int(hexcode[i:i+2], 16)/255 for i in (0,2,4)]
    return [v/12.92 if v < .04045 else ((v+.055)/1.055)**2.4 for v in s]+[1.]

def finish(name, metallic, rough):
    m = bpy.data.materials.new(name)
    m.use_nodes = True
    p = m.node_tree.nodes.get('Principled BSDF')
    p.inputs['Metallic'].default_value = metallic
    p.inputs['Roughness'].default_value = rough
    col = m.node_tree.nodes.new('ShaderNodeVertexColor'); col.layer_name = 'Finish'
    m.node_tree.links.new(col.outputs['Color'], p.inputs['Base Color'])
    return m

class Batch:
    """Hand-profiled shells, hollow annuli and chased outlines; no intersecting cube stamps."""
    def __init__(self, coords=game):
        self.xyz = coords; self.v = []; self.f = []; self.paint = []; self.smooth = []

    def face(self, corners, smooth=False):
        self.f.append(tuple(corners)); self.smooth.append(smooth)

    def rings(self, rows, shades, close=False, cap=False, smooth=True):
        k, n = len(self.v), len(rows[0])
        for row, shade in zip(rows, shades):
            assert len(row)==n
            self.v.extend(self.xyz(p) for p in row); self.paint.extend(color(shade)*n)
        for j in range(len(rows) if close else len(rows)-1):
            a=k+n*j; b=k+n*((j+1)%len(rows))
            for i in range(n):
                self.face((a+i,a+(i+1)%n,b+(i+1)%n,b+i), smooth)
        if cap:
            self.face(reversed(range(k,k+n))); self.face(range(k+n*(len(rows)-1),k+n*len(rows)))

    def tube(self, path, radii, tint, n=10, up=(0,0,1), cap=True):
        pts=list(map(V,path)); rows=[]
        for j,p in enumerate(pts):
            axis=(pts[min(len(pts)-1,j+1)]-pts[max(0,j-1)]).normalized(); a=axis.cross(V(up))
            if a.length < .001: a=axis.cross(V((0,1,0)))
            a.normalize(); b=axis.cross(a); r=radii[j] if isinstance(radii,list) else radii
            u,v=(r,r) if isinstance(r,(float,int)) else r
            rows.append([p+a*(u*cos(tau*i/n))+b*(v*sin(tau*i/n)) for i in range(n)])
        self.rings(rows,[tint]*len(rows),cap=cap)

    def turn(self, center, u, v, profile, n=48, close=False, cap=False):
        c=V(center); a=V(u); b=V(v); axis=a.cross(b); rows=[]; shades=[]
        for r,depth,shade in profile:
            rows.append([c+axis*depth+r*(cos(tau*i/n)*a+sin(tau*i/n)*b) for i in range(n)]); shades.append(shade)
        self.rings(rows,shades,close,cap)

    def build(self, name, mat):
        mesh=bpy.data.meshes.new(name); mesh.from_pydata(self.v,[],self.f); mesh.update()
        mesh.materials.append(mat)
        mesh.polygons.foreach_set('use_smooth',self.smooth)
        attr=mesh.color_attributes.new(name='Finish',type='BYTE_COLOR',domain='POINT')
        attr.data.foreach_set('color',self.paint); mesh.color_attributes.active_color=attr
        obj=bpy.data.objects.new(name,mesh); bpy.context.collection.objects.link(obj); return obj

def imported(filename):
    bpy.ops.wm.read_factory_settings(use_empty=True)
    bpy.ops.import_scene.gltf(filepath=str(ENV / filename),import_pack_images=True)

def save(name, target, author):
    sc=bpy.context.scene; sc.unit_settings.system='METRIC'; sc['provenance']=author
    bpy.context.preferences.filepaths.save_version=0
    # Give packed images portable names even when a legacy master had a temporary URI.
    for i in bpy.data.images:
        if i.packed_file:
            # filepath_raw changes the portable reference without reloading pixels
            # from the long-deleted temporary file that the original sculpt used.
            ext='.jpg' if bytes(i.packed_file.data[:3])==b'\xff\xd8\xff' else '.png'
            i.filepath_raw='//'+i.name+ext
            for pf in i.packed_files:pf.filepath=i.filepath_raw
    bpy.ops.wm.save_as_mainfile(filepath=str(MASTER/(name+'.blend')),compress=True,relative_remap=False)
    bpy.ops.export_scene.gltf(filepath=str(target/(name+'.glb')),export_format='GLB',export_yup=True,
        export_morph=True,export_morph_normal=False,export_cameras=False,export_lights=False,
        export_animations=False,export_extras=True,export_copyright=author)

def attach_world(child,parent):
    bpy.context.view_layer.update(); child.parent=parent; child.matrix_parent_inverse=parent.matrix_world.inverted()

def split_cuff(gear):
    # Cuff, case and dial were baked together in the original. Separate entire
    # connected islands (not a slice through a surface) at the cuff binding.
    other=gear.copy(); other.data=gear.data.copy(); bpy.context.collection.objects.link(other)
    for obj,keep_cuff in [(other,True),(gear,False)]:
        bm=bmesh.new();bm.from_mesh(obj.data);todo=set(bm.verts);delete=[]
        while todo:
            first=todo.pop(); stack=[first]; island=[first]
            while stack:
                v=stack.pop()
                for e in v.link_edges:
                    w=e.other_vert(v)
                    if w in todo: todo.remove(w);stack.append(w);island.append(w)
            if (max(v.co.y for v in island)<-.0145)!=keep_cuff: delete.extend(island)
        bmesh.ops.delete(bm,geom=delete,context='VERTS');bm.to_mesh(obj.data);bm.free()
    other.name='Janitor | bound cuff and sleeve seams';return other

def sculpt_hand(hand):
    # Sculpt the wear pads into the actual skin, with tapered valleys between
    # the phalanges. Offset along each POSED surface normal rather than the rest
    # normal: closed fingers retain the same outward cushion and grip clearance.
    me=hand.data;keys=me.shape_keys.key_blocks; basis=keys[0]; skin={i for f in me.polygons if f.material_index==0 for i in f.vertices}
    fields=[]
    for x,y,dx,dy,rad in [(-.028,.091,-.012,.080,.010),(-.008,.096,-.001,.087,.0105),(.0125,.093,.008,.080,.0098),(.0305,.084,.014,.067,.0082)]:
        for t,level in ((.17,.0009),(.54,.0007),(.88,.00085)):
            fields.append((x+t*dx,y+t*dy,rad*.69,.009,level))
        fields.append((x*.88,y-.007,rad,.010,.00125))
    fields += [(-.026,.041,.010,.021,.00115),(.025,.050,.010,.025,.00095)]
    amounts={}
    for i in skin:
        x,y,z=basis.data[i].co; n=me.vertices[i].normal
        if n.z < -.22:
            val=sum(h*exp(-((x-cx)/rx)**2-((y-cy)/ry)**2) for cx,cy,rx,ry,h in fields)*(-n.z)**2
        elif n.z > .22:
            # Give the metacarpal broad planes rather than four hard parallel
            # cords; narrower negative channels interrupt each long highlight.
            t=max(0,min(1,(y-.026)/.066));fade=sin(pi*t)**1.15
            val=0
            for end in [-.027,-.008,.0125,.0305]:
                dx=x-end*(.39+.59*t)
                val+=fade*(.00068*exp(-(dx/.0051)**2)-.00028*exp(-((dx-.0046)/.0021)**2))
            # Blend the bony wrist prominence into the long side of the hand.
            val=(val-.0012*exp(-((x-.022)/.0075)**2-((y-.004)/.011)**2))*n.z**2
        else:continue
        if abs(val)>1e-6: amounts[i]=val
    assert len(amounts)>150
    normals=[key.normals_vertex_get() for key in keys]
    for key,arr in zip(keys,normals):
        for i,h in amounts.items(): key.data[i].co+=h*V(arr[i*3:i*3+3])
    for i in amounts:me.vertices[i].co=basis.data[i].co
    return len(amounts)

def finger_binding(hand, mat):
    # The free index wears a cloth splint wrap. Project each point FROM the
    # phalanx interior, not across from the neighbouring middle finger. Carry
    # its surface coordinates into each key instead of guessing joint angles.
    mesh=hand.data; mesh.calc_loop_triangles()
    tris=[tuple(t.vertices) for t in mesh.loop_triangles if t.material_index==0]
    keys=mesh.shape_keys.key_blocks; rest=[p.co.copy() for p in keys[0].data]
    tree=BVHTree.FromPolygons(rest,tris,all_triangles=True); bindings=[]
    rows=[]; shades=[]; n=44
    profiles=[(-.0065,.0002,'91896b'),(-.0060,.00072,'b2a27b'),(-.0052,.00085,'b8a980'),(-.0021,.00082,'b2a482'),
              (.0008,.00069,'ae9f7b'),(.0013,.00098,'9a906c'),(.0018,.00135,'c6ba95'),(.00245,.00141,'b7af8d'),
              (.0054,.0012,'bdb595'),(.0077,.00092,'b6ad89'),(.0081,.00042,'958f71')]
    for j,(dy,thickness,shade) in enumerate(profiles):
        ring=[]
        for i in range(n):
            a=-tau*i/n; y=.115+dy+.00185*cos(a+.4)+.00033*sin(3*a+j*.11)
            f=(y-.091)/.08; center=V((-.028-.012*f,y,.005+.004*sin(pi*f)-.020*f*f))
            hit,normal,idx,_=tree.ray_cast(center,V((cos(a),0,sin(a))),.030)
            assert hit is not None
            height=thickness+.00011*cos(9*a+j*.5)
            ring.append(hit+height*normal);bindings.append((hit,tris[idx],height))
        rows.append(ring);shades.append(shade)
    b=Batch(tuple);b.rings(rows,shades);obj=b.build('Free index | spiral linen binding',mat)
    obj.shape_key_add(name='Rest')
    for key in list(keys)[1:]:
        k=obj.shape_key_add(name=key.name)
        for p,(hit,inds,h) in zip(k.data,bindings):
            a,b,c=(key.data[i].co for i in inds)
            p.co=barycentric_transform(hit,*(rest[i] for i in inds),a,b,c)+(b-a).cross(c-a).normalized()*h
    return obj

def sleeve_patch(sleeve,mat):
    g=Batch(tuple)
    def surface(x,y,h):
        hit,p,n,_=sleeve.ray_cast(V((x,y,.095)),V((0,0,-1)),distance=.20)
        assert hit,(x,y); return p+V((0,0,h))
    # Skewed lozenge repair conforms to the folded outer sleeve. Several rings
    # ease the turned-under edge into a raised herringbone darn at the centre.
    xy=[(-.012,-.095),(-.007,-.099),(.014,-.095),(.020,-.090),(.015,-.072),(.008,-.070),(-.012,-.075)]
    cx=sum(x for x,y in xy)/len(xy); cy=sum(y for x,y in xy)/len(xy)
    rows=[[surface(cx+(x-cx)*f,cy+(y-cy)*f,h) for x,y in xy] for f,h in [(1,.0005),(.94,.00115),(.64,.00145),(.33,.0016),(.06,.0017)]]
    g.rings(rows,['283e3d','6b7362','546858','546453','5b6859'],cap=False)
    g.face(range(len(g.v)-len(xy),len(g.v)))
    for j,((xa,ya),(xb,yb)) in enumerate(zip(xy,xy[1:]+xy[:1])):
        for i in range(4):
            def seam(t,h): return surface(cx+.905*(xa+(xb-xa)*t-cx),cy+.905*(ya+(yb-ya)*t-cy),h)
            g.tube([seam((i+.05)/4,.0014),seam((i+.4)/4,.00175),seam((i+.74)/4,.0014)],.00031,'b7aa83',5)
    for row in range(5):
        y=-.089+row*.0027
        for side in [-1,1]:
            g.tube([surface(.003,y,.00172),surface(.003+side*.006,y+.0018,.0019),surface(.003+side*.008,y+.0021,.00165)],.00043,'b39d72' if row%2 else '948762',5)
    return g.build('Free cuff | herringbone repair',mat)

def seat_tool_grip(hand):
    """Correct only the closed grip against the actual held tool, in sculpt space."""
    from mathutils import Matrix as M
    # Three uses intrinsic XYZ rotations. Transform the actual GLB vertices into
    # the hand's Blender basis, including the wrapped shank, before the fit.
    axes=M.Rotation(pi/2,4,'X')
    fit=axes @ M.Translation((.0154,-.0292,-.112)) @ M.Rotation(.04,4,'X') @ M.Rotation(-.35,4,'Y') @ M.Rotation(1.73,4,'Z') @ M.Scale(.89,4) @ M.Translation((0,.123,0)) @ axes.inverted()
    old=set(bpy.data.objects);bpy.ops.import_scene.gltf(filepath=str(ENV/'roof-strike-wrench.glb'))
    imported=set(bpy.data.objects)-old
    tool=next(o for o in imported if o.type=='MESH');mesh=tool.data;mesh.calc_loop_triangles()
    to_sculpt=fit @ axes;to_tool=to_sculpt.inverted()
    tree=BVHTree.FromPolygons([axes.inverted() @ tool.matrix_world @ v.co for v in mesh.vertices],[tuple(t.vertices) for t in mesh.loop_triangles],all_triangles=True)
    # Cast inwards from outside each actual shaft cross-section. Nearest normals
    # on the scanned shank's folded lips are not reliable solid classifiers.
    key=hand.data.shape_keys.key_blocks['ToolGrip'];count=0;peak=0
    for p in key.data:
        q=to_tool @ p.co
        if not -.203<q.y<-.030:continue
        radial=V((q.x,0,q.z));r=radial.length
        if r < .00001 or r>.034:continue
        direction=radial/r;centre=V((0,q.y,0));hit,_,_,_=tree.ray_cast(centre+.045*direction,-direction,.045)
        target=r if hit is None else max(r,(hit-centre).length+.00035)
        # The canvas is a real helix, not a closed solid. Interpolate its
        # dressed superellipse into the actual shank near the feathered ends.
        if -.0805 < q.y < -.0433:
            rho=((abs(q.x)/.01675)**3.636+(abs(q.z)/.01015)**3.636)**(1/3.636)
            target=max(target,r+min(1,(q.y+.0805)/.003,(-.0433-q.y)/.003)*(r/rho-r))
        if target>r:
            delta=target-r;p.co=to_sculpt @ (q+direction*delta);count+=1;peak=max(peak,delta*.89)
    assert count>20 and peak<.015,(count,peak)
    print('ToolGrip contact corrections:',count,'peak metres:',peak,flush=True)
    for o in imported:bpy.data.objects.remove(o,do_unlink=True)
    bpy.ops.outliner.orphans_purge(do_recursive=True)

def make_hands():
    bpy.ops.wm.open_mainfile(filepath=str(ROOT/'art/characters/janitor.blend'))
    obj=bpy.data.objects; hand=obj['Janitor | callused hand']; sleeve=obj['Janitor | twill coverall, articulated folds']
    gear=obj['Janitor | stitched cuff, strap and watch dial']; cuff=split_cuff(gear)
    print('Sculpted palm vertices per pose:',sculpt_hand(hand),flush=True)
    seat_tool_grip(hand)
    worn=finish('Bench | burnished instrument fittings',.78,.34); cloth=finish('Bench | waxed linen and darned drill',.02,.88)
    g=Batch(tuple); cx,cy,cz=0,-.003,.0235
    # Cut an alternating scallop into the bezel rim, below the lip of the crystal.
    rows=[]; cols=[]; n=120
    for radius,z,groove,c in [(.01718,.0005,.00010,'777b72'),(.01768,.0008,.00049,'aaa799'),(.01758,.00132,.00047,'b4b5a5'),(.01699,.00178,.00007,'818a81')]:
        rows.append([(cx+(radius+groove*(i%2))*cos(tau*i/n),cy+(radius+groove*(i%2))*sin(tau*i/n),cz+z) for i in range(n)]);cols.append(c)
    g.rings(rows,cols,smooth=False)
    # Crown machined on a horizontal spindle; alternating teeth are a single continuous shell.
    rows=[]
    for x,r in [(.0182,.00175),(.0187,.00234),(.02045,.00237),(.0208,.00188)]:
        rows.append([(x,cy+(r+.00023*(i%2))*cos(tau*i/32),.0225+(r+.00023*(i%2))*sin(tau*i/32)) for i in range(32)])
    g.rings(rows,['62625b',brass,'bbab80',brass],cap=True,smooth=False)
    # Buckle and working tongue follow the side of the wrist away from the dial.
    g.tube([(-.029,-.0115,.009),(-.031,-.010,.0088),(-.0337,-.010,.002),(-.034,-.009,-.002),(-.034,.002,-.002),(-.033,.003,.002),(-.031,.002,.009),(-.029,.001,.0095)],.0011,steel,10,up=(1,0,0))
    g.tube([(-.034,-.0036,-.002),(-.0348,-.0038,.0025),(-.0315,-.0038,.0098)],.00069,light,8,up=(1,0,0))
    watch_detail=g.build('Janitor | scalloped bezel crown and buckle',worn)
    def empty(name):
        root=bpy.data.objects.new(name,None);bpy.context.collection.objects.link(root);root.empty_display_size=.03;return root
    left,right=empty('FreeHandAssembly'),empty('WatchHandAssembly')
    for source in [hand,cuff,sleeve]:
        linked=source.copy();linked.name='Free | '+source.name.split('|')[-1].strip();bpy.context.collection.objects.link(linked);linked.parent=left
    sleeve_patch(sleeve,cloth).parent=left
    finger_binding(hand,cloth).parent=left
    for part in [hand,cuff,sleeve,gear,obj['JanitorMinute'],obj['Janitor | nickel case'],watch_detail]: part.parent=right
    # Both editable hands sit apart on the bench. Runtime resets only the bench spacing.
    left.scale.x=-1;left.location.x=-.17;right.location.x=.17
    save('janitor-service-pair',HANDS,'LAST LIGHT original janitor character and service-bench refinements.')

def screw(g,x,y,z,size,phase=0):
    g.turn((x,y,z),(1,0,0),(0,1,0),[(size,0,iron),(size,.0016,steel),(size*.80,.0026,light)],16,cap=True)
    dx=size*.68*cos(phase);dy=size*.68*sin(phase)
    g.tube([(x-dx,y-dy,z+.00265),(x+dx,y+dy,z+.00265)],size*.093,'424343',5)

def pressure(g):
    c=(-.033,.208,.028)
    # Spun rear drum, folded-over bright lip and a gasket enclosing the dial.
    g.turn(c,(1,0,0),(0,1,0),[(.067,-.047,iron),(.075,-.044,'464b43'),(.078,-.037,'676955'),(.078,-.003,'767b68'),(.077,0,brass)],64,cap=True)
    g.turn(c,(1,0,0),(0,1,0),[(.077,.004,iron),(.079,.011,brass),(.077,.017,'bdab7c'),(.074,.021,light),(.071,.020,'6d705e'),(.0709,.016,iron)],72,close=True)
    # Fine copper siphon loops behind the face and clear of the valve lever.
    path=[(-.114,.089,-.004),(-.116,.112,-.007),(-.116,.131,-.021)]
    for i in range(34):
        a=-pi+tau*1.62*i/33
        path.append((-.093+.023*cos(a),.142+.021*sin(a),-.026-.013*i/33))
    path.extend([(-.077,.163,-.038),(-.063,.177,-.031),(-.050,.185,-.021)])
    g.tube(path,.0037,copper,12)
    for x,y,z in [(-.114,.098,-.004),(-.113,.105,-.005)]:
        g.turn((x,y,z),(1,0,0),(0,0,-1),[(.007,-.002,brass),(.008,-.001,light),(.008,.003,brass),(.0065,.004,brass)],6,cap=True)
    for i in range(3):
        a=radians(60+120*i); screw(g,c[0]+.074*cos(a),c[1]+.074*sin(a),.049,.0025,a)

def clock(g):
    # Side access hatch: bent louvre lips have open dark throats and a rolled back edge.
    for side in [-1,1]:
        for j in range(7):
            y=.102+j*.017; path=[]
            for i in range(11):
                f=i/10;s=sin(pi*f)**.54;z=-.082+.068*f
                path.append([(side*(.1095+d*s),y+dy*s,z) for d,dy in [(.0001,-.003),(.0022,-.003),(.0053,.0002),(.0050,.0026),(.0002,.0054)]])
            # rim tapers to 8% instead of collapsing all five corners to one vertex
            path[0]=[(side*(.1095+d*.08),y+dy*.08,-.082) for d,dy in [(.0001,-.003),(.0022,-.003),(.0053,.0002),(.005,.0026),(.0002,.0054)]]
            path[-1]=[(x,yy,-.014) for x,yy,_ in path[0]]
            if side<0:path=[r[::-1] for r in path]
            g.rings(path,['3e5652']*11,cap=True,smooth=False)
    # Side-by-side infeed rollers and exposed ends of the brass axles.
    for x in [-.073,.073]:
        g.turn((x,.093,.034),(0,1,0),(0,0,1),[(.004,-.011,brass),(.004,-.007,light),(.008,-.006,iron),(.009,-.004,'494843'),(.009,.004,'494843'),(.008,.006,iron),(.004,.007,brass),(.004,.010,light)],18,cap=True)
    for x in [-.087,.087]:
        for y in [.174,.236]:screw(g,x,y,.018 if y>.2 else .015,.0026,1.2+x*3)
    # Moving register: deep brass-tinted eyelet surrounds, not circles stuck in space.
    moving=Batch(); u=(1,0,0);v=V((0,.033,-.073)).normalized();normal=V(u).cross(v)
    for x in [-.064,.064]:
        for j in range(6):
            f=.12+.14*j;c=V((x,.107-.033*f,.015+.073*f))+normal*.00045
            moving.turn(c,u,v,[(.0027,0,'938563'),(.0025,.0003,'c9b88d'),(.00175,.00038,'80765e'),(.0015,.0001,'5c5546')],12,cap=True)
    return moving

def flow(g):
    # Rotameter glass edge in profile (no transmissive pass); nested, flared
    # bronze glands hold the inspection tube against the cream calibrated scale.
    u,v=(1,0,0),(0,0,-1)
    for y,s in [(.113,1),(.244,-1)]:
        g.turn((-.012,y,.035),u,v,[(.012,-.001*s,iron),(.014,.001*s,brass),(.014,.005*s,'ae9a70'),(.011,.006*s,steel),(.010,.008*s,'5e766f')][::s],18,cap=True)
    # Thin crescent-shaped glass, open toward the moving red flag, striped specular edge.
    for side in [-1,1]:
        path=[]
        for i in range(11):
            t=i/10; r=.008+.0015*t; path.append([(-.012+side*r*cos(a),.120+t*.116,.034+r*sin(a)) for a in (-1.22,-.7,-.20,.23,.64)])
        if side>0: path=[row[::-1] for row in path]
        g.rings(path,['88a39a']*11,smooth=True)
    for y in [.112,.243]:
        for x in [-.050,.032]:screw(g,x,y,.021,.0031,1.0 if x>0 else -.4)
    # U-shaped service return with two unions, unmistakable silhouette above the bypass spool.
    path=[(.067,.192,-.02),(.067,.204,-.02),(.065,.210,-.021),(.060,.215,-.022),(.052,.218,-.023),(.040,.218,-.024)]
    g.tube(path,.0034,copper,12)
    for y in [.191,.197]:g.turn((.067,y,-.02),u,v,[(.005,-.0015,brass),(.006,-.001,light),(.006,.0015,brass)],8,cap=True)
    # The float is inside the glass; its external magnetic telltale rides in
    # front of the crescents rather than cutting through both glass walls.
    from mathutils import Matrix
    bpy.data.objects['Mechanism'].data.transform(Matrix.Translation(game((0,0,.015))))
    for x in [-.034,.010]:
        g.tube([(x,.120,.046),(x,.236,.046)],.0021,steel,12,up=(1,0,0))
        for y in [.120,.236]:g.tube([(x,y,.024),(x,y,.048)],.0031,brass,10,up=(1,0,0))
    m=Batch();m.turn((-.012,.142,.0345),u,v,[(.003,-.011,iron),(.006,-.008,'917655'),(.0068,-.002,light),(.005,.003,brass),(.0035,.009,steel)],24,cap=True);return m

def stations(only=None):
    for name,build in [('station-pressure',pressure),('station-timeclock',clock),('station-flow',flow)]:
        if only is not None and name not in only:continue
        imported(name+'.glb'); g=Batch(); moving=build(g); m=finish('Service | burnished bronze and pewter',.53,.39)
        g.build({'station-pressure':'Bourdon drum, bezel and siphon','station-timeclock':'Louvers, axles and infeed rollers','station-flow':'Inspection glass, packing glands and return'}[name],m)
        if moving:
            obj=moving.build('Register eyelets' if name=='station-timeclock' else 'Metering float',m)
            attach_world(obj,bpy.data.objects['Mechanism'])
        save(name+'-service',ENV,'LAST LIGHT original workstation instrument and service-bench refinements.')

def wrench():
    imported('roof-strike-wrench.glb'); g=Batch(); linen=finish('Tool | waxed canvas and worn selvedge',.04,.86)
    # Narrow, repaired wrapping above the player's grip. A continuous bias-cut
    # tape strip travels around a rounded flat shank; alternating crests are
    # geometric, not a repeated image, and leave the tool head and eye untouched.
    def spindle(a,h,bulge=0):
        rx=.0153+bulge;rz=.0087+bulge
        def oval(v):return (1 if v>=0 else -1)*abs(v)**.55
        return (rx*oval(cos(a)),h,rz*oval(sin(a)))
    winding=[];n=44;turns=5
    for i in range(n*turns+1):
        a=tau*i/n;mid=-.077+.006*i/n
        winding.append([spindle(a,mid+d,b) for d,b in [(-.0031,-.00015),(-.0027,.00055),(-.0015,.00072),(.0014,.00042),(.0033,.00028)]])
    g.rings([row[::-1] for row in winding],['857b61' if (i//n)%2 else '7c735c' for i in range(len(winding))],smooth=True)
    # Whipped retaining loops cast separate, very fine highlights on both edges.
    for h in [-.077,-.075,-.047,-.046]:
        g.tube([spindle(tau*i/n,h,.00078) for i in range(n+1)],.00045,'b39c71',6,up=(0,1,0))
    g.build('Service tool | spiral canvas whipping',linen)
    save('roof-strike-wrench-service',ENV,'Will Evarts, Pipe Wrench, Poly Haven (CC0); local LAST LIGHT service wrapping. https://polyhaven.com/a/pipe_wrench')

if __name__=='__main__':
    import sys
    choices={'hands','wrench','station-pressure','station-timeclock','station-flow'}
    selected=set(sys.argv[sys.argv.index('--')+1:]) if '--' in sys.argv else choices
    if selected-choices:raise ValueError(selected-choices)
    if 'hands' in selected:make_hands()
    if 'wrench' in selected:wrench()
    stations(selected)
