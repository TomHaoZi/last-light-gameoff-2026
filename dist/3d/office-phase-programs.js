import { BackSide, DoubleSide, FrontSide, MeshDepthMaterial, Scene } from 'three';
import { waitForRenderIdle } from './render-idle.js';

const shadowSide = [BackSide, FrontSide, DoubleSide];

// Characters share a program layout, even though each has independent
// bones and cloth uniforms. The deforming depth pass is its own layout.
function depthLayout(object, source) {
  const { attributes, morphAttributes } = object.geometry;
  const custom = object.customDepthMaterial;
  return [
    custom?.customProgramCacheKey() ?? '-',
    custom?.depthPacking ?? '-',
    source.shadowSide ?? shadowSide[source.side],
    source.map?.channel ?? '-',
    source.alphaMap?.channel ?? '-',
    source.displacementMap?.channel ?? '-',
    Boolean(source.alphaToCoverage || source.alphaTest),
    Boolean(object.isInstancedMesh),
    Boolean(object.instanceColor),
    Boolean(object.isSkinnedMesh),
    Boolean(attributes.normal),
    Boolean(attributes.tangent),
    attributes.color?.itemSize ?? 0,
    morphAttributes.position?.length ?? 0,
    morphAttributes.normal?.length ?? 0,
    morphAttributes.color?.length ?? 0
  ].join('/');
}

function depthMaterial(source) {
  // The normal PCF depth pass uses these flags from the visible material.
  return new MeshDepthMaterial({
    side: source.shadowSide ?? shadowSide[source.side],
    map: source.map,
    alphaMap: source.alphaMap,
    alphaTest: source.alphaToCoverage ? 0.5 : source.alphaTest,
    displacementMap: source.displacementMap,
    displacementScale: source.displacementScale,
    displacementBias: source.displacementBias
  });
}

// Match the real light rig and HDR format. Restore the framebuffer
// synchronously, before the driver's completion promise can yield.
export function compileForView({ renderer, camera, scene, frameTarget }, group) {
  const previous = renderer.getRenderTarget();
  try {
    renderer.setRenderTarget(frameTarget);
    return renderer.compileAsync(group, camera, scene);
  } finally {
    renderer.setRenderTarget(previous);
  }
}

export function makeOfficeProgramWarmup(
  renderer,
  stage,
  rig,
  shadow,
  isCurrent,
  schedule = waitForRenderIdle,
  { pairDepth = false } = {}
) {
  const shadowScene = new Scene();
  // Borrow the light list for linking only. This scene is never rendered.
  shadowScene.children.push(rig);
  const reflected = new Set();
  const shadowVariants = new Set();
  const owned = new Set();
  stage.addEventListener('removed', () => {
    for (const material of owned) material.dispose();
    owned.clear();
    shadowVariants.clear();
  });

  async function reflect(materials, defer = true) {
    const programs = new Set();
    for (const material of materials) {
      const variants = renderer.properties.get(material).programs;
      if (!variants) continue;
      for (const program of variants.values()) {
        if (!reflected.has(program)) programs.add(program);
      }
    }
    // compileAsync links the shaders, but Three does uniform and attribute
    // reflection lazily. Check a linked group in one slot so reading the
    // compiler log doesn't flush a whole new frame for every material.
    if (!programs.size) return;
    if (defer) await schedule();
    if (!isCurrent()) return;
    for (const program of programs) {
      if (!program.program || reflected.has(program) || !program.isReady()) continue;
      program.getUniforms();
      reflected.add(program);
    }
  }

  return async (target, { shadowsOnly = false, colour } = {}) => {
    const materials = new Set();
    const casters = [];
    const visit = shadowsOnly ? 'traverseVisible' : 'traverse';
    target[visit]((object) => {
      if (shadowsOnly && !object.castShadow) return;
      for (const source of Array.isArray(object.material) ? object.material : [object.material]) {
        if (!source) continue;
        if (!shadowsOnly) materials.add(source);
        if (object.isMesh && object.castShadow) casters.push([object, source]);
      }
    });
    // The colour pass is shared with the arrival queue. Link animated
    // shadows first so they are ready before the doors begin to part.
    const moving = casters.some(([mesh]) => mesh.customDepthMaterial);
    // The outdoor set has two shadow casters (sun and lamp) and no
    // closed lift on direct entry. Collect both program lists before
    // reflecting them to avoid flushing the GPU twice during a turn.
    if (!moving && !pairDepth && !colour) {
      await reflect(materials);
      materials.clear();
    }
    // The title cast and late roof props submit colour and depth together.
    // Drain both before inspecting uniforms, even on a room change.
    const pending = colour ? [colour] : [];

    for (const [object, source] of casters) {
      if (!isCurrent() || !shadow.map) break;
      const variant = depthLayout(object, source);
      if (shadowVariants.has(variant)) continue;
      if (!pending.length && !pairDepth) await schedule();
      if (!isCurrent() || !shadow.map) break;
      if (shadowVariants.has(variant)) continue;
      shadowVariants.add(variant);

      // Match the live PCF pass. An actor owns its deformation shader and
      // releases it with the costume, even if it leaves this stage early.
      const material = object.customDepthMaterial ?? depthMaterial(source);
      if (object.customDepthMaterial) material.side = source.shadowSide ?? shadowSide[source.side];
      else owned.add(material);
      const proxy = Object.create(object);
      proxy.children = [];
      proxy.material = material;
      const previous = renderer.getRenderTarget();
      try {
        renderer.setRenderTarget(shadow.map);
        pending.push(renderer.compileAsync(proxy, shadow.camera, shadowScene));
      } finally {
        renderer.setRenderTarget(previous);
      }
      materials.add(material);
    }
    await Promise.all(pending);
    if (isCurrent()) await reflect(materials, !colour);
  };
}
