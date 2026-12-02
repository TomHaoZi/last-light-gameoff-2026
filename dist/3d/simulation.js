import { BACKROOMS_LEVEL, BACKROOMS_TRACK, advancePursuit, beginPursuit, chaseBlocked, chaseFloor, runDistance } from './backrooms-track.js';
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
  return { chapter: 0, work: {}, evidence: [], checkpoint: null, powered: false, finished: false, deaths: 0 };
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
  safe.backrooms = data.backrooms === true && levels[safe.chapter]?.id === 'office' &&
    safe.work[safe.chapter].length === decodeLevel(levels[safe.chapter]).stations.length;
  safe.crimson = Boolean(hasCrimsonArchive(levels) && data.crimson === true && safe.chapter === 1 && !safe.backrooms && safe.work[1].length === 3);
  safe.crimsonWork = ['A','B'].filter(id => Array.isArray(data.crimsonWork) && data.crimsonWork.includes(id));
  safe.powered = data.powered === true;
  safe.finished = data.finished === true && levels.every((level, i) => safe.work[i].length === decodeLevel(level).stations.length);
  safe.deaths = Number.isSafeInteger(data.deaths) ? clamp(data.deaths, 0, 999999) : 0;
  safe.checkpoint = typeof data.checkpoint === 'string' ? data.checkpoint : null;
  return safe;
}

export class Simulation3D {
  constructor({ levels = LEVELS, progress = null } = {}) {
    this.levels = levels;
    this.progress = readProgress(progress, levels);
    this.totalClues = levels.reduce((total, level) => total + decodeLevel(level).clues.length, 0);
    this.events = [];
    this.time = 0;
    this.mode = this.progress.finished ? 'won' : 'menu';
    this.quality = 'high';
    this.reduceMotion = false;
    this.load(this.progress.chapter, this.progress.backrooms, this.progress.crimson);
  }

  emit(type, detail = {}) { this.events.push({ type, ...detail }); }

  drain() { return this.events.splice(0); }

  reset() {
    this.progress = defaultProgress();
    this.time = 0;
    this.load(0);
    this.mode = 'playing';
    this.emit('save');
  }

  load(index, backrooms = false, crimson = false) {
    this.levelIndex = index;
    this.progress.chapter = index;
    this.progress.backrooms = backrooms;
    this.progress.crimson = crimson;
    this.chase = null;
    this.level = crimson ? CRIMSON_ARCHIVE : backrooms ? BACKROOMS_LEVEL : this.levels[index];
    this.map = decodeLevel(this.level);
    this.roomDoors = createArchiveDoors(crimson);
    this.sceneDoors = createSceneDoors(this.level, this.map);
    this.interactionTargets = [
      ...this.sceneDoors.map((door) => ({ type: 'scene-door', tile: door })),
      ...this.roomDoors.map(tile=>({type:'room-door',tile})),
      ...this.map.stations.map(tile => ({ type: 'station', tile })),
      ...this.map.clues.map(tile => ({ type: 'clue', tile })),
      ...this.map.notes.map(tile => ({ type: 'note', tile })),
      ...this.map.lamps.map(tile => ({ type: 'lamp', tile })),
      ...(this.map.power ? [{ type: 'power', tile: this.map.power }] : []),
      { type: 'door', tile: this.map.exit }
    ];
    this.night = Boolean(this.level.fixedNight);
    this.shiftFx = 0;
    this.shiftCooldown = 0;
    this.door = 0;
    this.departing = false;
    this.follow = null;
    this.completed = new Set((crimson ? this.progress.crimsonWork : this.progress.work[index]) ?? []);
    this.checkpoint = this.map.lamps.find(lamp => this.tileKey(lamp) === this.progress.checkpoint) ?? this.map.spawn;
    this.visited = new Set();
    this.mourningGuidePending = Boolean(this.level.mourning && !crimson);
    if (crimson) this.emit('notice', { id: 'crimsonArrival' });
    this.mourningNoteRead = false;
    this.spawnPlayer();
    this.emit(backrooms ? 'backrooms' : 'chapter', { index });
  }

