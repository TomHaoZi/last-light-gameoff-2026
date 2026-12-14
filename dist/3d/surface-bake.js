const TAU = Math.PI * 2;
const fract = (number) => number - Math.floor(number);
const clamp = (value, low = 0, high = 1) => Math.max(low, Math.min(high, value));
const mix = (a, b, t) => a + (b - a) * t;

function smooth(low, high, value) {
  const t = clamp((value - low) / (high - low));
  return t * t * (3 - 2 * t);
}

function tileField(width, height, seed) {
  const noise = new Float32Array(width * height);
  for (let i = 0; i < noise.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    noise[i] = seed / 4294967296;
  }

  return (u, v) => {
    const x = u * width;
    const y = v * height;
    const ix = Math.floor(x);
    const iy = Math.floor(y);
    const nextX = (ix + 1) % width;
    const nextY = ((iy + 1) % height) * width;
    const row = iy * width;
    const sx = (x - ix) ** 2 * (3 - 2 * (x - ix));
    const sy = (y - iy) ** 2 * (3 - 2 * (y - iy));
    return mix(
      mix(noise[row + ix], noise[row + nextX], sx),
      mix(noise[nextY + ix], noise[nextY + nextX], sx),
      sy
    );
  };
}

function rgb(hex) {
  const value = Number.parseInt(hex.slice(1), 16);
  return [value >>> 16, (value >>> 8) & 255, value & 255];
}

function colorBytes(buffer, index, substrate, coating, amount, variation) {
  const r = mix(substrate[0], coating[0], amount) * variation;
  const g = mix(substrate[1], coating[1], amount) * variation;
  const b = mix(substrate[2], coating[2], amount) * variation;
  buffer[index] = clamp(r, 0, 255);
  buffer[index + 1] = clamp(g, 0, 255);
  buffer[index + 2] = clamp(b, 0, 255);
  buffer[index + 3] = 255;
}

function textureMaps(size, sample, relief) {
  const pixelCount = size * size;
  const albedo = new Uint8Array(pixelCount * 4);
  const packed = new Uint8Array(pixelCount * 4);
  const normals = new Uint8Array(pixelCount * 4);
  const height = new Float32Array(pixelCount);

  for (let y = 0; y < size; y++) {
    const v = (y + 0.5) / size;
    for (let x = 0; x < size; x++) {
      const i = y * size + x;
      height[i] = sample((x + 0.5) / size, v, i * 4, albedo, packed);
    }
  }

  // Derive tangent-space normals from a periodic height field rather than independent RGB noise.
  for (let y = 0; y < size; y++) {
    const previous = ((y + size - 1) % size) * size;
    const next = ((y + 1) % size) * size;
    for (let x = 0; x < size; x++) {
      const row = y * size;
      const dx = (height[row + ((x + size - 1) % size)] - height[row + ((x + 1) % size)]) * relief;
      const dy = (height[previous + x] - height[next + x]) * relief;
      const inverse = 127.5 / Math.sqrt(1 + dx * dx + dy * dy);
      const index = (row + x) * 4;
      normals[index] = 127.5 + dx * inverse;
      normals[index + 1] = 127.5 + dy * inverse;
      normals[index + 2] = 127.5 + inverse;
      normals[index + 3] = 255;
    }
  }

  return { albedo, normals, packed };
}

function physical(a, index, occlusion, roughness, metalness) {
  a[index] = clamp(occlusion) * 255;
  a[index + 1] = clamp(roughness) * 255;
  a[index + 2] = clamp(metalness) * 255;
  a[index + 3] = 255;
}

