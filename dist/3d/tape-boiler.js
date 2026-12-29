// B2 • 17:59:54. Everything, including the grip and the vapour, seeks with the tape.
export function drawScene(c, t, reduced) {
  const { PI, sin, cos } = Math, tau = PI * 2;
  const ease = (a, b) => {
    const u = Math.min(1, Math.max(0, (t - a) / (b - a)));
    return u * u * (3 - 2 * u);
  };
  const fall = ease(5.88, 6.55), pressure = 1 - fall;
  const turn = .23 * ease(2.25, 3.14) + .51 * ease(3.38, 4.82) + .26 * ease(5.03, 6);
  const motion = reduced ? 0 : t;
  let seed = 731;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function paint(g, colors) {
    colors.forEach((v, i) => g.addColorStop(i / (colors.length - 1), v));
    return g;
  }
  const grad = (x,y,w,h,...colors) => paint(c.createLinearGradient(x,y,x+w,y+h), colors);
  function box(x,y,w,h,color) {
    c.fillStyle = color; c.fillRect(x,y,w,h);
  }
  function disc(x,y,r,color) {
    c.beginPath(); c.arc(x,y,r,0,tau); c.fillStyle = color; c.fill();
  }
  function haze(x,y,r,color) {
    disc(x,y,r,paint(c.createRadialGradient(x,y,0,x,y,r), [color,color.slice(0,7)+'00']));
  }
  function stroke(color,w) { c.lineWidth = w; c.strokeStyle = color; c.stroke(); }
  function ring(x,y,r,w,color,a=0,b=tau) {
    c.beginPath(); c.arc(x,y,r,a,b); stroke(color,w);
  }
  function path(color,w,x,y,...p) {
    c.beginPath(); c.moveTo(x,y);
    for (let i=0; i<p.length; i+=2) c.lineTo(p[i],p[i+1]);
    if (w) stroke(color,w);
    else { c.closePath(); c.fillStyle = color; c.fill(); }
  }
  function bolt(x,y,r=3) {
    disc(x+1,y+2,r+1,'#050e10'); disc(x,y,r,'#455049');
    ring(x,y,r,.9,'#d8ac74',3.6,5.2);
  }
  const metal = ['#0a1719','#526461','#364643','#192929','#081113'];
  function pipe(x,y,w,h,vertical=true) {
    box(x+5,y+6,w,h,'#030a0ca6');
    box(x,y,w,h,grad(x,y,vertical?w:0,vertical?0:h,...metal));
    box(x+w*.18,y+h*.18,vertical?1:w*.8,vertical?h*.8:1,'#f2be733d');
  }
  c.save();
  c.globalAlpha = 1; c.globalCompositeOperation = 'source-over';
  c.lineCap = c.lineJoin = 'round';
  box(0,0,640,360,grad(0,0,0,360,'#0b1517','#304342','#0c1d20','#03090b'));
  for (const x of [19,134,253,391,594]) {
    box(x,0,6,360,'#050f13'); box(x+6,0,1,360,'#70807a');
    for (let y=21;y<360;y+=59) bolt(x+3,y);
  }
  for (const [x,w] of [[-24,60],[46,14],[158,82],[261,27],[604,42]]) {
    pipe(x,0,w,360);
    for (const y of [32,248]) pipe(x-6,y,w+12,17);
  }
  pipe(0,51,407,18,false);
  for (const x of [37,149,244,376]) pipe(x,47,9,26);
  c.beginPath(); c.moveTo(95,96); c.bezierCurveTo(107,-35,304,99,388,-15); stroke('#030909',6);
  c.beginPath(); c.moveTo(95,95); c.bezierCurveTo(107,-36,304,98,388,-16); stroke('#776445',1);

  // Locked inspection hatch. A shape comes close to the wired glass for the reply.
  box(411,33,183,299,'#030b0d');
  box(417,38,171,282,grad(417,38,160,198,'#617067','#273b39','#081315'));
  box(427,48,151,264,'#050e10');
  const knock = [7.26,8.08,8.9].reduce((n,s) => n+ease(s,s+.06)-ease(s+.06,s+.24),0);
  c.save();
  if (!reduced) c.translate(pressure*.68*sin(52*t)+knock*2,knock);
  box(430,51,144,257,grad(432,51,82,236,'#273733','#495148','#18292a','#0a1215'));
  box(432,52,1,253,'#c58750'); box(436,304,134,2,'#f3ad62');
  for (const y of [78,245]) { pipe(557,y,26,24,false); pipe(570,y-3,9,31); bolt(562,y+10); }
  box(447,91,109,93,'#111b19'); box(450,94,103,86,'#796346');
  box(452,96,99,82,'#050e10');
  c.save(); c.beginPath(); c.rect(456,100,91,74); c.clip();
  box(456,100,91,74,grad(463,101,70,75,'#ffda8b','#b16d3e','#61483a'));
  const near = ease(4.85,5.65) - ease(6.72,7.88);
  c.globalAlpha = near*.91;
  const face = 551 - 44*near;
  haze(face,141,47,'#191717ff'); disc(face,136,19,'#231d19');
  path('#231d19',0,face-12,141,face+15,141,face+13,155,face+41,171,face+49,187,face-42,187,face-34,167,face-11,157);
  c.globalAlpha = 1;
  for (let i=375;i<625;i+=13) {
    path('#241e1b88',.85,i,99,i+76,175); path('#241e1b88',.85,i,99,i-76,175);
  }
  path('#ffdfa521',0,456,100,503,100,475,174,456,174);
  c.restore();
  for (const x of [441,562]) for (const y of [64,194,292]) bolt(x,y,2);
  pipe(442,208,16,36); disc(450,219,8,'#091113'); pipe(448,214,39,9,false);
  c.restore();
  path('#d1914938',0,435,307,570,307,624,360,371,360);
  box(454,42,96,14,'#0e1717'); box(462,49,80,6,'#ffdb95');
  for (let x=467;x<542;x+=14) box(x,47,2,10,'#59412b');
  haze(502,55,116,'#ffa44070');

  // Speaker pilot follows the three stresses of the warning, not the second voice.
  pipe(65,74,72,91); box(69,77,63,84,'#273431');
  disc(101,110,27,'#0a1010'); ring(101,110,28,2,'#716347');
  for (let y=-21;y<=21;y+=6) {
    const l=Math.sqrt(625-y*y); pipe(101-l,108+y,2*l,4,false);
  }
  const call = ease(1.2,1.26)-ease(1.48,1.56)+ease(1.57,1.66)-ease(1.95,2.05)+ease(2.06,2.14)-ease(2.54,2.71);
  disc(100,149,6,'#080d0c'); disc(100,149,4,'#723224');
  c.globalAlpha = call; disc(100,149,4,'#fff6c2'); haze(100,149,40,'#ff5e1ecc'); c.globalAlpha = 1;
  for (const x of [74,127]) for (const y of [82,155]) bolt(x,y,2);

  // Manifold, compression fittings and worn enamel.
  pipe(-6,207,392,51,false);
  for (const x of [50,72,282,298,369]) {
    pipe(x,199,13,67,false); bolt(x+6,206); bolt(x+6,258);
  }
  pipe(330,159,24,60); pipe(324,184,36,18); pipe(322,202,40,13);
  for (let i=0;i<420;i++) {
    const x=640*rand(), y=360*rand();
    box(x,y,1+rand()*4,rand()**5*34+1,i%4?'#04101138':'#cc98532e');
  }
  haze(282,91,204,'#ffb44935');
  c.save(); c.translate(342,126);
  disc(4,8,61,'#030b0cd9');
  disc(0,0,60,grad(-33,-50,66,100,'#f1c68c','#6e624d','#1a2424','#040b0b','#56605a'));
  disc(0,0,55,'#101b1b'); ring(0,0,52,2,'#997347');
  disc(0,0,49,grad(-26,-45,44,91,'#967044','#f4d695','#d2bb84','#847955'));
  ring(0,0,41,6,'#942d20',-.83,.69);
  for (let i=0;i<=40;i++) {
    c.save(); c.rotate(2.45+i*.113);
    path('#231e1b',i%5?1:2.4,44,0,i%5?40:35,0); c.restore();
  }
  c.textAlign='center'; c.font='bold 8px monospace'; c.fillStyle='#4b3926'; c.fillText('bar',0,29);
  c.save(); c.rotate(-.22-3.29*fall+(reduced?0:.036*pressure*sin(47*t)+.085*(ease(6.38,6.55)-ease(6.55,6.88))));
  path('#211715',0,-14,-3,7,-2.5,44,0,7,2.5,-14,3);
  path('#ac3621',1.6,6,0,42,0); c.restore();
  disc(0,0,6,'#171711'); bolt(0,0,3);
  ring(0,0,47,2,'#fffbd363',3.33,4.93);
  path('#fff7d522',0,-44,-18,-33,-34,-19,-43,21,41,7,46);
  c.restore();

  // Steam escapes the open joint, then clears the sight line to the hatch.
  const flow = 1 - .94*ease(6,7.67);
  c.save(); c.translate(385,225); c.rotate(-.58); c.scale(1,.35);
  c.globalAlpha = flow*.78; haze(48,0,69,'#fff6daca'); c.restore();
  for (let i=0;i<36;i++) {
    const u=(i/36+motion*.52)%1, x=385+u*142+u*24*sin(i*23+motion*3);
    const y=225-u*79-u*u*146+u*21*cos(i*7+motion*2);
    c.globalAlpha = flow*(1-u)*.52;
    haze(x,y,9+u*(68+25*sin(i*17)),i%3?'#c7e1dc99':'#ffdeb995');
  }
  c.globalAlpha = 1;

  // The hand stays on one spot of the rim through both heaves and the last pull.
  const grip = 4.48 - 1.99*turn;
  c.save(); c.translate(203,205); c.scale(.96,1);
  disc(0,0,45,'#101d1e'); ring(0,0,40,5,'#4d4c3d');
  for(let i=0;i<6;i++) {
    c.save(); c.rotate(grip+i*PI/3);
    path('#160e0c',15,0,4,73,4); path('#793426',12,0,0,73,0);
    path('#cf7445',2,12,-4,70,-4); c.restore();
  }
  ring(0,5,75,19,'#130e0d');
  ring(0,0,75,16,grad(-12,-75,24,146,'#de7645','#943324','#6b251c','#441c18'));
  ring(0,0,81,2,'#f0ae6d',3.33,5.77); ring(0,0,69,2,'#af5231',.34,2.87);
  for(let i=0;i<48;i++) {
    const a=grip+rand()*tau;
    ring(0,0,69+rand()*12,1+rand()*2,i%3?'#301a15a6':'#efb26b9c',a,a+rand()*.085);
  }
  ring(0,0,75,14,'#e4b86b',grip+.88,grip+.99);
  disc(0,0,20,'#351412'); disc(0,-3,17,'#99422c');
  c.rotate(grip); path('#221b16',0,-11,0,-6,-10,6,-10,11,0,6,10,-6,10); bolt(0,0,6);
  c.restore();

  const reach = ease(.38,1.14), release = ease(7.46,9.34);
  const hx = 203+72*cos(grip)-259*(1-reach+release);
  const hy = 205+75*sin(grip)+99*(1-reach+release);
  c.save(); c.translate(hx,hy); c.rotate(Math.atan2(342-hy,-42-259*(1-reach+release)-hx));
  path(grad(0,-34,0,68,'#091617','#203233','#52615a','#162627','#081313'),0,
    19,-17,68,-29,81,-25,123,-41,398,-60,398,68,138,48,85,35,65,36,22,19);
  path('#918464',3,42,19,70,25,86,22,124,36,209,40);
  for(const x of [56,87,131,162]) {
    path('#0a1618aa',0,x,-22,x+19,19,x+10,13,x+6,25);
    path('#7c826950',2,x+3,-20,x+21,18);
  }
  pipe(20,-22,24,45,false); box(33,-21,5,43,'#d2a7618c');
  path(grad(0,-21,0,43,'#201916','#544031','#917050','#38281e'),0,
    25,-15,9,-20,-12,-16,-19,6,-8,19,23,16);
  for(let i=0;i<4;i++) {
    const y=-15+i*9, x=-8-5*sin(i*.94);
    path('#231916',10,x,y,0,y+2); path('#876344',7,x,y-1,-2,y+1);
    path('#d19b66',1.6,x-1,y-3,x+4,y-2);
  }
  path('#36241d',12,16,11,4,16,-5,8); path('#a37a53',8,16,10,4,14,-5,7);
  c.restore();
  const shade = c.createRadialGradient(305,170,132,305,170,368);
  box(0,0,640,360,paint(shade,['#010a0c00','#020b0d33','#010608d6']));
  c.restore();
}
