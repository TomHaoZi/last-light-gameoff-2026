import * as T from 'three';
import {makeSpine} from './transfer-fold.js';

// The simulation uses lane, height, arc length. Embed that chart into the
// bent hall and express it in the player's current tangent frame, so the
// camera, hands, remapped controls and lift keep their own local coordinates.
// Structural batches bend per vertex. Moving objects pivot as a single rigid
// assembly, including the pursuer's skeleton, signage and side-room leaves.
// Split the longest edges of the original GLB panels. A single diagonal
// across a 4.8 m wall would otherwise cut through the inside of a helix.
// Preserve every attribute, seam and face winding, and share the result.
function panelGrid(geometry){
  const attributes=Object.entries(geometry.attributes);
  const values=attributes.map(([_,a])=>{
    const data=[];
    for(let i=0;i<a.count;i++)for(let k=0;k<a.itemSize;k++)data.push(a.getComponent(i,k));
    return data;
  });
  const positions=values[attributes.findIndex(([name])=>name==='position')];
  const indices=[],edges=new Map();
  function midpoint(i,j){
    const key=Math.min(i,j)*10000000+Math.max(i,j);
    if(edges.has(key))return edges.get(key);
    const n=positions.length/3;
    edges.set(key,n);
    for(let k=0;k<attributes.length;k++){
      const size=attributes[k][1].itemSize,a=values[k];
      for(let m=0;m<size;m++)a.push((a[i*size+m]+a[j*size+m])*.5);
    }
    return n;
  }
  function length(i,j){
    return (positions[3*i]-positions[3*j])**2+(positions[3*i+1]-positions[3*j+1])**2+(positions[3*i+2]-positions[3*j+2])**2;
  }
  function face(a,b,c){
    const ab=length(a,b),bc=length(b,c),ca=length(c,a),max=Math.max(ab,bc,ca);
    if(max<=.45**2){indices.push(a,b,c);return;}
    if(max===bc)[a,b,c]=[b,c,a];else if(max===ca)[a,b,c]=[c,a,b];
    const m=midpoint(a,b);face(a,m,c);face(m,b,c);
  }
  const ids=geometry.index?.array??Array.from({length:positions.length/3},(_,i)=>i);
  for(let i=0;i<ids.length;i+=3)face(ids[i],ids[i+1],ids[i+2]);
  const result=new T.BufferGeometry();
  attributes.forEach(([name,a],k)=>result.setAttribute(name,new T.Float32BufferAttribute(values[k],a.itemSize)));
  return result.setIndex(indices);
}

