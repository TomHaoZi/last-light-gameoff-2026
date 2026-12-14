import { Group, Scene } from 'three';
import { LIFT_SWAP_TIME } from './building-lift.js';
import { LIFT_REOPEN_TIME } from './lift-ride.js';
import { uploaded } from './texture-transfer.js';
import { stagedTexture } from './creature-textures.js';

// The root may be hidden by the current time of day. Its direct children
// include both the fitted deck and the fallback it replaced. Borrow only
// live assemblies for shader linking, without changing their scene parents.
export function phaseAssemblies(phase) {
  const borrowed = new Group();
  borrowed.children.push(...phase.children.filter((part) => part.visible));
  return borrowed;
}

// Draw the landing just before the first crack of light. It stays hidden
// behind steel while the swapped room's actual light and material set links.
export function behindDoors(ride) {
  return !!ride?.swapped && ride.elapsed >= LIFT_SWAP_TIME && ride.elapsed < LIFT_REOPEN_TIME - 0.02;
}

// Retain the last 900 ms for linking and texture uploads. If a frame
// skips past the deadline, complete the room before revealing any of it.
const assemblyLimit = LIFT_REOPEN_TIME - 0.9;
const sliceMs = 4.5;

const mapSlots = [
  'map',
  'normalMap',
  'roughnessMap',
  'metalnessMap',
  'emissiveMap',
  'aoMap',
  'alphaMap',
  'bumpMap'
];

// A scene can own several hundred instance buffers. Delete its private
// resources in small batches once the previous room is off screen.
export function releaseBatches(objects) {
  const remaining = objects.values();
  const drain = () => {
    const until = performance.now() + 1.45;
    do {
      const step = remaining.next();
      if (step.done) return;
      step.value.dispose();
    } while (performance.now() < until);
    requestAnimationFrame(drain);
  };
  requestAnimationFrame(drain);
}

export class ArrivalPass {
  constructor() {
    this.proxies = new Group();
    this.queued = new Map();
    this.links = [];
    this.textures = new Set();
    this.reflect = new Set();
    this.assembly = null;
    this.pendingMeshes = null;
    this.bindingScene = null;
  }

  begin(steps, inLift) {
    this.assembly = steps;
    if (!inLift) this.finishLanding();
  }

  finishLanding(ride, clock = performance) {
    if (!this.assembly) return true;
    const sliced = behindDoors(ride) && ride.elapsed < assemblyLimit;
    const deadline = sliced ? clock.now() + sliceMs : Infinity;
    do {
      if (this.assembly.next().done) {
        this.assembly = null;
        return true;
      }
    } while (!sliced || clock.now() < deadline);
    return false;
  }

  collect(root, streaming, includeHidden = false) {
    // A late asset can replace the set of drawable meshes during the ride.
    this.pendingMeshes = null;
    const visit = includeHidden ? 'traverse' : 'traverseVisible';
    root[visit]((o) => {
      if (!o.isMesh && !o.isPoints && !o.isLine && !o.isSprite) return;
      const m = o.material;
      if (!m || m.visible === false) return;
      const materials = Array.isArray(m) ? m : [m];
      const shape =
        Number(!!o.isInstancedMesh) +
        2 * Number(!!o.instanceColor) +
        4 * Number(!!o.isSkinnedMesh) +
        8 * Number(!!o.geometry?.attributes?.tangent) +
        16 * Number(!!o.morphTargetInfluences);
      let unseen = false;
      for (const mat of materials) {
        const id = mat.id * 32 + shape;
        if (this.queued.get(id) === mat.version) continue;
        this.queued.set(id, mat.version);
        unseen = true;
        if (streaming)
          for (const key of mapSlots)
            if (mat[key]?.image && !mat[key].isRenderTargetTexture) this.textures.add(mat[key]);
      }
      if (unseen) this.links.push(o);
    });
  }

  link(view, streaming) {
    const { renderer, scene, camera } = view;
    if (!this.links.length) return;
    const borrowed = this.proxies.children;
    const end = streaming ? Math.min(12, this.links.length) : this.links.length;
    borrowed.push(...this.links.splice(0, end));
    try {
      const linked = renderer.compile(this.proxies, camera, scene);
      if (streaming) this.queuePrograms(renderer, linked);
    } finally {
      borrowed.length = 0;
    }
  }

  queuePrograms(renderer, linked) {
    for (const material of linked) {
      const programs = renderer.properties.get(material).programs;
      if (programs) for (const program of programs.values()) this.reflect.add(program);
    }
  }

  open(view) {
    this.link(view, false);
    this.reflect.clear();
    this.textures.clear();
    this.pendingMeshes = null;
    this.bindingScene = null;
  }

