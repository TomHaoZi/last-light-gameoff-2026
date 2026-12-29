import * as T from 'three';
import { ease } from './last-minute.js';
import { randomStream } from './cast-finish.js';
import { facade, fitWindow, windowBay } from './last-window.js';

const { PI } = Math;
function makeSpriteMap() {
  const c = document.createElement('canvas');
  c.width = c.height = 128;
  const g = c.getContext('2d'),
    halo = g.createRadialGradient(64, 64, 0, 64, 64, 64);
  for (const [r, a] of [
    [0, 1],
    [0.1, 0.69],
    [0.25, 0.31],
    [0.53, 0.092],
    [1, 0]
  ])
    halo.addColorStop(r, 'rgba(255,255,255,' + a + ')');
  g.fillStyle = halo;
  g.fillRect(0, 0, 128, 128);
  return new T.CanvasTexture(c);
}
function batches(parent) {
  const groups = new Map(),
    dummy = new T.Object3D();
  function block(mat, x, y, z, w, h, d, col, rot = 0) {
    dummy.position.set(x, y, z);
    dummy.scale.set(w, h, d);
    dummy.rotation.z = rot;
    dummy.updateMatrix();
    if (!groups.has(mat)) groups.set(mat, []);
    const list = groups.get(mat);
    list.push([dummy.matrix.toArray(), new T.Color(col)]);
    return list.length - 1;
  }
  function finish() {
    const result = new Map();
    for (const [mat, list] of groups) {
      const instances = new T.InstancedMesh(new T.BoxGeometry(), mat, list.length);
      for (const [i, [matrix, colour]] of list.entries()) {
        instances.setMatrixAt(i, dummy.matrix.fromArray(matrix));
        instances.setColorAt(i, colour);
      }
      instances.receiveShadow = false;
      instances.name = 'Street · ' + mat.name;
      parent.add(instances);
      result.set(mat, instances);
    }
    return result;
  }
  return { block, finish };
}
function cable(group, material, points, radius) {
  const path = new T.CatmullRomCurve3(points.map((p) => new T.Vector3(...p)));
  const m = new T.Mesh(new T.TubeGeometry(path, 24, radius, 7, false), material);
  group.add(m);
  return m;
}

