// The narrator and the pursuer use different recordings and mixer paths.
export const MOURNING_LINES = Object.freeze({
  guide: {
    stem: 'mourning-guide', channel: 'gramophone', seconds: 6.68,
    speaker: ['Gramophone', '留声机'],
    words: ['I thought she needed help.', '我以为她需要帮忙。'],
    next: { at: 2.34, words: ['If you hear her crying, look down. Don’t meet her eyes.', '听见她哭就低头。别跟她对视。'] }
  },
  glance: {
    stem: 'mourning-glance', channel: 'warning', seconds: 1.01,
    speaker: ['Warning', '警告'],
    words: ['Look away!', '别看她！']
  }
});

// Three performances of the same two words. Keep one subtitle and
// cooldown, including across a switch of interface language.
export const GAZE_TAKES = [
  MOURNING_LINES.glance,
  { ...MOURNING_LINES.glance, stem: 'mourning-turn', seconds: 1.10 },
  { ...MOURNING_LINES.glance, stem: 'mourning-breath', seconds: 1.05 }
];

// Leave the caller silent during each creature reply. The two windows
// are between the 0.43 / 4.82 and 38.91 / 42.66 second pursuit marks.
export const FIRE_DOOR = [
  { at: 2.54, seconds: 1.96, stem: 'relay-run', channel: 'intercom',
    speaker: ['West stairwell', '西楼梯间'], words: ['Run! Get to the fire door!', '快跑！到防火门那边去！'] },
  { at: 41.02, seconds: 1.20, stem: 'relay-close', channel: 'intercom',
    speaker: ['West stairwell', '西楼梯间'], words: ['Almost there!', '就快到了！'] }
];

export function handoverAt(seconds) {
  return FIRE_DOOR.find(line => seconds >= line.at && seconds < line.at + line.seconds);
}

export const GUIDANCE_LINES = Object.freeze({
  boiler: {
    stem: 'mourning-boiler', channel: 'intercom', seconds: 4.98,
    speaker: ['Boiler room', '锅炉房广播'],
    words: [
      'Hey, watch the steam. Get those valves closed before you take the lift.',
      '当心蒸汽。把阀门关好再上电梯。'
    ]
  },
  boiler3d: {
    stem: 'mourning-boiler3d', channel: 'intercom', seconds: 4.32,
    speaker: ['Boiler room', '锅炉房广播'],
    words: [
      'Wait for the steam to clear. That bridge? It’s only there at night.',
      '等蒸汽散开。那座桥？夜里才看得见。'
    ]
  },
  roof: {
    stem: 'mourning-roof', channel: 'intercom', seconds: 5.82,
    speaker: ['Roof handover', '屋顶交接广播'],
    words: ['You made it! Water the beds first.', '你上来了！先给花圃浇水。'],
    next: { at: 2.85, words: ['Then give the exit light its own circuit.', '再把出口灯接上独立回路。'] }
  }
});

export const SOB_FILES = ['mourning-sob-soft', 'mourning-sob-held'];

// Cuts fall in the breath gaps of the two original takes. Short and long
// cries can follow each other without a hard splice or another download.
const [soft, held] = SOB_FILES;
const phrases = [
  { file: soft, offset: 0, length: 1.36 },
  { file: held, offset: 0, length: .82 },
  { file: soft, offset: 1.40, length: 1.82 },
  { file: held, offset: .81, length: 1.47 },
  { file: held, offset: 0, length: 2.28 }
];

export function nextSob(buffers, last, random = Math.random) {
  const available = phrases.filter(p => buffers.has(p.file));
  if (!available.length) return;
  const alternate = available.filter(p => p.file !== last?.file);
  const choices = alternate.length ? alternate : available.filter(p => p !== last);
  return choices[Math.floor(random() * choices.length)];
}

export function shapeSob(level, at, volume, duration) {
  level.setValueAtTime(0, at);
  level.linearRampToValueAtTime(volume, at + .012);
  level.setValueAtTime(volume, at + duration - .044);
  level.linearRampToValueAtTime(0, at + duration);
}

// Interface language only selects captions. Every spoken take is English.
export const fileForVoice = line => line.stem + '-en';
export const mourningVoiceURL = file => new URL('./assets/dialogue/' + file + '.m4a', import.meta.url);
export const mourningCryURL = file => new URL('./audio/' + file + '.m4a', import.meta.url);

export async function decodeOfficeRecording(context, url) {
  try {
    const response = await fetch(url);
    return response.ok ? await context.decodeAudioData(await response.arrayBuffer()) : null;
  } catch {
    return null;
  }
}
