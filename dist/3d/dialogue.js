import { FIRE_DOOR, GAZE_TAKES, GUIDANCE_LINES, MOURNING_LINES, handoverAt, fileForVoice, mourningVoiceURL } from './mourning-audio.js';

const LINES = {
  mourningGuide: MOURNING_LINES.guide,
  mourningGlance: MOURNING_LINES.glance,
  mourningTurn: GAZE_TAKES[1],
  mourningBreath: GAZE_TAKES[2],
  boilerGuide: GUIDANCE_LINES.boiler3d,
  roofGuide: GUIDANCE_LINES.roof,
  lost: {
    channel: 'stairwell',
    seconds: 1.81,
    speaker: ['Voice in the stairwell', '楼梯间的声音'],
    words: ['I don’t know where I am.', '我不知道我在哪儿。']
  },
  evacuate: {
    channel: 'intercom',
    seconds: 1.08,
    speaker: ['Evacuation intercom', '疏散广播'],
    words: ['Get out of here!', '快离开这里！']
  },
  calling: {
    channel: 'archive',
    seconds: 2.64,
    speaker: ['Operator’s recording', '接线员的录音'],
    words: ['Sister? Are you there?', '姐姐？你在吗？']
  },
  trapped: {
    channel: 'archive',
    seconds: 2.60,
    speaker: ['Operator’s recording', '接线员的录音'],
    words: ['Sister, help me, please.', '姐姐，求你帮帮我。']
  },
  gap: {
    seconds: 1.71, channel: 'intercom',
    speaker: ['B2 / grating loudspeaker', '地下二层 · 格栅通道广播'],
    words: ['Please mind the gap.', '请留意脚下的缺口。']
  },
  doors: {
    seconds: 2.26, channel: 'intercom',
    speaker: ['Lift door interlock', '升降梯门联锁广播'],
    words: ['Please stand away from the doors.', '请远离梯门。']
  },
  register: {
    seconds: 3.30, channel: 'intercom',
    speaker: ['F4 / personnel terminal', '四楼 · 人事档案终端'],
    words: ['Scan complete.', '扫描结束。'],
    next: { at: 1.46, words: ['Anomaly detected.', '检测到异常。'] }
  },
  exchange: {
    seconds: 5.63, channel: 'archive',
    speaker: ['F4 / switchboard playback', '四楼 · 总机回放'],
    words: ['The number you have dialled has not been recognised.', '您拨打的号码无法识别。'],
    next: { at: 3.30, words: ['Please hang up and try again later.', '请挂断，稍后再拨。'] }
  },
  lunch: {
    seconds: 1.71, channel: 'stairwell',
    speaker: ['A voice behind Gary’s door', 'Gary 门后的声音'],
    words: ['Thanks so much.', '真的谢谢你。']
  },
  circuit: {
    seconds: 3.06, channel: 'intercom',
    speaker: ['Roof / emergency circuit', '屋顶 · 应急照明回路'],
    words: ['Initialising sequence.', '正在初始化。'],
    next: { at: 2.12, words: ['Connected.', '已接通。'] }
  },
  farewell: {
    seconds: 1.07, channel: 'intercom',
    speaker: ['Street exit speaker', '临街出口广播'],
    words: ['Goodbye.', '再见。']
  },
  recovered: {
    seconds: 1.98, channel: 'archive',
    speaker: ['Recovered tape / evacuee', '修复的录音 · 撤离者'],
    words: ['Thank you for saving us.', '谢谢你救了我们。']
  }
};

const warningIds = ['mourningGlance', 'mourningTurn', 'mourningBreath'];
for (const line of FIRE_DOOR) LINES[line.stem] = line;

