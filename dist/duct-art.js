// Classic camera: look down the inspection well. One scanline direction
// represents travel, leaving both hands free to choose a duct on touch.
import { DUCT_FORKS, DUCT_PIPES, DUCT_LANE, ductActor, ductWidth, ease } from './3d/duct-run.js';

const ink='#10171a',shadow='#1a2627', steel='#455557', light='#8f9c90',rim='#c4b593',
  copper='#9c5536',rust='#5e3227', brass='#da9750', smoke='#27373a',blackTea='#191812',
  flame='#ffdb82', paper='#fff0bf', cold='#91bfc5';
const PI=Math.PI, round=Math.round, sides=[-1,1];
const b=(c,color,x,y,w,h)=>{c.fillStyle=color;c.fillRect(round(x),round(y),round(w),round(h));};
function line(c,color,x,y,u,v,width=1) {
  let x0=round(x),y0=round(y);
  u=round(u);v=round(v);
  const dx=Math.abs(u-x0),dy=-Math.abs(v-y0),sx=x0<u?1:-1,sy=y0<v?1:-1;
  let err=dx+dy;
  c.fillStyle=color;
  while(true) {
    c.fillRect(x0-(width>>1),y0-(width>>1),width,width);
    if(x0===u && y0===v)break;
    const e=2*err;
    if(e>=dy){err+=dy;x0+=sx;}
    if(e<=dx){err+=dx;y0+=sy;}
  }
}
function oval(c,color,x,y,rx,ry=rx) {
  c.fillStyle=color;
  for(let j=-Math.floor(ry);j<=ry;j++) {
    const w=round(rx*Math.sqrt(Math.max(0,1-j*j/(ry+.3)**2)));
    c.fillRect(round(x)-w,round(y)+j,w*2+1,1);
  }
}
function glow(c,x,y,w,h,color,a) {
  c.save();c.globalCompositeOperation='lighter';
  c.translate(x,y);c.scale(w,h);c.globalAlpha=a;
  const g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(.34,color+'77');g.addColorStop(1,color+'00');
  c.fillStyle=g;c.fillRect(-1,-1,2,2);c.restore();
}
function plate(c,x,y,w,h,base=steel,lit=light,low=shadow) {
  b(c,ink,x,y,w,h);
  b(c,low,x+1,y+1,w-2,h-2);
  b(c,base,x+1,y+1,w-3,h-3);
  b(c,lit,x,y,w-2,1);b(c,lit,x,y+1,1,h-3);
}
function bolt(c,x,y) {
  b(c,ink,x-1,y-1,4,4);b(c,light,x-1,y-1,3,2);b(c,steel,x,y,2,2);
}
function tag(c,text,x,y,size,color) {
  c.font='bold '+size+'px monospace';c.fillStyle=color;c.textAlign='center';c.fillText(text,round(x),round(y));
}
function grille(c,x,y,w,h) {
  plate(c,x,y,w,h,ink);
  for(let j=3;j<h-3;j+=4){
    b(c,steel,x+3,y+j,w-6,2);b(c,light,x+3,y+j,w-6,1);
  }
  b(c,shadow,x+Math.floor(w/2),y+2,2,h-4);
}
function tube(c,x,y,w,h,red=false) {
  const shades=red?[rust,copper,'#c67c49',brass]:[shadow,steel,'#647376',light];
  b(c,ink,x,y,w,h);
  b(c,shades[0],x+1,y,w-3,h);
  b(c,shades[1],x+1,y,w*.68,h);
  b(c,shades[2],x+2,y,w*.33,h);
  b(c,shades[3],x+w*.19,y,w*.09,h);
  for(let j=y+6;j<y+h;j+=43){
    plate(c,x-2,j,w+4,6,shades[1],shades[3]);
    b(c,shades[0],x+1,j+6,w-2,2);b(c,shades[3],x+2,j+1,2,3);
    b(c,'#46201b9d',x+w-4,j+6,2,7);
  }
}
function rotor(c,x,y,r,t,gate=false) {
  oval(c,ink,x+2,y+3,r+2);oval(c,gate?copper:light,x,y,r);
  oval(c,shadow,x-1,y-1,r-2);oval(c,ink,x,y,r-4);
  for(let j=0;j<(gate?5:7);j++){
    const a=t+j*PI*2/(gate?5:7),v=(r-4)*Math.sin(a),u=(r-4)*Math.cos(a);
    line(c,gate?copper:steel,x,y,x+u,y+v,gate?2:4);
    line(c,gate?brass:light,x-1,y-1,x+u-1,y+v-1);
  }
  oval(c,steel,x,y,4);bolt(c,x,y);
  if(!gate)for(let j=-r+5;j<r-3;j+=5){
    const span=round(Math.sqrt((r-3)**2-j*j));
    b(c,'#0c161caa',x-span,y+j,span*2,2);
  }
}
function danger(c,x,y,w) {
  b(c,blackTea,x,y,w,6);
  for(let j=0;j<w-7;j+=10)line(c,brass,x+j+3,y+4,x+j+7,y+1,3);
  b(c,'#ffe4ad96',x,y,w,1);
}