  spawnPlayer() {
    Object.assign(this, {
      x: this.checkpoint.x, z: this.checkpoint.z, y: 0, vy: 0, vx: 0, vz: 0,
      yaw: this.checkpoint === this.map.spawn ? (this.checkpoint.yaw ?? this.level.spawnYaw ?? this.startYaw()) : 0,
      pitch: 0, life: 'alive', lifeTimer: 0, hp: 3, shield: 0, grounded: true, coyote: .1,
      jumpBuffer: 0, moving: false, sprint: false, sprintExhausted: false, quiet: false, stamina: 1,
      stepDistance: 0, hazardClock: 0, tension: 0, pursuer: null, atRisk: false, gaze: 0, watching: false,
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
    if (this.mode !== 'playing' || this.departing || this.life !== 'alive') return;
    this.yaw = Math.atan2(Math.sin(this.yaw + dx), Math.cos(this.yaw + dx));
    this.pitch = clamp(this.pitch + dy, -1.23, 1.23);
  }

  blocks(x, z, radius = PLAYER_RADIUS) {
    if (this.chase) return chaseBlocked(x, z, this.y, radius);
    if (archiveGateBlocks(this.roomDoors,x,z,radius)) return true;
    if (sceneGateBlocks(this.sceneDoors,x,z,radius)) return true;
    for (const [dx, dz] of [[-radius, -radius], [radius, -radius], [-radius, radius], [radius, radius]]) {
      if (this.map.at(x + dx, z + dz)?.kind === '#') return true;
    }
    return false;
  }

  groundAt(x,z) { return this.level.crimson ? archiveStairHeight(x,z) : 0; }

  canSee(a, b) {
    if (archiveGateOccludes(this.roomDoors,a,b,(a.y||0)+1.66,(b.y||0)+1.32)) return false;
    if (sceneGateOccludes(this.sceneDoors,a,b,(a.y||0)+1.66,(b.y||0)+1.32)) return false;
    return !firstSightWall(this.map, a.x, a.z, b.x, b.z, TILE);
  }

  getInteraction() {
    if (this.chase || this.life !== 'alive' || this.departing || this.y > .6) return null;
    let best = null;
    for (const target of this.interactionTargets) {
      const { tile } = target;
      const point = target.type === 'scene-door' ? sceneDoorInteractionPoint(tile, this) : tile;
      const range = distance(this, point);
      const reach = tile.reach ?? 1.68;
      if (range > reach || (best && range >= best.range) || !this.canSee(this, point)) continue;
      best = { ...target, range, id: target.type === 'scene-door' ? tile.id : key(tile) };
    }
    return best;
  }

  get ending() {
    return this.progress.powered && this.progress.evidence.length >= this.totalClues ? 'complete' : 'normal';
  }

  requiredPhase(id) { return this.level.requiredPhase?.[id]; }

  hasRecord(id) { return this.progress.evidence.includes(this.levelIndex + '/' + id); }

  interact() {
    const target = this.getInteraction();
    if (!target) return;
    const { tile, id, type } = target;
    if (type === 'scene-door') {
      tile.open = !tile.open;
      this.emit('sound', { name: 'room-door', position: tile });
      if (tile.open && tile.story && !tile.narrated) {
        tile.narrated = true;
        this.emit('story', { pair: tile.story, id: 'sceneDoor', door: tile.id });
      }
      return;
    }
    if (type === 'room-door') {
      tile.open = !tile.open;
      this.emit('sound',{name:'room-door',position:tile});
      return;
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
      this.hp = 3;
      this.emit('notice', { id: 'lamp' });
      this.emit('sound', { name: 'pickup', position: tile });
    } else if (type === 'power') {
      this.progress.powered = true;
      this.emit('notice', { id: 'power' });
      this.emit('sound', { name: 'interact', position: tile });
    } else {
      if (this.completed.size < this.map.stations.length) return this.emit('notice', { id: 'locked' });
      this.departing = true;
      this.moving = false;
      this.sprint = false;
      this.emit('sound', { name: 'door', position: tile });
    }
    this.emit('save');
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
      Math.hypot(this.map.spawn.x - x, this.map.spawn.z - z) < 1.35;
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
      const hear = (this.sprint ? 9.6 : this.quiet ? 0 : this.moving ? 3.5 : 0) * rules.ghostAlert;
      const confront = !sanctuary && range < (.65 + (this.quiet ? 4.55 : 6.3) + chapter * .72) * rules.ghostAlert && this.canSee(ghost, this);
      const detects = !sanctuary && (confront || (range < hear && (range < 2.5 || this.canSee(ghost, this))));
      const alertBefore = ghost.alert;
      ghost.alert = clamp(ghost.alert + dt * (detects ? 2.25 * rules.ghostAlert : sanctuary ? -2.1 : -.45), 0, 1);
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
        const speed = (ghost.alert > .64 ? 3.45 + chapter * .32 : 1.08 + chapter * .1) * rules.ghostSpeed;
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
    if (!this.blocks(this.x + step.x, this.z)) this.x += step.x;
    else stopAxis(this, 'x');
    if (!this.blocks(this.x, this.z + step.z)) this.z += step.z;
    else stopAxis(this, 'z');
    const travelled = Math.hypot(this.x - previousX, this.z - previousZ);
    this.moving = travelled > .0001;
    this.sprint &&= this.moving;
    this.stepDistance = this.moving ? this.stepDistance + travelled : 0;
    if (this.grounded && this.moving && this.stepDistance >= (this.quiet ? 1.65 : this.sprint ? 1.12 : 1.48)) {
      this.stepDistance = 0;
      const kind = this.map.at(this.x, this.z)?.kind;
      const surface = this.chase ? 'carpet' : kind === 'd' || kind === 'n' ? 'grate' : 'concrete';
      this.emit('sound', { name: 'step', position: { surface } });
    }
    this.stamina = this.chase ? 1 : clamp(this.stamina + dt * (this.sprint ? -.24 : .32), 0, 1);
    const tile = this.map.at(this.x, this.z);
    const supported = this.chase ? chaseFloor(runDistance(this.z),this.night) : floorActive(tile, this.night);
    if (tile && tile.kind !== '#') this.visited.add(this.tileKey(tile));
    if (this.grounded && supported) this.coyote = .098;
    else this.coyote = Math.max(0, this.coyote - dt);
    if (input.jump) this.jumpBuffer = .12;
    else this.jumpBuffer = Math.max(0, this.jumpBuffer - dt);
    if (this.jumpBuffer > 0 && this.coyote > 0) {
      this.vy = JUMP_SPEED;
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
      this.vy -= GRAVITY * dt;
      this.y += this.vy * dt;
      this.grounded = supported && this.vy <= 0 && this.y <= ground && prevY >= ground-.12;
      if (this.grounded || (!this.chase && supported && this.y < ground && this.y >= ground-.22 && !tile?.phase)) {
        if (this.vy < -4) this.emit('sound', { name: 'land' });
        this.y = ground;
        this.vy = 0;
        this.grounded = true;
      }
    }
    if (this.y < -2.55) this.startDeath('fall');
    this.atRisk = !supported && this.y < .46;
    if (this.grounded && hazardInPhase(tile, this.night) && hazardDischarging(hazardBeat(tile, this.time))) this.hurt();
  }

  step(input = {}, dt = STEP) {
    if (this.mode !== 'playing') return;
    this.time += dt;
    this.shiftFx = Math.max(0, this.shiftFx - dt / .18);
    this.shiftCooldown = Math.max(0, this.shiftCooldown - dt);
    this.shield = Math.max(0, this.shield - dt);
    if (this.life !== 'alive') { this.lifeStep(dt); return; }
    if (this.roomDoors.length) advanceArchiveDoors(this.roomDoors,this,this.ghosts,dt);
    if (this.sceneDoors.length) advanceSceneDoors(this.sceneDoors,this,this.ghosts,dt);
    if (this.departing) {
      this.door = Math.min(1, this.door + dt / 1.27);
      if (this.door >= 1) {
        if (this.levelIndex === this.levels.length - 1) {
          this.mode = 'won';
          this.progress.finished = true;
          this.emit('sound', { name: 'ending' });
          this.emit('save');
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
    if (input.interact) this.interact();
    if (this.departing) return;
    this.movement(input, dt);
    if (this.life !== 'alive') return;
    if (this.chase) {
      advancePursuit(this,dt);
      if (this.life === 'alive' && this.chase.distance >= BACKROOMS_TRACK.length) {
        this.departing = true;
        this.moving = this.sprint = false;
        this.emit('sound', { name:'door', position:this.map.exit });
      }
    } else {
      updateRoofCombat(this, dt, input.attack, (x, z) => floorActive(this.map.at(x, z), this.night));
      this.updateGhosts(dt);
    }
  }
}
