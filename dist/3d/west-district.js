// Physical parallax, aerial perspective and weather outside the roof.
import * as T from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { districts } from './district-sites.js';
import { CITY_GRADE } from './city-ground-layout.js';
import { randomStream } from './cast-finish.js';
const url = new URL('./assets/env/west-district.glb', import.meta.url);
const { PI, sin, cos } = Math;
export function atmosphereOnFacade(m, night, finish) {
  m.fog = false;
  m.customProgramCacheKey = () => (finish ? 'district-glass-v1' : 'district-air-v1');
  m.onBeforeCompile = (shader) => {
    finish?.(shader);
    shader.uniforms.evening = night;
    shader.fragmentShader =
      'uniform float evening;\n' +
      shader.fragmentShader.replace(
        '#include <opaque_fragment>',
        'float aerial = 1.-exp(-.000137*dot(vViewPosition,vViewPosition));' +
          'vec3 glow = mix(vec3(.313,.284,.258),vec3(.082,.027,.04),evening);' +
          'outgoingLight=mix(outgoingLight,glow,aerial*(.71-.19*evening));\n#include <opaque_fragment>'
      );
  };
}
function exhaust(origins, night) {
  // Every tuft is an expanding card in world space. A little shear at
  // the stack mouth builds into the wind, the hot core dissolves first.
  const inlets = [],
    ages = [],
    rng = randomStream(8723);
  for (const origin of origins)
    for (let j = 0; j < 19; j++) {
      inlets.push(...origin);
      ages.push(j / 19, rng() * 6.28318, rng());
    }
  const geometry = new T.InstancedBufferGeometry().copy(new T.PlaneGeometry(1, 1));
  geometry.instanceCount = ages.length / 3;
  geometry.setAttribute('inlet', new T.InstancedBufferAttribute(new Float32Array(inlets), 3));
  geometry.setAttribute('age', new T.InstancedBufferAttribute(new Float32Array(ages), 3));
  const clock = { value: 0 };
  const material = new T.ShaderMaterial({
    transparent: true,
    depthWrite: false,
    uniforms: { clock, night },
    vertexShader: /*glsl*/ [
      'attribute vec3 inlet; attribute vec3 age; uniform float clock;',
      'varying vec3 roll; varying float opacity;',
      'void main(){',
      '  float t=fract(clock*.072+age.x), p=t*t;',
      '  float a=age.y+t*(2.+age.z);',
      '  vec3 q=inlet+vec3(17.*p+sin(a)*t,12.*t-t*t*.61, -4.*p+cos(a)*t*2.);',
      '  vec4 b=viewMatrix*vec4(q,1.);',
      '  vec2 edge=mat2(cos(a),-sin(a),sin(a),cos(a))*position.xy;',
      '  b.xy+=edge*(2.2+13.*t+age.z*.41);',
      '  roll=vec3(uv-.5,age.y+clock*.09);',
      '  opacity=(1.-smoothstep(.09,1.,t))*smoothstep(0.,.07,t);',
      '  gl_Position=projectionMatrix*b;',
      '}'
    ].join('\n'),
    fragmentShader: /*glsl*/ [
      'uniform float night; varying vec3 roll; varying float opacity;',
      'float h(vec2 p){ vec3 v=fract(p.xyx*vec3(.162,.277,.908));v+=dot(v,v.yzx+16.446);return fract((v.x+v.y)*v.z);}',
      'float n(vec2 p){vec2 i=floor(p),f=fract(p);f=f*f*(3.-2.*f);',
      '  return mix(mix(h(i),h(i+vec2(1.,0.)),f.x),mix(h(i+vec2(0.,1.)),h(i+1.),f.x),f.y);}',
      'void main(){',
      '  vec2 uv=roll.xy;float g=dot(uv,uv); if(g>.249)discard;',
      '  vec2 f=uv*7.+roll.z; float mist=.66*n(f)+.23*n(f*2.87)+.11*n(f*6.731);',
      '  float thickness=opacity*(.16+.84*mist)*(1.-smoothstep(.013,.24,g+.04*mist));',
      '  vec3 vapour=mix(vec3(.466,.419,.38),vec3(.105,.092,.107),night)*(.44+.96*mist);',
      '  gl_FragColor=vec4(vapour,thickness*.145);',
      '}'
    ].join('\n')
  });
  const mesh = new T.Mesh(geometry, material);
  mesh.frustumCulled = false;
  mesh.name = 'District steam';
  mesh.renderOrder = 1;
  return { mesh, clock };
}
// Grade the shared source meshes once, before cloning lots. Keep the baked
// contact shading, but cool the damp lower piers and darken ledge undersides.
function weatherMasonry(root) {
  const graded = new Set();
  root.traverse((node) => {
    if (!node.isMesh || !['Soft', 'Casting'].includes(node.material.name)) return;
    const { position, normal, color } = node.geometry.attributes;
    if (!color || !normal || graded.has(color)) return;
    graded.add(color);
    for (let i = 0; i < position.count; i++) {
      const damp = 1 - T.MathUtils.smoothstep(position.getY(i), 0, 12);
      const underside = Math.max(0, -normal.getY(i));
      const shade = (1 - 0.24 * underside) * (1 - 0.18 * damp);
      color.setXYZ(i,
        color.getX(i) * shade * (1 - 0.1 * damp),
        color.getY(i) * shade * (1 - 0.04 * damp),
        color.getZ(i) * shade
      );
    }
  });
}

