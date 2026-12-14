// Cut all patterns in the rest pose. Contact with a leg can stretch the
// hem, but it must never move a stitch onto a different patch of linen.
export const relief = /* glsl */ `
vec3 surfaceHeight(vec3 n,vec3 view,float height) {
  vec3 dx=dFdx(view),dy=dFdy(view);
  vec3 u=cross(dy,n),v=cross(n,dx);
  float area=dot(dx,u);
  vec3 slope=(dFdx(height)*u+dFdy(height)*v)*sign(area)/max(abs(area),1.e-10);
  return normalize(n-slope*min(1.,.22/max(.001,length(slope))));
}
`;

// Filter the relief before taking its gradient. Let a row of individual
// threads become a smooth welt in the wide shot instead of sparkling.
export const mill = /* glsl */ `
float twill(float p){
  return sin(p)*(1.-smoothstep(.92,2.82,fwidth(p)));
}
float piping(float d,float r) {
  float w=fwidth(d)+.00005;
  return (1.-smoothstep(r*.45,r+.63*w,abs(d)))*r/(r+.4*w);
}
float herringbone(vec2 mm) {
  float straight=twill(mm.x*4.91+.19*sin(mm.y*1.83));
  float bias=twill(dot(mm,vec2(2.71,3.46)));
  return .38*bias+.32*straight+.30*twill(5.14*mm.y+1.19*bias);
}
`;

// The cap and combed locks share a program with the draped linen. Metallic
// fittings retain the separate brass response supplied by the Blender kit.
const wardrobe = /* glsl */ `
varying vec3 pattern;
uniform float tailoring;
vec3 clothFinish(vec3 color, out float rise, out float gloss) {
  vec3 p=pattern;
  float angle=atan(p.x+.000001,p.z-(tailoring<.5?.065:.013));
  float grain=herringbone(1000.*vec2(p.x+.7*p.z,p.y+.41*p.z));
  rise=grain*.000059;
  gloss=.048*grain;
  if(tailoring<.5) {
    // Two rows of topstitch, a pressed vertical seam, the shadow inside
    // the waistband and interrupted pinstripes in the skirt's fall.
    float edge=p.y+.502;
    float thread=piping(edge-.009,.0012)+piping(edge-.015,.0012);
    float press=abs(abs(angle)-.574)*.27;
    float stitches=piping(press-.0035,.001)*(.76+.24*twill(1419.*p.y));
    float seam=piping(press,.0018);
    float pinch=twill(87.*p.y+3.*sin(7.*angle))*exp(-17.*abs(p.y-.083));
    float ridge=twill(angle*12.+p.y*6.);
    float narrow=twill(angle*177.);
    rise+=.00071*thread+.00088*stitches-.0019*seam+.000093*narrow;
    gloss+=.052*pinch;
    color*=.92+.063*ridge+.11*pinch+.069*grain+.055*narrow-.32*seam;
    color*=1.-.19*exp(-abs(p.y-.106)*59.);
    color+=vec3(.155,.123,.091)*(thread+stitches);
  } else if(tailoring<1.5) {
    // Inset radial seams and their offset needle marks follow the raised
    // welts of the eight-panel cap. Bare thread catches the rim light.
    float theta=atan(p.x/.097+.00001,(p.z-.013)/.121);
    float height=p.y-.009*cos(theta);
    float band=piping(height-.085,.00093)+piping(height-.081,.00088);
    float s=.026*cos(theta*4.);
    float top=smoothstep(.095,.102,height)*(1.-smoothstep(.156,.184,height));
    float radii=piping(abs(s)-.003,.00067)*top;
    float needle=radii*(.6+.4*twill(height*1963.))+band*(.65+.35*twill(theta*174.));
    float brim=piping(height-.068,.0012);
    float pleat=twill(54.*theta+.8*sin(height*352.))*exp(-69.*abs(height-.109));
    float field=twill(653.*p.y+2.6*sin(41.*theta));
    rise+=.00032*needle+.00027*pleat+.000047*field;
    gloss+=.06*field-.23*brim;
    color*=1.08+.23*grain+.11*field+.22*pleat;
    color+=vec3(.084,.063,.035)*needle+vec3(.025,.018,.011)*brim;
  } else {
    float t=angle-2.36*p.y+.031*sin(p.y*68.+angle*3.);
    float strand=.58*twill(408.*t+sin(19.*angle))+.42*twill(811.*t);
    float locks=twill(112.*t);
    gloss=-.16+.057*strand-.056*locks;
    rise=.000092*strand+.000148*locks;
    color*=1.+.14*locks+.29*strand;
  }
  return color;
}
`;

export function dress(material, kind) {
  material.onBeforeCompile = (shader) => {
    shader.uniforms.tailoring = { value: kind };
    shader.vertexShader = 'attribute vec3 clothRest; varying vec3 pattern;\n' + shader.vertexShader.replace(
      '#include <begin_vertex>', '#include <begin_vertex>\npattern=clothRest;'
    );
    shader.fragmentShader = relief + mill + wardrobe + shader.fragmentShader
      .replace('#include <color_fragment>', `#include <color_fragment>
        float reliefMM,gloss;
        diffuseColor.rgb=clothFinish(diffuseColor.rgb,reliefMM,gloss);`)
      .replace('#include <roughnessmap_fragment>', `#include <roughnessmap_fragment>
        roughnessFactor=clamp(roughnessFactor+gloss,.43,.97);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        normal=surfaceHeight(normal,-vViewPosition,reliefMM);`);
  };
  material.customProgramCacheKey = () => 'cast-cloth';
}

export function finishKit(kit) {
  const fabrics = new Map();
  for (const [name, kind] of [['GaryCap', 1], ['CountingCap', 1], ['CombedHair', 2], ['LooseTie', 2]]) {
    kit.getObjectByName(name).traverse(mesh => {
      if (!mesh.isMesh || mesh.material.name !== 'Soft') return;
      if (!fabrics.has(kind)) {
        const material = mesh.material.clone();
        dress(material, kind);
        fabrics.set(kind, material);
      }
      mesh.material = fabrics.get(kind);
      mesh.geometry.setAttribute('clothRest', mesh.geometry.attributes.position);
    });
  }
}