// Baked tile runs avoid reconstructing the workshop for every moving scanline.
function paintStock(make) {
  const tile=make(480,320), c=tile.getContext('2d');
  const seed=i=>Math.abs(Math.sin(511*i+32)*161.3)%1;
  b(c,ink,0,0,480,320);
  for(let row=0;row<8;row++) {
    const y=row*40;
    for(let j=0;j<8;j++){
      const x=80+j*40,p=j+row*7;
      plate(c,x,y,40,40,['#454c47','#404a45','#4e5148'][p%3],'#737971');
      for(let a=0;a<4;a++)for(let h=0;h<5;h++){
        const dx=x+4+h*7,dy=y+6+a*9;
        line(c,'#343c39',dx,dy+3,dx+3,dy);
        line(c,'#5d645c',dx,dy+2,dx+3,dy-1);
      }
      if(p%4===0) {
        const hx=x+9+round(16*seed(p));
        for(let k=0;k<5;k++)oval(c,'#1c1b1755',hx+seed(k+p)*13,y+seed(k-p)*18+7,3+seed(p+k)*7,2+k*.6);
        b(c,'#69727196',hx-2,y+15,7,1);
      }
      bolt(c,x+3,y+3);bolt(c,x+35,y+34);
    }
    plate(c,205,y,70,40,ink,steel);
    for(let z=0;z<10;z++)b(c,smoke,209+z*6,y+2,3,36);
    for(let z=0;z<9;z++){
      b(c,steel,207,y+2+4*z,65,2);b(c,'#646f66',207,y+2+4*z,65,1);
    }
    for(const side of sides){
      const x=240+side*36;
      b(c,ink,x-2,y,5,40);b(c,rim,x-1,y+2,2,37);
      b(c,'#b07c3b',x+5*side,y+5,2,31);
      const tx=side<0?0:399;
      plate(c,tx,y,81,40,smoke,steel);
      grille(c,tx+6,y+5,26,30);grille(c,tx+42,y+5,32,29);
    }
  }
  const wall=make(92,320),w=wall.getContext('2d');
  b(w,ink,0,0,92,320);
  for(let row=0;row<5;row++){
    const y=64*row;
    plate(w,1,y,90,64,row%2?'#354849':'#4b4c42',steel);
    grille(w,6,y+7,32,49);
    if(row%2===0){
      plate(w,47,y+7,36,44,rust,copper);grille(w,52,y+23,27,24);
      for(let k=0;k<3;k++)b(w,k?brass:flame,52+7*k,y+13,4,4);
    }
  }
  tube(w,4,-6,20,331,true);tube(w,28,-6,10,331);tube(w,86,-6,6,331);
  return {tile,wall};
}

