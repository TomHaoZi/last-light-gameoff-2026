import { Box3, Group, InstancedMesh, Matrix4, Quaternion, Vector3 } from 'three';
import { GLTFLoader } from './vendor/loaders/GLTFLoader.js';
import { trackBoilerBatch } from './dressing-visibility.js';

const url = new URL('./assets/env/architecture-rc27.glb',import.meta.url).href;
const junctionUrl = new URL('./assets/env/junctions-rc29.glb',import.meta.url).href;
const utilityUrl = new URL('./assets/env/utilities-rc30.glb',import.meta.url).href;
const detailUrl = new URL('./assets/env/detail-rc31.glb',import.meta.url).href;
const fitUrl = new URL('./assets/env/fit-rc32.glb',import.meta.url).href;
const loader = new GLTFLoader();
const up = new Vector3(0,1,0);
const boilerCellSize = 6;
const spreadBoilerFamilies = new Set(['PipeSaddle', 'SupplyUnion', 'BoilerLouvre', 'PhaseDeckNight']);

function groupedCells(points,cellSize=boilerCellSize) {
  const cells = new Map();
  for (const point of points) {
    const x = Math.floor(point[0] / cellSize);
    const z = Math.floor(point[2] / cellSize);
    const key = x + '/' + z;
    if (!cells.has(key)) cells.set(key, {points: [], instances: [], bounds: new Box3()});
    cells.get(key).points.push(point);
  }
  return [...cells.values()];
}

// Each stage owns its resources so rapid restart/transition cannot dispose
// materials still being drawn by a different stage.
const boilerUnionUrl = new URL('./assets/env/boiler-bleed-manifold.glb',import.meta.url).href;
const officeBureauUrl = new URL('./assets/env/office-postal-bureau.glb',import.meta.url).href;
const filmVaultUrl = new URL('./assets/env/crimson-film-vault.glb',import.meta.url).href;
const weatherPortUrl = new URL('./assets/env/roof-weather-port.glb',import.meta.url).href;
const intakeUrl = new URL('./assets/env/annex-intake-furniture.glb',import.meta.url).href;

// Do not mount a second model on top of an old fitting. Route each plan to one
// source; its own placeholder is hidden only once that source produced meshes.
async function mountWithReplacement(visual, plans, oldFile, key, file, replacement, legacy = true) {
  if (!plans?.has(key)) return mountKit(visual, plans, oldFile);
  const stage = visual.stage;
  const original = plans.get(key), retained = new Map(plans);
  retained.delete(key);
  const [base, fitted] = await Promise.all([
    mountKit(visual, retained, oldFile), mountKit(visual, new Map([[key, replacement ?? original]]), file)
  ]);
  // Preserve the previous modeled asset on partial/offline installations.
  if (legacy && !fitted[key] && visual.stage === stage)
    Object.assign(fitted, await mountKit(visual, new Map([[key, original]]), oldFile));
  return Object.assign(base, fitted);
}
export const mountArchitecture = visual => mountWithReplacement(visual,visual.architecture,url,'SupplyUnion',boilerUnionUrl);
export const mountJunctions = visual => mountKit(visual,visual.junctions,junctionUrl);
export const mountUtilities = visual => mountKit(visual,visual.utilities,utilityUrl);
export const mountDetail = visual => mountWithReplacement(visual,visual.detail,detailUrl,'RoofInspectionCover',weatherPortUrl);
export const mountFit = visual => mountKit(visual,visual.fit,fitUrl);
const thresholdUrl = new URL('./assets/env/threshold-detail-rc46.glb',import.meta.url).href;
const portalUrl = new URL('./assets/env/facility-portal-casings.glb',import.meta.url).href;
function extractPortalPlans(visual, remaining) {
  const result = new Map();
  for (const d of visual.decoded.doorways) {
    // Match the physical partition envelope, not the moving leaf. Unknown
    // spans keep their own complete collision-matched preview assembly.
    if (!d.aperture || d.span !== .72) continue;
    const family = d.wallSpan === 1.2 ? 'RegistryPortal' : d.wallSpan === 1.8 ? 'TransferPortal' : null;
    const key = 'SceneDoor-' + d.id, original = remaining.get(key);
    if (!family || !original?.points.length) continue;
    if (!result.has(family)) result.set(family, {points: [], fallbacks: [], phase: 'neutral'});
    const plan = result.get(family);
    plan.points.push(...original.points);
    plan.fallbacks.push(original.fallback);
    remaining.delete(key);
  }
  return result;
}
export const mountAnnexPortals = visual => mountKit(visual,extractPortalPlans(visual,new Map(visual.thresholdDetail)),portalUrl);
export async function mountThresholdDetail(visual) {
  const remaining = new Map(visual.thresholdDetail);
  const portals = extractPortalPlans(visual,remaining);
  const room = remaining.get('FurnishedDoorRoom');
  // Merged archive rooms can leave an old corner anchor in open circulation.
  // Only occupy fitted wall-side bays; never turn a passage into a storage bay.
  const fitted = room && {...room, sourceName: visual.crimson ? 'SealedFilmVault' : 'FurnishedDoorRoom',
    points: room.points.filter(([x,,z,yaw]) => visual.decoded.at(x+.40*Math.sin(yaw),z+.40*Math.cos(yaw))?.kind === '#')};
  const [detail, frames] = await Promise.all([
    mountWithReplacement(visual,remaining,thresholdUrl,'FurnishedDoorRoom',visual.crimson ? filmVaultUrl : officeBureauUrl,fitted,false),
    mountKit(visual,portals,portalUrl)
  ]);
  return Object.assign(detail,frames);
}
const signMountUrl = new URL('./assets/env/sign-mount-rc33.glb',import.meta.url).href;
export const mountSignTrays = visual => mountKit(visual,visual.signMounts,signMountUrl);
const roofCornerUrl = new URL('./assets/env/roof-corners-rc34.glb',import.meta.url).href;
export const mountRoofCorners = visual => mountKit(visual,visual.roofCorners,roofCornerUrl);
const roofSpliceUrl = new URL('./assets/env/roof-splices-rc35.glb',import.meta.url).href;
export const mountRoofSplices = visual => mountKit(visual,visual.roofSplices,roofSpliceUrl);
const cityGroundUrl = new URL('./assets/env/city-ground-rc35.glb',import.meta.url).href;
export async function mountCityGround(visual) {
  const {stage,cityGround,cityGroundFallback}=visual;
  if(!cityGround.size)return {};
  const report=await mountKit(visual,cityGround,cityGroundUrl);
  if(visual.stage!==stage)return report;
  if(Object.keys(report).length!==cityGround.size) {
    // The blank grade remains airtight if the remote kit is missing a family.
    for(const [name,plan] of cityGround) {
      const partial=stage.getObjectByName('Architecture: '+name);
      if(partial) partial.visible=false;
      plan.fallback.visible=true;
    }
    return report;
  }
  cityGroundFallback.visible=false;
  visual.cityLamp=null;
  stage.getObjectByName('Architecture: CityStreetLight')?.traverse(o=>{
    if(o.isMesh&&o.material.name==='City lamp amber diffuser')visual.cityLamp=o.material;
  });
  return report;
}

