// Five margin drawings from Gary's field book. One atlas, no live vector work.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { writeFile } from 'node:fs/promises';

const size=512, sheet=createCanvas(size*5,size), pen=sheet.getContext('2d'), tau=2*Math.PI;
let seed=533;
const dice=()=> (seed=(Math.imul(1664525,seed)+1013904223)>>>0)/4294967296;
const bone='#ebd4ab', dark='#161515', ochre='#c29160', grave='#694a35', blood='#d34429';
pen.lineJoin='round';
function cut(d,ink=bone,w=1.6,fill=null){
  const p=typeof d==='string'?new Path2D(d):d;
  if(fill){pen.fillStyle=fill;pen.fill(p);}
  if(!ink)return;
  for(let i=0;i<3;i++){
    pen.save();
    pen.translate(i?dice()*3-1.5:0,i?dice()*3-1.5:0);
    pen.globalAlpha*=i?.26:1;
    pen.strokeStyle=ink;pen.lineWidth=w*(i?.59:1);pen.stroke(p);pen.restore();
  }
}
function circle(x,y,r,ink,w,fill){
  const p=new Path2D();p.arc(x,y,r,0,tau);cut(p,ink,w,fill);
}
function hatch(x,y,w,h,ink=bone,angle=-.7){
  pen.save();pen.translate(x,y);pen.rotate(angle);
  for(let i=-w/2;i<w/2;i+=1+dice()*3.4){
    const v=Math.sqrt(Math.max(0,1-4*i*i/(w*w)))*h/2;
    cut('M'+i+' '+(-v*dice())+' l'+(dice()*2)+' '+(v*(dice()+.36)),ink,.28+dice()*.77);
  }
  pen.restore();
}
function spoke(n,fn){
  for(let i=0;i<n;i++){pen.save();pen.rotate(tau*i/n);fn(i);pen.restore();}
}
function mirror(fn){
  pen.save();fn(1);pen.scale(-1,1);fn(-1);pen.restore();
}
function wheel(){
  mirror(()=>{
    cut('M70 -95 H202 V-75 H118 V-55 H198 V-37 H147 L154 56 H243 M103 -22 H128 V74 H252 M182 55 V-2 L214 -36 V-142 H104',ochre,2);
    cut('M185 46 V0 L219 -30 V-148 M177 -144 V-172 M169 -178 H185 V-154 H169 Z',bone);
    cut('M139 -109 H161 V-78 H139Z M142 -105 V-89 M148 -103 V-86 M121 86 H231 M148 108 H209 V91',bone,1);
    hatch(189,68,60,22,ochre);
  });
  circle(0,0,158,grave,6,dark);circle(0,0,155,bone,1.3);
  circle(0,0,138,bone,4);circle(0,0,112,ochre,2);
  spoke(40,i=>cut('M0 -137 V-'+(i%5===0?'113':'128'),i%5===0?blood:ochre,i%5===0?5:1));
  spoke(6,()=>{
    cut('M-15 -19 C-28 -45 -11 -91 -16 -126 L-23 -141 Q-2 -153 19 -139 L11 -119 Q25 -54 14 -28Z',bone,2,dark);
    cut('M-10 -22 C-18 -51 -6 -102 -11 -123 L-21 -137 M-5 -24 L8 -119',ochre);
    hatch(5,-74,13,94,ochre,.07);
    cut('M-21 -140 Q-61 -129 -93 -106',bone,3);
    circle(0,-140,4,ochre,1.8,dark);
  });
  circle(0,0,46,bone,2,dark);circle(0,0,39,grave,4);
  cut('M-26 -14 L0 -29 L26 -14 V14 L0 29 L-26 14Z',bone,3);
  circle(0,0,16,ochre,5);cut('M-8 7L8 -7',bone,3);
  cut('M-146 135C-30 195 93 175 159 104 L131 121M163 103L142 145M-150 130Q5 221 164 99',blood,4);
}
function clerk(){
  circle(0,-45,151,ochre,2,dark);circle(0,-45,143,bone,.9);
  mirror(()=>{
    cut('M5 -143 Q85 -165 107 -68 Q112 15 157 77 L133 65 Q171 143 202 149 Q70 159 43 55 L29 -99Z',ochre,2,dark);
    cut('M19 -136 C106 -170 116 34 182 67 Q139 53 118 33 C157 126 182 96 202 122 M111 -86 Q124 41 171 52',bone,1.1);
    cut('M21 62L30 116Q57 133 147 152L173 195 M64 132 L29 144 L40 127 M54 150 L5 204L28 140',bone,1.5,dark);
    hatch(114,74,54,185,ochre,-.59);hatch(69,160,68,33,grave,-1);
    for(let j=0;j<6;j++)cut('M'+(89+j*4)+' -47 q11 153 '+(28+j*11)+' 166',grave,1.2);
  });
  cut('M0 -128 C-86 -128 -82 -30 -67 23 Q-31 84 -1 90 Q35 79 67 20 Q91 -124 0 -128Z',bone,2,dark);
  hatch(2,-42,97,144,ochre);
  cut('M3 -23 L-5 20 L6 21 M-17 47 Q-2 41 20 47 Q1 38 -17 47 M-10 53 Q-1 56 7 54',bone,1.45);
  cut('M-11 47Q0 40 11 47M5 47V65',blood,1.8);
  mirror(sign=>{
    pen.rotate(sign===1?.035:-.032);
    cut('M9 -97Q16 -81 82 -51Q86 -112 25 -126 Q53 -96 61 -78 Q33 -116 1 -125',bone,1.5,dark);
    cut('M18 -21Q36 -12 57 -27 Q36 -6 18 -21 M23 -14Q25 24 21 25M45 -19 L44 28',blood,2);
    // A rotated thumb and four unequal fingers, with broken joints.
    cut('M61 153 L55 89 L28 48 L14 11 L5 -37 Q7 -46 13 -39 L25 -7 L23 -47 L18 -77 Q19 -91 27 -84 L44 -33 L37 -79 Q40 -89 47 -81 L64 -26 L61 -68 Q65 -79 72 -65 L83 -9 L83 -45 Q88 -53 93 -44 L100 14 L94 56 L107 131L114 173Z',bone,2.25,dark);
    cut('M24 -53L29 -25L36 4 M42 -42 L52 2 M64 -36L71 11 M84 -28L89 2 M27 -6 L49 43 L73 81 M88 12Q85 41 73 53 M76 67 L91 126 M63 88L78 144 M43 28L61 51',ochre,1.25);
    cut('M19 -75L27 -77 M40 -75H48M65 -57L72 -60M8 -29L15 -31 M20 -66 L29 -70M52 -31L60 -34 M69 -17L78 -18 M85 -19L92 -20',bone,1.15);
    hatch(74,84,24,110,ochre,-.31);hatch(65,31,40,26,grave);
    cut('M25 -33L38 29 M37 8L39 61 M44 -18L55 5',blood,1.6);
  });
}
function iris(){
  for(let i=0;i<4;i++){
    pen.save();pen.rotate(-.21+i*.085);
    cut('M-124 -148 V-179 H-18 L2 -162 H139 V145 H-124Z',ochre,1.25,dark);
    cut('M-104 -137H74 M-96 -121 H121 M-94 108 H20 M30 108H88 M-103 120 H110',grave,2);
    pen.restore();
  }
  cut('M-200 0Q0 -183 200 0 Q0 182 -200 0Z',bone,3,dark);
  cut('M-216 5 Q-141 -92 -33 -102 Q107 -134 209 -5 M-178 -33Q4 -192 213 34 M-204 -9 L-165 34 L-95 81 Q45 138 134 52',ochre,2);
  circle(0,0,89,bone,2,dark);circle(0,0,82,blood,5);circle(0,0,72,ochre,1.5);
  spoke(77,()=>cut('M0 -76 l'+(dice()*8-4)+' '+(16+dice()*25),dice()>.5?blood:ochre,1.3));
  circle(0,0,43,blood,4,dark);circle(0,0,31,blood,1.5);
  circle(-21,-28,11,bone,1,bone);circle(-11,-14,4,bone,1,bone);
  cut('M-169 22 L-163 91 M-160 63L-155 134 M88 71L89 148L92 136L94 60M103 148V107M-48 85V185 M-53 96V165',blood,3);
  cut('M132 -95 L88 -34 L48 -25 L119 9 L115 64 L145 93 M119 9L155 -5L239 29 M88 -34L83 -56L24 -90',bone,1.35);
}