// The person on the archive tape and the approaching Clerk have different
// performances. The crawl and descent still share one request for help.
const pleas = {
  'clerk-return': [2.06, 'Are you still there?', '你还在吗？'],
  'clerk-stay': [3.04, 'Don’t go. Don’t leave me here.', '别走。别把我一个人留在这儿。'],
  'clerk-listen': [2.99, 'Eli? Can you hear me?', '伊莱？听得见我吗？']
};
const clerkTakes = {
  clerkKeepLooking: 'clerk-return',
  clerkWrongWay: 'clerk-stay',
  clerkAbove: 'clerk-listen',
  clerkDontMove: 'clerk-stay'
};
for (const [id, recording] of Object.entries(clerkTakes)) {
  const [seconds, en, zh] = pleas[recording];
  LINES[id] = { recording, seconds, words: [en, zh], channel: 'clerk', speaker: ['The Clerk', '档案员'] };
}
const heardKey = id => clerkTakes[id] ?? id;

// A replay must not mark a gameplay hint as heard or suppress an ending line.
for (const name of ['evacuate','farewell','recovered']) {
  LINES['film-'+name] = { ...LINES[name], recording:name };
}
for (const [name, seconds, en, zh, speaker] of [
  ['keep-open', 1.63, 'I’ve got the door!', '我撑住门了！', ['Gary', 'Gary']],
  ['window', 1.72, 'Is everybody out?', '都出去了吗？', ['Gary, behind the glass', '玻璃后的 Gary']],
  ['return', 2.32, 'You came back.', '你回来了。', ['Records clerk', '档案员']]
]) {
  LINES['film-' + name] = { recording: name, seconds, channel: 'stairwell', speaker, words: [en, zh] };
}
const CHAPTER_RECORDINGS = [
  ['gap', 'lost', 'evacuate', 'doors', 'boilerGuide'],
  ['calling', 'trapped', 'register', 'exchange', 'lunch', 'doors', 'mourningGuide', ...warningIds,
    ...Object.keys(clerkTakes), ...FIRE_DOOR.map(line => line.stem)],
  ['circuit', 'farewell', 'recovered', 'doors', 'roofGuide']
];

// Tape playback reads the same takes and subtitle cuts without consuming gameplay cues.
export function tapeLine(id) { return LINES[id]; }

const isFilm = cue => cue.id.startsWith('film-');
const isTransient = line => line.channel === 'clerk' || line.channel === 'warning' || line.at != null;

export class Dialogue {
  constructor(sound, caption) {
    this.sound = sound;
    this.caption = caption;
    this.speaker = caption.querySelector('strong');
    this.words = caption.querySelector('span');
    this.language = 0;
    this.paused = false;
    this.heard = new Set();
    this.queue = [];
    this.files = new Map();
    this.decoded = new Map();
    this.lastClerkVoice = -Infinity;
    this.lastWarning = -Infinity;
    this.warningIndex = 0;
  }

  preload(ids = CHAPTER_RECORDINGS[0]) {
    for (const id of ids) {
      const line = LINES[id];
      const file = line?.recording ?? (line?.stem ? fileForVoice(line) : id);
      if (this.files.has(file)) continue;
      const url = mourningVoiceURL(file);
      this.files.set(file, fetch(url).then(response => response.ok ? response.arrayBuffer() : null).catch(() => null));
    }
  }

  setLanguage(language) {
    this.language = language === 'zh' ? 1 : 0;
    if (this.active?.startedAt != null) this.setCaptionText(this.active);
  }

  setCaptionText(entry) {
    const { line } = entry;
    this.speaker.textContent = line.speaker[this.language];
    const words = entry.secondCaption ? line.next.words : line.words;
    this.words.textContent = words[this.language];
  }

  leaveScene() {
    // Office, red archive and pursuit share a level index, not a soundscape.
    // Keep the shift's heard set and any separately directed film playback.
    this.queue = this.queue.filter(isFilm);
    if (this.active && !isFilm(this.active)) this.clearActive();
    this.lastClerkVoice = this.lastWarning = -Infinity;
    void this.next();
  }

