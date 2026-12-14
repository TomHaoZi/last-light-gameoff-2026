import { SOB_FILES, nextSob, shapeSob } from './mourning-audio.js';
import { ChaseScore, softPeakCeiling } from './chase-score.js';
import { CREATURE_SAMPLE_RATE, renderCreatureVoice } from './creature-voice.js';
import { FIELD_FOLEY, fieldFoleyURL, Performances } from './field-foley.js';
import { creaturePressure } from './creature-pressure.js';

const SILENCE = 0.0001;
const MAX_VOICES = 70;
const DIALOGUE_DUCK = [
  { bus: 'dialogueMusic', gain: .25, attack: .045, release: .32 },
  { bus: 'dialogueRoom', gain: .33, attack: .048, release: .30 },
  // Her distant plea and the nearby sob share the same vocal register.
  // Keep physical impacts on the unducked world bus.
  { bus: 'dialogueThreat', gain: .70, clerkGain: .18, attack: .055, release: .21 }
];
const CUE_COOLDOWN = {
  step: .105, warning: 1.38, howl: 7.8, snarl: 2.65, breath: 2.25,
  'mourning-cry': 2.7, 'mourning-lock': .45, 'mourning-rush': .52, 'mourning-release': .6, 'mourning-strike': 1.2
};
const MOURNING_SOUNDS = new Set(['mourning-cry', 'mourning-lock', 'mourning-rush', 'mourning-release', 'mourning-strike', 'mourning-drag', 'mourning-scrape', 'mourning-creak', 'mourning-bind', 'mourning-floor']);
const VOCAL_GAIN = {
  howl: .57,    // At range its reverb and shape carry before the peak level.
  scream: .69,  // The short alert must sit above the pursuit score.
  snarl: .49,   // Audible beside footsteps without constant high-energy spikes.
  grab: .85,    // The attack has a quick crest with headroom left for the impact.
};
const RECORDED_VOCALS = {
  howl: { file: 'creature-howl', gain: .58 },
  scream: { file: 'creature-alert', gain: .59 },
  snarl: { file: 'creature-growl', gain: .61 },
  grab: { file: 'creature-grab', gain: .78 },
  breath: { file: 'creature-exhale', gain: .38 }
};
// Distinct acoustic footprints for the three pursuers. All layers share the
// actor's moving emitter, so a phase change can cut the whole performance.
const CREATURE_TIMBRES = [
  { rate: .86, metal: 732, breath: .12 },   // Boiler worker: slow chest, loose chain.
  { rate: 1.07, metal: 1410, breath: .16 }, // Night clerk: sharper intake, badge clip.
  { rate: .96, metal: 328, breath: .24 }    // Both-phase figure: double breath and a wet rattle.
];

const VOICE_CHANNELS = {
  stairwell: { low: 92, high: 7900 },
  archive: { low: 122, high: 5750 },
  intercom: { low: 190, high: 5100 },
  gramophone: { low: 176, high: 5100 },
  clerk: { low: 112, high: 6600 },
  warning: { low: 108, high: 7800 }
};
const RECORDED_STEPS = {
  concrete: { file: 'step-stone', gain: .50 },
  metal: { file: 'step-grate', gain: .50 },
  grate: { file: 'step-grate', gain: .48 },
  carpet: { file: 'step-carpet', gain: .36 }
};
const ROOM_RECORDINGS = [
  { file: 'room-boiler', gain: .60, duration: 12.6 },
  { file: 'room-office', gain: .45, duration: 13.1 },
  { file: 'room-roof', gain: .42, duration: 15 }
];
const RECORDING_FILES = [
  ...Object.values(RECORDED_VOCALS).map(clip => clip.file),
  ...new Set(Object.values(RECORDED_STEPS).map(clip => clip.file)),
  'door-steel', ...SOB_FILES, ...ROOM_RECORDINGS.map(room => room.file), ...FIELD_FOLEY
];
const STEP_CLIP = .45;
const AAC_PRIMING = 2112 / 32_000;
const recordingOffset = (buffer, duration) =>
  buffer.duration - duration > .05 ? AAC_PRIMING : 0;
const ROOMS = [
  { decay: 1.65, reflections: [0.023, 0.051, 0.11], rumble: 47, air: 610, room: 0.38 },
  { decay: 0.86, reflections: [0.016, 0.033, 0.074], rumble: 58, air: 400, room: 0.24 },
  { decay: 1.13, reflections: [0.041, 0.086, 0.16], rumble: 39, air: 1100, room: 0.19 },
];
const SURFACES = {
  concrete: { grit: 1150, tread: 108, ring: 0 },
  metal: { grit: 2550, tread: 142, ring: 726 },
  grate: { grit: 3100, tread: 172, ring: 910 },
  carpet: { grit: 470, tread: 78, ring: 0 },
};
const MOTIF = [0, 7, 3, 2, 0, -5, -2, 2];
const clamp = (value, min, max) => Math.min(max, Math.max(min, value));
const freq = note => 440 * 2 ** ((note - 69) / 12);
const finite = (value, fallback = 0) => Number.isFinite(value) ? value : fallback;
const ramp = (param, time, target, duration) => {
  if (param.cancelAndHoldAtTime) {
    param.cancelAndHoldAtTime(time);
  } else {
    const value = param.value;
    param.cancelScheduledValues(time);
    param.setValueAtTime(value, time);
  }
  param.linearRampToValueAtTime(target, time + duration);
};

function rng(seed) {
  return () => {
    seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
    return seed / 2 ** 32;
  };
}

function roomImpulse(context, room, index) {
  const { sampleRate } = context;
  const length = Math.ceil(room.decay * sampleRate);
  const buffer = context.createBuffer(2, length, sampleRate);
  for (let channel = 0; channel < 2; channel++) {
    const random = rng(0x10fe + index * 65 + channel * 1003);
    const samples = buffer.getChannelData(channel);
    let tail = 0;
    for (let i = Math.round(sampleRate * 0.025); i < length; i++) {
      tail = tail * 0.61 + (random() * 2 - 1) * 0.39;
      samples[i] = tail * 0.019 * Math.exp(-6.5 * i / length);
    }
    room.reflections.forEach((delay, reflection) => {
      const onset = Math.round((delay + channel * 0.007) * sampleRate);
      samples[onset] += 0.20 / (reflection + 1);
      samples[onset + 11] -= 0.08 / (reflection + 1);
    });
  }
  return buffer;
}

function envelope(param, at, attack, duration, strength) {
  param.setValueAtTime(SILENCE, at);
  param.exponentialRampToValueAtTime(Math.max(SILENCE * 2, strength), at + Math.min(attack, duration * 0.55));
  param.exponentialRampToValueAtTime(SILENCE, at + duration);
}

export class HorrorAudio {
  constructor() {
    this.context = null;
    this.muted = false;
    this.volume = 0.82;
    this.paused = false;
    this.night = false;
    this.level = -1;
    this.tension = 0;
    this.hp = 3;
    this.stamina = 1;
    this.lift = null;
    this.bloodMoon = false;
    this.player = { x: 0, z: 0, yaw: 0 };
    this.lastFrame = -Infinity;
    this.lastCues = new Map();
    this.vocalBuffers = new Map();
    this.vocalEmitters = new Set();
    this.recordings = new Map();
    this.roomRecordings = new Map();
    this.recordingReady = null;
    this.currentDialogue = null;
    this.random = rng(0xfad24);
    this.liveVoices = 0;
    this.scoreIndex = 0;
  }