let stock;
function architecture(c,d,pan,scale,Y,base) {
  const off=round((base+d.distance*scale)%320);
  c.fillStyle=ink;c.fillRect(0,0,480,270);
  for(const offset of [off-320,off])c.drawImage(stock.tile,pan,offset);
  for(const side of sides) {
    // Cut a curved mouth into the catwalk. The bulkhead physically widens
    // into the two bores, exactly where the shared collision model does.
    c.save();c.beginPath();c.moveTo(side===1?480:0,0);
    for(let y=0;y<=275;y+=3) {
      const edge=240+pan+side*round(30*ductWidth(d.distance+(base-y)/scale));
      c.lineTo(edge,y);
    }
    c.lineTo(side===1?480:0,275);c.closePath();c.clip();
    const fixed=side===1?331+pan:57+pan;
    b(c,shadow,0,0,480,270);
    for(const dx of [-92,0,92])for(const offset of [off-320,off])c.drawImage(stock.wall,fixed+dx,offset);
    for(let y=0;y<270;y+=4){
      const edge=240+pan+side*round(30*ductWidth(d.distance+(base-y-2)/scale));
      b(c,ink,edge-11,y,23,4);
      b(c,steel,edge+side*4-2,y,6,4);
      b(c,light,edge+side*3,y,2,4);
      b(c,'#10111597',edge+side*14-4,y,9,4);
    }
    c.restore();
  }
  const start=Math.floor((d.distance-14)/8)*8;
  for(let s=start;s<d.distance+24;s+=8) {
    const y=Y(s), j=Math.abs(s/8), wide=ductWidth(s);
    for(const side of sides) {
      const x=240+pan+side*(wide*30+13);
      b(c,'#101517bb',x-12,y+3,25,19);
      plate(c,x-12,y-7,24,23,smoke,steel);
      b(c,'#ae5227',x-5,y,11,5);b(c,flame,x-5,y,9,2);
      glow(c,x,y,39,23,'#ff6f22',.4);
      const pos=240+pan+side*179;
      if( (j+Number(side>0))%2===0 )rotor(c,pos,y,21,d.spin*(side>0?1.08:-1.83));
      else if(j%3===1)rotor(c,pos,y,16,.37,true);
      else {
        plate(c,pos-11,y-15,23,34,steel,rim);grille(c,pos-9,y,18,17);
        b(c,brass,pos-5,y-9,4,5);b(c,flame,pos+1,y-9,3,4);
      }
    }
    glow(c,240+pan+(j%2?27:-27),y,116,73,j%4>1?'#75afbe':'#cda571',.19);
  }
}

// Behind each junction plate is the small machine that feeds the room.
// These are read from above as the keeper moves past the splitter.
function instrument(c,i,x,y,t,open) {
  if(y>275||y<-91)return;
  plate(c,x-14,y,29,88,shadow,rim);
  const gauge=(cx,cy,r,angle)=>{
    oval(c,ink,cx,cy+1,r+1);oval(c,brass,cx,cy,r);
    oval(c,blackTea,cx,cy,r-1);oval(c,rim,cx,cy,r-2);
    for(let k=-2;k<=2;k++) {
      const a=k*.87;
      b(c,rust,cx+Math.sin(a)*(r-3),cy-Math.cos(a)*(r-3),1,2);
    }
    line(c,'#913829',cx,cy,cx+Math.sin(angle)*(r-3),cy-Math.cos(angle)*(r-3),2);
    b(c,ink,cx-1,cy-1,3,3);
    b(c,paper,cx-4,cy-5,2,1);
  };
  switch(i){
    case 0:
      tube(c,x-5,y+1,10,83,true);
      for(const k of [0,1])gauge(x,y+15+26*k,11,1.08*Math.sin(1.7*t+1.2*k));
      rotor(c,x,y+68,10,.21,true);break;
    case 1:
      for(let k=-1;k<=1;k++)tube(c,x+8*k-3,y+2,7,81,k!==0);
      for(let k=0;k<9;k++)plate(c,x-11,y+5+k*9,23,4,steel,rim);
      break;
    case 2:
      for(const k of sides) {
        const cx=x+6*k, tubeH=round(27+9*k+1.6*Math.sin(t*2.8));
        tube(c,cx-4,y+4,9,51);b(c,ink,cx-2,y+12,5,36);
        b(c,'#397b83',cx-2,y+48-tubeH,4,tubeH);b(c,cold,cx-2,y+48-tubeH,4,2);
      }
      gauge(x,y+69,10,-1.1);glow(c,x,y+36,18,42,'#4ddbec',.29);break;
    case 3:
      for(let j=0;j<4;j++){
        grille(c,x-11,y+3+20*j,23,18);
        b(c,j===2?brass:copper,x-9,y+5+20*j,5,2);
      }
      break;
    case 4:
      for(const k of sides){
        line(c,ink,x-11*k,y+12,x+11*k,y+69,9);
        line(c,k===1?copper:steel,x-11*k,y+12,x+11*k,y+69,6);
        line(c,k===1?brass:light,x-11*k-1,y+12,x+11*k-1,y+69,2);
      }
      for(const cy of [14,68])rotor(c,x,y+cy,9,.5,true);
      gauge(x,y+41,9,1.07);break;
    case 5:
      grille(c,x-11,y+4,23,24);
      b(c,rust,x-10,y+34,21,47);
      for(let j=0;j<5;j++){
        const h=round(22+10*Math.sin(t*4+j*3));
        b(c,copper,x-10+j*4,y+78-h,3,h);
        b(c,flame,x-10+j*4,y+82-h,2,h-4);
      }
      for(let j=0;j<6;j++)b(c,ink,x-10,y+34+8*j,21,4);
      glow(c,x,y+59,40,48,'#ed5826',.32+.054*Math.sin(t*4.1));break;
    case 6:
      for(const k of sides) {
        const xx=x+6*k, head=y+42+round(6*Math.sin(t*2.9+k));
        tube(c,xx-2,y+3,5,77);tube(c,xx-4,head,9,y+81-head,true);
        for(let j=y+11;j<head;j+=4)line(c,rim,xx-4,j,xx+4,j+2,2);
        plate(c,xx-5,head-1,11,6,steel,rim);
      }
      break;
    case 7:
      gauge(x,y+17,11,-.11+.11*open);
      for(let j=0;j<6;j++)plate(c,x-10,y+32+6*j,21,6,steel,rim);
      plate(c,x-6,y+55+open*7,12,15,paper,flame);
      b(c,rust,x-4,y+58+open*7,7,2);b(c,ink,x-9,y+66,19,3);
      b(c,brass,x-6,y+74,12,3);
  }
}

