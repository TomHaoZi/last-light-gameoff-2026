// Offline authoring pass, run by browser-film-lab.mjs bake against a local build.
// Input is the fully fitted game geometry. Nothing in this file runs on a player's GPU.
// All stage coordinates are in metres. +Z runs down the unflipped texture.
export async function tracePermanentFloor(samples = 48, area = 4, resolution = 64) {
  const T = await import('three');
  const { view } = window;
  const { stage, groups, materials, ambience, decoded, renderer } = view;
  await Promise.all([
    view.environmentReady,
    view.workstationsReady,
    view.surfacesReady,
    view.sourcedDoorsReady
  ]);
  if (!renderer.extensions.has('EXT_color_buffer_float')) throw Error('Authoring requires float buffers');
  const ignore = new Set([
    groups.day,
    groups.night,
    ...[...view.ghosts.values()].map((actor) => actor.group),
    ...view.sceneDoorHolders,
    ...view.roomLeaves,
    view.doorMount,
    view.arrivalDoorMount,
    view.sky,
    view.liftCab?.group,
    view.backroomsSet?.group
  ]);
  for (const item of view.objects.values()) {
    if (item.action?.isObject3D) ignore.add(item.action);
    if (item.doorLeaf) ignore.add(item.doorLeaf);
  }
  const { minCol, minRow, maxCol, maxRow } = decoded.bounds;
  const width = resolution * (maxCol - minCol + 1),
    height = resolution * (maxRow - minRow + 1);
  const rect = new T.Vector4(
    minCol * 2.4,
    minRow * 2.4,
    (2.4 * width) / resolution,
    (2.4 * height) / resolution
  );
  const project = new T.Vector4(),
    source = new T.Vector3();
  const depth = new T.ShaderMaterial({
    side: T.DoubleSide,
    depthWrite: false,
    depthTest: false,
    transparent: true,
    blending: T.CustomBlending,
    blendEquation: T.MaxEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    uniforms: { rect: { value: rect }, proj: { value: project } },
    vertexShader: `
      uniform vec4 rect,proj; varying vec3 world;
      void main(){
        vec4 p=vec4(position,1.);
        #ifdef USE_INSTANCING
          p=instanceMatrix*p;
        #endif
        world=(modelMatrix*p).xyz;
        float w=1.-world.y*proj.z;
        vec2 floorPoint=world.xz-world.y*proj.xy;
        gl_Position=vec4((floorPoint-rect.xy*w)*2./rect.zw-w,0.,w);
      }`,
    fragmentShader: `
      uniform vec4 proj; varying vec3 world;
      void main(){
        if(world.y<.014 || world.y>2.68)discard;
        float mask=exp(-world.y*proj.w);
        gl_FragColor=vec4(mask,0.,0.,1.);
      }`
  });
  const shadows = new T.Scene(),
    camera = new T.Camera();
  stage.updateMatrixWorld(true);
  const bounds = new T.Box3();
  let number = 0,
    faces = 0;
  function take(object) {
    if (ignore.has(object) || (!object.visible && !object.isInstancedMesh)) return;
    if (
      object.isMesh &&
      !object.isSkinnedMesh &&
      !object.isSprite &&
      !object.material.transparent &&
      object.material !== materials.floor &&
      object.material !== materials.ceiling &&
      !object.material.isMeshBasicMaterial &&
      !object.material.isShaderMaterial &&
      !object.material.isSpriteMaterial &&
      !/rotor|skyline|fan[ _-]*blade|turntable|distant grade/i.test(object.name)
    ) {
      if (object.isInstancedMesh) {
        if (!object.boundingBox) object.computeBoundingBox();
        bounds.copy(object.boundingBox);
      } else {
        if (!object.geometry.boundingBox) object.geometry.computeBoundingBox();
        bounds.copy(object.geometry.boundingBox);
      }
      bounds.applyMatrix4(object.matrixWorld);
      if (bounds.max.y > 0.014 && bounds.min.y < 2.68) {
        const copy = object.isInstancedMesh
          ? new T.InstancedMesh(object.geometry, depth, object.count)
          : new T.Mesh(object.geometry, depth);
        if (copy.isInstancedMesh)
          copy.instanceMatrix.array.set(object.instanceMatrix.array.subarray(0, object.count * 16));
        copy.frustumCulled = false;
        copy.matrixAutoUpdate = false;
        copy.matrix.copy(object.matrixWorld);
        // Static world bounds are also used to cull receiver projections.
        copy.userData.box = bounds.clone();
        shadows.add(copy);
        number++;
        faces +=
          ((object.geometry.index?.count || object.geometry.attributes.position.count) / 3) *
          (object.isInstancedMesh ? object.count : 1);
      }
    }
    for (const child of object.children) take(child);
  }
  take(stage);
  const target = (type = T.UnsignedByteType) =>
    new T.WebGLRenderTarget(width, height, { type, depthBuffer: false });
  const mask = target(),
    sum = target(T.HalfFloatType),
    result = target();
  const common = {
    tex: { value: mask.texture },
    rect: { value: rect },
    source: { value: source },
    mode: { value: 0 }
  };
  const vertexShader = 'varying vec2 coord; void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}';
  const quad = new T.PlaneGeometry(2, 2),
    accumulate = new T.Scene();
  const summation = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    transparent: true,
    blending: T.CustomBlending,
    blendEquation: T.AddEquation,
    blendSrc: T.OneFactor,
    blendDst: T.OneFactor,
    uniforms: common,
    vertexShader,
    fragmentShader: `
      uniform sampler2D tex; uniform vec4 rect; uniform vec3 source; uniform float mode;
      varying vec2 coord; void main(){
        float occlusion=texture2D(tex,coord).r;
        vec2 r=coord*rect.zw+rect.xy-source.xy;
        float d=dot(r,r), w=source.z*(1.-smoothstep(24.,49.,d))/(1.+d*.38);
        gl_FragColor=vec4(occlusion*mode,w*occlusion,w,0.);
      }`
  });
  const layer = new T.Mesh(quad, summation);
  layer.frustumCulled = false;
  accumulate.add(layer);
  const composite = new T.ShaderMaterial({
    depthTest: false,
    depthWrite: false,
    uniforms: { tex: { value: sum.texture } },
    vertexShader,
    fragmentShader: `
      uniform sampler2D tex; varying vec2 coord;
      void main(){
        vec3 s=texture2D(tex,coord).rgb;
        float shade=s.g/(.14+s.b);
        float light=clamp(exp(-1.54*s.r-1.31*shade),.065,1.);
        gl_FragColor=vec4(vec3(light),1.);
      }`
  });
  const lights = ambience.filter((l) => l.y > 2.36 && l.type !== 'bulkhead' && l.strength >= 7);
  const old = renderer.getRenderTarget(),
    clear = renderer.getClearColor(new T.Color()),
    alpha = renderer.getClearAlpha(),
    auto = renderer.autoClear;
  const buffer = new Uint8Array(width * height * 4);
  const lightToFloor = (x, z, height, watts) => {
    project.set(x / height, z / height, 1 / height, 0.18);
    source.set(x, z, watts);
    for (const mesh of shadows.children) {
      const { min, max } = mesh.userData.box;
      mesh.visible = x + 7 >= min.x && x - 7 <= max.x && z + 7 >= min.z && z - 7 <= max.z;
    }
  };
  const pass = () => {
    renderer.setRenderTarget(mask);
    renderer.clear();
    renderer.render(shadows, camera);
    renderer.setRenderTarget(sum);
    renderer.render(accumulate, camera);
  };
  try {
    renderer.autoClear = false;
    renderer.setClearColor(0, 0);
    renderer.setRenderTarget(sum);
    renderer.clear();
    common.mode.value = 1 / samples;
    for (let i = 0; i < samples; i++) {
      const phi = i * 2.39996323,
        cosine = Math.sqrt((i + 0.5) / samples),
        slope = Math.sqrt(1 - cosine * cosine) / cosine;
      project.set(Math.sin(phi) * slope, Math.cos(phi) * slope, 0, 1.08 / cosine);
      pass();
    }
    common.mode.value = 0;
    for (const lamp of lights)
      for (let i = 0; i < area; i++) {
        const d = 0.77 * ((i + 0.5) / area - 0.5);
        lightToFloor(
          lamp.x + (lamp.vertical ? 0 : d),
          lamp.z + (lamp.vertical ? d : 0),
          lamp.y - 0.13,
          lamp.strength / (area * 16)
        );
        pass();
      }
    renderer.setRenderTarget(result);
    layer.material = composite;
    renderer.render(accumulate, camera);
    renderer.readRenderTargetPixels(result, 0, 0, width, height, buffer);
  } finally {
    renderer.autoClear = auto;
    renderer.setClearColor(clear, alpha);
    renderer.setRenderTarget(old);
    for (const mesh of shadows.children) if (mesh.isInstancedMesh) mesh.dispose();
    for (const item of [mask, sum, result, quad, composite, summation, depth]) item.dispose();
  }
  let low = 255,
    high = 0;
  for (let i = 0; i < buffer.length; i += 4) {
    low = Math.min(low, buffer[i]);
    high = Math.max(high, buffer[i]);
  }
  if (low > 100 || high < 221 || !buffer[3]) throw Error('Incomplete lighting field ' + low + ' / ' + high);
  const canvas = document.createElement('canvas');
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext('2d');
  ctx.putImageData(new ImageData(new Uint8ClampedArray(buffer.buffer), width, height), 0, 0);
  return {
    url: canvas.toDataURL('image/webp', 0.967),
    width,
    height,
    number,
    faces,
    lamps: lights.length,
    samples,
    area,
    rect: rect.toArray()
  };
}
