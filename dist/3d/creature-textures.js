import { uploaded, uploadTexture } from './texture-transfer.js';
import { waitForRenderIdle } from './render-idle.js';

const TEXTURE_FIELDS = ['map', 'normalMap'];
const rendererPreparations = new WeakMap();

export function setNurseFilter(material, anisotropy) {
  for (const field of TEXTURE_FIELDS) {
    const texture = material[field];
    if (texture && texture.anisotropy < anisotropy) {
      texture.anisotropy = anisotropy;
      texture.needsUpdate = true;
    }
  }
}

function nurseTextures(template, anisotropy) {
  const textures = new Set();
  template.traverse((object) => {
    if (!object.isMesh) return;
    setNurseFilter(object.material, anisotropy);
    for (const field of TEXTURE_FIELDS) {
      const texture = object.material[field];
      if (texture?.image instanceof ImageBitmap && !texture.mipmaps.length) textures.add(texture);
    }
  });
  return [...textures].sort((a, b) => b.image.width * b.image.height - a.image.width * a.image.height);
}

// Do not have the lift issue a second full-size upload while a strip copy is
// underway. The original texture stays usable on a failed or late copy.
export function stagedTexture(renderer, source) {
  const preparation = rendererPreparations.get(renderer);
  return !!preparation && (preparation.pending.has(source) || preparation.textures.has(source));
}

export function prepareNurseTextures(renderer, template, express = () => false) {
  if (
    typeof createImageBitmap !== 'function' ||
    typeof ImageBitmap === 'undefined' ||
    typeof requestIdleCallback !== 'function' ||
    rendererPreparations.has(renderer)
  )
    return;

  const quality = Math.min(8, renderer.capabilities.getMaxAnisotropy());
  const pending = new Set(nurseTextures(template, quality));
  const preparation = { textures: new Map(), version: 0, pending };
  rendererPreparations.set(renderer, preparation);
  const context = renderer.getContext();
  let contextLost = false;
  const stop = () => {
    contextLost = true;
  };
  renderer.domElement.addEventListener('webglcontextlost', stop, { once: true });
  const upload = async () => {
    try {
      const schedule = () => (express() ? new Promise(requestAnimationFrame) : waitForRenderIdle());
      for (const texture of pending) {
        if (contextLost) break;
        const canContinue = () => !contextLost && !context.isContextLost() && !uploaded(renderer, texture);
        const warmed = await uploadTexture(renderer, texture, canContinue, 256, schedule);
        if (warmed) {
          preparation.textures.set(texture, warmed);
          preparation.version++;
        }
        pending.delete(texture);
      }
    } catch {
      // The authored texture remains available if staging is unsupported.
    } finally {
      pending.clear();
      renderer.domElement.removeEventListener('webglcontextlost', stop);
    }
  };
  void upload();
}

export function applyPreparedCreatureTextures(actor) {
  const { renderer } = actor;
  const prepared = rendererPreparations.get(renderer);
  if (!prepared?.version || actor.nurseTextureVersion === prepared.version) return;
  actor.nurseTextureVersion = prepared.version;

  actor.body.group.traverse((object) => {
    if (!object.isMesh) return;
    for (const field of TEXTURE_FIELDS) {
      const original = object.material[field];
      const warmed = prepared.textures.get(original);
      if (warmed && !uploaded(renderer, original)) object.material[field] = warmed;
    }
  });
}