function forkArt(c,d,i,y,x,scale) {
  const side=d.route[i];
  const half=DUCT_LANE*30;
  const h=round(13*scale);
  b(c,'#0c1117a6',x-16,y-h+7,45,h+6);
  plate(c,x-17,y-h,35,h+4,steel,rim);
  instrument(c,i,x,y-h+3,d.time,ease((y-164)/59));
  for(const k of sides) tube(c,x+k*16-3,y-h,5,h+5,true);
  plate(c,x-15,y-28,31,35,shadow,rim);
  b(c,copper,x-13,y-26,26,6);b(c,brass,x-13,y-26,20,2);
  tag(c,'0'+(i+1),x,y-5,15,paper);
  danger(c,x-14,y,29);
  const good=x+round(side*half),bad=x-round(side*half);
  b(c,'#101219c0',bad-51,y-h,103,h+4);
  // A black flange catches drips on the outside of the working duct.
  const casing=good+side*53;
  tube(c,casing-3,y-h,7,h,i%3===0||i===5);
  for(let j=0;j<3;j++){
    plate(c,casing-5,y-h+6+j*47,11,7,steel,light);
    bolt(c,casing,y-h+10+j*47);
  }
  grille(c,bad-43,y-99,87,34);rotor(c,bad,y-78,20,d.spin*1.2);
  b(c,'#0b10178e',bad-52,y-100,104,71);
}

// This circuit runs off the emergency supply. It must stay brighter
// than Aranea's eyes even when the working lights are out.
function emergency(c,d,i,y,x,scale) {
  const side=d.route[i],half=DUCT_LANE*30,h=round(13*scale);
  const good=x+round(side*half);
  for(let k=0;k<10;k++){
    const f=k/9, fx=x+side*(half*(1-ease((f-.18)/.85)))+(k%2?4:-4);
    const fy=y-12+round(scale*1.28*k);
    b(c,'#362a20',fx-2,fy-1,6,9);
    b(c,'#d1a064',fx-2,fy-1,5,4);b(c,'#f4c675',fx-2,fy+4,4,2);
    b(c,'#785332',fx-2,fy+1,5,1);
  }
  for(const k of sides){
    plate(c,good+k*44-3,y-17,8,22,brass,copper);
    b(c,flame,good+k*44,y-13,3,16);
    b(c,rim,good+k*37,y-h,1,h);b(c,brass,good+k*38,y-h,1,h);
  }
  plate(c,good-30,y-24,61,11,copper,brass);
  b(c,flame,good-28,y-22,56,6);b(c,paper,good-26,y-21,52,3);
  for(let j=-3;j<=3;j++)b(c,rust,good+j*8,y-23,2,8);
  glow(c,good,y-18,75,68,'#ffbd52',.46+.127*d.mix);
  glow(c,good,y-19,55,24,'#ffd780',.6);
}

