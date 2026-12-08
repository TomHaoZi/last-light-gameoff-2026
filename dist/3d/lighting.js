import * as THREE from 'three';

// Radiance field painted directly in linear light. Rectangular emitters appear
// as broad soft reflections on worn metal and elongated catches on polished parts.
export function makeReflectionProbe(outdoors) {
  const width = 128;
  const height = 64;
  const pixels = new Float32Array(width * height * 4);
  for (let y = 0; y < height; y++) {
    const latitude = Math.PI * ((y + .5) / height - .5);
    const horizon = Math.exp(-10 * latitude ** 2);
    const nadir = Math.max(0, -Math.sin(latitude));
    for (let x = 0; x < width; x++) {
      const azimuth = (x + .5) / width * 2 * Math.PI;
      const sunset = Math.exp(-4.2 * (1 - Math.cos(azimuth - .73)));
      const moonlight = Math.exp(-8 * (1 - Math.cos(azimuth + 1.9)));
      const overhang = Math.max(0, Math.sin(latitude));
      const panels = (.5 + .5 * Math.cos(azimuth * 2 - 1.9)) ** 8
        * Math.exp(-34 * (latitude - .62) ** 2);
      const sidelights = (.5 + .5 * Math.cos(azimuth - 2.4)) ** 22
        * Math.exp(-9 * (latitude - .20) ** 2);
      const warmExit = (.5 + .5 * Math.cos(azimuth + .7)) ** 26
        * Math.exp(-14 * (latitude - .12) ** 2);
      const i = (y * width + x) * 4;
      if (outdoors) {
        pixels[i] = .07 + .34 * overhang + horizon * (.14 + sunset * 1.18 + moonlight * .14) + nadir * .05;
        pixels[i + 1] = .10 + .54 * overhang + horizon * (.16 + sunset * .48 + moonlight * .22) + nadir * .06;
        pixels[i + 2] = .15 + .96 * overhang + horizon * (.21 + sunset * .15 + moonlight * .36) + nadir * .08;
      } else {
        pixels[i] = .06 + panels * 2.45 + sidelights * .62 + warmExit * .95 + nadir * .04;
        pixels[i + 1] = .075 + panels * 2.12 + sidelights * .72 + warmExit * .58 + nadir * .045;
        pixels[i + 2] = .095 + panels * 1.68 + sidelights * .84 + warmExit * .28 + nadir * .055;
      }
      pixels[i + 3] = 1;
    }
  }
  const probe = new THREE.DataTexture(pixels, width, height, THREE.RGBAFormat, THREE.FloatType);
  probe.colorSpace = THREE.LinearSRGBColorSpace;
  probe.mapping = THREE.EquirectangularReflectionMapping;
  probe.minFilter = probe.magFilter = THREE.LinearFilter;
  probe.needsUpdate = true;
  return probe;
}

const SHAFT_VERTEX = /* glsl */ `
  varying vec2 coords;
  void main() {
    coords = uv;
    gl_Position = vec4(position.xy * 2.0, 0.0, 1.0);
  }
`;