// The dolly looks up, well above the road in the close shots. Carry the same
// light in the water on the right sash, leaving Gary and his hand clear.
function wetStreet(group) {
  const { x, y, z, width, height, glass } = windowBay;
  const uniforms = {
    bay: { value: new T.Vector3(x, y, z) },
    seconds: { value: 0 },
    tungsten: { value: new T.Color() },
    dawn: { value: 0 }
  };
  function surface(name, w, h, fragment) {
    const mat = new T.ShaderMaterial({
      uniforms,
      transparent: true,
      depthWrite: false,
      blending: T.AdditiveBlending,
      vertexShader: /* glsl */ `
        varying vec3 world;
        varying vec2 st;
        void main(){
          st = uv;
          world = (modelMatrix * vec4(position, 1.)).xyz;
          gl_Position = projectionMatrix * viewMatrix * vec4(world, 1.);
        }`,
      fragmentShader: /* glsl */ `
        varying vec3 world;
        varying vec2 st;
        uniform vec3 bay, tungsten;
        uniform float seconds, dawn;
        const vec3 morning = vec3(1., .56, .32);
        ${fragment}`
    });
    const mesh = new T.Mesh(new T.PlaneGeometry(w, h), mat);
    mesh.name = name;
    group.add(mesh);
    return mesh;
  }

  // A rough mirror: stretch the two panes along the sight line, anchored at
  // the virtual image below the street. Drops disturb the image, not the bulb.
  const road = surface('West Street · broken window reflection', 12, 24.8, /* glsl */ `
    void main(){
      vec2 p = world.xz;
      vec2 cell = floor(p);
      float seed = fract(dot(cell, vec2(.617, .373)) + cell.x * cell.y * .137);
      vec2 centre = .5 + .19 * sin(vec2(21., 43.) * seed);
      float age = fract(seconds * (.66 + .34 * seed) + seed * 5.);
      float r = length(fract(p) - centre) - .38 * age;
      float blur = clamp(fwidth(p.y), .018, .15);
      float wave = exp(-abs(r) / (.023 + blur)) * smoothstep(0., .11, age)
                 * (1. - smoothstep(.5, 1., age)) * (.023 / blur) * (1. - dawn);
      float u = (cameraPosition.z - p.y) / max(.1, cameraPosition.z - bay.z);
      float mirror = cameraPosition.y / (cameraPosition.y + bay.y);
      float grain = sin(17. * p.y + sin(p.x * 7.) + seconds * 1.6)
                  + .56 * sin(31. * p.y - 4. * p.x - seconds * 1.1);
      float dx = p.x - mix(cameraPosition.x, bay.x, u) + .08 * grain + .24 * wave;
      float span = .19 + .65 * clamp(u, 0., 1.);
      float panes = exp(-3. * pow(abs(abs(dx) / span - .65), 2.));
      float streak = exp(-abs(u - mirror) * 2.6) * (.6 + .22 * grain + .57 * wave);
      vec3 light = tungsten * streak * (.38 * panes + .09 * exp(-abs(dx)));
      light += mix(vec3(.16, .33, .5), morning, dawn) * (.19 * wave + .012);
      light += morning * dawn * exp(-abs(dx) * .58) * (.15 + .025 * grain);
      float edge = smoothstep(-28.9, -26., p.y) * (1. - smoothstep(-5.7, -4.1, p.y));
      gl_FragColor = vec4(light, edge * (1. - smoothstep(4., 6., abs(p.x - 1.))));
    }`);
  road.rotation.x = -PI / 2;
  road.position.set(1, .002, -16.5);

  // Two uneven tracks catch the lamp as they gather and slip down the glass.
  // Give each bead a dark refracting edge so it reads against the lit room.
  const runoff = surface('West Street · light in the runoff', width, height, /* glsl */ `
    vec2 runnel(vec2 p, float phase){
      float dx = p.x - .011 * sin(p.y * 14.) - .004 * sin(34. * p.y);
      float dy = p.y - (1.27 - 3.15 * phase);
      float aa = min(.035, fwidth(p.x));
      float bead = length(vec2(dx, dy * .59));
      float rim = 1. - smoothstep(.004, .006 + aa, abs(bead - .014));
      float trail = (1. - smoothstep(.001, .006 + aa, abs(dx)))
                  * smoothstep(0., .04, dy) * (1. - smoothstep(.06, .65, dy));
      float shine = smoothstep(-.008, .008, dx - dy * .4);
      return vec2(shine, 1. - shine) * (.68 * rim + .27 * trail) * (.009 / (.009 + aa));
    }
    void main(){
      vec2 p = world.xy - bay.xy;
      float a = fract(seconds * .173 + .21);
      float b = fract(seconds * .234 + .46);
      // The beads reach the sill at phase .77. Spread their glints sideways
      // along its wet front lip, still visible in the wide upward angle.
      if(world.z > bay.z + .3){
        float ripple = exp(-18. * abs(abs(p.x - .28) - (a - .77) * 2.)) * (1. - smoothstep(.78, 1., a))
                     + exp(-18. * abs(abs(p.x - .63) - (b - .77) * 2.)) * (1. - smoothstep(.78, 1., b));
        float line = smoothstep(.02, .94, st.y + .09 * sin(p.x * 47.));
        float panes = smoothstep(.0, .13, abs(p.x)) * (1. - smoothstep(.6, .96, abs(p.x)));
        vec3 wet = tungsten * panes * (.18 + .38 * ripple) + morning * dawn * .23;
        gl_FragColor = vec4(wet * line, 0.);
        return;
      }
      vec2 water = runnel(p - vec2(.28, 0.), a) + .67 * runnel(p - vec2(.63, 0.), b);
      water *= 1. - dawn;
      vec3 glint = (tungsten + vec3(.18,.32,.42)) * water.x;
      glint += morning * dawn * .14 * smoothstep(-.7, 1.1, p.y + .47 * p.x);
      gl_FragColor = vec4(glint, water.y);
    }`);
  runoff.material.blending = T.NormalBlending;
  runoff.material.premultipliedAlpha = true;
  runoff.position.set(x, y, z + glass + .003);
  const lip = new T.Mesh(new T.PlaneGeometry(2.02, .119), runoff.material);
  lip.name = 'West Street · wet sill';
  lip.position.set(0, -height / 2 - .036, .405 - glass);
  runoff.add(lip);
  return { uniforms, road, runoff };
}

