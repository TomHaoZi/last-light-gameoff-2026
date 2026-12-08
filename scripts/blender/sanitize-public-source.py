"""Make a validated public copy without overwriting the editable original.

Run with Blender --background --factory-startup --python-exit-code 1
--python scripts/blender/sanitize-public-source.py -- INPUT.blend OUTPUT.blend

Packed assets/geometry are retained. Equal-length path redaction only touches
private home-prefix bytes in the uncompressed file; no DNA/block offsets move.
Gzip is a Blender-supported container and keeps public sources reasonably sized.
"""
import bpy
import gzip
import hashlib
import json
from pathlib import Path
import sys

args = sys.argv[sys.argv.index('--') + 1:]
if len(args) != 2:
    raise SystemExit('Expected distinct input and public output paths')
source, output = (Path(arg).resolve() for arg in args)
if source == output or output.exists():
    raise SystemExit('Refusing to overwrite input or existing public copy')
output.parent.mkdir(parents=True, exist_ok=True)
raw_file = output.with_suffix('.public-raw.blend')
if raw_file.exists():
    raise SystemExit('Temporary output already exists')

def signature():
    return {
        'meshes': sorted((o.name, len(o.data.vertices), len(o.data.polygons), len(o.vertex_groups))
                         for o in bpy.data.objects if o.type == 'MESH'),
        'rigs': sorted((o.name, len(o.data.bones)) for o in bpy.data.objects if o.type == 'ARMATURE'),
        'images': sorted((i.name, tuple(hashlib.sha256(p.packed_file.data).hexdigest() for p in i.packed_files))
                         for i in bpy.data.images if i.type != 'RENDER_RESULT' and (i.users or i.use_fake_user)),
    }

bpy.ops.wm.open_mainfile(filepath=str(source))
for image in bpy.data.images:
    if not image.packed_file and (image.users or image.use_fake_user) and image.source in {'FILE', 'GENERATED'}:
        image.pack()
before = signature()
# Public copies must never rely on an absolute machine-specific texture path.
for image in bpy.data.images:
    if image.packed_file:
        image.filepath = '//packed/' + Path(image.filepath).name
for screen in bpy.data.screens:
    for area in screen.areas:
        for space in area.spaces:
            if space.type == 'FILE_BROWSER' and space.params:
                space.params.directory = b'//'
bpy.ops.wm.save_as_mainfile(filepath=str(raw_file), compress=False, check_existing=False)
raw = raw_file.read_bytes()
home = str(Path.home()).encode('utf-8')
replacement = b'/SOURCE'
if len(replacement) > len(home):
    raise SystemExit('Home prefix too short for equal-length replacement')
replacement = replacement.ljust(len(home), b'_')
count = raw.count(home)
raw = raw.replace(home, replacement)
if home in raw or not raw.startswith(b'BLENDER'):
    raise SystemExit('Public copy redaction/header check failed')
output.write_bytes(gzip.compress(raw, compresslevel=6, mtime=0))
# Reopen the exact bytes that will be uploaded, not just the in-memory scene.
bpy.ops.wm.open_mainfile(filepath=str(output))
after = signature()
if after != before:
    print(json.dumps({'signatureDifferences': {key: {'beforeCount': len(before[key]), 'afterCount': len(after[key]),
        'beforeOnly': [v for v in before[key] if v not in after[key]][:4],
        'afterOnly': [v for v in after[key] if v not in before[key]][:4]}
        for key in before if before[key] != after[key]}}), flush=True)
    raise SystemExit('Public copy failed geometry/rig/image reopening comparison')
raw_file.unlink()
print(json.dumps({'publicCopy': output.name, 'homeRecordsRedacted': count,
                  'bytes': output.stat().st_size,
                  'sha256': hashlib.sha256(output.read_bytes()).hexdigest(),
                  'reopenedGeometryRigImagesMatch': True}), flush=True)
