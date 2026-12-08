import {
  AdditiveBlending,
  CanvasTexture,
  Color,
  Group,
  Sprite,
  SpriteMaterial,
  SRGBColorSpace,
  Vector3,
} from 'three';
import { MOON_DIRECTION, moonState } from './moon-state.js';

const DISTANCE = 112;
const MOON_RADIUS = 3.4;
const DIRECTION = new Vector3(MOON_DIRECTION.x, MOON_DIRECTION.y, MOON_DIRECTION.z).normalize();

function seeded(seed) {
  let value = seed >>> 0;
  return () => {
    value = (value * 1664525 + 1013904223) >>> 0;
    return value / 0x100000000;
  };
}

/** A grey lunar disc with maria and craters; the tint is applied by material. */
function moonTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 512;
  const ctx = canvas.getContext('2d');
  const random = seeded(0x1a5e);
  const gradient = ctx.createRadialGradient(236, 224, 18, 256, 256, 256);
  gradient.addColorStop(0, '#fbf6ec');
  gradient.addColorStop(.58, '#d9d2c7');
  gradient.addColorStop(.88, '#aaa298');
  gradient.addColorStop(1, '#7d756d');
  ctx.fillStyle = gradient;
  ctx.beginPath();
  ctx.arc(256, 256, 254, 0, Math.PI * 2);
  ctx.fill();

  // Broad maria, kept away from the rim so the disc still reads as a sphere.
  ctx.globalAlpha = .30;
  ctx.fillStyle = '#625f5b';
  for (let index = 0; index < 9; index++) {
    const angle = random() * Math.PI * 2;
    const radius = 30 + random() * 120;
    const x = 256 + Math.cos(angle) * radius;
    const y = 256 + Math.sin(angle) * radius;
    const rx = 28 + random() * 58;
    const ry = rx * (.55 + random() * .55);
    ctx.beginPath();
    ctx.ellipse(x, y, rx, Math.min(ry, 190), random() * Math.PI, 0, Math.PI * 2);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Craters with a lit upper-left rim and a shadow on the lower-right.
  for (let index = 0; index < 46; index++) {
    const angle = random() * Math.PI * 2;
    const radius = Math.sqrt(random()) * 220;
    const x = 256 + Math.cos(angle) * radius;
    const y = 256 + Math.sin(angle) * radius;
    if (Math.hypot(x - 256, y - 256) > 244) continue;
    const r = 2 + random() * 15;
    ctx.globalAlpha = .24 + random() * .26;
    ctx.fillStyle = '#5b5956';
    ctx.beginPath();
    ctx.arc(x, y, r, 0, Math.PI * 2);
    ctx.fill();
    ctx.globalAlpha = .30;
    ctx.fillStyle = '#f4eee3';
    ctx.beginPath();
    ctx.arc(x - r * .24, y - r * .24, r * .82, Math.PI * .85, Math.PI * 1.95);
    ctx.fill();
  }
  ctx.globalAlpha = 1;

  // Slight terminator so the moon is not a flat sticker.
  const shade = ctx.createLinearGradient(80, 80, 470, 470);
  shade.addColorStop(0, 'rgba(0,0,0,0)');
  shade.addColorStop(.62, 'rgba(0,0,0,0)');
  shade.addColorStop(1, 'rgba(8,6,6,.56)');
  ctx.fillStyle = shade;
  ctx.beginPath();
  ctx.arc(256, 256, 254, 0, Math.PI * 2);
  ctx.fill();

  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

function haloTexture() {
  const canvas = document.createElement('canvas');
  canvas.width = canvas.height = 256;
  const ctx = canvas.getContext('2d');
  const glow = ctx.createRadialGradient(128, 128, 8, 128, 128, 126);
  glow.addColorStop(0, 'rgba(255,255,255,.95)');
  glow.addColorStop(.20, 'rgba(255,240,225,.55)');
  glow.addColorStop(.48, 'rgba(255,160,120,.18)');
  glow.addColorStop(1, 'rgba(255,80,40,0)');
  ctx.fillStyle = glow;
  ctx.fillRect(0, 0, 256, 256);
  const texture = new CanvasTexture(canvas);
  texture.colorSpace = SRGBColorSpace;
  return texture;
}

export function createBloodMoon() {
  const group = new Group();
  group.name = 'BloodMoon';
  group.matrixAutoUpdate = true;
  group.visible = false;

  const material = new SpriteMaterial({
    map: moonTexture(),
    transparent: true,
    opacity: 0,
    fog: false,
    depthWrite: false,
    toneMapped: false,
  });
  const disc = new Sprite(material);
  disc.scale.set(MOON_RADIUS * 2, MOON_RADIUS * 2, 1);
  disc.renderOrder = 88;
  disc.frustumCulled = false;
  group.add(disc);

  const haloMaterial = new SpriteMaterial({
    map: haloTexture(),
    color: new Color('#d8e7ff'),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    depthTest: true,
    fog: false,
    toneMapped: false,
  });
  const halo = new Sprite(haloMaterial);
  halo.scale.set(18, 18, 1);
  halo.renderOrder = 87;
  group.add(halo);

  const innerMaterial = new SpriteMaterial({
    map: haloMaterial.map,
    color: new Color('#fff3da'),
    transparent: true,
    opacity: 0,
    blending: AdditiveBlending,
    depthWrite: false,
    fog: false,
    toneMapped: false,
  });
  const inner = new Sprite(innerMaterial);
  inner.scale.set(7.4, 7.4, 1);
  inner.renderOrder = 89;
  group.add(inner);

  return { group, disc, halo, inner, material, haloMaterial, innerMaterial };
}

export function updateBloodMoon(moon, { night = 0, blood = 0, camera, time = 0, reduced = false } = {}) {
  if (!moon || !camera) return null;
  const state = moonState(night, blood, time, reduced);
  moon.group.visible = state.opacity > .004;
  if (!moon.group.visible) return state;
  moon.group.position.copy(camera.position).addScaledVector(DIRECTION, DISTANCE);
  // The moon is a spherical-looking disc, not a circle texture wrapped around
  // a sphere (which pinches the lunar surface and exposes a square seam).
  moon.material.rotation = .12;
  const [r, g, b] = state.core;
  moon.material.opacity = state.opacity;
  moon.material.color.setRGB(r * 1.35, g * 1.35, b * 1.35);
  moon.haloMaterial.opacity = state.haloOpacity;
  moon.haloMaterial.color.setRGB(.62 + .38 * state.blood, .42 - .31 * state.blood, .40 - .33 * state.blood);
  moon.halo.scale.setScalar(state.haloScale);
  moon.innerMaterial.opacity = state.haloOpacity * .55;
  moon.innerMaterial.color.setRGB(1, .70 - .45 * state.blood, .55 - .40 * state.blood);
  moon.inner.scale.setScalar(6.5 + 4.6 * state.blood);
  moon.disc.scale.set(MOON_RADIUS * 2 * state.discScale, MOON_RADIUS * 2 * state.discScale, 1);
  return state;
}
