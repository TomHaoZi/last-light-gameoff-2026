import { ductLook, ductSave, newDuct, readDuct, stepDuct } from './duct-run.js';
import { cornerCarry,deckGravity,foldAt } from './transfer-fold.js';
import { crossThreshold, roomObstacle, playTrace } from './room-echoes.js';
import {
  BACKROOMS_LEVEL, BACKROOMS_TRACK, advancePursuit, atFireDoor, beginPursuit,
  chaseBlocked, chaseFloor, runDistance
} from './backrooms-track.js';
import { stepLength } from './body-motion.js';
import { LEVELS, TILE, decodeLevel } from './levels.js';
import { firstSightWall, updateMourningClerks } from './mourning-gaze.js';
import { CRIMSON_ARCHIVE, hasCrimsonArchive } from './crimson-archive.js';
import { updateCrimsonClerk } from './crimson-gaze.js';
import { advanceArchiveDoors, archiveGateBlocks, archiveGateOccludes, archiveStairHeight, createArchiveDoors } from './archive-access.js';
import { advanceSceneDoors, createSceneDoors, sceneDoorInteractionPoint, sceneGateBlocks, sceneGateOccludes } from './scene-doors.js';
import { CLERK_CAPTURE_CUES, CLERK_CAPTURE_TIME, CLERK_REVIVAL_TIME } from './mourning-capture.js';
import { hazardBeat, hazardDischarging, hazardInPhase } from './machinery-motion.js';
import { difficultyRules } from '../player-settings.js';
import { createRoofCombat, updateRoofCombat } from './roof-combat.js';
import { steerPlanar, stopAxis } from './inertia.js';
import { LIFT_RIDE_CUES, LIFT_WALK_STEPS, liftLandingPose } from './lift-ride.js';
import { lookInLift, walkInLift, DOORS_CLEAR } from './lift-walk.js';
import {
  arrivalLiftFor,
  arrivalLiftBlocks,
  occupiesLanding,
  exitFacingYaw, exitLiftFace,
  floorById,
  floorForLevel,
  isBuildingCampaign,
  nextStoryFloorId,
  LIFT_RIDE_DURATION,
  LIFT_SWAP_TIME,
  shaftFloorSequence,
  travelDirection,
} from './building-lift.js';

export const SAVE_KEY = 'last-light-3d-v1';
export const STEP = 1 / 120;
const PLAYER_RADIUS = 0.28;
const GHOST_RADIUS = 0.24;
const GRAVITY = 18;
const JUMP_SPEED = 5.7;
const clamp = (v, min, max) => Math.max(min, Math.min(max, v));
const distance = (a, b) => Math.hypot(a.x - b.x, a.z - b.z);
const cardinals = [[1, 0], [-1, 0], [0, 1], [0, -1]];

function key(tile) {
  return tile.key ?? tile.kind;
}

export function floorActive(tile, night) {
  return Boolean(tile && !['#', ' '].includes(tile.kind) &&
    (tile.kind !== 'd' || !night) && (tile.kind !== 'n' || night));
}

export function defaultProgress() {
  return { chapter: 0, work: {}, evidence: [], checkpoint: null, powered: false, finished: false, deaths: 0, doors: {} };
}

function readProgress(data, levels) {
  if (!data || data.schema !== 1) return defaultProgress();
  const safe = defaultProgress();
  safe.chapter = Number.isInteger(data.chapter) ? clamp(data.chapter, 0, levels.length - 1) : 0;
  for (const [i, level] of levels.entries()) {
    const { stations } = decodeLevel(level);
    safe.work[i] = stations.map(key).filter(id => Array.isArray(data.work?.[i]) && data.work[i].includes(id));
  }
  const knownEvidence = new Set(levels.flatMap((level, i) => decodeLevel(level).clues.map(t => i + '/' + key(t))));
  safe.evidence = [...new Set((Array.isArray(data.evidence) ? data.evidence : []).filter(id => knownEvidence.has(id)))];
  safe.backrooms = data.backrooms === true && levels[safe.chapter]?.id === 'office';
  safe.crimson = Boolean(hasCrimsonArchive(levels) && data.crimson === true && safe.chapter === 1 && !safe.backrooms);
  safe.crimsonWork = ['A','B','C'].filter(id => Array.isArray(data.crimsonWork) && data.crimsonWork.includes(id));
  safe.powered = data.powered === true;
  safe.finished = data.finished === true && levels.every((level, i) => safe.work[i].length === decodeLevel(level).stations.length);
  const duct = readDuct(data.duct);
  if (duct && !safe.finished && isBuildingCampaign(levels) && safe.chapter===levels.length-1 &&
      levels.every((level,i)=>safe.work[i].length===decodeLevel(level).stations.length)) safe.duct=duct;
  safe.exploring = safe.finished && data.exploring === true;
  safe.deaths = Number.isSafeInteger(data.deaths) ? clamp(data.deaths, 0, 999999) : 0;
  safe.checkpoint = typeof data.checkpoint === 'string' ? data.checkpoint : null;
  for (const level of [...levels, ...(hasCrimsonArchive(levels) ? [CRIMSON_ARCHIVE, BACKROOMS_LEVEL] : [])]) {
    const stored = data.doors?.[level.id];
    if (!stored || typeof stored !== 'object') continue;
    const ids = new Set(createSceneDoors(level, decodeLevel(level)).map(door => door.id));
    safe.doors[level.id] = Object.fromEntries(Object.entries(stored).filter(([id, open]) => ids.has(id) && typeof open === 'boolean'));
  }
  return safe;
}