function pipeArt(c,y,x,t,i) {
  const w=round(30*ductWidth(DUCT_PIPES[i]))-5;
  b(c,'#0d121dbb',x-w,y+1,2*w,11);
  b(c,ink,x-w,y-6,2*w,13);
  b(c,rust,x-w,y-5,2*w,10);b(c,copper,x-w,y-6,2*w,6);
  b(c,brass,x-w,y-6,2*w,2);danger(c,x-w+6,y-5,2*w-12);
  for(const side of sides){
    const end=x+side*w;
    plate(c,end-7,y-10,14,17,steel,light);
    b(c,brass,end-4,y-9,8,7);b(c,flame,end-3,y-8,6,4);
    for(let j=0;j<4;j++){
      const f=(t*1.43+j*.26)%1;
      glow(c,end-side*(9+22*f),y-19*f,5+14*f,6+12*f,'#dcfaeb',.27*(1-f));
    }
    for(let j=0;j<2;j++)line(c,brass,x+side*15,y+11+j*7,x+side*27,y+16+j*7,3);
  }
}

function janitor(c,d,x,ground,quiet) {
  const frame=Math.floor(d.bob*3)%6;
  const swing=d.y?2:d.mode==='run'?[0,2,3,1,-2,-3][frame]:0;
  const squat=d.landed>.156||d.stumble>.39;
  const bob=squat?2:swing===3||swing===-3?-1:0;
  oval(c,'#0b1418ad',x+1,ground+3,9,4);
  c.save();c.translate(x,round(ground-19*d.y+bob));
  if(squat)c.scale(1,.89);
  // Lamp keys, jacket folds, janitor's cap and the handover patch.
  for(const k of sides) {
    const foot=-k*swing;
    b(c,ink,k*3-3,-12,6,10+foot);
    b(c,'#394554',k*3-2,-12,4,8+foot);b(c,'#697273',k*3-2,-10,1,5+foot);
    plate(c,k*3-3,-7+foot,6,7,'#624632','#a27750',blackTea);
    const a=k*swing-Number(d.y>0)*6;
    b(c,ink,k*7-3,-21+a,6,11);b(c,'#496054',k*7-2,-21+a,4,9);
    b(c,'#c59661',k*7-1,-15+a,3,4);b(c,flame,k*7-1,-19+a,3,2);
  }
  b(c,ink,-7,-23,14,14);b(c,'#41625d',-6,-22,12,11);
  b(c,'#739081',-6,-22,4,9);b(c,'#24383a',2,-19,4,8);b(c,rust,-6,-12,11,2);
  b(c,brass,-6,-19,12,3);b(c,'#ece2a5',-5,-18,9,1);
  b(c,ink,-3,-19,5,7);b(c,paper,-2,-19,3,5);b(c,rust,-2,-18,3,1);
  const keys=quiet?0:Math.round(Math.sin(d.bob*PI-1.03)*2);
  line(c,brass,5,-12,7+keys,-7,2);b(c,light,6+keys,-8,2,3);
  b(c,ink,-6,-30,12,10);b(c,'#513027',-5,-29,10,8);
  b(c,'#8a5843',-6,-25,2,4);b(c,'#764636',4,-25,2,4);
  b(c,ink,-8,-29,16,6);b(c,rust,-7,-30,14,6);
  b(c,copper,-5,-32,10,6);b(c,brass,-5,-31,9,2);
  b(c,'#cd7541',-7,-27,13,2);b(c,paper,-2,-33,5,3);
  c.restore();
}

