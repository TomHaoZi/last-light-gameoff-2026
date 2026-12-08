// Physical side-room envelope shared by the Annex renderer, player and pursuer.
const plans = new WeakMap();
export function annexDoorways(track) {
  if (plans.has(track)) return plans.get(track);
  const doors=[];
  const near=track.startZ+13,far=track.endZ-3,bays=Math.ceil((near-far)/4.8);
  const clear=z=>track.obstacles.every(part=>{
    const distance=track.startZ-z;
    return distance+2.15<part.at || distance-2.15>part.at+part.length;
  });
  for(let i=0;i<bays;i++) {
    const rawZ=near-(i+.5)*4.8, distance=track.startZ-rawZ;
    if(distance>=track.length*.22)continue;
    for(const side of [-1,1]) {
      const storage=(i+(side<0?4:0))%9===5;
      if(storage||(i+(side+1)*2)%7!==3)continue;
      let z=null;
      for(const shift of [0,1,-1,2,-2,3,-3,4,-4,5,-5]) {
        const candidate=rawZ+shift;
        if(track.startZ-candidate<1||!clear(candidate))continue;
        if(doors.some(d=>d.side===side&&Math.abs(d.z-candidate)<4.1))continue;
        z=candidate;break;
      }
      if(z==null)throw Error('Cannot fit real Annex side room '+i+'/'+side);
      doors.push({id:`annex-side-${i}-${side}`,bay:i,side,x:track.centerX+side*track.width/2,z,
        axis:'ew',span:.72,wallSpan:1.8,aperture:true,finish:'wood',initial:false,reach:1.75,
        swingSign:side,depth:3.2,length:3.6,title:[side<0?'INTAKE SUPPLIES':'STAFF FIRST AID',side<0?'接收用品间':'员工急救间']});
    }
  }
  plans.set(track,doors);
  return doors;
}
export function annexRoomAt(track,x,z,radius=0) {
  return annexDoorways(track).find(room=>{
    const normal=(x-room.x)*room.side;
    return normal>=-radius && normal<=room.depth-radius && Math.abs(z-room.z)<=room.length/2-radius;
  })??null;
}
export function annexWallBlocks(track,x,z,radius) {
  if(Math.abs(x-track.centerX)+radius<=track.width/2)return false;
  return !annexDoorways(track).some(room=>{
    const normal=(x-room.x)*room.side;
    return normal>=-radius-.02 && normal<=room.depth-radius && Math.abs(z-room.z)<=room.length/2-radius;
  });
}
