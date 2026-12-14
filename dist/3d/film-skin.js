import { Vector4 } from 'three';
import { relief } from './cloth-relief.js';

// Coordinates in the worker's bind pose, in metres. Pigment follows the
// eyelids and jaw even when the character turns under the alarm. A single
// normal atlas supplies pores for all four people.
const pigment = /* glsl */ `
  varying vec3 complexionPosition;
  uniform float beard;
  uniform vec2 tension;
  float blush(vec2 p,vec2 r) {
    vec2 q=p/r;
    return exp(-dot(q,q));
  }
  float freckle(vec2 p) {
    vec3 q=fract(p.xyx*vec3(.1431,.1987,.1173));
    q+=dot(q,q.yzx+3.894);
    return fract((q.x+q.y)*q.z);
  }
  // Short, independently tilted hairs fade into the shaved area at a
  // distance. Jitter each root so a profile never shows a diagonal grid.
  float roots(vec2 p) {
    vec2 cell=floor(p);
    vec2 dv=fract(p)-.5;
    float jitter=freckle(cell);
    float lean=freckle(cell+72.31)-.5;
    dv-=vec2(.72*(jitter-.5),lean*.41);
    dv.x+=dv.y*lean*.59;
    float r=dot(dv*dv,vec2(51.,13.));
    return exp(-r)*(.65+.58*jitter);
  }
  float crease(float distance,float width) {
    float q=distance/width;
    return exp(-q*q);
  }
  vec3 portrait(vec3 skin, vec3 point, out float relief, out float sheen) {
    relief=0.;
    sheen=0.;
    vec3 p=vec3(point.x,point.y-1.645,point.z-.04);
    if(p.y<-.135) return skin;
    float x=abs(p.x);
    float front=smoothstep(.009,.09,p.z);
    vec2 q=vec2(x,p.y);
    vec2 cheek=q-vec2(.045,.013);
    vec2 eye=q-vec2(.032,.039);
    float orbit=blush(eye,vec2(.024,.014));
    float trough=blush(eye+vec2(-.001,.010),vec2(.019,.005));
    float flush=blush(cheek,vec2(.022,.016))+.63*blush(q,vec2(.012,.025));
    float fold=blush(vec2(x-.016+.45*p.y,p.y+.021),vec2(.0022,.019));
    vec3 shade=skin*vec3(1.03,.95,.934);
    shade*=1.-orbit*vec3(.35,.43,.39)-trough*vec3(.10,.178,.19)-(.072+.133*beard)*fold;
    shade*=1.+flush*vec3(.108,-.092,-.087);
    vec2 nose=vec2(x-.009,p.y+.009);
    shade*=1.-.83*blush(nose,vec2(.005,.0029));
    // Cupid's bow, lower lip and crease are offset from the centre seam.
    float width=1.-smoothstep(.015,.025,x);
    float line=p.y+.032-.0008*cos(p.x*368.)-.001*(1.-width);
    float vermilion=width*(1.-smoothstep(.003,.009,abs(line)));
    shade*=1.-vermilion*vec3(.115,.495,.45);
    shade*=1.+vermilion*(1.-beard)*vec3(.18,-.19,-.064);
    shade*=1.-.57*blush(vec2(line,p.x),vec2(.0014,.025));
    shade*=1.-.24*blush(vec2(line+.011,p.x),vec2(.0032,.015));
    float arch=.056+.005*sin((x-.013)*76.)-.003*smoothstep(.044,.06,x);
    float taper=smoothstep(.006,.017,x)*(1.-smoothstep(.044,.060,x));
    float brow=blush(vec2(p.y-arch,0.),vec2(.0042*taper+.001,1.))*taper;
    float pixel=length(fwidth(p.xy));
    float micro=1.-smoothstep(.0007,.0034,pixel);
    // Cylindrical projection keeps the cheek side of the beard in scale.
    float longitude=.085*atan(x+.00001,p.z);
    vec2 hair=vec2((longitude-.153*p.y)*1115.,(p.y+.105*longitude)*727.);
    hair+=vec2(.63*sin(83.*p.y+65.*longitude),.93*cos(114.*longitude-57.*p.y))*3.6;
    hair.x+=.43*sin(hair.y*.52);
    float fleck=freckle(floor(hair));
    vec2 wisp=vec2((longitude-1.09*p.y)*1198.,(p.y-arch)*427.);
    wisp.x+=.44*cos(wisp.y*.91)+.71*sin(163.*x);
    float browHair=roots(wisp)+.56*roots(wisp*vec2(1.35,1.07)+vec2(.17,.71));
    shade=mix(shade,shade*vec3(.091,.061,.044),brow*min(1.,.82+micro*(browHair-.16)*.35));
    // The lash roots, lid fold and moist lower rim follow the skinned
    // surface. These curves are fitted in millimetres to the neutral lids.
    vec2 lid=(q-vec2(.031,.0369))*1000.;
    float range=smoothstep(-12.,-7.,lid.x)*(1.-smoothstep(10.,14.,lid.x));
    float upper=lid.y-2.36+.019*lid.x*lid.x;
    float lower=lid.y+5.45-.016*lid.x*(lid.x+1.);
    float fine=range*(1.-smoothstep(.001,.0035,pixel));
    float lashes=exp(-.97*upper*upper)*fine;
    float foldY=upper-3.1;
    float rim=exp(-4.*lower*lower)*fine;
    shade*=1.-lashes*vec3(.70,.78,.79)-.24*exp(-.65*foldY*foldY)*fine;
    shade+=rim*vec3(.108,.061,.047);
    float jaw=(1.-smoothstep(-.043,-.018,p.y-.39*x))*smoothstep(-.115,-.069,p.y);
    float moustache=blush(vec2(x-.010,p.y+.017),vec2(.013,.006));
    float stubble=clamp(jaw+moustache*.87,0.,1.)*(1.-vermilion);
    vec2 crossGrain=mat2(1.21,.345,-.376,1.13)*hair;
    float grain=roots(hair)+.63*roots(crossGrain);
    float follicle=.419+micro*(.28*grain-.052+.060*(fleck-.5));
    shade*=1.-beard*stubble*min(.9,follicle)*vec3(.92,1.,.974);
    shade*=1.-.38*beard*blush(q-vec2(.062,.014),vec2(.013,.036));
    shade*=1.+(freckle(floor(q*1077.))-.5)*.103*micro;
    // Worry pulls the creases between the brows. A smile pushes
    // the skin beneath each eye and catches the corner of the lip.
    vec2 mm=q*1000.;
    float lineY=mm.y-.031*mm.x-.62*sin(154.*p.x)-.17*sin(737.*p.x);
    float worry=crease(mm.x-3.4-.014*(mm.y-48.)*(mm.y-48.)+.31*sin(290.*p.y),1.08)
      *crease(mm.y-52.,9.);
    float temple=crease(lid.x-16.,7.)*(crease(lid.y+1.+.4*(lid.x-13.),.55)+
      .7*crease(lid.y+1.8+.63*(lid.x-13.),.5));
    float furrow=crease(lineY-69.,.77)+.71*crease(lineY-75.-.49*sin(168.*p.x),.61);
    furrow*=crease(mm.x-15.,28.);
    float eyeLine=crease(lower+3.6+.044*lid.x-.37*cos(.32*lid.x),.58)*crease(lid.x-1.,10.3);
    float lipStriae=vermilion*(.47+.53*cos(4030.*p.x+1.3*sin(971.*p.y)))*micro;
    float lines=(.16+.84*tension.x)*(.74*worry+.7*furrow)
      +(.41+.59*tension.y)*(.61*temple+.78*eyeLine);
    lines*=front*micro*(.38+.62*beard);
    shade*=1.-.143*lines-.037*lipStriae;
    relief=front*micro*(.000024*rim-.000015*lipStriae-.000018*grain*stubble*beard)
      -.000137*lines;
    sheen=front*(.08*orbit+.17*flush+.12*vermilion+.42*rim);
    float concha=smoothstep(.069,.079,x)*blush(p.yz-vec2(.022,.003),vec2(.026,.017));
    skin*=1.-concha*vec3(.26,.46,.51);
    float trim=smoothstep(.029,.071,p.y+max(0.,-.004-p.z)*.78);
    trim*=(1.-smoothstep(.021,.033,p.z))*smoothstep(.057,.071,x)*(1.-smoothstep(.076,.083,x));
    skin*=1.-trim*(.63+.25*micro*grain)*vec3(.96,1.,.97);
    return mix(skin,shade,front);
  }
`;

