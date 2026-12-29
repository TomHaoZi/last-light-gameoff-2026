// A common foundry atlas. Paint is in the colour channels, packed relief
// (screws, grates, pit marks, embossed seams) is derived at the surface.
import * as THREE from 'three';
export function dice(seed) {
  let n=seed>>>0;
  return ()=>(n=(Math.imul(n,1664525)+1013904223)>>>0)/4294967296;
}

export function* foundryAtlas() {
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=1536;
  const c=canvas.getContext('2d');
  const r=dice(61172);
  const rect=(fill,x,y,w,h)=>{ c.fillStyle=fill;c.fillRect(x,y,w,h); };
  const oval=(fill,x,y,w,h=w,roll=0)=>{
    c.fillStyle=fill;c.beginPath();c.ellipse(x,y,w,h,roll,0,Math.PI*2);c.fill();
  };
  const line=(paint,x,y,u,v,width=2)=>{
    c.strokeStyle=paint;c.lineWidth=width;c.beginPath();c.moveTo(x,y);c.lineTo(u,v);c.stroke();
  };
  const label=(text,y,size,color='#edd9ad',width=435)=>{
    c.textAlign='center';c.fillStyle=color;
    c.font='900 '+size+'px "Arial Narrow", "Helvetica Neue", Arial, sans-serif';
    c.fillText(text,256,y,width);
  };
  function rivet(x,y,large=1) {
    oval('#241e1c',x+2,y+2,large*7);oval('#ad9e82',x,y,large*6);
    oval('#655b51',x+1,y+2,large*5);line('#28292c',x-3,y+1,x+3,y-2);
    line('#f5dcb1',x-4,y-3,x-1,y-5);
  }
  function rust(x,y,w,h) {
    const s=c.createLinearGradient(0,y,0,y+h);
    s.addColorStop(0,'rgba(87,39,18,.81)');s.addColorStop(1,'rgba(151,67,28,0)');
    rect(s,x,y,w,h);
    for (let i=0;i<5;i++) {
      const x0=x+r()*w;
      line(s,x0,y,x0-.2,y+h*(.22+r()),1+r()*4);
    }
  }
  // Mottling follows the steel grain and vertical drainage tracks. One sheet
  // is reused across castings to keep creation and GPU upload bounded.
  const grain=document.createElement('canvas');
  grain.width=grain.height=256;
  const gc=grain.getContext('2d');
  for (let s=8;s<=256;s*=2) {
    const im=gc.createImageData(s,s);
    for(let i=0;i<im.data.length;i+=4) {
      const v=r()*231+15;
      im.data[i]=v;im.data[i+1]=v*.97;im.data[i+2]=v*.91;im.data[i+3]=255;
    }
    const scratch=document.createElement('canvas');scratch.width=s;scratch.height=s;
    scratch.getContext('2d').putImageData(im,0,0);
    gc.globalAlpha=s===8?1:(s>64?.47:.33);
    gc.drawImage(scratch,0,0,256,256);
    yield;
  }
  function scuff(k) {
    c.save(); c.globalCompositeOperation='overlay';
    c.globalAlpha=.68*k;c.drawImage(grain,0,0,512,512);
    c.globalAlpha=.34*k;c.drawImage(grain,0,0,512,1458);
    c.restore();
    for (let i=0;i<130;i++) {
      const x=r()*512,y=r()*512, w=r()*9;
      line(i%2?'#c5d6bd39':'#29120752',x,y,x+w,y-w*.4,.5+r());
    }
  }
  function rim() {
    const g=c.createLinearGradient(0,0,0,512);
    for (const [p,col] of [[0,'#0d1415cc'],[.033,'#15161812'],[.91,'#10141700'],[1,'#100d12ad']])g.addColorStop(p,col);
    rect(g,0,0,512,512);
    for (const p of [0,1,2,3]) {
      c.save();c.translate(256,256);c.rotate(p*Math.PI/2);c.translate(-256,-256);
      rect('#1e1b1b',0,0,512,4);rect('#ddd0ac',5,5,502,1.5);
      c.restore();
    }
  }

  for(let id=0;id<16;id++) {
    c.save(); c.translate((id%4)*384,(id>>2)*384);c.scale(.75,.75);
    c.beginPath();c.rect(0,0,512,512);c.clip();
    if(id===0 || id===1) {
      rect(id?'#9f9a82':'#828781',0,0,512,512);
      if(id) {
        rect('#3e6463',0,271,512,241);
        rect('#723b2e',0,256,512,11);rect('#d29b55',0,267,512,3);
        for(let j=0;j<110;j++) {
          const x=r()*512,y=260+r()**3*250;
          oval('#8d826b',x,y,r()*9+2,r()*3+1);
          oval('#563728',x,y+1,r()*4+.5,r()*2+.4);
        }
      }
      for(const x of [16,495]) for (const y of [18,128,254,386,494]) {
        rust(x-7,y,13,18+134*r());rivet(x,y,.83);
      }
      if(!id) {
        line('#303230',0,0,512,512,4);line('#c7c4a7',4,0,516,512);
        line('#303230',0,512,512,0,4);line('#ddd8be',4,512,516,0);
      } else {
        rect('#35413cca',0,472,512,40);
        for(let i=0;i<28;i++)rust(r()*512,5,r()*27,150*r());
        for(let i=0;i<23;i++)rust(r()*512,270,r()*25,125*r());
      }
      scuff(.95);rim();
    } else if(id===2) {
      rect('#303435',0,0,512,512);
      for(let x=9;x<505;x+=16){
        rect('#9c937b',x,0,6,512);
        rect('#dae2d7',x+1,0,1.3,512);
        rect('#141a1c',x+6,0,6,512);
      }
      for(let y=0;y<512;y+=52) {
        rect('#1a1b1d9a',0,y+2,512,11);
        rect('#655f51',0,y,512,7);rect('#ccc9ad',0,y,512,1.5);
      }
      for (const x of [0,476]) {
        rect('#77756a',x,0,36,512);
        rect('#989376',x+1,0,2,512);
        for(let i=0;i<5;i++)rivet(x+19,18+i*119,.94);
      }
      scuff(.93);rim();
    } else if(id===3) {
      rect('#15171c',0,0,512,512);
      for(let y=0;y<512;y+=32) {
        rect('#615d53',0,y,512,13);rect('#aea282',0,y,512,2);rect('#352e26',0,y+13,512,5);
      }
      for (let x=15;x<=498;x+=160) {
        rect('#10131586',x-2,0,12,512);rect('#8d836a',x,0,3,512);
      }
      scuff(.83);rim();
    } else if (id===4) {
      rect('#e8a142',0,0,512,512);
      for(let x=-600;x<1100;x+=128)line('#211f1d',x,0,x+272,512,51);
      for(let i=0;i<220;i++)oval('#573926',r()*512,r()*512,r()*12,r()*2,r()*.52);
      scuff(.77);
    } else if (id===5) {
      const g=c.createLinearGradient(0,0,512,0);
      for(const [t,v] of [[0,'#585453'],[.13,'#8c8880'],[.5,'#aaa594'],[.78,'#7f807b'],[1,'#585453']])g.addColorStop(t,v);
      rect(g,0,0,512,512);
      for(let i=0;i<48;i++) {
        const x=r()*512,y=r()*512;
        oval('#874b3069',x,y,6+r()*14,r()*13);
        rust(x-5,y,5+r()*13,r()*120);
      }
      for (const x of [11,248,491]) {
        rect('#37291d',x,0,6,512);rect('#bbb095',x+6,0,2,512);
        for(let j=0;j<7;j++)rivet(x+3,19+j*76,.72);
      }
      scuff(.88);
    } else if(id===6) {
      rect('#818277',0,0,512,512);
      for(let y=4;y<512;y+=24)for(let x=8;x<512;x+=24) {
        const a=(x+y)%48?.7:-.7;
        oval('#373732',x+1,y+2,11,3,a); oval('#b5b199',x,y,10,2.25,a);
      }
      for(let i=0;i<20;i++) {
        const x=r()*490,y=r()*490;
        for(let j=0;j<7;j++)oval('#2c211a44',x+r()*30,y+r()*34,r()*41,r()*19);
      }
      scuff(.95);rim();
    } else if(id===7) {
      // Two worn boot soles, including the missing corner of the right heel.
      for(const k of [-1,1]) {
        c.save();c.translate(256+k*88,256+k*122);c.rotate(k*.19);
        for(let i=0;i<38;i++)oval('#bc9a59a9',r()*92-46,r()*228-110,r()*4,r()*5);
        c.beginPath();c.ellipse(0,-42,51,75,0,0,Math.PI*2);c.fillStyle='#e8c98ccc';c.fill();c.clip();
        for(let i=-123;i<22;i+=14) {
          line('#27211b',-52,i,0,i+23,5);line('#27211b',52,i,0,i+23,5);
        }
        c.restore();
        c.save();c.translate(256+k*88,256+k*122);c.rotate(k*.19);
        for(let i=0;i<6;i++)rect('#f3cf88',-37+i,49+i*10,(k>0?66:77)-i*2,7);
        c.restore();
      }
    } else {
      rect('#171e1e',0,0,512,512);
      rect('#a84324',0,0,512,88);
      label('RETURN  AIR',65,59);label('0'+(id-7),361,313);
      rect('#9b8362',45,394,422,5);
      label(['BURNER','STACK','FEED','FILTER','BYPASS','CINDER','RELIEF','EJECT'][id-8],471,62);
      for(const x of [15,495])for(const y of [17,495])rivet(x,y);
      for(let i=0;i<25;i++)rust(r()*512,r()*150,r()*9,r()*123);
      scuff(.55);rim();
    }
    c.restore();
    yield;
  }
  const tex=new THREE.CanvasTexture(canvas);
  tex.anisotropy=4;
  return tex;
}

