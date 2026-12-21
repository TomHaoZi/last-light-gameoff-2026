// Original lettering and stationery for the time office. Generate once with
// node scripts/time-office-print.mjs. The game downloads the impressions only.
import { createCanvas, Path2D } from '@napi-rs/canvas';
import { mkdir, writeFile } from 'node:fs/promises';

const folder = new URL('../dist/3d/print/', import.meta.url);
await mkdir(folder, { recursive: true });
let seed = 1759;
const rand = () => (seed = (Math.imul(1664525, seed) + 1013904223) >>> 0) / 4294967296;
function paper(width, height, scale = 2) {
  const canvas = createCanvas(Math.ceil(width * scale), Math.ceil(height * scale));
  const g = canvas.getContext('2d');
  g.scale(scale, scale);
  const save = (name, quality = 89) =>
    writeFile(new URL(name + '.webp', folder), canvas.toBuffer('image/webp', quality));
  return { g, width, height, save };
}
function circle(g, x, y, r) {
  g.beginPath();
  g.arc(x, y, r, 0, Math.PI * 2);
  g.fill();
}
function rule(g, color, width, ...points) {
  g.strokeStyle = color;
  g.lineWidth = width;
  g.beginPath();
  for (let i = 0; i < points.length; i += 2) g.lineTo(points[i], points[i + 1]);
  g.stroke();
}
function wear({ g, width, height }, density, pressure) {
  // Patches of dry ink and long grooves left by a draw across the type.
  g.save();
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < width * height * density; i++) {
    const x = rand() * width, y = rand() * height;
    const r = .17 + rand() ** 6 * 1.62;
    g.globalAlpha = pressure * (.23 + rand() * .77);
    g.beginPath();
    for (let j = 0; j < 7; j++) {
      const a = j * .8976;
      g.lineTo(x + Math.cos(a) * r * (1 + 1.2 * rand()), y + Math.sin(a) * r * rand());
    }
    g.fill();
  }
  for (let i = 0; i < 58; i++) {
    const x = rand() * width, y = rand() * height, length = rand() ** 2 * width * .25;
    g.globalAlpha = .18 + rand() * pressure * .65;
    rule(g, '#382b21', .18 + rand() * .72, x, y, x + length, y - .048 * length);
  }
  g.restore();
}

const cuts = {
  L: [56, 'M0 1H36V5L29 7V106Q29 111 35 111H39Q49 111 53 83H57L55 117H0V113L7 111V7L0 5Z'],
  A: [68, 'M3 111 27 0H36L61 111L67 113V117H31V113L39 111L34 85H15L10 110L19 113V117H0V113ZM16 79H33L24 36Z'],
  S: [54, 'M47 0H51L52 35H48C45 17 37 5 27 5C19 5 16 12 16 20C16 30 21 35 34 49C50 66 55 75 55 88C55 106 44 119 29 119C18 119 11 111 8 111L5 118H1L0 80H4C8 103 16 114 27 114C34 114 39 107 39 99C39 89 36 86 21 69C6 53 1 43 1 29C1 13 11 0 26 0C35 0 42 6 44 6Z'],
  T: [62, 'M0 1H62L63 36H59C55 14 52 7 42 7V111L50 113V117H12V113L20 111V7C10 7 7 14 3 36H0Z'],
  I: [34, 'M0 1H34V5L28 7V111L34 113V117H0V113L6 111V7L0 5Z'],
  G: [67, 'M55 1H59V39H55C52 18 45 5 36 5C25 5 23 18 23 57C23 103 26 114 36 114C38 114 41 112 41 107V70L34 68V64H67V68L62 70V108C55 115 46 119 34 119C11 119 0 99 0 60C0 23 12 0 34 0C43 0 48 5 52 7Z'],
  H: [71, 'M0 1H34V5L28 7V53H43V7L37 5V1H71V5L65 7V111L71 113V117H37V113L43 111V59H28V111L34 113V117H0V113L6 111V7L0 5Z'],
};
{
  const letters = 'LASTLIGHT';
  const gaps = [3, 6, 8, 31, 7, 8, 6, 8, 0];
  const w = [...letters].reduce((x, c, i) => x + cuts[c][0] + gaps[i], 0);
  const card = paper(w + 4, 130);
  const { g } = card;
  const paint = g.createLinearGradient(0, 0, 7, 123);
  paint.addColorStop(0, '#ede5d3');
  paint.addColorStop(.30, '#fff6e5');
  paint.addColorStop(.7, '#e2d7c0');
  paint.addColorStop(.89, '#d1c1a6');
  paint.addColorStop(1, '#a68769');
  let x = 2;
  for (const [i, letter] of [...letters].entries()) {
    g.save();
    g.translate(x, 3 + [0, .58, -.34, .12, .22, -.4, .72, 0, -.7][i]);
    g.rotate((rand() - .5) * .009);
    const [width, path] = cuts[letter];
    const glyph = new Path2D(path);
    g.fillStyle = paint;
    g.fill(glyph, 'evenodd');
    g.clip(glyph, 'evenodd');
    for (let m = 0; m < 65; m++) {
      const u = rand() * width;
      rule(g, rand() < .5 ? '#60443120' : '#fff7da26', rand() * 1.2, u, rand() * 42, u - .7, 65 + rand() * 60);
    }
    g.restore();
    x += width + gaps[i];
  }
  wear(card, .10, .97);
  g.globalCompositeOperation = 'destination-out';
  for (let i = 0; i < 330; i++) {
    const x = rand() * w;
    rule(g, '#694226c0', .42 + rand() * 1.2, x, 125, x + 1, 121 - rand() ** 3 * 13);
  }
  rule(g, '#694226ac', 1.4, 5, 92, 164, 77, 188, 76);
  rule(g, '#694226dc', 1.3, w - 30, 36, w - 100, 34, w - 207, 36);
  await card.save('wordmark', 85);
}