export class Simulation3D {
  constructor({ levels = LEVELS, progress = null } = {}) {
    this.levels = levels;
    this.progress = readProgress(progress, levels);
    this.totalClues = levels.reduce((total, level) => total + decodeLevel(level).clues.length, 0);
    this.events = [];
    this.time = 0;
    this.mode = this.progress.finished && !this.progress.exploring ? 'won' : 'menu';
    this.quality = 'high';
    this.reduceMotion = false;
    const returning = this.progress.duct;
    this.load(this.progress.chapter, this.progress.backrooms, this.progress.crimson);
    if (returning) this.enterDuct(false,returning);
  }

  emit(type, detail = {}) { this.events.push({ type, ...detail }); }

  drain() { return this.events.splice(0); }

  reset() {
    this.progress = defaultProgress();
    this.sceneDoors = null;
    this.time = 0;
    this.load(0);
    this.mode = 'playing';
    this.emit('save');
  }

  load(index, backrooms = false, crimson = false, options = {}) {
    if (this.sceneDoors && this.level) {
      this.progress.doors[this.level.id] = Object.fromEntries(this.sceneDoors.map(door => [door.id, door.open]));
    }
    this.duct=null;
    delete this.progress.duct;
    this.levelIndex = index;
    this.progress.chapter = index;
    this.progress.backrooms = backrooms;
    this.progress.crimson = crimson;
    this.chase = null;
    this.level = crimson ? CRIMSON_ARCHIVE : backrooms ? BACKROOMS_LEVEL : this.levels[index];
    this.map = decodeLevel(this.level);
    this.lampLitAt=-Infinity;
    this.roomIndex = new Map(this.map.rooms.map(room=>[room.id,room]));
    this.roomDoors = createArchiveDoors(crimson);
    this.sceneDoors = createSceneDoors(this.level, this.map);
    for (const door of this.sceneDoors) {
      const open = this.progress.doors[this.level.id]?.[door.id];
      if (typeof open === 'boolean') { door.open = open; door.progress = +open; }
    }
    this.arrivalLift = arrivalLiftFor(this.level, this.map, this.levels);
    this.interactionTargets = [
      ...this.sceneDoors.map((door) => ({ type: 'scene-door', tile: door })),
      ...this.map.rooms.map(room=>({type:'trace',tile:room.fit.station})),
      ...this.roomDoors.map(tile=>({type:'room-door',tile})),
      ...(this.arrivalLift ? [{ type: 'arrival-lift', tile: this.arrivalLift }] : []),
      ...this.map.stations.map(tile => ({ type: 'station', tile })),
      ...this.map.clues.map(tile => ({ type: 'clue', tile })),
      ...this.map.notes.map(tile => ({ type: 'note', tile })),
      ...this.map.lamps.map(tile => ({ type: 'lamp', tile })),
      ...(this.map.power ? [{ type: 'power', tile: this.map.power }] : []),
      { type: 'door', tile: this.map.exit }
    ];
    this.night = Boolean(this.level.fixedNight);
    // Reserve the route, never the phase. A player can still switch at the
    // fire door. The reservation isn't saved and can't advance the chase.
    this.nextDuct = this.level.id==='roof' && !this.progress.finished ? newDuct() : null;
    this.bloodMoonAnnounced = false;
    this.shiftFx = 0;
    this.shiftCooldown = 0;
    this.door = 0;
    this.departing = false;
    this.pendingTransit = null;
    this.liftRide = null;
    this.liftArrival = null;
    this.liftReady = true;
    this.activeLift = null;
    this.lastTransit = options.transit ?? null;
    this.entryPoint = options.entry ?? 'spawn';
    this.follow = null;
    this.completed = new Set((crimson ? this.progress.crimsonWork : this.progress.work[index]) ?? []);
    const savedLamp = this.map.lamps.find(lamp => this.tileKey(lamp) === this.progress.checkpoint);
    this.checkpoint = options.entry ? this.map.spawn : (savedLamp ?? this.map.spawn);
    this.visited = new Set();
    this.mourningGuidePending = Boolean(this.level.mourning && !crimson);
    if (crimson) this.emit('notice', { id: 'crimsonArrival' });
    this.mourningNoteRead = false;
    this.spawnPlayer(this.entryPoint);
    if (options.preserveRide) {
      this.liftRide = options.preserveRide;
      this.liftRide.swapped = true;
      this.pendingTransit = this.liftRide;
      this.departing = true;
      this.door = Math.min(1, this.liftRide.elapsed / LIFT_RIDE_DURATION);
    }
    this.emit(backrooms ? 'backrooms' : 'chapter', { index, transit: this.lastTransit, riding: Boolean(this.liftRide) });
  }

  startLiftRide(transit) {
    this.pendingTransit = transit;
    this.liftRide = {
      ...transit,
      initialOpening: transit.source === 'arrival' && this.liftArrival
        ? liftLandingPose(this.liftArrival, true).doorOpen : 0,
      elapsed: 0,
      swapped: false,
      stops: shaftFloorSequence(transit.from, transit.to),
      // The real player pose is blended into the cab for the first frames so
      // boarding reads as a step through the doorway, not a cut.
      origin: { x: this.x, y: this.y, z: this.z, yaw: this.yaw, pitch: this.pitch },
      cue: 1,
      step: 0,
    };
    this.liftArrival = null;
    this.emit('sound', { name: LIFT_RIDE_CUES[0].name });
    this.departing = true;
    this.door = 0;
    this.moving = false;
    this.sprint = false;
    return this.liftRide;
  }

  floorId() {
    return floorForLevel(this.level, this.levels)?.id ?? null;
  }

