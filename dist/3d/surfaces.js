import {
  DataTexture, RepeatWrapping, LinearFilter, LinearMipmapLinearFilter, MathUtils, SRGBColorSpace, Vector2, Vector3
} from 'three';

import { rainRipples, rainSheen, shower } from './roof-rain.js';
import { bakeSurfaces } from './surface-bake.js';

function surfaceTexture(data, size, anisotropy, isAlbedo = false) {
  const texture = new DataTexture(data, size, size);
  texture.wrapS = RepeatWrapping;
  texture.wrapT = RepeatWrapping;
  texture.magFilter = LinearFilter;
  texture.minFilter = LinearMipmapLinearFilter;
  texture.anisotropy = anisotropy;
  texture.generateMipmaps = true;
  if (isAlbedo) texture.colorSpace = SRGBColorSpace;
  texture.needsUpdate = true;
  return texture;
}

// Cache only immutable RGBA arrays, never a material that clearStage will dispose.
// The direct path is also the offline / restrictive worker-policy fallback.
const fields = new Map();
const keyFor = (theme, palette) => theme + ':' + JSON.stringify(palette);

export function prepareSurfaceSets(palettes, activeTheme) {
  if (typeof Worker !== 'function') return;
  const remaining = palettes.map((palette, theme) => ({ theme, palette, key: keyFor(theme, palette) }))
    .filter(spec => spec.theme !== activeTheme && !fields.has(spec.key));
  // Start alongside the first room. A direct chapter selection can otherwise
  // outrun a serial bake and force the same work onto the input thread.
  const lanes = Math.min(remaining.length, navigator.hardwareConcurrency >= 6 ? 2 : 1);
  for (let i = 0; i < lanes; i++) {
    let worker;
    try {
      worker = new Worker(new URL('./surface-worker.js', import.meta.url), {type:'module'});
      const next = () => {
        while (remaining.length) {
          const spec = remaining.shift();
          if (!fields.has(spec.key)) return worker.postMessage(spec);
        }
        worker.terminate();
      };
      worker.onmessage = ({ data }) => {
        if (!fields.has(data.key)) fields.set(data.key, data.maps);
        next();
      };
      worker.onerror = event => { event.preventDefault(); worker.terminate(); };
      next();
    } catch { worker?.terminate(); }
  }
}

export function createSurfaceSet(themeIndex, palette, anisotropy = 4) {
  const key = keyFor(themeIndex, palette);
  if (!fields.has(key)) fields.set(key, bakeSurfaces(themeIndex, palette));
  const result = { textures: [] };
  for (const item of fields.get(key)) {
    const {name, size, strength} = item;
    const map = surfaceTexture(item.albedo, size, anisotropy, true);
    const normalMap = surfaceTexture(item.normals, size, anisotropy);
    const packed = surfaceTexture(item.packed, size, anisotropy);
    result.textures.push(map, normalMap, packed);
    result[name] = {
      color: 0xffffff, map, normalMap, normalScale: new Vector2(strength, strength),
      roughnessMap: packed, roughness: 1, metalnessMap: packed, metalness: 1,
      aoMap: packed, aoMapIntensity: .8
    };
  }
  return result;
}

const WORLD_WEATHER = `
vec2 weatherHash(vec2 point) {
  vec3 partial = fract(point.xyx * vec3(.1031, .11369, .13787));
  partial += dot(partial, partial.yzx + 19.19);
  return fract((partial.xx + partial.yz) * partial.zy);
}

float weatherNoise(vec2 point) {
  vec2 cell = floor(point);
  vec2 fraction = fract(point);
  vec2 blend = fraction * fraction * (3.0 - 2.0 * fraction);
  return mix(
    mix(weatherHash(cell).x, weatherHash(cell + vec2(1.0, 0.0)).x, blend.x),
    mix(weatherHash(cell + vec2(0.0, 1.0)).x, weatherHash(cell + vec2(1.0, 1.0)).x, blend.x),
    blend.y
  );
}
`;

const FLOOR_WEATHER = `
  vec2 worldFloor = vWeatherPosition.xz;
  float area = weatherNoise(worldFloor * vec2(.15, .21) + weatherSeed);
  float smaller = weatherNoise(worldFloor * vec2(.46, .37) + vec2(area * .72, .33));
  float marking = area * .66 + smaller * .34;
  vec2 panel = abs(fract(worldFloor / 2.4 + .5) - .5);
  float nearJoint = 1.0 - smoothstep(.004, .057, min(panel.x, panel.y));
  float wet = smoothstep(.54, .79, marking + nearJoint * .07);
  float dust = smoothstep(.55, .91, 1.0 - area + smaller * .12) * (1.0 - wet);
  diffuseColor.rgb *= (.87 + .23 * area) * mix(vec3(1.0), vec3(.61, .65, .69), wet);
  diffuseColor.rgb *= mix(vec3(1.0), weatherDust, dust);
  diffuseColor.rgb *= 1.0 - nearJoint * smaller * .13;
`;