const digit = {
  1: 'M3 8 9 3H12V29M4 29H19',
  7: 'M2 8V3H19V5L8 29M6 17H16',
  5: 'M19 3H4L3 15L7 13H15L19 17V25L15 29H6L2 26V23',
  9: 'M18 14L14 17H6L2 14V7L6 3H14L18 7V25L14 29H5L2 26'
};
{
  const card = paper(145, 58, 2);
  const { g } = card;
  g.strokeStyle = g.fillStyle = '#f05b37';
  g.lineWidth = 2.2;
  g.strokeRect(3, 3, 139, 52);
  g.lineWidth = .94;
  g.strokeRect(6.5, 6.5, 132, 45);
  g.lineWidth = 3.86;
  for (const [k, idx] of [[1, 19], [7, 43], [5, 81], [9, 105]]) {
    g.save();
    g.translate(idx, 13 + rand() * 1.15);
    g.stroke(new Path2D(digit[k]));
    g.restore();
  }
  for (const y of [22, 35]) circle(g, 72.5, y, 2.36);
  wear(card, .21, .86);
  await card.save('time', 94);
}
// Re-set the two lines by hand. The missing I is an open door. A shadow is
// cast through the baseline onto the service stairs.
{
  const card=paper(382,260,3), {g}=card;
  for(const [text,x,y,advance] of [['LAST',14,9,[63,79,66,72]], ['LIGHT',42,130,[66,46,78,81,71]]]) {
    let left=x;
    const chalk=g.createLinearGradient(left,y,left+11,y+115);
    chalk.addColorStop(0,'#e8dbc6');chalk.addColorStop(.21,'#fff8de');
    chalk.addColorStop(.64,'#eadfc3');chalk.addColorStop(.91,'#d0b998');chalk.addColorStop(1,'#a68769');
    for(const [i,c] of [...text].entries()) {
      g.save();g.translate(left,y+rand()-.5);g.rotate(.008*(rand()-.5));
      const [width,path]=cuts[c];
      const glyph=new Path2D(path);g.fillStyle=chalk;
      g.fill(glyph,'evenodd');g.clip(glyph,'evenodd');
      for(let k=0;k<195;k++){
        const u=rand()*width,top=rand()*105;
        rule(g,k%5?'#6d44231b':'#fffbe74c',.1+rand()*1.2,u,top,u-.9,top+rand()*73);
      }
      if(c==='I'){
        g.fillStyle='#191618';g.fill(new Path2D('M6 48L21 58V111L6 117Z'));
        g.fillStyle='#ffc76b';g.fillRect(21,58,7,57);
        g.fillStyle='#e7c68c';circle(g,18,86,1.2);
        for(let n=0;n<6;n++)rule(g,'#151115',1.8,0,112+2*n,34,112+2*n);
      }
      g.restore();left+=advance[i];
    }
  }
  g.fillStyle='#ecd4a5';g.fill(new Path2D('M128 242L136 241L145 257L119 257Z'));
  for(let n=0;n<4;n++)rule(g,'#181414',1.6,117,245+3*n,146,245+3*n);
  const a=313,b=72;
  g.save();g.translate(a,b);g.rotate(-.16);
  for(let n=0;n<60;n++){
    rule(g,n%5?'#de9b6580':'#d4a879',n%5?.8:2.4,0,-43,0,n%5?-41:-36);
    g.rotate(Math.PI/30);
  }
  g.fillStyle='#d84228';circle(g,0,0,33.4);
  g.globalCompositeOperation='destination-out';circle(g,7,-6,30.8);
  g.globalCompositeOperation='source-over';
  rule(g,'#c33b21',1.6,4,22,-1,-39);
  rule(g,'#f3d190',1.15,0,2,0,-25);
  circle(g,0,0,2.9);g.restore();
  wear(card,.147,.94);
  g.globalCompositeOperation='destination-out';
  for(let j=0;j<240;j++) {
    const x=rand()*366,y=j%2?126:248;
    rule(g,'#834313bd',rand()*1.6,x,y,x+.4,y-rand()**5*18);
  }
  for(const [x,y,dx,dy] of [[0,118,162,-47],[245,195,123,-44],[156,137,236,-33],[235,53,146,-56],[11,74,172,3],[41,220,173,-46]]){
    rule(g,'#942d18bd',1.17,x,y,x+.6*dx,y+dy*.6,x+.67*dx,y+dy*.69,x+dx,y+dy);
  }
  await card.save('title',90);
}
{
  // A dry stroke from a grease pencil. Tint with the item colour in CSS.
  const card=paper(397,54,1.7),{g}=card;
  for(let j=0;j<397;j++){
    const y=25+(rand()+rand()-1)*21,lean=rand()*3;
    const x=rand()**2*96+Math.abs(y-26)*.8,end=394-(rand()**2*165+Math.abs(y-24)*3);
    rule(g,j%3?'#eae3d42b':'#fff6e864',.2+rand()**2*3.5,x,y+lean,(x+end)*.4,y+1,end,y+rand()*7-6);
  }
  wear(card,.21,.8);
  await card.save('drybrush',80);
}
{
  // The minute hand points at the current action, red silk through the pivot.
  const card=paper(110,30,3),{g}=card;
  const edge=g.createLinearGradient(0,7,2,25);
  edge.addColorStop(0,'#a76434');edge.addColorStop(.37,'#ffdf94');
  edge.addColorStop(.54,'#ffe6ae');edge.addColorStop(.58,'#aa6840');edge.addColorStop(1,'#f5c37d');
  g.fillStyle=edge;
  g.fill(new Path2D('M0 15L24 13L33 10L51 12L89 11L109 15L89 19L51 18L33 20L24 17Z'));
  circle(g,33,15,11);g.fillStyle='#2a1812';circle(g,33,15,8);
  g.fillStyle='#fac77d';circle(g,33,15,4);
  rule(g,'#e15332',1.9,0,27,14,21,21,22,31,16,35,16,47,20,52,24);
  rule(g,'#f16042',1.3,13,11,26,13,35,14,55,5);
  await card.save('hand',95);
}
{
  // Black book cloth. Fine cross-threads catch the upper left light, with
  // irregular groups of abraded fibres along the direction of the weave.
  const plate = paper(384,384,1);
  const { g, width, height } = plate;
  g.fillStyle = '#161919';
  g.fillRect(0, 0, width, height);
  for (let i = 0; i < width; i += 2) {
    rule(g, '#caa27310', .64 + rand(), 0, i, width, i);
    rule(g, '#05050440', .5 + rand(), i, 0, i, height);
  }
  for (let j = 0; j < 180; j++) {
    const x = rand() * width, y = rand() * height;
    for (let f = 0; f < 16; f++) {
      const u = x + rand() ** 2 * 23;
      const v = y + rand() * 5;
      rule(g, f % 5 === 0 ? '#0d0f104c' : '#ebd4ac12', .42, u, v, u + rand() ** 3 * 12, v - .5);
    }
  }
  await plate.save('linen', 85);
}