  spawnPlayer(entry = 'spawn') {
    this.insideRoom=undefined; this.thresholdAt=-Infinity;
    let spawnX = this.checkpoint.x;
    let spawnZ = this.checkpoint.z;
    let spawnYaw = this.checkpoint === this.map.spawn ? (this.checkpoint.yaw ?? this.level.spawnYaw ?? this.startYaw()) : 0;
    if (entry === 'exit' && this.map.exit) {
      spawnX = this.map.exit.x;
      spawnZ = this.map.exit.z;
      spawnYaw = exitFacingYaw(this.map, this.map.exit);
    } else if ((entry === 'arrival' || entry === 'lift') && this.arrivalLift) {
      spawnX = this.arrivalLift.tileX;
      spawnZ = this.arrivalLift.tileZ;
      spawnYaw = this.arrivalLift.exitYaw ?? spawnYaw;
    }
    Object.assign(this, {
      x: spawnX, z: spawnZ, y: 0, vy: 0, vx: 0, vz: 0, airX: 0, airZ: 0,
      yaw: spawnYaw,
      pitch: 0, life: 'alive', lifeTimer: 0, hp: 3, shield: 0, hitTime: 0, grounded: true, coyote: .1,
      jumpBuffer: 0, moving: false, sprint: false, sprintExhausted: false, quiet: false, stamina: 1,
      gait: 0, hazardClock: 0, tension: 0, pursuer: null, atRisk: false, gaze: 0, watching: false,
      mourningCapture: null
    });
    this.roofCombat = this.level.id === 'roof' && this.levelIndex === this.levels.length - 1 ? createRoofCombat() : null;
    this.nextMourningCry = this.time;
    this.ghosts = this.map.ghosts.map((tile, i) => ({
      x: tile.x, z: tile.z, home: tile, key: this.tileKey(tile), index: i,
      ...(tile.creature === 'mourning' ? { kind: 'mourning', gaze: 0, watching: false, charging: false, lockTime: 0,
        nextCry: this.time + (i < 3 ? 0 : .3 + (i % 9) * .45) } : {}),
      phase: tile.phase ?? (tile.kind === 'G' ? 'day' : tile.kind === 'H' ? 'night' : null),
      alert: 0, active: false, target: null, refresh: 0, roam: i
    }));
    if (this.level === BACKROOMS_LEVEL) beginPursuit(this);
    this.syncGhosts();
  }

  startYaw() {
    for (const [dx, dz] of [[0, -1], [1, 0], [0, 1], [-1, 0]]) {
      if (floorActive(this.map.get(this.map.spawn.col + dx, this.map.spawn.row + dz), false)) return Math.atan2(dx, -dz);
    }
    return 0;
  }

  tileKey(tile) { return tile.col + '/' + tile.row; }

  saveData() {
    return {
      schema: 1, ...this.progress, chapter: this.levelIndex,
      doors: { ...this.progress.doors, [this.level.id]: Object.fromEntries(this.sceneDoors.map(door => [door.id, door.open])) },
      work: this.level.crimson ? { ...this.progress.work } : { ...this.progress.work, [this.levelIndex]: [...this.completed] },
      ...(this.level.crimson ? { crimsonWork: [...this.completed] } : {}),
      checkpoint: this.checkpoint === this.map.spawn ? null : this.tileKey(this.checkpoint)
    };
  }

  syncGhosts() {
    const phase = this.night ? 'night' : 'day';
    for (const g of this.ghosts) g.active = !g.banished && (!g.phase || g.phase === phase || g.phase === 'both');
  }

  togglePhase() {
    if (this.level.fixedNight || this.shiftCooldown > 0 || this.departing) return false;
    this.night = !this.night;
    this.syncGhosts();
    this.shiftFx = 1;
    this.shiftCooldown = .21;
    this.emit('sound', { name: 'shift' });
    if (this.night) {
      const finalMoon = this.level.id === 'roof';
      this.emit('sound', { name: 'blood-night', position: { moon: finalMoon } });
      if (finalMoon) {
        this.emit('sound', { name: 'blood-moon' });
        if (!this.bloodMoonAnnounced) {
          this.bloodMoonAnnounced = true;
          this.emit('blood-moon');
        }
      }
    }
    return true;
  }

  startDeath(kind, attacker = null) {
    if (this.life !== 'alive') return;
    this.life = 'dying';
    this.lifeTimer = 0;
    this.deathCause = kind;
    this.pursuer = attacker;
    if (attacker?.kind === 'mourning') {
      const angle = Math.atan2(attacker.x - this.x, this.z - attacker.z);
      const bearing = Math.sin(angle - this.yaw);
      const side = Math.abs(bearing) > .16 ? Math.sign(bearing) : (attacker.index & 1 ? -1 : 1);
      this.mourningCapture = { side };
    }
    this.hp = 0;
    // Fall deaths do not paint the camera with blood; a real contact does.
    this.hitTime = kind === 'ghost' || kind === 'gaze' || kind === 'machinery' ? .78 : 0;
    this.moving = false;
    this.sprint = false;
    this.progress.deaths++;
    this.emit('sound', { name: 'death', position: attacker });
    this.emit('death', { kind });
    this.emit('save');
  }

  hurt() {
    if (this.life !== 'alive' || this.shield > 0) return;
    if (--this.hp <= 0) return this.startDeath('machinery');
    this.shield = difficultyRules(this.difficulty).hazardRecovery;
    this.hitTime = .78;
    this.emit('sound', { name: 'hit' });
    this.emit('hurt');
  }

