import { NodeIO } from '@gltf-transform/core';
import { ALL_EXTENSIONS } from '@gltf-transform/extensions';
import { dequantize, textureCompress, prune } from '@gltf-transform/functions';
import { MeshoptDecoder } from 'meshoptimizer';
import sharp from 'sharp';
import { createHash } from 'node:crypto';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

await MeshoptDecoder.ready;
const io = new NodeIO()
  .registerExtensions(ALL_EXTENSIONS)
  .registerDependencies({ 'meshopt.decoder': MeshoptDecoder });

const here = dirname(fileURLToPath(import.meta.url));
const input = join(here, 'kuntilanak-merah-source.glb');
const output = join(here, 'kuntilanak-merah-game.glb');
const doc = await io.read(input);

// Mixamo idle/attack/hit clips were added by the web rehost, not the official
// Sketchfab file (animationCount: 0). LAST LIGHT uses procedural horror poses.
for (const anim of doc.getRoot().listAnimations()) anim.dispose();

await doc.transform(
  dequantize(),
  textureCompress({ encoder: sharp, targetFormat: 'png', resize: [1024, 1024] }),
  prune()
);

for (const ext of doc.getRoot().listExtensionsUsed()) {
  const name = ext.extensionName;
  if (name === 'EXT_meshopt_compression' || name === 'KHR_meshopt_compression' ||
      name === 'EXT_texture_webp' || name === 'KHR_mesh_quantization') {
    ext.dispose();
  }
}

const asset = doc.getRoot().getAsset();
asset.generator = 'LAST LIGHT transcode (gltf-transform, dequantize + PNG)';
asset.copyright = 'Kuntilanak Merah (Scary) by fdhlan21 (https://sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e)';
asset.extras = {
  license: 'CC-BY-4.0',
  licenseUrl: 'https://creativecommons.org/licenses/by/4.0/',
  officialSource: 'https://sketchfab.com/3d-models/kuntilanak-merah-scary-f403d41cda214c06ab6044d780463b7e',
  author: 'fdhlan21',
  obtainedFrom: 'https://www.bcube.ae/lab/the-flashlight/assets/cb83f9b8b352b04b27838836.glb',
  obtainedDate: '2026-11-28',
  creditNotice: 'https://www.bcube.ae/lab/the-flashlight/THIRD-PARTY-NOTICES.txt',
  notes: 'Official Sketchfab download requires a signed-in account (API 401). File obtained from Bcube The Flashlight CC BY 4.0 rehost (zombie.glb) after verifying official API license slug=by, author fdhlan21, and exact 28,630 triangle count. Rehost also added Mixamo clips and dimmed glow; those clips are not shipped in the runtime file. Meshopt/WebP/quantization removed for runtime compatibility; no geometry decimation.',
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
console.log('anims', root.listAnimations().map(a => a.getName()));
for (const tex of root.listTextures()) {
  console.log('texture', tex.getMimeType(), tex.getSize(), 'bytes', tex.getImage()?.byteLength);
}
const min = [Infinity,Infinity,Infinity], max = [-Infinity,-Infinity,-Infinity];
for (let i = 0; i < pos.getCount(); i++) {
  const v = pos.getElement(i, []);
  for (let k = 0; k < 3; k++) {
    if (v[k] < min[k]) min[k] = v[k];
    if (v[k] > max[k]) max[k] = v[k];
  }
}
console.log('raw POSITION min', min, 'max', max, 'size', min.map((m,i)=>max[i]-m));
for (const mat of root.listMaterials()) {
  console.log('material', mat.getName(), 'emissive', mat.getEmissiveFactor(), 'emissiveStrength', mat.getExtras());
}
