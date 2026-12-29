import * as T from 'three';
import { mix, ease, gate } from './last-minute.js';

// Each row holds a dolly path, two look-at marks and vertical angle of view.
// Register both strikes on the same axis, ending square to the paper.
const register = [[-1.385, 1.048, .95], [-1.43, 1.055, .865], [-1.43, 1.067, .321], [-1.43, 1.055, .321], 22];
// prettier-ignore
const marks = {
  second:[[-1.762,1.626,1.008],[-1.297,1.471,1.146],[-1.405,1.544,.29],[-1.446,1.505,.29],31],
  receipt:register,
  contact:[[-.914,1.389,.305],[-.913,1.345,.256],[-.913,.947,.181],[-.913,.947,.18],21],
  return:[[1.924,1.269,2.363],[1.539,1.486,1.41],[.928,1.486,-2.25],[.469,1.49,-1.41],46],
  decision:[[.326,1.632,-.504],[.012,1.612,-.494],[.375,1.654,-1.59],[.196,1.665,-1.479],27],
  hold:[[1.86,1.583,-.94],[1.613,1.322,-1.236],[.366,1.313,-2.38],[.429,1.326,-2.373],43],
  kept:[[-.001,1.128,1.465],[-.165,1.011,1.167],[-.618,1.111,.296],[-.629,1.056,.395],26],
  shut:[[.557,.673,2.35],[.73,1.218,1.553],[1,1.475,-2.51],[1,1.664,-2.438],43],
  left:[[-1.125,1.344,1.356],[-.986,1.144,1.069],[-.617,1.012,.418],[-.58,1.027,.431],31],
  unlatch:[[1.136,.296,1.858],[.777,.746,1.077],[1,1.437,-2.54],[.99,1.144,-2.54],46],
  evacuate:[[1.86,1.32,1.24],[2.278,1.328,.94],[.98,1.252,-2.315],[.46,1.375,-1.065],39],
  take:[[-.941,1.235,1.396],[-1.1,1.072,1.543],[-.557,1.078,.407],[-.366,1.08,.47],33],
  relief:[[.477,1.552,1.523],[1.163,1.71,2.911],[-.14,1.626,.358],[.616,1.702,1.854],25],
  home:[[-.739,1.51,.8],[-.787,1.42,.77],[-.741,.881,.534],[-.734,.881,.536],27],
  time:[[-1.04,1.549,1.232],[-1.347,1.422,1.15],[-1.413,1.478,.274],[-1.449,1.523,.293],32],
  corrected:register,
  calls:[[-.112,.058,.484],[.055,.023,.46],[0,.018,.003],[0,.008,.008],37],
  busy:[[.111,-.042,.456],[-.024,.005,.41],[.006,-.019,.016],[0,-.014,.018],44],
  clear:[[-.087,-.051,.44],[.026,.011,.472],[-.006,-.019,.013],[0,-.011,.012],42],
  waiting:[[1.9,14.85,-22.68],[2.62,16.71,-24.52],[2.537,17.625,-29],[2.537,17.625,-29],24],
  dawn:[[2.62,16.71,-24.52],[.51,2.115,-7.56],[2.537,17.625,-29],[1.64,16.441,-29],38],
  street:[[-1.846,1.757,-5.4],[.51,2.115,-7.56],[1.135,13.11,-29],[1.64,16.441,-29],48]
};
const lastLight = [[1.9, 14.85, -22.68], [0.51, 2.115, -7.56], [2.537, 17.625, -29], [1.64, 16.441, -29], 24];
const target = new T.Vector3(),
  pt = new T.Vector3();
const inView = new T.Matrix4();

// Follow the corneal plane during the two reaction shots. The focus
// puller favours the nearer eye. A rounded minimum avoids changing speed
// abruptly when Gary turns through centre. Axes are in head-local metres.
function portraitFocus(camera, head) {
  head.updateWorldMatrix(true, false);
  const m = inView.multiplyMatrices(camera.matrixWorldInverse, head.matrixWorld).elements;
  const midpoint = -(m[6] * 0.038 + m[10] * 0.105 + m[14]);
  return midpoint - Math.hypot(0.0305 * m[2], 0.003);
}