  async start() {
    if (!this.context) {
      const AudioContext = globalThis.AudioContext || globalThis.webkitAudioContext;
      if (!AudioContext) return false;
      this.initialize(new AudioContext());
    }
    this.loadRecordings();
    if (this.context.state === 'suspended') await this.context.resume();
    return true;
  }

  initialize(context) {
    this.context = context;
    this.master = context.createGain();
    this.master.gain.value = 0;
    const compressor = context.createDynamicsCompressor();
    compressor.threshold.value = -18;
    compressor.knee.value = 17;
    compressor.ratio.value = 3.6;
    compressor.attack.value = 0.005;
    compressor.release.value = 0.2;
    const limiter = context.createDynamicsCompressor();
    limiter.threshold.value = -5;
    limiter.knee.value = 0;
    limiter.ratio.value = 20;
    limiter.attack.value = 0.001;
    limiter.release.value = 0.09;
    const output = context.createGain();
    output.gain.value = .80; // Preserve peak headroom after the limiter's makeup gain.
    this.master.connect(compressor).connect(limiter).connect(output).connect(softPeakCeiling(context)).connect(context.destination);

    this.closeBus = context.createGain();
    this.worldBus = context.createGain();
    this.dialogueThreat = context.createGain();
    this.dialogueThreat.connect(this.worldBus);
    this.scoreBus = context.createGain();
    this.dialogueMusic = context.createGain();
    this.dialogueRoom = context.createGain();
    this.roomBus = context.createGain();
    this.roomRecordingFilter = context.createBiquadFilter();
    this.roomRecordingFilter.type = 'lowpass';
    this.roomRecordingFilter.frequency.value = 6800;
    this.dayBus = context.createGain();
    this.nightBus = context.createGain();
    this.wet = context.createGain();
    this.dayBus.gain.value = 1;
    this.nightBus.gain.value = 0;
    this.wet.gain.value = ROOMS[0].room;
    this.closeBus.connect(this.master);
    this.worldBus.connect(this.master);
    this.scoreBus.connect(this.dialogueMusic).connect(this.master);
    this.roomPerspective = context.createGain();
    this.roomBus.connect(this.roomPerspective).connect(this.dialogueRoom).connect(this.master);
    // Scheduled gust/siren tails must not leak into day or the next floor.
    this.bloodBus = context.createGain();
    this.bloodBus.gain.value = 0;
    this.bloodBus.connect(this.roomBus);
    this.roomRecordingFilter.connect(this.roomPerspective);
    this.roomMusicGate = context.createGain();
    this.dayBus.connect(this.roomMusicGate);
    this.nightBus.connect(this.roomMusicGate);
    this.roomMusicGate.connect(this.scoreBus);

    this.convolver = context.createConvolver();
    this.convolver.normalize = false;
    this.impulses = ROOMS.map((room, index) => roomImpulse(context, room, index));
    this.worldBus.connect(this.convolver);
    this.dialogueMusic.connect(this.convolver);
    this.dialogueRoom.connect(this.convolver);
    this.convolver.connect(this.wet).connect(this.master);

    // Common voice treatment lifts quiet consonants and leaves the transients
    // from the tinny cabinets or archival tape well below the final limiter.
    const voiceCompressor = context.createDynamicsCompressor();
    voiceCompressor.threshold.value = -19;
    voiceCompressor.knee.value = 12;
    voiceCompressor.ratio.value = 2.45;
    voiceCompressor.attack.value = .009;
    voiceCompressor.release.value = .13;
    const voiceGain = context.createGain();
    voiceGain.gain.value = 1.30;
    voiceCompressor.connect(voiceGain).connect(this.master);
    this.voiceChannels = new Map();
    for (const [name, profile] of Object.entries(VOICE_CHANNELS)) {
      const input = context.createBiquadFilter();
      input.type = 'highpass';
      input.frequency.value = profile.low;
      const cabinet = context.createBiquadFilter();
      cabinet.type = 'lowpass';
      cabinet.frequency.value = profile.high;
      input.connect(cabinet).connect(voiceCompressor);
      this.voiceChannels.set(name, input);
    }

    const samples = context.sampleRate * 4;
    this.noiseBuffer = context.createBuffer(1, samples, context.sampleRate);
    const data = this.noiseBuffer.getChannelData(0);
    for (let i = 0; i < samples; i++) data[i] = this.random() * 2 - 1;

    this.samples = new Performances(context, this.recordings, rng(0x1759));
    this.chaseScore = new ChaseScore(context, {
      samples: this.samples,
      music: this.scoreBus, effects: this.dialogueThreat, noise: this.noiseBuffer,
      spatial: true, recording: name => this.recordings.get(name),
    });

    this.vent = this.texture(context.createGain(), 'bandpass', 510, 0.54, 0.20, this.roomBus);
    this.wind = this.texture(context.createGain(), 'lowpass', 225, 0.7, 0, this.roomBus);
    this.ghosts = Array.from({ length: 3 }, (_, index) => this.buildGhost(index));
    this.engine = this.drone(47, 0.041, this.roomBus, 'triangle');
    this.engineMod = this.drone(47.23, 0.034, this.roomBus);
    this.nightSub = this.drone(35.5, 0, this.roomBus);
    // The cab has its own dry, enclosed motor and ventilation bed. It is
    // independent of room tone so a ride sounds like being inside the lift.
    this.cabin = {
      motor: this.drone(53, 0, this.closeBus, 'sawtooth'),
      rumble: this.texture(context.createGain(), 'lowpass', 190, .7, 0, this.closeBus),
      air: this.texture(context.createGain(), 'bandpass', 880, .82, 0, this.closeBus),
    };
    this.cabinDoor = this.texture(context.createGain(), 'lowpass', 640, .9, 0, this.closeBus);
    this.setRoom(0, context.currentTime);
    this.nextScore = context.currentTime + 0.15;
    this.nextHeartbeat = this.nextScore;
    this.nextHealthBreath = context.currentTime + 3.4;
    this.nextLowBeat = context.currentTime + .6;
    this.nextBloodGust = context.currentTime + 6.5;
    this.nextRoomEvent = this.nextScore + 3.5;
    this.nextHowl = context.currentTime + 3.4;
    this.nextSnarl = context.currentTime + 1.0;
    this.nextEliBreath = context.currentTime;
    this.syncMaster();
  }

  loadRecordings() {
    if (!this.context || this.recordingReady) return this.recordingReady;
    const context = this.context;
    this.recordingReady = Promise.all(RECORDING_FILES.map(async file => {
      try {
        const response = await fetch(fieldFoleyURL(file));
        if (!response.ok) return;
        const buffer = await context.decodeAudioData(await response.arrayBuffer());
        this.recordings.set(file, buffer);
        const room = ROOM_RECORDINGS.findIndex(recording => recording.file === file);
        if (room >= 0) this.attachRoomRecording(room, buffer);
      } catch {
        // Each missing clip leaves its established procedural voice or foley available.
      }
    }));
    return this.recordingReady;
  }

  attachRoomRecording(level, buffer) {
    const context = this.context;
    const source = context.createBufferSource();
    const gain = context.createGain();
    source.buffer = buffer;
    source.loop = true;
    const duration = ROOM_RECORDINGS[level].duration;
    // Some decoders expose the asset encoder's priming frames.
    source.loopStart = recordingOffset(buffer, duration);
    source.loopEnd = Math.min(buffer.duration, source.loopStart + duration);
    gain.gain.value = 0;
    source.connect(gain).connect(this.roomRecordingFilter);
    source.start(0, source.loopStart);
    this.roomRecordings.set(level, { source, gain });
    this.syncRoomRecordings(context.currentTime);
  }

