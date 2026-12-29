// F3M • 17:59:57. The tape deck owns the timecode, dialogue and tracking.
export function drawScene(c, t, reduced) {
  const { sin, cos, abs, PI } = Math;
  const mix = (a, b, k) => a + (b - a) * k;
  function cue(a, b) {
    const k = Math.max(0, Math.min(1, (t - a) / (b - a)));
    return k * k * (3 - 2 * k);
  }
  let seed = 1739;
  const rand = () => (seed = seed * 16807 % 2147483647) / 2147483647;
  const air = reduced ? 0 : t;
  function path(x, y, ...p) {
    c.beginPath(); c.moveTo(x, y);
    for (let i = 0; i < p.length; i += 2) c.lineTo(p[i], p[i + 1]);
  }
  function fill(color, ...p) { path(...p); c.fillStyle = color; c.fill(); }
  function line(color, width, ...p) { path(...p); c.strokeStyle = color; c.lineWidth = width; c.stroke(); }
  function box(color, ...p) { c.fillStyle = color; c.fillRect(...p); }
  function oval(color, x, y, w, h) {
    c.beginPath(); c.ellipse(x, y, w, h, 0, 0, 2 * PI); c.fillStyle = color; c.fill();
  }
  function ramp(x, y, X, Y, ...colors) {
    const g = c.createLinearGradient(x, y, X, Y);
    colors.forEach((color, i) => g.addColorStop(i / (colors.length - 1), color));
    return g;
  }
  function mist(x, y, w, h, color) {
    c.save(); c.translate(x, y); c.scale(w, h);
    const g = c.createRadialGradient(0, 0, 0, 0, 0, 1);
    g.addColorStop(0, color); g.addColorStop(1, color.slice(0, 7) + '00');
    box(g, -1, -1, 2, 2); c.restore();
  }
  c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
  // Cut on the deck's loss of sync. After the last call, hold on the same
  // stile and hand, not a second drawing of the ticket over the recording.
  const detail = t >= 7.8;
  c.save();
  if (detail || (!reduced && t >= 2.42 && t < 4.82)) {
    const zoom = detail ? 6.9 : 2.4;
    c.translate(320, 180); c.scale(zoom, zoom);
    c.translate(detail ? -402 : -321, detail ? -174 : -151);
  }
  const ink = '#081517', steel = '#53706b', gold = '#ffd992';
  const vx = 290, vy = 64;
  box(ramp(0, 0, 0, 260, '#081718', '#364845', '#865833', '#152727'), 0, 0, 640, 360);
  fill(ramp(0, 86, 0, 360, '#ffd486', '#987245', '#414944', '#152a2c', '#091617'), vx, vy, 800, 360, -220, 360);
  mist(280, 216, 146, 241, '#ffba6092');
  for (let i = -5; i <= 5; i++) {
    line('#08171a70', 1, vx, vy, vx + i * 86, 360);
    line('#fbce822b', 1, vx, vy, vx + i * 86 + 2, 360);
  }
  for (let y = 104; y < 360; y = vy + (y - vy) * 1.29) {
    line('#08141580', 1.3, 0, y, 640, y); box('#f0cf9623', 0, y + 1, 640, 1);
  }
  for (let i = 0; i < 240; i++) {
    const x = 277 + (rand() - rand()) * 210, y = 103 + rand() * 253;
    box(i % 3 ? '#ffd79228' : '#051a1b38', x, y, rand() * 33, rand() * 1.8);
  }
  // Project walls, conduit and lintels from the same high vanishing point.
  for (const side of [-1, 1]) {
    c.save(); c.translate(vx, vy); c.scale(side, 1);
    const w = side < 0 ? 126 : 150, far = 3.1;
    fill(ramp(0, 0, 365, 0, '#d69a5d', '#4c5b50', '#183637', '#071419'), 0, 0, w * far, -30 * far, w * far, 168 * far);
    fill('#041b1f87', 0, 0, w * far, 71 * far, w * far, 168 * far);
    for (const [a, b, col] of [[67,74,'#883d2c'],[74,76,'#dab17e77'],[153,168,ink],[-23,-14,ink],[-23,-22,steel],[-8,-5,ink]])
      fill(col, 0, 0, w * far, a * far, w * far, b * far);
    for (const k of [.22,.33,.49,.7,1,1.42,2.03]) {
      c.save(); c.scale(k, k);
      box('#0c1d1def', w - 6, -31, 14, 201);
      box('#c0af81a3', w - 6, -26, 2, 191);
      box('#172627', -1, -35, w + 5, 9); box('#829183', 0, -26, w, 1);
      fill('#051215ac', w + 11, 3, w * 1.31, 4, w * 1.31, 218, w + 11, 182);
      line('#72857a88', 2, w + 13, 179, w + 13, 4, w * 1.3, 5);
      box('#a8966b', w + 20, 92, 3, 10);
      box('#101d1b', w - 11, 37, 12, 27);
      box(k === 1 ? '#ff7244' : '#ffc884', w - 10, 40, 7, 14);
      mist(w - 7, 46, 42, 57, k === 1 ? '#e4482799' : '#ffb34473');
      c.restore();
    }
    for (const d of [23, 56, 67, 73, 103]) {
      line(ink, 4, 0, 0, d * far, -30 * far);
      line('#5d726780', 1, 0, 0, d * far, -30 * far + 2);
    }
    fill('#081819', 0, 0, w * far, 93 * far, w * far, 101 * far);
    line('#91a594', 1.3, 0, 0, w * far, 93 * far);
    c.restore();
  }
  for (const k of [.29,.51,.84,1.32,1.97]) {
    box(ink, vx - 39*k, vy - 31*k, 78*k, 8*k);
    box('#e2efce', vx - 34*k, vy - 26*k, 68*k, 2*k);
    mist(vx, vy - 25*k, 67*k, 12*k, '#c5ffe55e');
  }
  box('#102725', 259, 27, 62, 18); box('#83edbe', 264, 31, 52, 9);
  mist(290, 34, 72, 28, '#57ffc55e');
  mist(284, 103, 153, 138, '#ff9e3df5'); mist(274, 115, 79, 99, '#fff2b9');
  for (let i = 0; i < 26; i++) {
    const x = 173 + rand() * 243, y = 50 + rand() * 143;
    mist(x + 23 * sin(i + air * .63), y + 12 * cos(i + air), 45 + rand()*63, 14 + rand()*39,
      i % 3 ? '#fcd29343' : '#37443f48');
  }
  // A spring closer nearly wins. The free edge swings towards the camera.
  const catchDoor = cue(2.26, 3.15), turn = cue(1.1, 1.51), back = cue(1.33, 2.31);
  const angle = 1.06 - .57 * cue(.38, 2.26) + .91 * catchDoor;
  const edge = 438 - 146 * cos(angle), drop = 53 * sin(angle);
  const gx = 285 - 85 * cue(-.35, 1.19) + 70 * back + 80 * catchDoor;
  const gy = 244 + 49 * cue(-.35, 1.19) - 41 * back + 20 * catchDoor;
  const reach = cue(1.92, 2.29), shout = cue(5.64, 6.11) - cue(7.12, 7.77);
  const beckon = cue(2.85, 3.26) - cue(4.06, 4.82);
  const latchY = 138 + drop*.44;
  const hookX = edge - 4, hookY = latchY + 10;
  function door() {
    fill('#05141488', 438, 232, edge, 232 + drop, edge + 88, 360, 639, 360);
    c.save();
    // Local u runs from hinge to latch; project the top and sill separately.
    const p = (u, v) => [mix(438, edge, u), 38 + v * 194 + u * drop * (1.15*v - .15)];
    const panel = (color, a, b, d, e) => fill(color, ...p(a,b), ...p(d,b), ...p(d,e), ...p(a,e));
    panel(ramp(edge, 60, 438, 191, '#a65737', '#64342a', '#291f1c', '#533128'), 0,0,1,1);
    panel('#1e1614', .98,0,1.055,1); panel('#ffcb77', 1.045,.01,1.06,.98);
    panel('#492721', .09,.05,.93,.96); panel('#854630', .11,.06,.92,.95);
    panel(ramp(400, 71, 384, 260, '#682e23','#301f1b'), .12,.066,.92,.945);
    panel(ink, .34,.13,.78,.433); panel('#e9a253', .38,.15,.74,.41);
    panel('#ffe292', .42,.16,.68,.405);
    for (let i = 0; i < 8; i++) line('#553c2d88', .85, ...p(.38,.15+i*.03), ...p(.74,.2+i*.03));
    panel('#192222', .12,.498,.96,.57); panel('#8e8268', .14,.503,.99,.527);
    panel('#ffd18d', .14,.503,.99,.509); panel('#242625', .11,.8,.92,.948);
    for (const v of [.06,.46,.91]) box('#926442', 434, 38 + 194*v, 8, 15);
    line('#101917', 4, 414, 32, 393, 38, ...p(.53,.05));
    // The turned-down end of the push bar protrudes beyond the door leaf.
    box(ink, edge, latchY-4, 7, 18);
    box(ramp(edge,0,edge+6,0,'#b5814d','#67503a','#382c26'), edge, latchY-4, 6, 17);
    oval(ink, edge+4,latchY+11,.85,.85);
    line(ink, 3.5, edge+2,latchY+7, hookX,hookY, hookX-1,hookY-3);
    line(gold, 1.4, edge+2,latchY+6, hookX,hookY-1, hookX-1,hookY-3);
    c.restore();
  }
  // Local origin is the loop, first on the coat and then on the bar. The
  // carrier can swing below it without the eyelet skating along the door.
  function ticket(x, y, tilt, size) {
    c.save(); c.translate(x,y); c.rotate(tilt); c.scale(size/4,size/4);
    fill('#150e11a8', -53,9, 50,6, 56,13, 56,77, 49,84, -52,84);
    fill(ramp(-50,4,38,81,'#ff5640','#c3211c','#731716'),
      -52,10, -45,3, 46,3, 52,9, 52,71, 45,79, -52,79);
    line('#ff9a6c', 1.6, -52,76, -52,10, -45,3, 45,3);
    fill('#ee5940', 41,79, 52,67, 52,72, 45,79);
    for (const dx of [-48,-36]) {
      fill('#611813', dx,63, dx+9,26, dx+18,26, dx+9,63);
      fill(ramp(0,23,0,61,'#ffdb88','#fff2af','#cb8b39'), dx,60, dx+9,23, dx+17,23, dx+8,60);
    }
    box('#68170f', -17,19,65,54);
    box(ramp(-18,16,33,75,'#fff2c1','#f7d487','#cd995a'), -18,17,65,54);
    box('#88562b', -15,32,59,1);
    c.fillStyle = '#241916'; c.textAlign = 'center'; c.textBaseline = 'middle';
    c.font = 'bold 9px monospace'; c.fillText('MAINTENANCE',14.5,25,60);
    c.font = 'bold 35px monospace'; c.fillText('052',14.5,53,60);
    oval(gold,0,10,5,5); oval(ink,0,10,3,3);
    line('#493224', 4, 0,10, -3,1, 0,-3, 4,0, 3,4);
    line('#fff0ad', 2, 0,10, -3,1, 0,-3, 4,0);
    c.restore();
  }
  // Figures use boot-relative coordinates. Pose the reaching arm in screen
  // space so the palm stays planted even as the nearer stile foreshortens.
  function person(x, y, scale, phase, id, speed = 1) {
    if (reduced) speed *= .55;
    const gary = id === 0, stride = sin(phase) * speed;
    // Only the returning worker makes contact with the latch. Everyone else
    // carries both arms in their own moving frame, even in the foreground.
    const hold = gary ? reach : 0, call = gary ? shout : 0, wave = gary ? beckon : 0;
    // He sees the door closing before his feet reverse; brace into the pull.
    const face = gary ? cue(.91,1.28) * 2 - 1 - 2 * (cue(2.83,3.31) - cue(4.46,5.08) + call) : -1;
    const lean = gary ? 8 * (2*turn - 1) + 3 * hold + 5 * (hold - catchDoor) : -12;
    const bob = reduced ? 0 : 3 * abs(stride) + (gary ? hold * sin(air * 4) : 0);
    const coat = gary ? '#203a40' : ['','#392925','#243537','#4c4132'][id];
    const rim = gary ? '#ffda89' : '#e8a757';
    c.save(); c.translate(x, y); c.scale(scale, scale);
    fill('#04121482', -14, -3, 12, -3, (x-vx)*.85+23, 130, (x-vx)*.85-34, 130);
    mist(0, -1, 36, 6, '#041110df');
    for (const s of [1,-1]) {
      const foot = s * (6 + 20 * stride + (gary ? 11*hold : 0));
      const lift = Math.max(0, -s*cos(phase)) * 15 * speed;
      const knee = foot*.52 + (gary ? 2*turn-1 : -1) * (4 + lift*.73);
      line('#0a1417', 13, s*6, -68+bob, knee, -36-lift*.4, foot, -7-lift);
      line('#36403b', 2, s*6-5, -66+bob, knee-5, -35-lift*.4, foot-5, -10-lift);
      const toe = gary ? 2 * turn * (s > 0 ? 1 : 1-hold) - 1 : -1;
      fill('#071114', foot-6,-10-lift, foot+6,-10-lift, foot+6,-1-lift, foot-6,-1-lift);
      fill('#071114', foot,-9-lift, foot+12*toe,-6-lift, foot+13*toe,-1-lift, foot,-1-lift);
    }
    c.translate(0, bob);
    const arm = (s, ex, ey, hx, hy) => {
      const sx = lean + s*12;
      line(ink, 13, sx,-104, ex,ey, hx,hy);
      line(coat, 8, sx-1,-105, ex-1,ey-1, hx,hy-1);
      line('#bd8c578f', 1.6, sx-3,-109, ex-3,ey-4, hx,hy-4);
      oval('#432f24', hx, hy, 5, 6); line(rim, 1.4, hx-4, hy-2, hx-2,hy-5, hx+2,hy-5);
      if (gary && s === 1 && hold > 0) {
        // Fold the cuff and fingers around the narrow brass return.
        c.save(); c.translate(hx,hy); c.globalAlpha *= hold;
        line(ink, 3, -10,-3, -5,6); line('#afbea1', 1.6, -10,-3, -5,6);
        fill('#805037', -5,-2, -2,-5, 4,-5, 5,2, -1,5, -4,4);
        for (let i = 0; i < 4; i++) {
          const v = i*2.2-4, tip = i === 3 ? 4 : 6;
          line('#39251e', 2.3, 0,v+.7, tip-1,v+.7, tip,v+1.8);
          line('#c48752', 1.7, 0,v, tip-1,v, tip,v+1);
          line(rim, .5, 1,v-.6, tip-1,v-.6);
        }
        line('#a86b42', 2.6, -4,1, -2,-2, 1,-3);
        line(rim, .6, -4,0, -2,-3, 1,-4);
        c.restore();
      }
    };
    const handX = (edge-1-x)/scale, handY = (latchY-y)/scale - bob;
    arm(1, mix(19-15*stride, (handX+24)/2, hold), mix(-85,handY+8,hold),
      mix(10-24*stride,handX,hold), mix(-65-12*abs(stride),handY,hold));
    fill(ramp(-19,0,19,0,coat,ink,coat), -16,-63, lean-18,-101, lean-14,-112, lean-3,-116,
      lean+12,-113, lean+18,-106, 14,-78, 17,-62, 4,-59);
    line(rim, 1.6, -16,-66, lean-18,-102, lean-14,-112, lean-4,-115);
    line('#ffffff19', 2, -11,-79, 7,-75, -7,-74);
    if (gary) {
      line('#adc2aa', 3, lean-16,-102, lean+14,-103);
      box(ink,-16,-72,32,7); box('#a79265',-3,-71,6,4); box('#0c181b',-15,-77,8,16);
      // The pass swings out as he stops short. Its loop catches under his
      // palm; the cord pays out from his coat as the spring door reopens.
      const snag = cue(1.98,2.29);
      const pinX = lean+3, pinY = -100;
      const tx = mix(pinX, (hookX-x)/scale, snag);
      const ty = mix(pinY, (hookY-y)/scale-bob, snag);
      const slack = snag * (18 - 7*catchDoor);
      const cord = [pinX,pinY, mix(pinX,tx,.32),mix(pinY,ty,.32)+slack,
        mix(pinX,tx,.63),mix(pinY,ty,.63)+slack*.85, tx,ty];
      line(ink, 2.5, ...cord); line('#cc4530', 1.3, ...cord);
      oval(gold,pinX,pinY,1.5,1.5);
      const swing = reduced ? 0 : .16*stride*(1-snag) - .5*sin(PI*snag) + .29*sin(PI*catchDoor);
      ticket(tx,ty,.1+swing,mix(.86,1/scale,snag));
    }
    c.save(); c.translate(lean + face*3, -126 - call*2);
    c.rotate(face * (.14 - call*.32));
    box('#151c1b',-6,5,13,13); oval('#101a1b',0,0,10,12);
    fill('#392c25',face*4,-5,face*9,-4,face*12,2,face*9,3,face*8,10,face*3,10);
    line('#d69053', 1.2, face*9,-4, face*12,2, face*9,3);
    if (gary) {
      fill('#08181c', -12,-5,-11,-13,-5,-16,8,-16,13,-12,11,-5);
      line(rim, 1.7, -12,-7,-11,-13,-5,-16,8,-16);
      line('#55706b', 2.8, -11,-7,11,-7);
      line('#081317', 4, -10,-4,10,-4,face*21,-2);
      line('#c6995f', 1, face*9,-6,face*21,-4);
    } else {
      oval('#1c1b19',0,-5,11,9); if (id === 2) oval('#221e1b',9,-2,6,8);
    }
    c.restore();
    arm(-1, -19+16*stride-17*wave-10*call, -84-7*wave-14*call,
      lean-11+24*stride-49*wave-6*call, -65-15*abs(stride)-34*wave-55*call);
    c.restore();
  }
  // Stagger the traffic so the reversal, first shout and wait read clearly.
  const crowd = [];
  for (const [i, arrival] of [-.68,.43,2.36,3.87,5.53].entries()) {
    const depth = Math.exp((t-arrival)*.59);
    if (depth < .16 || depth > 2.85) continue;
    const x = vx - (43 + 15*(i%2))*depth - 96*Math.max(0,depth-1) + sin(air*9+i)*depth*3;
    const y = vy + 169*depth;
    crowd.push({ y, draw: () => {
      c.save(); c.globalAlpha *= Math.min(1,(depth-.16)*2.1);
      person(x,y,depth*(i%2 ? .87 : .95),t*9.6+i*3,1+i%3); c.restore();
    }});
  }
  for (const a of crowd) if (a.y < 232) a.draw();
  door();
  for (const a of crowd) if (a.y >= 232 && a.y < gy) a.draw();
  person(gx,gy,(gy-vy)/181,t*8.7,0,(1-cue(2.83,3.27))*(1-.87*sin(PI*turn)));
  for (const a of crowd) if (a.y >= gy) a.draw();
  mist(97, 297, 139, 45, '#48696045'); mist(506, 294, 177, 44, '#43635742');
  c.restore(); // back to full frame for the camera falloff
  const vignette = c.createRadialGradient(308,159,119,308,159,355);
  vignette.addColorStop(0,'#00141600'); vignette.addColorStop(1,'#010a0ee6');
  box(vignette,0,0,640,360);
  c.restore();
}
