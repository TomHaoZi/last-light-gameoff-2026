import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// Reuse the collision-sized instances, sectors, materials, instance colors, shadow flags and
// per-phase parentage. No duplicate overlay on a flat face, nor any new floor in a phase gap.
const source=new URL('./assets/env/floor-wall-profiles.glb',import.meta.url);
let prototypeGeometry;
function profiles(){return prototypeGeometry ??= new GLTFLoader().loadAsync(source.href).then(({scene})=>{
  scene.updateMatrixWorld(true);
  const result=new Map();const mats=new Set();
  scene.traverse(o=>{if(o.isMesh){result.set(o.name,o.geometry.applyMatrix4(o.matrixWorld));mats.add(o.material);}});
  for(const m of mats)m.dispose();return result;
}).catch(e=>{prototypeGeometry=null;throw e;});}
export async function mountShellProfiles(visual){
  const stage=visual.stage, holders=[];stage.traverse(o=>{if(o.isInstancedMesh&&o.userData.shellProfile)holders.push(o);});
  if(!holders.length)return {};
  try{
    const library=await profiles();if(stage!==visual.stage)return {};
    const clones=new Map(),counts={};
    for(const batch of holders){const key=batch.userData.shellProfile;if(!library.has(key))throw Error(`Missing shell profile: ${key}`);}
    for(const batch of holders){const key=batch.userData.shellProfile;if(!clones.has(key))clones.set(key,library.get(key).clone());
      batch.geometry=clones.get(key);batch.computeBoundingSphere();counts[key]=(counts[key]??0)+batch.count;}
    stage.userData.shellProfiles=counts;return counts;
  }catch(error){console.warn('Retaining structural fallback',error);return {};}
}