  syncRoomRecordings(at) {
    const hasRecording = this.roomRecordings.has(this.level);
    ramp(this.roomBus.gain, at, hasRecording ? .47 : 1, .53);
    for (const [level, recorder] of this.roomRecordings) {
      ramp(recorder.gain.gain, at, level === this.level ? ROOM_RECORDINGS[level].gain : 0, .53);
    }
  }

  startVoice(buffer, at, bus, volume, speed = 1, offset = 0, length = buffer.duration - offset) {
    if (this.liveVoices >= MAX_VOICES) return null;
    const source = this.context.createBufferSource();
    const gain = this.context.createGain();
    source.buffer = buffer;
    source.playbackRate.value = speed;
    gain.gain.value = volume;
    source.connect(gain).connect(bus);
    this.trackVoice(source, [gain]);
    source.start(at, offset, length);
    return { source, at, level: gain.gain };
  }

  playRecording(file, at, bus, gain, speed, offset, length) {
    const buffer = this.recordings.get(file);
    if (!buffer) return null;
    const delay = file.startsWith('step-') ? recordingOffset(buffer, 3 * STEP_CLIP) : 0;
    return this.startVoice(buffer, at, bus, gain, speed, (offset ?? 0) + delay, length)?.source ?? null;
  }

  get dialogueStartedAt() {
    return this.currentDialogue?.at;
  }

  playDialogue(buffer, channel, position, offset = 0) {
    if (!this.context || this.paused || this.muted || !buffer || offset >= buffer.duration) return null;
    const at = this.context.currentTime + .008;
    const channelBus = this.voiceChannels.get(channel) ?? this.master;
    const remaining = buffer.duration - offset;
    const duration = remaining + .15;
    const bus = channel === 'clerk' && position ? this.clerkVoicePosition(position,at,duration,channelBus) : channel === 'gramophone' && position ?
      this.positionBus(position, at, duration, false, channelBus) : channelBus;
    const gain = channel === 'warning' ? .83 : channel === 'clerk' ? .77 : .90;
    const voice = this.startVoice(buffer, at, bus, gain, 1, offset);
    if (voice) {
      this.currentDialogue = voice;
      // The middle of a vowel rarely lands at zero. Ease in over a few
      // milliseconds on resume, keeping the original first consonant intact.
      if (offset) {
        voice.level.setValueAtTime(0, at);
        voice.level.linearRampToValueAtTime(gain, at + .005);
      }
      if (!offset && channel === 'intercom') {
        // Contact bounce precedes the first consonant. Switching off or pausing
        // cuts the transmission without leaving a scheduled tail under the menu.
        this.noise(at, .032, .030, 2750, .83, bus, .002, 930);
        this.tone(at + .017, 176, 82, .048, .034, bus, 'triangle');
      }
      if (!offset && channel === 'gramophone') {
        this.noise(at, .043, .027, 1680, 1.55, bus, .002, 500);
      }
      for (const { bus, gain, clerkGain = gain, attack, release } of DIALOGUE_DUCK) {
        const bed = this[bus].gain;
        const target = channel === 'clerk' ? clerkGain : gain;
        const end = at + Math.max(attack, remaining);
        ramp(bed, at, target, attack);
        bed.setValueAtTime(target, end);
        bed.linearRampToValueAtTime(1, end + release);
      }
      voice.source.addEventListener('ended', () => {
        if (this.currentDialogue === voice) this.currentDialogue = null;
      }, { once: true });
    }
    return voice?.source ?? null;
  }

  clerkVoicePosition(position,at,length,destination){
    const context=this.context;
    if(!context.createPanner)return this.positionBus(position,at,length,false,destination);
    const p = context.createPanner();
    p.panningModel = 'HRTF';
    p.distanceModel = 'inverse';
    p.refDistance = 2.35;
    p.rolloffFactor = .77;
    const set=()=>{
      const dx=position.x-this.player.x,dz=position.z-this.player.z,yaw=this.player.yaw;
      p.positionX.value=dx*Math.cos(yaw)+dz*Math.sin(yaw);
      p.positionY.value=(position.y ?? 0)-(this.player.y ?? 0)-1.31;
      p.positionZ.value=dz*Math.cos(yaw)-dx*Math.sin(yaw);
    };
    set(); p.connect(destination);
    const cleanup=context.createConstantSource();cleanup.offset.value=0;cleanup.connect(p);
    this.clerkPosition=set;
    cleanup.onended=()=>{if(this.clerkPosition===set)this.clerkPosition=null;cleanup.disconnect();p.disconnect();};
    cleanup.start(at);cleanup.stop(at+length);
    return p;
  }

  stopDialogue(source) {
    if (!source || this.currentDialogue?.source !== source) return;
    const now = this.context.currentTime;
    ramp(this.currentDialogue.level, now, 0, .005);
    this.currentDialogue = null;
    source.stop(now + .005);
    for (const { bus, release } of DIALOGUE_DUCK) {
      ramp(this[bus].gain, this.context.currentTime, 1, release);
    }
  }

  texture(gain, filterType, frequency, q, amplitude, destination) {
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    filter.type = filterType;
    filter.frequency.value = frequency;
    filter.Q.value = q;
    gain.gain.value = amplitude;
    source.buffer = this.noiseBuffer;
    source.loop = true;
    source.connect(filter).connect(gain).connect(destination);
    source.start(0, this.random() * 2);
    return { source, filter, gain };
  }

  drone(frequency, amplitude, destination, type = 'sine') {
    const source = this.context.createOscillator();
    const gain = this.context.createGain();
    source.type = type;
    source.frequency.value = frequency;
    gain.gain.value = amplitude;
    source.connect(gain).connect(destination);
    source.start();
    return { source, gain };
  }

  buildGhost(index) {
    const context = this.context;
    const input = context.createGain();
    const gate = context.createGain();
    const pan = context.createStereoPanner();
    gate.gain.value = 0;
    input.connect(gate).connect(pan).connect(this.dialogueThreat);
    const breath = this.texture(context.createGain(), 'bandpass', 740 - index * 83, 1.55, 0, input);
    const wheeze = this.texture(context.createGain(), 'bandpass', 2330 - index * 141, 1.15, 0, input);
    return { breath, wheeze, gate, pan };
  }

  setVolume(value) {
    this.volume = clamp(finite(value, this.volume), 0, 1);
    this.syncMaster();
  }

  setMuted(value) {
    this.muted = Boolean(value);
    if (this.muted) {
      this.setChase(null);
      this.stopDialogue(this.currentDialogue?.source);
    }
    this.syncMaster();
  }

  syncMaster() {
    if (!this.context) return;
    const gain = this.muted || this.paused ? 0 : 0.82 * this.volume;
    ramp(this.master.gain, this.context.currentTime, gain, 0.05);
  }

  setRoom(level, time) {
    if (this.level === level) return;
    this.level = level;
    const room = ROOMS[level];
    this.convolver.buffer = this.impulses[level];
    ramp(this.wet.gain, time, room.room, 0.23);
    ramp(this.engine.source.frequency, time, room.rumble, 0.34);
    ramp(this.engineMod.source.frequency, time, room.rumble + 0.25, 0.34);
    ramp(this.vent.filter.frequency, time, room.air, 0.26);
    this.syncRoomRecordings(time);
  }