function sampleWall(theme, palette, noise) {
  const masonry = theme === 0;
  const office = theme === 1;
  const face = rgb(palette.wall);
  const joint = rgb(masonry ? '#51473e' : office ? '#655d52' : '#4b4c48');
  const scale = rgb(masonry ? '#755338' : office ? '#7b7263' : '#766858');
  const stain = rgb('#4c3932');
  const column = tileField(36, 3, 177216);
  const rustSources = masonry ? [0.19, 0.81] : [0.211, 0.651];
  const runoffHeight = masonry ? 0.73 : 0.84;

  return (u, v, i, albedo, packed) => {
    const { macro, stone, grain, pin, streak } = noise;
    const colour = macro(u, v);
    const pore = grain(u, v);
    const chip = stone(u, v);
    const fine = pin(u, v);
    const vertical = streak(u, v);
    const row = Math.floor(v * 4);
    const brickX = fract(u * 3 + (row % 2) * 0.5);
    const brickY = fract(v * 4);
    const horizontalJoint = Math.min(brickY, 1 - brickY);
    const verticalJoint = Math.min(brickX, 1 - brickX);
    const jointWidth = 0.012 + chip * 0.014;
    let fill = office
      ? smooth(0.005, 0.014, Math.min(fract(u * 2), 1 - fract(u * 2)))
      : smooth(jointWidth, jointWidth + 0.019, Math.min(horizontalJoint, masonry ? verticalJoint : 1));
    if (office && colour > 0.33) fill = mix(fill, 1, 0.76);

    let runoff = 0;
    for (const x of rustSources) {
      const dx = Math.min(Math.abs(u - x), 1 - Math.abs(u - x));
      const fall = fract(runoffHeight - v);
      const width = (0.011 + fall * 0.052) * (0.56 + vertical * 0.86);
      const trace = (1 - smooth(0.001, width, dx)) * (1 - smooth(0.018, 0.65, fall));
      runoff = Math.max(runoff, trace * (vertical * 0.84 + 0.16));
    }
    const damp = smooth(0.47, 0.81, column(u, v) * 0.67 + colour * 0.33) * (1 - smooth(0.04, 0.47, v));
    const exfoliation = smooth(office ? 0.64 : 0.56, 0.9, colour * 0.4 + chip * 0.42 + pore * 0.18);
    const brightness =
      0.89 + colour * 0.12 + chip * 0.12 + (fine - 0.5) * (office ? 0.05 : 0.092) - runoff * 0.1 - damp * 0.09;
    if (fill < 0.99) {
      colorBytes(albedo, i, joint, face, 0.19 + fill * 0.81, brightness);
    } else {
      const weather = runoff > exfoliation && !office;
      colorBytes(
        albedo,
        i,
        face,
        weather ? stain : scale,
        weather ? runoff * 0.74 : exfoliation * 0.74,
        brightness
      );
    }
    physical(
      packed,
      i,
      0.72 + fill * 0.27 - damp * 0.08,
      (office ? 0.72 : 0.87) + pore * 0.1 - damp * 0.24 - runoff * 0.1,
      0
    );
    return fill * 0.25 - exfoliation * 0.058 + chip * 0.12 + pore * (office ? 0.046 : 0.102) + fine * 0.025;
  };
}

function aggregateField(seed, cols, rows) {
  const cells = new Float32Array(cols * rows * 4);
  for (let i = 0; i < cells.length; i++) {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    cells[i] = seed / 4294967296;
  }
  return (u, v, irregularity) => {
    const x = u * cols;
    const y = v * rows;
    const xx = Math.floor(x),
      yy = Math.floor(y);
    const i = (yy * cols + xx) * 4;
    const dx = (x - xx - 0.25 - cells[i] * 0.5) * (1 + cells[i + 2] * 0.45);
    const dy = y - yy - 0.27 - cells[i + 1] * 0.46;
    const radius = 0.115 + cells[i + 2] * 0.1 + irregularity * 0.07;
    return (
      (1 - smooth(radius * 0.7, radius, Math.hypot(dx, dy))) *
      (cells[i + 3] < 0.32 ? -0.85 : 0.6 + cells[i + 3] * 0.4)
    );
  };
}

function sampleFloor(theme, palette, noise) {
  const office = theme === 1;
  const roof = theme === 2;
  const face = rgb(palette.floor);
  const joint = rgb(roof ? '#303a3b' : '#382f25');
  const weather = rgb(roof ? '#808586' : office ? '#9b8470' : '#8d7c6b');
  const wet = rgb(roof ? '#505e65' : '#5b4c3f');
  const aggregate = aggregateField(37924 + theme * 5901, roof ? 78 : 104, roof ? 81 : 91);

  return (u, v, i, albedo, packed) => {
    const { macro, stone, grain, pin } = noise;
    const cloud = macro(u, v);
    const meso = stone(u, v);
    const fine = grain(u, v);
    const sharp = pin(u, v);
    const grains = aggregate(u, v, fine);
    const wear = smooth(0.42, 0.87, cloud * 0.54 + meso * 0.3 + fine * 0.16);
    const edgeX = fract(u * (office ? 3 : 1));
    const edgeY = fract(v * (office ? 3 : 1));
    const edgeDist = Math.min(edgeX, 1 - edgeX, edgeY, 1 - edgeY);
    const seam = smooth(0.0015 + fine * 0.003, 0.009 + fine * 0.005, edgeDist);
    const crackY = 0.51 + 0.06 * Math.sin(TAU * (u * 1.0 + 0.2)) + (meso - 0.5) * 0.04;
    const fracture =
      roof || office
        ? 0
        : (1 - smooth(0.0015, 0.005, Math.abs(v - crackY))) * smooth(0.58, 0.8, cloud + fine * 0.11);
    const patch = smooth(roof ? 0.57 : 0.62, 0.84, cloud * 0.68 + meso * 0.19 + fine * 0.13);
    const fill = seam * (1 - fracture * 0.35);
    const brightness =
      0.92 + cloud * 0.081 + meso * 0.07 + (sharp - 0.5) * 0.067 + grains * (office ? 0.29 : roof ? 0.3 : 0.22);
    if (fill < 0.99) {
      colorBytes(albedo, i, joint, face, fill, brightness);
    } else {
      colorBytes(
        albedo,
        i,
        face,
        patch > wear * 0.7 ? wet : weather,
        patch > wear * 0.7 ? patch * 0.38 : wear * 0.3,
        brightness
      );
    }
    const roughness = (roof ? 0.91 : office ? 0.63 : 0.76) + fine * 0.117 - patch * (office ? 0.18 : 0.22);
    physical(packed, i, 0.73 + fill * 0.25 - patch * 0.03, mix(0.91, roughness, fill), 0);
    return 0.215 * fill + meso * 0.065 + fine * 0.092 + grains * (roof ? 0.14 : office ? 0.032 : 0.062);
  };
}