// The worn soles are the gallery's only cutouts. Drawing them once, with
// soft edges, keeps the full opaque pass eligible for early depth rejection.
export function treadMaterial({uniforms}) {
  return new THREE.ShaderMaterial({
    transparent:true,depthWrite:false,
    uniforms:{sheet:uniforms.sheet,dusk:uniforms.dusk},
    vertexShader:`
      varying vec2 at;
      varying float distanceZ;
      void main(){
        vec4 v=modelViewMatrix*instanceMatrix*vec4(position,1.);
        distanceZ=-v.z;
        at=(vec2(3.,2.)+.008+uv*.984)*.25;
        gl_Position=projectionMatrix*v;
      }
    `,
    fragmentShader:`
      varying vec2 at;
      varying float distanceZ;
      uniform sampler2D sheet;
      uniform float dusk;
      void main(){
        vec4 stain=texture2D(sheet,at);
        vec3 dye=stain.rgb*vec3(1.,.9,.66);
        float opacity=stain.a*(1.-smoothstep(13.,30.,distanceZ));
        gl_FragColor=vec4(dye*dye*(.87-.18*dusk),opacity);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}

// Lights run along the hot-water main every eight metres. Evaluate the
// nearest fittings in the material instead of compiling dozens of point
// lights. Per-instance paint parameters keep the entire gallery batched.
export function foundryMaterial(map) {
  return new THREE.ShaderMaterial({
    uniforms: {
      machines:{value:new THREE.Vector4()},
      sheet:{value:map}, clock:{value:0}, dusk:{value:0}, pressure:{value:0},
      split:{value:new THREE.Vector2(24,-1)}, nextSplit:{value:new THREE.Vector2(74,1)},
      feet:{value:Array.from({length:8},()=>new THREE.Vector3())},
      hunter:{value:new THREE.Vector3()}, flash:{value:0}, lampDir:{value:new THREE.Vector3()},
      strike:{value:0}
    },
    vertexShader: /* glsl */`
      attribute vec4 aPlate;
      varying vec4 finish;
      varying vec3 P, N, paint;
      varying vec2 localUV;
      void main(){
        mat4 frame=modelMatrix*instanceMatrix;
        vec4 wp=frame*vec4(position,1.);
        mat3 m=mat3(frame);
        N=normalize(m*(normal/vec3(dot(m[0],m[0]),dot(m[1],m[1]),dot(m[2],m[2]))));
        P=wp.xyz; paint=instanceColor;finish=aPlate; localUV=uv;
        gl_Position=projectionMatrix*viewMatrix*wp;
      }
    `,
    fragmentShader: /* glsl */`
      uniform sampler2D sheet;
      uniform vec2 split, nextSplit;
      uniform vec4 machines;
      uniform vec3 hunter, lampDir,feet[8];
      uniform float clock, dusk, pressure, flash, strike;
      varying vec4 finish;
      varying vec3 P,N,paint;
      varying vec2 localUV;

      float sat(float x){return clamp(x,0.,1.);}
      float sq(float x){return x*x;}
      float metal(vec3 n, vec3 v, vec3 l,float rough){
        vec3 halfV=normalize(l+v);
        float k=sat(dot(halfV,n));
        float k2=k*k;
        return sq(rough/(1.-k2*(1.-rough)+.001));
      }
      vec3 shine(vec3 delta, vec3 tint, vec3 n, vec3 v, vec3 albedo, float shineAmount, float focus) {
        float dist2=dot(delta,delta);
        vec3 l=delta*inversesqrt(.06+dist2);
        float lambert=.045+.955*sat(dot(n,l));
        return tint*(albedo*lambert+shineAmount*metal(n,v,l,focus))/(2.25+dist2);
      }
      void main(){
        vec3 n=normalize(N);
        vec3 ax=abs(n);
        float id=finish.x;
        float s=-P.z;
        // A stroke along a wall always drains straight down, even when the
        // corridor widens. Unwrap the turned cylinders around their shafts.
        vec2 flatUV=ax.y>.67?vec2(P.x,P.z)*.48:vec2((ax.z>.66?P.x:s)*.27,P.y*.21);
        vec2 uv=finish.y>0.?localUV*finish.y:flatUV;
        if(id>1.5 && id<3.5 && finish.y<.5)uv=vec2(P.x*.5+.5,-P.z*.5);
        vec2 tile=vec2(mod(id,4.),3.-floor(id/4.));
        vec2 at=(tile+.008+fract(uv)*.984)*.25;
        vec2 gx=dFdx(uv)*.246,gy=dFdy(uv)*.246;
        vec4 tex=id<-.5 ? vec4(1.) : textureGrad(sheet,at,gx,gy);
        vec3 V=cameraPosition-P;
        float dist=length(V);V/=max(.0001,dist);
        float aged=tex.g;
        float rough=.069+.12*(1.-aged);
        if(id>=0. && id<6.8) {
          // Screen-space height derivatives for diffuse etching and wet
          // glints, faded into the distance to avoid shimmer on the run.
          vec3 ddx=dFdx(P), ddy=dFdy(P);
          vec3 r1=cross(ddy,n),r2=cross(n,ddx);
          float det=dot(ddx,r1);
          vec3 g=sign(det)*(dFdx(aged)*r1+dFdy(aged)*r2);
          n=normalize(max(abs(det),.00001)*n-g*.0022*(1.-smoothstep(6.,19.,dist)));
        }
        float floorPlane=step(.7,n.y)*(1.-smoothstep(.05,.65,P.y));
        float sheen=finish.w*(.44+.66*aged);
        if(floorPlane>.0){
          float damp=.5+.27*sin(P.x*3.6+.6*s+sin(P.x*5.+s*2.))+.21*sin(P.x*7.1-s*.74);
          sheen+=floorPlane*(.18+.8*smoothstep(.54,.8,damp));
        }
        vec3 albedo=pow(max(vec3(.001),paint*tex.rgb),vec3(1.98));
        vec3 cold=mix(vec3(.44,.73,.78),vec3(.13,.33,.67),dusk);
        vec3 warm=vec3(1.,.445,.13);
        float bay=floor((s+4.)*.125);
        float lateral=mod(bay,2.)*2.-1.;
        float stripe=mod(s+4.,8.)-4.;
        float ageMod=.96+.026*sin(clock*6.+bay*9.)-.12*step(.963,sin(clock*13.7+bay*2.));
        vec3 lightP=vec3(1.52*lateral-P.x,4.01-P.y,stripe);
        float nearDoor=min(abs(s-5.7),abs(s-401.7));
        float amber=1.-smoothstep(20.,27.,abs(mod(s+70.5,94.)-47.));
        vec3 lightTint=mix(cold,vec3(.85,.69,.42),amber*.41*(1.-dusk));
        vec3 rgb=albedo*(vec3(.057,.071,.078)+cold*.088)*(.72+.28*n.y);
        rgb+=shine(lightP,lightTint*(11.3-2.1*dusk)*ageMod*(1.-.69*smoothstep(2.,4.,abs(stripe))),n,V,albedo,sheen,rough);
        vec3 redPipe=vec3(-2.04*lateral-P.x,.59-P.y,stripe-sign(stripe)*3.12);
        rgb+=shine(redPipe,vec3(2.2,.46,.12)*(.89+.11*sin(clock*4.4+bay)),n,V,albedo,sheen,.21);
        vec2 f=abs(s-split.x)<abs(s-nextSplit.x)?split:nextSplit;
        float side=f.y;
        float good=side*P.x;
        vec3 fire=vec3(2.43*side-P.x,2.83-P.y,s-f.x+.4);
        float occlude=mix(1.,smoothstep(-.18,.38,good),smoothstep(-1.,1.,s-f.x));
        rgb+=shine(fire,vec3(1.,.477,.076)*25.*occlude,n,V,albedo,sheen,.135);
        float dark=1.-.75*smoothstep(.3,1.5,-good)*smoothstep(-1.6,1.,s-f.x)*(1.-smoothstep(9.,12.,s-f.x));
        rgb*=dark;
        // Sight tubes and hot cinders throw different light through the
        // handrail. Confine the spill to their own side of the partition.
        if(abs(s-machines.y)<7. || abs(s-machines.w)<7.) {
          bool hot=s>machines.y+7.;
          vec2 port=hot?machines.zw:machines.xy;
          float x=sign(port.x)*P.x;
          float power=smoothstep(.4,1.1,x)*(1.-smoothstep(3.4,6.7,abs(port.y-s)));
          vec3 tint=hot?vec3(11.,2.23,.32)*(.87+.117*sin(clock*6.21)+.046*sin(clock*11.4)):
                        vec3(.61,3.84,4.51);
          rgb+=shine(vec3(port.x-P.x,(hot?1.22:2.05)-P.y,s-port.y),tint*power,n,V,albedo,sheen,.17);
        }
        float flashCos=dot(-V,lampDir);
        float cone=sq(sq(sat((flashCos-.68)/.32)));
        float rim=1.-smoothstep(.003,.022,abs(flashCos-.899));
        vec3 torch=vec3(.87,.91,.76)*((cone*1.69+.054*rim+.018)*(.29+.34*dusk)+flash*.69);
        rgb+=torch*(albedo*(.29+.71*sat(dot(n,V)))+sheen*.066*metal(n,V,V,.28))/(1.+dist*dist*.08);
        float basin=1.-smoothstep(1.8,7.8,nearDoor);
        if(basin>0.)rgb+=shine(vec3(-P.x,3.55-P.y,nearDoor),vec3(1.6,4.,5.9)*basin,n,V,albedo,sheen,.12);
        // Mounting contact below pipework and a widening shadow under
        // Aranea. The eight planted feet also have individual contact pads.
        float ao=(1.-.49*(1.-smoothstep(0.,.4,P.y))*step(n.y,.6));
        vec3 spider=P-hunter;
        float scuff=dot(spider.xz,spider.xz);
        ao*=1.-floorPlane*.92*exp(-scuff*.62)*sat(1.-hunter.y*.19);
        if(floorPlane>.2 && scuff<10.) {
          for(int j=0;j<8;j++){
            vec3 tip=P-feet[j];
            ao*=1.-.96/(1.+dot(tip,tip)*96.);
          }
        }
        rgb*=ao;
        if(finish.z>.0)rgb=albedo*(finish.z*(.98+ageMod*.03));
        // Lacquer on the animal picks up the red alarm and a cool rim
        // from behind. Deliberately separate it from the black bore.
        if(finish.z<-.5) {
          float grazing=pow(sat(1.-dot(n,V)),2.5);
          rgb+=grazing*(cold*.21+warm*(.098+.21*strike));
          rgb+=albedo*(vec3(.199,.083,.044)+cold*.115);
          rgb+=shine(cameraPosition+vec3(-1.1,2.,-.8)-P,vec3(2.5,1.45,.86),n,V,albedo,sheen,.135);
          if(finish.z< -2.5) {
            // A glowing valve aperture behind the glass. The radial comb
            // darkens towards its rim like a scorched insulator.
            vec2 iris=(localUV-vec2(.25,.5))*vec2(6.283185,3.14159);
            float r=length(iris),theta=atan(iris.y,iris.x);
            float spoke=.68+.24*sin(theta*22.+r*4.)+.13*sin(theta*55.-r*4.);
            float fire=spoke*(1.-smoothstep(.24,1.03,r))+.28*exp(-abs(r-.61)*52.);
            rgb*=.56;
            rgb+=vec3(1.67,.18,.016)*fire*(.63+.28*strike+.11*sin(clock*14.));
            rgb+=vec3(.82,.45,.125)*exp(-abs(iris.x)*11.)*(1.-smoothstep(.14,.7,r));
            rgb+=vec3(.57,.73,.77)*exp(-56.*dot(iris+vec2(.36,-.4),iris+vec2(.36,-.4)));
          } else if(finish.z< -1.5) {
            float ridge=sin(localUV.x*94.248+localUV.y*1.4);
            float chip=textureGrad(sheet,vec2(.29,.512)+localUV*.177,gx*.177,gy*.177).g;
            rgb*=mix(vec3(.42,.21,.14),vec3(.95,.98,1.),smoothstep(.09,.74,localUV.y+.57*chip-.28));
            rgb*=.68+chip*.34+.069*ridge;
          }
        }
        float haze=1.-exp(-dist*dist*(.0015+.00049*dusk));
        vec3 mist=mix(vec3(.044,.077,.081),vec3(.013,.035,.065),dusk);
        mist+=vec3(.063,.022,.006)*amber;
        rgb=mix(rgb,mist,haze*(finish.z>0.?.83:1.));
        rgb+=vec3(.093,.013,.006)*pressure*pressure*(1.-sat(flashCos));
        gl_FragColor=vec4(rgb,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }
    `
  });
}
