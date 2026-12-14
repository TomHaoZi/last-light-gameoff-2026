import { Texture, TextureSource, Vector2 } from 'three';
import { waitForRenderIdle } from './render-idle.js';

export async function uploadTexture(
  renderer,
  original,
  canContinue,
  rows = 128,
  schedule = waitForRenderIdle
) {
  if (!canContinue()) return null;
  const image = original.image;
  let warmed;
  let committed = false;

  try {
    for (let y = 0; y < image.height; y += rows) {
      if (!canContinue()) return null;
      const height = Math.min(rows, image.height - y);
      const bitmap = await createImageBitmap(image, 0, y, image.width, height, {
        colorSpaceConversion: 'none',
        premultiplyAlpha: 'none'
      });
      try {
        await schedule();
        if (!canContinue()) return null;
        if (!warmed) {
          warmed = original.clone();
          // Keep the full source for normal re-upload after context restoration.
          // Allocate a separate target so an early encounter uses the original.
          warmed.source = new TextureSource(image);
          warmed.source.dataReady = false;
          warmed.needsUpdate = true;
          const autoMips = warmed.mipmapsAutoUpdate;
          warmed.mipmapsAutoUpdate = false;
          try {
            renderer.initTexture(warmed);
          } finally {
            warmed.source.dataReady = true;
            warmed.mipmapsAutoUpdate = autoMips;
          }
        }
        const autoMips = warmed.mipmapsAutoUpdate;
        warmed.mipmapsAutoUpdate = autoMips && y + height === image.height;
        try {
          renderer.copyTextureToTexture(new Texture(bitmap), warmed, null, new Vector2(0, y));
        } finally {
          warmed.mipmapsAutoUpdate = autoMips;
        }
      } finally {
        bitmap.close();
      }
    }
    committed = true;
    return warmed;
  } finally {
    if (!committed) warmed?.dispose();
  }
}

export function uploaded(renderer, texture) {
  return !!renderer.properties.get(texture)?.__webglTexture;
}

const slots = ['map', 'roughnessMap', 'normalMap', 'metalnessMap'];
function canSplit(map) {
  return (
    map.image.width >= 1536 &&
    typeof ImageBitmap !== 'undefined' &&
    map.image instanceof ImageBitmap &&
    typeof createImageBitmap === 'function' &&
    !map.mipmaps.length
  );
}

// Several costumes, both LODs and the film can point to the same map.
// Retarget their slots together only once the last strip has arrived.
export class TextureBatch {
  bindings = new Map();

  collect = ({ material }) => this.track(material, false);

  // A future clone inherits the resident map without uploading costumes
  // which won't appear in this room.
  follow = ({ material }) => this.track(material, true);

  track(material, sharedOnly) {
    if (!material) return;
    for (const key of slots) {
      const map = material[key];
      if (!map?.image || map.isRenderTargetTexture) continue;
      if (!this.bindings.has(map)) {
        if (sharedOnly) continue;
        this.bindings.set(map, []);
      }
      this.bindings.get(map).push([material, key]);
    }
  }

  async upload(renderer, active, schedule) {
    const resident = (map) => uploaded(renderer, map);
    const split = [],
      regular = [];
    for (const map of this.bindings.keys()) {
      if (canSplit(map)) split.push(map);
      else regular.push(map);
    }
    const send = async (maps, inStrips) => {
      for (const map of maps) {
        if (!active()) return;
        if (resident(map)) continue;
        if (inStrips) {
          const needed = () => active() && !resident(map);
          const copy = await uploadTexture(renderer, map, needed, 384, schedule).catch(() => null);
          if (copy) {
            for (const [material, key] of this.bindings.get(map))
              if (material[key] === map) material[key] = copy;
            continue;
          }
        }
        if (map.image.width >= 512) await schedule();
        if (active() && !resident(map)) renderer.initTexture(map);
      }
    };
    await Promise.all([send(split, true), send(regular, false)]);
  }
}