function sampleCeiling(theme, palette, noise) {
  const face = rgb(palette.ceiling);
  const joint = rgb('#292825');
  const scale = rgb('#86765e');
  const office = theme === 1;

  return (u, v, i, albedo, packed) => {
    const cloud = noise.macro(u, v);
    const medium = noise.stone(u, v);
    const grain = noise.grain(u, v);
    const grainHigh = noise.pin(u, v);
    const x = fract(u * (office ? 3 : 2));
    const y = fract(v * (office ? 3 : 2));
    const distance = Math.min(x, y, 1 - x, 1 - y);
    const seam = smooth(0.007, 0.022, distance);
    const drip = smooth(0.57, 0.79, cloud * 0.51 + medium * 0.3 + grain * 0.19);
    const holes = smooth(0.64, 0.89, grain * 0.65 + grainHigh * 0.35);
    const brightness =
      0.91 +
      cloud * 0.13 +
      medium * 0.085 +
      grainHigh * 0.075 -
      drip * 0.095 -
      holes * (office ? 0.221 : 0.083);
    colorBytes(
      albedo,
      i,
      seam < 0.99 ? joint : face,
      seam < 0.99 ? face : scale,
      seam < 0.99 ? seam : drip * 0.34,
      brightness
    );
    physical(packed, i, 0.78 + seam * 0.21 - drip * 0.06, 0.85 + grain * 0.1, 0);
    return seam * 0.25 + medium * 0.064 + grainHigh * 0.04 - holes * (office ? 0.068 : 0.035);
  };
}

function sampleMetal(palette, noise, coated) {
  const face = rgb(coated ? palette.accent : palette.steel);
  const oxide = rgb(coated ? '#62321d' : '#6f4d36');
  const substrate = rgb('#8a908c');
  const scratch = tileField(9, 83, 35279 + (coated ? 911 : 0));

  return (u, v, i, albedo, packed) => {
    const cloud = noise.macro(u, v);
    const meso = noise.stone(u, v);
    const fine = noise.grain(u, v);
    const sharp = noise.pin(u, v);
    const vertical = noise.streak(u, v);
    const scored = scratch(u, v);
    const scratchMask = smooth(0.77, 0.93, scored) * (0.4 + sharp * 0.6);
    const abrasion = smooth(0.59, 0.84, cloud * 0.46 + meso * 0.32 + fine * 0.22) + scratchMask * 0.51;
    const corrosion = smooth(0.52, 0.84, cloud * 0.31 + meso * 0.24 + vertical * 0.45);
    const coating = corrosion > abrasion * 0.58 ? oxide : substrate;
    const wear = Math.max(0, corrosion > abrasion * 0.58 ? corrosion * 0.83 : abrasion * 0.74);
    const zinc = coated ? 0 : (meso - 0.5) * 0.16;
    const brightness = 0.9 + cloud * 0.18 + zinc + fine * 0.09 + (sharp - 0.5) * 0.09 + scratchMask * 0.3;
    colorBytes(albedo, i, face, coating, wear, brightness);
    const roughness = (coated ? 0.56 : 0.51) + meso * 0.13 + corrosion * 0.32 - abrasion * 0.12;
    const metalness = (coated ? 0.05 : 0.62) + abrasion * 0.32 - corrosion * 0.46;
    physical(packed, i, 0.98 - corrosion * 0.1, roughness, metalness);
    return 0.34 + fine * 0.07 + sharp * 0.053 + corrosion * 0.17 - scratchMask * 0.14 - abrasion * 0.035;
  };
}

/** Reproducible raw RGBA fields. No GPU objects cross the worker boundary. */
export function bakeSurfaces(themeIndex, palette) {
  const seed = 480931 + themeIndex * 100003;
  const noise = {
    macro: tileField(5, 7, seed),
    stone: tileField(22, 18, seed + 3131),
    grain: tileField(149, 137, seed + 7883),
    pin: tileField(302, 269, seed + 15371),
    streak: tileField(69, 8, seed + 18617)
  };
  const profiles = [
    ['wall', 512, sampleWall(themeIndex, palette, noise), 5.1, 1.0],
    ['floor', 512, sampleFloor(themeIndex, palette, noise), 5.6, 0.9],
    ['ceiling', 256, sampleCeiling(themeIndex, palette, noise), 3.9, 0.72],
    ['steel', 256, sampleMetal(palette, noise, false), 3.1, 0.77],
    ['accent', 256, sampleMetal(palette, noise, true), 3.7, 0.84]
  ];
  return profiles.map(([name, size, sample, relief, strength]) => ({
    name,
    size,
    strength,
    ...textureMaps(size, sample, relief)
  }));
}
