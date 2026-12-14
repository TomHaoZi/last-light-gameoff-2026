// Rest-space stains stay on the same skin, linen or teeth as the rig deforms.
// No screen tint, extra textures or gameplay dependence.
const MASKS = {
  worker: `
    vec3 p = vec3(woundSide*restWound.x, restWound.yz);
    float face = smoothstep(.065,.112,p.z);
    float drag = woundMark(vec2(p.x-(.057-(1.70-p.y)*.23),p.y),vec2(0.,1.650),vec2(.019,.062))*face;
    float lip = woundMark(vec2(p.x+.31*(p.y-1.60),p.y),vec2(.019,1.597),vec2(.052,.022))*face;
    // The fingertip joints are considerably farther forward than the wrist.
    // Follow the metacarpals instead of colouring a horizontal cuff.
    vec3 palm = vec3(abs(p.x),p.yz)-vec3(.48,1.112,.199);
    float span = dot(palm,vec3(.388,-.579,.717));
    float across = dot(palm,vec3(-.47,.543,.69));
    float limb = smoothstep(.281,.416,abs(p.x));
    float joint = woundMark(vec2(span,across),vec2(.107,-.011),vec2(.026,.067));
    float distal = smoothstep(.127,.181,span-.54*across);
    float tendon = sin(276.*across + sin(43.*span)*.62 + .4*sin(p.z*132.));
    float root = palm.x+.42*palm.y-.125*palm.z;
    float fork = root+.004*sin(67.*span)+.0027*sin(104.*span+1.6);
    float capillary = 1.-smoothstep(.00025,.0016+fwidth(fork),abs(fork-.006));
    float branch = 1.-smoothstep(.0001,.0013+fwidth(fork),abs(fork+.17*span+.008));
    float veins = min(1.,capillary+.67*branch)*limb*(1.-smoothstep(.078,.128,span));
    float pitch = length(fwidth(p));
    float macro = 1.-smoothstep(.00045,.0021,pitch);
    vec3 cell = fract(floor(p*1052.)*vec3(.1031,.11369,.13787));
    cell += dot(cell,cell.yzx+17.17);
    float pores = (fract((cell.x+cell.y)*cell.z)-.5)*macro;
    float ripple = sin(p.y*89.+sin(p.z*125.))*sin(p.x*67.+p.z*53.);
    diffuseColor.rgb*=1.-veins*vec3(.43,.14,.116);
    diffuseColor.rgb*=1.-limb*(.11+.020*tendon+.042*ripple+(.24*joint+.57*distal)*vec3(.6,1.,.83));
    float neck = (1.-smoothstep(.041,.077,abs(p.x)))*
      smoothstep(1.458,1.512,p.y)*(1.-smoothstep(1.55,1.598,p.y));
    diffuseColor.rgb *= 1.-neck*vec3(.28,.33,.31);
    float front = face * smoothstep(1.51,1.54,p.y);
    vec2 orbit = vec2(abs(p.x)-.031,p.y-1.682);
    float trough = orbit.y+.012+.36*abs(orbit.x)+.001*sin(195.*p.x);
    float socket = woundMark(orbit,vec2(0.,-.010),vec2(.031,.020))*front;
    float crease = socket*(1.-smoothstep(.0003,.0018+pitch,abs(trough)));
    float beard = smoothstep(1.519,1.565,p.y)*(1.-smoothstep(1.595,1.657,p.y-.22*abs(p.x)))*front;
    float mouth = woundMark(vec2(p.x,p.y+.15*abs(p.x)),vec2(0.,1.617),vec2(.029,.016))*front;
    diffuseColor.rgb *= 1.-socket*vec3(.09,.17,.12)-crease*.25;
    diffuseColor.rgb *= 1.+pores*(.116+.25*beard)-.13*beard-.18*mouth;
    roughnessFactor = clamp(roughnessFactor-.068*front+.11*pores-.13*mouth,.37,.95);
    float fingers = woundMark(vec2(span,across+.28*span),vec2(.135,.017),vec2(.045,.013));
    float wound = max(max(drag*.95,lip),limb*max(fingers*.64,joint*.18+distal*.32));`,
  wraps: `
    vec3 p = restWound;
    float front = smoothstep(.093,.142,p.z);
    float width = length(fwidth(p));
    float focus = 1.-smoothstep(.00029,.00083,width);
    float thread = p.y+.083*p.x+.005*sin(24.*p.x-.83);
    float fibre = sin(4400.*thread)*cos((p.x-.143*p.y)*3840.);
    // Transmitted light falls away inside the double fold over the eye.
    vec2 socket = (vec2(abs(p.x),p.y-.036*p.x)-vec2(.034,1.697))/vec2(.033,.019);
    float hollow = exp(-dot(socket,socket))*front;
    float fold = front * exp(-14.*socket.y*socket.y - .84*socket.x*socket.x);
    float brow = front * exp(-3.*(socket.y-1.2)*(socket.y-1.2) - .6*socket.x*socket.x);
    float lower = 1.-smoothstep(1.588,1.64,p.y);
    float nap = .108*focus*fibre + .041*sin(435.*thread+sin(p.x*81.));
    diffuseColor.rgb *= 1.+nap-.25*lower+.083*brow-.68*hollow-.19*fold;
    roughnessFactor = clamp(roughnessFactor+.09*focus*fibre-.17*hollow,.46,.98);

    // Water wicks sideways along the pressure crease. A thinner film runs
    // down the loose thread and darkens as it approaches the jaw.
    float seam = p.y-1.619+.084*p.x+.002*sin(173.*p.x+.48);
    vec2 mouth = vec2(p.x+.004,seam);
    float wick = woundMark(mouth,vec2(0.),vec2(.039,.0071));
    float wash = woundMark(mouth,vec2(-.018,-.004),vec2(.049,.015));
    float drift = p.x+.036-.13*(p.y-1.693)+.0015*sin(239.*p.y)+.0007*cos(481.*p.y);
    float track = 1.-smoothstep(.00044,.0018+fwidth(drift),abs(drift));
    float ink = track*smoothstep(1.62,1.645,p.y)*(1.-smoothstep(1.693,1.704,p.y));
    float seep = woundMark(vec2(p.x,p.y-.068*p.x+.001*sin(155.*p.x)),vec2(-.034,1.699),vec2(.023,.006));
    float spread = woundMark(vec2(drift+.0017*sin(241.*p.y)+.0032*sin(118.*p.y),p.y),vec2(-.001,1.647),vec2(.0092,.023));
    float drop = p.x-.011-.14*(p.y-1.615)+.0012*sin(340.*p.y);
    float fall = (1.-smoothstep(.00038,.003+fwidth(drop),abs(drop)))*
       smoothstep(1.579,1.596,p.y)*(1.-smoothstep(1.612,1.62,p.y));
    float blood = max(max(seep*.51,ink*.7),max(.46*fall,max(.38*spread, .51*wick+.22*wash)));
    diffuseColor.rgb *= 1.-(wash+spread)*vec3(.04,.31,.26);
    float wound = blood*front*(.85+.095*sin(1570.*thread)+.09*fibre*focus);`,
  fabric: `
    vec3 p = restWound;
    // Stretch and stain follow the unposed fibres. The liquid pools
    // against the stitched welt before it runs down to the placket.
    float pixel = length(fwidth(p));
    float nearCloth = 1.-smoothstep(.00038,.00136,pixel);
    float fibres = sin(2807.*(p.y+.28*p.x))*cos(2732.*(p.x-.21*p.y));
    float t = p.y - 1.462;
    float x = p.x - .16*t;
    float welt = t - .91*x*x;
    vec2 warp = vec2(sin(115.*t+sin(x*67.)),sin(79.*x+.9*cos(t*186.)));
    vec2 bleed = vec2(x,welt)+.0028*warp;
    float pool = woundMark(bleed,vec2(.022,.003),vec2(.039,.013));
    float bloom = woundMark(bleed,vec2(.035,.009),vec2(.039,.033));
    float drip = x-.021-.0018*sin(175.*t+warp.y);
    float tail = .0022+.0015*warp.x+.0021*smoothstep(-.06,-.01,t);
    float rivulet = (1.-smoothstep(.0002,tail+pixel,abs(drip)))*
      smoothstep(-.093,-.079,t)*(1.-smoothstep(-.029,.024,t));
    float wick = .0019*sin(t*261.)-.26*t+drip-.016;
    float split = (1.-smoothstep(.0001,.0016+pixel,abs(wick)))*
      smoothstep(-.046,-.038,t)*(1.-smoothstep(-.012,.006,t));
    float front = smoothstep(.071,.114,p.z);
    float rust = front*max(pool*.53+.14*bloom,max(.23*bloom,max(.42*rivulet,.21*split)));
    float sleeve = woundMark(vec2(abs(p.x)+p.z*.09,p.y),vec2(.472,1.136),vec2(.082,.085));
    float edge = 1.-smoothstep(.59,.76,p.y+.019*sin(p.x*18.+2.*sin(p.y*43.)));
    float threadbare = .5+.5*sin(177.*p.x+88.*p.z+sin(111.*p.y));
    float wear = .06*threadbare+.25*edge+.14*edge*threadbare;
    float grime = front*(.73*bloom+.49*rivulet+.27*split) + .23*sleeve;
    diffuseColor.rgb *= 1.+.13*fibres*nearCloth-wear*vec3(.86,.97,1.1)-grime*vec3(.29,.47,.51);
    roughnessFactor = clamp(roughnessFactor+.078*nearCloth*fibres,.42,.99);
    float wound = max(rust,sleeve*.54);`,
  hands: `
    vec3 p = restWound;
    float dorsal = smoothstep(-.006,.008,p.y);
    float folded = woundMark(vec2(p.z,p.x),vec2(-.094,.002),vec2(.014,.061));
    float along = p.x-.166*(p.z+.080)+.0027*sin(165.*p.z);
    float vessel = min(abs(along+.007),abs(along+.015-.34*(p.z+.04)));
    float skinAA = length(fwidth(p));
    float veins = (1.-smoothstep(.0003,.0019+skinAA,vessel)) * dorsal *
      (1.-smoothstep(.037,.079,abs(p.z+.042)));
    vec3 poreCell = fract(floor(p*1107.)*vec3(.1031,.11369,.13787));
    poreCell += dot(poreCell,poreCell.yzx+17.17);
    float pores = fract((poreCell.x+poreCell.y)*poreCell.z)-.5;
    float nearSkin = 1.-smoothstep(.0004,.0014,skinAA);
    // The heads of the metacarpals describe a shallow arc. Bend the skin
    // folds around each joint in its resting pose, before the grip morph.
    float finger = clamp(floor((p.x+.038)/.020),0.,3.);
    float across = p.x+.028-.020*finger;
    float bend = p.z+.095-.0038*(finger-1.)*(finger-1.)+.24*across;
    float joint = length(vec2(across,bend*.92));
    float raised = dorsal*(1.-smoothstep(.002,.014,joint));
    float fold = sin(3270.*(bend-.49*abs(across))+.43*sin(674.*p.x));
    float furrow = raised*nearSkin*max(0.,fold);
    float fleck = .5+.5*sin(484.*p.x+sin(192.*p.z))*sin(302.*p.z-88.*p.y);
    float tone = dorsal*fleck*(1.-smoothstep(.015,.061,abs(p.z+.059)));
    vec3 shade = vec3(.67,.602,.57)*(1.-vec3(.83,.88,.90)*contactShade);
    shade *= 1.-folded*vec3(.10,.23,.26)-veins*vec3(.29,.085,.055);
    shade *= 1.-raised*vec3(.035,.19,.17)-.135*furrow-tone*vec3(.067,.093,.10);
    diffuseColor.rgb *= shade*(1.+.091*nearSkin*pores);
    roughnessFactor = clamp(roughnessFactor+.07*nearSkin*pores-.073*folded+.10*furrow+.055*tone,.33,.96);
    float knuckles = woundMark(vec2(p.x+.34*(p.z+.12),p.z),vec2(-.011,-.128),vec2(.056,.04));
    float drag = woundMark(vec2(p.x+.28*p.z,p.z),vec2(-.031,-.048),vec2(.016,.047));
    float wound = max(knuckles*.85,drag*.74)*smoothstep(.025,.68,woundWet);`,
  teeth: `
    vec3 p = restWound;
    // The roots remain in the dark even when the beam hits the incisors.
    float exposed = smoothstep(.113,.144,p.z)*(1.-smoothstep(.012,.033,abs(p.x)));
    diffuseColor.rgb *= vec3(.79,.732,.622)*(.12+.70*exposed);
    float gutter = smoothstep(.007,.026,abs(p.x));
    float wound = max(gutter*.51,woundMark(p.xy,vec2(-.01,1.598),vec2(.043,.017))*.62);`
};
const DECLARATIONS = `
varying vec3 restWound;
uniform float woundWet;
uniform float woundSide;
float woundMark(vec2 p,vec2 centre,vec2 size) {
  vec2 d = (p-centre)/size;
  float rag = sin(p.y*378. + sin(p.x*109.)*1.8)*.11 + sin(p.x*514.+p.y*189.)*.085;
  return 1.-smoothstep(.31,.99,dot(d,d)+rag);
}`;