  spatial(position) {
    const dx = finite(position.x, this.player.x) - this.player.x;
    const dz = finite(position.z, this.player.z) - this.player.z;
    const distance = Math.hypot(dx, dz);
    const side = dx * Math.cos(this.player.yaw) + dz * Math.sin(this.player.yaw);
    return {
      distance,
      pan: clamp(side / (distance + 0.65), -0.93, 0.93),
      amplitude: 1 / (1 + distance * 0.16 + distance ** 2 * 0.014),
    };
  }

  setChase(state) {
    if (!this.chaseScore) return;
    const wasActive = Boolean(this.chaseScore.live);
    this.chaseScore.update(state, this.player);
    const active = Boolean(this.chaseScore.live);
    if (wasActive === active) return;
    const now = this.context.currentTime;
    this.roomMusicGate.gain.setTargetAtTime(active ? 0 : 1, now, .04);
    this.nextScore = now + .08;
    this.nextRoomEvent = now + 3.5;
  }

  update({ x = 0, y = 0, z = 0, yaw = 0, night = false, level = 0, tension = 0, ghosts = [], paused = false, chase = null, crimson = false, hp = 3, stamina = 1, lift = null, bloodMoon = false, memory = false } = {}) {
    this.player = { x: finite(x), y: finite(y), z: finite(z), yaw: finite(yaw) };
    this.clerkPosition?.();
    this.tension = clamp(finite(tension), 0, 1);
    this.hp = clamp(finite(hp, 3), 0, 3);
    this.stamina = clamp(finite(stamina, 1), 0, 1);
    this.lift = lift && typeof lift === 'object' ? lift : null;
    this.bloodMoon = Boolean(bloodMoon);
    if (this.paused !== paused) {
      this.paused = paused;
      this.syncMaster();
    }
    if (!this.context) return;
    const now = this.context.currentTime;
    const activeLevel = clamp(Math.trunc(finite(level)), 0, ROOMS.length - 1);
    if (this.memory !== memory) {
      const initial=this.memory===undefined;
      this.memory=memory;
      ramp(this.roomPerspective.gain,now,memory?.116:1,initial?.003:memory?.11:.68);
    }
    this.setRoom(activeLevel, now);
    if (this.night !== night) {
      this.night = night;
      ramp(this.dayBus.gain, now, night ? 0 : 1, 0.18);
      ramp(this.nightBus.gain, now, night ? 1 : 0, 0.18);
      ramp(this.vent.gain.gain, now, night ? 0.075 : 0.20, 0.18);
      ramp(this.wind.gain.gain, now, night ? 0.27 : 0.03, 0.18);
      ramp(this.engine.gain.gain, now, night ? 0.013 : 0.041, 0.18);
      ramp(this.engineMod.gain.gain, now, night ? 0.004 : 0.034, 0.18);
      ramp(this.nightSub.gain.gain, now, night ? 0.063 : 0, 0.18);
      ramp(this.roomRecordingFilter.frequency, now, night ? 2800 : 6800, 0.18);
    }
    this.setChase(!paused && !this.muted ? chase : null);
    ramp(this.bloodBus.gain, now, this.bloodMoon && !this.lift ? 1 : 0, .18);
    const insideCab = Boolean(this.lift);
    const cabMoving = Boolean(this.lift?.moved);
    ramp(this.cabin.motor.gain.gain, now, cabMoving ? .013 : 0, .16);
    ramp(this.cabin.rumble.gain.gain, now, insideCab ? (cabMoving ? .055 : .012) : 0, .16);
    ramp(this.cabin.air.gain.gain, now, insideCab ? .030 : 0, .24);
    ramp(this.cabinDoor.gain.gain, now, insideCab && (this.lift.phase === 'enter' || this.lift.phase === 'close' || this.lift.elapsed > 3.08) ? .018 : 0, .12);
    this.cabin.motor.source.frequency.setTargetAtTime(
      53 + Math.sin(now * .74) * 1.7 + (cabMoving ? 5 : 0), now, .18);
    if (paused || now - this.lastFrame < 0.045) return;
    this.lastFrame = now;

    if (chase?.elapsed > 4 && !this.muted && now >= this.nextEliBreath) {
      this.playRecording('eli-breath', now, this.closeBus, .18, .96 + this.random() * .09,
        this.random() * .74, 2.8);
      this.nextEliBreath = now + 7 + this.random() * 1.6;
    }
    this.updateCreatureSounds(now, memory || this.chaseScore.live || insideCab ? [] : ghosts);
    if (memory) return;
    const lowHealth = (3 - this.hp) / 3;
    if (!this.muted && lowHealth > .02 && now >= this.nextLowBeat &&
      !(this.chaseScore.live && this.tension > .17)) {
      const power = .032 + lowHealth * .075;
      this.tone(now, 55 - lowHealth * 6, 31, .20, power, this.closeBus);
      this.tone(now + .14, 48, 26, .15, power * .6, this.closeBus);
      this.nextLowBeat = now + 1.55 - lowHealth * .58;
    }
    // Low-health breathing/heartbeat carry danger without recurring high-pitched
    // ringing that masks positional cues long after the original impact.
    if (!this.muted && lowHealth > .12 && now >= this.nextHealthBreath) {
      this.playRecording('eli-breath', now, this.closeBus, .15 + lowHealth * .08,
        .92 + this.random() * .08, this.random() * .74, 2.6);
      this.nextHealthBreath = now + 4.6 + this.random() * 2.2;
    }
    if (!this.muted && this.bloodMoon && !insideCab && now >= this.nextBloodGust) {
      // Air moving across the roof under a low red sky, then a far siren.
      this.noise(now, 2.6, .034, 165, .5, this.bloodBus, .55, 82);
      this.tone(now + .24, 61, 43, 2.1, .020, this.bloodBus, 'sine', .5);
      this.tone(now + 3.2, 414, 326, 2.3, .010, this.bloodBus, 'sine', .45);
      this.tone(now + 5.6, 356, 281, 2.0, .008, this.bloodBus, 'sine', .45);
      this.nextBloodGust = now + 16 + this.random() * 12;
    }
    if (this.chaseScore.live) return;
    if (now + 0.09 >= this.nextScore) {
      if (!crimson) this.score(Math.max(now + 0.02, this.nextScore));
      this.nextScore = Math.max(now, this.nextScore) + 0.48;
    }
    if (this.tension > 0.17 && now >= this.nextHeartbeat) {
      const power = 0.060 + 0.068 * this.tension;
      this.tone(now, 58, 31, 0.21, power, this.closeBus);
      this.tone(now + 0.15, 49, 27, 0.16, power * 0.59, this.closeBus);
      this.nextHeartbeat = now + 1.25 - this.tension * 0.64;
    }
    if (now >= this.nextRoomEvent) {
      if (crimson) {
        this.tone(now+.16, 47, 36, 2.8, .042, this.roomBus, 'sine', .52);
        this.noise(now+.48, 1.25, .043, 470, 2.8, this.roomBus, .36, 240);
      } else this.roomEvent(now + 0.05);
      this.nextRoomEvent = now + 4.7 + this.random() * 4.5;
    }
  }