{
  // Backlit flecks of ash across the gap between the cover and the world.
  const sheet=paper(1152,756,1), {g}=sheet;
  for(let i=0;i<235;i++){
    const x=rand()*1152,y=rand()*756, radius=.2+rand()**6*3.6;
    g.save();
    g.globalAlpha=.13+rand()*.74;
    g.translate(x,y);g.rotate(rand()*3.14);g.scale(1,.46+rand()*.7);
    const glow = g.createRadialGradient(0,0,0,0,0,radius*4);
    glow.addColorStop(0,'#fff2c8');
    glow.addColorStop(.16,'#ffca7a8c');
    glow.addColorStop(.34,'#ffa54038');
    glow.addColorStop(1,'#e7933300');
    g.fillStyle=glow;circle(g,0,0,radius*4);g.restore();
  }
  await sheet.save('cinders',85);
}

// Keep the HUD legible at a glance, with or without colour vision. The two
// movements are deliberately different in silhouette. Brass covers the bezel.
{
  const card=paper(208,106,2),{g}=card;
  for(const night of [false,true]){
    const edge=night?'#c1dfee':'#ffd189',mid=night?'#779dbb':'#c79650';
    g.save();g.translate(night?156:52,57);
    for(const [r,c] of [[48,'#0d1113c9'],[46,mid],[44,'#1d1718'],[41,edge],[40,'#191816'],[37,'#0b1114']]){
      g.fillStyle=c;circle(g,0,0,r);
    }
    g.strokeStyle=edge;g.lineWidth=2.6;g.beginPath();g.arc(-.5,-1,44.3,3.68,5.03);g.stroke();
    for(let i=0;i<60;i++){
      rule(g,i%5?mid:edge,i%5?.85:2,0,-39,0,i%5?-36:-32);
      g.rotate(Math.PI/30);
    }
    g.fillStyle=edge;
    if(night){
      g.fill(new Path2D('M-5 -22A24 24 0 1 0 22 11A22 22 0 0 1-5 -22 M12 -21L14 -15L20 -13L14 -11L12 -5L10 -11L4 -13L10 -15Z'));
    }else{
      circle(g,0,0,12);
      for(let i=0;i<12;i++){
        g.fill(new Path2D(i%2?'M0 -25L2 -16L-2 -16Z':'M0 -29L3 -16L-3 -16Z'));
        g.rotate(Math.PI/6);
      }
    }
    g.fillStyle='#201817';g.fillRect(-8,-49,16,6);
    g.fillStyle=mid;g.fillRect(-6,-51,12,5);
    rule(g,edge,1,-6,-51,6,-51);
    rule(g,'#b94325',3,9,38,5,46,-5,48,-15,44);
    g.restore();
  }
  await card.save('hours',95);
}
{
  const card=paper(56,64,2),{g}=card;
  for(const [n,tint]of['#5c5146','#ffcd6b'].entries()){
    g.save();g.translate(14+n*28,32);
    const metal=g.createLinearGradient(-12,-26,12,15);
    for(const [i,c]of['#462b19','#d59751','#ffe3a1','#674122','#dfac65','#291915'].entries())metal.addColorStop(i/5,c);
    g.fillStyle='#121112';g.fill(new Path2D('M-11 -26L-7 -31H7L11 -26V27L7 30H-8L-11 26Z'));
    g.fillStyle=tint;g.fillRect(-7,-18,14,36);
    if(n){
      g.fillStyle='#fff5c8';g.fillRect(-2,-14,4,28);
      rule(g,'#fff6e2',1.8,-5,-15,-5,7);
    }else{
      rule(g,'#171310',3,6,-8,-2,-2,2,3,-7,10);
    }
    g.fillStyle=metal;
    for(const y of[-27,17]){
      g.fillRect(-10,y,20,10);
      rule(g,'#231b17',1,-10,y+6,10,y+6);
    }
    g.restore();
  }
  await card.save('fuses',94);
}

// Knurled thumb wheels. Transparent centres keep sight lines through the pad.
{
  const wheel=paper(100,100,2), {g}=wheel;
  g.save();g.translate(50,50);
  const brass=g.createLinearGradient(-37,-44,32,45);
  ['#6e3427','#fff6bc','#c3a675','#a88658','#efcb94','#754b39'].forEach((c,i)=>brass.addColorStop(i/5,c));
  for(const [r,w,start,end] of [[48,1.6,0,6.28],[44,1,1.63,5.83],[42,2.2,-2.91,-1.42],[42,2,.34,1.51]]){
    g.beginPath();g.arc(0,0,r,start,end);g.strokeStyle=brass;g.lineWidth=w;g.stroke();
  }
  for(let i=0;i<48;i++) {
    rule(g,brass,i%4?1:2,0,-47,0,i%4?-44:-39);
    g.rotate(Math.PI/24);
  }
  g.restore();
  wear(wheel,.04,.69);
  await wheel.save('thumbwheel',92);
}