function annex(){
  for(let i=0;i<4;i++){
    const s=1-i*.148;
    pen.save();pen.scale(s,s);
    cut('M-147 172 V-161 H145 V170 M-142 -155 H138 V160',ochre,1.8);
    cut('M-127 -159L-72 -83 M115 -155L51 -83M-88 96L-141 151M99 117L149 167',grave,2);
    pen.restore();
  }
  cut('M-62 94V-85H62V93L96 140 H-98Z',bone,2.6,ochre);
  hatch(5,25,134,202,bone,.1);
  cut('M-68 97L-103 128V-130L-65 -86Z M68 -87L101 -127V133L68 98Z',bone,2,dark);
  cut('M-48 -111H48V-90H-48Z',blood,3,dark);
  cut('M-27 -100 H25 L17 -106 M26 -100L16 -94',bone,2.5);
  circle(27,-42,13.5,dark,2,dark);
  cut('M16 -26L4 -38L-23 -36 L-39 -3 L-30 2L-16 -22L-6 -19 L-23 21 L11 41 L12 81 H28 L27 32L3 15 L15 -9 L26 5L48 3V-8L30 -9Z M-23 23L-34 50L-61 49V62L-23 65L-7 33Z',dark,2,dark);
  cut('M-22 65L-101 198L37 193L29 82L15 80L10 155L-36 131L-16 67Z',grave,1.1,dark);
  mirror(()=>{
    cut('M230 59 Q134 31 110 12 L76 2 L50 23 L84 16 L136 69L186 123 M139 55 Q105 21 87 32 L59 60 L86 48 L126 80 M213 40L91 -11 L79 -1 M107 73 L85 67L73 86',bone,2,dark);
    hatch(154,56,35,108,grave,-.94);
    cut('M218 91L149 42L188 83 M193 6L143 -6L170 8M75 33L57 62L76 46',blood,2);
  });
}
function roof(){
  pen.save();pen.rotate(.51);
  cut('M-19 -64 L-21 147Q-18 184 5 183 Q28 179 22 145 L19 -67 Q88 -105 34 -158 L28 -105 L-12 -104 L-24 -152Q-88 -93 -19 -64Z',bone,2,dark);
  cut('M-10 114V-45Q0 -64 9 -45V115 M-8 112 Q-1 99 9 115 M-49 -105 Q-33 -73 15 -70',ochre,1.6);
  circle(1,155,15,bone,2.5);
  hatch(-13,46,19,160,grave,.02);pen.restore();
  cut('M-111 166 C-80 124 30 138 -67 -66 M-92 158 Q-44 86 -55 46 M-43 21 Q-28 -4 30 -20',bone,3);
  for(const [x,y,a]of[[-46,71,-.85],[-43,47,1],[-57,-11,-1.23],[-54,114,1.62],[-75,137,-1.42]]){
    pen.save();pen.translate(x,y);pen.rotate(a);
    cut('M0 0 Q-59 -28 0 -100 Q36 -36 0 0Z',bone,2,dark);
    cut('M0 -3L-1 -82 M-1 -42L-11 -58 M-1 -21L16 -46 M-1 -28L-18 -44',ochre,1);
    hatch(-6,-54,23,62,ochre,.24);pen.restore();
  }
  pen.save();pen.translate(-76,-93);
  spoke(9,()=>{
    cut('M0 1 C-47 -42 -28 -66 -8 -68 Q31 -63 0 1Z',bone,2,dark);
    cut('M0 -21Q-19 -57 -4 -65 M-6 -18Q26 -57 -13 -56',blood,2);
  });
  circle(0,0,26,bone,2,dark);
  for(let i=0;i<40;i++)circle(16*(dice()-.5)*2,16*(dice()-.5)*2,dice()*3,ochre,1);
  pen.restore();
  cut('M-189 143Q-129 119 -83 164T57 177Q107 146 168 151 M-128 193 L36 193',blood,2);
}
[wheel,clerk,iris,annex,roof].forEach((draw,index)=>{
  pen.save();pen.scale(size/540,size/540);pen.translate(270+540*index,270);
  const halo=pen.createRadialGradient(0,0,92,0,0,253);
  halo.addColorStop(0,'#151516fa');halo.addColorStop(.46,'#121419b0');halo.addColorStop(1,'#16171900');
  circle(0,0,254,null,0,halo);
  pen.globalAlpha=.54;
  circle(0,0,207,ochre,.88);circle(0,0,211,bone,.54);
  spoke(120,i=>cut('M0 -212 V-'+(i%10===0?237:214+dice()*8),i%10?bone:blood,i%10?.97:2.5));
  pen.globalAlpha=1;
  draw();
  pen.globalCompositeOperation='destination-out';
  for(let i=0;i<4200;i++){
    const x=dice()*520-260,y=dice()*520-260;
    pen.globalAlpha=dice()*.86;
    pen.fillStyle=dark;pen.fillRect(x,y,dice()**5*16,dice()*2.6);
  }
  pen.restore();
});
await writeFile(new URL('../dist/3d/print/chapters.webp',import.meta.url),sheet.toBuffer('image/webp',84));