  updateCreatureSounds(now, ghosts) {
    const nearby = ghosts
      .filter(ghost => ghost.kind !== 'mourning' && ghost.active !== false && ghost.visible !== false)
      .map(ghost => ({ ...this.spatial(ghost), ghost }))
      .filter(channel => channel.distance < 27)
      .sort((a, b) => a.distance - b.distance);
    const grabbed = now - (this.lastCues.get('death') ?? -Infinity) < 1.55;
    this.ghosts.forEach((slot, index) => {
      const source = grabbed ? null : nearby[index];
      const proximity = source ? clamp((8.35 - source.distance) / 6.2, 0, 1) : 0;
      const alert = clamp(finite(source?.ghost.alert, this.tension), 0, 1);
      const beats=creaturePressure({threat:alert,distance:source?.distance,stagger:source?.ghost.stagger});
      const airLevel = (this.recordings.has('creature-exhale') ? .28 : .63)*(1-.74*beats.breathHold);
      ramp(slot.gate.gain, now, proximity * (source?.amplitude ?? 0) * airLevel, 0.11);
      if (proximity <= 0) return;
      const rhythm = now * (2.05 + alert * 2.8 + beats.closing*.76) + index * 2.37 + .24 * Math.sin(now * 1.83);
      const inhale = (.5 - .5 * Math.sin(rhythm)) ** 3.1;
      const rattle = .77 + .23 * Math.sin(now * 33 + index * 6);
      ramp(slot.pan.pan, now, source.pan, 0.08);
      ramp(slot.breath.filter.frequency, now, 490 + inhale * 420 + alert * 235, 0.11);
      ramp(slot.breath.gain.gain, now, (.12 + inhale * .64) * rattle, 0.08);
      ramp(slot.wheeze.gain.gain, now, (.048 + inhale * .27 + beats.brace*.13) * (.64 + alert * .36), 0.08);
    });

    for (const emitter of this.vocalEmitters) {
      if (emitter.finished) continue;
      const present = emitter.position.key == null || (
        emitter.floor === this.level && ghosts.includes(emitter.position)
      );
      if (!present || emitter.position.active === false || emitter.position.visible === false) {
        // Finish this phrase after a shift. A return to the old phase gets a new call.
        this.finishCreatureCall(emitter, now);
        continue;
      }
      const located = this.spatial(emitter.position);
      ramp(emitter.gain.gain, now, located.amplitude, .075);
      ramp(emitter.pan.pan, now, located.pan, .075);
      ramp(emitter.filter.frequency, now, this.distanceCutoff(located.distance), .10);
    }

    if (grabbed || this.muted) return;
    const closest = nearby[0];
    if (now >= this.nextSnarl && closest && closest.distance < 6.0) {
      const beats=creaturePressure({threat:finite(closest.ghost.alert,this.tension),distance:closest.distance,stagger:closest.ghost.stagger});
      const breathe = this.recordings.has('creature-exhale') && (beats.listen>.36 || this.random() < .57-.43*beats.closing);
      if(beats.listen<.68&&beats.recoil<.65)this.cue(breathe ? 'breath' : 'snarl', closest.ghost);
      this.nextSnarl = now + 2.9 + this.random() * 2.8;
    }
    if (now >= this.nextHowl && this.tension < .39) {
      const distant = nearby.find(source => source.distance > 7.0 && finite(source.ghost.alert) < .32);
      if (distant) {
        this.cue('howl', distant.ghost);
        this.nextHowl = now + 9.8 + this.random() * 6.4;
      }
    }
  }

  creatureCue(name, at, position) {
    if (this.muted || this.liveVoices >= MAX_VOICES) return;
    const clip = RECORDED_VOCALS[name];
    const recording = this.recordings.get(clip.file);
    if (recording) {
      const actor = CREATURE_TIMBRES[position?.index] ?? CREATURE_TIMBRES[0];
      const speed = actor.rate * (.96 + this.random() * .08);
      const inhale = name === 'scream' ? .093 : name === 'howl' ? .16 : 0;
      const held = name === 'grab' ? 1.75 : 1;
      const bus = this.positionBus(position, at, Math.max(held, inhale + recording.duration / speed) + .19, true);
      this.startVoice(recording, at + inhale, bus, clip.gain, speed);
      if (inhale) {
        this.playRecording('creature-exhale', at, bus, actor.breath, 1.16 * speed, .01, inhale + .095);
      }
      if (name === 'scream' || name === 'snarl') {
        // Clothing and loose fittings follow the lunge a few frames after the mouth.
        this.noise(at + .09, .14, .055, 1460, .8, bus, .018, 410);
        this.tone(at + .132, actor.metal, actor.metal * .93, .092, .036, bus, 'triangle');
        this.tone(at + .203, actor.metal * 1.48, actor.metal * 1.42, .087, .019, bus);
      }
      if (name === 'howl') {
        // A slowed take puts a second, lower throat underneath the held note.
        this.playRecording('creature-growl', at + inhale + .24, bus, .19, .76 * speed, .16, .78);
      }
      if (name === 'grab') {
        this.playRecording('creature-exhale', at + .39, bus, .25, .86);
        this.noise(at + .07, .29, .097, 2310, 1.1, bus, .021, 660);
        this.noise(at + .25, .21, .076, 590, 1.2, bus, .038, 165);
      }
      return;
    }
    if (name === 'breath') return;
    const variant = (this.level + Math.floor(this.random() * 3)) % 3;
    const key = name + '/' + variant;
    let buffer = this.vocalBuffers.get(key);
    if (!buffer) {
      const samples = renderCreatureVoice(name, variant);
      buffer = this.context.createBuffer(1, samples.length, CREATURE_SAMPLE_RATE);
      buffer.copyToChannel(samples, 0);
      this.vocalBuffers.set(key, buffer);
    }
    const bus = this.positionBus(position, at, buffer.duration + .11, true);
    this.startVoice(buffer, at, bus, VOCAL_GAIN[name]);
  }

  finishCreatureCall(emitter, at) {
    if (emitter.finished) return;
    emitter.finished = true;
    ramp(emitter.gain.gain, at, 0, .075);
  }

  tone(at, start, end, duration, strength, bus, type = 'sine', attack = 0.008) {
    if (this.liveVoices >= MAX_VOICES) return;
    const source = this.context.createOscillator();
    const gain = this.context.createGain();
    source.type = type;
    source.frequency.setValueAtTime(start, at);
    if (start !== end) source.frequency.exponentialRampToValueAtTime(end, at + duration);
    envelope(gain.gain, at, attack, duration, strength);
    source.connect(gain).connect(bus);
    this.trackVoice(source, [gain]);
    source.start(at);
    source.stop(at + duration + 0.025);
  }

  noise(at, duration, strength, frequency, q, bus, attack = 0.006, endFrequency = frequency) {
    if (this.liveVoices >= MAX_VOICES) return;
    const source = this.context.createBufferSource();
    const filter = this.context.createBiquadFilter();
    const gain = this.context.createGain();
    source.buffer = this.noiseBuffer;
    filter.type = 'bandpass';
    filter.Q.value = q;
    filter.frequency.setValueAtTime(frequency, at);
    if (frequency !== endFrequency) filter.frequency.exponentialRampToValueAtTime(endFrequency, at + duration);
    envelope(gain.gain, at, attack, duration, strength);
    source.connect(filter).connect(gain).connect(bus);
    this.trackVoice(source, [filter, gain]);
    source.start(at, this.random() * 1.5);
    source.stop(at + duration + 0.025);
  }

