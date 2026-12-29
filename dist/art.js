import {observeThresholds,transferVeil,liftGap,landing,gateFrame,machineWall,treadLights,afterWork,pocketRoom} from './classic-thresholds.js';
import {warmRotor,extractor,roomLight,beam,bootShadow,safeLamps} from './classic-facilities.js';
import {drawBackrooms} from './backrooms-art.js';
import {phaseActive} from './phase.js';
import {WORK_OBJECTS} from './story.js';
import {sectorDecor,sectorActors,cinemaOverlay} from './sector-art.js';
import {sceneryBackdrop,sceneryCanopy} from './sector-scenery.js';
import {drawApparition,drawContactDrops,drawJanitor,drawPhaseRipple} from './actor-art.js';
import {drawMourningFade,drawMourningShot,mourningShot} from './mourning-capture-art.js';
import {drawLifeShading,drawStoryScene,lifeSprite} from './cinematic-art.js';
// Native 480×270 pixel artwork. Four-value ramps, one upper-left light.
// No per-pixel noise: wear marks are deterministic connected clusters.
export const RAMPS={teal:['#9db8a1','#628e82','#355c59','#193c40'],brick:['#b4a782','#7c8069','#4e6259','#263f40'],iron:['#adb9a0','#6d9189','#3e6264','#1d3c43'],rust:['#e4bb78','#b17d54','#754f3e','#403b35'],gold:['#ffdfa0','#dcad66','#946e49','#513f37'],blue:['#a6c2bd','#648e98','#3d5b70','#243b4b'],cloth:['#d4d2a0','#9ba97e','#657b62','#354e48'],skin:['#ffe0a2','#dfb57b','#aa7955','#654d3c']};
const blend=(a,b,t)=>{const x=parseInt(a.slice(1),16),y=parseInt(b.slice(1),16);return '#'+[16,8,0].map(s=>Math.round(((x>>s)&255)*(1-t)+((y>>s)&255)*t).toString(16).padStart(2,'0')).join('');};
const BEARINGS = ['→','↘','↓','↙','←','↖','↑','↗'];
const LEDGER={brass:'#e2b779',ivory:'#f4e8d0',oxblood:'#a23d2a',ink:'#101819',verdigris:'#94bdb4'};
const ledgerMotion=globalThis.matchMedia?.('(prefers-reduced-motion: reduce)');
const travel=t=>1-(1-Math.min(1,Math.max(0,t)))**3;

