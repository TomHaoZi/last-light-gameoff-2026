// Compare an already extracted release to the artist GLBs, using the exact
// decoders shipped in that release. This never writes into either tree.
import assert from 'node:assert/strict';
import { readFile, readdir } from 'node:fs/promises';
import { resolve } from 'node:path';
import { pathToFileURL } from 'node:url';
import { createCanvas, loadImage } from '@napi-rs/canvas';

const directory = process.argv[2];
assert.ok(directory, 'Usage: node scripts/verify-packed-models.mjs <extracted distribution>');
const root = pathToFileURL(resolve(directory) + '/');
const assetBase = new URL('../dist/3d/', import.meta.url);
const codecs = await Promise.all(
  ['meshopt', 'meshopt-reference'].map(async (id) => {
    const { MeshoptDecoder } = await import(new URL('vendor/loaders/' + id + '.js', root));
    await MeshoptDecoder.ready;
    return MeshoptDecoder;
  })
);
const mesh = 'EXT_meshopt_compression',
  webp = 'EXT_texture_webp';
const counts = {
  models: 0,
  unchanged: 0,
  streams: 0,
  compressed: 0,
  images: 0,
  jpeg: 0,
  webp: 0,
  identicalPixels: 0
};

function parse(bytes) {
  assert.equal(bytes.toString('ascii', 0, 4), 'glTF');
  assert.equal(bytes.readUInt32LE(4), 2);
  assert.equal(bytes.readUInt32LE(8), bytes.length);
  const size = bytes.readUInt32LE(12);
  const doc = JSON.parse(bytes.subarray(20, 20 + size));
  const data = bytes.subarray(28 + size);
  assert.equal(data.length, bytes.readUInt32LE(20 + size));
  return {
    doc,
    bytesAt(view) {
      assert.equal(view.buffer, 0);
      const start = view.byteOffset ?? 0;
      const section = data.subarray(start, start + view.byteLength);
      assert.equal(section.length, view.byteLength);
      return section;
    }
  };
}
async function pixels(bytes) {
  const bitmap = await loadImage(bytes);
  const { width, height } = bitmap;
  const context = createCanvas(width, height).getContext('2d');
  context.drawImage(bitmap, 0, 0);
  return { width, height, data: Buffer.from(context.getImageData(0, 0, width, height).data) };
}
function removeExtension(object, key) {
  delete object.extensions[key];
  if (!Object.keys(object.extensions).length) delete object.extensions;
}

async function verify(name) {
  const [a, b] = await Promise.all([assetBase, root].map((base) => readFile(new URL(name, base))));
  if (a.equals(b)) counts.unchanged++;
  const original = parse(a),
    packed = parse(b),
    before = original.doc,
    after = packed.doc;
  counts.models++;
  assert.equal(after.bufferViews.length, before.bufferViews.length);
  for (const [index, view] of after.bufferViews.entries()) {
    const src = before.bufferViews[index],
      expect = original.bytesAt(src);
    const stream = view.extensions?.[mesh];
    const image = after.images?.find((x) => x.bufferView === index);
    counts.streams++;
    if (stream) {
      assert.equal(view.buffer, 1);
      assert.equal(stream.count * stream.byteStride, src.byteLength);
      assert.equal(view.byteLength, src.byteLength);
      assert.ok(view.byteOffset + view.byteLength <= after.buffers[1].byteLength);
      for (const codec of codecs) {
        const bytes = await codec.decodeGltfBufferAsync(
          stream.count,
          stream.byteStride,
          packed.bytesAt(stream),
          stream.mode,
          stream.filter
        );
        assert.ok(expect.equals(bytes), 'stream ' + index + ' changed');
      }
      counts.compressed++;
      removeExtension(view, mesh);
    } else if (image && !expect.equals(packed.bytesAt(view))) {
      const type = before.images[after.images.indexOf(image)].mimeType;
      assert.ok(
        (type === 'image/png' && image.mimeType === 'image/webp') ||
          (type === 'image/jpeg' && image.mimeType === type),
        'unexpected image conversion'
      );
      const [source, lossless] = await Promise.all([pixels(expect), pixels(packed.bytesAt(view))]);
      assert.equal(source.width, lossless.width);
      assert.equal(source.height, lossless.height);
      assert.ok(source.data.equals(lossless.data), 'changed texture pixels');
      counts.images++;
      if (type === 'image/png') counts.webp++;
      else counts.jpeg++;
      counts.identicalPixels += source.width * source.height;
      image.mimeType = type;
      view.byteLength = src.byteLength;
    } else assert.ok(expect.equals(packed.bytesAt(view)), 'unpacked stream ' + index + ' changed');
    // Ignore storage offsets only. Layout, topology and accessor types must all agree.
    view.buffer = src.buffer;
    delete view.byteOffset;
    delete src.byteOffset;
  }
  for (const tex of after.textures ?? []) {
    if (!tex.extensions?.[webp]) continue;
    tex.source = tex.extensions[webp].source;
    removeExtension(tex, webp);
  }
  for (const field of ['extensionsRequired', 'extensionsUsed']) {
    if (!after[field]) continue;
    after[field] = after[field].filter((id) => ![mesh, webp].includes(id) || before[field]?.includes(id));
    if (!after[field].length && !before[field]) delete after[field];
  }
  if (after.buffers.length === 2) {
    const fallback = after.buffers.pop();
    assert.equal(fallback.extensions[mesh].fallback, true);
  }
  after.buffers[0].byteLength = before.buffers[0].byteLength;
  assert.deepEqual(after, before, name + ' changed data outside its encoded payload');
}

const models = (await readdir(new URL('assets/', root), { recursive: true }))
  .filter((f) => f.endsWith('.glb'))
  .sort();
assert.ok(models.length);
for (const name of models) {
  try {
    await verify('assets/' + name);
  } catch (error) {
    console.error(name);
    throw error;
  }
}
console.log(JSON.stringify(counts));