// A focus pull is linear in reciprocal depth, just like the blur disc below.
function pull(from, to, amount) {
  return 1 / mix(1 / from, 1 / to, amount);
}
function depth(camera, x, y, z) {
  return -pt.set(x, y, z).applyMatrix4(camera.matrixWorldInverse).z;
}
export function setLens(camera, frame, aspect, head) {
  const { shot, travel, progress: p } = frame;
  const missing = shot === 'street' && !frame.complete;
  const path = missing ? lastLight : marks[shot];
  const [from, to, a, b, angle] = path;
  let u = missing ? (frame.reduced ? 0.13 : ease(0.28, 1.06, p)) : travel;
  if (path === register) {
    // Different cut lengths, same mechanical beat. Stop for the blow, then
    // move closer as the carriage clears the two lines of type.
    const beat = frame.time - (shot === 'receipt' ? 4.52 : 16.05);
    u = frame.reduced ? 1 : 0.6 * ease(-0.9, -0.08, beat) + 0.4 * ease(0.14, 1.16, beat);
  }
  const fov = missing ? mix(angle, 48, u) : angle;
  camera.position.fromArray(from).lerp(pt.fromArray(to), u);
  target.fromArray(a).lerp(pt.fromArray(b), u);
  // Follow the clasp across the centre of frame. As the sisters pass
  // the dolly, let the gap between their shoulders reveal Gary.
  if (shot === 'evacuate' && !frame.reduced) {
    const lead = gate(p, -0.08, 0.24, 0.395, 0.73);
    target.lerp(pt.set(1.237 + 0.31 * p, 1.282, -2.591 + 5.96 * p), lead);
  }
  const wide = aspect >= 1;
  if (!wide && frame.street && shot !== 'waiting') target.x += missing ? u : 1;
  if (frame.board) {
    camera.position.y += 1.4;
    target.y += 1.4;
    camera.position.z += 1;
    target.z += 1;
  }
  camera.aspect = aspect;
  // Keep both guides just outside the paper on a phone. The diagonal note
  // needs slightly more room. Do not widen the walking shots into a fisheye.
  const safe = shot === 'contact' ? 1.56 : path === register ? 1.39 : shot === 'home' ? 1.51 : 1.22;
  const cap = path === register || shot === 'home' || shot === 'contact' ? 3.8
    : frame.board ? 3.12
    : ['take', 'kept', 'second', 'time'].includes(shot) ? 2.75 : 2.15;
  const scale = Math.min(cap, Math.max(1, safe / aspect));
  camera.fov = (360 / Math.PI) * Math.atan(Math.tan((fov * Math.PI) / 360) * scale);
  camera.lookAt(target);
  camera.updateProjectionMatrix();
  camera.updateMatrixWorld(true);
  const focal = camera.position.distanceTo(target);
  if (frame.reduced) return focal;
  if (path === register) {
    // Leave the steel edge for the paper before impact; hold both rows sharp.
    return pull(depth(camera, -1.43, 1.117, 0.356), focal, ease(0, 0.54, u));
  }
  if (head) {
    if (shot === 'evacuate') return pull(focal, portraitFocus(camera, head), ease(0.405, 0.64, p));
    if (shot === 'decision' || shot === 'relief' || shot === 'return' || shot === 'hold')
      return portraitFocus(camera, head);
  }
  if (shot === 'kept' || shot === 'take' || shot === 'left') {
    // One enamel badge links the abandoned case, the note and the pickup.
    const badge = depth(camera, -0.533, 0.983, 0.499);
    if (shot === 'kept') return pull(focal + 1.31, badge, ease(0.035, 0.43, p));
    if (shot === 'left') return pull(badge, depth(camera, -0.738, 0.881, 0.514), ease(0.35, 0.81, p));
    return pull(badge, depth(camera, -0.488, 1.15, 0.371), ease(0.18, 0.7, p));
  }
  if (shot === 'home') {
    const line = depth(camera, -0.77, 0.881, 0.49);
    const signature = depth(camera, -0.68, 0.881, 0.599);
    return pull(line, signature, ease(0.32, 0.88, p));
  }
  if (shot === 'time') return focal + 0.052 * (1 - ease(0, 0.31, p));
  return focal;
}
const vertexShader = /* glsl */ 'varying vec2 vUv; void main(){vUv=uv;gl_Position=vec4(position.xy,0.,1.);}';
const fragmentShader = /* glsl */ `
uniform sampler2D source; uniform sampler2D depth; uniform vec2 pixel;
uniform float focal; uniform float iris;
varying vec2 vUv;
float distanceAt(vec2 p){float d=texture2D(depth,p).r;return 2.2/(110.-d*109.98);}
float coc(float z){return clamp((1./focal-1./max(.1,z))*iris,-1.,1.);}
void main(){
 vec2 p=vUv; vec2 center=p-.5; float z=distanceAt(p);float blur=coc(z);
 vec3 sharp=texture2D(source,p).rgb;
 vec3 sum=sharp;float total=1.;vec3 high=vec3(0.);
 vec2 axis=vec2(.879,.477);
 float radius=max(.72,abs(blur)*(.009/pixel.y));
 for(int i=0;i<16;i++){
   axis=mat2(-.737369,.67549,-.67549,-.737369)*axis;
   vec2 offset=axis*sqrt((float(i)+.55)/16.);
   vec2 q=p+offset*pixel*radius;
   float disc=coc(distanceAt(q));
   vec3 s=texture2D(source,q).rgb;
   float peak=max(max(s.r,s.g),s.b);
   float weight=(1.+min(2.5,peak*.42))*smoothstep(.0,.24,abs(blur))*(1.-smoothstep(.2,.64,abs(blur-disc)));
   sum+=s*weight;total+=weight;
   vec3 light=texture2D(source,p+offset*pixel*vec2(2.14,1.)*(7.+radius)).rgb;
   high+=max(light-.62,0.);
 }
 vec3 col=sum/total+min(high/16.,vec3(2.6))*vec3(.128,.099,.074);
 float luma=dot(col,vec3(.2126,.7152,.0722));
 col*=mix(vec3(.78,.953,1.071),vec3(1.084,1.017,.943),smoothstep(.014,.37,luma));
 col=mix(vec3(luma),col, .959);
 col+=vec3(.002,.0042,.006)*(1.-smoothstep(0.,.093,luma));
 col*=1.-.43*smoothstep(.204,.762,length(center*vec2(.96,1.06)));
 gl_FragColor=vec4(max(col,0.),1.);
 #include <tonemapping_fragment>
 #include <colorspace_fragment>
}
`;
export function makePrint(target) {
  const scene = new T.Scene(),
    camera = new T.Camera();
  const uniforms = {
    source: { value: target.texture },
    depth: { value: target.depthTexture },
    pixel: { value: new T.Vector2(1, 1) },
    focal: { value: 1 },
    iris: { value: 1 }
  };
  const material = new T.ShaderMaterial({
    vertexShader,
    fragmentShader,
    uniforms,
    depthWrite: false,
    depthTest: false
  });
  const plane = new T.Mesh(new T.PlaneGeometry(2, 2), material);
  plane.frustumCulled = false;
  scene.add(plane);
  return {
    scene,
    camera,
    update(frame, focal) {
      uniforms.focal.value = focal;
      // Stop down over the sloping note so the first line survives the pull.
      const iris = frame.shot === 'home' ? 0.58 : mix(1.25, 3.4, ease(1, 5, focal));
      uniforms.iris.value = frame.reduced ? 0 : iris;
      uniforms.pixel.value.set(1 / target.width, 1 / target.height);
    }
  };
}