  lifeStep(dt) {
    const previous = this.lifeTimer;
    this.lifeTimer += dt;
    const capture = this.mourningCapture;
    if (capture && this.life === 'dying') {
      for (const { at, name } of CLERK_CAPTURE_CUES) {
        if (previous < at && this.lifeTimer >= at) this.emit('sound', { name, position: this.pursuer });
      }
    }
    if (this.life === 'dying' && this.lifeTimer >= (capture ? CLERK_CAPTURE_TIME : 1.12)) {
      this.night = Boolean(this.level.fixedNight);
      this.spawnPlayer();
      this.mourningCapture = capture;
      this.life = 'respawning';
      this.lifeTimer = 0;
      this.emit('sound', { name: 'revive' });
      this.emit('revive');
    } else if (this.life === 'respawning' && this.lifeTimer >= (capture ? CLERK_REVIVAL_TIME : .68)) {
      this.life = 'alive';
      this.lifeTimer = 0;
      this.mourningCapture = null;
      this.shield = .7;
    }
  }

  look(dx, dy) {
    if (this.mode !== 'playing' || this.life !== 'alive') return;
    if (this.duct) return ductLook(this.duct,dx,dy);
    if (this.liftRide) return lookInLift(this.liftRide,dx,dy,this.reduceMotion);
    if (this.departing) return;
    this.yaw = Math.atan2(Math.sin(this.yaw + dx), Math.cos(this.yaw + dx));
    // Preserve an upward gaze on the first frame outside the car, too.
    if (dy) this.pitch = clamp(this.pitch + dy, -1.46, 1.46);
  }

  blocks(x, z, radius = PLAYER_RADIUS) {
    const opening = this.liftArrival ? liftLandingPose(this.liftArrival, true).doorOpen : 0;
    if (arrivalLiftBlocks(this.arrivalLift, x, z, radius, opening)) return true;
    if (sceneGateBlocks(this.sceneDoors,x,z,radius)) return true;
    const room=this.roomIndex.get(this.map.at(x,z)?.room);
    if(room && roomObstacle(room,x,z,radius))return true;
    if (this.chase) return chaseBlocked(x, z, this.y, radius);
    if (archiveGateBlocks(this.roomDoors,x,z,radius)) return true;
    for (const [dx, dz] of [[-radius, -radius], [radius, -radius], [-radius, radius], [radius, radius]]) {
      if (this.map.at(x + dx, z + dz)?.kind === '#') return true;
    }
    return false;
  }

  groundAt(x,z) { return this.level.crimson ? archiveStairHeight(x,z) : 0; }

  canSee(a, b) {
    if (archiveGateOccludes(this.roomDoors,a,b,(a.y||0)+1.66,(b.y||0)+1.32)) return false;
    if (sceneGateOccludes(this.sceneDoors,a,b,(a.y||0)+1.66,(b.y||0)+1.32)) return false;
    if (this.chase) {
      const steps=Math.ceil(Math.hypot(b.x-a.x,b.z-a.z)/.12);
      for(let i=1;i<steps;i++) {
        const t=i/steps;
        if(chaseBlocked(a.x+(b.x-a.x)*t,a.z+(b.z-a.z)*t,1.66-.34*t,0))return false;
      }
      return true;
    }
    return !firstSightWall(this.map, a.x, a.z, b.x, b.z, TILE);
  }

  getInteraction() {
    if (this.duct) return null;
    if (this.life !== 'alive' || this.departing || this.y > .6) return null;
    let best = null;
    for (const target of this.interactionTargets) {
      if (this.chase?.started && target.type !== 'scene-door') continue;
      const { tile } = target;
      if(target.type==='trace' && tile.room!==this.map.at(this.x,this.z)?.room)continue;
      const point = target.type === 'scene-door' ? sceneDoorInteractionPoint(tile, this) : tile;
      const range = distance(this, point);
      const reach = tile.reach ?? 1.68;
      if (range > reach || (best && range >= best.range) || !this.canSee(this, point)) continue;
      best = { ...target, range, id: target.type === 'scene-door' ? tile.id : target.type==='trace' ? tile.room : key(tile) };
    }
    return best;
  }

  get ending() {
    return this.progress.powered && this.progress.evidence.length >= this.totalClues ? 'complete' : 'normal';
  }

  requiredPhase(id) { return this.level.requiredPhase?.[id]; }

  hasRecord(id) { return this.progress.evidence.includes(this.levelIndex + '/' + id); }

  handoverReady() {
    return this.levels.every((level, index) => decodeLevel(level).stations.every(tile =>
      index === this.levelIndex && !this.level.crimson && !this.chase
        ? this.completed.has(tile.key)
        : (this.progress.work[index] ?? []).includes(tile.key)));
  }

