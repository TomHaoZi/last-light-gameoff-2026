// The watch is the cover, and a tiny version of the same movement marks day/night.
// Offline engraving, no CDN, font download, canvas redraw or fragment pass in the game.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { writeFile } from 'node:fs/promises';

let seed = 0x175900;
const random = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 0x100000000;
const { abs, sin, cos, PI, floor, hypot, round } = Math;
const tau = PI * 2, scale = 1.5;
const canvas = createCanvas(1000 * scale, 1700 * scale);
const g = canvas.getContext('2d');
g.scale(scale, scale);
g.translate(500, 1190);

const save = (name, quality = 89) =>
  writeFile(new URL('../dist/3d/print/' + name + '.webp', import.meta.url), canvas.toBuffer('image/webp', quality));
function stops(gradient, colors) {
  colors.forEach((v,i) => Array.isArray(v) ? gradient.addColorStop(...v) : gradient.addColorStop(i / (colors.length - 1), v));
  return gradient;
}
const lin = (x,y,u,v,...colors) => stops(g.createLinearGradient(x,y,u,v), colors);
const radial = (x,y,r,...colors) => stops(g.createRadialGradient(x,y,0,x,y,r), colors);
function paint(path, fill, stroke, width = 1) {
  if (typeof path === 'string') path = new Path2D(path);
  if (fill) { g.fillStyle = fill; g.fill(path); }
  if (stroke) { g.lineWidth = width; g.strokeStyle = stroke; g.stroke(path); }
}
function orb(x,y,rx,fill,stroke,width,ry=rx) {
  const p = new Path2D();
  p.ellipse(x,y,rx,ry,0,0,tau);
  paint(p,fill,stroke,width);
}
function rule(c,w,x,y,u,v) {
  g.strokeStyle=c; g.lineWidth=w; g.beginPath();
  g.moveTo(x,y); g.lineTo(u,v); g.stroke();
}
function rect(x,y,w,h,c) {
  g.fillStyle=c; g.fillRect(x,y,w,h);
}
function pool(x,y,w,h,...colors) {
  g.save();g.translate(x,y);g.scale(w,h);orb(0,0,1,radial(0,0,1,...colors));g.restore();
}
function repeat(n,draw) {
  for(let i=0;i<n;i++){g.save();g.rotate(tau*i/n);draw(i);g.restore();}
}
// A mottled, uneven ground for the enamel, the glass, the corroded chain and the brass.
const grid = Float32Array.from({length: 256*256},()=>random()-.5);
function noise(x,y){
  const i=floor(x), j=floor(y), a=x-i, b=y-j;
  const row = k => grid[(i+k*256)&65535]*(1-a)+grid[(i+1+k*256)&65535]*a;
  return row(j)*(1-b)+row(j+1)*b;
}
const bronze = ['#171414','#614123','#cd9147','#ffe9a4','#ad7439','#583218','#96774b','#35231b','#101418'];
function loop(x,y,rx,ry,weight){
  const alloy = lin(x-rx-weight,y-ry*.8,x+rx,y+ry,...bronze);
  orb(x+2,y+3,rx,null,'#0d1011',weight+4,ry);
  orb(x,y,rx,null,alloy,weight,ry);
  orb(x-1.8,y-2.3,rx,null,lin(x-rx,y-ry,x+rx,y+ry,'#ffe7a6aa','#75461d','#130f0e','#ffd48b99'),weight*.27,ry);
  orb(x-2,y-2,rx+weight*.3,null,'#fddfa669',1.65,ry+weight*.32);
}
function hanger() {
  for(let i=0;i<17;i++) {
    const y=-1154+i*36, x=sin(i*.89)*3;
    g.save();g.translate(x,y);g.rotate((i%2?.17:-.14)+sin(i)*.12);
    const r=i%2?11:17;
    loop(0,0,r,26,9);
    if(i) {
      paint('M-5 -13 Q3 -9 9 -17',null,lin(-4,-18,8,-8,'#fae6ae','#84511a','#302622'),7);
      rule('#edba79',1,-4,-15,1,-14);
    }
    g.restore();
  }
  loop(0,-527,83,59,20);
  loop(0,-527,76,53,4);
  loop(1,-597,10,25,10);
  rect(-23,-525,46,104,lin(-23,0,23,0,...bronze));
  for(let k=0;k<6;k++) {
    orb(0,-468+8*k,k<3?40:49,lin(-39,-465,44,-445,...bronze),'#170f0d',1.3,9);
  }
  paint('M-39 -532 Q-67 -504 -34 -483 H34 Q67 -504 39 -532Z',lin(-54,-524,54,-516,...bronze),'#211311',3);
  for(let i=-15;i<=15;i++){
    const t=i/15, x=39*sin(1.51*t), a=11*t;
    const seam='M'+x+' -531 q'+(a*2.35)+' 22 '+(-3*t)+' 48';
    paint(seam,null,'#201208bc',2.8);
    g.save(); g.translate(-1,0);paint(seam,null,'#ffeaaa8a',1.1);g.restore();
  }
  orb(0,-532,39,lin(-40,-537,39,-529,...bronze),'#240e08',2,7);
  // Two frayed ends of red cotton tying the watch to the missing lift key.
  const string = lin(-85,-570,-70,-340,'#601e1a','#b33223','#f4582f','#862418','#381314');
  const ends=['M-69 -552 C-130 -533 -107 -450 -173 -438 C-217 -430 -198 -402 -244 -381 Q-285 -365 -273 -321',
    'M-72 -552 C-121 -536 -157 -477 -191 -480 S-240 -465 -239 -454'];
  for(const strand of ends){
    paint(strand,null,'#240c0b',8);paint(strand,null,string,6);
    g.save();g.translate(-1,-2);paint(strand,null,'#f391635c',1.4);g.restore();
  }
  for(let i=0;i<7;i++){
    const x=-87+i*2,y=-558-i*3;
    rule(i%2?'#561209':'#bb3923',6,x,y,x+19,y+18);
    rule('#ed8952',1,x-1,y-1,x+17,y+17);
  }
  for(let i=0;i<18;i++){
    const x=i%2?-273:-239,y=i%2?-321:-454;
    rule(i%3?'#ad3424':'#641614',random()*1.8,x,y-4,x+random()*20-9,y+random()*26);
  }
}
// Profile of the stepped, polished bezel. The narrow highlights alternate with
// pockets of dark patina and reflections of a cold window on the right.
function casework(){
  orb(3,7,447,'#150f0d','#12100e',3);
  const pixel=g.getImageData(0,0,canvas.width,canvas.height);
  const bits=pixel.data;
  const profile=[[343,.2],[348,.07],[350,.66],[352,.29],[357,.85],[359,.1],[364,.2],[365,.91],[367,.21],
    [371,.42],[373,1.3],[376,.55],[379,.15],[381,.92],[382,.32],[388,.26],[391,.85],
    [393,.16],[396,.11],[397,.58],[401,.88],[404,.31],[408,.24],[410,.53],[413,.21],[415,.06],
    [417,.75],[420,.99],[421,.34],[426,.23],[428,.07],[429,.51],[434,.9],[437,.34],[439,.79],[441,.12],[446,.38],[448,.08],[450,0]];
  const curve=Float32Array.from({length:4600},(_,i)=>{
    const r=i/10,k=profile.findIndex(([a])=>a>r);if(k<=0)return 0;
    const [l,b]=profile[k-1], [h,t]=profile[k];return b+(t-b)*(r-l)/(h-l);
  });
  for(let j=730*scale;j<1656*scale;j++)for(let i=20*scale;i<980*scale;i++){
    const x=i/scale-500, y=j/scale-1190,r=hypot(x,y);
    if(r<344 || r>448)continue;
    const a=Math.atan2(y,x), top=(-x*.66-y*.75)/r, rim=abs(top), n=noise(x*.19,y*.19);
    const p=curve[round(r*10+n*3)] || .12;
    const flash=1.7*rim**24+1.8*abs(sin(a*3-.6))**80 + .7*abs(cos(a*2+.44))**8;
    const turn=sin(a*228+r*.31), knurl=(r>382&&r<390 || r>421&&r<428);
    const rough=.12*n+.24*noise(x*.035,y*.035)+.22*(random()-.5);
    const light=.18+top*.19+rim*.48+flash*.48;
    const s=(p*light+(knurl?(.22*turn+.1*sin(456*a+r*.62)):.0)+rough)*.96;
    const cold=Math.max(0,cos(a+.45))**8;
    const k=(j*canvas.width+i)*4;
    bits[k]=23+248*s;bits[k+1]=18+(157+48*cold)*s+Math.max(0,s-.6)*81;
    bits[k+2]=17+(75+123*cold)*s+Math.max(0,s-.61)*149;bits[k+3]=255;
  }
  g.putImageData(pixel,0,0);
  repeat(144,i=>{
    const shine=cos((i-127)/144*tau);
    orb(0,-407,4.3,'#1a130fbd');
    orb(-.6,-407.5,3.1,shine>.5?'#d9aa6f':shine>0?'#9a6838':'#563825');
    orb(-1,-409,1.18,shine>0?'#fff6cc':'#b58953');
  });
  repeat(24,i=>{
    const j=i%3;
    paint('M-17 -395 Q-5 -392 0 -385 Q5 -392 17 -395 L0 -381Z',j?'#120f0c95':'#ebc8869c');
    if(!j){
      orb(0,-411,7,'#22150f','#dfad65a8',1.2);
      orb(-.4,-412,5.6,lin(-4,-415,4,-408,...bronze));
      rule('#1a130c',2,-4,-415,4,-409);
    }
  });
}