const WALL_WEATHER = `
  vec2 worldWall = vec2(dot(vWeatherPosition.xz, vec2(.83, .56)), vWeatherPosition.y);
  float area = weatherNoise(worldWall * vec2(.24, .49) + weatherSeed);
  float smaller = weatherNoise(worldWall * vec2(.83, 1.15) + vec2(area * .76, .58));
  float ground = 1.0 - smoothstep(.20, 1.45, vWeatherPosition.y);
  float wet = smoothstep(.48, .83, area * .63 + smaller * .29 + ground * .25);
  float dust = smoothstep(.45, .93, (1.0 - area) * .8 + smaller * .28) * (1.0 - wet);
  diffuseColor.rgb *= (.92 + area * .18) * mix(vec3(1.0), vec3(.67, .59, .48), wet);
  diffuseColor.rgb *= mix(vec3(1.0), weatherDust, dust * .49);
`;

const CEILING_WEATHER = `
  vec2 worldCeiling = vWeatherPosition.xz;
  float area = weatherNoise(worldCeiling * vec2(.17, .24) + weatherSeed);
  float smaller = weatherNoise(worldCeiling * vec2(.45, .67) + vec2(area * .84, .0));
  float wet = smoothstep(.56, .83, area * .67 + smaller * .33);
  diffuseColor.rgb *= (.91 + area * .15) * mix(vec3(1.0), vec3(.69, .61, .53), wet);
`;