export function woundKind(name, nurse = false) {
  if (name === 'Teeth') return 'teeth';
  if (nurse && /layered face wraps|inner linen wrap|wrap seams|gauze selvage/i.test(name)) return 'wraps';
  if (nurse && (name === 'Laundered ivory twill' || name === 'Uniform dye | woven twill')) return 'fabric';
  if (name === 'Weathered skin' || (nurse && name === 'Mineral skin')) return 'worker';
  return null;
}

// The glove-free hand has three baked fields, generated from its own posed
// triangles. Follow the actual shape keys so the two hands can light
// independently even when they share one material and shader program.
function handOcclusion(shader) {
  shader.vertexShader = `
    attribute float _relaxed;
    attribute float _curled;
    attribute float _holding;
    varying float contactShade;
  ` + shader.vertexShader.replace('#include <morphtarget_vertex>', `
    #include <morphtarget_vertex>
    contactShade = _relaxed;
    #ifdef USE_MORPHTARGETS
      contactShade += (_curled - _relaxed) * morphTargetInfluences[0];
      contactShade -= .38 * _relaxed * morphTargetInfluences[1];
      contactShade = mix(contactShade, _holding, morphTargetInfluences[2]);
    #endif
  `);
  shader.fragmentShader = 'varying float contactShade;\n' + shader.fragmentShader;
}

