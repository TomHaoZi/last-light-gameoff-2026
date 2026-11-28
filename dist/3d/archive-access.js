import { TILE } from './levels.js';

export const ARCHIVE_DOORS = Object.freeze([
  {col:9,row:8,id:'east-room',initial:true},
  {col:17,row:12,id:'service-room',initial:false},
]);
export const ARCHIVE_STAIR = Object.freeze({col:9,row:5,step:.14,run:.6,height:.56});

export function createArchiveDoors(active) {
  return active ? ARCHIVE_DOORS.map(({col,row,id,initial}) => ({col,row,id,x:(col+.5)*TILE,z:row*TILE,open:initial,progress:+initial})) : [];
}

const occupy = (door,x,z,r) => Math.abs(x-door.x)<TILE/2+r && Math.abs(z-door.z)<.14+r;
export const archiveGateBlocks = (doors,x,z,r) => doors.some(d=>d.progress < .86 && occupy(d,x,z,r));

export function archiveGateOccludes(doors,a,b,eye=1.66,target=1.32) {
  const dz=b.z-a.z;
  if (Math.abs(dz)<.0001) return false;
  return doors.some(d=>{
    const t=(d.z-a.z)/dz;
    if(t<=.0001||t>=.9999||Math.abs(a.x+(b.x-a.x)*t-d.x)>=TILE/2)return false;
    const h=eye+(target-eye)*t;
    return h>=d.progress*2.52 && h<=2.54;
  });
}
export function advanceArchiveDoors(doors,player,ghosts,dt) {
  for(const door of doors){
    // No trapping or crushing: pause the leaf if an actor steps underneath.
    if(!door.open&&(occupy(door,player.x,player.z,.31)||ghosts.some(g=>g.active&&occupy(door,g.x,g.z,.27))))continue;
    door.progress=Math.max(0,Math.min(1,door.progress+(door.open?1:-1)*dt/.82));
  }
}

export function archiveStairHeight(x,z) {
  const {col,row,step,run,height}=ARCHIVE_STAIR;
  if(Math.floor(x/TILE)!==col)return 0;
  const fromLanding=Math.abs(z-(row+.5)*TILE)-TILE/2;
  if(fromLanding<=0)return height;
  return Math.max(0,Math.ceil(4-fromLanding/run-1e-7))*step;
}