// Wrap the red end of the spectrum farther around a curved cheek.
// This is evaluated after each light's own attenuation and shadow test.
// The 1/(1+w)^2 factor preserves energy over the wrapped cosine lobe.
const scatter = /* glsl */ `
  void portraitLight(IncidentLight lamp,vec3 position,vec3 n,vec3 view,vec3 coat,
    PhysicalMaterial skin,inout ReflectedLight light) {
    RE_Direct_Physical(lamp,position,n,view,coat,skin,light);
    float c=dot(n,lamp.direction);
    float diffusion=max(0.,c+.38)/1.9044-max(0.,c);
    float back=saturate(-dot(view,lamp.direction));
    float thin=smoothstep(.071,.081,abs(complexionPosition.x))*
      blush(complexionPosition.yz-vec2(1.662,.04),vec2(.029,.021));
    vec3 through=vec3(.31,.048,.022)*thin*back*back*max(0.,-c);
    light.directDiffuse+=RECIPROCAL_PI*lamp.color*skin.diffuseColor*
      (vec3(.48,.21,.115)*diffusion+through);
  }
  #undef RE_Direct
  #define RE_Direct portraitLight
`;

export function livingSkin(mesh, face, index, tension) {
  face.normalMap = mesh.material.normalMap;
  face.normalScale.setScalar(0.47);
  face.metalness = 0;
  face.onBeforeCompile = (shader) => {
    shader.uniforms.tension = { value: tension };
    shader.uniforms.beard = { value: [1, 0.02, 0, 0.74][index] };
    // Shape in the bind pose, before the jaw, eyelid and cheek bones.
    // Each face reuses the same skin weights and normal atlas.
    const profile = [
      [0, 0, 0, 0],
      [0.215, 0.0052, 0.011, 0.009],
      [0.204, 0.0065, 0.014, 0.011],
      [0.052, 0.002, 0.002, 0.003]
    ];
    shader.uniforms.profile = { value: new Vector4(...profile[index]) };
    shader.vertexShader =
      'varying vec3 complexionPosition; uniform vec4 profile;\n' +
      shader.vertexShader
        .replace(
          '#include <beginnormal_vertex>',
          `#include <beginnormal_vertex>
        // In the boiler-room GLB the left cheek is already hollowed out.
        // Restore the pad and rotate its normal by the same height gradient.
        vec2 hollow=(position.xy-vec2(-.044,1.640))/vec2(.026,.017);
        vec2 ridge=(position.xy-vec2(-.048,1.663))/vec2(.023,.013);
        // Preserve every lid and lash vertex. The crease under the
        // eye is the upper boundary of this correction.
        float under=smoothstep(.054,.113,position.z)*(1.-smoothstep(1.658,1.673,position.y));
        float hollowHeight=.0082*exp(-dot(hollow,hollow));
        float ridgeHeight=.0046*exp(-dot(ridge,ridge));
        float pad=hollowHeight*under;
        float ledge=ridgeHeight*under;
        vec2 slope=2.*(ledge*ridge/vec2(.023,.013)-pad*hollow/vec2(.026,.017));
        float edge=clamp((position.y-1.658)/.015,0.,1.);
        slope.y+=6.*edge*(1.-edge)*(ridgeHeight-hollowHeight)
          *smoothstep(.054,.113,position.z)/.015;
        objectNormal.xy-=slope*objectNormal.z;
        objectNormal=normalize(objectNormal);`
        )
        .replace(
          '#include <begin_vertex>',
          `#include <begin_vertex>
        // Release the asymmetric scar pull of the present-day worker.
        vec2 lip=(position.xy-vec2(-.023,1.615))/vec2(.016,.017);
        float pull=exp(-dot(lip,lip))*smoothstep(.046,.11,position.z);
        transformed.xy+=vec2(.0034,-.0057)*pull;
        transformed.z+=pad-ledge;
        complexionPosition=transformed;
        float cheekHeight=position.y-1.645;
        float faceFront=smoothstep(.025,.103,position.z);
        float jaw=smoothstep(-.122,-.056,cheekHeight)*(1.-smoothstep(-.041,.025,cheekHeight));
        vec2 cheek=vec2((abs(position.x)-.043)/.025,(cheekHeight-.007)/.018);
        vec2 bridge=vec2(position.x/.018,cheekHeight/.024);
        transformed.x*=1.-profile.x*jaw*faceFront;
        transformed.x*=1.-profile.x*exp(-dot(bridge,bridge))*faceFront;
        transformed.z+=faceFront*(profile.y*exp(-dot(cheek,cheek))-profile.z*exp(-dot(bridge,bridge)));
        transformed.y+=faceFront*profile.w*jaw*(1.-smoothstep(-.052,-.022,cheekHeight));
      `
        );
    shader.fragmentShader =
      relief + pigment +
      shader.fragmentShader
        .replace(
          '#include <lights_physical_pars_fragment>',
          '#include <lights_physical_pars_fragment>\n' + scatter
        )
        .replace(
          '#include <color_fragment>',
          `#include <color_fragment>
          float relief,sheen;
          diffuseColor.rgb=portrait(diffuseColor.rgb,complexionPosition,relief,sheen);`
        )
        .replace(
          '#include <roughnessmap_fragment>',
          `#include <roughnessmap_fragment>
          roughnessFactor=clamp(roughnessFactor-.51*sheen,.39,.72);`
        )
        .replace(
          '#include <normal_fragment_maps>',
          `#include <normal_fragment_maps>
          normal=surfaceHeight(normal,-vViewPosition,relief);`
        )
        .replace(
          '#include <opaque_fragment>',
          `vec3 mouth=complexionPosition-vec3(0.,1.613,.14);
         float occluded=blush(mouth.xy,vec2(.033,.009))*smoothstep(.08,.129,complexionPosition.z);
         outgoingLight-=totalSpecular*.86*occluded;
         #include <opaque_fragment>`
        );
  };
  face.customProgramCacheKey = () => 'cast-complexion-v3';
}
