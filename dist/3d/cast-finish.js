// Shared period stock, stationery, enamel and timepiece artwork.
import * as T from 'three';
import { relief } from './cloth-relief.js';

export function randomStream(seed) {
  return () => (seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0) / 4294967296;
}
export function artwork(width, height, paint) {
  const c = document.createElement('canvas');
  c.width = width;
  c.height = height;
  paint(c.getContext('2d'), width, height);
  const texture = new T.CanvasTexture(c);
  texture.colorSpace = T.SRGBColorSpace;
  texture.anisotropy = 8;
  return texture;
}
export function print(c, words, x, y, size, ink = '#271e17', font = 'Georgia', weight = 700) {
  c.textAlign = 'center';
  c.textBaseline = 'middle';
  c.fillStyle = ink;
  c.font = weight + ' ' + size + 'px ' + font;
  c.fillText(words, x, y);
}
export function stock(c, w, h, base, weather = 1) {
  const random = randomStream(339);
  c.fillStyle = base;
  c.fillRect(0, 0, w, h);
  c.save();
  c.globalCompositeOperation = 'multiply';
  c.fillStyle = '#593011';
  for (let n = 0; n < w * h * 0.013; n++) {
    const x = random() * w,
      y = random() * h;
    c.globalAlpha = 0.13 * weather * random();
    c.fillRect(x, y, 0.7 + random() * 4, 0.7 + random() * 1.7);
  }
  c.globalAlpha = 1;
  for (let i = 0; i < 89; i++) {
    const x = random() * w,
      y = random() * h,
      r = 2 + random() * 43;
    const g = c.createRadialGradient(x, y, 0, x, y, r);
    g.addColorStop(0, 'rgba(143,81,32,' + 0.2 * weather * random() + ')');
    g.addColorStop(1, 'transparent');
    c.fillStyle = g;
    c.fillRect(x - r, y - r, r * 2, r * 2);
  }
  c.restore();
}
export function dial() {
  return artwork(1024, 1024, (c, w, h) => {
    stock(c, w, h, '#eee8ce', 1.17);
    c.save();
    c.translate(512, 512);
    c.strokeStyle = '#302c23';
    c.lineWidth = 2.5;
    for (const radius of [366, 431, 442, 493]) {
      c.beginPath();
      c.arc(0, 0, radius, 0, Math.PI * 2);
      c.stroke();
    }
    for (let i = 1; i <= 12; i++) {
      const a = (i * Math.PI) / 6;
      print(c, '' + i, 324 * Math.sin(a), -324 * Math.cos(a) + 6, 92, i === 12 ? '#892619' : '#201e1b');
      print(
        c,
        String((i * 5) % 60).padStart(2, '0'),
        399 * Math.sin(a),
        -399 * Math.cos(a),
        31,
        '#614630',
        'Georgia'
      );
    }
    print(c, 'M E R I D I A N', 0, -167, 37);
    print(c, 'INDUSTRIAL TIME', 0, -125, 20, '#433622', 'monospace');
    print(c, 'No.  01759', 0, 164, 27, '#5c4530', 'monospace');
    print(c, 'SYNCHRONOUS   •   60 Hz', 0, 201, 17, '#5c4530', 'monospace');
    const patina = c.createRadialGradient(0, 0, 323, 0, 0, 512);
    patina.addColorStop(0, '#27150700');
    patina.addColorStop(0.75, '#713c1922');
    patina.addColorStop(1, '#250f01c2');
    c.fillStyle = patina;
    c.fillRect(-512, -512, 1024, 1024);
    c.lineWidth = 1.5;
    c.strokeStyle = '#584b3384';
    c.beginPath();
    for (const [x, y] of [
      [421, 349],
      [355, 312],
      [302, 302],
      [246, 244],
      [201, 220],
      [152, 162],
      [123, 159],
      [100, 127]
    ])
      c.lineTo(x, y);
    c.stroke();
    c.beginPath();
    c.moveTo(302, 302);
    c.lineTo(269, 258);
    c.lineTo(288, 211);
    c.stroke();
    c.restore();
  });
}
export function microfinish() {
  const rand = randomStream(1759);
  const data = new Uint8Array(512 * 512 * 4);
  for (let i = 0; i < data.length; i += 4) {
    const grit = rand() - 0.5,
      vein = rand();
    data[i] = 128 + 72 * grit;
    data[i + 1] = 160 + 90 * (vein - 0.5);
    data[i + 2] = 127 + 86 * (rand() - 0.5);
    data[i + 3] = 255;
  }
  const tex = new T.DataTexture(data, 512, 512);
  tex.wrapS = tex.wrapT = T.RepeatWrapping;
  tex.generateMipmaps = true;
  tex.minFilter = T.LinearMipmapLinearFilter;
  tex.magFilter = T.LinearFilter;
  tex.needsUpdate = true;
  return tex;
}
// Cast-iron micro-pits are anchored in local space so the finish does not
// swim across a moving door or a pail as it is carried through the shot.
const wear = /* glsl */ `
varying vec3 castingPosition;
uniform sampler2D finishGrain;
uniform vec2 pail;
vec3 scuffed(vec3 paint, out float depth, out float rough, out float bare) {
  vec3 p=castingPosition;
  vec2 uv=p.xy+vec2(.437,.807)*p.z;
  vec3 pits=texture2D(finishGrain,uv*1.64).rgb;
  float blotch=texture2D(finishGrain,uv*.084).b;
  float fleck=smoothstep(.594,.70,blotch*.4+pits.b*.6);
  float brushed=texture2D(finishGrain,mat2(.1,.05,.01,3.62)*uv).r-.5;
  float tooth=pits.r-.5;
  float cold=smoothstep(.475,.666,blotch+.86*tooth)*pail.y;
  depth=.00022*tooth+.000053*brushed-.00012*fleck;
  rough=(pits.g-.62)*.48+fleck*.36+brushed*.37+.15*cold;
  bare=0.;
  paint*=clamp(.42+.77*pits.r+.38*blotch+.42*brushed,.58,1.24);
  paint=mix(paint,vec3(.29,.16,.062),fleck*.61);
  paint=mix(paint,paint*vec3(.51,.73,.63),cold*.61);
  if(pail.x>.5) {
    // Catches at ±117 mm scrape the lid. The bottom bead loses its enamel
    // as the box is set down. Rain draws oxide down from the clasp rivets.
    float x=abs(p.x);
    float seam=abs(x-.117);
    float lid=abs(length(vec2(1.26*(p.y+.118),p.z))-.096);
    float base=exp(-126.*abs(p.y+.29));
    float catchWear=exp(-89.*seam)*exp(-32.*abs(p.y+.139));
    float corners=smoothstep(.153,.17,x)*(.73+.49*base);
    float rim=base+corners+.64*catchWear+.41*exp(-166.*lid);
    float rubbed=smoothstep(.082,.134,x)*exp(-115.*abs(p.y+.113));
    float stain=exp(-abs(seam-.013-.0013*sin(94.*p.y))*374.)*
      smoothstep(.085,.097,p.z)*(1.-smoothstep(-.179,-.148,p.y))*exp(-14.*abs(p.y+.173));
    float erosion=blotch*.54+.46*pits.b+tooth*.11+brushed*.25;
    bare=smoothstep(.621,.697,erosion+.09*rim+.087*rubbed+.059*catchWear);
    float primer=smoothstep(.58,.62,erosion+.096*rim+.097*rubbed);
    paint=mix(paint,vec3(.139,.062,.028),primer*.67);
    paint=mix(paint,vec3(.32,.291,.227),bare*.83);
    paint=mix(paint,vec3(.161,.068,.021),stain*.63);
    depth-=.00034*bare;
    rough+=.17*stain+.11*primer-.21*bare-.042*rubbed;
  }
  return paint;
}
`;

