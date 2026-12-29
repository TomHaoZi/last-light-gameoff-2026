import * as THREE from 'three';
import {mergeGeometries} from './vendor/utils/BufferGeometryUtils.js';

const stockByLevel=new WeakMap();
const tilt=.61;

// Three paper labels and one white quadrant for the moulded, vertex-tinted parts.
function tapeStock(v){
  const m=v.materials;
  if(stockByLevel.has(m))return stockByLevel.get(m);
  const canvas=document.createElement('canvas');
  canvas.width=canvas.height=512;
  const c=canvas.getContext('2d');
  c.fillStyle='#fff';c.fillRect(0,0,512,512);
  for(const [i,id] of ['01','02','03'].entries()){
    c.save();c.translate((i%2)*256,Math.floor(i/2)*256);
    c.fillStyle='#f3e3bf';c.fillRect(0,0,256,256);
    c.fillStyle='#9b3025';c.fillRect(0,0,256,48);
    c.textAlign='center';c.fillStyle='#fff0cc';c.font='bold 32px monospace';
    c.fillText('VHS   SP',128,39);
    c.fillStyle='#161b1b';c.font='900 180px sans-serif';
    c.fillText(id,128,190,220);
    c.fillRect(20,201,216,4);c.font='bold 36px monospace';c.fillText('17:59',128,241);
    c.restore();
  }
  const map=new THREE.CanvasTexture(canvas);
  map.colorSpace=THREE.SRGBColorSpace;map.anisotropy=4;
  v.localTextures.push(map);
  m.tapeShell=new THREE.MeshStandardMaterial({map,vertexColors:true,roughness:.62});
  const stock=new Map();stockByLevel.set(m,stock);return stock;
}

// Millimetres from the lower back edge. Bake the pitch before the bench helper
// applies wall yaw, keeping the case, reels and print in one static batch.
function cassette(number){
  const parts=[],black='#15191c',graphite='#303639',rim='#626865',ivory='#e4dac1';
  function add(geo,color,x,y,z,label=false){
    const uv=geo.attributes.uv,tint=new THREE.Color(color);
    const colors=new THREE.BufferAttribute(new Float32Array(uv.count*3),3);
    const i=Number(number)-1;
    for(let j=0;j<uv.count;j++){
      colors.setXYZ(j,tint.r,tint.g,tint.b);
      if(label)uv.setXY(j,((i%2)*256+5+246*uv.getX(j))/512,
        1-(Math.floor(i/2)*256+5+246*(1-uv.getY(j)))/512);
      else uv.setXY(j,.75,.25);
    }
    geo.setAttribute('color',colors);parts.push(geo.translate(x,y,z));
  }
  const block=(color,x,y,z,w,h,t)=>add(new THREE.BoxGeometry(w,h,t),color,x,y,z);
  const wheel=(color,x,y,z,r,t,segments=32)=>add(
    new THREE.CylinderGeometry(r,r,t,segments).rotateX(Math.PI/2),color,x,y,z);
  block(black,0,52,7,188,104,14);
  block(graphite,0,10,19,188,20,10);
  block(graphite,0,80,19,188,8,10);
  block(graphite,0,48,19,68,56,10);
  block(black,0,94,19,188,20,10);
  block(rim,0,86,24.5,182,1,1);
  block('#da3929',70,6,25,18,8,2);
  for(const side of [-1,1]){
    const x=side*60;
    block(graphite,side*90,48,19,8,56,10);
    // Recessed windows: the wound tape sits below the cream toothed hubs.
    block('#485c60',x,48,14.5,52,56,1);
    wheel(rim,x,48,16,25,2);
    wheel('#201917',x,48,18,side<0?23:18,2);
    wheel(ivory,x,48,20,12,4);
    wheel(black,x,48,22.5,7,1,12);
    for(let k=0;k<6;k++){
      const a=k*Math.PI/3;
      wheel(ivory,x+7*Math.cos(a),48+7*Math.sin(a),23,1.7,1,6);
    }
    for(const y of [10,94]){
      wheel(black,side*86,y,24.5,4,1,12);
      wheel(rim,side*86,y,25.5,2.7,1,12);
      block(black,side*86,y,26.4,4,.9,.8);
    }
    for(let j=0;j<8;j++)block(graphite,side*(43+j*4),95,24.5,2,10,1);
  }
  block(black,0,48,24.5,64,62,1);
  add(new THREE.PlaneGeometry(60,58),'#ffffff',0,48,25.6,true);
  return mergeGeometries(parts).rotateX(-tilt);
}

export function placeTape(v,room,number,{box,disc,bar,place}){
  const phone=room.prop==='phone';
  if(!phone&&room.prop!=='reel')return;
  const m=v.materials,stock=tapeStock(v);
  if(!stock.has(number))stock.set(number,cassette(number));
  // The switchboard's right cable gland ends at u=.742. Keep even the
  // smaller display's left corner clear, including the retaining lip.
  const u=phone?.917:.837,s=(phone?.32:.468)/188,top=.876,d=.766;
  const support=78*s*Math.cos(tilt),back=d-78*s*Math.sin(tilt)-4*s;
  for(const side of [-1,1]){
    const x=u+side*58*s;
    bar(m.dark,x,top+support/2,back,12*s,support,8*s);
    disc(m.brass,x,top+2*s,back,16*s,4*s,false);
  }
  const lip=8*s*Math.tan(tilt);
  box(m.brass,u,top+lip/2,d+10*s,144*s,lip,4*s);
  place(stock.get(number),m.tapeShell,u,top,d,s,s,s);
}
