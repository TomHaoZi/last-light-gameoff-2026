export const CLERK_CAPTURE_TIME = 1.44;
export const CLERK_REVIVAL_TIME = .84;

// The picture, hand poses and one-shot cues advance on the same game clock.
export const CLERK_CAPTURE_CUES = [
  { at: .27, name: 'mourning-bind' },
  { at: .88, name: 'mourning-floor' }
];

const beats = [
  [0, 'contact'], [.18, 'hold'], [.40, 'shroud'], [.66, 'fall'], [1.17, 'blackout']
];

const curve = (value, start, end) => {
  const t = Math.max(0, Math.min(1, (value - start) / (end - start)));
  return t * t * (3 - 2 * t);
};

// Accelerate and brake over the outer quarters of the turn. The middle
// follows a constant angular speed, even if the attack came from behind.
function turn(time) {
  const t = Math.max(0, Math.min(1, (time - .005) / .285));
  if (t < .25) return 8 * t * t / 3;
  if (t > .75) return 1 - 8 * (1 - t) ** 2 / 3;
  return (t - .125) / .75;
}

export function clerkCaptureFrame(state, reduced = false, time = state.lifeTimer) {
  if (!state.mourningCapture) return null;
  const side = state.mourningCapture.side;
  if (state.life === 'respawning') {
    const rise = curve(time, .14, .79);
    return {
      beat: 'revival', time, side, rise,
      veil: 1 - curve(time, .06, .37),
      caption: curve(time, .11, .26) * (1 - curve(time, .49, .81)),
      brace: curve(time, .16, .30) * (1 - curve(time, .45, .74)),
      stretch: .83 * (1 - rise) * (reduced ? .34 : 1)
    };
  }
  if (state.life !== 'dying') return null;

  let beat = 'contact';
  for (const [at, name] of beats) {
    if (time >= at) beat = name;
  }
  const reset = curve(time, 1.02, 1.28);
  const grip = curve(time, .055, .25) * (1 - curve(time, .62, .89));
  const cover = curve(time, .26, .53) * (1 - curve(time, .75, 1.16));
  const drop = curve(time, .62, .92);
  const impulse = curve(time, 0, .11) * (1 - curve(time, .14, .33));
  const resistance = curve(time, .19, .30) * (1 - curve(time, .38, .62));
  const intensity = reduced ? .38 : 1;
  return {
    beat, time, side, grip, cover, drop, impulse, resistance,
    reach: .84 + .16 * curve(time, 0, .15) - .71 * curve(time, .64, 1.09),
    brace: (.93 * curve(time, .01, .14) - .18 * curve(time, .23, .32) +
      .23 * curve(time, .34, .44)) * (1 - curve(time, .59, .9)),
    veil: Math.min(1, .38 * cover + curve(time, .98, 1.36)),
    caption: curve(time, .77, 1.04),
    aim: turn(time) * (1 - .18 * drop),
    recoil: (.33 * impulse + .23 * grip + .28 * drop) * intensity,
    slide: side * (.09 * resistance + .12 * drop) * intensity,
    stretch: (1.13 * drop - .045 * resistance) * intensity,
    roll: side * (.055 * impulse - .089 * grip + .25 * drop) * intensity,
    lens: (3.3 * impulse - 5.2 * cover + 3.7 * drop) * intensity,
    lamp: Math.min(1, 1 - .53 * cover - .22 * drop + .11 * resistance),
    grit: (.41 * impulse + .22 * cover + .14 * (drop - reset)) * intensity
  };
}

// Two hands do different work. The watch wrist catches the weight, the other
// tries to peel the fingers away after the bind cue. Drive each channel from
// the same clock as the attacker so pausing does not change the performance.
export function defenceBeat(frame,free=false) {
  if(!frame.beat){
    const force=frame.brace*(frame.revival?.63:.37);
    const slip=frame.drop*.59;
    return {
      weight:curve(Math.max(force,slip),0,.28), force, slip,
      fan:Math.min(1,.92*force+.29*slip),fold:0,wrench:0,recoil:0,jitter:0
    };
  }
  const recovering=frame.beat==='revival';
  const t=frame.time;
  const pulse=(a,b,c,d)=>curve(t,a,b)*(1-curve(t,c,d));
  if(recovering) {
    const open=free?pulse(.108,.342,.427,.68):pulse(.064,.26,.372,.614);
    const test=free?pulse(.307,.404,.462,.613):pulse(.237,.353,.406,.573);
    return {
      weight:1-curve(t,.48,.82), force:open*(free?.63:.72),
      wrench:0, slip:(1-frame.rise)*.65, recoil:0,
      fold:.36*(1-open)*(1-frame.rise)+test*.36,
      fan:open*(free?.96:.82)*(1-test*.41), jitter:0
    };
  }
  const catchBeat=free?pulse(.056,.232,.48,.78):pulse(0,.153,.59,.947);
  const wrench=free?pulse(.29,.451,.511,.704):pulse(.201,.318,.371,.62);
  const recoil=free?pulse(.207,.302,.335,.44):pulse(.145,.244,.27,.395);
  const slip=free?curve(t,.497,.879):curve(t,.614,1.031);
  const cramp=free?pulse(.292,.426,.497,.65):pulse(.34,.449,.561,.783);
  const force=catchBeat*(1-.182*recoil);
  const fan=catchBeat*(1-.78*cramp);
  return {
    weight:curve(t,0,.121),force,wrench,slip,recoil,
    fold:.62*cramp+.23*slip,fan:fan*(1-.27*slip),
    jitter:wrench*Math.sin(t*51+(free?2.37:0))*.0032
  };
}