const SHAFT_FRAGMENT = /* glsl */ `
  uniform sampler2D sceneDepth;
  uniform mat4 inverseProjection;
  uniform mat4 cameraToWorld;
  uniform vec4 bulbs[5];
  uniform vec3 tints[5];
  uniform vec3 lampPos;
  uniform vec3 lampDir;
  uniform vec3 lampColor;
  uniform float lampStrength;
  uniform float time;
  uniform float outdoors;
  varying vec2 coords;

  float ign(vec2 p) {
    return fract(52.9829189 * fract(dot(p, vec2(0.06711056, 0.00583715))));
  }

  void main() {
    float depth = texture2D(sceneDepth, coords).r;
    vec4 surface = inverseProjection * vec4(coords * 2.0 - 1.0, depth * 2.0 - 1.0, 1.0);
    vec3 view = surface.xyz / surface.w;
    float lengthToSurface = min(length(view), 22.0);
    vec3 direction = mat3(cameraToWorld) * normalize(view);
    vec3 origin = cameraToWorld[3].xyz;
    // Stable midpoint integration; no screen-space random reseeding per frame.
    float jitter = .5;
    float stride = lengthToSurface / 16.0;
    vec3 scatter = vec3(0.0);
    vec3 coneDir = normalize(lampDir);

    for (int stepIndex = 0; stepIndex < 16; stepIndex++) {
      float distanceAlongRay = (float(stepIndex) + jitter) * stride;
      vec3 samplePoint = origin + direction * distanceAlongRay;
      float dustA = sin(dot(samplePoint, vec3(1.35, .82, -1.15)) + time * .62);
      float dustB = cos(dot(samplePoint, vec3(-2.1, 1.4, 1.75)) - time * .44);
      float turbulence = .74 + .18 * dustA + .08 * dustB;

      for (int source = 0; source < 5; source++) {
        if (bulbs[source].w == 0.0) continue;
        vec3 delta = samplePoint - bulbs[source].xyz;
        float drop = -delta.y;
        if (drop <= -.08 || drop >= 3.6) continue;
        float down = smoothstep(-.08, .25, drop) * (1.0 - smoothstep(2.0, 3.6, drop));
        float width = .17 + max(drop, 0.0) * .54;
        float crossSection = dot(delta.xz, delta.xz) / (width * width);
        float shaft = exp(-crossSection * 2.0) * down / (1.0 + drop * drop * .78);
        scatter += tints[source] * bulbs[source].w * shaft * turbulence;
      }

      if (lampStrength > 0.001 && distanceAlongRay > .45 && distanceAlongRay < 15.0) {
        vec3 fromLamp = samplePoint - lampPos;
        float dist = length(fromLamp);
        if (dist > .35) {
          float align = dot(fromLamp / dist, coneDir);
          float cone = smoothstep(.74, .985, align);
          if (cone > 0.0) {
            float nearFade = smoothstep(.45, 1.85, distanceAlongRay);
            float farFade = 1.0 - smoothstep(8.0, 15.0, distanceAlongRay);
            float falloff = cone * nearFade * farFade / (1.0 + dist * dist * .22);
            scatter += lampColor * lampStrength * falloff * (.72 + .28 * turbulence);
          }
        }
      }
    }
    // The roof wind disperses mist. Interior fittings read through denser air.
    gl_FragColor = vec4(scatter * stride * mix(.058, .021, outdoors), 1.0);
  }
`;

export function makeAtmosphere() {
  const scene = new THREE.Scene();
  const camera = new THREE.Camera();
  const target = new THREE.WebGLRenderTarget(1, 1, { depthBuffer: false });
  const uniforms = {
    sceneDepth: { value: null },
    inverseProjection: { value: new THREE.Matrix4() },
    cameraToWorld: { value: new THREE.Matrix4() },
    bulbs: { value: Array.from({ length: 5 }, () => new THREE.Vector4()) },
    tints: { value: Array.from({ length: 5 }, () => new THREE.Color()) },
    lampPos: { value: new THREE.Vector3() },
    lampDir: { value: new THREE.Vector3(0, 0, -1) },
    lampColor: { value: new THREE.Color('#fff0d3') },
    lampStrength: { value: 0 },
    time: { value: 0 },
    outdoors: { value: 0 }
  };
  const material = new THREE.ShaderMaterial({
    uniforms,
    vertexShader: SHAFT_VERTEX,
    fragmentShader: SHAFT_FRAGMENT,
    depthWrite: false,
    depthTest: false,
    toneMapped: false
  });
  const plane = new THREE.Mesh(new THREE.PlaneGeometry(1, 1), material);
  plane.frustumCulled = false;
  scene.add(plane);
  return { scene, camera, target, uniforms };
}