  trackVoice(source, effects) {
    this.liveVoices++;
    source.onended = () => {
      source.disconnect();
      effects.forEach(effect => effect.disconnect());
      this.liveVoices--;
    };
  }

  bell(at, pitch, strength, bus, length = 1.2) {
    this.tone(at, pitch, pitch * 0.996, length, strength, bus);
    this.tone(at, pitch * 2.01, pitch * 2.008, length * 0.42, strength * 0.25, bus);
    this.tone(at, pitch * 3.96, pitch * 3.95, length * 0.22, strength * 0.12, bus);
  }

  score(at) {
    const beat = this.scoreIndex++;
    const frame = beat % 8;
    const base = [45, 43, 48][this.level];
    const harmony = [0, -4, -2, -5][Math.floor(beat / 8) % 4];
    if (frame === 0) {
      const root = freq(base + harmony);
      this.samples?.instrument('bow', base + harmony, at + .09, 3.35, .037, this.nightBus);
      this.tone(at, root / 2, root / 2, 3.5, 0.047, this.dayBus, 'sine', 0.55);
      this.tone(at, root, root * 1.003, 3.5, 0.028, this.dayBus, 'triangle', 0.35);
      this.tone(at, root / 2 * 0.998, root / 2, 3.5, 0.052, this.nightBus, 'sine', 0.60);
      this.tone(at, root * 1.416, root * 1.408, 3.25, 0.021, this.nightBus, 'triangle', 0.75);
      this.tone(at, root * 1.5, root * 1.49, 2.85, 0.013, this.nightBus, 'sine', 0.68);
    }
    const degree = MOTIF[frame];
    const dayDegree = degree === 3 ? 4 : degree;
    if ([0, 1, 2, 3, 5, 7].includes(frame)) {
      const pitch = freq(base + 24 + harmony + dayDegree);
      const key = this.samples?.instrument('felt', base + 24 + harmony + dayDegree, at, 1.11, .036, this.dayBus);
      this.bell(at, pitch, key ? .019 : .033, this.dayBus, .88);
    }
    if ([0, 2, 5].includes(frame)) {
      const pitch = freq(base + 24 + harmony + degree);
      this.samples?.play('glint', at + .031, this.nightBus, .046, { rate: pitch / freq(72.12), duration: 1.25, release: .56 });
      this.bell(at + 0.035, pitch * 0.993, 0.028, this.nightBus, 1.37);
      this.tone(at, pitch / 2 * 1.002, pitch / 2, 1.4, 0.016, this.nightBus, 'triangle', 0.40);
    }
  }

  roomEvent(at) {
    const theta = this.random() * Math.PI * 2;
    const position = { x: this.player.x + Math.cos(theta) * 5, z: this.player.z + Math.sin(theta) * 5 };
    const bus = this.positionBus(position, at, this.level === 2 ? 2.8 : 1.9);
    if (this.level === 0) {
      this.bell(at, 1145, 0.075, bus, 0.3);
      this.noise(at + 0.03, 0.42, 0.09, 2100, 1.25, bus, 0.12, 350);
    } else if (this.level === 1) {
      if (this.playRecording('office-ballast', at, bus, this.night ? .26 : .14, .92 + this.random() * .22)) return;
      this.tone(at, 490, 272, 0.27, 0.051, bus, 'triangle', 0.03);
      this.noise(at + 0.16, 0.3, 0.08, 760, 1.6, bus);
    } else {
      if (this.night && this.playRecording('roof-rain', at, bus, .24, 1, this.random() * 2.6, 2.4)) return;
      this.noise(at, 1.3, 0.23, 520, 0.47, bus, 0.51, 190);
      this.tone(at + 0.35, 438, 323, 0.85, 0.036, bus, 'triangle', 0.13);
    }
  }

  distanceCutoff(distance) {
    return clamp(10500 - distance * 525, 850, 10500);
  }

  positionBus(position, at, length = 2.1, follow = false, bus = follow ? this.dialogueThreat : this.worldBus) {
    if (!position || !Number.isFinite(position.x) || !Number.isFinite(position.z)) return bus;
    const context = this.context;
    const channel = this.spatial(position);
    const filter = context.createBiquadFilter();
    const pan = context.createStereoPanner();
    const gain = context.createGain();
    filter.type = 'lowpass';
    filter.frequency.value = this.distanceCutoff(channel.distance);
    pan.pan.value = channel.pan;
    gain.gain.value = channel.amplitude;
    gain.connect(filter).connect(pan).connect(bus);
    const emitter = follow ? { position, gain, filter, pan, floor: this.level } : null;
    if (emitter) this.vocalEmitters.add(emitter);
    // A silent source fires onended on the audio clock even in suspended tabs.
    const cleanup = context.createConstantSource();
    cleanup.offset.value = 0;
    cleanup.connect(gain);
    cleanup.onended = () => {
      if (emitter) this.vocalEmitters.delete(emitter);
      cleanup.disconnect();
      gain.disconnect();
      filter.disconnect();
      pan.disconnect();
    };
    cleanup.start(at);
    cleanup.stop(at + length);
    return gain;
  }

  duck(at, floor, release) {
    const gain = this.scoreBus.gain;
    ramp(gain, at, floor, 0.045);
    gain.setValueAtTime(floor, at + release * 0.45);
    gain.linearRampToValueAtTime(1, at + release);
  }

  playSob(at, bus) {
    if (this.samples?.cryAt(at, bus)) return true;
    const phrase = nextSob(this.recordings, this.lastSob, this.random);
    if (!phrase) return false;
    const rate = .94 + this.random() * .13;
    const buffer = this.recordings.get(phrase.file);
    const voice = this.startVoice(buffer, at, bus, .91, rate, phrase.offset, phrase.length);
    if (!voice) return false;
    this.lastSob = phrase;
    shapeSob(voice.level, at, .91, phrase.length / rate);
    return true;
  }

