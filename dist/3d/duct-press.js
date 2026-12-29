// Instanced ironwork. Static bays are culled as a unit, moving parts use
// the same materials without a draw call per bolt or phalanx.
import * as T from 'three';

// A serrated, curved casting. Rings narrow towards the hooked tip. UVs
// run from ferrule to point so streaks and chips stay on the same tooth.
function talon() {
  const g=new T.BufferGeometry(),xyz=[],uv=[],indices=[];
  const steps=10,rings=9;
  for(let j=0;j<=rings;j++){
    const t=j/rings, width=.5*(1-.97*t**1.35);
    for(let i=0;i<=steps;i++){
      const a=2*Math.PI*i/steps;
      const r=width*(1+.077*Math.cos(a*5+.7*t));
      xyz.push(.85*r*Math.cos(a),t-.5,.27*t*t-.083+.84*r*Math.sin(a));
      uv.push(i/steps,t);
      if(i===steps||j===rings)continue;
      const k=j*(steps+1)+i,v=k+steps+1;
      indices.push(k,v,k+1,k+1,v,v+1);
    }
  }
  g.setAttribute('position',new T.Float32BufferAttribute(xyz,3));
  g.setAttribute('uv',new T.Float32BufferAttribute(uv,2));
  g.setIndex(indices);g.computeVertexNormals();
  return g;
}

const shapes={
  talon,
  block:()=>new T.BoxGeometry(1,1,1),
  shaft:()=>new T.CylinderGeometry(.5,.5,1,14,1),
  sleeve:()=>new T.CylinderGeometry(.5,.5,1,28,1),
  point:()=>new T.CylinderGeometry(.05,.5,1,10,1),
  ball:()=>new T.SphereGeometry(.5,18,12),
  pin:()=>new T.SphereGeometry(.5,9,6),
  hoop:()=>new T.TorusGeometry(.48,.022,6,34),
  sheet:()=>new T.PlaneGeometry(1,1),
};
const axis=new T.Vector3(0,1,0), offset=new T.Vector3();
export function hinge(parent,x=0,y=0,z=0) {
  const node=new T.Object3D();
  parent.add(node);node.position.set(x,y,z);
  return node;
}

export function between(node,a,b,width,thick=width) {
  offset.subVectors(b,a);
  node.scale.set(width,Math.max(.001,offset.length()),thick);
  node.position.lerpVectors(a,b,.5);
  node.quaternion.setFromUnitVectors(axis,offset.normalize());
  return node;
}

export class Press {
  constructor(parent,material,live=false) {
    this.parent=parent;
    this.material=material;
    this.group=new T.Group();parent.add(this.group);
    this.live=live;
    this.pieces=new Map();
    this.root=new T.Group();
  }
  // A coating is [paint, atlas id, surface repeat (0 for world projection),
  // emitted luminance (-1 on enamel), specular strength].
  part(parent,kind,coat,x,y,z,w,h,l,rx=0,ry=0,rz=0) {
    const node=hinge(parent,x,y,z);
    node.scale.set(w,h,l);
    if(rx||ry||rz)node.rotation.set(rx,ry,rz);
    let batch=this.pieces.get(kind);
    if(!batch)this.pieces.set(kind,batch={nodes:[],plates:[],colors:[]});
    const [color,id=-1,repeat=1,light=0,spec=.48]=Array.isArray(coat)?coat:[coat];
    batch.nodes.push(node);
    batch.colors.push((color>>16&255)/255,(color>>8&255)/255,(color&255)/255);
    batch.plates.push(id,repeat,light,spec);
    return node;
  }
  build() {
    for(const [kind,batch] of this.pieces) {
      const g=shapes[kind]();
      g.setAttribute('aPlate',new T.InstancedBufferAttribute(new Float32Array(batch.plates),4));
      const mesh=batch.mesh=new T.InstancedMesh(g,this.material,batch.nodes.length);
      mesh.instanceColor=new T.InstancedBufferAttribute(new Float32Array(batch.colors),3);
      if(this.live) {
        mesh.frustumCulled=false;
        mesh.instanceMatrix.setUsage(T.DynamicDrawUsage);
      }
      this.group.add(mesh);
    }
    this.sync();
    if (!this.live) {
      this.root.clear();
      this.pieces.clear();
    }
    return this;
  }
  sync(){
    this.root.updateMatrixWorld(true);
    for(const {nodes,mesh} of this.pieces.values()) {
      const slots=mesh.instanceMatrix;
      for(let i=0;i<nodes.length;i++) nodes[i].matrixWorld.toArray(slots.array,i*16);
      slots.needsUpdate=true;
    }
  }
  dispose(){
    for(const child of this.group.children) {child.geometry.dispose();child.dispose();}
    this.group.removeFromParent();
  }
}
