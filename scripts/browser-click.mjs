import {setTimeout as delay} from 'node:timers/promises';

// A freshly composed menu can still move between measuring a label and
// sending a pointer event. Require a real hit on two consecutive samples.
export async function clickVisible(read,send,selector) {
  const measure=`(()=>{
    const el=document.querySelector(${JSON.stringify(selector)});
    if(!el || el.disabled)return null;
    el.scrollIntoView({block:'nearest',inline:'nearest',behavior:'instant'});
    const r=el.getBoundingClientRect(),x=r.x+r.width/2,y=r.y+r.height/2;
    const hit=document.elementFromPoint(x,y);
    return {x,y,reachable:!!r.width && !!r.height && el.contains(hit),over:hit?.id||hit?.tagName};
  })()`;
  let previous;
  for(let attempt=0;attempt<40;attempt++){
    const next=await read(measure);
    if(next?.reachable && previous?.reachable &&
       Math.hypot(previous.x-next.x,previous.y-next.y)<.25){
      const {x,y}=next;
      await send('Input.dispatchMouseEvent',{type:'mousePressed',x,y,button:'left',buttons:1,clickCount:1});
      await send('Input.dispatchMouseEvent',{type:'mouseReleased',x,y,button:'left',buttons:0,clickCount:1});
      return;
    }
    previous=next;
    await delay(65);
  }
  throw Error('No stable click target '+selector+' '+JSON.stringify(previous));
}
