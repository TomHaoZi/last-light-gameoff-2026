// Edit decision list for the live, separately lit street set. All poses are
// sampled from a single clock so a slow frame cannot lose a cue or a keyframe.
import { callBack, noAnswer, together, switchboardAt } from '../switchboard.js';
const { min, max } = Math;
export const mix = (a, b, t) => a + (b - a) * t;
export function ease(a, b, t) {
  const u = max(0, min(1, (t - a) / (b - a)));
  return u * u * (3 - 2 * u);
}
export const gate = (t, a, b, c, d) => ease(a, b, t) * (1 - ease(c, d, t));
export const REEL = Object.freeze({ opening: 15.45, normal: 26.25, complete: 33.45 });
const edits = {
  opening: [
    [0, 'second', '17:59   /   TWELVE YEARS AGO', '17:59   /   十二年前'],
    [3.65, 'receipt', '17:59. Gary clocked out.', '17:59。Gary 打卡离岗。'],
    [6.62, 'return', '', ''],
    [8.08, 'decision', '', ''],
    [9.41, 'hold', 'Then I heard him on the other side.', '可门那边，怎么还有他的声音？'],
    [12.56, 'kept', '', '']
  ],
  normal: [
    [0, 'shut', 'The latch caught. I let go.', '锁舌卡住了。我松开了手。'],
    [3.7, 'left', 'I left your lunch by the door, Gary.', 'Gary，饭盒我放门口了。'],
    [6.83, 'time', '18:01. Twelve years late.', '18:01。迟了十二年。'],
    [9.15, 'street', 'One light is still on.', '还有一盏灯亮着。'],
    [13.65, 'calls', ...callBack],
    [17.85, 'busy', ...noAnswer],
    [22.05, 'waiting', '', ''] // Built from the actual power and evidence state below.
  ],
  complete: [
    [0, 'unlatch', 'The mains went out. The exit stayed green.', '总闸断了。出口那盏绿灯还亮着。'],
    [3.6, 'evacuate', 'The sisters came out together.', '姐妹俩一起走了出来。'],
    [6.94, 'take', 'Gary came out last.', 'Gary 最后一个出来。'],
    [8.81, 'relief', '', ''],
    [10.42, 'home', '“Eli, keep the light on. I’ll be right back.”', '“伊莱，留着灯。我马上回来。”'],
    [12.99, 'time', 'The minute I spent waiting.', '我等了十二年的这一分钟。'],
    [15.22, 'corrected', 'I wrote it down: Gary came back.', '我补上了那一行：Gary 折返。'],
    [17.63, 'street', 'Everybody made it out.', '所有人，都离开了。'],
    [20.85, 'calls', ...callBack],
    [25.05, 'clear', ...together],
    [29.25, 'dawn', 'For once, I heard the rain stop ringing like a phone.', '这一次，雨声听起来终于不像电话铃了。']
  ]
};
// A cue is consumed once on crossing its timestamp. Nothing is scheduled past
// the playhead, so skipping cannot start a line in the next scene.
// prettier-ignore
export const speechMarks = { opening: 10.94, normal: 10.88, complete: 8.34 };
const scores = {
  opening: [
    [.18,'weather'],[.55,'tooth'],[1.55,'tooth'],[2.55,'tooth'],[2.82,'stall'],
    [3.76,'feed'],[4.52,'stamp'],[5.18,'carbon'],[5.72,'alarm'],[6.69,'bolt'],[7.04,'!evacuate'],
    [7.62,'step'],[8.13,'step'],[8.64,'step'],[9.25,'creak'],[10.52,'stop'],
    [speechMarks.opening,'!keep-open'],[12.31,'breath'],[12.58,'pail'],[13.25,'weather'],[14.63,'relay']
  ],
  normal: [
    [.08,'weather'],[.56,'bolt'],[1.80,'stall'],[2.42,'!farewell'],[3.75,'pail'],[5.09,'carbon'],
    [5.36,'weather'],[7.18,'tooth'],[7.89,'relay'],[8.45,'tooth'],[9.26,'weather'],[10.59,'glass'],
    [speechMarks.normal,'!window'],[11.43,'stall'],
    [14.13,'drop'],[15.26,'drop'],[18.66,'relay'],[19.32,'stall'],[20.74,'drop'],[22.11,'weather'],[23.44,'breath']
  ],
  complete: [
    [.17,'weather'],[.76,'bolt'],[1.03,'creak'],[2.21,'step'],[2.76,'step'],[3.29,'step'],
    [3.82,'step'],[4.07,'!recovered'],[4.46,'step'],[5.09,'step'],[5.64,'step'],[6.84,'breath'],
    [7.53,'step'],[8.26,'grip'],[speechMarks.complete,'!return'],[8.66,'pail'],[9.45,'step'],[10.24,'step'],[11.43,'step'],
    [12.07,'step'],[12.89,'relay'],[13.43,'tooth'],[14.11,'relay'],[14.85,'tooth'],
    [15.29,'feed'],[16.05,'stamp'],[16.74,'carbon'],[17.68,'weather'],[18.52,'release'],
    [21.33,'drop'],[22.46,'drop'],[25.86,'relay'],[26.13,'tooth'],[26.72,'tooth'],[27.34,'release'],[29.32,'weather']
  ]
};
export function reelCues(kind, from, to) {
  return scores[kind].filter(([at]) => at > from && at <= to).map(([, cue]) => cue);
}
export function lastMinute(kind, seconds, reduced = false, lang = 'en', independent = false, evidenceCount = 0, contact = null) {
  const duration = REEL[kind],
    t = max(0, min(duration, seconds)),
    complete = kind === 'complete',
    intro = kind === 'opening';
  const cuts = edits[kind];
  const n = cuts.findLastIndex(([time]) => t >= time);
  const [at, edit, en, zh] = cuts[n];
  const end = cuts[n + 1]?.[0] ?? duration;
  // Both needles settle by 6.99 s. A parked frame can replace only the
  // tail of that hold; never extend the reel, displace a word or skip a call.
  const insert = contact?.image && (edit === 'clear' || edit === 'busy') && t >= end - 1.36;
  const shot = insert ? 'contact' : edit;
  const local = t - at,
    progress = local / (end - at);
  const travel = reduced ? 0.5 : ease(-0.21, 1.26, progress);
  const board = ['calls', 'busy', 'clear'].includes(shot);
  const timeBeat = t - (complete ? 12.99 : 6.83);
  const release = intro ? 0 : ease(0.68, 1.24, timeBeat);
  const blink = !reduced && intro ? gate(t, 5.7, 5.82, 11.83, 12.6) * (0.54 + 0.46 * Math.cos(5.8 * t)) : 0;
  const pulse = gate(t, intro ? 4.32 : 15.85, intro ? 4.53 : 16.06, intro ? 4.61 : 16.14, intro ? 4.96 : 16.49);
  const stamp = intro ? t >= 4.52 : complete && t >= 16.05;
  const feed = intro ? t - 3.78 : t - 15.31;
  const people = intro ? gate(t, 6.1, 6.52, 12.6, 12.76) : complete ? gate(t, 1.1, 1.3, 13.0, 13.2) : 0;
  const leaf = intro
    ? 1 - 0.76 * ease(8.47, 10.51, t) + 0.08 * ease(10.51, 10.92, t)
    : complete
      ? ease(0.73, 2.65, t)
      : 0.046 * gate(t, 0.52, 1.28, 1.68, 2.34);
  const fadeIn = 1 - ease(0, intro ? 0.72 : 0.58, t),
    fadeOut = intro ? ease(14.85, duration, t) : 0;
  // The normal path also honours power when the missing item was evidence.
  const sign = intro
    ? 1 - 0.82 * ease(9.65, 10.64, t)
    : complete || independent
      ? 1
      : 0.92 - 0.85 * ease(0.72, 2.55, t);
  const blackout = complete
    ? ease(1.23, 2.61, t)
    : intro
      ? 0.51 * ease(8.42, 10.52, t)
      : 0.82 * ease(1.1, 2.65, t);
  return {
    kind,
    powered: !intro && (complete || !!independent),
    evidenceCount: intro ? 0 : complete ? 6 : min(6, max(0, Math.floor(evidenceCount) || 0)),
    time: t,
    duration,
    shot,
    contact: insert ? contact : null,
    progress: insert ? 1 - (end - t)/1.36 : progress,
    travel: insert && !reduced ? ease(end-1.36,end,t) : travel,
    reduced,
    complete,
    intro,
    stamp,
    street: ['street', 'waiting', 'dawn'].includes(shot),
    board: board ? switchboardAt(t - (complete ? 20.85 : 13.65), complete, reduced) : null,
    people,
    leaf,
    pulse,
    feed: ease(0, 0.55, feed) - 0.67 * ease(0.84, 1.63, feed),
    alarm: blink,
    sign,
    blackout,
    release,
    lang,
    second: intro
      ? 56 +
        ease(0.49, 0.6, t) +
        ease(1.49, 1.6, t) +
        ease(2.49, 2.6, t) +
        (reduced ? 0 : 0.09 * Math.sin(t * 32) * gate(t, 2.6, 2.78, 3.19, 3.61))
      : ease(0.36, 0.5, timeBeat) + ease(1.47, 1.62, timeBeat),
    minute: intro ? 59.97 : 60 + release,
    caption: insert ? '' : shot === 'waiting' ? lastReply(independent, evidenceCount, lang) : lang === 'zh' ? zh : en,
    captionAlpha: ease(0.08, 0.46, local) * (1 - ease(end - 0.52, end - 0.09, t)),
    black: max(fadeIn, fadeOut)
  };
}