export function transferSpace(track){
  const panels=new Map();
  const spine=makeSpine(track.length);
  const map=new T.DataTexture(spine.data,spine.count,1,T.RGBAFormat,T.FloatType);
  map.needsUpdate=true;
  const local=new T.Matrix4(),section=new T.Matrix4(),roll=new T.Matrix4(),point={};
  const bankScale={value:1},axis=1.56;
  // Follow the deck at the eye. Ease the perspective twist back in beyond
  // the landing zone, identically for meshes, lights and rigid anchors.
  const eye=new T.Vector2(),nearScale=.125,near=5,far=31;
  const vertex=`
    uniform vec2 hallEye;
    uniform mat4 hallLocal;
    uniform highp sampler2D hallPath;
    uniform float hallBank;
    mat4 hallFrame(float z){
      float u=clamp((${(track.startZ+spine.pad).toFixed(3)}-z)/${spine.step},0.,${spine.count-1}.);
      int i=min(int(u),${spine.count-2});
      vec4 s=mix(texelFetch(hallPath,ivec2(i,0),0),texelFetch(hallPath,ivec2(i+1,0),0),u-float(i));
      float fade=smoothstep(${near}.0,${far}.0,abs(z-hallEye.x));
      float angle=hallBank*mix(hallEye.y,s.w,mix(${nearScale},1.,fade));
      float c=cos(s.z),h=sin(s.z),a=cos(angle),b=sin(angle);
      vec3 right=vec3(c*a,b,h*a),up=vec3(-c*b,a,-h*b);
      vec3 origin=vec3(s.x,${axis},s.y)-${track.centerX.toFixed(3)}*right-${axis}*up;
      return hallLocal*mat4(vec4(right,0.),vec4(up,0.),vec4(-h,0.,c,0.),vec4(origin,1.));
    }
  `;
  function compile(shader){
    Object.assign(shader.uniforms,{hallEye:{value:eye},hallPath:{value:map},hallLocal:{value:local},hallBank:bankScale});
    shader.vertexShader=vertex+shader.vertexShader
      .replace('#include <defaultnormal_vertex>',`#include <defaultnormal_vertex>
        mat3 rot=mat3(viewMatrix)*mat3(hallFrame((modelMatrix*instanceMatrix*vec4(position,1.)).z))*transpose(mat3(viewMatrix));
        transformedNormal=rot*transformedNormal;
        #ifdef USE_TANGENT
          transformedTangent=rot*transformedTangent;
        #endif`)
      .replace('#include <project_vertex>',`
        vec4 hallWorld=modelMatrix*instanceMatrix*vec4(transformed,1.);
        hallWorld=hallFrame(hallWorld.z)*vec4(hallWorld.xy,0.,1.);
        vec4 mvPosition=viewMatrix*hallWorld;
        gl_Position=projectionMatrix*mvPosition;`)
      .replace('#include <worldpos_vertex>','vec4 worldPosition=hallWorld;');
  }
  // Never edit cached GLB materials (a subsequent floor may reuse them).
  const variants=new Map(),bound=new WeakSet();
  function bend(source){
    if(!variants.has(source)){
      const copy=source.clone();
      copy.onBeforeCompile=compile;
      copy.customProgramCacheKey=()=> 'annex-spine-1';
      variants.set(source,copy);
    }
    return variants.get(source);
  }
  const depth=new T.MeshDepthMaterial({depthPacking:T.RGBADepthPacking});
  depth.onBeforeCompile=compile;
  depth.customProgramCacheKey=()=> 'annex-spine-depth-1';
  function bind(node){
    if(bound.has(node))return;
    bound.add(node);
    if(/^Records (?:wall|ceiling|cementfloor|concretewall|tiledwall|pitwall|carpet|bridge|cove|crown|pipes|carpetbound) /.test(node.name)){
      const source=node.geometry;
      if(!panels.has(source))panels.set(source,panelGrid(source));
      node.geometry=panels.get(source);
    }
    node.material=Array.isArray(node.material)?node.material.map(bend):bend(node.material);
    node.customDepthMaterial=depth;
    node.frustumCulled=false;
  }
  function frame(z){
    const s=spine.sample(track.startZ-z,point);
    const fade=T.MathUtils.smoothstep(Math.abs(z-eye.x),near,far);
    const angle=T.MathUtils.lerp(eye.y,s.bank,T.MathUtils.lerp(nearScale,1,fade));
    section.makeRotationY(-s.heading).multiply(roll.makeRotationZ(angle*bankScale.value));
    return section.setPosition(s.x,axis,s.z);
  }
  const shift=new T.Matrix4(),saved=[],pool=new WeakMap();
  function place(position){
    const z=position.z;
    position.x-=track.centerX;position.y-=axis;position.z=0;
    return position.applyMatrix4(frame(z)).applyMatrix4(local);
  }
  // The root's original local transform is restored even if a render throws.
  function visit(node){
    if(node.isInstancedMesh){bind(node);return;}
    if(!node.visible || node.isPoints || node.isLight)return;
    if(!node.position.z){for(const child of node.children)visit(child);return;}
    let record=pool.get(node);
    if(!record){record={node,original:new T.Matrix4()};pool.set(node,record);}
    record.auto=node.matrixAutoUpdate;
    if(record.auto)node.updateMatrix();
    record.original.copy(node.matrix);saved.push(record);
    node.matrixAutoUpdate=false;
    const z=node.position.z;
    shift.makeTranslation(-track.centerX,-axis,-z);
    node.matrix.premultiply(shift).premultiply(frame(z)).premultiply(local);
    node.matrixWorldNeedsUpdate=true;
  }
  return {
    update(z,reduced){
      bankScale.value=reduced?0:1;
      eye.set(z,spine.sample(track.startZ-z,point).bank);
      local.copy(frame(z)).invert().premultiply(shift.makeTranslation(track.centerX,axis,z));
    },
    place,
    before(stage){for(const child of stage.children)visit(child);},
    after(){
      for(const {node,original,auto} of saved){
        node.matrix.copy(original);node.matrixAutoUpdate=auto;node.matrixWorldNeedsUpdate=true;
      }
      saved.length=0;
    },
    dispose(){
      map.dispose();depth.dispose();
      for(const m of variants.values())m.dispose();
      for(const g of panels.values())g.dispose();
      variants.clear();panels.clear();
    }
  };
}