// Cloth absorbs the stain. Skin and enamel retain a brighter wet edge.
const skin = {
  gloss: '1.',
  roughness: '.39',
  dried: 'diffuseColor.rgb*.21 + vec3(.049,.006,.005)',
  grain: 'sin(p.y*461.+sin(p.x*211.)*1.7)*sin(p.x*339.+p.z*128.)'
};
const finishes = {
  wraps: { ...skin, gloss: '.64', roughness: '.43' },
  hands: { ...skin, roughness: '.24' },
  fabric: {
    gloss: '.38',
    roughness: '.52',
    dried: 'diffuseColor.rgb*vec3(.22,.039,.025)+vec3(.017,.002,.001)',
    grain: '(.46*warp.x + .25*warp.y + .29*nearCloth*fibres)'
  }
};

export function installWoundFinish(material, kind, side = 1) {
  if (!kind || !MASKS[kind]) return null;
  const finish = finishes[kind] ?? skin;
  const wet = {value:0};
  const prior = material.onBeforeCompile;
  material.customProgramCacheKey = () => 'wound-finish-v1:'+kind;
  material.userData.woundFinish = kind;
  material.onBeforeCompile = function(shader, renderer) {
    prior.call(this, shader, renderer);
    if (kind === 'hands') handOcclusion(shader);
    shader.uniforms.woundWet = wet;
    shader.uniforms.woundSide = {value:side};
    shader.vertexShader = 'varying vec3 restWound;\n'+shader.vertexShader.replace('#include <begin_vertex>', '#include <begin_vertex>\nrestWound=position;');
    shader.fragmentShader = DECLARATIONS+'\n'+shader.fragmentShader.replace('#include <roughnessmap_fragment>', `
      #include <roughnessmap_fragment>
      {
        ${MASKS[kind]}
        float grain = ${finish.grain};
        float stain = clamp(wound+grain*min(wound,.2)*.95,0.,1.);
        float glazed = smoothstep(.38,.87,stain) * (.32+.68*woundWet) * ${finish.gloss};
        vec3 dryBlood = ${finish.dried};
        vec3 freshBlood = vec3(.21,.009,.013) * (.81 + .19*grain);
        diffuseColor.rgb = mix(diffuseColor.rgb,mix(dryBlood,freshBlood,glazed),smoothstep(.0,.53,stain)*.93);
        roughnessFactor = mix(roughnessFactor,${finish.roughness},glazed*.88);
      }
    `);
  };
  return wet;
}

