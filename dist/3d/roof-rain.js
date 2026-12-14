// Each cell owns a sequence of falls. The streak looks ahead to impact
// k + 1 and the slab looks back to impact k, using the same GPU function.
// Only the outer, fully faded cells are reassigned as the player walks.
import * as T from 'three';
import { MOON_DIRECTION } from './moon-state.js';

const SIDE = 54;
export const shower = /* glsl */ `
  const float rainPitch = .6;
  vec2 rainSeed(vec2 p) {
    // Integer mixing avoids tiny differences between vertex and fragment
    // float optimizations becoming large offsets at cell boundaries.
    uvec2 h = uvec2(ivec2(p)) * uvec2(1597334677u,3812015801u);
    h = (h ^ h.yx >> 16u) * uvec2(2246822519u,3266489917u);
    return vec2((h ^ h.yx >> 15u) & 65535u) / 65536.;
  }
  float rainBeat(vec2 wind, float seconds) {
    return seconds * (.69+.42*wind.x) + wind.y;
  }
  vec2 rainHit(vec2 cell, float beat) {
    return .19+.62*rainSeed(cell + mod(floor(beat),4096.)*vec2(31.,79.));
  }
`;

export function roofRain(night, clock) {
  const g = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  g.instanceCount = SIDE * SIDE;
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    blending: T.AdditiveBlending,
    uniforms: { night, clock, texelHeight: { value: 1440 } },
    vertexShader: /* glsl */ `
      uniform float clock, night, texelHeight;
      varying vec2 coord;
      varying float shine;
      ${shower}
      void main(){
        const int side = ${SIDE};
        vec2 address = vec2(gl_InstanceID % side,gl_InstanceID / side);
        vec2 cell = floor(cameraPosition.xz/rainPitch) + address - float(side/2);
        vec2 wind = rainSeed(cell);
        float beat = rainBeat(wind,clock);
        vec2 hit = (cell+rainHit(cell,floor(beat)+1.))*rainPitch;
        vec3 fall = vec3(.198+.046*wind.x,-1.,-.119+.026*wind.y);
        float span = mix(.093,.195,wind.x);
        vec3 p = vec3(hit.x,0.,hit.y) - fall*(10.*(1.-fract(beat)));
        float fade = 1.-smoothstep(11.,15.4,length(hit-cameraPosition.xz));
        float nearFade = smoothstep(.67,2.69,length(p-cameraPosition));
        vec4 eye = viewMatrix*vec4(p-fall*span*uv.y,1.);
        float px = max(.002,-eye.z/(texelHeight*projectionMatrix[1][1]));
        vec2 along = (mat3(viewMatrix)*fall).xy;
        vec2 sideward = normalize(vec2(along.y,-along.x)+vec2(.00001));
        eye.xy += sideward*px*position.x*3.29;
        shine = fade*nearFade*night*(.11+.17*wind.x);
        coord = uv;
        gl_Position = projectionMatrix*eye;
      }
    `,
    fragmentShader: /* glsl */ `
      varying vec2 coord;
      varying float shine;
      void main(){
        float v = 1.-abs(2.*coord.x-1.);
        float a = shine*v*v*(1.-.8*coord.y)*smoothstep(0.,.17,1.-coord.y);
        gl_FragColor = vec4(.429,.577,.746,a);
      }
    `
  });
  const rain = new T.Mesh(g, material);
  rain.name = 'Wind-driven rain';
  rain.frustumCulled = false;
  rain.renderOrder = 5;
  return rain;
}

export const rainRipples = /* glsl */ `
  float basin = weatherNoise(worldFloor*vec2(.93,1.35)+smaller*.67);
  float depth = .23*marking + .33*smaller + .44*basin + nearJoint*.067 - roughnessFactor*.092;
  float coverage = smoothstep(.363,.493,depth);
  if (rainClock>0. && roomNight>.01 && coverage>.08 && length(vWeatherPosition-cameraPosition)<12.) {
    vec2 pavement = worldFloor/rainPitch;
    vec2 cell = floor(pavement);
    vec2 wind = rainSeed(cell);
    float beat = rainBeat(wind,rainClock);
    vec2 q = fract(pavement)-rainHit(cell,beat);
    float age = min(1.,fract(beat)/(.46+.23*wind.y));
    float radial = length(q);
    float ring = radial - .166*age*(1.38-.38*age);
    float crest = max(0.,1.-abs(ring)*53.)-.61*max(0.,1.-abs(ring+.037)*56.);
    float weight = coverage*roomNight*crest*(1.-age)*smoothstep(0.,.075,age);
    vec3 spray = vec3(q.x,0.,q.y)/max(.024,radial);
    planeNormal = normalize(planeNormal+spray*(.127*weight));
    outgoingLight += vec3(.102,.121,.161)*max(weight,0.);
  }
`;

// Water collects along the low spots and slab joints. Only permanent
// luminaires and the sky can appear here, even during a phase transition.
export const rainSheen = /* glsl */ `
  float fresnel = .047 + .65*pow(glancing,4.);
  float film = smoothstep(.90,.986,upNormal.y) * (1.-field.a*.94) *
    roomNight * (.29+.71*coverage);
  vec3 moonRay = normalize(vec3(${MOON_DIRECTION.x},${MOON_DIRECTION.y},${MOON_DIRECTION.z}));
  float corona = max(0.,dot(moonRay,mirrorDir));
  vec3 ash = mix(vec3(.18,.044,.041),vec3(.038,.013,.027),smoothstep(.06,.62,mirrorDir.y));
  vec3 skyGlow = ash + vec3(.83,.098,.056) * (pow(corona,16.) + 1.7*pow(corona,182.));
  vec2 beaconUV = (vWeatherPosition.xz + mirrorDir.xz*(1.35/max(.14,mirrorDir.y)) - roomRect.xy)*roomRect.zw;
  float focus = max(.65,spread-1.26-coverage*.83);
  float beacon = textureLod(fittingLens,beaconUV,focus).a;
  vec3 post = textureLod(fittingLens,ceilingUV,focus).rgb;
  vec3 lenses = wiredLight(post) * 1.41 + vec3(.58,1.12,.95) * beacon;
  outgoingLight += film * (fresnel*skyGlow + lenses*(.47+glancing*1.17)*openFloor);
`;
