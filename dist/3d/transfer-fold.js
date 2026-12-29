// One score in *distance*, not elapsed time. Classic uses the same six beats.
// Positive heading points right from the initial -Z. Straight sections retain
// their new heading; they do not snap back to the original hallway.
const rad=Math.PI/180;
export const FOLDS=Object.freeze([
  [.108,-54,24], [.283,-45,33], [.424,99,46],
  [.603,78,53], [.756,-78,43], [.894,-86,60]
].map(([centre,degrees,tilt],index)=>Object.freeze({centre,index,angle:degrees*rad,tilt:tilt*rad,side:Math.sign(degrees)})));
const half=.052;
// Store accumulated angles, even across straight sections. Otherwise the
// texture would unwind 360 degrees in one sample at the end of a bend.
const spins=[0,0,-1,1,0,-1];
export function foldAt(progress){
  let heading=0,spin=0;
  for(const {centre,index,angle,tilt,side} of FOLDS){
    // Spread a full twist over 43 m so the next few metres stay readable.
    const roll=spins[index]*Math.PI*2,u=(progress-centre)/(roll ? .065 : half);
    if(u>=1){heading+=angle;spin+=roll;continue;}
    if(u<=-1)break;
    const t=(u+1)*.5,ease=t*t*(3-2*t);
    heading+=angle*ease;
    const warp=(1-u*u)**2,rotation=roll*ease;
    const bank=spin+rotation-side*tilt*warp*(roll ? .16 : index===4 ? -1 : 1);
    return {warp,side,index,heading,bank,rotation,roll};
  }
  return {warp:0,side:0,index:-1,heading,bank:spin,rotation:0,roll:0};
}

// The runner's height is signed distance from the local deck, not world Y.
// Gravity is transported with the cross-section even in midair. Its world
// vector also drives flecks that fall across the lens when upside down.
export function deckGravity({heading,bank},strength=18){
  const s=Math.sin(bank),c=Math.cos(bank);
  return {x:strength*s*Math.cos(heading),y:-strength*c,z:strength*s*Math.sin(heading),normal:-strength};
}

// Sample an arc-length centreline. This is also the data uploaded for world
// vertices. Four channels: horizontal position X/Z, heading and crossfall.
export function makeSpine(length){
  const step=.25, pad=16, count=Math.ceil((length+2*pad)/step)+1;
  const data=new Float32Array(count*4);
  let x=0,z=pad;
  for(let i=0;i<count;i++){
    const d=i*step-pad;
    if(i){
      const a=foldAt((d-step*.5)/length).heading;
      x+=Math.sin(a)*step; z-=Math.cos(a)*step;
    }
    const {heading,bank}=foldAt(d/length);
    data.set([x,z,heading,bank],i*4);
  }
  function sample(d,out={}){
    const p=Math.max(0,Math.min(count-1,(d+pad)/step)),i=Math.min(count-2,Math.floor(p)),t=p-i;
    const mix=k=>data[4*i+k]*(1-t)+data[4*i+4+k]*t;
    out.x=mix(0);out.z=mix(1);out.heading=mix(2);out.bank=mix(3);return out;
  }
  return {step,pad,count,data,sample};
}

// A small outward carry per radian, not per frame. Walking backwards retraces
// it. No crosswind while standing still, no forced mouse or touch rotation.
export function cornerCarry(from,to,length){
  return .45*(foldAt(from/length).heading-foldAt(to/length).heading);
}