export function makeStreet(scene) {
  const group = new T.Group();
  group.name = 'West Street, a minute later';
  scene.add(group);
  const rand = randomStream(819),
    halo = makeSpriteMap();
  const bulbs = new T.MeshBasicMaterial({ name: 'Emissive windows', fog: false });
  const cladding = new T.MeshStandardMaterial({
    name: 'Brick and limestone',
    roughness: 0.78,
    metalness: 0.095
  });
  const steel = new T.MeshStandardMaterial({ name: 'Cornice and stack', roughness: 0.42, metalness: 0.64 });
  const asphalt = new T.MeshStandardMaterial({ name: 'Wet cobble', roughness: 0.25, metalness: 0.44 });
  const { block, finish } = batches(group),
    windows = [],
    exitLamps = [];
  const wet = wetStreet(group);
  // Rake the mouldings from the east without turning the room back on.
  const firstLight = new T.DirectionalLight(0xffb879, 0);
  firstLight.position.set(9, 2, 4);
  group.add(firstLight);
  let lightLastWindow;
  function glow(x, y, z, tint, scale, gain) {
    const o = new T.Sprite(
      new T.SpriteMaterial({
        map: halo,
        color: tint,
        opacity: gain,
        depthWrite: false,
        transparent: true,
        blending: T.AdditiveBlending,
        fog: false
      })
    );
    o.position.set(x, y, z);
    o.scale.setScalar(scale);
    group.add(o);
    return o;
  }
  const prism = (x, y, z, w, h, d, color) => block(steel, x, y, z, w, h, d, color);
  const chalk = (x, y, z, w, h, d, color) => block(cladding, x, y, z, w, h, d, color);
  function masonry(x, z, start, rows, cols, hero) {
    const pitch = hero ? 2.62 : 2.81,
      height = start + rows * 3.21 + 0.84,
      width = cols * pitch;
    if (hero) facade(chalk, width, height);
    else chalk(x, height / 2, z - 3.54, width, height, 7, 0x40464c);
    for (let j = 0; j <= cols; j++) {
      const px = x + pitch * (j - cols * 0.5);
      chalk(px, height * 0.5, z + 0.069, 0.338, height, 0.23, 0x75675a);
      chalk(px - 0.14, height * 0.5, z + 0.18, 0.056, height, 0.07, 0x9c856f);
      for (let k = 0; k < 4; k++) chalk(px, height - 0.96 + k * 0.218, z + 0.224, 0.41, 0.1, 0.38, 0x595353);
    }
    for (let i = 0; i < rows; i++) {
      const y = start + 1.53 + 3.21 * i;
      chalk(x, y - 1.26, z + 0.12, width + 0.3, 0.145, 0.496, 0x938878);
      prism(x, y + 1.41, z + 0.092, width, 0.061, 0.162, 0x29211e);
      for (let j = 0; j < cols; j++) {
        const px = x + pitch * (j - (cols - 1) * 0.5);
        const within = hero && i === rows - 2 && j === Math.floor(cols / 2) + 1;
        const lit = within || rand() < (hero ? 0.45 : 0.24);
        if (!within) prism(px, y, z + 0.022, 1.91, 2.46, 0.18, 0x101921);
        const shade = lit
          ? new T.Color().setRGB(1.39 + rand(), 0.61 + rand() * 0.51, 0.19 + rand() * 0.3)
          : new T.Color().setRGB(0.016 + rand() * 0.012, 0.046 + rand() * 0.02, 0.063 + rand() * 0.042);
        const id = within ? null : block(bulbs, px, y, z + 0.13, 1.753, 2.29, 0.017, shade);
        if (lit) windows.push({ id, highlight: within, color: shade, off: rand() * 0.74 + 0.11 });
        const blind = 0.12 + rand() * 0.74;
        if (within) {
          lightLastWindow = fitWindow(group, prism);
          continue;
        }
        for (const a of [-0.822, 0, 0.822]) prism(px + a, y, z + 0.163, 0.085, 2.32, 0.094, 0x192328);
        for (const a of [-0.36, 0.58]) prism(px, y + a, z + 0.185, 1.78, 0.056, 0.09, 0x192328);
        prism(px, y + 1.16 - blind * 0.5, z + 0.177, 1.679, blind, 0.043, 0x373432);
        if (j % 3 === 1) {
          chalk(px, y + 1.205, z + 0.256, 1.99, 0.163, 0.38, 0x938879);
          for (let k = 0; k < 4; k++)
            prism(px - 0.6 + k * 0.4, y - 1.11, z + 0.3, 0.075, 0.282, 0.077, 0x353737);
        }
      }
    }
    chalk(x, height + 0.119, z + 0.22, width + 0.7, 0.273, 0.966, 0x847365);
    prism(x, height + 0.353, z + 0.125, width + 1, 0.215, 1.44, 0x3b4443);
    for (let j = 0; j < cols; j++) {
      const px = x + (j - (cols - 1) / 2) * pitch;
      const h = 0.16 + rand() * 2.06;
      prism(px, height + h / 2, z - 1.02, 0.83 + rand() * 1.5, h, 2, 0x263035);
      if (j % 3 === 0) {
        prism(px - 0.1, height + 1.71, z - 2.33, 0.38, 3.42, 0.38, 0x342e2b);
        for (const dy of [2.58, 3.29]) prism(px - 0.1, height + dy, z - 2.33, 0.47, 0.13, 0.47, 0x614a3c);
      }
    }
    return height;
  }
  const tower = masonry(0, -29, 3.31, 6, 7, true);
  masonry(-16, -21, 1.84, 5, 4, false);
  masonry(17, -25, 1.87, 7, 5, false);
  for (let j = 0; j < 18; j++) {
    const px = -46 + j * 5.67,
      h = 7 + rand() * 27;
    chalk(px, h / 2, -42 - rand() * 6, 6.13, h, 8, 0x293941);
  }
  // The water tank has a rolled roof and a ladder with individual rungs.
  const tank = new T.Mesh(
    new T.CylinderGeometry(1.41, 1.4, 3.13, 48),
    new T.MeshStandardMaterial({ color: 0x5f4640, roughness: 0.58, metalness: 0.43 })
  );
  tank.position.set(-4.79, tower + 3, -30.4);
  group.add(tank);
  const cap = new T.Mesh(new T.ConeGeometry(1.61, 1.06, 48), steel);
  cap.position.copy(tank.position);
  cap.position.y += 2.11;
  group.add(cap);
  for (const x of [-5.67, -3.8]) prism(x, tower + 0.89, -30.12, 0.152, 1.8, 0.14, 0x23272c);
  for (const y of [-1.32, 0.41, 1.39]) {
    const hoop = new T.Mesh(new T.TorusGeometry(1.418, 0.054, 6, 48), steel);
    hoop.rotation.x = -PI / 2;
    hoop.position.copy(tank.position);
    hoop.position.y += y;
    group.add(hoop);
  }
  for (const x of [-4.95, -4.37]) prism(x, tower + 2.43, -28.929, 0.051, 4.67, 0.061, 0x38261b);
  for (let j = 0; j < 14; j++) prism(-4.66, tower + 0.45 + 0.303 * j, -28.91, 0.61, 0.038, 0.039, 0x27232b);
  const insulation = new T.MeshBasicMaterial({ color: 0x0b171c });
  for (let j = 0; j < 5; j++) {
    const high = 8.9 + j * 0.381,
      z = -11.63 - j * 0.61;
    cable(
      group,
      insulation,
      [
        [-25, high + 2.6, z - 1.22],
        [-7, high + 0.15, z],
        [2, high - 0.24 * j, z + 0.763],
        [21, high + 3.02, z - 1]
      ],
      0.023 + j * 0.004
    );
  }
  for (let j = 0; j < 2; j++) {
    const x = -4.96 + 10.58 * j,
      z = -10.25 - 5.47 * j,
      s = 1 - j * 2;
    prism(x, 3.51, z, 0.171, 7.02, 0.171, 0x263739);
    cable(
      group,
      steel,
      [
        [x, 6.56, z],
        [x, 7.38, z],
        [x + s * 0.32, 7.91, z],
        [x + s * 1.42, 8, z],
        [x + s * 1.55, 7.83, z]
      ],
      0.058
    );
    prism(x + s * 1.55, 7.82, z, 0.88, 0.19, 0.43, 0x27383d);
    block(bulbs, x + s * 1.55, 7.69, z, 0.687, 0.122, 0.361, new T.Color(3.7, 1.66, 0.68));
    glow(x + s * 1.55, 7.58, z + 0.22, 0xffac52, 3.24, 0.52);
  }
  // Lamp across the street and mist behind the figures at the exit.
  const last = glow(windowBay.x, windowBay.y, windowBay.z + 0.51, 0xffae62, 6.1, 0.65);
  const streetwash = glow(1.015, 1.42, -8.41, 0x8bcbe3, 7.56, 0.57);
  block(asphalt, 0, -0.14, -16, 69, 0.271, 28, 0x202e38);
  // Return from the door to the street. Keep an open path between the two
  // rails, wide enough for the sisters to pass shoulder to shoulder.
  for (const side of [-1, 1]) {
    const x = 1 + side * 1.54;
    for (let i = 0; i < 7; i++) {
      const z = -3.08 - i * 1.052;
      if (side === 1) block(asphalt, 1, -0.026, z, 3.18, 0.049, 1.044, i % 3 ? 0x586564 : 0x3e4d4f);
      prism(x, 0.48, z, 0.046, 0.96, 0.052, 0x2d4445);
      prism(x, 0.051, z, 0.149, 0.104, 0.147, 0x495454);
      prism(x, 0.834, z, 0.059, 0.108, 0.063, 0xa27c41);
    }
    for (const y of [0.28, 0.94]) prism(x, y, -6.262, 0.049, 0.048, 6.51, 0x506465);
    const col = x + side * 0.42;
    chalk(col, 1.745, -4.133, 0.35, 3.49, 0.4, 0x48585d);
    for (const y of [0.2, 2.598, 3.331]) prism(col, y, -4.133, 0.423, 0.14, 0.464, 0x333d41);
    cable(
      group,
      steel,
      [
        [col, 2.61, -4.133],
        [col, 2.93, -4.33],
        [col, 3.32, -5.03],
        [col, 3.42, -5.33]
      ],
      0.053
    );
    const spill = glow(col - side * 0.243, 2.096, -4.08, 0xffc988, 0.946, 0.43);
    const tint = new T.Color(1.92, 1.15, 0.45);
    const id = block(bulbs, col - side * 0.204, 2.096, -4.02, 0.075, 0.466, 0.18, tint);
    exitLamps.push({ id, spill, tint });
  }
  prism(1, 3.497, -4.11, 4.72, 0.128, 3.31, 0x364b4d);
  // The raised street behind the landing, with a break in the fence for
  // the extension of the fire escape.
  for (const side of [-1, 1]) {
    for (let j = 0; j < 24; j++) {
      const x = 1 + side * (1.31 + j * 0.264);
      prism(x, 0.67, -12.8, 0.028, 1.34, 0.037, 0x1b2631);
    }
    for (const y of [0.23, 1.17]) prism(1 + side * 4.39, y, -12.8, 6.26, 0.05, 0.049, 0x1d2b2a);
    for (const x of [1 + side * 1.28, 1 + side * 4.73]) {
      chalk(x, 0.778, -12.8, 0.475, 1.555, 0.52, 0x584942);
      chalk(x, 1.579, -12.8, 0.566, 0.121, 0.592, 0x928774);
    }
  }
  for (let j = 0; j < 16; j++) prism(-15 + j * 2, 0.085, -23, 1.985, 0.122, 0.373, 0x59534e);
  for (let j = 0; j < 12; j++)
    block(bulbs, -7 + j * 1.49, 1.04, -21.4, 0.077, 0.071, 0.087, new T.Color(0.74, 0.36, 0.125));
  const lightWindows = finish().get(bulbs),
    off = new T.Color(0.011, 0.031, 0.051),
    color = new T.Color();
  // Streaks are lines in world space. Drift is integrated from time in the
  // vertex shader, never randomised on a frame boundary.
  const rain = new T.BufferGeometry(),
    coords = [],
    tails = [];
  for (let i = 0; i < 3700; i++) {
    const x = (rand() - 0.5) * 26,
      z = -4 - rand() * 21,
      y = rand() * 23;
    coords.push(x, y, z, x, y, z);
    tails.push(0, 0.094 + rand() * 0.173);
  }
  rain.setAttribute('position', new T.Float32BufferAttribute(coords, 3));
  rain.setAttribute('tail', new T.Float32BufferAttribute(tails, 1));
  const rainMat = new T.ShaderMaterial({
    uniforms: { seconds: wet.uniforms.seconds, dawn: wet.uniforms.dawn },
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    vertexShader:
      'attribute float tail; uniform float seconds; varying float strength;void main(){vec3 p=position;float speed=7.5+3.*fract(p.z*31.739);float f=seconds*speed;float h=floor((position.y-f)/23.);p.y=position.y-f-h*23.+tail;p.x-=.168*(f+h*23.-tail);strength=.031+.061*fract(p.z*23.21);gl_Position=projectionMatrix*modelViewMatrix*vec4(p,1.);}',
    fragmentShader: 'uniform float dawn; varying float strength;void main(){gl_FragColor=vec4(.41,.72,.91,strength*(1.-dawn));}'
  });
  const rainfall = new T.LineSegments(rain, rainMat);
  rainfall.frustumCulled = false;
  group.add(rainfall);
  return {
    halo,
    glow,
    update(f) {
      const dim = f.complete ? ease(17.48, 20.03, f.time) : ease(9.15, 12.24, f.time);
      const fade = f.complete ? ease(19.36, 19.88, f.time) : 0;
      const dawn = f.complete && f.shot === 'dawn' ? ease(0.05, 0.93, f.progress) : 0;
      wet.uniforms.seconds.value = f.reduced ? 0 : f.time;
      wet.uniforms.dawn.value = dawn;
      wet.road.visible = !f.board;
      wet.runoff.visible = f.street;
      firstLight.intensity = 2.1 * dawn;
      // Only the two lamps flanking the exit are on the independent feed.
      const power = f.intro || f.powered ? 1 : 1 - ease(0.72, 2.55, f.time);
      for (const { id, spill, tint } of exitLamps) {
        lightWindows.setColorAt(id, color.copy(off).lerp(tint, power));
        spill.material.opacity = 0.43 * power;
      }
      for (const lamp of windows) {
        const fading = lamp.highlight ? fade : ease(lamp.off, lamp.off + 0.13, dim);
        color.copy(lamp.color).lerp(off, fading);
        if (lamp.highlight) {
          lightLastWindow(color);
          wet.uniforms.tungsten.value.copy(lamp.color).multiplyScalar(1 - fade);
        } else lightWindows.setColorAt(lamp.id, color);
      }
      lightWindows.instanceColor.needsUpdate = true;
      last.material.opacity = f.complete ? 0.54 * (1 - fade) : 0.1 + 0.39 * ease(10.75, 13.44, f.time);
      streetwash.material.opacity = f.street ? 0 : 0.61;
      rainfall.visible = !f.reduced && dawn < 1;
    }
  };
}