// The dial always shows the committed phase. Only the stop beneath it travels.
function ledgerDial(a,night,remaining){
 const {brass,ivory,ink,verdigris}=LEDGER,metal=night?verdigris:brass;
 a.rect(77,255,7,5,metal);a.rect(78,254,5,7,metal);
 if(night){
   a.rect(80,254,4,5,ink);a.rect(79,255,1,3,ink);
   a.line(78,254,2,ivory);
 }else{
   a.rect(79,256,3,3,ivory);
   for(const dir of [-1,1]){
     a.line(80,257+dir*5,1,brass);a.line(80+dir*5,257,1,brass);
   }
 }
 const t=travel(1-remaining/.22);
 a.line(75,264,11,'#384343');
 a.line(75+Math.round(8*(night?t:1-t)),264,3,metal);
}
const OFFICE_CARPET = [
 ['#aa9e84','#777561','#605d50','#3c4945'],
 ['#83908e','#565f60','#414d52','#293e48']
];
export class Art{
 constructor(canvas){this.canvas=canvas;this.c=canvas.getContext('2d',{alpha:false});this.c.imageSmoothingEnabled=false;this.t=0;this.n=0;this.cam=0;}
 rect(x,y,w,h,col){this.c.fillStyle=this.ambientColors?.get(col)??col;this.c.fillRect(Math.round(x),Math.round(y),Math.ceil(w),Math.ceil(h));}
 line(x,y,w,col){this.rect(x,y,w,1,col);}
 box(x,y,w,h,r){this.rect(x,y,w,h,r[3]);this.rect(x,y,w-1,h-1,r[1]);this.line(x,y,w-1,r[0]);this.rect(x,y,1,h-1,r[0]);this.rect(x+w-2,y+1,1,h-2,r[2]);this.line(x+1,y+h-2,w-2,r[2]);}
 label(s,x,y,color='#e9d8a7',size=6){this.c.fillStyle=color;this.c.font=`${size}px monospace`;this.c.fillText(s,Math.round(x),Math.round(y));}
 glow(x,y,rx,ry,color='#efc679',alpha=.15){const c=this.c;c.save();c.globalCompositeOperation='lighter';c.globalAlpha=alpha;c.translate(x,y);c.scale(rx,ry);let g=c.createRadialGradient(0,0,0,0,0,1);g.addColorStop(0,color);g.addColorStop(1,'#102c3000');c.fillStyle=g;c.beginPath();c.arc(0,0,1,0,Math.PI*2);c.fill();c.restore();}
 pipe(x,y,w,h,vertical=false,r=RAMPS.iron){this.box(x,y,w,h,r);if(vertical){for(let yy=y+12;yy<y+h;yy+=36){this.rect(x-2,yy,w+4,4,r[3]);this.rect(x-2,yy,w+3,1,r[0]);this.rect(x+1,yy+5,2,6,RAMPS.rust[2]);this.rect(x+2,yy+9,1,5,RAMPS.rust[3]);}}else{for(let xx=x+18;xx<x+w;xx+=43){this.rect(xx,y-2,4,h+4,r[3]);this.rect(xx,y-2,1,h+3,r[0]);this.rect(xx+1,y+h+2,2,5,RAMPS.rust[2]);}}}
 valve(x,y,r=9){const k=r/9;const rr=(dx,dy,w,h,col)=>this.rect(x+dx*k,y+dy*k,Math.max(1,w*k),Math.max(1,h*k),col);const p=RAMPS.rust;
   rr(-5,-9,10,3,p[1]);rr(-8,-6,3,12,p[1]);rr(-5,6,10,3,p[3]);rr(5,-6,3,12,p[3]);rr(-7,-7,3,3,p[0]);rr(5,-7,3,3,p[1]);rr(-7,5,3,3,p[2]);rr(5,5,3,3,p[3]);rr(-4,-8,8,1,p[0]);rr(-7,-4,1,8,p[0]);
   for(let k=0;k<4;k++){const a=k*Math.PI/2+.4;for(let d=1;d<r-2;d++)this.rect(x+Math.cos(a)*d,y+Math.sin(a)*d,2,2,k<2?p[2]:p[1]);}this.box(x-2,y-2,4,4,RAMPS.gold);}
 window(x,y,w,h,id){const c=this.c,n=this.n;this.box(x-3,y-3,w+6,h+6,RAMPS.iron);const day=['#cfcd9d','#aebd9b','#90a89d','#718d8c'],night=['#536c81','#405c70','#304a61','#243d51'];this.rect(x,y,w,h,blend(day[1],night[2],n));for(let j=0;j<4;j++){this.rect(x,y+j*h/4,w,h/4,blend(day[j],night[j],n));}
   // Restrained checker dithering only along broad sky band boundaries.
   for(let k=0;k<2;k++)for(let xx=0;xx<w;xx+=2)this.rect(x+xx+(k%2),y+h/2+k,1,1,blend(day[1],night[1],n));
   this.rect(x+8,y+14,w/2,3,blend('#e2ddbd','#526e7b',n));this.rect(x+13+(this.t*1.2+id*11)%(w-24),y+10,14,2,blend('#e8dfb9','#526d79',n));
   for(let k=0;k<5;k++){let yy=y+h-13-(k*7+id*13)%20;this.rect(x+k*18-4,yy,20,h-(yy-y),blend('#748b81','#243e50',n));this.rect(x+k*18-2,yy-2,16,2,blend('#a0a58b','#3d5365',n));for(let z=0;z<3;z++){this.rect(x+k*18+z*5,yy+5,2,3,blend('#c5bb83','#e8c27b',n));}}
   if(n>0){c.globalAlpha=n;this.rect(x+w-20,y+8,7,7,'#e6dfad');this.rect(x+w-17,y+6,5,7,night[0]);c.globalAlpha=1;}
   this.rect(x+w/2-1,y,3,h,RAMPS.iron[3]);this.line(x,y+h/2,w,RAMPS.iron[2]);this.rect(x-2,y+h,w+4,4,RAMPS.iron[3]);this.line(x-2,y+h,w+4,RAMPS.iron[0]);}
 fan(x,y,r=13){extractor(this,x,y,r);}
 desk(x,y,id){this.box(x,y,56,5,RAMPS.rust);this.rect(x+3,y+5,3,23,RAMPS.iron[2]);this.rect(x+48,y+5,3,23,RAMPS.iron[3]);this.box(x+34,y+6,16,20,RAMPS.teal);this.line(x+37,y+12,10,RAMPS.teal[3]);this.rect(x+39,y+10,4,1,RAMPS.gold[1]);this.box(x+4,y-15,19,13,RAMPS.iron);this.rect(x+6,y-13,14,8,blend('#aac49b','#476364',this.n));this.label(id%2?'17:59':'SAVE',x+7,y-7,'#436660',4);this.rect(x+11,y-2,4,2,RAMPS.iron[2]);for(let i=0;i<3;i++){this.rect(x+28+i%2,y-2-i*2,15-i*2,2,i===2?'#d4cda9':'#a9ad92');this.line(x+30,y-3-i*2,8,'#eef0cc');}this.box(x+45,y-8,5,7,RAMPS.gold);}
 lamp(x,y){this.rect(x-1,y-18,2,17,RAMPS.iron[3]);this.box(x-10,y,21,4,RAMPS.iron);this.rect(x-7,y+4,15,2,blend('#e7ddb0','#ffdda2',this.n));if(this.n>.05){this.glow(x,y+6,40,16,'#efd293',.24*this.n);this.glow(x,y+58,55,39,'#efb968',.17*this.n);}}
 wall(floor,cam){const r=RAMPS.brick;this.rect(0,0,480,270,blend('#526e66','#233e45',this.n));const par=cam*.24;for(let row=0;row<7;row++)for(let i=-1;i<18;i++){const v=(i*7+row*11+30)%3,x=i*36-(par%36)+(row%2?18:0),y=row*32;this.rect(x,y,35,31,blend([r[1],'#78816b','#737d68'][v],['#344e4d','#314b4b','#2d484a'][v],this.n));this.line(x,y,35,blend('#919781','#3c5753',this.n));this.rect(x+34,y+1,1,30,blend(r[2],r[3],this.n));if(v===1){this.rect(x+24,y+20,6,2,blend('#637261','#294448',this.n));this.rect(x+26,y+18,4,2,blend('#637261','#294448',this.n));}if(v===2){this.line(x+3,y+4,10,blend('#9a9d80','#47605a',this.n));}}
   if(floor===2){for(let band=0;band<5;band++)this.rect(0,band*31,480,31,blend(['#a7baa3','#b7c4a6','#c6cba5','#cfd0a7','#b8b99b'][band],['#233a51','#293f56','#30495d','#3b5565','#4c676d'][band],this.n));
   for(let i=-1;i<14;i++){const x=i*43-((cam*.12)%43),h=25+(i*17+80)%44;this.rect(x,153-h,37,h,blend('#738d88','#233f51',this.n));this.line(x+2,151-h,29,blend('#9aa494','#3d5965',this.n));for(let j=0;j<3;j++)this.rect(x+7+j*8,160-h,3,5,blend('#b8b38b','#dfbd7b',this.n));}
   this.rect(0,153,480,59,blend('#7b8d7a','#3a5455',this.n));this.line(0,153,480,blend('#b5b79b','#778c80',this.n));
   const moonX=345-cam*.035;this.c.globalAlpha=this.n;this.rect(moonX,22,13,16,'#e0dcb1');this.rect(moonX-2,25,17,10,'#e0dcb1');this.rect(moonX+5,21,9,13,'#30495d');this.c.globalAlpha=1;
   this.rect(30+(this.t*2)%450,52,35,3,blend('#e4dfba','#536b77',this.n));this.rect(37+(this.t*2)%450,49,18,3,blend('#e4dfba','#536b77',this.n));}
   // Far layer: same windows in two shifts, changing skyline and offices.
   for(let i=-1;floor!==2&&i<7;i++){let x=i*116-((cam*.12)%116)+23;this.window(x,31,76,floor===2?92:66,i+5);}
   // Mid layer: pipes, fans, desks. Different dressing on every floor.
   const mid=cam*.56;for(let i=-1;i<7;i++){const x=i*142-(mid%142);if(floor===0){this.pipe(x+12,7,8,203,true);this.pipe(x+20,111,100,6);this.valve(x+16,139);const variant=((i%3)+3)%3;this.box(x+56,variant===1?144:131,66,variant===1?64:77,variant===2?RAMPS.iron:RAMPS.teal);this.box(x+62,variant===1?151:143,53,variant===1?19:29,RAMPS.iron);this.rect(x+66,variant===1?154:147,45,variant===1?11:21,RAMPS.iron[3]);for(let k=0;k<6;k++)this.rect(x+70+k*7,variant===1?155:151,2,variant===1?8:13,RAMPS.rust[2]);this.label(['PRESSURE','HOT WATER','UNIT 03'][variant],x+70,185,'#adc3a1',5);if(variant===0){this.box(x+80,120,16,12,RAMPS.iron);this.valve(x+88,126,4);}if(variant===1){this.pipe(x+72,125,8,19,true);this.rect(x+102,192,7,7,RAMPS.rust[2]);this.rect(x+99,196,4,5,RAMPS.rust[2]);}if(variant===2){this.box(x+68,190,21,10,RAMPS.rust);this.label('03',x+72,197,RAMPS.gold[0],5);}this.rect(x+70,190,20,3,RAMPS.gold[2]);this.box(x+97,180,11,11,RAMPS.iron);this.line(x+99,185,7,RAMPS.gold[1]);this.rect(x+60,variant===1?144:131,60,2,RAMPS.teal[0]);for(let k=0;k<3;k++)this.rect(x+65+k*11,201,7,2,RAMPS.rust[2]);}
     else if(floor===1){this.desk(x+20,200,i);this.pipe(x,12,142,4);if(i===2){this.box(x+88,138,48,39,RAMPS.rust);this.box(x+94,143,34,11,RAMPS.gold);this.label('GARY',x+99,151,RAMPS.gold[3],6);this.label('BACK MON.',x+94,166,'#ded1af',5);}}
     else{this.box(x+20,156,75,54,RAMPS.iron);if(i%2===0)this.fan(x+56,180,19);else{for(let v=0;v<6;v++){this.box(x+26,161+v*7,62,4,RAMPS.iron);}this.pipe(x+38,136,8,20,true);}this.pipe(x+98,130,12,80,true);this.pipe(x+92,127,25,6);this.box(x+16,207,83,5,RAMPS.rust);}}
   for(let i=0;i<5;i++){let x=i*143-((cam*.38)%143)+60;this.lamp(x,18);const c=this.c;c.strokeStyle=RAMPS.iron[3];c.lineWidth=2;c.beginPath();c.moveTo(x-43,0);c.quadraticCurveTo(x-30+Math.sin(this.t*.8+i)*3,38,x-15,4);c.stroke();}
   this.rect(0,212,480,30,blend('#3e5c54','#203c40',this.n));this.line(0,213,480,blend('#87947b','#435b54',this.n));
 }
 platform(p){const {x,y,w,phase,surface}=p,xx=x-this.cam;const isActive=phaseActive(p,this.gameplayNight);if(xx>500||xx+w< -20||!isActive||y<(this.viewTop??-1e6)-25||y>(this.viewBottom??1e6))return;const r=phase==='night'?RAMPS.blue:phase==='day'?RAMPS.gold:RAMPS.iron;
   if(!phase)beam(this,xx,y,w,x,surface==='carpet');
   if(phase){this.glow(xx+w/2,y+3,w*.65,13,phase==='night'?'#78a9c4':'#e8bd72',.08);this.box(xx,y,w,7,r);for(let k=0;k<w-6;k+=12){this.rect(xx+3+k,y+3,6,2,r[2]);this.rect(xx+3+k,y,3,1,r[0]);}}
   else if(this.floor===1&&surface==='carpet')this.archiveCarpet(xx,x,y,w);
   else{this.box(xx,y,w,18,surface==='carpet'?RAMPS.teal:RAMPS.iron);this.rect(xx+1,y+3,w-2,4,blend('#798b77','#4c685e',this.n));for(let k=0;k<w;k+=24){const variant=Math.floor((x+k)/24)%3;this.line(xx+k+3,y+2,variant===0?14:variant===1?8:18,'#b4b79a');this.rect(xx+k+19,y+8,3,3,RAMPS.iron[3]);this.rect(xx+k+19,y+8,2,1,RAMPS.rust[0]);this.rect(xx+k+20,y+11,2,4,RAMPS.rust[2]);if(surface==='grate'){for(let j=0;j<3;j++)this.rect(xx+k+3+j*5,y+7,2,7,RAMPS.iron[3]);}else if(variant===1){this.rect(xx+k+5,y+12,9,2,RAMPS.iron[3]);this.rect(xx+k+8,y+10,6,3,RAMPS.iron[3]);}}}}
 archiveCarpet(x,worldX,y,w){
   const [lit,base,shade,ink]=OFFICE_CARPET[+this.gameplayNight];
   this.rect(x,y,w,18,ink);
   this.rect(x,y,w,12,base);
   this.rect(x,y+12,w,2,shade);
   this.line(x,y,w,lit);
   const end=Math.min(w,520-x);
   for(let k=Math.max(2,Math.floor((-x-10)/24)*24+2);k+14<end;k+=24){
    const variant=Math.floor((worldX+k+y)/24)%3;
    this.rect(x+k,y+4,3,7,shade);
    this.line(x+k+3,y+10,11,shade);
    if(variant===0){this.rect(x+k+4,y+6,8,3,shade);this.line(x+k+5,y+5,5,base);}
    if(variant===1){this.line(x+k+6,y+2,9,lit);this.line(x+k+7,y+3,5,base);}
    if(variant===2){this.rect(x+k+3,y+8,11,2,ink);this.line(x+k+5,y+7,7,shade);}
   }
 }
 servicePlaque(x,y,width,title,controls){
   x-=this.cam;
   if(x+width<0||x>480||y+25<this.viewTop||y>this.viewBottom)return;
   this.box(x,y,width,controls?25:14,RAMPS.iron);
   this.rect(x+2,y+2,width-5,controls?20:9,'#233a3a');
   this.line(x+4,y+3,width-9,'#869c87');
   this.label(title,x+5,y+11,'#edd4a1',6);
   if(controls)this.label(controls,x+5,y+20,'#b3c8bd',6);
 }
 serviceRoute(s){
   const route=s.sectorData.relay;
   if(!route)return;
   const takeoff=route.steps[0],landing=route.steps.at(-1),zh=s.lang==='zh';
   const jump=s.controlKeys?.jump??'Space',shift=s.controlKeys?.shift??'RMB';
   this.servicePlaque(takeoff.x+(s.sector?7:-28),takeoff.y-58,76,zh?'↑ 检修捷径':'↑ UPPER ROUTE',`${jump} / ${shift}`);
   this.servicePlaque(landing.x+51,landing.y-54,43,zh?'捷径灯':'RELAY');
 }
 item(item,index){if(item.got||item.present===false||item.y<(this.viewTop??-1e6)-30||item.y>(this.viewBottom??1e6))return;const x=item.x-this.cam,y=item.y+Math.sin(this.t*2+index)*2;this.glow(x,y,15,15,'#f3c982',.16);if(item.kind==='valve'){this.valve(x,y,6);}else if(item.kind==='lunch'){this.box(x-6,y-4,13,10,RAMPS.gold);this.box(x-2,y-7,5,3,RAMPS.iron);this.rect(x-5,y-1,11,2,RAMPS.rust[2]);}else if(item.kind==='water'){this.box(x-5,y-4,10,10,RAMPS.blue);this.rect(x+5,y-4,6,2,RAMPS.blue[0]);this.rect(x+9,y-6,3,3,RAMPS.blue[1]);this.rect(x-2,y-7,5,2,RAMPS.blue[0]);}else{this.box(x-5,y-6,10,13,RAMPS.cloth);this.line(x-3,y-2,6,RAMPS.cloth[2]);this.line(x-3,y+1,5,RAMPS.cloth[2]);}
   this.rect(x-1,y-14,2,2,RAMPS.gold[0]);this.label(''+(index+1),x-1,y-18,'#e5d6a4',5);
 }
 player(p,reduced=false){const c=this.c,x=Math.round(p.x-this.cam),y=Math.round(p.anim==='fallDeath'?Math.min(p.y,(this.viewTop||0)+213):p.y),t=this.t;let frame=0,squash=0,bob=0,legs=[0,0],arm=0,rot=0,alpha=1;
   const pose=lifeSprite(p,reduced);
   if(pose)({bob,legs,arm,rot,alpha}=pose);
   else if(p.anim==='interact'){squash=3;bob=4;legs=[-2,3];arm=5;}
   else if(p.anim==='hurt'){rot=Math.sin(t*28)*.09;arm=-4;}
   else if(p.anim==='door'&&!reduced){bob=Math.sin(t*12);legs=[Math.sin(t*16)*2,-Math.sin(t*16)*2];arm=legs[0];}
   else if(p.land>0){squash=p.land>.07?2:1;}else if(!p.grounded){frame=p.vy<0?10:11;legs=p.vy<0?[-3,1]:[2,-2];arm=p.vy<0?-4:2;}else if(Math.abs(p.vx)>5){frame=Math.floor(t*11)%6;legs=[[-3,3],[-2,1],[0,0],[3,-3],[1,-2],[0,0]][frame];bob=[0,-1,-2,0,-1,-2][frame];arm=legs[0];}else{frame=Math.floor(t*2)%4;bob=frame===2?-1:0;}
   c.save();c.globalAlpha=alpha;c.translate(x+7,y+28);c.rotate(rot*p.dir);c.scale(p.dir,1);c.translate(-7,-28+squash+bob);
   drawJanitor(this,frame,legs,arm,squash,p.grounded,Math.abs(p.vx)>5,p.dir,p.eyesDown);
   c.restore();
   if(this.n>.05&&!['death','ghostDeath','fallDeath'].includes(p.anim)){c.save();c.globalCompositeOperation='lighter';c.globalAlpha=.12*this.n;let hx=x+(p.dir===1?19:-3),hy=y+6,drop=p.eyesDown?43:0;const g=c.createLinearGradient(hx,hy,hx+p.dir*70,hy+18+drop);g.addColorStop(0,'#ffe5a4');g.addColorStop(1,'#ffe5a400');c.fillStyle=g;c.beginPath();c.moveTo(hx,hy);c.lineTo(hx+p.dir*82,hy-15+drop);c.lineTo(hx+p.dir*76,hy+35+drop);c.closePath();c.fill();c.restore();}
 }
 officeMezzanine(s){if(s.floor!==1||this.cam>4140||this.cam+480<3480)return;
   const x=3525-this.cam;this.box(x,68,105,35,RAMPS.iron);this.rect(x+4,72,97,26,s.night?'#23323a':'#587975');this.label('FIRE CONTROL',x+12,83,'#d8cda8',6);this.label(s.night?'DO NOT LOCK':'17:59 / SEALED',x+12,95,s.night?'#d9b18d':'#bac7a8',6);
   const glass=3818-this.cam;this.box(glass,154,153,57,RAMPS.iron);this.rect(glass+4,158,145,49,s.night?'#233642':'#526f70');for(let k=0;k<4;k++){this.rect(glass+7+k*37,158,2,49,'#38565c');this.line(glass+11+k*37,161,22,'#80938a');}if(s.night){for(let k=0;k<5;k++)this.rect(glass+31+k*3,170+k*6,2,7,'#91a6a0');this.label('STILL ON DUTY',glass+48,196,'#bdc5a7',5);}else this.label('GARY / EVACUATED',glass+43,196,'#b2c3a8',5);
   const archive=3908-this.cam;for(let k=0;k<3;k++){this.box(archive+5+k*34,72,25,26,RAMPS.teal);this.line(archive+8+k*34,78,19,RAMPS.iron[3]);this.rect(archive+16+k*34,76,5,2,RAMPS.gold[1]);}this.label('ARCHIVE / 2014',archive+11,65,'#c6c2a2',6);this.pipe(archive+5,136,6,75,true);this.pipe(archive+101,136,6,75,true);
 }
 wrap(message,width,size){
   const previous=this.wrappedText;
   if(previous?.message===message&&previous.width===width&&previous.size===size)return previous.lines;
   this.c.font=`${size}px monospace`;
   const segments=message.match(/\n|[^\S\n]+|[\u3000-\u9fff\uff00-\uffef]|[^\s\u3000-\u9fff\uff00-\uffef]+/gu)??[];
   const lines=[];
   let line='';
   for(const segment of segments){
     if(segment==='\n'){
       lines.push(line.trimEnd());
       line='';
       continue;
     }
     if(this.c.measureText(line+segment).width>width&&line.trim()){
       lines.push(line.trimEnd());
       line='';
     }
     line+=line?segment:segment.trimStart();
   }
   if(line)lines.push(line.trimEnd());
   this.wrappedText={message,width,size,lines};
   return lines;
 }
 swingDoor(d){
  const x=d.x-this.cam,y=d.y;
  if(x<-70||x>520||y<this.viewTop-70||y>this.viewBottom+30)return;
  const k=this.quiet?Number(d.openness>=.82):d.openness||0,angle=k*Math.PI/2;
  const width=Math.max(3,Math.round(d.w*Math.cos(angle))),depth=this.quiet?0:Math.round(7*Math.sin(angle));
  const latch=this.quiet?0:Math.round(2*Math.sin(Math.PI*Math.min(1,k*3)));
  const c=this.c,iron=RAMPS.iron,wood=RAMPS.rust;
  this.box(x-3,y-3,d.w+6,d.h+3,iron);
  this.rect(x,y,d.w,d.h,'#15272d');
  if(k>.04){
   this.rect(x+2,y+3,d.w-3,d.h-3,'#253741');
   this.rect(x+d.w-4,y+1,3,d.h-1,'#bdab7c');
   this.line(x+2,y+d.h-2,d.w-3,'#d1b47a');
   this.glow(x+d.w,y+d.h/2,18+k*13,25,'#e4c58b',.13*k);
  }

  c.save();
  c.beginPath();
  c.moveTo(x,y);c.lineTo(x+width,y-depth);c.lineTo(x+width,y+d.h-depth);c.lineTo(x,y+d.h);c.closePath();
  c.clip();
  this.rect(x,y-depth,width,d.h+depth,wood[2]);
  if(width>9){
   this.box(x+2,y+5-depth*.45,width-4,d.h-14,wood);
   this.rect(x+4,y+9-depth*.45,width-8,Math.floor(d.h*.29),iron[3]);
   this.line(x+4,y+9-depth*.45,width-8,iron[1]);
   this.line(x+4,y+d.h-10-depth*.45,width-7,wood[0]);
  }
  const knob=y+d.h*.55-depth;
  this.rect(x+width-4,knob,3,3,RAMPS.gold[2]);
  this.line(x+width-4,knob,2,RAMPS.gold[0]);
  for(let i=0;i<5;i++)this.rect(x+width-4-i,knob+1+latch*i/4,1,2,RAMPS.gold[1]);
  c.strokeStyle=wood[0];c.lineWidth=1;
  c.beginPath();c.moveTo(x,y+.5);c.lineTo(x+width,y-depth+.5);c.stroke();
  c.restore();
  this.rect(x-1,y+7,3,5,iron[2]);this.line(x-1,y+7,3,iron[0]);
  this.rect(x-1,y+d.h-10,3,5,iron[2]);this.line(x-1,y+d.h-10,3,iron[0]);
 }
 hazard(h,active){const x=h.x-this.cam;if(x<-60||x>520||h.y<(this.viewTop??-1e6)-35||h.y>(this.viewBottom??1e6))return;this.c.save();this.c.translate(0,h.y==null?0:h.y+18-228);this.box(x,222,h.w,6,RAMPS.rust);for(let k=3;k<h.w-3;k+=7)this.rect(x+k,223,3,2,RAMPS.gold[1]);if(h.type==='steam'){this.pipe(x+h.w/2-4,207,8,17,true);if(active)for(let k=0;k<4;k++){const rise=(this.t*38+k*11)%48;this.rect(x+7+Math.sin(this.t*3+k)*5,207-rise,12+k*2,4,'#d0d5bd');}}
   else if(h.type==='fan'){this.fan(x+h.w/2,208,13);if(active)this.glow(x+h.w/2,208,35,28,'#d57c63',.12);}
   else if(h.type==='wire'){for(let k=0;k<3;k++){const yy=217+k*3+Math.sin(this.t*18+k)*2;this.line(x+3,yy,h.w-6,active?'#9fc9d1':'#4d625f');}if(active&&Math.floor(this.t*16)%2)this.glow(x+h.w/2,216,30,12,'#8ed8e8',.2);}
   else{this.box(x+3,205,h.w-6,17,RAMPS.iron);for(let k=0;k<4;k++)this.rect(x+6+k*7+(active?Math.floor(this.t*15)%3:0),210,3,8,RAMPS.rust[active?0:2]);}
   this.label(active?'!':h.warningNow?'?':'z',x+h.w/2-2,197,active?'#f3b07c':'#809b91',7);this.c.restore();}
 ghost(g,active){
  if(!active||g.spawned===false)return;
  const x=(g.xNow??g.x)-this.cam,y=g.yNow??g.y;
  if(x<-50||x>530||y<this.viewTop-38||y>this.viewBottom+28)return;
  drawApparition(this,g,x,y);
  if(g.kind!=='mourner'&&(g.state==='alert'||g.state==='search')){
   this.label(g.state==='alert'?'!':'?',x-2,y-29,'#efb483',9);
   this.glow(x,y-17,20,12,'#e7ad79',.12);
  }
 }
 officePhonograph(s){
  const note=s.officeGuide;
  if(!note)return;
  const x=Math.round(note.x-this.cam),y=note.y,zh=s.lang==='zh';
  if(x<-44||x>520||y<this.viewTop-24||y>this.viewBottom)return;
  const playing=Boolean(s.officeGuide.playing);
  this.box(x-17,y-16,32,4,RAMPS.iron);
  this.rect(x-13,y-11,3,11,'#523e38');
  this.rect(x+9,y-11,3,11,'#523e38');
  this.rect(x-10,y-19,19,5,'#624d3f');
  this.line(x-9,y-20,17,'#be9b69');
  this.line(x-8,y-21,12,'#344b4b');
  this.rect(x+4,y-27,2,7,'#b08758');
  this.rect(x+1,y-30,10,4,'#aa8453');
  this.rect(x-3,y-35,18,8,'#77613e');
  this.rect(x-1,y-34,14,5,'#b9945f');
  this.line(x-2,y-35,16,'#e4c287');
  this.rect(x+11,y-33,3,4,'#564c3e');
  this.rect(x-15,y-18,7,3,'#d0bb8f');
  this.rect(x-8,y-16,2,1,playing?'#ffe7a8':'#ae9868');
  this.glow(x,y-24,27,26,'#e4bc72',playing?.24:.13);
  this.label(zh?'录音 / 字条':'RECORD / NOTE',x-24,y-42,'#f0deb2',6);
  const p=s.player;
  if(Math.abs(p.x+7-note.x)<32&&Math.abs((p.y+27)-note.y)<42)
    this.label(`[${s.controlKeys?.interact??'E'}]`,x-4,y-49,'#ffe2ab',7);
 }
 // Keep only the previous ledger readings, never a second clock. New rooms and
 // restored saves start with settled type, even if some jobs are already done.
 ledgerReadings(s,total,key){
   const {hp}=s.player,now=s.time;
   let f=this.readings;
   if(!f||f.items!==s.items||now<f.time){
     f=this.readings={items:s.items,hp,previousHp:hp,total,key:'',night:s.night,
       fuseAt:-Infinity,stampAt:-Infinity,keyAt:-Infinity};
   }
   if(s.mode==='paused')key=f.key;
   // game.js mirrors reducedEffects onto the root. Sample any independent
   // print/media override only at the start of a response, not in the frame loop.
   if(f.mode!==s.mode||f.hp!==hp||f.total!==total||f.key!==key||f.night!==s.night){
     f.quiet=ledgerMotion?.matches||this.canvas?.ownerDocument?.documentElement?.hasAttribute('data-quiet-print');
     f.mode=s.mode;f.night=s.night;
   }
   const quiet=f.quiet||s.reducedEffects;
   if(f.hp!==hp){f.previousHp=f.hp;f.hp=hp;f.fuseAt=now;}
   if(f.total!==total){f.stampAt=total>f.total?now:-Infinity;f.total=total;}
   if(f.key!==key){
     f.key=key;f.keyAt=now;
     // routeObjective has just set the font for this exact binding (including ↵).
     if(key)f.keyWidth=Math.ceil(this.c.measureText(key).width);
   }
   if(quiet)f.fuseAt=f.stampAt=f.keyAt=-Infinity;
   f.time=now;
   return f;
 }
 // The floor collision ends at 246. Fade the foundations beneath it into
 // the footer. The rightmost 120 pixels are the interactive watch and pause.
 shiftLedger(s){
   const {hp,maxHp}=s.player,c=this.c;
   if(!this.ledger){
     const fade=this.ledger=c.createLinearGradient(0,235,0,269);
     fade.addColorStop(0,'#090e1000');
     fade.addColorStop(.33,'#0b1414e6');
     fade.addColorStop(1,'#080f11');
   }
   this.rect(0,246,480,24,'#0c1416');
   this.rect(0,235,480,35,this.ledger);
   const total=s.items.reduce((n,item)=>n+Number(!!item.got),0);
   const key=s.expanded?this.routeObjective(s):'';
   const f=this.ledgerReadings(s,total,key||'');
   const fuseAge=s.time-f.fuseAt,stampAge=s.time-f.stampAt;
   for(let i=0;i<maxHp;i++){
     const x=11+i*10,lit=i<hp,alive=hp===1?'#ec785b':'#ecb458';
     this.rect(x,251,6,14,'#191918');
     this.rect(x+1,253,4,10,lit?alive:'#423f38');
     for(const y of [251,263]){
       this.line(x,y,6,'#95794c');this.line(x,y,3,'#f1cb80');
       this.line(x,y+1,6,'#63442f');
     }
     // The casing and HP text change immediately. A blown filament cools
     // downwards; only a newly relit one draws current up from its foot.
     if(lit){
       const t=i>=f.previousHp?travel((fuseAge-.055*(i-f.previousHp))/.32):1;
       const h=Math.round(8*t);
       if(h)this.rect(x+2,262-h,2,h,'#fff0be');
       if(t<1)this.line(x+1,261-h,4,LEDGER.ivory);
       this.glow(x+3,258,7,10,alive,.16+.16*(1-t));
     }else{
       if(i<f.previousHp&&fuseAge<.35){
         const h=Math.ceil(9*(1-travel(fuseAge/.35)));
         this.rect(x+1,263-h,4,h,LEDGER.oxblood);
         this.line(x+2,263-h,2,LEDGER.brass);
       }
       this.line(x,258,6,'#111213');
     }
   }
   this.label('HP '+hp+'/'+maxHp,46,261,hp===1?'#ff9d79':'#ecd9ad',7);
   this.label(s.lang==='zh'?s.shortZh:s.short,91,260,'#e5d5b5',6);
   this.label(total+'/3',177,261,stampAge<.22?LEDGER.ivory:'#f5d394',7);
   ledgerDial(this,s.night,f.quiet||s.reducedEffects?0:s.shiftFx||0);
   // Three punch positions under the count, clear of both text baselines.
   for(let i=0;i<3;i++){
     const x=176+i*6;
     if(i>=total){this.line(x,265,4,'#49514b');continue;}
     const press=i===total-1?travel(stampAge/.26):1;
     this.rect(x,264-Math.round(2*(1-press)),4,2,press<1?LEDGER.ivory:LEDGER.brass);
   }
   if(key){
     const width=Math.round(f.keyWidth*travel((s.time-f.keyAt)/.18));
     if(width)this.line(219+Math.floor((f.keyWidth-width)/2),264,width,s.station.done?LEDGER.verdigris:LEDGER.brass);
   }
 }
 caption(lines,y,radio=false){
   const c=this.c;
   c.font=(radio?8:7)+'px monospace';
   const width=Math.ceil(Math.max(...lines.map(line=>c.measureText(line).width)))+(radio?40:25);
   const veil=c.createLinearGradient(9,0,9+width,0);
   veil.addColorStop(0,'#09111800');veil.addColorStop(.07,'#091118e8');
   veil.addColorStop(.86,'#091118e8');veil.addColorStop(1,'#09111800');
   this.rect(9,y,width,lines.length*11+7,veil);
   if(radio)for(const [i,h] of [3,7,5,9,3].entries())this.rect(19+i*2,y+9-(h+1)/2,1,h,'#ebae69');
   lines.forEach((line,i)=>this.label(line,radio?34:20,y+12+i*11,radio?'#ffdea2':'#f3e8d0',radio?8:7));
   return lines.length*11+8;
 }
 routeObjective(s){
   const zh=s.lang==='zh',p=s.player;
   if(s.scene||s.mode!=='playing'||s.door.phase!=='closed'||(p.lifeState!=='alive'&&p.lifeState!=='hurt'))return;
   const target=s.station;
   let label=WORK_OBJECTS[target.scene][zh?1:0];
   let dx=target.x-p.x-7,dy=target.y-p.y-14,ready=Math.hypot(dx,dy)<35;
   if(s.station.done){
     const gate=s.doors.find(door=>door.phase==='closed'&&!door.locked&&p.x<door.x+door.w);
     dx=(gate?gate.x:s.exitX)-p.x;dy=(gate?gate.y:s.exitY)-p.y;
     label=gate?(zh?'开闸门':'OPEN GATE'):(zh?'出口':'EXIT');
     ready=gate?Math.abs(dx)<40&&Math.abs(dy)<65:p.grounded&&dx<30&&Math.abs(dy)<12&&!s.doors.some(d=>Math.abs(d.x-p.x)<40&&Math.abs(d.y-p.y)<65);
   }
   const direction=(Math.round(Math.atan2(dy,dx)/(Math.PI/4))+8)%8;
   const key=ready?`[${s.controlKeys?.interact??'E'}]`:'';
   this.label(`${key||BEARINGS[direction]}  ${label}`,219,261,s.station.done?'#b9d8cc':'#f1d197',8);
   return key;
 }
 elevator(x,ready,floor,door,interact='E',back=false,prompt=false,home=false){
  x-=this.cam;
  if(x<-55||x>520)return;
  const wave=this.quiet?.6:.6+Math.sin(this.t*2)*.15,phase=door?.phase??'closed';
  const gap=Math.round(13*liftGap(door,this.quiet));
  const c=this.c,r=RAMPS;
  this.box(x-5,141,39,87,r.iron);
  this.rect(x,150,29,77,'#1c3039');
  if(gap){
   this.rect(x+1,152,27,73,'#293e42');
   this.rect(x+10,154,9,68,'#576858');
   for(let yy=158;yy<220;yy+=9)this.line(x+5,yy,18,'#3d5151');
   this.line(x+1,224,27,'#c4ab77');
   this.line(x+5,155,19,'#ffe1a2');
   for(let i=0;i<gap;i++)this.line(x+1-i,225+i*.18,27+i*2,'#f7ce8728');
   this.glow(x+14,184,24,48,'#d8b773',.12*gap/13);
  }
  c.save();c.beginPath();c.rect(x+1,151,27,75);c.clip();
  for(const [left,dir] of [[x+2-gap,-1],[x+15+gap,1]]){
   this.box(left,153,12,72,r.teal);
   this.line(left+2,156,8,r.teal[0]);
   this.rect(left+(dir===1?2:9),160,2,60,r.iron[3]);
   for(let k=0;k<3;k++)this.line(left+2,196+k*4,7,r.teal[2]);
  }
  c.restore();
  this.box(x,136,29,9,r.gold);
  this.rect(x+3,138,22,5,r.gold[3]);
  this.label(back?(this.zh?'返回':'BACK'):home?(this.zh?'回家':'HOME'):(this.zh?'电梯':'LIFT'),x+6,143,ready?r.gold[0]:r.gold[1],5);
  if(back){
   if(prompt)this.label(`[${interact}]`,x+9,178,'#ffe2ab',7);
   return;
  }
  this.box(x+37,177,8,15,r.iron);
  this.rect(x+39,180,3,3,ready?r.gold[0]:r.rust[1]);
  this.line(x+39,185,3,r.iron[3]);
  this.glow(x+14,141,34,17,ready?'#edcb84':'#8aa58d',wave*.18);
  if(ready&&prompt&&phase==='closed'){this.label(`[${interact}]`,x+9,130,'#ead9aa',7);this.glow(x+15,220,30,13,'#edcb84',.18);}
 }
 render(s,dt,preview=false){
   // Menu scenery has its own clock. Physics, hazards and saved progress stay put.
   if(preview&&!s.reducedEffects){
    this.previewTime=(this.previewTime??s.time)+Math.max(0,Math.min(.1,dt));
    this.t=this.previewTime;
   }else{this.previewTime=null;this.t=s.time;}
   this.quiet=s.reducedEffects;this.zh=s.lang==='zh';
   observeThresholds(this,s,preview);
   warmRotor(this,dt,s.reducedEffects||(!preview&&s.mode!=='playing'),s.night);
   this.n=s.phaseMix;this.floor=s.floor;this.gameplayNight=s.night;this.cam=Math.floor(s.camera);this.viewTop=s.cameraY||0;this.viewBottom=this.viewTop+280;const c=this.c;c.imageSmoothingEnabled=false;if(drawStoryScene(this,s))return;if(s.backrooms){drawBackrooms(this,s,preview);if(!preview)transferVeil(this,s);return;}const shot=mourningShot(s);if(s.expanded)sceneryBackdrop(this,s);else this.wall(s.floor,this.cam);
   c.save();c.beginPath();c.rect(0,0,480,preview?270:246);c.clip();c.translate(0,-Math.floor(s.cameraY||0));
   if(s.expanded)sectorDecor(this,s);else this.officeMezzanine(s);
   const back=s.expanded&&s.sector>0,returning=s.door.target==='back',exitY=s.exitY??200;
   const gate=s.expanded?s.doors.find(d=>d.requires===s.station.id):null;
   const ready=s.expanded?s.station.done:s.items.every(i=>i.got);
   const home=s.floor===2&&(!s.expanded||s.sector===5);
   const prompt=s.player.grounded&&s.player.x>s.exitX-(s.expanded?30:40)&&(!s.expanded||Math.abs(s.player.y-exitY)<12)&&(!gate||Math.abs(s.player.x-gate.x)>=40);
   if(s.expanded){pocketRoom(this,s);roomLight(this,s);this.serviceRoute(s);}
   if(back){
    const canReturn=s.player.x<30&&s.player.grounded&&Math.abs(s.player.y-200)<12&&s.door.phase==='closed';
    landing(this,s,8,228,null,true);
    this.elevator(8,true,s.floor,returning?s.door:null,s.controlKeys?.interact,true,canReturn);
   }
   landing(this,s,s.exitX,exitY+28,gate);
   for(const p of s.platforms){this.platform(p);treadLights(this,s,p);}
   for(const w of s.walls||[])if(phaseActive(w,s.night))machineWall(this,s,w);
   for(const d of s.doors||[])gateFrame(this,s,d);
   safeLamps(this,s);
   this.officePhonograph(s);
   for(const e of s.evidence||[])if(!e.got)this.item({...e,kind:'note'},0);
   for(const d of s.doors||[])this.swingDoor(d);
   for(const h of s.hazards){const cycle=(s.time+(h.offset||0))%(h.period||1),phase=h.day?!s.night:s.night;this.hazard({...h,warningNow:phase&&!h.disabled&&h.period&&cycle<h.warning},!h.disabled&&phase&&(!h.period||cycle>h.warning&&cycle<h.warning+1.4));}
   for(let i=-1;!s.expanded&&i<6;i++){if(s.floor===1&&this.cam>3300&&this.cam<4140)continue;const wx=i*239-((this.cam*.72)%239);if(s.floor===0){this.box(wx+30,185,44,27,RAMPS.iron);this.label(i%2?'B-13':'PURGE',wx+37,199,'#9fb09a',5);this.pipe(wx+82,151,7,61,true);}else if(s.floor===1){this.box(wx+18,183,64,29,RAMPS.teal);this.rect(wx+24,189,24,4,RAMPS.iron[3]);this.label(i%2?'NO EXIT':'ARCHIVE',wx+27,204,'#aeb89d',5);}else{this.box(wx+20,190,68,22,RAMPS.iron);for(let k=0;k<4;k++)this.rect(wx+27+k*14,181-k%2*3,8,10,RAMPS.cloth);}}
   if(this.n>0&&!s.expanded){c.globalAlpha=this.n*.2;this.rect(0,0,480,246,'#132d43');c.globalAlpha=1;for(let i=0;i<4;i++){const fx=(i*137-(this.cam*.18)%137+500)%500;this.rect(fx,70+i*33,28,2,'#7794a044');}}
   for(let i=0;i<s.items.length;i++)this.item(s.items[i],i);
   for(const g of s.ghosts){if(shot?.kind==='capture'&&shot.ghost.id===g.id)continue;this.ghost(g,g.phase===null||g.phase===(s.night?'night':'day'));}
   c.save();c.translate(0,exitY-200);
   this.elevator(s.exitX,ready,s.floor,returning?null:s.door,s.controlKeys?.interact,false,prompt,home);
   if(home){const x=s.exitX-100-this.cam;this.box(x-6,193,14,35,RAMPS.iron);this.rect(x-2,197,6,6,s.events?.includes('emergency-light')?'#f3d98e':'#716d55');this.label(`${s.controlKeys?.interact??'E'} · LIGHT`,x-16,187,'#d3c59d',5);}c.restore();if(s.expanded)sectorActors(this,s);
   afterWork(this,s);
   if(shot)drawMourningShot(this,shot);else{
    // Once the player has stepped inside, the leaves pass in front of them.
    if(s.door.phase==='closing'){
     const half=Math.round(13*liftGap(s.door,this.quiet));
     const cx=(returning?8:s.exitX)+14-this.cam,feet=(returning?200:exitY)+28;
     c.save();c.beginPath();c.rect(cx-half,feet-71,half*2,70);c.clip();
     this.player(s.player,s.reducedEffects);c.restore();
    }else if(s.door.phase!=='done'){
     bootShadow(this,s);
     this.player(s.player,s.reducedEffects);
    }
    if(s.death?.kind==='ghost'){
     const p=s.player,k=Math.min(1,s.death.time/.15),x=p.x-this.cam;
     this.rect(x-9,p.y+10-k*3,11,3,'#617b87');this.rect(x+12,p.y+10-k*3,11,3,'#617b87');
     drawContactDrops(this,x+7,p.y+11,s.death.time-.04,p.dir,s.reducedEffects);
    }
   }
   c.restore();
   for(const p of s.particles)this.rect(p.x-this.cam,p.y-(s.cameraY||0),p.size??2,p.size??2,p.color);
   if(s.expanded)sceneryCanopy(this,s);
   for(let i=-1;!s.expanded&&i<4;i++){const x=i*390-((this.cam*1.13)%390)-12;this.pipe(x,-4,9,68,true,[RAMPS.iron[1],RAMPS.iron[2],RAMPS.iron[3],'#19393f']);this.pipe(x,63,34,7,false,[RAMPS.iron[1],RAMPS.iron[2],RAMPS.iron[3],'#19393f']);}
   if(preview)return;
   if(!shot)drawLifeShading(this,s);
   this.shiftLedger(s);
   if(!s.scene&&shot?.kind!=='capture'){
     let y=27;
     if(s.messageTimer>0)y+=this.caption(this.wrap(s.message,426,7),y);
     if(s.voiceCaption&&!(s.messageTimer>0&&s.message.includes(s.voiceCaption))){
       this.caption(this.wrap(s.voiceCaption,416,8),y,true);
     }
   }
   if(s.player.lifeState==='alive'&&([ ...s.items.filter(i=>i.present!==false&&!i.got),...(s.evidence||[]).filter(i=>!i.got)].some(i=>Math.hypot(i.x-s.player.x,i.y-s.player.y-14)<38)||(s.doors||[]).some(d=>d.phase==='closed'&&Math.abs(d.x-s.player.x)<40&&Math.abs(d.y-s.player.y)<65)||(s.player.hp<s.player.maxHp&&(s.checkpoints||[]).some(l=>Math.hypot(l.x-s.player.x,l.y-s.player.y)<28))))this.label(`[${s.controlKeys?.interact??'E'}]`,s.player.x-this.cam-1,s.player.y-(s.cameraY||0)-8,'#f2d89e',6);
   const eye=s.officeGaze;
   if(eye?.looking&&s.player.lifeState==='alive'){
    this.rect(326,5,147,18,'#243438ee');
    this.label(s.lang==='zh'?'快移开视线，她在靠近':'LOOK AWAY — SHE’S COMING',333,17,'#fae4b9',6);
    if(!s.reducedEffects){
      this.rect(0,0,3,244,'#ad66593b');
      this.rect(477,0,3,244,'#ad66593b');
    }
   }else if(eye?.eyesDown) {
    this.label(s.lang==='zh'?'低头行走':'EYES DOWN',398,14,'#d4d4a1',6);
   }
   const warning=s.ghosts.find(g=>g.kind!=='mourner'&&g.spawned!==false&&phaseActive(g,s.night)&&['alert','chase'].includes(g.state)&&Math.abs((g.xNow??g.x)-s.player.x)<220&&Math.abs((g.yNow??g.y)-s.player.y)<100);
   if(warning){const left=(warning.xNow??warning.x)<s.player.x;this.box(393,5,80,17,RAMPS.iron);this.label(left?'! < WATCH':'WATCH > !',399,16,'#e7ad79',7);}
   if(s.expanded){this.label(`${s.sector+1}/6  ${s.lang==='zh'?s.sectorData.spec.zh:s.sectorData.spec.en}`,12,22,'#e0cda4',7);if(s.pursuit?.warning>0)this.label('!  EXIT >  /  PREPARE',310,22,'#f3c181',7);cinemaOverlay(this,s);}
   if(s.shiftFx>0&&!s.reducedEffects)drawPhaseRipple(this,s);
   if(s.shiftRejected>0)this.label('×',s.player.x-this.cam+6,s.player.y-(s.cameraY||0)-7,'#e6a38a',9);
   if(s.redFlash>0&&!s.reducedEffects){c.globalAlpha=s.redFlash*.28;this.rect(0,0,480,246,'#8e2630');c.globalAlpha=1;}
   if(s.flash>0&&!s.reducedEffects){c.globalAlpha=s.flash*.18;this.rect(0,0,480,246,'#e7d7ad');c.globalAlpha=1;}
   if(s.soundFlash>0){this.box(447,6,26,16,RAMPS.iron);this.label(s.muted?'OFF':'ON',453,17,'#f0d399',5);}
   transferVeil(this,s);
   if(shot)drawMourningFade(this,shot);
 }
}