export async function mountWestDistrict(v) {
  if (!v.skyline) return 0;
  const { stage, skyline } = v;
  let scene;
  try {
    ({ scene } = await new GLTFLoader().loadAsync(url.href));
  } catch (error) {
    console.warn('Industrial quarter unavailable', error);
    return 0;
  }
  if (stage !== v.stage) return 0;
  weatherMasonry(scene);
  const { cx, cz } = skyline;
  const group = new T.Group(),
    found = new Set(),
    blocks = [],
    origins = [];
  group.name = 'West district • skyline';
  let signal, lit;
  for (const [name, i, j, yaw, height] of districts) {
    const bay = new T.Group();
    bay.name = 'Lot ' + i + '/' + j;
    bay.position.set(cx + i * 12, CITY_GRADE, cz + j * 12);
    bay.rotation.y = yaw;
    bay.scale.y = height;
    const fitting = scene.getObjectByName(name).clone();
    fitting.position.set(0, 0, 0);
    bay.add(fitting);
    group.add(bay);
    if (name === 'TowerCrane') {
      const cable = scene.getObjectByName('CraneBlock').clone();
      cable.position.set(13.847, 34.39, 0);
      bay.add(cable);
      blocks.push(cable);
    }
    if (name === 'DistrictBoilers') {
      const stacks = [
        [-1.741, 31.94, -1.15],
        [1.635, 30.02, -1.02]
      ];
      for (const xyz of stacks) origins.push(bay.localToWorld(new T.Vector3(...xyz)).toArray());
    }
  }
  group.traverse((o) => {
    if (!o.isMesh) return;
    o.castShadow = o.receiveShadow = false;
    const m = o.material;
    if (found.has(m)) return;
    found.add(m);
    atmosphereOnFacade(m, v.fieldNight);
    m.envMapIntensity = 0.38;
    if (m.name === 'Signal') {
      signal = m;
      m.emissive.set(0xff300b);
    }
    if (m.name === 'Glow') {
      lit = m;
      m.emissive.set(0xffca86);
    }
  });
  const { mesh, clock } = exhaust(origins, v.fieldNight);
  group.add(mesh);
  skyline.district = (time, night, reduced) => {
    const t = reduced ? 0 : time;
    clock.value = t;
    // Free block on a 7 m cable, period close to 5.3 s.
    for (let i = 0; i < blocks.length; i++) {
      blocks[i].rotation.set(
        0.042 * cos(t * 1.147 + i),
        0.081 * sin(t * 0.61),
        0.069 * sin(t * 1.177 + i * PI * 0.42)
      );
    }
    signal.emissiveIntensity = reduced ? 1.14 : 0.38 + 2.41 * Math.pow(0.5 + 0.5 * cos(3.58 * t), 11);
    lit.emissiveIntensity = 0.094 + night * 0.724;
  };
  skyline.district(0, 0, true);
  stage.add(group);
  return districts.length;
}
