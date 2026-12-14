import {
  Texture, TextureLoader, RepeatWrapping, SRGBColorSpace, Vector2
} from 'three';
import { waitForRenderIdle } from './render-idle.js';
import { uploadTexture } from './texture-transfer.js';

const FLOOR = ['boiler', 'archive-floor', 'roof'];
const SURFACES = {
  boiler: { tint: '#e3ded0', normal: .67 },
  block: { tint: '#acb9b7', normal: .67 },
  roof: { tint: '#e4e3dc', normal: .67 },
  'archive-floor': { tint: '#c2c7c1', normal: .82, roughness: .86 },
  'archive-plaster': { tint: '#b5beb3', normal: .76 }
};

function varyArchivePlaster(material) {
  const weather = material.onBeforeCompile, key = material.customProgramCacheKey();
  material.customProgramCacheKey = () => key + ':archive-plaster-panel-uv-v2';
  material.onBeforeCompile = shader => {
    weather.call(material, shader);
    // Offset each wall column horizontally. Salt and damp still run down
    // the wall, and all four material channels stay registered.
    shader.vertexShader = shader.vertexShader.replace('#include <uv_vertex>', `
      #include <uv_vertex>
      #ifdef USE_INSTANCING
        vec2 wallCell = (modelMatrix * instanceMatrix[3]).xz;
        float plasterOffset = fract(dot(wallCell, vec2(.373, .629)));
        vMapUv.x += plasterOffset;
        vNormalMapUv.x += plasterOffset;
        vAoMapUv.x += plasterOffset;
        vRoughnessMapUv.x += plasterOffset;
        vMetalnessMapUv.x += plasterOffset;
      #endif
    `);
  };
}

// Keep exactly one set per viewport. Office ↔ archive uses the same real
// plaster and terrazzo; changing floors needn't decode or re-upload them.
const surfacesByView = new WeakMap();

function free(textures) {
  for (const texture of textures) {
    texture.dispose();
    texture.image?.close?.();
  }
}

export function releasePhotos(view, nextTheme) {
  const old = surfacesByView.get(view);
  if (!old || old.theme === nextTheme) return;
  surfacesByView.delete(view);
  for (const maps of old.ready.values()) free(maps);
}

async function decode(asset, role) {
  const url = new URL('./assets/surfaces/' + asset + '-' + role + '.webp', import.meta.url).href;
  if (typeof createImageBitmap === 'function') {
    const response = await fetch(url);
    if (!response.ok) throw Error('No map for ' + asset);
    const blob = await response.blob();
    try {
      const image = await createImageBitmap(blob, {
        imageOrientation: 'flipY', colorSpaceConversion: 'none', premultiplyAlpha: 'none'
      });
      const texture = new Texture(image);
      texture.flipY = false;
      return texture;
    } catch { /* Fall through to the browser's image decoder. */ }
  }
  return new TextureLoader().loadAsync(url);
}

async function prepare(view, bank, asset) {
  const results = await Promise.allSettled(['color', 'normal', 'arm'].map(role => decode(asset, role)));
  const maps = results.filter(t => t.status === 'fulfilled').map(t => t.value);
  let retained = false;
  try {
    if (maps.length !== 3) return;
    const renderer = view.renderer;
    const anisotropy = Math.min(8, renderer.capabilities.getMaxAnisotropy());
    // During the office reveal, advance one strip per surface each frame.
    // A late network response must go back to the shared idle queue as
    // soon as the player can move. Never wait for a map to release input.
    const schedule = () => view.theme === 1 && view.scenery && !view.last?.time
      ? new Promise(requestAnimationFrame) : waitForRenderIdle();
    const current = () => bank === surfacesByView.get(view) && !renderer.getContext().isContextLost();
    maps[0].colorSpace = SRGBColorSpace;
    for (const [index,texture] of maps.entries()) {
      texture.wrapS = texture.wrapT = RepeatWrapping;
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
      // Even a decoded field can take an entire frame if the five remaining
      // maps hit the renderer simultaneously. Never expose a partial PBR set.
      if (texture.image.width >= 1536 && typeof ImageBitmap !== 'undefined' &&
          texture.image instanceof ImageBitmap && typeof createImageBitmap === 'function') {
        const ready = await uploadTexture(renderer, texture, current, 256, schedule).catch(() => null);
        if (ready) {
          maps[index] = ready;
          texture.dispose();
          continue;
        }
      }
      await waitForRenderIdle();
      if (!current()) return;
      renderer.initTexture(texture);
    }
    bank.ready.set(asset, maps);
    retained = true;
    return maps;
  } catch { return; }
  finally {
    if (!retained) free(maps);
    bank.pending.delete(asset);
  }
}

export async function mountPhotoSurfaces(visual) {
  const {stage, theme, materials} = visual;
  releasePhotos(visual, theme);
  if (!surfacesByView.has(visual)) surfacesByView.set(visual, {theme, ready:new Map(), pending:new Map()});
  const bank = surfacesByView.get(visual);
  const targets = [{ material: materials.floor, asset: FLOOR[theme] }];
  if (theme === 0) targets.push({ material: materials.wall, asset: 'block' });
  if (theme === 1) {
    // Both plaster sets have the same maps. Use the same UV layout from
    // the first frame, so the photo handoff only changes the samplers.
    varyArchivePlaster(materials.wall);
    targets.push({ material: materials.wall, asset: 'archive-plaster' });
  }

  return Promise.all(targets.map(async ({ material, asset }) => {
    let maps = bank.ready.get(asset);
    if (!maps) {
      if (!bank.pending.has(asset)) bank.pending.set(asset, prepare(visual, bank, asset));
      maps = await bank.pending.get(asset);
      if (!maps || visual.stage !== stage) return { asset, loaded: false };
    }
    const previous = new Set([material.map, material.normalMap, material.aoMap, material.roughnessMap, material.metalnessMap]);
    const [map, normalMap, surfaceMap] = maps;
    const { tint, normal, roughness = 1 } = SURFACES[asset];
    material.map = map;
    material.normalMap = normalMap;
    material.normalScale = new Vector2(normal, normal);
    if (asset === 'archive-floor') material.aoMapIntensity = .78;
    material.aoMap = material.roughnessMap = material.metalnessMap = surfaceMap;
    material.color.set(tint);
    material.roughness = roughness;
    material.needsUpdate = true;
    for (const texture of previous) texture?.dispose();
    visual.localTextures = visual.localTextures.filter(texture => !previous.has(texture));
    return { asset, loaded: true };
  }));
}