  interact(directory = false) {
    const target = this.getInteraction();
    if (!target) return;
    const { tile, id, type } = target;
    if(type==='trace'){ playTrace(this,tile,true); return; }
    if (type === 'scene-door') {
      tile.touched=true;
      tile.open = !tile.open;
      this.emit('sound', { name: 'room-door', position: tile });
      if (tile.open && tile.story && !tile.narrated) {
        tile.narrated = true;
        this.emit('story', { pair: tile.story, id: 'sceneDoor', door: tile.id });
      }
      this.progress.doors[this.level.id] = Object.fromEntries(this.sceneDoors.map(door => [door.id, door.open]));
      this.emit('save');
      return;
    }
    if (type === 'room-door') {
      tile.open = !tile.open;
      this.emit('sound',{name:'room-door',position:tile});
      return;
    }
    if (type === 'arrival-lift' || (directory && type === 'door' && nextStoryFloorId(this.floorId(), this.levels))) {
      // On touch screens Use doubles as the exit lift's floor shortcut.
      this.activeLift = tile;
      this.emit('sound', { name: 'lift-call', position: tile });
      this.emit('lift-panel', { source: type === 'door' ? 'exit' : 'arrival', floor: this.floorId(), tile });
      return true;
    }
    if (type === 'station') {
      if (this.completed.has(id)) return this.emit('notice', { id: 'workDone' });
      const phase = this.requiredPhase(id);
      if (phase && phase !== (this.night ? 'night' : 'day')) return this.emit('notice', { id: phase === 'night' ? 'needNight' : 'needDay' });
      this.completed.add(id);
      if (this.level.crimson) this.progress.crimsonWork = [...this.completed];
      else this.progress.work[this.levelIndex] = [...this.completed];
      this.emit('sound', { name: 'interact', position: tile });
      this.emit('story', { pair: tile.messages ?? this.level.messages?.[id], id: 'workDone', station: id });
    } else if (type === 'clue') {
      const evidence = this.levelIndex + '/' + id;
      if (!this.hasRecord(id)) {
        tile.takenAt=this.time;
        this.progress.evidence.push(evidence);
        this.emit('sound', { name: 'pickup', position: tile });
      }
      this.emit('story', { pair: tile.clue ?? this.level.clues?.[id], id: 'clueFound', clue: id });
    } else if (type === 'note') {
      this.mourningNoteRead = true;
      this.emit('mourning-guide', { manual: true, position: tile });
      return;
    } else if (type === 'lamp') {
      this.checkpoint = tile;
      this.lampLitAt=this.time;
      this.hp = 3;
      this.hitTime = 0;
      this.emit('notice', { id: 'lamp' });
      this.emit('sound', { name: 'pickup', position: tile });
    } else if (type === 'power') {
      this.progress.powered = true;
      this.emit('notice', { id: 'power' });
      this.emit('sound', { name: 'interact', position: tile });
    } else {
      if (this.completed.size < this.map.stations.length) return this.emit('notice', { id: 'locked' });
      const fromId = this.floorId();
      const nextId = nextStoryFloorId(fromId, this.levels);
      // The directory permits early visits, not a false completed save that
      // readProgress would reject after reload. Practice supplies prior work.
      if (!nextId && isBuildingCampaign(this.levels) && !this.handoverReady()) {
        return this.emit('notice', { id: 'buildingLocked' });
      }
      if (nextId) {
        const direction = travelDirection(fromId, nextId);
        const entry = 'lift';
        this.activeLift = tile;
        this.startLiftRide({ from: fromId, to: nextId, direction, entry, source: 'exit' });
        this.emit('sound', { name: 'lift-travel', position: { ...tile, direction } });
      } else {
        this.departing = true;
        this.moving = false;
        this.sprint = false;
      }
      this.emit('sound', { name: 'door', position: tile });
    }
    this.emit('save');
  }

  travelTo(targetFloorId, { entry = 'auto', immediate = false, source = 'arrival' } = {}) {
    if (this.duct || !isBuildingCampaign(this.levels)) return false;
    const target = floorById(targetFloorId);
    const fromId = this.floorId();
    if (!target || target.id === fromId) return false;
    if (this.life !== 'alive' || this.departing) return false;
    if (this.mode === 'won') this.mode = 'playing';
    const direction = travelDirection(fromId, target.id);
    const resolvedEntry = entry !== 'auto' ? entry : 'lift';
    const transit = { from: fromId, to: target.id, direction, entry: resolvedEntry, source };
    this.activeLift = source === 'arrival' ? (this.arrivalLift ?? this.map.exit) : this.map.exit;
    if (immediate) {
      this.progress.checkpoint = null;
      this.load(target.chapter, target.backrooms, target.crimson, { entry: resolvedEntry, transit });
      this.emit('transit', transit);
      this.emit('save');
      return true;
    }
    this.startLiftRide(transit);
    this.emit('sound', { name: 'door', position: this.activeLift });
    this.emit('sound', { name: 'lift-travel', position: { ...(this.activeLift ?? {}), direction } });
    return true;
  }

  reenterBuilding(targetFloorId = 'roof') {
    if (this.duct || !isBuildingCampaign(this.levels)) return false;
    const target = floorById(targetFloorId) ?? floorById('roof');
    this.mode = 'playing';
    this.progress.exploring = Boolean(this.progress.finished);
    this.progress.checkpoint = null;
    // Come back through the same exterior door instead of teleporting to the
    // lift landing. The player then walks the familiar route to the cab.
    const entry = target.id === 'roof' ? 'exit' : 'arrival';
    this.load(target.chapter, target.backrooms, target.crimson, { entry });
    this.emit('save');
    return true;
  }

  ghostRoute(from, to) {
    if (!from || !to || from === to) return to;
    const queue = [from], seen = new Map([[from, null]]);
    for (let i = 0; i < queue.length; i++) {
      const at = queue[i];
      for (const [dx, dz] of cardinals) {
        const next = this.map.get(at.col + dx, at.row + dz);
        if (!floorActive(next, this.night) || seen.has(next)) continue;
        const midX = (at.x + next.x) / 2, midZ = (at.z + next.z) / 2;
        if (archiveGateBlocks(this.roomDoors,midX,midZ,.24) || sceneGateBlocks(this.sceneDoors,midX,midZ,.24)) continue;
        seen.set(next, at);
        if (next === to) {
          let step = next;
          while (seen.get(step) !== from) step = seen.get(step);
          return step;
        }
        queue.push(next);
      }
    }
    return null;
  }

  ghostSanctuary(x, z) {
    if (this.level.crimson) return false; // Light helps you read the room; it does not hold her in place.
    return this.map.lamps.some(tile => Math.hypot(tile.x - x, tile.z - z) < 1.32) ||
      Math.hypot(this.map.spawn.x - x, this.map.spawn.z - z) < 1.35 ||
      Boolean(this.arrivalLift && Math.hypot(this.arrivalLift.tileX - x, this.arrivalLift.tileZ - z) < 1.45);
  }