function lastReply(power, count, lang) {
  const reply = power ? ['The light held. I still have names to find.', '灯没灭。可名单上还缺人。']
    : count >= 6 ? ['I found all six records. Then the exit went dark.', '六份记录都在我手上。出口灯却灭了。']
    : ['The exit went dark. My list was still incomplete.', '出口灯灭了。我的名单还没抄完。'];
  return reply[lang === 'zh' ? 1 : 0];
}

// Vowels from Gary's two edited takes. Close on the stop before "door" and
// purse the lips through the final vowel. The third line is from off screen.
export function articulation(frame) {
  if (frame.complete) return 0;
  const t = frame.time - (frame.intro ? speechMarks.opening : speechMarks.normal);
  if (t < 0 || t > 1.39) return 0;
  if (frame.intro) return .77 * gate(t,.035,.115,.247,.37) + gate(t,.441,.515,.576,.686)
    + .28 * gate(t,.67,.72,.77,.839) + .81 * gate(t,.868,.976,1.19,1.36);
  return .36 * gate(t,.032,.097,.126,.212) + .62 * gate(t,.197,.27,.382,.483)
    + .48 * gate(t,.53,.592,.69,.781) + .38 * gate(t,.755,.811,.84,.94)
    + .83 * gate(t,.923,1.026,1.122,1.27);
}