async function mountKit(visual,architecture,file) {
  const { stage } = visual;
  if (!architecture?.size) return {};
  try {
    const { scene } = await loader.loadAsync(file);
    scene.updateMatrixWorld(true);
    const keepGeometry = new Set(), keepMaterial = new Set();
    const position = new Vector3(), size = new Vector3(), rotate = new Quaternion();
    const place = new Matrix4(), transformed = new Matrix4();
    const report = {};
    if (stage === visual.stage) for (const [name,{points,fallback,fallbacks,phase,sourceName=name,parent}] of architecture) {
      const source = scene.getObjectByName(sourceName);
      if (!source) continue;
      if (!points.length) {
        if (fallback) fallback.visible = false;
        continue;
      }
      const group = new Group();
      group.name = 'Architecture: ' + name;
      const split = visual.theme === 0 && spreadBoilerFamilies.has(name);
      const partition = points.length>16 && ['WingPanelBay','WingBusway','WingReturnGrille','RegistryPortal','RoofInspectionCover'].includes(name);
      const cells = split ? groupedCells(points) : partition ? groupedCells(points,12) : [{points}];
      let partIndex = 0;
      source.traverse(part => {
        if (!part.isMesh) return;
        keepGeometry.add(part.geometry);
        keepMaterial.add(part.material);
        const distant = name.startsWith('FarCity') || name.startsWith('City');
        if (distant) part.material.fog = false;
        for (const cell of cells) {
          const mesh = new InstancedMesh(part.geometry,part.material,cell.points.length);
          mesh.userData.architecturePart = partIndex;
          mesh.receiveShadow = !distant;
          for (const [i,[x,y,z,yaw,sx=1,sy=1,sz=1]] of cell.points.entries()) {
            place.compose(position.set(x,y,z),rotate.setFromAxisAngle(up,yaw),size.set(sx,sy,sz));
            mesh.setMatrixAt(i,transformed.multiplyMatrices(place,part.matrixWorld));
          }
          mesh.computeBoundingSphere();
          group.add(mesh);
          if (split) {
            mesh.computeBoundingBox();
            cell.bounds.union(mesh.boundingBox);
            cell.instances.push(mesh);
          }
        }
        partIndex++;
      });
      if (!group.children.length) continue;
      (parent ?? (phase === 'neutral' ? stage : visual.groups[phase])).add(group);
      if (split) for (const {bounds: {min, max}, instances} of cells) {
        trackBoilerBatch(visual, instances, {
          minX: min.x, minY: min.y, minZ: min.z, maxX: max.x, maxY: max.y, maxZ: max.z,
          corners: [[min.x,min.z],[min.x,max.z],[max.x,min.z],[max.x,max.z]]
        });
      }
      if (fallback) fallback.visible = false;
      for (const original of fallbacks ?? []) original.visible = false;
      report[name] = points.length;
    }
    const discardGeometry = new Set(), discardMaterial = new Set();
    scene.traverse(part => {
      if (!part.isMesh) return;
      if (!keepGeometry.has(part.geometry)) discardGeometry.add(part.geometry);
      if (!keepMaterial.has(part.material)) discardMaterial.add(part.material);
    });
    for (const item of [...discardGeometry,...discardMaterial]) item.dispose();
    if (stage === visual.stage && Object.keys(report).length) visual.renderer.shadowMap.needsUpdate = true;
    return report;
  } catch (error) {
    console.warn('Architecture kit unavailable:',error);
    return {};
  }
}

