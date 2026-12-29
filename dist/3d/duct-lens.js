import * as T from 'three';

// Use the existing full-resolution multisampled camera negative. No second
// colour buffer and no reduction to the player's selected pixel count.
export function ductLens() {
  const material=new T.ShaderMaterial({
    uniforms:{
      colour:{value:null},depth:{value:null},px:{value:new T.Vector2()},
      clock:{value:0},danger:{value:0},dusk:{value:0},mercy:{value:0},rush:{value:0}
    },
    depthTest:false,depthWrite:false,
    vertexShader:`
      varying vec2 coord;
      void main(){coord=uv;gl_Position=vec4(position.xy,0.,1.);}
    `,
    fragmentShader:`
      varying vec2 coord;
      uniform sampler2D colour,depth;
      uniform vec2 px;
      uniform float clock,danger,dusk,mercy,rush;
      float zAt(vec2 p){return 2.34/(52.-51.955*texture2D(depth,p).r);}
      float hash(vec2 frag){return fract(52.982*fract(dot(frag,vec2(.06711056,.00583715))));}
      // Compare opposite half-spaces to reject slopes. Thin rails only
      // occlude their immediate surroundings, never a distant wall.
      float contact(vec2 uv,float z) {
        vec2 stepP=vec2(px.x/px.y,1.)*clamp(.079/z,.001,.031);
        float oc=0.;
        vec2 spoke=vec2(.94,.35);
        for(int k=0;k<5;k++){
          vec2 q=stepP*spoke*(.37+.29*float(k));
          vec2 gap=z-vec2(zAt(uv+q),zAt(uv-q));
          vec2 w=smoothstep(vec2(.007),vec2(.13),gap)*(1.-smoothstep(vec2(.43),vec2(1.18),gap));
          oc+=max(0.,w.x+w.y-.6*smoothstep(.01,.19,-min(gap.x,gap.y)));
          spoke=mat2(.344,.939,-.939,.344)*spoke;
        }
        return max(.33,1.-.133*oc);
      }
      vec3 glare(vec2 uv) {
        vec3 br=texture2D(colour,uv).rgb;
        return max(br-.72,vec3(0.));
      }
      void main(){
        vec2 center=coord-.5;
        float r=dot(center,center);
        vec2 uv=coord+center*(r-.46)*.012;
        float z=zAt(uv);
        vec3 col=texture2D(colour,uv).rgb;
        vec2 span=vec2(px.x/px.y,1.)*.0043;
        vec3 bloom=(glare(uv+vec2(span.x,0.))+glare(uv-vec2(span.x,0.))
                   +glare(uv+vec2(0.,span.y))+glare(uv-vec2(0.,span.y)))*.0625;
        float fade=1.-smoothstep(.039,.47,r);
        col*=contact(uv,z);
        col+=bloom;
        // A slightly underexposed shoulder and a cyan, silver-retaining toe.
        col=col*vec3(.68,.746,.73);
        col=mix(col,vec3(dot(col,vec3(.28,.62,.1))),.12);
        col=pow(max(col,vec3(.00002)),vec3(1.115,1.037,1.048));
        col*=.29+.71*fade;
        col+=vec3(.0037,.008,.0089)*(1.-smoothstep(.07,.43,col.g))*.56;
        col+=vec3(.042,.003,.001)*(danger*danger+2.7*rush)*(1.-fade);
        gl_FragColor=vec4(col,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
        float silver=hash(gl_FragCoord.xy+floor(clock*18.)*(1.-mercy))-.5;
        gl_FragColor.rgb+=silver*.016;
      }
    `
  });
  const quad=new T.Mesh(new T.PlaneGeometry(2,2),material);
  const screen=new T.Scene();screen.add(quad);
  const camera=new T.OrthographicCamera(-1,1,1,-1,0,1);
  return {
    compile(renderer) { return renderer.compile(screen,camera); },
    expose(visual,d,reduce) {
      const {renderer,frameTarget:target}=visual;
      const u=material.uniforms;
      u.colour.value=target.texture;u.depth.value=target.depthTexture;
      u.px.value.set(1/target.width,1/target.height);
      u.clock.value=d.time;u.danger.value=d.pressure;u.mercy.value=Number(Boolean(reduce));
      u.rush.value=Number(d.mode==='capture');
      renderer.setRenderTarget(null);
      renderer.render(screen,camera);
    },
    dispose(){quad.geometry.dispose();material.dispose();}
  };
}