  updateGhosts(dt) {
    this.tension = 0;
    const sanctuary = this.ghostSanctuary(this.x, this.z);
    const rules = difficultyRules(this.difficulty);
    if (this.level.mourning) {
      this.gaze = 0;
      this.watching = false;
      const update = this.level.crimson ? updateCrimsonClerk : updateMourningClerks;
      update(this, dt, TILE, sanctuary, rules,
        (x, z) => floorActive(this.map.at(x, z), this.night));
      return;
    }
    const here = this.map.at(this.x, this.z);
    const chapter = this.levelIndex;
    for (const ghost of this.ghosts) {
      if (ghost.banished) { ghost.active = false; ghost.alert = 0; ghost.target = null; continue; }
      if (!ghost.active) { ghost.alert = 0; ghost.target = null; continue; }
      if (ghost.stagger > 0) continue;
      const range = distance(ghost, this);
      const roofBoost = this.level.id === 'roof' ? 1.14 : 1;
      const hear = (this.sprint ? 9.6 : this.quiet ? 0 : this.moving ? 3.5 : 0) * rules.ghostAlert * roofBoost;
      const confront = !sanctuary && range < (.65 + (this.quiet ? 4.55 : 6.3) + chapter * .72) * rules.ghostAlert * roofBoost && this.canSee(ghost, this);
      const detects = !sanctuary && (confront || (range < hear && (range < 2.5 || this.canSee(ghost, this))));
      const alertBefore = ghost.alert;
      ghost.alert = clamp(ghost.alert + dt * (detects ? 2.25 * rules.ghostAlert * roofBoost : sanctuary ? -2.1 : -.45), 0, 1);
      if (alertBefore < .45 && ghost.alert >= .45 && range < 8 && ghost.refresh < .25) {
        this.emit('warning', { ghost });
      }
      this.tension = Math.max(this.tension, ghost.alert * clamp(1 - range / 20, 0, 1));
      ghost.refresh -= dt;
      const from = this.map.at(ghost.x, ghost.z);
      if (!floorActive(from, this.night)) {
        ghost.x = ghost.home.x;
        ghost.z = ghost.home.z;
        ghost.target = null;
      }
      if (ghost.alert >= .48 && ghost.refresh <= 0 && !sanctuary) {
        ghost.target = this.ghostRoute(from, here);
        ghost.refresh = .27;
      }
      if (ghost.alert < .48 && (!ghost.target || distance(ghost, ghost.target) < .16)) {
        const at = this.map.at(ghost.x, ghost.z) ?? ghost.home;
        const possible = cardinals.map(([dx,dz]) => this.map.get(at.col+dx,at.row+dz))
          .filter(tile => floorActive(tile, this.night) && !['S','L'].includes(tile.kind) && distance(tile, ghost.home) < 7);
        ghost.target = possible[(ghost.roam++ + ghost.index) % possible.length] ?? ghost.home;
      }
      if (ghost.target && floorActive(ghost.target, this.night)) {
        const dx = ghost.target.x - ghost.x;
        const dz = ghost.target.z - ghost.z;
        const len = Math.hypot(dx, dz);
        const roofPace = this.level.id === 'roof' ? .26 : 0;
        const speed = (ghost.alert > .64 ? 3.45 + chapter * .32 + roofPace : 1.08 + chapter * .1 + roofPace * .4) * rules.ghostSpeed;
        const move = Math.min(len, speed * dt);
        if (len > .002 && !this.blocks(ghost.x + dx / len * move, ghost.z + dz / len * move, GHOST_RADIUS)) {
          ghost.x += dx / len * move;
          ghost.z += dz / len * move;
        }
      }
      if (!sanctuary && this.y < .9 && distance(ghost, this) < .62) this.startDeath('ghost', ghost);
      if (this.life !== 'alive') break;
    }
  }

  scrape(axis) {
    const speed = Math.abs(axis === 'x' ? this.vx : this.vz);
    stopAxis(this, axis);
    if (speed < 1.35 || this.time < (this.scrapeAt ?? 0)) return;
    this.scrapeAt = this.time + .32;
    this.emit('sound', { name: 'blocked' });
  }