  cueMourning(name, at, position) {
    if (this.muted) return;
    const bus = this.positionBus(position, at, 3.65, name === 'mourning-cry');
    this.samples?.gesture(name, at, bus);
    if (name === 'mourning-cry') {
      if (this.playSob(at, bus)) return;
      for (const delay of [0, .25, .68]) {
        this.noise(at + delay, .37, .12, 710, 2.15, bus, .067, 390);
        this.tone(at + delay + .035, 324, 178, .27, .026, bus, 'triangle', .055);
      }
    } else if (name === 'mourning-lock') {
      // Lead with an unmistakable intake rather than obscuring the warning's vowels.
      this.noise(at, .16, .12, 1350, 1.9, bus, .012, 2850);
      this.tone(at + .11, 90, 54, .23, .08, this.closeBus);
    } else if (name === 'mourning-rush') {
      this.playRecording('step-stone', at, bus, .36, 1.13, STEP_CLIP, .20);
      this.noise(at+.016, .24, .12, 1690, 1.5, bus, .017, 820);
      this.tone(at+.033, 177, 67, .25, .034, bus, 'triangle', .035);
    } else if (name === 'mourning-drag') {
      this.playRecording('step-stone', at, bus, .30, .61, STEP_CLIP, .22);
      this.noise(at+.023, .19, .122, 820, 2.2, bus, .014, 310);
    } else if (name === 'mourning-scrape') {
      this.noise(at, .29, .100, 1880, 1.8, bus, .017, 690);
      this.noise(at+.09, .17, .071, 925, 2.7, bus, .019, 470);
      this.playRecording('step-stone',at+.035,bus,.21,.81,STEP_CLIP,.19);
    } else if (name === 'mourning-creak') {
      this.noise(at,.115,.065,1260,2.2,bus,.005,290);
      this.tone(at+.021,152,101,.085,.015,bus,'triangle',.01);
    } else if (name === 'mourning-release') {
      this.noise(at, .23, .09, 920, 1.3, bus, .011, 510);
      this.playRecording('step-stone', at+.045, bus, .21, .77, STEP_CLIP, .19);
    } else if (name === 'mourning-strike') {
      this.playRecording(SOB_FILES[1], at, bus, .68, .78, .05, 1.09);
      this.noise(at, .35, .22, 1750, 1.35, bus, .009, 690);
      this.duck(at, .35, 1.1);
    } else if (name === 'mourning-bind') {
      this.samples?.play('rasp', at + .135, bus, .26, { rate: .82, duration: 1.01, release: .27 });
      this.playRecording('eli-catch', at, this.closeBus, .45, 1.01);
      this.noise(at, .33, .152, 2700, 1.1, bus, .007, 880);
      this.noise(at+.032,.105,.092,1190,2.5,bus,.005,390);
      this.noise(at+.115,.069,.038,730,1.35,bus,.008,252);
      this.tone(at + .045, 390, 167, .42, .047, bus, 'triangle', .020);
      this.tone(at, 102, 55, .37, .052, this.closeBus);
    } else {
      this.playRecording('step-stone', at, this.closeBus, .37, .68, STEP_CLIP, STEP_CLIP);
      this.tone(at, 70, 29, .37, .12, this.closeBus);
      this.noise(at + .024, .27, .15, 1080, .81, this.closeBus, .012, 268);
    }
  }

