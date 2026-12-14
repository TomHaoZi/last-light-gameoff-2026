import { uploaded } from './texture-transfer.js';
import { prepareWorkerTextures } from './creature.js';
import { compileForView, makeOfficeProgramWarmup } from './office-phase-programs.js';

const nextFrame = () => new Promise(requestAnimationFrame);

// A driver which loses the context or never reports a completed link must
// not hold up the game. A normal visible draw can always finish the job.
async function duringLoad(start) {
  let timer;
  try {
    await Promise.race([
      start(),
      new Promise((resolve) => {
        timer = setTimeout(resolve, 650);
      })
    ]);
  } catch (error) {
    console.warn('Scene preflight unavailable. Using the visible draw.', error);
  } finally {
    clearTimeout(timer);
  }
}

// Direct office and rooftop entries have no title sequence to hide a
// second link. Submit colour and shadows together, independent of the cast.
export function prepareScenery(view) {
  const { stage, renderer, rig, lamp } = view;
  const current = () => stage === view.stage && !renderer.getContext().isContextLost();
  const pairDepth = view.theme === 1 || view.theme === 2;
  const finish = makeOfficeProgramWarmup(renderer, stage, rig, lamp.shadow, current, nextFrame, { pairDepth });
  let transfers = Promise.resolve();
  let deadline = 0;

  // The stage already owns the geometry so changing rooms releases it
  // even if the transfer finishes late. Keep the existing prop until the
  // replacement is ready, including the shadow cast by the pressure pipes.
  async function fit(group, textures) {
    const { visible } = group;
    group.visible = false;
    try {
      await duringLoad(() => {
        const colour = compileForView(view, group);
        const programs = pairDepth ? finish(group, { colour }) : colour.then(() => current() && finish(group));
        return Promise.all([programs, upload(textures)]);
      });
    } finally {
      group.visible = visible;
    }
  }

  // Keep the menu responsive when several GLBs arrive in the same tick.
  // A prop is exposed only after its maps and shadow program are resident.
  function upload(textures) {
    async function send() {
      for (const texture of textures) {
        if (performance.now() >= deadline) {
          await nextFrame();
          deadline = performance.now() + 2;
        }
        if (!current()) return;
        if (!uploaded(renderer, texture)) renderer.initTexture(texture);
      }
    }
    // A failed texture only affects its own prop.
    transfers = transfers.then(send, send);
    return transfers;
  }

  return { fit, finish, current };
}

// Only the very first boiler room has a title and a skippable film in
// front of it. Later visits have an independent lift arrival pass.
export function prepareOpening(view) {
  const { ghosts, air, renderer } = view;
  const { fit, finish, current } = prepareScenery(view);
  let pending = true;

  async function prepareCast() {
    // The loader already has its own timeout and fallback mesh. Start the
    // short GPU budget only once the actual bones and materials are fitted.
    await Promise.allSettled(Array.from(ghosts.values(), (actor) => actor.ready));
    if (!current()) return;
    await duringLoad(async () => {
      const group = view.firstShiftModels();
      group.children.push(air.mesh);
      const active = () => pending && current();
      await Promise.all([
        // A turn into the car can put the distant worker into the lamp's
        // shadow frustum before the worker enters the camera frustum.
        finish(group, { colour: compileForView(view, group) }),
        prepareWorkerTextures(renderer, group, active, nextFrame)
      ]);
    });
  }

  return {
    fit,
    finish,
    get pending() {
      return pending;
    },
    ready: prepareCast().finally(() => {
      pending = false;
    })
  };
}