  movement(input, dt) {
    const forward = Number(input.forward ?? 0), side = Number(input.side ?? 0);
    const length = Math.hypot(forward, side);
    this.moving = length > .08;
    this.quiet = Boolean(input.quiet);
    // Separate exhaustion and recovery thresholds keep a held sprint from
    // alternating walk/run every simulation tick as stamina regenerates.
    if (this.stamina <= .09) this.sprintExhausted = true;
    else if (this.stamina >= .30) this.sprintExhausted = false;
    this.sprint = this.chase ? this.moving && !this.quiet :
      !!input.sprint && this.moving && !this.quiet && !this.sprintExhausted;
    const airborne = !this.grounded || this.y > this.groundAt(this.x, this.z) + 0.08;
    let wishX = 0, wishZ = 0;
    if (length > .08) {
      const scale = Math.min(1, length);
      const nx = (Math.sin(this.yaw) * forward + Math.cos(this.yaw) * side) / length;
      const nz = (-Math.cos(this.yaw) * forward + Math.sin(this.yaw) * side) / length;
      const sprintSpeed = this.chase ? BACKROOMS_TRACK.speed : 6.1;
      const speed = this.quiet ? 1.75 : this.sprint ? sprintSpeed : 3.55;
      wishX = nx * speed * scale;
      wishZ = nz * speed * scale;
    }
    const step = steerPlanar(this, wishX, wishZ, dt, airborne);
    const previousX = this.x, previousZ = this.z;
    // Work in the runner's moving tangent frame. Only travel around the bend
    // costs lateral grip; turning the camera on the spot never moves the feet.
    if(this.chase && step.z && !this.blocks(this.x,this.z+step.z)){
      const d=runDistance(this.z);
      step.x+=cornerCarry(d,d-step.z,BACKROOMS_TRACK.length);
    }
    if (!this.blocks(this.x + step.x, this.z)) this.x += step.x;
    else this.scrape('x');
    if (!this.blocks(this.x, this.z + step.z)) this.z += step.z;
    else this.scrape('z');
    const travelled = Math.hypot(this.x - previousX, this.z - previousZ);
    this.moving = travelled > .0001;
    this.sprint &&= this.moving;
    const previousGait = this.gait;
    if (!airborne && this.moving && !input.jump && !this.jumpBuffer) this.gait += travelled / stepLength(this);
    if (Math.floor(this.gait) > Math.floor(previousGait)) {
      const kind = this.map.at(this.x, this.z)?.kind;
      const surface = this.chase ? 'carpet' : kind === 'd' || kind === 'n' ? 'grate' : 'concrete';
      this.emit('sound', { name: 'step', position: { surface, pace: this.quiet ? 'quiet' : this.sprint ? 'run' : 'walk' } });
    }
    this.stamina = this.chase ? 1 : clamp(this.stamina + dt * (this.sprint ? -.24 : .32), 0, 1);
    const tile = this.map.at(this.x, this.z);
    const supported = this.chase ? chaseFloor(runDistance(this.z),this.night,this.x) : floorActive(tile, this.night);
    if (tile && tile.kind !== '#') this.visited.add(this.tileKey(tile));
    if (this.grounded && supported) this.coyote = .098;
    else this.coyote = Math.max(0, this.coyote - dt);
    if (input.jump) {
      this.jumpBuffer = .12;
      this.bufferReleased = false;
    } else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (input.release && this.jumpBuffer > 0) this.bufferReleased = true;
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = this.bufferReleased ? 2.3 : JUMP_SPEED;
      this.jumpBuffer = 0;
      this.coyote = 0;
      this.grounded = false;
      this.emit('sound', { name: 'jump' });
    }
    if (input.release && this.vy > 2.3) this.vy = 2.3;
    const ground = this.groundAt(this.x,this.z);
    const prevY = this.y;
    if (this.level.crimson && supported && this.grounded && this.vy <= 0 && Math.abs(prevY-ground)<.16) {
      this.y=ground;
      this.vy=0;
    } else {
      // Height and normal velocity move with the road, including in flight.
      // A missing tile removes support, never the local gravity field.
      if(this.chase){
        this.chase.fold=foldAt(runDistance(this.z)/BACKROOMS_TRACK.length);
        this.chase.gravity=deckGravity(this.chase.fold,GRAVITY);
      }
      this.vy += (this.chase?.gravity.normal ?? -GRAVITY)*dt;
      this.y += this.vy * dt;
      this.grounded = supported && this.vy <= 0 && this.y <= ground && prevY >= ground-.12;
      if (this.grounded || (!this.chase && supported && this.y < ground && this.y >= ground-.22 && !tile?.phase)) {
        const impact = -this.vy;
        if (impact > 4) this.emit('sound', { name: 'land', position: { impact } });
        if (impact > 8) {
          const keep = Math.max(.62, 1 - (impact - 8) * .05);
          this.vx *= keep;
          this.vz *= keep;
        }
        this.y = ground;
        this.vy = 0;
        this.grounded = true;
      }
    }
    if (this.y < -2.55) this.startDeath('fall');
    this.atRisk = !supported && this.y < .46;
    if (this.grounded && hazardInPhase(tile, this.night) && hazardDischarging(hazardBeat(tile, this.time))) this.hurt();
  }

  enterDuct(practice=false, saved=null) {
    this.duct = !saved && this.nextDuct
      ? Object.assign(this.nextDuct, {practice, night:this.night, mix:Number(this.night)})
      : newDuct(saved, this.night, practice);
    this.nextDuct = null;
    this.door = 0;
    this.departing = this.moving = this.sprint = false;
    this.roofCombat = null;
    this.night = this.duct.night;
    this.tension = 0;
    this.emit('duct-enter');
    if (!practice) {
      this.progress.duct = ductSave(this.duct);
      if (!saved) this.emit('save');
    }
  }

  finishShift() {
    this.duct=null;
    delete this.progress.duct;
    this.mode='won';
    this.progress.finished=true;
    this.progress.exploring=false;
    this.emit('sound',{name:'ending'});
    this.emit('save');
  }

  runDuct(input,dt) {
    const d=this.duct;
    const result=stepDuct(d,input,dt,this.difficulty);
    this.night=d.night;
    if (result==='clear') {
      if (d.practice) {this.mode='paused';this.emit('duct-practiced');}
      else this.finishShift();
      return;
    }
    if (result==='death') this.progress.deaths++;
    if (!d.practice && result) {
      this.progress.duct=ductSave(d);
      this.emit('save');
    }
  }

  step(input = {}, dt = STEP) {
    if (this.mode !== 'playing') return;
    this.time += dt;
    if (this.duct) return this.runDuct(input,dt);
    this.shiftFx = Math.max(0, this.shiftFx - dt / .18);
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    this.hitTime = Math.max(0, this.hitTime - dt);
    this.shield = Math.max(0, this.shield - dt);
    if (this.life !== 'alive') { this.lifeStep(dt); return; }
    if (this.roomDoors.length) advanceArchiveDoors(this.roomDoors,this,this.ghosts,dt);
    if (this.sceneDoors.length) advanceSceneDoors(this.sceneDoors,this,this.ghosts,dt);
    if (this.liftArrival) {
      // Hold an open landing, or smoothly reverse a closing one. Keep the
      // rendered leaves and collision on the same clock until the sill clears.
      const occupied = occupiesLanding(this.arrivalLift, this, PLAYER_RADIUS) ||
        this.ghosts.some(g => g.active && occupiesLanding(this.arrivalLift, g, GHOST_RADIUS));
      if (occupied) this.liftArrival.elapsed = Math.max(0, this.liftArrival.elapsed - dt);
      else this.liftArrival.elapsed += dt;
      if (this.liftArrival.elapsed > 1.35) this.liftArrival = null;
    }
    if (this.liftRide) {
      this.liftRide.elapsed += dt;
      // Keep the steel doors shut if destination geometry/actors are not
      // ready. Loading time must never reveal a blank or invisible-threat floor.
      if (this.liftRide.swapped && !this.liftReady) this.liftRide.elapsed = Math.min(3.02, this.liftRide.elapsed);
      const car=this.liftRide;
      if (walkInLift(car,input,dt,this.reduceMotion)) this.emit('sound',{name:'step',position:{surface:'grate'}});
      // Let a passenger who has taken the controls stay on board to look
      // around. Keep the motor stopped and the doors open until they exit.
      if (car.passenger) car.elapsed=car.passenger.exploring ? Math.min(car.elapsed,DOORS_CLEAR) : LIFT_RIDE_DURATION;
      this.door = Math.min(1, car.elapsed / LIFT_RIDE_DURATION);
      while (this.liftRide.cue < LIFT_RIDE_CUES.length &&
        this.liftRide.elapsed >= LIFT_RIDE_CUES[this.liftRide.cue].at) {
        this.emit('sound', { name: LIFT_RIDE_CUES[this.liftRide.cue++].name });
      }
      // The passenger's own steps on the steel floor keep the boarding and
      // disembarking read as walking, even though the cab drives the camera.
      while (this.liftRide.step < LIFT_WALK_STEPS.length &&
        this.liftRide.elapsed >= LIFT_WALK_STEPS[this.liftRide.step].at) {
        const step = LIFT_WALK_STEPS[this.liftRide.step++];
        if (!car.passenger || step.at < DOORS_CLEAR)
          this.emit('sound', { name: 'step', position: { surface: step.surface } });
      }
      if (!this.liftRide.swapped && this.liftRide.elapsed >= LIFT_SWAP_TIME) {
        const ride = this.liftRide;
        const target = floorById(ride.to);
        this.progress.checkpoint = null;
        this.load(target.chapter, target.backrooms, target.crimson, {
          entry: ride.entry, transit: ride, preserveRide: ride,
        });
        this.emit('transit', ride);
        this.emit('save');
        return;
      }
      if (this.liftRide?.elapsed >= LIFT_RIDE_DURATION) {
        if (car.passenger) {
          // The destination spawn is already one threshold outside this cab.
          // Carry the remaining lateral offset and gaze across in its basis.
          const [dx,dz]=car.entry==='exit' ? exitLiftFace(this.map) : this.arrivalLift.face;
          this.x+=dz*car.passenger.x;
          this.z-=dx*car.passenger.x;
          const yaw=car.passenger.yaw-Math.atan2(dx,dz);
          this.yaw=Math.atan2(Math.sin(yaw),Math.cos(yaw));
          this.pitch=car.passenger.pitch;
        }
        this.liftArrival = { elapsed: 0, ride: this.liftRide };
        this.liftRide = null;
        this.pendingTransit = null;
        this.departing = false;
        this.door = 0;
        this.shield = Math.max(this.shield, 1);
        this.emit('lift-arrive',{walked:Boolean(car.passenger && !car.passenger.assisted)});
      }
      return;
    }
    if (this.departing) {
      this.door = Math.min(1, this.door + dt / 1.27);
      if (this.door >= 1) {
        if (this.levelIndex === this.levels.length - 1) {
          if (isBuildingCampaign(this.levels) && !this.progress.finished) this.enterDuct();
          else this.finishShift();
        } else {
          this.progress.checkpoint = null;
          if (this.level.crimson) this.load(this.levelIndex,true);
          else if (this.level.id === 'office' && hasCrimsonArchive(this.levels)) this.load(this.levelIndex,false,true);
          else if (this.level.id === 'office' && this.levels[this.levelIndex+1].id === 'roof') this.load(this.levelIndex,true);
          else this.load(this.levelIndex + 1);
          this.emit('save');
        }
      }
      return;
    }
    if (this.mourningGuidePending) {
      this.mourningGuidePending = false;
      this.emit('mourning-guide');
      this.emit('notice', { id: 'mourningArrival' });
    }
    if (input.shift) this.togglePhase();
    if (input.interact && this.interact(input.directory)) return 'lift-panel';
    if (this.departing) return;
    this.movement(input, dt);
    if (this.life !== 'alive') return;
    if (this.chase) {
      advancePursuit(this,dt);
      if (this.life === 'alive' && atFireDoor(this.x, this.z, PLAYER_RADIUS)) {
        if (isBuildingCampaign(this.levels)) {
          this.activeLift = this.map.exit;
          this.startLiftRide({ from: 'backrooms', to: 'roof', direction: 'up', entry: 'arrival', source: 'exit' });
          this.emit('sound', { name: 'lift-travel', position: { ...this.map.exit, direction: 'up' } });
        } else {
          this.departing = true;
          this.moving = this.sprint = false;
        }
        this.emit('sound', { name:'door', position:this.map.exit });
      }
    } else {
      if(this.roomIndex.size)crossThreshold(this);
      updateRoofCombat(this, dt, input.attack, (x, z) => floorActive(this.map.at(x, z), this.night));
      this.updateGhosts(dt);
    }
  }
}