export function age(material, noise, lunch = false) {
  material.customProgramCacheKey = () => 'last-minute-wear-v3';
  material.onBeforeCompile = (shader) => {
    shader.uniforms.finishGrain = { value: noise };
    shader.uniforms.pail = { value: new T.Vector2(Number(lunch), Number(material.name === 'Hardware')) };
    shader.vertexShader =
      'varying vec3 castingPosition;\n' +
      shader.vertexShader.replace('#include <begin_vertex>','#include <begin_vertex>\ncastingPosition=position;');
    shader.fragmentShader = relief + wear + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
          float abrasion,exposed,grit;
          diffuseColor.rgb=scuffed(diffuseColor.rgb,abrasion,grit,exposed);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor+grit,.16,.95);`)
      .replace('#include <metalnessmap_fragment>', `#include <metalnessmap_fragment>
          metalnessFactor=mix(metalnessFactor,.84,exposed);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
          normal=surfaceHeight(normal,-vViewPosition,abrasion);`);
  };
}

// A partial thumb mark trapped in the light at the edge of the clock.
// Dust gathers inside the bezel. The centre stays clear of the time marks.
export function clockCrystal(material, noise) {
  material.customProgramCacheKey = () => 'station-crystal';
  material.onBeforeCompile = shader => {
    shader.uniforms.dustField = { value: noise };
    shader.vertexShader = 'varying vec2 pane;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npane=position.xz;');
    shader.fragmentShader = 'varying vec2 pane; uniform sampler2D dustField;\n' + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float r=length(pane);
        vec2 p=mat2(.878,-.479,.479,.878)*(pane-vec2(-.156,.064));
        p.x+=p.y*p.y*5.;
        float ridge=length(p*vec2(1.,.60))+.00050*sin(p.y*166.);
        float finger=(1.-smoothstep(.009,.020,ridge))*
          (.42+.31*sin(4650.*ridge)*(1.-smoothstep(.00025,.00083,fwidth(ridge))));
        float outer=smoothstep(.17,.225,r);
        vec3 grain=texture2D(dustField,pane*1.04).rgb;
        float dust=smoothstep(.59,.68,grain.b)*outer;
        float film=finger*(grain.x+.34)+dust+.46*outer*grain.y;
        diffuseColor.rgb=mix(diffuseColor.rgb,vec3(.65,.49,.28),film*.35);
        diffuseColor.a+=.25*film;`)
      .replace('#include <roughnessmap_fragment>',
        '#include <roughnessmap_fragment>\nroughnessFactor+=.42*film;');
  };
}