let annexJunctions, annexUtilities, annexDetail, annexFit, intakeFurniture;
export function preloadIntakeFurniture() {
  return intakeFurniture ??= annexFamily(intakeUrl,{slingcart:'AnnexSlingCart',aidstand:'AnnexAidStand'}).catch(error=>{
    intakeFurniture=null; console.warn('Annex intake furniture unavailable:',error); return new Map();
  });
}
export function preloadAnnexFit() {
  return annexFit ??= annexFamily(fitUrl,{carpetbound:'AnnexCarpetBoundEdge',recessbar:'AnnexRecessBar'}).catch(error=>{
    annexFit=null; console.warn('Annex fit kit unavailable:',error); return new Map();
  });
}
export function preloadAnnexDetail() {
  return annexDetail ??= annexFamily(detailUrl,{paneljoint:'AnnexPanelJoint',bridgecorner:'AnnexBridgeCorner'}).catch(error=>{
    annexDetail=null; console.warn('Annex detail kit unavailable:',error); return new Map();
  });
}
export function preloadAnnexJunctions() {
  return annexJunctions ??= annexFamily(junctionUrl,{cove:'AnnexBase',crown:'AnnexCrown',
    doorframe:'AnnexFireCasing',doorsill:'AnnexDoorSill'}).catch(error=>{
    annexJunctions=null; console.warn('Annex junction kit unavailable:',error); return new Map();
  });
}

export function preloadAnnexUtilities() {
  return annexUtilities ??= annexFamily(utilityUrl,{dangerlip:'AnnexNosing',floorbar:'AnnexCarpetBar'}).catch(error=>{
    annexUtilities=null; console.warn('Annex utility kit unavailable:',error); return new Map();
  });
}

function annexFamily(file,names) {
  return loader.loadAsync(file).then(({scene}) => {
    scene.updateMatrixWorld(true);
    const use = new Set(), all = new Set(), geometry = new Set();
    const kits = new Map();
    for (const [name,sourceName] of Object.entries(names)) {
      const list = [];
      scene.getObjectByName(sourceName)?.traverse(part => {
        if (!part.isMesh) return;
        use.add(part.material);
        list.push({geometry:part.geometry.clone().applyMatrix4(part.matrixWorld),material:part.material});
      });
      if (list.length) kits.set(name,list);
    }
    scene.traverse(part => { if (part.isMesh) { all.add(part.material); geometry.add(part.geometry); } });
    for (const m of all) if (!use.has(m)) m.dispose();
    for (const g of geometry) g.dispose();
    return kits;
  });
}

let annex;
export function preloadAnnexPitLining() {
  return annex ??= loader.loadAsync(url).then(({scene}) => {
    scene.updateMatrixWorld(true);
    const parts = [];
    const lining = scene.getObjectByName('AnnexPitLining');
    const materials = new Set();
    lining?.traverse(part => {
      if (!part.isMesh) return;
      const geometry = part.geometry.clone().applyMatrix4(part.matrixWorld);
      geometry.name = 'Precast annex pit lining';
      materials.add(part.material);
      parts.push({geometry,material:part.material});
    });
    const waste = new Set();
    scene.traverse(part => {
      if (!part.isMesh) return;
      waste.add(part.geometry);
      if (!materials.has(part.material)) waste.add(part.material);
    });
    for (const item of waste) item.dispose();
    return parts;
  }).catch(error => { annex = null; console.warn('Annex pit detail unavailable:',error); return []; });
}
