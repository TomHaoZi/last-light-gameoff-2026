// The three Blender elevations use different floor pitches and bay widths.
// Give every pane its own local frame. All floors share one window program,
// including the unlit rooms. No room mesh, render target or texture atlas.
import { BufferAttribute } from 'three';

export function preparePanes({ geometry, position: origin }, style) {
  const columns = [4, 5, 3][style];
  const pitch = 15.85 / [7, 9, 10][style];
  const vertices = geometry.getAttribute('position');
  const panes = new BufferAttribute(new Float32Array(vertices.count * 3), 3);
  for (let i = 0; i < vertices.count; i++) {
    const x = origin.x + vertices.getX(i);
    const y = origin.y + vertices.getY(i);
    const z = origin.z + vertices.getZ(i);
    const front = Math.abs(z) > Math.abs(x);
    const along = front ? x * Math.sign(z) : -z * Math.sign(x);
    const side = front ? (z > 0 ? 0 : 2) : x > 0 ? 1 : 3;
    const bay = (along / 4.5 + 0.5) * columns;
    const level = Math.floor((y - 0.25) / pitch);
    const u = (bay - Math.floor(bay) - 0.5) / 0.41;
    const v = (2 * (y - 0.74 - level * pitch)) / (pitch - 0.67) - 1;
    panes.setXYZ(i, u, v, side * 64 + level * columns + Math.floor(bay));
  }
  geometry.setAttribute('pane', panes);
}

// Hash at vertices. A room stays the same as the view moves, the game
// clock changes, or a player walks around the rooftop a second time.
const identify = /* glsl */ `
  vec3 key = vec3(instanceMatrix[3].xz, pane.z);
  vec3 seed = fract(key * vec3(.173, .147, .139));
  seed += dot(seed, seed.zxy + 17.3);
  tenant = fract((seed.xxy + seed.yzz) * seed.zyx);
  aperture = pane.xy;
`;

const rooms = /* glsl */ `
  varying vec2 aperture;
  varying vec3 tenant;

  vec3 throughGlass(vec3 surface, vec3 emission, vec3 eye, vec3 wall, float night) {
    vec2 p = aperture;
    float pixel = max(.005, length(fwidth(p)) * .45);
    float facing = max(.07, dot(eye, wall));
    vec2 ray = -vec2(dot(eye.xz,vec2(wall.z,-wall.x)), eye.y * .74) / facing;

    // First hit in a three-sided room. The ceiling, walls and back shelf
    // have different depths. No displacement of the outside window frame.
    vec2 distanceToWall = (vec2(1.13,1.07) - sign(ray)*p) / (abs(ray)+.0001);
    float depth = min(1.68, min(distanceToWall.x,distanceToWall.y));
    vec2 q = p + ray*depth;
    float shade = .52 + .38*smoothstep(.02,1.63,depth);
    shade *= 1. - .46*smoothstep(.89,1.07,abs(q.y));
    float bulb = 1./(1. + 2.8*dot(q-vec2(tenant.x-.5,.34),q-vec2(tenant.x-.5,.34)));
    float shelf = smoothstep(.33-pixel,.33+pixel,-q.y+tenant.z*.34);
    shade *= 1. - .84*shelf*smoothstep(.72,1.61,depth);
    shade *= 1. - .63*smoothstep(.53-pixel,.53+pixel,q.x*sign(tenant.z-.5));

    // Half-pulled shades, folds in the side drape and the thin steel sash.
    float curtain = smoothstep(.97-pixel,.97+pixel,abs(p.x)+.46*tenant.y);
    shade *= mix(1.,.37+.09*cos(p.x*29.)*(1.-smoothstep(.04,.16,pixel)),curtain);
    float blind = smoothstep(.5-pixel,.5+pixel,tenant.x*1.4+p.y-1.08);
    shade *= 1. - blind*(.66+.18*cos(42.*p.y)*(1.-smoothstep(.02,.11,pixel)));
    shade *= smoothstep(0.,.16+pixel,1.-max(abs(p.x),abs(p.y)))*.78+.22;
    shade *= mix(.2,1.,smoothstep(.014-pixel,.048+pixel,abs(p.x-.22+tenant.y*.44)));

    vec3 warmth = mix(vec3(1.,.55,.28),vec3(.49,.74,.86),smoothstep(.66,.81,tenant.z));
    float power = (.34+tenant.y*1.09) * mix(.34,1.9,night);
    vec3 interior = warmth * power * (.28+.88*bulb) * shade;
    float sky = smoothstep(-.04,.37,-eye.y+.12*tenant.x);
    vec3 reflection = mix(vec3(.24,.21,.19),vec3(.066,.021,.033),night);
    reflection *= (.12+.88*sky) * (.32+1.9*pow(1.-min(1.,facing),3.));
    float lit = step(.001, emission.r);
    return mix(surface*.53,interior,lit) + reflection;
  }
`;

export function glaze(shader) {
  shader.vertexShader =
    'attribute vec3 pane; varying vec2 aperture; varying vec3 tenant;\n' +
    shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\n' + identify);
  shader.fragmentShader =
    rooms +
    shader.fragmentShader.replace(
      '#include <opaque_fragment>',
      `outgoingLight = throughGlass(outgoingLight, totalEmissiveRadiance,
      inverseTransformDirection(vViewPosition, viewMatrix),
      inverseTransformDirection(normal, viewMatrix), evening);
    #include <opaque_fragment>`
    );
}