function spider(c,d,x,y,p,scale,attack) {
  const t=d.time, walk=d.distance/2.41+(d.mode==='run'?0:t*.49);
  const bob=round(Math.sin(t*4)*1.31);
  c.save();c.translate(round(x),round(y));c.scale(scale,scale);
  oval(c,'#080e119e',0,7,34,16);
  c.translate(0,bob);
  for(const k of sides)for(let i=0;i<4;i++) {
    const gait=walk*2*PI+i*3.13+k*PI*.5;
    const high=Math.sin(gait), swing=Math.cos(gait);
    const spread=1-.48*p.fold;
    const toe=[49,60,59,46][i]*spread;
    const tipX=round(k*(toe+high*3+attack*(i<2?-14:27)));
    const tipY=round(-31+i*19+swing*4+attack*(i<2?-4:16));
    const elbowX=round(k*([28,42,44,36][i]+swing*2)*spread);
    const elbowY=round(-33+i*14+high*3);
    const segments=[[k*12,-13+i*6,elbowX,elbowY,6],[elbowX,elbowY,tipX-k*4,tipY-9,5],
      [tipX-k*4,tipY-9,tipX,tipY,3]];
    oval(c,'#051419a9',tipX+2,tipY+2,6,2);
    for(const [a,z,u,v,w] of segments) {
      line(c,'#07121899',a+2,z+5,u+4,v+4,w+2);
      line(c,ink,a,z,u,v,w+2);
      line(c,'#593d32',a,z,u,v,w);
      line(c,steel,a-1,z-1,u-1,v-1,w-2);
      line(c,i===3?rim:light,a-2,z-2,u-2,v-2);
      const midX=round((a+u)/2),midY=round((z+v)/2);
      if(w>=5){
        line(c,copper,midX,midY,midX+k*5,midY-4,2);
        oval(c,rust,u,v,4);oval(c,brass,u-1,v-1,3);oval(c,shadow,u-1,v-1,2);
      }
    }
  }
  oval(c,ink,0,-14,21,21);oval(c,rust,-1,-15,19,18);
  oval(c,steel,0,-16,18,18);oval(c,shadow,1,-17,16,15);
  for(let i=0;i<6;i++){
    const w=round(Math.sqrt(18**2-(12-i*4)**2));
    b(c,ink,-w,-28+i*4,w*2,4);b(c,steel,-w,-28+i*4,w*2-3,2);
    b(c,rim,-w,-28+i*4,4,1);b(c,copper,w-5,-28+i*4,4,2);
  }
  oval(c,ink,0,0,23,19);oval(c,'#673832',-1,-1,21,17);
  oval(c,steel,-1,-2,20,16);oval(c,shadow,1,-1,18,15);
  oval(c,ink,0,12,14,12);oval(c,rust,0,12,10,9);
  oval(c,'#16151a',0,12,8,7);
  for(const side of sides) {
    for(let i=0;i<4;i++){
      const x=side*(5+i*4),y=3-i*3;
      const r=i?2:4;
      oval(c,ink,x,y,r+2);oval(c,copper,x,y,r+1);
      oval(c,'#ff7429',x,y,r);oval(c,flame,x-1,y-1,Math.max(1,r-2));
      b(c,rust,x,y-r+1,1,r*2-1);
    }
    for(let i=0;i<5;i++) {
      line(c,brass,side*(2+i*2),8,side*(1+i*2),11-i%2,1);
      line(c,rim,side*(2+i*2),19,side*(1+i*2),16+i%2,2);
    }
    const n=side*(13+round(attack*4));
    line(c,ink,n,8,n+side*3,18,7);line(c,rim,n,7,n+side*3,17,4);
    line(c,brass,n+side*3,17,n-side*5,23+round(attack*4),3);
    line(c,rust,side*14,6,side*23,21);line(c,rust,side*23,21,side*32,18);
  }
  oval(c,brass,0,-10,6);oval(c,ink,0,-10,5);
  const clockedOut=d.mode==='release'&&d.age>=1.24;
  line(c,paper,0,-10,clockedOut?0:-1,-14);line(c,copper,0,-10,0,-7);
  glow(c,0,2,21,15,'#ff5720',.38);
  c.restore();
}

function ceiling(c,x,y,amount,t) {
  b(c,ink,x-40,y-24,80,48);b(c,shadow,x-39,y-23,78,44);
  grille(c,x-36,y-22,72,41);
  b(c,'#080f16d9',x-38,y-22,76,40);
  danger(c,x-40,y+16,80);
  const flap=round((1-amount)*39);
  if(flap>5)grille(c,x-38,y-21,76,flap);
  for(const side of sides) {
    b(c,steel,x+side*40-2,y-24,4,48);
    bolt(c,x+side*40,y-21);bolt(c,x+side*40,y+19);
    line(c,light,x+side*21,y-20,x+side*19+Math.sin(t*3)*2,y-20+amount*30);
  }
}