// Real cuts rather than a locally installed clock font. Use IIII on the dial.
function numerals() {
  const letters={
    I:[18,'M0 1H18V4L14 6V51L18 53V56H0V53L4 51V6L0 4Z'],
    V:[34,'M0 1H18V4L15 6L22 38L29 6L25 4V1H36V4L33 6L21 56H16L4 6L0 4Z'],
    X:[38,'M0 1H21V4L17 6L23 22L31 6L27 4V1H38V4L35 6L24 27L35 51L39 53V56H18V53L22 51L15 34L6 51L10 53V56H-1V53L2 51L13 29L3 6L0 4Z']
  };
  const marks=['XII','I','II','III','IIII','V','VI','VII','VIII','IX','X','XI'];
  repeat(12,i=>{
    const row=[...marks[i]], w=row.reduce((n,c)=>n+letters[c][0]+2,0);
    g.translate(-w*.62,-297);
    g.scale(1.24,1.28);
    for(const c of row) {
      const [width,path]=letters[c];
      paint(path,i===0?'#56221a':'#211a16','#825333',.55);
      g.translate(width+2,0);
    }
  });
}
function enamel(){
  orb(0,0,349,radial(-93,-151,480,'#e2d39e','#d2b67f','#b69263','#5d4531','#281f1a'));
  const enamel=g.getImageData(0,0,canvas.width,canvas.height),bits=enamel.data;
  for(let j=840*scale;j<1540*scale;j++)for(let i=150*scale;i<850*scale;i++){
    const x=i/scale-500,y=j/scale-1190,r=hypot(x,y);
    if(r>=349)continue;
    let n=0;
    for(let k=1;k<=256;k*=2)n+=noise(x*k/150+500,y*k/150+400)*k**-.21;
    const stain=Math.max(0,n-.18)*(.32+(r/360)**6);
    const fade=1-stain*1.3+.17*n+(random()-.5)*.119;
    const k=(j*canvas.width+i)*4;
    bits[k]*=fade;bits[k+1]*=fade-stain*.12;bits[k+2]*=fade-stain*.15;
  }
  g.putImageData(enamel,0,0);
  for(const r of [338,334,309,306,215,210,197,194,174,171,168,34,31]) {
    orb(0,0,r,null,r>209?'#312617da':'#48301e83',r%2?1.5:2.5);
    orb(0,0,r-1.5,null,'#ffecab63',1);
  }
  repeat(300,i=>{
    const major=!(i%25),minute=!(i%5);
    rule(minute?'#201914':'#372416cc',major?6:minute?2.85:1,0,-334,0,major?-304:minute?-310:-327);
    if(major)orb(0,-321,5.8,'#211c19','#ffe59780',.8);
  });
  repeat(60,i=>{
    rule('#3c291ec9',i%5?1.3:3,0,-209,0,i%5?-203:-197);
    if(i%5===0) {
      paint('M0 -191 Q4 -185 11 -184 Q4 -182 0 -176 Q-4 -182 -11 -184Z','#5a3821b8');
      for(const side of [-1,1])rule('#65462788',1.35,9*side,-184,34*side,-181);
    }
  });
  repeat(126,()=>{
    paint('M0 -42 C-17 -123 -47 -192 -73 -135 Q-103 -82 0 -42',null,'#55382139',.9);
  });
  numerals();
  for(let i=0;i<412;i++){
    const a=tau*random(),r=194+random()**.3*148, x=r*cos(a),y=r*sin(a);
    pool(x,y,.75+random()*12,.6+random()*9,'#35160379','#66381d44','#9e5e2300');
  }
  orb(0,0,350,radial(0,0,350,[0,'#140c0900'],[.79,'#1a120900'],[.95,'#1c12072a'],[1,'#0d0a08de']));
  orb(0,0,349,radial(-55,-160,560,[0,'#fbeec630'],[.49,'#2f1b0b00'],[.75,'#2413066c'],[1,'#110d0bc5']));
}
function silhouette() {
  const coat='#100f0e';
  // A figure holds the jamb and waits, one boot still on the bottom stair.
  paint('M-8 158 C-9 153 -7 148 -2 148 Q6 147 7 154 L6 160 L4 166 L7 169 L-6 171 L-5 165Z',coat);
  paint('M-12 154 L-5 151 Q1 148 7 153 L11 155 L6 155 L4 153 L-2 154Z',coat);
  paint('M-7 166 Q-18 169 -19 173 L-22 188 L-29 204 L-24 207 Q-19 202 -16 194 L-13 186 L-14 197 L-12 209 L14 211 L12 195 L10 178 Q16 180 25 175 L36 164 L35 159 L22 168 L12 169 L6 166Z',coat);
  paint('M-12 202 L-14 224 L-11 238 L-16 242 H-5 L-3 223 L0 213 L5 230 L6 239 H18 L13 234 L11 216 L12 206Z',coat);
  paint('M-28 204Q-29 212 -25 211L-23 204M32 166L36 157L39 159L38 166Z',coat);
  paint('M-31 216 Q-26 203 -20 216 L-20 225 H-32 Z',null,coat,1.65);
  rect(-30,216,8,8,'#ffefa1');
  pool(-26,219,14,17,'#fffdc0','#ffb62f8f','#fc911100');
  rule('#fff09ec9',1.2,-19,175,-22,189);
  paint('M-13 239 L-3 236 L5 240 L12 238 L97 478 L35 474 L-9 286 L-26 372 L-53 356Z','#130e0be8');
}
function stairwell() {
  // The bottom of the case has broken away, exposing a service stair.
  const wall=lin(0,41,0,467,'#2d180800','#25170ada','#1b1711','#110f0e','#121313');
  const shards='M-164 128 L-96 149 L-109 102 L-79 120 L-84 52 L-64 83 L-36 66 L-28 104 L17 46 L24 87 L82 51 L68 111 L139 81 L99 163 L154 137 L116 208 L192 184 L116 268 L193 249 L150 338 L231 321 L188 402 L237 407 L261 471 L-283 462 L-254 407 L-223 404 L-190 357 L-214 309 L-157 319 L-198 251 L-148 263 L-188 161 L-132 208 Z';
  paint(shards,wall);
  pool(0,229,222,194,'#120e0b','#29170df5','#2e1b0d00');
  for (let i=0;i<46;i++) {
    const x=(random()>.5?1:-1)*(64+random()*115), y=148+random()*290;
    const len=random()*117;
    paint('M'+x+' '+y+' l-7 32 4 '+len+' 2 -'+len+'Z','#16121097');
  }
  const range=[[-108,26,58],[-79,58,37],[70,44,34],[93,29,63],[-136,106,28],[140,145,32]];
  for(const [x,y,w] of range){
    rule('#2d1c0d',2,x,y+90,x,y+190);rule('#ffeabc54',1,x+1,y+90,x+1,y+153);
    for(let j=0;j<3;j++)rule('#1a1211ae',3,x,y+j*14+108,x+w,y+j*14+104);
  }
  pool(0,184,179,177,'#ffe9a4','#f5a93bba','#ac430e26','#a2351000');
  rect(-55,102,111,141,'#160f0e');
  rect(-49,110,98,130,lin(-54,118,37,240,'#8f421a','#fa8a29','#faeb99','#fffde6'));
  rect(-58,98,116,4,'#382116');
  rect(-20,90,40,10,'#361d0f');
  rect(-16,92,32,5,'#ff410c');
  pool(0,96,31,15,'#fc6b31c2','#ef331000');
  for (const side of [-1,1]) {
    const path=side===1?'M42 110 L75 94 L75 249 L42 240Z':'M-39 110 L-89 81 L-89 253 L-39 240Z';
    paint(path,'#16120f','#683c19',1.5);
    rule('#f6a84c',2,42*side,111,42*side,238);
    rule('#df9345',1,52*side,122,52*side,239);
    rect(48*side,182,8*side,2,'#fad876');
  }
  for(let j=0;j<=10;j++){
    const u=j/10, y=239+j*8+u*u*142, w=48+204*u**1.5;
    const height=8+32*u;
    rect(-w,y,2*w,height,lin(0,y,0,y+height,'#4d301c','#130f0c','#0e100f'));
    const sun=lin(-w,y,w,y,'#261b0f','#f79931','#fffab8','#ffbf4c','#412114');
    g.globalAlpha=1-u*.95;
    rect(-w,y,w*2,1.8+u*2,sun);
    for(let i=0;i<14;i++)rule(i%2?'#e39947aa':'#281a0e',.7+random()*2,random()*2*w-w,y,random()*2*w-w,y+random()*1.7);
    g.globalAlpha=1;
    if (j>4) {
      pool(0,y,w*1.6,11,'#ffbc5726','#f9911b00');
      for(let side of [-1,1]){
        rule('#1b1610',3,side*w,y,side*w,y-45-u*15);
        rule('#e4b66494',1,side*w-side,y,side*w-side,y-45-u*15);
      }
    }
  }
  for(let side of [-1,1]){
    const rail='M'+(side*48)+' 204 Q'+(side*105)+' 238 '+(side*257)+' 404';
    paint(rail,null,'#181513',6);paint(rail,null,'#9a6631',1.2);
  }
  g.globalCompositeOperation='lighter';
  pool(0,203,130,123,'#ffe6a3ca','#fc7e183a','#fe510000');
  paint('M-42 237L-156 450L214 450L41 239Z',lin(0,218,0,448,'#fdbc6688','#e06a1000'));
  g.globalCompositeOperation='source-over';
  silhouette();
  pool(0,241,112,8,'#fff69a79','#db8c2900');
  for(let i=0;i<152;i++){
    const x=400*(random()-.5),y=138+random()*324;
    if (abs(x)>47 || y>246)orb(x,y,random()**2*2,'#f7ad53ab');
  }
  // A soft falloff into the scene. The brass at the sides stays crisp.
  g.save();g.globalCompositeOperation='destination-out';
  rect(-500,395,1000,120,lin(0,395,0,494,'#0000','#0004','#000f'));
  g.restore();
}