  onGameEvent(event, state) {
    const floor = state.levelIndex;
    if (event.type === 'chapter' || event.type === 'backrooms' || event.type === 'death' ||
        (event.type === 'sound' && event.name === 'lift-travel')) this.leaveScene();
    if (event.type === 'clerk-voice') {
      const now = state.time;
      if (this.paused || this.heard.has(heardKey(event.id))) return;
      const speaker = state.ghosts?.find(ghost => ghost.key === event.emitter);
      const climb = event.id === 'clerkAbove' && speaker?.climb;
      // Only a continuation by the same speaker can follow a line in progress.
      // The ceiling may be gone by the time a recording finishes decoding.
      if (this.active && !(climb && this.active.position === speaker && this.active.line.channel === 'clerk')) return;
      const elapsed = now - this.lastClerkVoice;
      if (event.id !== 'clerkAbove' && elapsed >= 0 && elapsed < 3.4) return;
      this.lastClerkVoice = now;
      this.play(event.id, {
        position: speaker ?? event.position,
        canStart: climb ? () => speaker.climb === climb && climb.surface === 'ceiling' : null
      });
    } else if (event.type === 'mourning-guide') {
      this.play('mourningGuide', { repeat: Boolean(event.manual), position: event.position });
    } else if (event.type === 'mourning-glance') {
      if (this.paused) return;
      const now = state.time ?? performance.now() / 1000;
      if (now < this.lastWarning || now - this.lastWarning >= 7) {
        this.lastWarning = now;
        this.play(warningIds[this.warningIndex++ % warningIds.length], {
          repeat: true, urgent: true,
          // A slow first decode must not shout after the player looked away.
          canStart: () => state.watching !== false && (state.time ?? performance.now() / 1000) - now < .6
        });
      }
    } else if (event.type === 'chapter') {
      this.preload(CHAPTER_RECORDINGS[floor]);
      if (floor === 2 && state.mode === 'playing' && state.completed.size === 0) this.play('roofGuide');
    } else if (event.type === 'sound') {
      if (floor === 0 && state.night && event.name === 'shift') this.play('lost');
      if (event.name === 'ending') {
        this.stop();
        this.play(state.ending === 'complete' ? 'recovered' : 'farewell');
      }
    } else if (event.type === 'notice') {
      if (event.id === 'locked') this.play('doors');
      if (event.id === 'lamp' && floor === 0 && state.completed.size === 0 && !state.night) this.play('gap');
      if (event.id === 'power' && floor === 2) this.play('circuit');
    } else if (event.type === 'story') {
      if (floor === 0 && event.station === 'A') {
        const hatch = state.map.stations.find(tile => tile.kind === 'A');
        this.sound.cue('hatch', hatch);
      }
      if (floor === 0 && event.station === 'C') this.play('evacuate');
      if (floor === 1 && event.clue) this.play(event.clue === '1' ? 'calling' : 'trapped');
      if (floor === 1 && !state.level?.crimson && event.station === 'A') this.play(state.night ? 'exchange' : 'register');
      if (floor === 1 && event.station === 'C') this.play('lunch');
    }
  }

  followTransfer(run) {
    // Chase frames bypass onGameEvent, including the entry into the annex.
    if (run && this.transferTime == null) this.leaveScene();
    this.transferTime = run?.elapsed;
    const line = run && handoverAt(run.elapsed);
    if (line === this.transmission) return;
    this.transmission = line;
    if (this.active?.line.at != null) this.clearActive();
    // Don't deliver an old message after a seek, pause or slow decode.
    if (!line || run.elapsed - line.at > .12) return;
    this.play(line.stem, { repeat: true, urgent: true, canStart: () =>
      this.transmission === line && this.transferTime - line.at <= .12 });
  }

  play(id, { repeat = false, urgent = false, position, canStart } = {}) {
    const line = LINES[id];
    const key = heardKey(id);
    if (!line || this.active?.key === key || this.queue.some(cue => cue.key === key)) return;
    if ((this.paused && isTransient(line)) || (!repeat && this.heard.has(key))) return;
    if (repeat) this.heard.delete(key);
    const cue = { id, key, line, position, canStart, offset: 0 };
    if (urgent) {
      // A warning must stay current. An initial manual recording can be
      // replayed from its prop, and an old combat warning should never queue.
      this.clearActive();
      this.queue = this.queue.filter(pending => !isTransient(pending.line));
      this.queue.unshift(cue);
    } else {
      this.queue.push(cue);
    }
    void this.next();
  }

