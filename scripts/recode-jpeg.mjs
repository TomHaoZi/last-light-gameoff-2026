// Build only. Retable one interleaved baseline YCbCr scan. The quantisation
// tables, DC differences, AC run/size pairs and signed payload bits survive
// unchanged. No RGB round-trip, coefficient rounding or browser-side codec.
import assert from 'node:assert/strict';

const components = ['03011100021101031101', '03012200021101031101'];
const ids = [0, 16, 1, 17];

// Canonical JPEG codes, shortest first. A leading 1 distinguishes codes
// with different numbers of leading zeros in the prefix lookup table.
function codes(lengths, symbols, visit) {
  let code = 0,
    offset = 0;
  for (let n = 1; n <= 16; n++) {
    code *= 2;
    for (let i = 0; i < lengths[n - 1]; i++) visit(symbols[offset++], code++, n);
  }
  assert.equal(offset, symbols.length);
}

function optimise(freq, id) {
  const symbols = Array.from(freq.keys())
    .filter((i) => freq[i])
    .sort((a, b) => freq[b] - freq[a]);
  const queue = symbols.map((i) => ({ weight: freq[i], depths: [0] }));
  // The reserved final leaf keeps the all-ones pattern free for fill bits.
  queue.push({ weight: 0.5, depths: [0] });
  while (queue.length > 1) {
    queue.sort((a, b) => b.weight - a.weight);
    const a = queue.pop(),
      b = queue.pop();
    queue.push({ weight: a.weight + b.weight, depths: a.depths.concat(b.depths).map((n) => n + 1) });
  }
  const sizes = new Uint16Array(258);
  for (const n of queue[0].depths) sizes[n]++;
  // Fold the deepest sibling pair and split a shorter leaf (JPEG, Annex K).
  for (let n = sizes.length - 1; n > 16; n--) {
    while (sizes[n]) {
      let j = n - 2;
      while (j > 0 && !sizes[j]) j--;
      assert.ok(j && sizes[n] >= 2);
      sizes[n] -= 2;
      sizes[n - 1]++;
      sizes[j]--;
      sizes[j + 1] += 2;
    }
  }
  const counts = sizes.slice(1, 17);
  counts[counts.findLastIndex((n) => n)]--;
  const table = [];
  codes(counts, symbols, (s, code, width) => {
    table[s] = { code, width };
  });
  return { table, segment: Buffer.from([255, 196, 0, symbols.length + 19, id, ...counts, ...symbols]) };
}

function scan(source, start, tables, units, lumaBlocks, emit) {
  let cursor = start,
    bits = 0,
    buffer = 0;
  function read(n) {
    while (bits < n) {
      const byte = source[cursor++];
      if (byte === 255 && source[cursor++] !== 0) throw Error('Unexpected marker in baseline scan');
      buffer = (buffer << 8) | byte;
      bits += 8;
    }
    bits -= n;
    return (buffer >>> bits) & ((1 << n) - 1);
  }
  function token(id) {
    const table = tables[id];
    let key = 1;
    while (!table[key]) {
      key = key * 2 + read(1);
      if (key >= table.length) throw Error('Invalid JPEG prefix');
    }
    const symbol = table[key] - 1,
      width = symbol & 15;
    emit(id, symbol, read(width), width);
    return symbol;
  }
  for (let i = 0; i < units; i++) {
    for (let b = 0; b < lumaBlocks + 2; b++) {
      const dc = b < lumaBlocks ? 0 : 2;
      token(dc);
      for (let k = 1; k < 64;) {
        const ac = token(dc + 1);
        if (!ac) break;
        k += 1 + (ac >> 4);
      }
    }
  }
  assert.equal(cursor, source.length - 2);
}

export function retableJPEG(source) {
  if (
    source.length < 65536 ||
    source.readUInt16BE() !== 0xffd8 ||
    source.readUInt16BE(source.length - 2) !== 0xffd9
  )
    return null;
  const tables = [],
    header = [source.subarray(0, 2)];
  let cursor = 2,
    units,
    blocks,
    sos;
  while (cursor + 4 < source.length) {
    const marker = source.readUInt16BE(cursor);
    const end = cursor + 2 + source.readUInt16BE(cursor + 2);
    if (end <= cursor + 3 || end > source.length) return null;
    const body = source.subarray(cursor + 4, end);
    if (marker === 0xffda) {
      if (body.toString('hex') !== '03010002110311003f00') return null;
      sos = source.subarray(cursor, end);
      cursor = end;
      break;
    }
    if (marker === 0xffc4) {
      const index = ids.indexOf(body[0]),
        counts = body.subarray(1, 17);
      if (index < 0 || tables[index] || body.length !== 17 + counts.reduce((a, b) => a + b, 0)) return null;
      const table = (tables[index] = new Uint16Array(1 << 17));
      codes(counts, body.subarray(17), (symbol, code, width) => {
        table[(1 << width) + code] = symbol + 1;
      });
    } else {
      if (marker === 0xffc0) {
        const size = 1 + components.indexOf(body.toString('hex', 5));
        if (!size || body[0] !== 8) return null;
        units = Math.ceil(body.readUInt16BE(1) / (size * 8)) * Math.ceil(body.readUInt16BE(3) / (size * 8));
        blocks = size * size;
      } else if (marker !== 0xffdb && marker !== 0xfffe && (marker & 0xfff0) !== 0xffe0) return null;
      header.push(source.subarray(cursor, end));
    }
    cursor = end;
  }
  if (!units || !sos || ids.some((_, i) => !tables[i])) return null;
  const freq = ids.map(() => new Uint32Array(256));
  scan(source, cursor, tables, units, blocks, (id, symbol) => freq[id][symbol]++);
  const result = freq.map((hist, i) => optimise(hist, ids[i]));
  const bytes = Buffer.allocUnsafe(source.length);
  let size = 0,
    bits = 0,
    buffer = 0;
  function put(value, n) {
    buffer = (buffer << n) | value;
    bits += n;
    while (bits >= 8) {
      bits -= 8;
      const byte = (buffer >>> bits) & 255;
      bytes[size++] = byte;
      if (byte === 255) bytes[size++] = 0;
    }
  }
  scan(source, cursor, tables, units, blocks, (id, symbol, payload, width) => {
    const prefix = result[id].table[symbol];
    put(prefix.code, prefix.width);
    put(payload, width);
  });
  if (bits) put((1 << (8 - bits)) - 1, 8 - bits);
  if (size >= source.length - cursor) return null;
  return Buffer.concat([
    ...header,
    ...result.map((t) => t.segment),
    sos,
    bytes.subarray(0, size),
    source.subarray(-2)
  ]);
}
