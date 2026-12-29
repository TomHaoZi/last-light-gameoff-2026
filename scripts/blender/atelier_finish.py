"""Blender 4.5: deterministic short-range visibility and edge finishing on the shipping GLBs.
Run with -- env or -- cast. Outputs are staged, never written over the input files.
Only NORMAL, COLOR_0 and PBR constants are finished. No object reimport, texture
re-encoding, skeleton, shape key, UV, topology or animation roundtrip.
"""
from pathlib import Path
import hashlib, json, math, runpy, struct, sys, time
import numpy as np
from mathutils import Vector
from mathutils.bvhtree import BVHTree

ROOT=Path(__file__).resolve().parents[2]
SCENE=ROOT/'dist/3d'
WORK=ROOT/'.tools/atelier'
DENY=runpy.run_path(str(ROOT/'scripts/model-pass-inventory.py'))['historic_filter']()
CAST={'last-minute','portrait-kit','roof-strike-wrench-service'}
MODE=sys.argv[sys.argv.index('--')+1]
assert MODE in ('env','cast')
sha=lambda b:hashlib.sha256(b).hexdigest()

def chunk(tag,b,padding):
    b+=padding*(-len(b)%4)
    return struct.pack('<I4s',len(b),tag)+b

def attribute(doc,buf,num):
    acc=doc['accessors'][num];view=doc['bufferViews'][acc['bufferView']]
    assert not acc.get('sparse') and view['buffer']==0
    width={'VEC2':2,'VEC3':3,'VEC4':4,'SCALAR':1}[acc['type']]
    dt=np.dtype({5121:'u1',5123:'<u2',5125:'<u4',5126:'<f4'}[acc['componentType']])
    return np.ndarray((acc['count'],width),dtype=dt,buffer=buf,
        offset=view.get('byteOffset',0)+acc.get('byteOffset',0),
        strides=(view.get('byteStride',width*dt.itemsize),dt.itemsize))

# Cosine-weighted hemisphere. Use the same rays at shared positions, never
# screen-space noise. A short radius avoids baking adjacent moving assemblies.
def hemisphere(n):
    out=[]
    for i in range(n):
        a=i*2.39996323;r=math.sqrt((i+.5)/n)
        out.append((r*math.cos(a),r*math.sin(a),math.sqrt(1-r*r)))
    return out

def visibility(tree,pos,norm,radius,rays):
    cache={}; out=np.ones(len(pos)); bias=max(.000012,radius*.002)
    for i,(xyz,n) in enumerate(zip(pos.tolist(),norm.tolist())):
        key=(*xyz,*n)
        if key not in cache:
            normal=Vector(n);tangent=normal.orthogonal().normalized();bitangent=normal.cross(tangent)
            pt=Vector(xyz)+normal*bias; shade=0
            for u,v,w in rays:
                hit=tree.ray_cast(pt,tangent*u+bitangent*v+normal*w,radius)
                if hit[3] is not None:
                    shade+=(1-hit[3]/radius)**2
            cache[key]=shade/len(rays)
        out[i]=cache[key]
    return out

def unit(v):return v/np.maximum(1e-9,np.linalg.norm(v,axis=1,keepdims=True))

def shade(doc,buf,mesh,stem):
    verts=[];faces=[];groups=[];offset=0
    for p in mesh['primitives']:
        assert p.get('mode',4)==4
        a=p['attributes'];pos=attribute(doc,buf,a['POSITION']).astype(float)
        norm=unit(attribute(doc,buf,a['NORMAL']).astype(float))
        ids=attribute(doc,buf,p['indices']).reshape(-1,3).astype(int) if 'indices' in p else np.arange(len(pos)).reshape(-1,3)
        verts.append(pos);faces.append(ids+offset);offset+=len(pos);groups.append((p,pos,norm,ids))
    points=np.concatenate(verts);indices=np.concatenate(faces)
    tree=BVHTree.FromPolygons(points.tolist(),indices.tolist(),all_triangles=True)
    span=np.ptp(points,axis=0).max();radius=min(.17,max(.003,span*.085))
    if stem in ('west-district','roof-skyline','city-ground-rc35'):radius=span*.034
    if stem=='janitor-service-pair': radius=min(.014,radius)
    rays=hemisphere(16 if MODE=='cast' else 12)
    for p,pos,norm,ids in groups:
        a=p['attributes'];mat=doc.get('materials',[])[p['material']] if 'material' in p else {}
        name=mat.get('name','').lower();pbr=mat.get('pbrMetallicRoughness',{})
        soft='JOINTS_0' in a or bool(p.get('targets')) or any(k in name for k in ('cloth','cotton','fabric','gown','gauze','skin','hair','leaf','leaves','paper','soft','wrap','linen','wool','twill','iris'))
        bright=any(k in name for k in ('glow','emiss','bulb','jade opal','signal','lens','illuminated','glazing')) or any(mat.get('emissiveFactor',[]))
        metallic=pbr.get('metallicFactor',1 if mat else 0)>.38 and 'metallicRoughnessTexture' not in pbr
        # Weld for analysis only. Fully opposed normals are thin cards, not
        # convex edges. Preserve authored split seams and tangents exactly.
        _,weld=np.unique(np.round(pos,6),axis=0,return_inverse=True);weld=weld.reshape(-1)
        summed=np.zeros_like(pos); np.add.at(summed,weld,norm)
        avg=unit(summed[weld]);dot=np.einsum('ij,ij->i',avg,norm)
        edge=np.where(dot>.2,np.clip((1-dot)*3.2,0,1),0)
        # film-props.rollLid analytically rolls the YZ arc but preserves the
        # source X component to keep the pressed rim separate from the clasp.
        rolled=stem=='last-minute' and mesh.get('name')=='GaryLunch grouped' and name=='casting'
        if not (rolled or soft or bright or 'TANGENT' in a or 'normalTexture' in mat or span>5):
            degree=(.105 if metallic else .053)*edge[:,None]
            attr=attribute(doc,buf,a['NORMAL']);attr[:]=unit(norm*(1-degree)+avg*degree)
            acc=doc['accessors'][a['NORMAL']]
            if 'min' in acc:acc['min']=attr.min(axis=0).tolist();acc['max']=attr.max(axis=0).tolist()
        ao=visibility(tree,pos,norm,radius,rays) if not bright else np.zeros(len(pos))
        # Diffuse a little visibility along connected faces to avoid speckle;
        # no bleeding across UV/material/silhouette boundaries.
        acc=np.zeros(len(pos));cnt=np.zeros(len(pos))
        mean=ao[ids].mean(axis=1)
        for col in ids.T:np.add.at(acc,col,mean);np.add.at(cnt,col,1)
        ao=.65*ao+.35*acc/np.maximum(cnt,1)
        weight=.32 if soft else .46 if 'occlusionTexture' in mat else .67
        if span>5:weight*=.55
        if stem in ('archive-notepads','sign-mount-rc33'):
            # Flat, separated stock has no nearby opposing face. Tint the
            # page block and lower rolled lip, not a shadow printed on top.
            height=(pos[:,1]-pos[:,1].min())/max(.0001,np.ptp(pos[:,1]))
            weight=.21 if stem=='archive-notepads' else .32
            ao=np.maximum(ao,(1-height)**2)
        occlusion=ao[:,None]*weight
        pigment=1-occlusion*np.array([1.03,1,.92])
        if not soft and not bright:
            # Exposed edges keep the warm burnish; protected seams trap oil.
            pigment+=edge[:,None]*(1-ao[:,None])*(.14 if metallic else .045)*np.array([1,.88,.64])
        yield p,pigment,ao,edge,metallic,bright