function movement() {
  const minute='M0 -314 L-7 -245 L-4 -235 L-5 -109 Q-4 -75 -11 -29 L-7 44 L0 81 L7 44 L11 -29 Q4 -75 5 -109 L4 -235 L7 -245Z';
  const hour='M0 -172 Q-24 -136 -12 -118 Q-6 -106 -8 -77 L-14 -28 L-8 21 L0 42 L8 21 L14 -28 L8 -77 Q6 -106 12 -118 Q24 -136 0 -172Z';
  function needle(shape, angle, length) {
    g.save();g.rotate(angle);
    g.shadowColor='#1d0a02c9';g.shadowOffsetX=7;g.shadowOffsetY=9;g.shadowBlur=9;
    paint(shape,'#191819','#443326',2);
    g.shadowColor='transparent';
    rule('#b3925c',1.55,-1,-21,-1,-length);
    rule('#070c0f',2.3,1.5,-21,1.5,-length);
    if (shape===hour)orb(0,-128,7,'#b08b54','#191814',2);
    g.restore();
  }
  needle(hour,PI-tau/720,164);needle(minute,-tau/60,288);
  g.save();g.rotate(tau*39/60);
  paint('M0 -337 L-3 -285 L-1.9 86 H2.5 L2 -285Z','#8d100b','#370a08',.87);
  orb(0,69,12,null,'#86180e',4);
  rule('#f14915',1.18,-.8,-3,-.8,-311);g.restore();
  orb(0,0,21,'#121111','#29140d',2);
  orb(0,0,15,lin(-13,-12,9,13,...bronze),'#131113',1.4);
  orb(0,0,7,'#130e0c','#fdce85a8',1.5);
  orb(-2,-2,3,'#ffecb7');
}
function crystal(){
  // Crack paths run out of the glass, fork at shallower angles and grow thinner.
  function fault(x,y,angle,len,w,depth) {
    let path='M'+x+' '+y;
    for(let j=0;j<15;j++){
      const a=angle+(random()-.5)*1.21;
      const s=len/15*(.47+1.06*random());
      x+=cos(a)*s;y+=sin(a)*s;
      if(hypot(x,y)>351)break;
      path+='L'+x+' '+y;
      if(depth>0&&(j===4||j===10))fault(x,y,angle+(random()<.5?-1:1)*(.43+random()*.82),len*.44,w*.61,depth-1);
    }
    paint(path,null,'#21150fcb',w*1.48);
    g.save();g.translate(-w*.54,-w*.58);paint(path,null,'#fffcd990',w*.76);g.restore();
  }
  fault(278,-203,2.62,309,3,3);fault(277,-203,1.49,227,2,3);
  fault(-218,256,5.04,286,2,2);fault(-280,-200,.74,161,1.8,2);
  fault(-329,-95,.28,77,1,1);
  for(let j=0;j<1200;j++){
    const x=(random()-.5)*898,y=(random()-.5)*901;
    const r=hypot(x,y);if (r>435 || (r<348&&random()>.36))continue;
    g.save();g.translate(x,y);g.rotate(Math.atan2(y,x)+PI/2+random()*.38);
    rule(j%4?'#361b1269':'#f1d49480',.25+random()*1.6,0,0,1+random()**4*51,random()*4);
    g.restore();
  }
  g.save();
  g.beginPath();g.arc(0,0,348,0,tau);g.clip();
  paint('M-370 198L402 -341L300 -453H-372Z',lin(-156,-306,-31,-80,'#fff2cb23','#fffff402','#e5f6ff16'));
  paint('M-290 -160Q-215 -343 17 -332 Q-178 -317 -290 -160','#fff5c0a3');
  paint('M-317 -117Q-298 -185 -236 -238 Q-279 -188 -317 -117','#ffecb4ac');
  g.restore();
  pool(-298,-279,91,75,'#fffbd6c9','#fac47a20','#f6ad4c00');
  pool(-298,-279,167,3,'#fff6caa7','#f9d28d00');
  pool(-298,-279,3,104,'#fff1bf91','#f9d28d00');
}
hanger();
casework();
enamel();
movement();
stairwell();
crystal();
await save('watch',89);