function foreground(c,d) {
  for(const side of sides){
    const x=side===-1?4:445;
    tube(c,x,-13,25,296,true);
    tube(c,x+side*17,-32,13,335);
    const y=round((d.distance*11+(side===1?191:0))%317)-17;
    plate(c,x-4,y-4,32,22,steel,rim);
    bolt(c,x,y);bolt(c,x+19,y+9);
    const dir=-side;
    let last;
    for(let i=0;i<=12;i++){
      const x0=x+11+dir*i*4, y0=round(y+7+Math.sin(i*.246)*(38+Math.sin(d.time*3)*2));
      if(last)line(c,ink,...last,x0,y0,3);
      last=[x0,y0];
    }
    const shade=c.createLinearGradient(x+13,0,x+dir*89,0);
    shade.addColorStop(0,'#061015b4');shade.addColorStop(1,'#06101500');
    b(c,shade,side===1?333:0,0,147,270);
  }
}

export function drawDuct(art,d,reduce=false) {
  const c=art.c;
  if(!stock)stock=paintStock((w,h)=>{
    const a=art.canvas.ownerDocument.createElement('canvas');
    a.width=w;a.height=h;return a;
  });
  c.save();c.setTransform(1,0,0,1,0,0);c.imageSmoothingEnabled=false;
  const act=ductActor(d), opening=d.mode==='arrival', escape=d.mode==='release', strike=d.mode==='capture';
  const scale=10.7, base=166;
  const pan=round(-d.x*4.7);
  const x=240+pan, px=x+round(d.x*30);
  const Y=s=>round(base+(d.distance-s)*scale);
  architecture(c,d,pan,scale,Y,base);
  for(let i=0;i<DUCT_FORKS.length;i++){
    const y=Y(DUCT_FORKS[i]);
    if(y<-145 || y>450)continue;
    forkArt(c,d,i,y,x,scale);
    if(i>=4)ceiling(c,x-round(d.route[i]*DUCT_LANE*30),y-38,ease((y-10)/85),d.time);
  }
  DUCT_PIPES.forEach((s,i)=>{
    const y=Y(s);
    if(y>-31&&y<309)pipeArt(c,y,x,d.time,i);
  });
  if(d.distance<16)ceiling(c,x,Y(5.7)-25,opening?ease((d.age-1.36)/.31):1,d.time);
  if(d.distance>381){
    ceiling(c,x,Y(401.7)-22,escape?1-ease((d.age-3.1)/.49):0,d.time);
    const y=Y(399.2);
    for(const side of sides) {
      const gap=d.mode==='clear'?57:escape?round(ease((d.age-2.86)/.56)*57):0;
      const edge=x+side*(97-gap);
      plate(c,edge-39,y,81,14,steel,light);danger(c,edge-38,y+2,77);
      const face=edge-side*31;
      b(c,shadow,face-10,y-7,21,12);
      tag(c,side<0?'18':':00',face,y+3,11,flame);
      plate(c,edge-side*32-4,y+5,8,8,copper,brass);
      bolt(c,edge-side*32,y+8);
    }
  }
  c.fillStyle='rgba(6,17,45,'+(.11+.5*d.mix)+')';c.fillRect(0,0,480,270);
  for(const [i,f] of DUCT_FORKS.entries()) {
    const y=Y(f);
    if(y>=-141&&y<=442)emergency(c,d,i,y,x,scale);
  }
  if(d.mix>0)glow(c,px,base-53,67,96,'#d9d9a5',.25*d.mix);
  if(d.pulse>0)glow(c,px,base-16,104,124,d.night?'#9fb7e1':'#ffb555',d.pulse*(reduce?.25:.74));
  if(!strike && act.rise<4.92){
    const hanging=d.mode==='run'&&act.ahead>0&&act.threat>0;
    // Suspended jaws hang one metre above the face of the plate.
    const dy=round(act.rise*5)+(hanging?11:0);
    const size=(act.ahead<0?.84:1.11)*(1-act.fold*.69);
    spider(c,d,x+act.x*30,Y(d.distance+act.ahead)-dy,act,size,act.reach);
  }
  janitor(c,d,px,base,reduce);
  for(let j=0;j<13;j++){
    const fx=52+round((j*83.71+Math.sin(d.time+j)*2.15)%367);
    const fy=round((j*81+d.time*(4+j*.23)+d.distance*scale*.55)%270);
    b(c,'#feebbc67',fx,fy,2,1);
  }
  foreground(c,d);
  if(strike){
    const r=ease((d.age-.24)/.82);
    b(c,'#130d0be1',0,0,480,270);
    spider(c,d,240,117,act,1.5+4.83*r,r);
    glow(c,240,129,328,265,'#9b2913',.27*r);
  }
  c.restore();
}
