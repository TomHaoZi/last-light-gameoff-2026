// West exchange, 17:59:50. The two lines signal together, but the only
// thing joining their plugs is wool. All motion is seekable in tape seconds.
export function drawScene(c, t, reduced) {
  const { sin, cos, exp, PI } = Math;
  const rise = (start, span) => {
    const u = Math.max(0, Math.min(1, (t - start) / span));
    return u * u * (3 - 2 * u);
  };
  // Meter follows the question, the wait, and the broken second plea.
  const syllable = (at, width) => exp(-(((t - at) / width) ** 2));
  const voice = .74 * syllable(1.19,.16) + .46 * syllable(1.48,.13)
    + .55 * syllable(2.1,.2) + .72 * syllable(2.51,.25)
    + .93 * syllable(4.81,.2) + .61 * syllable(5.15,.13)
    + syllable(5.73,.22) + .63 * syllable(6.06,.14) + .8 * syllable(6.81,.34);
  const call = rise(.94,.12) * (1 - rise(9.34,.18));
  const heat = call * (.72 + .21 * voice + .07 * rise(4.6,.12));
  let seed = 4159;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  function shade(g, stops) {
    stops.forEach((col, i) => g.addColorStop(i / (stops.length - 1), col));
    return g;
  }
  const metal = (y,h,...stops) => shade(c.createLinearGradient(0,y,0,y+h), stops);
  const pool = (x,y,r,...stops) => shade(c.createRadialGradient(x,y,0,x,y,r), stops);
  const brass = (y,h) => metal(y,h,'#ffdfa0','#b48950','#473322','#926a38','#3c3021');
  function box(x,y,w,h,fill) {
    c.fillStyle = fill; c.fillRect(x,y,w,h);
  }
  function disc(x,y,r,fill,ry=r) {
    c.fillStyle = fill; c.beginPath(); c.ellipse(x,y,r,ry,0,0,2*PI); c.fill();
  }
  function line(color,width,x,y,X,Y) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x,y); c.lineTo(X,Y); c.stroke();
  }
  function curve(color,width,x,y,a,b,d,e,X,Y) {
    c.strokeStyle = color; c.lineWidth = width;
    c.beginPath(); c.moveTo(x,y); c.bezierCurveTo(a,b,d,e,X,Y); c.stroke();
  }
  function screw(x,y) {
    disc(x+1,y+1,4,'#040b0b'); disc(x,y,3.4,brass(y-3,7));
    const a = rand()*PI;
    line('#201e18',1,x-2*cos(a),y-2*sin(a),x+2*cos(a),y+2*sin(a));
  }
  c.save();
  c.lineCap = 'round'; c.lineJoin = 'round'; c.textAlign = 'center';
  c.textBaseline = 'middle';
  box(0,0,640,360,'#03090a');
  c.save();
  c.transform(1,-.026,.042,1,-7,8);
  box(-20,-24,690,410,metal(0,360,'#191913','#40524a','#142828','#090e0e'));
  for (let x = -10; x < 665; x += 24) {
    box(x,-16,12,400,'#00060755'); box(x,-16,1,400,'#c3b77d2b');
  }
  // Cabinet lip, shadowed undercut and separate enamel jack strips.
  box(2,20,468,304,'#030909');
  box(7,15,456,292,brass(15,292));
  box(12,20,446,282,metal(20,282,'#121d1b','#415954','#17312e','#0d1b1b'));
  box(13,21,444,30,metal(21,30,'#72462b','#413222','#0c1413'));
  box(12,43,447,3,brass(43,3));
  for (let i=0;i<24;i++) box(135+i*13,26,8,10,'#0b110fd9');
  box(17,271,437,26,metal(271,26,'#020707','#1d3430','#0c1411'));
  for (const y of [59,166]) {
    box(119,y-4,334,107,'#030907');
    box(120,y,330,99,brass(y,100));
    box(122,y+2,326,94,metal(y,96,'#627067','#2d4640','#1a3534','#0d1d1d'));
    box(122,y+3,326,7,'#00090962');
    box(123,y+48,324,1,'#cfbb802e');
    box(123,y+49,324,2,'#061c1d');
    for (const x of [127,443]) for (const dy of [7,90]) screw(x,y+dy);
  }
  box(7,0,455,303,pool(243,38,290,'#ffb65548','#d7984d15','#040c1000'));
  // Worn lacquer stays fixed to the board, even when scrubbing backwards.
  for (let i=0;i<320;i++) {
    const x=15+rand()*430, y=21+rand()*277;
    box(x,y,1+rand()**5*22,.4+rand(),i%3 ? '#060e0c47' : '#ffe3a831');
    if (i%13===0) line('#8d502e68',1.5,x,y,x+2,y+rand()*14);
  }
  // A mechanical line meter and the dispatcher’s ticket in two hands.
  box(22,59,89,96,'#0c1412');
  disc(66,106,42,brass(64,84)); disc(66,106,38,'#151612');
  disc(66,106,34,pool(60,91,51,'#f7e5b1','#bbab80','#554831'));
  for (let i=-7;i<=7;i++) {
    const a=i*.13, r=i%2 ? 36 : 40;
    line(i>4?'#903421':'#3b3221',1.3,66+r*sin(a),125-r*cos(a),66+44*sin(a),125-44*cos(a));
  }
  const angle = -.86 + 1.54*voice + .15*call;
  line('#832717',1.7,66,125,66+41*sin(angle),125-41*cos(angle));
  disc(66,125,6,'#272119'); disc(66,124,3,brass(121,6));
  curve('#fffae484',2,38,98,43,79,65,71,82,82);
  c.save(); c.translate(66,210); c.rotate(-.107);
  box(-41,-46,93,107,'#000808a0');
  box(-45,-51,91,102,metal(-51,102,'#978053','#ebd39a','#b2a074','#776949'));
  for (let y=-31;y<50;y+=23) box(-42,y,85,1,'#5149316e');
  for (let y=-42;y<46;y+=9) disc(-41,y,1.3,'#4d482f');
  c.fillStyle='#33271c'; c.font='bold 15px monospace'; c.fillText('04 → 03',1,-18);
  c.rotate(.063); c.fillStyle='#753125'; c.font='italic bold 17px serif'; c.fillText('03 → 04',0,5);
  c.font='11px monospace'; c.fillText('17:59',10,29);
  box(-13,-56,26,12,brass(-56,12)); screw(0,-50); c.restore();

  function station(x,y,n,active) {
    const ly=y-44;
    // Ribbed amber glass in a hood; the brass drop folds down on a call.
    box(x-24,ly-16,48,31,'#091211');
    box(x-22,ly-14,44,26,brass(ly-14,26));
    box(x-19,ly-11,38,20,active ? metal(ly-11,20,'#e96e1a','#fff9bd','#ff9621') : '#372319');
    for (let k=-15;k<=15;k+=6) box(x+k,ly-11,1.6,20,'#4a260d9e');
    const h=22*cos((active ? call : 0)*2.02);
    box(x-21,ly+10-h,42,h,brass(ly+10-h,h));
    box(x-17,ly+10-h*.87,34,h*.74,'#241e18ba');
    box(x-7,ly+10-h*.59,14,h*.1,'#dabc79');
    box(x-24,ly+9,48,4,brass(ly+9,4));
    disc(x-10,y+3,19,'#030a09a6');
    disc(x-12,y,16,brass(y-16,32)); disc(x-12,y,13,'#101614');
    disc(x-12,y,10,metal(y-10,20,'#362a1d','#d2ae67')); disc(x-12,y,7.5,'#000505');
    box(x+6,y-11,25,23,'#171a13'); box(x+7,y-10,23,19,active?'#f8d895':'#9e9874');
    c.font='bold 15px monospace'; c.fillStyle='#211e16'; c.fillText(String(n).padStart(2,'0'),x+18.5,y);
    if (!active) return;
    c.save(); c.globalCompositeOperation='lighter'; c.globalAlpha=heat;
    disc(x,ly,79,pool(x,ly,79,'#ff9c32b8','#ff690e44','#e64d0000'));
    box(x-40,ly-1,80,2,pool(x,ly,40,'#fff7a8a0','#ffb84d00')); c.restore();
  }
  for (let i=0;i<5;i++) {
    station(151+67*i,132,10-2*i,i===3);
    station(151+67*i,239,1+2*i,i===1);
  }
  // Separate rubber leads vanish into the desk. Five and seven turns of yarn.
  function plug(x,y,side,turns) {
    const end=x+side*49;
    for (const [dx,w,color] of [[5,16,'#01050585'],[0,12,'#050909'],[-3,2,'#52605a']])
      curve(color,w,x+dx,y,x+dx, y+56,end+dx,270,end+dx,385);
    disc(x,y,12,brass(y-12,24));
    box(x-9,y,18,19,shade(c.createLinearGradient(x-9,0,x+9,0),['#141615','#55574b','#111917','#040909']));
    disc(x,y+18,9,'#0a100f',4);
    for(let i=0;i<turns;i++) {
      const b=y+6+i*1.9;
      line('#681f16',3,x-9,b,x+9,b-1.4*side);
      line('#ff7650',1.3,x-8,b-.7,x+4,b-.7-side);
    }
    curve('#be3822',2,x,y+15,x+side*13,y+26,x+side*9,y+27,x+side*16,y+32);
  }
  plug(340,132,1,5); plug(206,239,-1,7);
  const sag = reduced ? 0 : 1.4*sin(4*t);
  for (const [dy,w,color] of [[5,7,'#03080888'],[0,5,'#681c12'],[-1,3.2,'#ce3921'],[-2,1,'#ff9760']])
    curve(color,w,206,251+dy,274,268+dy+sag,322,219+dy,340,143+dy);
  c.save(); c.setLineDash([1,4]);
  curve('#ffaf796e',4,206,250,274,267+sag,322,218,340,142); c.restore();

  // Empty fork behind a suspended Bakelite receiver.
  box(472,29,132,266,metal(29,266,'#0b1313','#47605b','#243c3b','#091616'));
  box(476,35,124,253,pool(521,155,142,'#829285','#385451','#071112'));
  for (const y of [72,215]) {
    box(480,y,33,17,brass(y,17)); screw(487,y+8);
    for (const x of [491,504]) {
      line('#0d1818',9,x,y+8,x-6,y-12); line('#c0a478',3,x-2,y+7,x-8,y-12);
      disc(x-6,y-12,5,brass(y-17,10));
    }
  }
  for (let i=0;i<21;i++) {
    const y=i*4-16;
    curve('#030809',5,545,y,572,y-8,570,y+10,545,y+4);
    line('#6c7868',1,546,y-1,553,y-2);
  }
  const dt=Math.max(0,t-4.6);
  const rock=.127*sin(2.96*t+.47)*exp(-.14*t)+.104*sin(2.96*dt)*exp(-.42*dt);
  c.save(); c.translate(551,66); c.rotate(.067 + rock * (reduced ? .38 : 1));
  const handle = (color,width,offset) => curve(color,width,offset,24,offset+27,49,offset+27,145,offset,174);
  handle('#02080777',31,9); handle('#040909',30,0); handle('#14211f',23,-2);
  handle('#32413d',7,-8); handle('#8c9378',1.6,-11);
  box(-6,-6,12,28,'#101714');
  for(let i=0;i<5;i++) box(-7,i*3,14,2,brass(i*3,2));
  for (const side of [-1,1]) {
    c.save(); c.translate(0,side<0?26:170); c.rotate(side*.27);
    disc(4,6,29,'#00070687',23);
    disc(-3,0,26,metal(-21,42,'#829082','#27322e','#040908','#101b19'),21);
    box(-24,-22,20,44,metal(-22,44,'#c4b586','#273832','#050b0a','#172522'));
    disc(-22,0,13,'#050b0b',26); disc(-24,-1,12,metal(-26,52,'#a4a98f','#384541','#080e0e'),25);
    disc(-26,0,9,'#101816',21);
    for(let j=-2;j<=2;j++) for(let k=-1;k<=1;k++) disc(-26+k*4,j*6,1.3,'#010403',2.1);
    curve('#f5d4999e',1.5,-19,-21,-8,-23,5,-20,12,-15); c.restore();
  }
  c.restore();
  box(-20,321,700,68,metal(321,68,'#493d2b','#171b18','#030607'));
  box(-20,323,700,3,'#a2835340');
  c.restore();
  // Edge falloff and a weak travelling tracking seam, never overlaid titles.
  box(0,0,640,360,pool(307,166,369,'#00141600','#0010110a','#010709af'));
  if (!reduced) {
    const y=(t*58+302)%380-10;
    box(0,y,640,6,'#b6d7bd0a'); box(0,y+6,640,1,'#000a0c24');
    for(let i=0;i<16;i++) box((rand()*640+Math.floor(t*24)*31)%640,y+rand()*5,rand()*12,.65,'#ede4cb3d');
  }
  c.restore();
}
