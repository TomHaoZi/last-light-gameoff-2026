"""Validate staged Blender finishes against the original source bytes before installing.
No partial application on bad input. Never run an exporter or package a release here.
"""
from pathlib import Path
import argparse, hashlib, json, runpy, struct, tempfile

root=Path(__file__).resolve().parents[1]
work=root/'.tools/atelier'
scene=root/'dist/3d'
index=runpy.run_path(str(root/'scripts/model-pass-inventory.py'))
parser=argparse.ArgumentParser();parser.add_argument('--install',action='store_true');install=parser.parse_args().install
rows=sum((json.loads((work/(mode+'.json')).read_text()) for mode in ['env','cast']),[])
expected={p.relative_to(scene).as_posix() for p in (scene/'assets').glob('*/*.glb')}-index['historic_filter']()
assert len(expected)==len(rows) and {r['asset'] for r in rows}==expected
sha=lambda path:hashlib.sha256(path.read_bytes()).hexdigest()
def chunks(path):
    data=path.read_bytes();n=struct.unpack_from('<I',data,12)[0];return json.loads(data[20:20+n]),data[n+28:]
receipt=root/'docs/evidence/atelier/models.json'
previous={(r['asset'],r['before']):r['after'] for r in json.loads(receipt.read_text())} if receipt.exists() else {}
for row in rows:
    rel=row['asset'];dest=scene/rel;stage=work/'stage'/rel;orig=work/'original'/rel
    assert sha(dest) in (row['before'],row['after'],previous.get((rel,row['before']))),f'Local edit: {dest}'
    assert sha(stage)==row['after'] and sha(orig)==row['before']
    src=work/'raw'/rel
    if not src.exists():src=orig
    before,old=chunks(src);after,new=chunks(stage)
    for k in ('nodes','images','skins','animations','textures','scenes'):
        assert before.get(k)==after.get(k),(rel,k)
    # Compare every source buffer view other than the two surface channels.
    changed={before['accessors'][p['attributes'][name]]['bufferView'] for m in before['meshes'] for p in m['primitives'] for name in ('NORMAL','COLOR_0') if name in p['attributes']}
    for i,v in enumerate(before['bufferViews']):
        start=v.get('byteOffset',0);end=start+v['byteLength']
        if i not in changed:assert old[start:end]==new[start:end],(rel,i)
    metadata=index['glb'](stage)
    row['triangles']=metadata['trianglesUniqueMeshSum'];row['priorTriangles']=index['glb'](orig)['trianglesUniqueMeshSum']
    row['newGeometry']=src!=orig
    assert row['painted']>0 or row['metals']>0,(rel,'no surface change')
if install:
    for row in rows:
        dest=scene/row['asset']
        if sha(dest)==row['after']:continue
        with tempfile.NamedTemporaryFile(dir=dest.parent,delete=False) as tmp:tmp.write((work/'stage'/row['asset']).read_bytes())
        path=Path(tmp.name);path.chmod(dest.stat().st_mode);path.replace(dest)
    (root/'docs/evidence/atelier/models.json').write_text(json.dumps(rows,indent=2)+'\n')
print('Installed' if install else 'Validated',len(rows),'assets;',sum(r['painted'] for r in rows),'painted entries;',sum(r['triangles']-r['priorTriangles'] for r in rows),'new triangles')