def finish(path):
    rel=path.relative_to(SCENE);stem=path.stem
    original=WORK/'original'/rel
    if not original.exists():
        original.parent.mkdir(exist_ok=True,parents=True);original.write_bytes(path.read_bytes())
    authored=WORK/'raw'/rel
    source=authored if authored.exists() else original
    data=source.read_bytes();size=struct.unpack_from('<I',data,12)[0]
    doc=json.loads(data[20:20+size]);buf=bytearray(data[28+size:]);blocks=[];total=shadowed=0
    assert len(doc['buffers'])==1 and not doc['buffers'][0].get('uri')
    processed=set();metals=set();painted=0
    for mesh in doc['meshes']:
        for p,pigment,ao,edge,metal,bright in shade(doc,buf,mesh,stem):
            a=p['attributes'];total+=len(ao);shadowed+=int((ao>.04).sum())
            if metal and not bright:metals.add(p['material'])
            if bright:continue
            if 'COLOR_0' in a:
                index=a['COLOR_0']
                if index in processed:continue
                processed.add(index);attr=attribute(doc,buf,index);orig=attr[:,:3].astype(float)
                maxval=1 if attr.dtype.kind=='f' else np.iinfo(attr.dtype).max
                tinted=np.clip(orig*pigment,0,maxval)
                attr[:,:3]=tinted if maxval==1 else np.rint(tinted)
                painted+=int(np.any(orig!=attr[:,:3],axis=1).sum())
                acc=doc['accessors'][index]
                if 'min' in acc:acc['min']=attr.min(axis=0).tolist();acc['max']=attr.max(axis=0).tolist()
            elif np.min(pigment)<.998:
                # RGBA8 is 4-byte aligned, complete alpha, no additional textures.
                col=np.full((len(ao),4),255,dtype='u1');col[:,:3]=np.rint(255*np.clip(pigment,0,1))
                painted+=int(np.any(col[:,:3]<255,axis=1).sum());blocks.append((a,col.tobytes()))
    for index in metals:
        pbr=doc['materials'][index].get('pbrMetallicRoughness',{})
        if 'roughnessFactor' in pbr:
            r=pbr['roughnessFactor'];pbr['roughnessFactor']=round(max(.22,r*.91),5)
    for a,b in blocks:
        a['COLOR_0']=len(doc['accessors']);doc['accessors'].append(dict(bufferView=len(doc['bufferViews']),componentType=5121,count=len(b)//4,type='VEC4',normalized=True))
        doc['bufferViews'].append(dict(buffer=0,byteOffset=len(buf),byteLength=len(b),target=34962));buf.extend(b)
    doc['buffers'][0]['byteLength']=len(buf)
    js=chunk(b'JSON',json.dumps(doc,separators=(',',':'),ensure_ascii=False).encode(),b' ')
    payload=js+chunk(b'BIN\0',buf,b'\0');out=struct.pack('<4sII',b'glTF',2,len(payload)+12)+payload
    dst=WORK/'stage'/rel;dst.parent.mkdir(exist_ok=True,parents=True);dst.write_bytes(out)
    return dict(asset=str(rel),before=sha(original.read_bytes()),after=sha(out),bytesBefore=original.stat().st_size,bytesAfter=len(out),vertices=total,occluded=shadowed,painted=painted,metals=len(metals))

start=time.monotonic();stats=[]
for path in sorted((SCENE/'assets').glob('*/*.glb')):
    if path.relative_to(SCENE).as_posix() in DENY:continue
    if (path.stem in CAST or path.parent.name!='env')!=(MODE=='cast'):continue
    stats.append(finish(path));print(path.name,stats[-1]['painted'],round(time.monotonic()-start,2),flush=True)
(WORK/(MODE+'.json')).write_text(json.dumps(stats,indent=2))
