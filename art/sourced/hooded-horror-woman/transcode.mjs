import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, textureCompress, prune, unpartition } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const input = 'hooded-horror-woman.glb';
const output = 'hooded-horror-woman-game.glb';
const doc = await io.read(input);
await doc.transform(
  dequantize(),
  textureCompress({ encoder: sharp, targetFormat: 'png', resize: [1024, 1024] }),
  prune()
);

// Drop runtime-incompatible extensions so the writer emits a standard GLB.
for (const ext of doc.getRoot().listExtensionsUsed()) {
  const name = ext.extensionName;
  if (name === 'EXT_meshopt_compression' || name === 'KHR_meshopt_compression' ||
      name === 'EXT_texture_webp' || name === 'KHR_mesh_quantization') {
    ext.dispose();
  }
}

const asset = doc.getRoot().getAsset();
asset.generator = 'LAST LIGHT transcode (gltf-transform 4.2.1, dequantize + PNG)';
asset.copyright = 'Terrifying Hooded Horror Woman by Purple.Point (https://sketchfab.com/3d-models/terrifying-hooded-horror-woman-f59d17be392f4494a5b85d927df48ffd)';
asset.extras = {
  license: 'CC-BY-4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  officialSource: 'https://sketchfab.com/3d-models/terrifying-hooded-horror-woman-f59d17be392f4494a5b85d927df48ffd',
  author: 'Purple.Point',
  obtainedFrom: 'https://models.codelove.in/library/ghosts/hooded-horror-woman.glb',
  obtainedDate: '2026-11-28',
  notes: 'Official Sketchfab download requires a signed-in account (API 401). File obtained from a CC BY 4.0 rehost after verifying official API license slug=by, author Purple.Point, and exact 39,986 triangle count. Meshopt/WebP/quantization removed for runtime compatibility; texture remains 1024×1024. No geometry decimation.',
};

await io.write(output, doc);
const buf = readFileSync(output);
const sha = createHash('sha256').update(buf).digest('hex');
console.log('wrote', output, 'bytes', buf.length, 'sha256', sha);

const inspect = await io.read(output);
const root = inspect.getRoot();
const prim = root.listMeshes()[0].listPrimitives()[0];
const pos = prim.getAttribute('POSITION');
const idx = prim.getIndices();
console.log('tris', idx.getCount()/3, 'verts', pos.getCount());
console.log('extensions', root.listExtensionsUsed().map(e => e.extensionName));
for (const tex of root.listTextures()) {
  console.log('texture', tex.getMimeType(), tex.getSize(), 'bytes', tex.getImage()?.byteLength);
}
for (const anim of root.listAnimations()) {
  let maxT = 0, minT = Infinity, samplers = 0;
  for (const ch of anim.listChannels()) {
    const s = ch.getSampler();
    if (!s) continue;
    samplers++;
    const input = s.getInput();
    if (!input) continue;
    for (let i = 0; i < input.getCount(); i++) {
      const t = input.getScalar(i);
      if (t > maxT) maxT = t;
      if (t < minT) minT = t;
    }
  }
  console.log('anim', anim.getName(), 'channels', anim.listChannels().length, 'samplers', samplers, 't', minT, '->', maxT);
}

// World-ish AABB from POSITION * first mesh node scale chain is messy; print raw position min/max
const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
for (let i = 0; i < pos.getCount(); i++) {
  const v = pos.getElement(i, []);
  for (let k = 0; k < 3; k++) {
    if (v[k] < min[k]) min[k] = v[k];
    if (v[k] > max[k]) max[k] = v[k];
  }
}
console.log('raw POSITION min', min, 'max', max, 'size', min.map((m,i)=>max[i]-m));