/** Give continuous surfaces large wear patterns that cross the repeated tile meshes. */
export function applyWorldWeather(material, role, themeIndex) {
  const pattern = { floor: FLOOR_WEATHER, wall: WALL_WEATHER, ceiling: CEILING_WEATHER }[role];
  if (!pattern) return material;

  const roof = themeIndex === 2;
  const dust = roof ? 'vec3(1.10, 1.12, 1.12)' : 'vec3(1.13, 1.085, 1.024)';
  const seed = (2.74 + themeIndex * 7.1).toFixed(2);
  material.onBeforeCompile = shader => {
    shader.vertexShader = shader.vertexShader.replace(
      '#include <common>', '#include <common>\nvarying vec3 vWeatherPosition;'
    ).replace('#include <project_vertex>', `
      #include <project_vertex>
      vec4 weatherPosition = vec4(transformed, 1.0);
      #ifdef USE_BATCHING
        weatherPosition = batchingMatrix * weatherPosition;
      #endif
      #ifdef USE_INSTANCING
        weatherPosition = instanceMatrix * weatherPosition;
      #endif
      vWeatherPosition = (modelMatrix * weatherPosition).xyz;
    `);
    shader.fragmentShader = shader.fragmentShader.replace('#include <common>', `
      #include <common>
      varying vec3 vWeatherPosition;
      const vec2 weatherSeed = vec2(${seed}, 4.29);
      const vec3 weatherDust = ${dust};
      ${WORLD_WEATHER}
    `).replace('#include <map_fragment>', `
      #include <map_fragment>
      ${pattern}
    `).replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      roughnessFactor *= 1.0 - wet * ${role === 'floor' ? '.33' : '.17'};
    `);
  };
  material.customProgramCacheKey = () => `weather:${role}:${themeIndex}`;
  return material;
}

// Short-range ambient occlusion for the two closest pairs of shoes. Shade
// the floor itself, so there is never a decal floating over an inactive tile.
export class FootContacts {
  points = { value: new Float32Array(16) };
  count = { value: 0 };
  distances = new Float32Array(2);
  point = new Vector3();
  toe = new Vector3();

  clear() {
    this.count.value = 0;
    this.distances.fill(8);
  }

  include(actor, distance) {
    if (!actor.feet || distance >= 8) return;
    const slot = this.distances[0] >= this.distances[1] ? 0 : 1;
    if (distance >= this.distances[slot]) return;
    this.distances[slot] = distance;
    this.count.value = Math.min(4, this.count.value + 2);
    const gain = 1 - MathUtils.smoothstep(distance, 4.5, 8);
    this.toe.set(0, 0, 1).transformDirection(actor.group.matrixWorld);
    for (let i = 0; i < 2; i++) {
      const { ankle, height } = actor.feet[i];
      const p = ankle.getWorldPosition(this.point).addScaledVector(this.toe, .064);
      p.y -= height * actor.group.scale.y;
      const offset = slot * 8 + i * 4;
      p.toArray(this.points.value, offset);
      this.points.value[offset + 3] = gain;
    }
  }
}

// The same field drives first-bounce diffuse on walls and floors. Specular
// comes from reflecting the eye vector up to the fluorescent bank. The lens
// footprint gets softer with roughness and approach to grazing incidence.
export function attachIrradiance(materials, textures, night, bounds, theme, crimson, contact, weatherClock, feet) {
  const office = theme===1, roof = theme===2;
  const lamps = `
    uniform sampler2D roomField;
    uniform vec4 roomRect;
    uniform float roomNight;
    vec3 wiredLight(vec3 energy) {
      vec3 general = mix(${office?'vec3(.82,1.,.83)':'vec3(1.,.644,.31)'},
        vec3(.31,.63,1.) * ${office?'.36':'.93'},roomNight);
      vec3 emergency = mix(vec3(.64,.27,.09),vec3(1.,.114,.029),roomNight);
      return (general*energy.r + vec3(.18,1.,.69)*energy.g + emergency*energy.b) *
        ${crimson?'.32':roof?'.68':'1.'};
    }
  `;
  const ripple = `
    vec3 upNormal = inverseTransformDirection(normal,viewMatrix);
    vec3 eyeRay = normalize(vWeatherPosition - cameraPosition);
    // Very rough, damp concrete reflects the broad shape of a luminaire.
    // Keep the micro-normal restrained so the reflection never sparkles.
    vec3 planeNormal = normalize(mix(vec3(0.,1.,0.),upNormal,.19+.11*wet));
    ${roof?rainRipples:''}
    vec3 mirrorDir = reflect(eyeRay,planeNormal);
    float reach = (${roof ? '2.74' : '2.87'}-vWeatherPosition.y)/max(.14,mirrorDir.y);
    vec2 ceilingUV = (vWeatherPosition.xz + mirrorDir.xz*reach - roomRect.xy)*roomRect.zw;
    float glancing = 1.-clamp(dot(-eyeRay,planeNormal),0.,1.);
    float spread = clamp(.76 + roughnessFactor*2.7 - wet*.86 + glancing*.61,0.,4.);
    vec3 spec = wiredLight(textureLod(fittingLens,ceilingUV,spread).rgb);
    float openFloor = smoothstep(.76,.993,upNormal.y)*(1.-smoothstep(6.,13.6,reach));
    float exposed = smoothstep(.004,.11,field.r+field.g+field.b);
    outgoingLight += spec * openFloor * (.043+glancing*.215+wet*.62) *
      (1.-field.a*.83) * (.14+.86*exposed) * ${roof?'(.26+.61*roomNight)':'1.'};
    ${roof ? rainSheen : ''}
    float visibility = texture2D(contactSheet,fieldUV).r;
    for (int k = 0; k < shoeCount; k++) {
      vec3 d = vWeatherPosition - shoeContacts[k].xyz;
      float depth = dot(d.xz,d.xz) + d.y*d.y*3.;
      float falloff = max(0., 1.-depth*5.8);
      visibility *= 1.-shoeContacts[k].w*falloff*falloff*(.19+.47*max(0.,1.-depth*38.));
    }
    outgoingLight *= mix(1.,mix(.095,1.,visibility),smoothstep(.63,.94,upNormal.y));
  `;
  for (const role of ['wall','floor','ceiling']) {
    const material = materials[role];
    const base = material.onBeforeCompile, key = material.customProgramCacheKey();
    const floor=role==='floor', wall=role==='wall';
    const influence = floor ? '.79' : wall ? '.42' : '.258';
    const ao = floor ? '.61' : wall ? '.09+.29*(1.-smoothstep(.07,1.1,vWeatherPosition.y))' : '.36';
    const offset = wall ? 'inverseTransformDirection(normal,viewMatrix).xz*.21' : 'vec2(0.)';
    material.customProgramCacheKey = () => key + ':lit-v2:' + Number(crimson);
    material.onBeforeCompile = shader => {
      base.call(material,shader);
      shader.uniforms.roomField = {value:textures[0]};
      shader.uniforms.roomRect = {value:bounds};
      shader.uniforms.roomNight = night;
      if(floor){
        shader.uniforms.fittingLens={value:textures[1]};
        shader.uniforms.contactSheet=contact;
        shader.uniforms.shoeContacts=feet.points;
        shader.uniforms.shoeCount=feet.count;
        if(roof)shader.uniforms.rainClock=weatherClock;
      }
      shader.fragmentShader=shader.fragmentShader.replace('#include <common>',`
        #include <common>
        ${lamps}
        ${floor && roof ? shower : ''}
        ${floor?'uniform sampler2D fittingLens,contactSheet;uniform float rainClock;uniform vec4 shoeContacts[4];uniform int shoeCount;':''}
      `).replace('#include <opaque_fragment>',`
        vec2 fieldUV=(vWeatherPosition.xz+${offset}-roomRect.xy)*roomRect.zw;
        vec4 field=texture2D(roomField,fieldUV);
        vec3 indirect=wiredLight(field.rgb);
        outgoingLight += indirect * diffuseColor.rgb * ${influence};
        outgoingLight *= 1.-field.a*(${ao});
        ${floor ? ripple : ''}
        #include <opaque_fragment>
      `);
    };
  }
}
