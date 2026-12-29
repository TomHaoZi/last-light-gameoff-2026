import {GLTFLoader} from './vendor/loaders/GLTFLoader.js';

// One glTF fetch for all five stops. Stage disposal owns its copies, never the source.
const url = new URL('./assets/env/passenger-lift-workshop.glb', import.meta.url);
let pending;
export function liftWorkshop() {
  return pending ??= new GLTFLoader().loadAsync(url.href).then(({scene}) => {
    const parts = {};
    for (const key of ['CabBody','CabLeaf','LandingFrame','LandingLeaf','ButtonCap','RoofHouse']) {
      const root = scene.getObjectByName(key);
      if (!root || !root.getObjectByProperty('isMesh',true)) throw Error(`Missing lift assembly ${key}`);
      parts[key] = root;
    }
    return parts;
  }).catch(error => { pending = null; throw error; });
}

function install(source, parent, mirror = false, stageOwned = false) {
  const copy = source.clone(true);
  if (mirror) copy.scale.x *= -1;
  copy.traverse(o => {
    if (!o.isMesh) return;
    o.receiveShadow = true;
    if (stageOwned) { o.geometry = o.geometry.clone(); o.material = o.material.clone(); }
  });
  parent.add(copy);
  return copy;
}

export async function dressCab(cab, bodyFallback) {
  const {CabBody, CabLeaf, ButtonCap} = await liftWorkshop();
  const cap = ButtonCap.getObjectByProperty('isMesh',true);
  // Both shells span ±9 mm on X about the same origin. Exchange geometry
  // only: a late load must not reset travel or detach the printed faces.
  for (const {mesh} of cab.floorButtons) {
    const fallback = mesh.geometry;
    mesh.geometry = cap.geometry;
    fallback.dispose();
  }
  install(CabBody, cab.group);
  for (const [leaf, mirror] of [[cab.doorLeft,false],[cab.doorRight,true]]) {
    for (const fallback of leaf.children) fallback.visible=false;
    install(CabLeaf,leaf,mirror);
  }
  bodyFallback.visible=false;
  cab.group.userData.authoredCab=true;
}

export async function dressLanding(frame,left,right,house,isCurrent) {
  const {LandingFrame,LandingLeaf,RoofHouse}=await liftWorkshop();
  if (!isCurrent()) return;
  // Only exchange the metalwork. The sign, roof headhouse, light and the two independent
  // sliding parents stay live and are owned by the same portal and phase as before.
  for (const [part,parent,mirror] of [[LandingFrame,frame,false],[LandingLeaf,left,false],[LandingLeaf,right,true]]) {
    for (const fallback of parent.children) fallback.visible=false;
    install(part,parent,mirror,true);
  }
  if (house) { for (const fallback of house.children) fallback.visible=false; install(RoofHouse,house,false,true); }
  frame.userData.authoredLanding=true;
}