  async bufferFor(id) {
    const line = LINES[id], context = this.sound.context;
    if (!context || !line) return null;
    this.preload([id]);
    const file = line.recording ?? (line.stem ? fileForVoice(line) : id);
    try {
      if (!this.decoded.has(file)) {
        this.decoded.set(file, this.files.get(file).then(bytes => bytes && context.decodeAudioData(bytes.slice(0))));
      }
      return await this.decoded.get(file);
    } catch {
      this.decoded.delete(file);
      return null;
    }
  }

  async next() {
    if (this.paused || this.active || !this.queue.length) return;
    const entry = this.queue.shift();
    const { id, line, offset } = entry;
    this.active = entry;
    const context = this.sound.context;
    const buffer = context ? await this.bufferFor(id) : null;
    if (this.active !== entry) return;
    if (entry.canStart && !entry.canStart()) {
      this.active = null;
      return this.next();
    }
    entry.source = buffer ? this.sound.playDialogue(buffer, line.channel, entry.position, offset) : null;
    // Measure all cuts from the scheduled first sample, not decode completion.
    // Silent playback has no mixer lead and uses a monotonic wall clock instead.
    entry.clock = entry.source ? () => context.currentTime : () => performance.now() / 1000;
    entry.startedAt = entry.source ? this.sound.dialogueStartedAt ?? entry.clock() : entry.clock();
    const lead = entry.startedAt - entry.clock();
    const delay = at => Math.max(0, Math.round((lead + at - offset) * 1000));
    const finish = () => {
      if (this.active !== entry) return;
      this.heard.add(entry.key);
      this.clearActive();
      void this.next();
    };
    entry.source?.addEventListener('ended', () => {
      if (this.active !== entry) return;
      entry.source = null;
      this.heard.add(entry.key);
      if (isTransient(line)) {
        clearTimeout(entry.startTimer);
        this.caption.hidden = true;
        if (line.channel === 'warning') finish();
      }
    }, { once: true });
    // Prepare the localized text now, but reveal it only when the source starts.
    entry.secondCaption = line.next && offset + Math.max(0, -lead) >= line.next.at;
    this.setCaptionText(entry);
    if (lead > 0) {
      this.caption.hidden = true;
      entry.startTimer = setTimeout(() => {
        if (this.active === entry) this.caption.hidden = false;
      }, delay(offset));
    } else this.caption.hidden = false;
    if (line.next && !entry.secondCaption) {
      entry.captionTimer = setTimeout(() => {
        if (this.active !== entry) return;
        entry.secondCaption = true;
        this.setCaptionText(entry);
      }, delay(line.next.at));
    }
    const duration = buffer?.duration ?? line.seconds;
    const visibleFor = line.channel === 'warning' ? 1.20 : isTransient(line) ? duration + .12 : Math.max(2.15, duration + .45);
    entry.timer = setTimeout(finish, delay(visibleFor));
  }

  pause() {
    this.paused = true;
    this.queue = this.queue.filter(cue => !isTransient(cue.line));
    const entry = this.active;
    if (entry && !isTransient(entry.line) && !this.heard.has(entry.key)) {
      const { id, key, line, position, canStart, startedAt } = entry;
      const elapsed = startedAt == null ? 0 : Math.max(0, entry.clock() - startedAt);
      // A fresh entry keeps a pending decode or 'ended' event from the old
      // source from taking ownership of the resumed subtitles.
      this.queue.unshift({ id, key, line, position, canStart, offset: entry.offset + elapsed });
    }
    this.clearActive();
  }

  resume() {
    this.paused = false;
    void this.next();
  }

  clearActive() {
    const entry = this.active;
    this.active = null;
    if (entry) {
      clearTimeout(entry.timer);
      clearTimeout(entry.startTimer);
      clearTimeout(entry.captionTimer);
      if (entry.source) this.sound.stopDialogue(entry.source);
    }
    this.caption.hidden = true;
  }

  stop() {
    this.queue.length = 0;
    this.clearActive();
  }

  reset() {
    this.stop();
    this.heard.clear();
    this.transferTime = undefined;
    this.transmission = null;
    this.warningIndex = 0;
    this.lastClerkVoice = this.lastWarning = -Infinity;
  }
}