  // The title hides the watch and the workers. One worker is enough to
  // bind the shared geometry, including the distant view on the stairs.
  bindOpening(view) {
    if (!view.bindingTarget || this.pendingMeshes?.length === 0 || view.renderer.getContext().isContextLost()) return;
    if (!this.pendingMeshes) {
      const parts = new Set();
      const collect = (mesh) => {
        if (mesh.isMesh && !mesh.children.length) parts.add(mesh);
      };
      view.stage.traverseVisible(collect);
      view.ghosts.values().next().value?.group.traverse(collect);
      view.janitorHands.group.traverse(collect);
      this.pendingMeshes = Array.from(parts);
    }
    if (this.pendingMeshes.length) this.bindMeshes(view, Math.min(12, this.pendingMeshes.length), true);
  }

  bindLanding(view, ride) {
    const { stage, bindingTarget } = view;
    const remaining = LIFT_REOPEN_TIME - ride.elapsed;
    if (!bindingTarget || remaining > 0.62 || remaining < 0.06) return;

    if (!this.pendingMeshes) {
      this.pendingMeshes = [];
      stage.traverseVisible((mesh) => {
        if (mesh.isMesh && mesh.children.length === 0) this.pendingMeshes.push(mesh);
      });
    }
    if (!this.pendingMeshes.length) return;

    // A delayed model can miss the window. Leave leftovers for normal
    // rendering instead of trying to catch up in one frame.
    const slots = Math.max(1, Math.floor((remaining - 0.08) * 30));
    this.bindMeshes(view, Math.min(96, Math.ceil(this.pendingMeshes.length / slots)));
  }

  // Linking a material leaves geometry uploads and vertex arrays for the
  // first draw. Use the passenger camera and real lights, but a separate
  // one-pixel target. The live scene and its shadows must stay untouched.
  bindMeshes(view, count, includeHidden = false) {
    const { renderer, scene, camera, bindingTarget } = view;
    const pass = (this.bindingScene ??= new Scene());
    pass.environment = scene.environment;
    pass.environmentIntensity = scene.environmentIntensity;
    pass.fog = scene.fog;
    const target = renderer.getRenderTarget();
    const refresh = renderer.shadowMap.needsUpdate;
    const restore = includeHidden ? [] : null;
    try {
      pass.children.push(view.rig);
      for (let i = 0; i < count; i++) {
        const mesh = this.pendingMeshes.pop();
        if (includeHidden) {
          restore.push([mesh, mesh.visible, mesh.frustumCulled]);
          mesh.visible = true;
          mesh.frustumCulled = false;
        }
        pass.children.push(mesh);
      }
      renderer.shadowMap.needsUpdate = false;
      renderer.setRenderTarget(bindingTarget);
      renderer.render(pass, camera);
    } finally {
      if (restore) {
        for (const [mesh, visible, cull] of restore) {
          mesh.visible = visible;
          mesh.frustumCulled = cull;
        }
      }
      pass.children.length = 0;
      renderer.shadowMap.needsUpdate = refresh;
      renderer.setRenderTarget(target);
    }
  }

  advance(view, ride) {
    const { renderer } = view;
    const until = performance.now() + 3.35;
    // Reading the compiler logs in the same frame as link can flush the
    // driver's entire upload queue. Let the batch reach the GPU first.
    if (this.links.length) {
      // Finish linking early enough to upload maps and bind draw layouts.
      // Bound both CPU time and the number of driver requests per slice.
      const frames = Math.max(1, Math.floor((LIFT_REOPEN_TIME - 0.78 - (ride?.elapsed ?? 0)) * 30));
      const target = this.links.length - Math.ceil(this.links.length / frames);
      do {
        this.link(view, true);
      } while (this.links.length > target && performance.now() < until);
      return;
    }
    for (const p of this.reflect) {
      if (performance.now() >= until) return;
      if (!p.program) {
        this.reflect.delete(p);
        continue;
      }
      if (!p.isReady()) continue;
      p.getUniforms();
      this.reflect.delete(p);
    }
    for (const texture of this.textures) {
      if (performance.now() >= until) return;
      this.textures.delete(texture);
      if (stagedTexture(renderer, texture)) continue;
      if (!uploaded(renderer, texture)) renderer.initTexture(texture);
    }
    if (behindDoors(ride) && !this.reflect.size && performance.now() < until) {
      this.bindLanding(view, ride);
    }
  }
}

export function primeCar(view, ride) {
  const { renderer, camera, scene, rig, rim, liftCab, incoming } = view;
  // A temporary scene keeps the next floor's shadow count out of the live
  // depth pass. Borrow the same lights and probe without reparenting them.
  const target = new Scene();
  target.children.push(rig);
  target.environment = scene.environment;
  target.fog = scene.fog;
  const previous = rim.castShadow;
  try {
    rim.castShadow = ride.to === 'roof';
    const group = new Group();
    group.children.push(liftCab.group, camera);
    incoming.queuePrograms(renderer, renderer.compile(group, camera, target));
  } finally {
    rim.castShadow = previous;
  }
}
