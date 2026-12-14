// Release-only, reversible GLB packing. No resampling, decimation, vertex
// quantisation or triangle rotation. Never write to the artist's source tree.
import assert from 'node:assert/strict';
import { readFile, writeFile } from 'node:fs/promises';
import { deflateRawSync } from 'node:zlib';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { MeshoptEncoder, MeshoptDecoder } from 'meshoptimizer';
import encode, { init } from '@jsquash/webp/encode.js';
import { retableJPEG } from './recode-jpeg.mjs';

const codecRoot = new URL('.', import.meta.resolve('meshoptimizer/decoder'));
const { MeshoptDecoder: reference } = await import(new URL('meshopt_decoder_reference.js', codecRoot));
const wasm = new URL('codec/enc/webp_enc.wasm', import.meta.resolve('@jsquash/webp/encode.js'));
await Promise.all([
  init(await WebAssembly.compile(await readFile(wasm))),
  MeshoptEncoder.ready,
  MeshoptDecoder.ready
]);

const mesh = 'EXT_meshopt_compression',
  webp = 'EXT_texture_webp';
const widths = { SCALAR: 1, VEC2: 2, VEC3: 3, VEC4: 4, MAT4: 16 };
const bytes = { 5120: 1, 5121: 1, 5122: 2, 5123: 2, 5125: 4, 5126: 4 };
const align = (n) => (n + 3) & ~3;
const zipped = (data) => deflateRawSync(data, { level: 9 }).length;

async function pixels(source) {
  const image = await loadImage(source);
  const { width, height } = image;
  const c = createCanvas(width, height).getContext('2d');
  c.drawImage(image, 0, 0);
  return c.getImageData(0, 0, width, height);
}

async function packImage(source, mimeType) {
  if (mimeType === 'image/jpeg') {
    const coded = retableJPEG(source);
    if (!coded || zipped(coded) + 512 >= zipped(source)) return null;
    await comparePixels(await pixels(source), coded);
    return coded;
  }
  // Only true-colour 8-bit PNG. Preserve indexed images, ICC colour
  // management and transparency verbatim, including hidden edge RGB.
  if (
    mimeType !== 'image/png' ||
    source.length < 65536 ||
    source[24] !== 8 ||
    source[25] !== 2 ||
    source.includes('iCCP') ||
    source.includes('gAMA')
  )
    return null;
  const original = await pixels(source);
  const out = Buffer.from(await encode(original, { lossless: 1, exact: 1, quality: 100, method: 6 }));
  if (out.length + 512 >= zipped(source)) return null;
  await comparePixels(original, out);
  return out;
}

async function comparePixels(original, out) {
  const restored = await pixels(out);
  assert.equal(restored.width, original.width);
  assert.equal(restored.height, original.height);
  assert.ok(
    Buffer.from(original.data).equals(Buffer.from(restored.data)),
    'Texture failed the pixel round-trip'
  );
}

function packView(data, view, a, indices) {
  const stride = view.byteStride ?? bytes[a.componentType] * widths[a.type];
  const count = data.length / stride;
  if (
    data.length < 1024 ||
    !Number.isInteger(count) ||
    (indices ? ![2, 4].includes(stride) : stride % 4 || stride > 256)
  )
    return null;
  const mode = indices ? 'INDICES' : 'ATTRIBUTES';
  const out = MeshoptEncoder.encodeGltfBuffer(data, count, stride, mode, 0);
  if (out.length >= data.length || zipped(out) + 80 >= zipped(data)) return null;
  for (const decoder of [MeshoptDecoder, reference]) {
    const check = Buffer.alloc(data.length);
    decoder.decodeGltfBuffer(check, count, stride, out, mode);
    assert.ok(data.equals(check), 'Changed an attribute or index byte');
  }
  return { out, info: { byteStride: stride, count, mode } };
}

