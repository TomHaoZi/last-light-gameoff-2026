import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { createCanvas, loadImage } from '@napi-rs/canvas';
import { retableJPEG } from '../scripts/recode-jpeg.mjs';

const glb = await readFile(new URL('../dist/3d/assets/env/annex-recess-extinguisher.glb', import.meta.url));
const length = glb.readUInt32LE(12);
const { images, bufferViews } = JSON.parse(glb.subarray(20, 20 + length));
const view = bufferViews[images[1].bufferView];
const start = 28 + length + view.byteOffset;
const jpeg = glb.subarray(start, start + view.byteLength);

async function pixels(bytes) {
  const image = await loadImage(bytes);
  const { width, height } = image;
  const context = createCanvas(width, height).getContext('2d');
  context.drawImage(image, 0, 0);
  return Buffer.from(context.getImageData(0, 0, width, height).data);
}

test('production JPEG retabling preserves app headers, quantisation and every decoded texel', async () => {
  const source = Buffer.from(jpeg),
    packed = retableJPEG(source);
  assert.ok(packed && packed.length < source.length);
  const dht = source.indexOf(Buffer.from([255, 196]));
  assert.ok(dht > 0 && packed.subarray(0, dht).equals(source.subarray(0, dht)));
  assert.ok((await pixels(packed)).equals(await pixels(source)));
  assert.ok(source.equals(jpeg));
  assert.ok(retableJPEG(jpeg).equals(packed), 'deterministic bitstream');
});

test('other scan and colour layouts keep the original resource', () => {
  const sof = jpeg.indexOf(Buffer.from([255, 192, 0, 17, 8]));
  assert.ok(sof > 0);
  const progressive = Buffer.from(jpeg);
  progressive[sof + 1] = 194;
  assert.equal(retableJPEG(progressive), null);
  const unusual = Buffer.from(jpeg);
  unusual[sof + 11] = 0x21;
  assert.equal(retableJPEG(unusual), null);
  assert.equal(retableJPEG(jpeg.subarray(0, jpeg.length - 2)), null);
});