  cue(name, position) {
    const context = this.context;
    if (!context || this.paused) return;
    const at = context.currentTime + 0.006;
    const cooldown = CUE_COOLDOWN[name] ?? .065;
    if (at - (this.lastCues.get(name) ?? -Infinity) < cooldown) return;
    this.lastCues.set(name, at);
    if (MOURNING_SOUNDS.has(name)) {
      this.cueMourning(name, at, position);
      return;
    }
    if (name === 'howl' || name === 'snarl' || name === 'breath') {
      this.creatureCue(name, at, position);
      return;
    }
    if (name === 'warning') {
      this.creatureCue('scream', at, position);
      this.nextSnarl = Math.max(this.nextSnarl, at + 1.8);
      this.duck(at, 0.33, 1.18);
      return;
    }
    const local = ['step', 'jump', 'land', 'death', 'revive', 'blocked', 'shift', 'hit', 'ending', 'roof-swing', 'lift-call', 'lift-arrive', 'lift-door-open', 'lift-door-close', 'lift-motor', 'lift-stop', 'lift-chime', 'blood-moon'].includes(name);
    let bus = local ? this.closeBus : this.worldBus;
    if (Number.isFinite(position?.x) && Number.isFinite(position?.z)) {
      bus = this.positionBus(position, at, name === 'ending' ? 3.5 : 2.4);
    }
    const tone = (delay, start, end, length, gain, type, attack) =>
      this.tone(at + delay, start, end, length, gain, bus, type, attack);
    const noise = (delay, length, gain, start, q, attack, end) =>
      this.noise(at + delay, length, gain, start, q, bus, attack, end);

    if (!this.muted && name !== 'step') this.samples?.gesture(name, at, bus);
    switch (name) {
      case 'step': {
        const surfaceName = position?.surface ?? 'concrete';
        const clip = RECORDED_STEPS[surfaceName] ?? RECORDED_STEPS.concrete;
        const pace = position?.pace === 'quiet' ? .72 : position?.pace === 'run' ? 1.12 : 1;
        if (!this.muted) this.samples?.footfall(surfaceName, this.level === 2, at, bus, pace);
        if (this.recordings.has(clip.file)) {
          const step = this.lastStep = ((this.lastStep ?? -1) + 1 + Math.floor(this.random() * 2)) % 3;
          const speed = (.92 + this.random() * .18) * (position?.pace === 'run' ? 1.08 : position?.pace === 'quiet' ? .92 : 1);
          const trim = this.recordings.has('contact-strip') ? .77 : 1;
          if (this.playRecording(clip.file, at, bus, clip.gain * pace * trim, speed, step * STEP_CLIP, STEP_CLIP)) break;
        }
        const surface = SURFACES[surfaceName] ?? SURFACES.concrete;
        const variation = 0.89 + this.random() * 0.22;
        tone(0, 54, 36, 0.045, 0.04 * pace);
        tone(0.012, surface.tread * variation, 48, 0.08, 0.07 * pace, 'triangle');
        noise(0.02, 0.09, 0.07 * pace, surface.grit * variation, 0.9, 0.01, surface.grit * 0.55);
        if (surface.ring) tone(0.013, surface.ring * variation, surface.ring * 0.97, 0.24, 0.047 * pace);
        break;
      }
      case 'shift':
        if (this.level === 1) this.playRecording('office-ballast', at, bus, .25, this.night ? .92 : 1.10, 0, .82);
        noise(0, 0.073, 0.20, 3900, 1.1, 0.003, 1380);
        tone(0.028, 114, 34, 0.58, 0.21);
        noise(0.038, 0.61, 0.28, this.night ? 2300 : 240, 0.72, 0.052, this.night ? 120 : 3450);
        tone(0.082, 498, this.night ? 180 : 761, 0.38, 0.066, 'triangle', 0.012);
        tone(0.15, 93, 61, 0.7, 0.054, 'triangle');
        this.duck(at, 0.48, 0.72);
        break;
      case 'blocked':
        tone(0, 145, 69, 0.16, 0.087, 'triangle');
        noise(0.025, 0.11, 0.083, 629, 1.2);
        break;
      case 'interact':
        if (this.level === 0 && position?.kind === 'A') {
          this.samples?.gesture('valve', at, bus);
          this.playRecording('boiler-release', at + .17, bus, .45, .98);
        } else if (this.level === 1 && ['A', 'B'].includes(position?.kind)) {
          this.samples?.gesture('page', at, bus);
          this.playRecording('archive-mechanism', at, bus, .38, position.kind === 'A' ? 1.03 : .83);
        } else if (this.level === 2 && /^[ABCP]$/.test(position?.kind ?? '')) {
          this.samples?.play('wet', at + .053, bus, .22, { rate: .84 });
          this.playRecording('roof-rain', at + .12, bus, .26, 1.02, .53, 1.7);
        }
        noise(0, 0.13, 0.14, 1870, 1.2, 0.009, 670);
        tone(0.045, 183, 94, 0.25, 0.12, 'triangle');
        break;
      case 'hatch':
        // The stationary valve falls quiet; someone knocks from the far side.
        for (const delay of [.32, .65, 1.21]) {
          tone(delay, 191, 115, .15, .17, 'triangle', .003);
          tone(delay + .007, 467, 444, .27, .052);
          noise(delay, .075, .15, 1340, 1.3, .004, 710);
        }
        break;
      case 'pickup':
        [0, 3, 7].forEach((note, i) => this.bell(at + i * 0.09, freq(57 + note), 0.052, bus, 1.25));
        noise(0, 0.24, 0.082, 2750, 0.85, 0.03);
        break;
      case 'roof-swing':
        noise(.024,.15,.13,730,.84,.052,1420);
        tone(.015,227,153,.15,.047,'triangle',.013);
        break;
      case 'roof-contact':
      case 'roof-banish':
        tone(0,161,62,.26,.17,'triangle');
        noise(.003,.18,.19,2530,1.17,.005,690);
        tone(.016,1023,569,.20,.044,'sine');
        noise(.032,.103,.097,1120,2.1,.005,290);
        noise(.101,.071,.043,660,1.57,.01,220);
        if (name === 'roof-banish') {
          noise(.042,.49,.11,1350,.62,.045,290);
          tone(.033,123,43,.41,.096,'triangle');
        }
        break;
      case 'hit':
        // Close, physical thump and a brief involuntary breath. Avoid the old
        // long bright wash that hid the next footstep or positional threat.
        tone(0, 108, 40, .22, .17);
        noise(.006, .11, .14, 1040, 1.15, .005, 360);
        noise(.048, .16, .072, 540, .72, .018, 260);
        this.playRecording('eli-breath', at + .09, this.closeBus, .13, .92, 0, .65);
        this.duck(at, .73, .36);
        break;
      case 'death':
        for (const emitter of this.vocalEmitters) this.finishCreatureCall(emitter, at);
        if (position?.kind === 'mourning') {
          // Leave room for the authored bind and impact beats that follow contact.
          tone(0, 94, 42, .28, .151);
          noise(.009, .22, .112, 985, 1.18, .008, 375);
          this.duck(at, .25, 1.55);
          break;
        }
        if (Number.isFinite(position?.x) && Number.isFinite(position?.z)) {
          this.creatureCue('grab', at, position);
          noise(.071,.156,.089,870,1.92,.007,340);
        }
        this.playRecording('eli-catch', at, this.closeBus, .32, .93 + this.random() * .16);
        tone(0, 76, 22, 1.25, 0.23);
        tone(0.047, 142, 42, 0.76, 0.063, 'sawtooth', 0.021);
        noise(0.015, 1.28, 0.31, 740, 1.2, 0.105, 100);
        tone(0.17, 1182, 410, 0.92, 0.032, 'triangle', 0.081);
        this.duck(at, 0.28, 1.55);
        break;
      case 'revive':
        this.playRecording('eli-recover', at + .06, this.closeBus, .43, 1.05);
        [0, 2, 7, 9].forEach((note, i) => this.bell(at + i * 0.11, freq(53 + note), 0.045, bus, 1.22));
        noise(0, 0.64, 0.102, 210, 0.7, 0.16, 1290);
        break;
      case 'room-door':
        tone(0, 168, 92, .42, .07, 'triangle', .02);
        noise(.01, .55, .11, 640, .7, .03, 220);
        tone(.38, 210, 140, .18, .04, 'triangle');
        noise(.62, .06, .14, 1800, 1.4, .004, 900);
        tone(.64, 96, 48, .12, .09);
        break;
      case 'door':
        if (this.playRecording('door-steel', at, bus, .63, .97)) {
          tone(.7, 88, 38, .32, .085);
          this.duck(at, .64, .95);
          break;
        }
        tone(0, 99, 32, 0.39, 0.16);
        noise(0.035, 0.82, 0.20, 810, 0.9, 0.088, 320);
        tone(0.062, 72, 93, 0.72, 0.050, 'triangle', 0.09);
        noise(0.60, 0.19, 0.16, 1990, 0.75, 0.009, 620);
        tone(0.67, 118, 44, 0.30, 0.15);
        this.duck(at, 0.64, 0.95);
        break;
      case 'lift-travel':
        // Marker only: mechanical sounds are emitted from the simulation's
        // actual ride clock, not scheduled seconds ahead through a pause/load.
        this.duck(at, .68, .6);
        break;
      case 'lift-door-open':
      case 'lift-door-close':
        this.playRecording('door-steel', at, bus, .18, name === 'lift-door-close' ? .94 : 1.02, 0, .45);
        noise(0, .42, .075, 840, .75, .04, 300);
        tone(.39, 87, 43, .13, .07);
        break;
      case 'lift-motor':
        tone(0, 43, 59, .42, .07, 'sine', .10);
        noise(.015, .23, .065, 180, .65, .04, 310);
        break;
      case 'lift-stop':
        tone(0, 68, 39, .22, .12);
        noise(0, .18, .065, 700, .7, .02, 260);
        break;
      case 'lift-chime':
        this.bell(at, freq(81), .049, bus, .9);
        this.bell(at + .14, freq(76), .037, bus, .8);
        noise(.03, .32, .065, 960, .82, .04, 320);
        break;
      case 'lift-call':
        // A hall-call button and its relay, close and dry.
        noise(0, 0.026, 0.055, 3300, 1.2, 0.002, 1050);
        tone(0.008, 1160, 1090, 0.075, 0.030, 'square');
        tone(0.105, 704, 680, 0.045, 0.018);
        tone(0.16, 84, 49, 0.20, 0.055);
        noise(0.17, 0.09, 0.035, 620, 1.1, 0.01, 240);
        break;
      case 'lift-arrive':
        this.bell(at, freq(81), 0.055, bus, 1.55);
        this.bell(at + 0.15, freq(76), 0.043, bus, 1.35);
        tone(.34, 61, 40, .24, .05, 'sine');
        break;
      case 'blood-moon': {
        // The sky changes colour and the building answers low in its chest.
        this.duck(at, .45, 2.9);
        tone(0, 41, 28, 3.6, .20, 'sine', .55);
        tone(.20, 73, 52, 2.9, .075, 'triangle', .32);
        noise(0, 3.4, .085, 230, .48, .65, 105);
        noise(1.10, 1.8, .045, 1180, .6, .3, 330);
        [0, 3, 7].forEach((note, i) => this.bell(at + 1.35 + i * .34, freq(50 + note), .052, this.closeBus, 2.6));
        break;
      }
      case 'blood-night': {
        const moon = position?.moon === true;
        tone(0, moon ? 78 : 58, moon ? 42 : 36, 1.7, moon ? .15 : .09, 'sine', .18);
        noise(.03, 1.25, moon ? .1 : .055, 160, .48, .16, 70);
        tone(.12, moon ? 214 : 146, moon ? 128 : 88, 1.15, moon ? .045 : .02, 'triangle', .08);
        if (moon) this.duck(at, .55, 1.35);
        break;
      }
      case 'jump':
        tone(0, 110, 70, 0.13, 0.062, 'triangle');
        noise(0, 0.21, 0.088, 1320, 0.7, 0.017, 640);
        break;
      case 'land': {
        const weight = Math.max(.7, Math.min(1.8, (position?.impact ?? 6) / 7));
        this.samples?.play(this.level === 2 ? 'wet' : 'boot', at + .016, bus, .135 * weight, { rate: .88 });
        this.playRecording('step-stone', at, bus, .28 * weight, .78, STEP_CLIP, STEP_CLIP);
        tone(0, 86, 32, 0.16 + weight * .06, 0.09 * weight);
        noise(0.006, 0.16, 0.12 * weight, 720, 0.7, 0.01, 360);
        break;
      }
      case 'ending':
        this.duck(at, 0.28, 2.5);
        tone(0, 70, 55, 2.7, 0.10, 'sine', 0.4);
        [0, 7, 12, 16].forEach((note, i) => this.bell(at + i * 0.18, freq(55 + note), 0.054, bus, 2.1));
        break;
      default:
        break;
    }
  }
}