function chunk(type, data, pad) {
  const n = align(data.length),
    dst = Buffer.alloc(n + 8, pad);
  dst.writeUInt32LE(n);
  dst.write(type, 4, 'ascii');
  dst.set(data, 8);
  return dst;
}

function requireExtension(doc, name) {
  for (const key of ['extensionsRequired', 'extensionsUsed']) {
    doc[key] ??= [];
    if (!doc[key].includes(name)) doc[key].push(name);
  }
}

async function compact(file) {
  const raw = await readFile(file),
    size = raw.readUInt32LE(12);
  const doc = JSON.parse(raw.subarray(20, 20 + size));
  assert.equal(doc.buffers.length, 1);
  const bin = raw.subarray(28 + size);
  const accessors = new Map(doc.accessors.map((a) => [a.bufferView, a]));
  const indices = new Set(
    doc.meshes.flatMap((m) => m.primitives.map((p) => doc.accessors[p.indices]?.bufferView))
  );
  const parts = [];
  const rawBySize = new Map();
  let offset = 0,
    fallback = 0,
    views = 0,
    images = 0,
    reused = 0;
  for (const [id, view] of doc.bufferViews.entries()) {
    const start = view.byteOffset || 0;
    let data = bin.subarray(start, start + view.byteLength);
    assert.equal(data.length, view.byteLength);
    const a = accessors.get(id);
    const coded = a && packView(data, view, a, indices.has(id));
    if (coded) {
      data = coded.out;
      view.buffer = 1;
      view.byteOffset = fallback;
      fallback += align(view.byteLength);
      view.extensions ??= {};
      view.extensions[mesh] = { buffer: 0, byteOffset: offset, byteLength: data.length, ...coded.info };
      views++;
    } else {
      view.byteOffset = offset;
      const i = doc.images?.findIndex((src) => src.bufferView === id);
      const image = doc.images?.[i];
      const replacement = image && (await packImage(data, image.mimeType));
      if (replacement) {
        if (image.mimeType === 'image/png') {
          const textures = doc.textures.filter((t) => t.source === i);
          assert.ok(textures.length);
          for (const t of textures) {
            t.extensions ??= {};
            t.extensions[webp] = { source: i };
            delete t.source;
          }
          image.mimeType = 'image/webp';
          requireExtension(doc, webp);
        }
        data = replacement;
        view.byteLength = data.length;
        images++;
      }
      // Blender may export identical index runs for separate material
      // groups. Share only their storage, keeping view identity and stride.
      if (data.length >= 128) {
        const peers = rawBySize.get(data.length) ?? [];
        const same = peers.find((part) => part.data.equals(data));
        if (same) {
          view.byteOffset = same.offset;
          reused++;
          continue;
        }
        peers.push({ data, offset });
        rawBySize.set(data.length, peers);
      }
    }
    parts.push(data, Buffer.alloc(align(data.length) - data.length));
    offset += align(data.length);
  }
  if (!views && !images && !reused) return null;
  if (views) {
    requireExtension(doc, mesh);
    doc.buffers.push({ byteLength: fallback, extensions: { [mesh]: { fallback: true } } });
  }
  doc.buffers[0].byteLength = offset;
  const result = Buffer.concat([
    raw.subarray(0, 12),
    chunk('JSON', Buffer.from(JSON.stringify(doc)), 32),
    chunk('BIN\0', Buffer.concat(parts), 0)
  ]);
  result.writeUInt32LE(result.length, 8);
  const saved = zipped(raw) - zipped(result);
  if (saved < 2048) return null;
  await writeFile(file, result);
  return { views, images, reused, saved };
}

const files = process.argv.slice(2);
assert.ok(files.length, 'Supply staged copies from package-3d.py');
for (const file of files) {
  assert.match(file, /^model-\d+\.glb$/, 'Only work on private staging names');
  const stats = await compact(file);
  if (stats) console.log(JSON.stringify({ file, ...stats }));
}