// The two shells on each eye share an iris in bind space. The socket
// occludes the upper sclera, and the cornea catches the actual light.
export function fitCornea(material, side) {
  material.roughness = .235;
  material.customProgramCacheKey = () => 'service-cornea';
  material.onBeforeCompile = shader => {
    shader.uniforms.cloudSide = { value: side };
    shader.vertexShader = 'varying vec3 eyeRest;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\neyeRest=position;');
    shader.fragmentShader = 'varying vec3 eyeRest; uniform float cloudSide;\n' +
      shader.fragmentShader.replace('#include <map_fragment>', `
        #include <map_fragment>
        vec2 eye = vec2(abs(eyeRest.x)-.0305,eyeRest.y-1.6819);
        vec2 axis = eye / .00565;
        float r = length(axis), edge = max(.034, fwidth(r));
        float haze = smoothstep(0.,.01,eyeRest.x*cloudSide);
        float angle = atan(axis.y,axis.x+.0001);
        float streak = sin(angle*41.+2.*sin(19.*angle)+r*3.);
        float fibres = (.075*streak+.087*sin(angle*72.-r*6.))*(1.-smoothstep(.038,.23,edge));
        float limb = 1.-smoothstep(.76,.98,r);
        vec3 pigment = mix(vec3(.101,.056,.029), vec3(.19,.221,.179), haze);
        vec3 iris = pigment * (.11+limb*(1.+fibres));
        float pupil = smoothstep(.47-edge,.47+edge,r);
        iris = mix(vec3(.006,.004,.003),iris,pupil) + .061*haze*limb;
        vec3 white = diffuseColor.rgb*.24 + vec3(.31,.236,.188);
        float brow = 1.-.64*smoothstep(-.003,.006,eye.y);
        diffuseColor.rgb = mix(iris,white,smoothstep(1.-edge,1.+edge,r)) * brow;
      `);
  };
}

const smooth = (x,a,b) => {const t=Math.max(0,Math.min(1,(x-a)/(b-a)));return t*t*(3-2*t);};
export function faceDetails(time, seed, alarm, capture, reduced = false) {
  const t = Math.max(0,time)+seed;
  const swell = smooth(alarm,.2,.78);
  const hold = smooth(capture,.10,.62);
  const pulse = reduced ? 0 : Math.sin(t*7.3 + Math.sin(t*2.1));
  const split = reduced ? 0 : Math.max(0,Math.sin(t*13.7))**7;
  return {
    left: (1-hold)*(.25+.75*swell)*(.55+.45*pulse),
    right: (1-hold)*(.17+.83*swell)*(.62-.38*pulse),
    chatter: (1-hold)*split*(.018+.067*swell),
    grip: .14*swell + .78*hold + .07*split*swell,
    wet: Math.max(swell*.72,hold)
  };
}
