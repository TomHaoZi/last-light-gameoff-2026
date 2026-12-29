import { ductSound } from './duct-audio.js';
import { ductSnapshot, newDuct } from './duct-run.js';
import { ductInstructions, mountDuctHud } from './duct-hud.js';
import { DuctScene } from './duct-scene.js';
import { createPunches } from './motion-office.js';
import { createBriefing, installTimeOffice } from './time-office.js';
import { Visual } from './visual.js';
import { cameraSnapshot, cameraPosition, mouseLookDelta } from './camera-motion.js';
import { BACKROOMS_TRACK, nextChaseObstacle } from './backrooms-track.js';
import { HorrorAudio } from './audio.js';
import { Dialogue } from './dialogue.js';
import { tapes } from './tape-log.js';
import { mountCarbon } from './carbon-copy.js';
import { createTapeDeck } from './tape-player.js';
import { FilmPlayer } from './film-player.js';
import { Simulation3D, SAVE_KEY, STEP } from './simulation.js';
import { clerkCaptureFrame } from './mourning-capture.js';
import { openRun, commitRun, restartRunSession } from './save.js';
import { MOUSE_RIGHT, bindRightMouse, createPlayerSettings } from '../player-settings.js';
import { mountPlayerSettings } from '../settings-panel.js';
import { activateMobilePlay, clearMobileMotion, isMobilePlay, mobileMotion } from '../mobile-play.js';
import { PRACTICE_CHAPTERS, practiceRun } from './chapter-practice.js';
import { bindMobileHud } from './mobile-hud.js';
import { TILE } from './levels.js';
import { storyRecordsFor, storyEndingCopy, STORY_TRANSITIONS } from './story-records.js';
import { SHIFT_SHOTS, ordinaryLifeShot, shiftShot } from './shift-cinematics.js';
import { liftRidePose } from './lift-ride.js';
import { createShiftDial } from './shift-dial.js';
import {
  LIFT_DIRECTORY_ORDER,
  floorById,
  floorProgressSummary,
  transitBanner,
  travelDirection,
} from './building-lift.js';

const $ = id => document.getElementById(id);
const canvas = $('scene');
const ductHud = mountDuctHud($('stage'));
let ductView, ductPreview;
const settingsKey = SAVE_KEY + '-settings';
const read = name => {
  try { return JSON.parse(localStorage.getItem(name)); } catch { return null; }
};
function write(name, data) {
  try { localStorage.setItem(name, JSON.stringify(data)); return true; } catch { return false; }
}

const strings = {
  en: {
    intro: 'Gary clocked out at 17:59. Twelve years later, you still have his keys. Tonight, you promised to take his shift.',
    handover: '17:59 / THE FINAL HANDOVER', title: 'LAST LIGHT', subtitle: 'ONE MORE SHIFT',
    start: 'Play 3D', resumeSave: 'Continue 3D', play2D: 'Play 2D', settings: 'Settings', on: 'Sound on', off: 'Sound off',
    pause: 'Pause', paused: 'Take a breath.', pausedStory: 'When you’re ready, go back in. Your work is recorded at the last lamp.',
    resume: 'Resume shift', before: 'DAY · BEFORE THE FIRE', after: 'NIGHT · AFTER THE FIRE',
    chapter: 'CHAPTER', hp: 'INTEGRITY', journal: 'Journal',
    tip: 'Headphones recommended · Flashing lights, blood, horror and distortion',
    controlsTitle: 'Controls', phaseControl: 'Switch day / night', toDay: 'Switch to day', toNight: 'Switch to night',
    move: 'Move', look: 'Look around', use: 'Interact', jump: 'Jump', mouse: 'Move the mouse',
    drag: 'Drag the scene', onScreen: 'On-screen buttons', tapDayNight: 'Day / Night button',
    firstSteps: 'Save at the emergency lamp. Switch to night for the first bridge.',
    exitReady: 'Take the lift beside the fire interlock.',
    archiveExit: 'Take the lift beyond Gary’s wing.',
    bloodMoon: 'The moon has risen red. The building knows you are still inside.',
    finishedObjective: 'The shift is complete. The service lift can take you back to any floor.',
    liftCall: 'Call service lift · choose any floor',
    liftBoard: 'Boarding · doors closing',
    liftArrive: 'Doors opening',
    liftMoving: 'Travelling · doors locked',
    buildingLocked: 'Other floors still need their handover. Take the service lift back to finish them.',
    returnInside: 'Open the exit door and step back inside',
    crimsonArrival: 'She only moves when you cannot see her. Keep her in the frame.',
    mourningArrival: 'Someone is crying. There’s a gramophone by the lift.',
    mourningNote: 'Play the gramophone',
    mourningRule: 'If the centre of your view meets her body, she rushes you at any distance. Look at the floor or turn until your crosshair clears her whole body. Keep your distance as you pass.',
    mourningLook: 'LOOK AWAY',
    mourningCharge: 'LOOK AWAY · SHE’S COMING',
    mourningBreak: 'KEEP LOOKING AWAY', mourningAggression: 'Mourning Clerk aggression',
    mourningContact: 'YOU GOT TOO CLOSE',
    gaze: 'IT CAUGHT YOUR EYE',
    mourningRevival: 'Listen for her. Aim at the floor until your crosshair clears her whole body.',
    roofExit: 'The roof exit is open. Leave when you’re ready.',
    roofCircuit: 'The exit is open. Its independent light is still off.',
    strike: 'Strike', tool: 'Pipe wrench', toolReady: 'Aim at an apparition at close range', toolSwing: 'Swinging',
    toolHit: 'Staggered', toolBanished: 'Apparition banished', toolMiss: 'Miss · close the distance and aim',
    lampSteps: 'Switch to night to reveal the bridge ahead.',
    shortcutKeys: (sprint, jump, shift) => `Hold ${sprint}, jump with ${jump}, switch midair with ${shift}.`,
    shortcutTouch: 'Hold Sprint, tap Jump, then tap Day / Night in the air.',
    legend: (move, use) => `${move} Move · Mouse Look · ${use} Interact`, pauseLegend: key => `${key} Pause and release mouse`,
    capture: 'Capture mouse', captureFailed: 'Move the mouse within the scene to look around. Click the scene to retry capture.',
    controls: 'Move the mouse to look around. The game captures it when you start or resume. On touch screens, drag the scene and use the on-screen buttons.',
    volume: 'Master volume', mouseSensitivity: 'Mouse sensitivity', quality: 'Graphics', ultra: '4K Ultra', high: 'High', medium: 'Balanced', low: 'Performance', adaptive: 'Adaptive resolution', fpsMonitor: 'Show frame rate', reduced: 'Reduce effects & disable twists',
    restart: 'Restart 3D shift', restartConfirm: 'Confirm 3D restart', lift: 'Open exit', lampAction: 'Rest at emergency lamp', powerAction: 'Power the exit light', work: 'Operate station', clue: 'Read evidence',
    workDone: 'Handover logged.', clueFound: 'Evidence recorded.', lamp: 'Checkpoint saved. Integrity restored.',
    reviewRecord: 'Reread journal entry', lightOn: 'Exit light is on', lightOff: 'exit light has no power',
    remainingRecords: n => `${n} unread ${n === 1 ? 'record stays' : 'records stay'} on this floor`,
    remainingStations: n => `Exit locked · ${n} ${n === 1 ? 'station' : 'stations'} left`,
    power: 'The emergency light will stay on when you leave.', locked: 'Finish the handover at all three stations first.',
    needDay: 'This equipment works at 17:59. Switch to day.', needNight: 'This memory exists at 18:00. Switch to night.',
    warning: 'It’s coming. Break line of sight or reach a lamp.', fall: 'THE FLOOR IS GONE', ghost: 'IT FOUND YOU', machinery: 'INTEGRITY LOST',
    revival: 'BACK AT THE LAMP', journalEmpty: 'No evidence recorded yet. Look for documents in the building.', evidence: 'Evidence', workCount: 'stations completed',
    normalTitle: 'The door is open.', fullTitle: 'The last light stays on.',
    normal: 'You finished the handover and made it to the street. The register is still missing part of the story. The building waits for someone to read it.',
    full: 'You restored the record. Gary stayed. He held the doors while the others got out. You leave his name on the register and a light for the next person.',
    run: 'Shift complete', fps: '3D could not start. This build requires a browser with WebGL 2 enabled.', saveFailed: 'Browser storage is unavailable. You can play, but progress will not persist.',
    protectedSave: 'Your existing save cannot be loaded in this version. It is protected. Play for this session, or choose Restart in Settings to back it up and begin a new save.',
    staleSave: 'Another tab updated the save. Pause and continue to load the latest progress.',
    newerSave: 'Loaded the progress saved in the other tab.',
    quiet: 'Quiet', sprint: 'Sprint', shift: 'Day / Night', touchUse: 'Use', directions: ['Forward', 'Left', 'Back', 'Right']
  },
  zh: {
    intro: '17:59，Gary 打卡离岗。十二年了，他的钥匙还在你手里。今晚，该你去接班了。',
    handover: '17:59 / 最后一次交班', title: '最后一盏灯', subtitle: '再值一班',
    start: '玩 3D 版', resumeSave: '继续 3D 版', play2D: '玩 2D 版', settings: '设置', on: '声音开', off: '声音关',
    pause: '暂停', paused: '喘口气。', pausedStory: '准备好再回去。已经完成的工作会保存在最近的应急灯。',
    resume: '继续值班', before: '白天 · 火灾之前', after: '黑夜 · 火灾之后', chapter: '章节', hp: '生命', journal: '日志',
    tip: '推荐戴耳机 · 含闪光、血腥、恐怖画面和空间扭曲',
    controlsTitle: '操作指南', phaseControl: '切换白天 / 黑夜', toDay: '切到白天', toNight: '切到黑夜',
    move: '移动', look: '转动视角', use: '互动', jump: '跳跃', mouse: '直接移动鼠标',
    drag: '拖动画面', onScreen: '屏幕按钮', tapDayNight: '「昼夜」按钮',
    firstSteps: '在应急灯处存档。切到黑夜，就能看见第一座桥。',
    exitReady: '去消防联锁旁搭电梯。',
    archiveExit: '穿过 Gary 的办公区，去尽头搭电梯。',
    bloodMoon: '月亮升起来了，是红的。大楼知道你还在里面。',
    finishedObjective: '交班已经完成。大楼服务电梯可以带你回任何一层。',
    liftCall: '呼叫服务电梯 · 选择楼层',
    liftBoard: '正在进电梯 · 门要关了',
    liftArrive: '门正在打开',
    liftMoving: '电梯运行中 · 门已锁闭',
    buildingLocked: '其他楼层还有交接工作没完成。搭服务电梯回去处理。',
    returnInside: '重新开门，走回楼里',
    crimsonArrival: '看不见她时，她才会动。别让她离开画面。',
    mourningArrival: '有人在哭。电梯旁放着一台留声机。',
    mourningNote: '播放留声机录音',
    mourningRule: '准星中心对上她的身体，无论多远，她都会冲来。看脚下地面，或转开直到准星完全离开她的身体。绕行时保持距离。',
    mourningLook: '移开视线',
    mourningCharge: '快移开视线 · 她在靠近',
    mourningBreak: '继续避开视线', mourningAggression: '默哀档案员的攻击性',
    mourningContact: '你离它太近了',
    gaze: '它抓住了你的视线',
    mourningRevival: '听哭声辨位。看脚下地面，让准星完全离开她的身体。',
    roofExit: '屋顶出口已打开。准备好就可以离开。',
    roofCircuit: '屋顶出口已打开，门边的独立应急灯还没通电。',
    strike: '挥击', tool: '管钳', toolReady: '靠近并对准显形的鬼影', toolSwing: '挥击中',
    toolHit: '鬼影被打退', toolBanished: '鬼影已驱散', toolMiss: '未命中 · 靠近并对准',
    lampSteps: '切到黑夜，让前方的桥出现。',
    shortcutKeys: (sprint, jump, shift) => `按住 ${sprint} 冲刺，用 ${jump} 跳跃，在空中按 ${shift} 切换。`,
    shortcutTouch: '按住「冲刺」，点「跳跃」，再在半空点「昼夜」。',
    legend: (move, use) => `${move} 移动 · 鼠标转视角 · ${use} 互动`, pauseLegend: key => `${key} 暂停并释放鼠标`,
    capture: '捕获鼠标', captureFailed: '在画面内移动鼠标来转动视角。点击画面可重试捕获。',
    controls: '移动鼠标即可转动视角。进入或继续值班时会自动捕获鼠标。触屏可拖动画面并使用屏幕按钮。',
    volume: '总音量', mouseSensitivity: '鼠标灵敏度', quality: '画质', ultra: '4K 超高清', high: '高', medium: '均衡', low: '性能', adaptive: '自适应分辨率', fpsMonitor: '显示帧率', reduced: '减弱视觉特效，关闭扭曲', restart: '重开 3D 值班', restartConfirm: '确认重开 3D 版',
    lift: '打开出口', lampAction: '在应急灯休息', powerAction: '给出口灯通电', work: '操作设备', clue: '查看线索', workDone: '交班已记录。', clueFound: '线索已记下。',
    lamp: '检查点已保存，生命恢复。', power: '你离开后，应急灯也会继续亮着。', locked: '先完成本区的三项交接工作。',
    reviewRecord: '重读日志里的记录', lightOn: '出口灯已通电', lightOff: '出口灯还未通电',
    remainingRecords: n => `离开会错过本层 ${n} 份未读记录`,
    remainingStations: n => `出口未解锁 · 还剩 ${n} 项交接`,
    needDay: '设备只在 17:59 运转，切到白天。', needNight: '这段记忆只在 18:00 出现，切到夜晚。',
    warning: '它来了。拐弯甩开它，或者跑到应急灯下。', fall: '脚下的路消失了', ghost: '它找到你了', machinery: '生命耗尽', revival: '在应急灯下醒来',
    journalEmpty: '还没有线索。留意楼里的文件。', evidence: '线索', workCount: '项交接已完成',
    normalTitle: '门开了。', fullTitle: '最后一盏灯没有熄灭。',
    normal: '你做完了交接，回到了街上。登记簿里仍缺着一段故事。大楼还在等人把它读完。',
    full: '你修正了登记簿。Gary 没有离开，他一直撑着门，直到其他人出去。你把他的名字留在纸上，也为下一个人留了一盏灯。',
    run: '交班完成', fps: '3D 版启动失败。请用支持并启用了 WebGL 2 的浏览器。', saveFailed: '浏览器存储不可用。可以继续玩，但本次进度无法保存。',
    protectedSave: '此版本无法读取现有存档，已保留原档。可以临时游玩，或在设置里选择重新开始，备份原档后建立新存档。',
    staleSave: '其他标签页更新了存档。暂停后点继续，即可载入最新进度。',
    newerSave: '已载入另一标签页保存的进度。',
    quiet: '轻声', sprint: '冲刺', shift: '昼夜', touchUse: '互动', directions: ['前进', '左移', '后退', '右移']
  }
};

const prefs = read(settingsKey) ?? {};
const coarsePointer = matchMedia('(pointer: coarse)');
const finePointer = matchMedia('(any-pointer: fine)');
let lang = ['en', 'zh'].includes(prefs.lang) ? prefs.lang : (navigator.language?.startsWith('zh') ? 'zh' : 'en');
let muted = prefs.muted === true;
let volume = Number.isFinite(prefs.volume) ? Math.max(0, Math.min(1, prefs.volume)) : .8;
let mouseSensitivity = Number.isFinite(prefs.mouseSensitivity) ? Math.max(.5, Math.min(2, prefs.mouseSensitivity)) : 1;
let storage;
try { storage = window.localStorage; } catch {}
const preferences = createPlayerSettings('3d', storage);
let storedRun = await openRun(storage);
let state = new Simulation3D({ progress: storedRun.progress });
state.difficulty = preferences.difficulty;
state.quality = ['ultra', 'high', 'medium', 'low'].includes(prefs.quality) ? prefs.quality : (coarsePointer.matches ? 'medium' : 'high');
state.autoResolution = typeof prefs.adaptive === 'boolean' ? prefs.adaptive : !['high','ultra'].includes(state.quality);
let showFps = prefs.showFps === true;
state.reduceMotion = typeof prefs.reduced === 'boolean' ? prefs.reduced : matchMedia('(prefers-reduced-motion: reduce)').matches;
const sound = new HorrorAudio();
const dialogue = new Dialogue(sound, $('dialogue'));
// A contact sheet belongs to this visit, never to a save or a practice neighbour.
const contactSheets = new WeakMap();
const film = new FilmPlayer(sound,dialogue,run => contactSheets.get(run)?.get('03'));
const deck = createTapeDeck($('tape-deck'),dialogue,{
  mute: toggleSound,
  pin(photo) {
    if (!contactSheets.has(state)) contactSheets.set(state, new Map());
    contactSheets.get(state).set(photo.tape.number, photo);
  },
  ejected(note) {
    clearInput(); previousCamera=null;
    if (state.mode==='playing' && !document.hidden && document.hasFocus()) {
      dialogue.resume(); focusScene(); notice(note,6);
    }
  }
});
let filmUnfocused = false, lastStill = null;
dialogue.preload();
const keys = new Map();
const touchKeys = new Map();
let edges = {}, noticeUntil = 0, lastChapter = -1, lastFrame = 0, accumulator = 0;
let previousCamera = null, renderedCamera = null, skipLockedMotion = false;
const actorTrail = [];
let previouslyLocked = false, freeMouse = null, dragging = null, previousHUD = '', previousStamina = -1, visual = null, error = null;
let overlayMode = '';
let cinematic = null;
let settledSuccess = null;
let campaignState = null;
let modelBlocked = false;
let modelStatus = '';
const chapterDialog = $('chapter-picker');
const liftDialog = $('lift-panel');
let liftDialogSource = 'arrival';
const t = () => strings[lang];
const screenText = (id, value) => { $(id).textContent = value; };
const primaryBindings = new Map();
const binding = action => primaryBindings.get(action);
const bindings = action => preferences.label(action, lang);
const movementKeys = () => ['forward', 'left', 'back', 'right'].map(binding).join(' · ');
const controls = mountPlayerSettings($('gameplay-settings'), preferences, { onChange: () => {
  clearInput();
  state.difficulty = preferences.difficulty;
  labels();
} });

function savePrefs() {
  document.documentElement.toggleAttribute('data-quiet-print',state.reduceMotion);
  write(settingsKey, { lang, muted, volume, mouseSensitivity, quality: state.quality, adaptive: state.autoResolution, showFps, reduced: state.reduceMotion });
}

function saveProgress() {
  if (campaignState) return;
  const session = storedRun, previousIssue = session.issue;
  if (previousIssue === 'staleSave' || previousIssue === 'protectedSave') return;
  commitRun(storage, state.saveData(), session).then(issue => {
    if (storedRun === session && issue && issue !== previousIssue) notice(t()[issue], 5);
  });
}

function notice(copy, secs = 3) {
  screenText('notice', copy);
  noticeUntil = performance.now() + secs * 1000;
  $('notice').hidden = false;
}

function readyVisual() {
  try {
    const renderer = new Visual(canvas);
    renderer.load(state.level, state.map);
    visual = renderer;
    lastChapter = state.level.id;
  } catch (reason) {
    console.error(reason);
    error = reason;
  }
}
readyVisual();
// Start the street load in the title screen. Continuing an ordinary save
// avoids fetching the prologue altogether.
if (!storedRun.progress || state.mode === 'won') film.prepare(visual);

canvas.addEventListener('webglcontextlost', event => {
  event.preventDefault();
  error = new Error('WebGL context lost');
  pause();
  updateScreen(true);
});
canvas.addEventListener('webglcontextrestored', () => {
  error = null;
  if (!visual) readyVisual();
  updateScreen(true);
});

function startupErrorText(reason) {
  const message = reason?.message ?? String(reason);
  if (message.includes('Error creating WebGL context')) return t().fps;
  if (message === 'WebGL context lost') return lang === 'zh'
    ? '浏览器的图形连接已中断。如果画面没有恢复，请刷新此页。'
    : 'The graphics context was lost. Reload this page if the scene does not recover.';
  return lang === 'zh' ? `3D 场景加载失败：${message}` : `The 3D scene could not load: ${message}`;
}

function currentObjective() {
  const { level, completed, map, progress } = state;
  if (state.chase && state.departing) return lang === 'zh' ? '门开了。你可以喘口气了。' : 'The door gives. You can breathe.';
  if (state.chase?.started) return lang === 'zh' ? '奔向绿灯防火门。' : 'Reach the green fire door.';
  if (progress.finished && !state.chase && completed.size >= map.stations.length) return t().finishedObjective;
  if (level.id === 'roof' && completed.size >= map.stations.length && !state.handoverReady()) return t().buildingLocked;
  if (level.crimson && completed.size === map.stations.length) return lang === 'zh' ? '门闩已开。看着她，倒退到身后的门。' : 'Latches released. Watch her as you back toward the door.';
  if (level.id === 'roof' && !state.chase) {
    const zh = lang === 'zh';
    if (!completed.has('B')) return zh ? '白天：从电梯向西跨桥，到种植区。' : 'Day: take the west catwalk from the lift to the planting beds.';
    if (!completed.has('A')) return zh ? '留在白天，向东过桥，到中央温室。' : 'Stay in day and cross east to the central greenhouse.';
    if (!completed.has('C')) return zh ? '沿南侧白天桥去水塔；在白天操作水泵。' : 'Take the south day bridge to the towers. Operate the pump in day.';
    const crossing = zh ? '水塔北侧：站稳后切到黑夜，沿瞭望台向西到出口。' : 'North of the towers: switch to night on solid ground, then cross the lookout west to the exit.';
    if (state.z >= 4 * TILE || state.x >= 18 * TILE) return crossing;
  }
  if (state.chase || completed.size < map.stations.length) return lang === 'zh' ? level.objectiveZh : level.objective;
  if (map.power) return progress.powered ? t().roofExit : t().roofCircuit;
  return level.id === 'office' ? t().archiveExit : t().exitReady;
}

let refreshTouchLayout=()=>{};
function updateScreen(force = false) {
  const mode = error ? 'error' : state.mode;
  if (mode === overlayMode && !force) return;
  overlayMode = mode;
  refreshTouchLayout();
  const copy = t();
  const active = mode === 'playing';
  const caption = $('dialogue');
  if (mode === 'won') $('screen-story').after(caption);
  else if (!caption.parentElement.matches('.feedback')) document.querySelector('.feedback').prepend(caption);
  $('intro').hidden = active;
  $('hud').hidden = !active;
  $('pause').hidden = !active;
  $('classic-link').hidden = active;
  $('quick-guide').hidden = mode !== 'menu' && mode !== 'paused';
  $('phase-primer').hidden = $('quick-guide').hidden || Boolean(state.level.fixedNight);
  $('touch-shift').toggleAttribute('disabled', Boolean(state.level.fixedNight&&!state.duct));
  screenText('touch-quiet',state.duct?(lang==='zh'?'回头':'Glance'):copy.quiet);
  $('screen-tip').hidden = mode !== 'menu';
  $('start').hidden = mode === 'error';
  $('choose-chapter').hidden = active || mode === 'error';
  $('reenter-building').hidden = active || mode !== 'won';
  $('replay-ending').hidden = mode !== 'won';
  screenText('replay-ending',lang === 'zh' ? '重看结局' : 'Watch ending again');
  $('leave-practice').hidden = active || !campaignState;
  $('practice-badge').hidden = !active || !campaignState;
  updateMouseLook();
  $('intro').classList.toggle('compact', mode !== 'menu');
  if (active) return;
  const enteringBoiler = state.levelIndex === 0 && !state.completed.size && state.checkpoint === state.map.spawn;
  screenText('guide-note', state.level.crimson ? state.level.guide[lang === 'zh' ? 1 : 0] : enteringBoiler ? copy.firstSteps : state.level.mourning ? copy.mourningRule : currentObjective());
  screenText('screen-strap', mode === 'won' ? copy.run : copy.handover);
  if (mode === 'menu' && lang === 'en') $('screen-title').replaceChildren('LAST ', document.createElement('br'), 'LIGHT');
  else screenText('screen-title', mode === 'paused' ? copy.paused : mode === 'won' ? (state.ending === 'complete' ? copy.fullTitle : copy.normalTitle) : copy.title);
  screenText('screen-subtitle', copy.subtitle);
  screenText('screen-story', mode === 'error' ? startupErrorText(error) : mode === 'paused' ? copy.pausedStory : mode === 'won' ? storyEndingCopy(state.ending, lang, state.progress) : copy.intro);
  screenText('start', mode === 'won' ? copy.journal : mode === 'paused' ? copy.resume : storedRun.progress ? copy.resumeSave : copy.start);
  screenText('screen-tip', storedRun.issue ? copy[storedRun.issue] : copy.tip);
  if (state.duct && mode!=='error') {
    const zh=lang==='zh', clear=state.duct.mode==='clear';
    screenText('guide-note',clear ?
      (zh?'计时钟走到了下一分钟。':'The punch clock finally ticked over.') :
      (zh?'管中影会从通风井抄近路。停转的风机安静得出奇。':
        'Aranea takes shortcuts through the ceiling. A dead fan makes no sound.'));
    screenText('screen-strap',zh?'第六章　/　最后的管道':'VI  /  THE LAST DUCT');
    screenText('screen-story',clear?(zh?'排风口已经合上，你跑过了八道岔口。':'All eight junctions cleared. The duct is sealed.'):ductInstructions(zh));
    if (clear) {
      screenText('screen-title',zh?'逃出生天':'Out of reach');
      screenText('start',zh?'再跑一次':'Run again');
    }
  }
}

const cinematicLayer = $('shift-cinematic');
const cinematicCopy = $('shift-cinematic-copy');
const cinematicSkip = $('shift-cinematic-skip');

function beginCinematic(kind) {
  settledSuccess = null;
  cinematic = {kind, time: 0};
  cinematicLayer.dataset.shot = kind;
  cinematicLayer.hidden = false;
  cinematicSkip.hidden = !['arrival','threshold'].includes(kind);
  cinematicCopy.hidden = kind === 'success';
  const title = lang === 'zh' ? state.level.zh : state.level.title;
  const currentFloor = floorById(state.floorId?.());
  const thresholdCaption = currentFloor
    ? `${currentFloor.code} · ${currentFloor.title[Number(lang === 'zh')]}`
    : title;
  const departureCaption = state.pendingTransit
    ? transitBanner(state.pendingTransit, lang)
    : (lang === 'zh' ? `离开 · ${title}` : `LEAVING · ${title}`);
  cinematicCopy.textContent = kind === 'arrival' ?
    (lang === 'zh' ? '17:59。值完这班，把出口那盏灯留着。' : '17:59. Finish the handover. Leave the exit light on.') :
    kind === 'threshold' ? thresholdCaption : kind === 'departure' ? departureCaption : '';
  const first = shiftShot(kind,0,state.reduceMotion);
  cinematicLayer.style.setProperty('--scene-black', first.black.toFixed(3));
  cinematicLayer.style.setProperty('--scene-caption', first.caption.toFixed(3));
  cinematicSkip.textContent = kind === 'threshold'
    ? (lang === 'zh' ? '跳过进场' : 'Skip entry')
    : (lang === 'zh' ? '跳过开场' : 'Skip opening');
}

function finishCinematic() {
  if (cinematic?.kind === 'success') {
    settledSuccess = {...shiftShot('success', SHIFT_SHOTS.success, state.reduceMotion), settled:true};
  }
  cinematic = null;
  cinematicLayer.hidden = true;
  $('intro').removeAttribute('data-finishing');
}

function advanceCinematic(dt) {
  if (!cinematic) return state.mode === 'won' ? settledSuccess : null;
  const {kind} = cinematic;
  const mode = kind === 'success' ? 'won' : 'playing';
  if (state.mode === 'playing' && kind === 'departure') cinematic.time = state.door * SHIFT_SHOTS.departure;
  else cinematic.time += dt;
  if (cinematic.time >= SHIFT_SHOTS[kind] || state.mode !== mode || state.life !== 'alive' || error) {
    finishCinematic();
    return state.mode === 'won' ? settledSuccess : null;
  }
  const frame = shiftShot(kind, cinematic.time, state.reduceMotion);
  cinematicLayer.style.setProperty('--scene-black', frame.black.toFixed(3));
  cinematicLayer.style.setProperty('--scene-caption', frame.caption.toFixed(3));
  if (kind === 'success') {
    $('intro').dataset.finishing = '';
    $('intro').style.setProperty('--finish-caption', frame.caption.toFixed(3));
  }
  return frame;
}

cinematicSkip.onclick = () => {
  finishCinematic();
  focusScene();
};

function rollFilm(kind) {
  finishCinematic();
  clearInput();
  previousCamera = null;
  accumulator = 0;
  lastStill = null;
  film.play(kind,visual);
  filmUnfocused = false;
}

function endFilm(reason) {
  if (!film.reel) return;
  const kind=film.close(state,lang);
  clearInput();
  previousCamera = null;
  accumulator = 0;
  lastStill = null;
  if(visual) {
    visual.shadowTime = -1;
    visual.renderQuality = null;
    visual.overlayFrame = null;
    visual.frameBudget.resetMeasurement();
  }
  updateScreen(true);
  if(kind==='opening') {
    if(reason!=='skip')beginCinematic('arrival');
    notice(storedRun.issue ? t()[storedRun.issue] : t().firstSteps,8);
    dialogue.play('boilerGuide');
    focusScene();
  } else {
    if(reason==='fallback')dialogue.play(state.ending==='complete'?'recovered':'farewell',{repeat:true});
    beginCinematic('success');
    $('start').focus({preventScroll:true});
  }
}
film.skip.onclick=()=>endFilm('skip');
$('replay-ending').onclick=()=>{
  if(state.mode!=='won'||film.reel)return;
  sound.start().catch(e=>console.warn('Audio unavailable.',e));
  rollFilm(state.ending);
};

function labels() {
  const copy = t();
  for (const { id } of preferences.actions) primaryBindings.set(id, preferences.label(id, lang, true));
  document.documentElement.lang = lang === 'en' ? 'en' : 'zh-CN';
  dialogue.setLanguage(lang);
  controls.update(lang);
  [
    ['choose-chapter', lang === 'zh' ? '选择关卡' : 'Choose Chapter'],
    ['reenter-building', copy.returnInside],
    ['leave-practice', lang === 'zh' ? '返回主线' : 'Return to Campaign'],
    ['practice-badge', lang === 'zh' ? '关卡练习 · 不计入主线' : 'Practice · Not saved'],
    ['language', lang === 'en' ? '中文' : 'EN'], ['mute', muted ? copy.off : copy.on], ['pause', copy.pause],
    ['settings-button', copy.settings], ['classic-link', copy.play2D], ['controls-copy', copy.controls],
    ['volume-label', copy.volume], ['mouse-sensitivity-label', copy.mouseSensitivity], ['quality-label', copy.quality], ['adaptive-label', copy.adaptive], ['fps-label', copy.fpsMonitor], ['reduced-label', copy.reduced],
    ['voice-edits', lang === 'zh' ? '真人录音与 Qwen3-TTS 合成对白。Gary、档案员与引导使用合成语音。实录乐器来自 Versilian Studios。' : 'Human recordings with synthetic English dialogue for Gary, the Clerk and guides (Qwen3-TTS). Instruments by Versilian Studios.'],
    ['voice-credits', lang === 'zh' ? '配音演员与录音来源' : 'Voice cast and recording credits'], ['restart', copy.restart], ['confirm-restart', copy.restartConfirm], ['health-label', copy.hp],
    ['touch-quiet', copy.quiet], ['touch-sprint', copy.sprint], ['touch-jump', copy.jump], ['touch-shift', copy.shift], ['touch-use', copy.touchUse], ['touch-attack', copy.strike],
    ['guide-title', copy.controlsTitle], ['guide-phase', copy.phaseControl], ['primer-action', copy.phaseControl], ['guide-move', copy.move], ['guide-look', copy.look],
    ['guide-use', copy.use], ['guide-jump', copy.jump], ['mouse-look', copy.capture],
    ['panel-edition', lang === 'zh' ? '第一人称版' : 'First-person edition'],
    ['system-settings-title', lang === 'zh' ? '画面、音频与鼠标' : 'Display, audio and mouse']
  ].forEach(([id, value]) => screenText(id, value));
  const touch = isMobilePlay();
  const keyCap = key => Object.assign(document.createElement('kbd'), { textContent: key });
  $('guide-phase-key').replaceChildren(touch ? copy.tapDayNight : keyCap(bindings('shift')));
  $('primer-key').replaceChildren(touch ? copy.tapDayNight : keyCap(binding('shift')));
  $('guide-move-key').replaceChildren(touch ? copy.onScreen : keyCap(movementKeys()));
  $('guide-look-key').replaceChildren(touch ? copy.drag : copy.mouse);
  $('guide-use-key').replaceChildren(touch ? copy.onScreen : keyCap(bindings('interact')));
  $('guide-jump-key').replaceChildren(touch ? copy.onScreen : keyCap(bindings('jump')));
  screenText('phase-key', binding('shift'));
  $('gaze-meter').setAttribute('aria-label', copy.mourningAggression);
  document.querySelectorAll('.pad button').forEach((button, index) => button.setAttribute('aria-label', copy.directions[index]));
  $('journal').replaceChildren(copy.journal, ...(touch ? [] : [keyCap(binding('journal'))]));
  $('journal').title = touch ? copy.journal : `${copy.journal} (${binding('journal')})`;
  $('quality').options[0].text = copy.high;
  $('quality').options[1].text = copy.medium;
  $('quality').options[2].text = copy.low;
  $('quality').options[3].text = copy.ultra;
  $('mute').setAttribute('aria-pressed', String(muted));
  $('mute').setAttribute('aria-label', lang === 'zh' ? (muted ? '打开声音' : '静音') : (muted ? 'Unmute audio' : 'Mute audio'));
  $('close-panel').setAttribute('aria-label', lang === 'zh' ? '关闭' : 'Close');
  previousHUD = '';
  updateScreen(true);
}

function loadChapter() {
  if (lastChapter === state.level.id) return;
  dialogue.stop();
  // Direct duct practice never renders the roof or uses its monsters.
  if (!state.duct?.practice) visual?.load(state.level, state.map, state.liftRide?.swapped);
  lastChapter = state.level.id;
  previousHUD = '';
  if (!state.liftRide && !state.duct) showLandingNotice();
  updateScreen(true);
}

function showLandingNotice(){
  const bridge = state.level.crimson ? 'archive' : state.chase ? 'transfer' : state.level.id === 'roof' ? 'roof' : null;
  if (bridge) notice(STORY_TRANSITIONS[bridge][Number(lang === 'zh')], 9);
  else notice(lang === 'zh' ? state.level.subtitleZh : state.level.subtitle, 5);
}

// A remapped action owns its key even beside a lift. The normal Use key
// still operates the entry panel even if every shortcut has been bound.
function directoryKey() {
  return ['KeyG','KeyL','KeyV','KeyB','KeyH'].find(code => !preferences.actionFor(code));
}

function interactionPrompt({ type, id, tile }) {
  const copy = t();
  const use = promptKey('interact');
  if (type === 'scene-door') {
    const side = lang === 'zh'
      ? (tile.open ? '关门' : '开门')
      : (tile.open ? 'Close door' : 'Open door');
    return use + side + (tile.title && (!tile.secret||tile.open) ? ' · '+tile.title[Number(lang==='zh')] : '');
  }
  if(type==='trace') {
    const tape=tapes.get(tile.title[0]);
    if(tape)return use+(lang==='zh'?'播放录像带 ':'Play VHS ')+tape.number+' · '+tape.title[Number(lang==='zh')];
    return use+(lang==='zh'?'查看 · ':'Inspect · ')+tile.title[Number(lang==='zh')];
  }
  if (type==='room-door') return use+(tile.open ? (lang==='zh'?'关门':'Close room door') : (lang==='zh'?'开门':'Open room door'));
  if (type === 'arrival-lift') {
    return use + t().liftCall;
  }
  if (type === 'station') {
    if (state.completed.has(id)) return copy.workDone;
    const phase = state.requiredPhase(id);
    if (phase && phase !== (state.night ? 'night' : 'day')) return phase === 'night' ? copy.needNight : copy.needDay;
    return use + copy.work;
  }
  if (type === 'clue') return use + (state.hasRecord(id) ? copy.reviewRecord : copy.clue);
  if (type === 'note') return use + copy.mourningNote;
  if (type === 'power') return state.progress.powered ? copy.lightOn : use + copy.powerAction;
  if (type === 'lamp') return use + copy.lampAction;

  const stationsLeft = state.map.stations.length - state.completed.size;
  const shortcut = directoryKey();
  const liftHint = state.level.id === 'roof' || !shortcut || isMobilePlay() ? '' :
    ` · ${shortcut.slice(3)} ${lang === 'zh' ? '选层直达' : 'Select floor'}`;
  if (isMobilePlay() && state.floorId() && state.level.id !== 'roof') {
    return (stationsLeft ? copy.remainingStations(stationsLeft) + ' · ' : '') + copy.liftCall;
  }
  if (stationsLeft) return copy.remainingStations(stationsLeft) + (state.floorId?.() ? liftHint : '');
  let text = use + copy.lift;
  const unread = state.map.clues.reduce((count, tile) => count + Number(!state.hasRecord(tile.key)), 0);
  if (unread) text += ' · ' + copy.remainingRecords(unread);
  if (state.map.power && !state.progress.powered) text += ' · ' + copy.lightOff;
  return text + (state.floorId?.() ? liftHint : '');
}

function promptKey(action) {
  return isMobilePlay() ? '' : `[${binding(action)}] `;
}

function pursuitPrompt() {
  const zh = lang === 'zh', touch = isMobilePlay();
  if (!state.chase.started) {
    if (touch) return zh ? '按住前进奔跑 · 跳过断口 · 左右绕架 · 切换长桥' : 'Hold forward to run · Jump gaps · Dodge shelving · Switch bridges';
    const [forward, jump, left, right, shift] = ['forward', 'jump', 'left', 'right', 'shift'].map(binding);
    return zh ? `按住 ${forward} 奔跑 · ${jump} 跳跃 · ${left} / ${right} 绕架 · ${shift} 切换长桥`
      : `Hold ${forward} to run · ${jump} to jump · ${left} / ${right} to dodge · ${shift} to switch bridges`;
  }
  const part = nextChaseObstacle(state.chase.distance);
  const bend=state.chase.fold;
  const route=bend?.side<0?(zh?'↰ 左弯 · 靠左':'↰ Left bend · Keep left'):(zh?'右弯 · 靠右 ↱':'Right bend · Keep right ↱');
  if (!part) return zh ? '靠向走廊正中，穿过绿灯门' : 'Aim for the centre of the green fire door';
  if (part.at - state.chase.distance > 11) return bend?.warp>.05?route:'';
  if (part.kind==='rack' && bend?.warp>.08 && bend.side===(part.opening==='left'?-1:1))return route;
  if (part.kind === 'rack') return part.opening === 'left' ? (zh ? '← 左侧通过' : '← Pass on the left') : (zh ? '右侧通过 →' : 'Pass on the right →');
  if (part.kind === 'bridge') {
    if (part.phase === (state.night ? 'night' : 'day')) {
      // Start steering before the barrier begins to narrow the far end.
      const next=BACKROOMS_TRACK.obstacles.find(p=>p.at>part.at);
      if(next?.kind==='rack' && next.at-state.chase.distance<=12){
        return next.opening==='left' ? (zh?'← 桥已接通 · 靠左':'← Bridge connected · Keep left')
          : (zh?'桥已接通 · 靠右 →':'Bridge connected · Keep right →');
      }
      return zh ? '过桥，保持奔跑' : 'Bridge connected · Keep running';
    }
    return promptKey('shift') + (part.phase === 'night' ? (zh ? '切到黑夜接桥' : 'Switch to night for the bridge') : (zh ? '切到白天接桥' : 'Switch to day for the bridge'));
  }
  return promptKey('jump') + (part.kind === 'gap' ? (zh ? '跳过断口' : 'Jump the gap') : (zh ? '跨过矮栏' : 'Jump the barrier'));
}

const briefing = createBriefing($('hud'));
const punches = createPunches($('hud'));
const shiftDial = createShiftDial($('hud'));
function updateHUD(lifeTime = state.lifeTimer) {
  const objective = state.chase && !state.chase.started
    ? (lang === 'zh' ? '电梯停在夹层。你出来时，身后又响起了脚步声。' : 'The lift stopped between floors. A second pair of footsteps followed you out.')
    : currentObjective();
  briefing(state, objective);
  punches(state);
  shiftDial(state, state.liftRide ? {
    zh: lang==='zh', touch: isMobilePlay(), forward:binding('forward'), left:binding('left'),
    back:binding('back'), right:binding('right'), use:binding('interact')
  } : null);
  const ridePhase = state.liftRide ? liftRidePose(state.liftRide, true).phase : '';
  const remaining = state.chase ? Math.max(0, Math.ceil(BACKROOMS_TRACK.length - state.chase.distance)) : 0;
  const status = [state.level.id, state.chase?.started, state.departing, ridePhase,
    remaining, state.night, state.hp, state.completed.size, objective].join('/');
  if (status !== previousHUD) {
    const copy = t();
    previousHUD = status;
    $('hud').classList.toggle('pursuit', Boolean(state.chase));
    const { level, levelIndex, completed, map, night, hp } = state;
    if (state.liftRide) {
      const from = floorById(state.liftRide.from);
      const to = floorById(state.liftRide.to);
      const arrow = state.liftRide.direction === 'down' ? '▼' : '▲';
      screenText('floor-label', `${arrow} ${from?.code ?? ''} → ${to?.code ?? ''}`);
      screenText('room-title', lang === 'zh' ? '大楼服务电梯' : 'BUILDING SERVICE LIFT');
      screenText('station-progress', ridePhase === 'exit' ? copy.liftArrive : ridePhase === 'move' ? copy.liftMoving : copy.liftBoard);
      screenText('objective', ' · ' + (lang === 'zh' ? '站稳，扶住扶手。' : 'Hold the handrail.'));
    } else {
      screenText('floor-label', state.chase ? 'B½' : copy.chapter + ' ' + (state.level.crimson ? 3 : levelIndex === 2 ? 4 : levelIndex + 1) + ' / 4');
      screenText('room-title', lang === 'zh' ? level.zh : level.title);
      screenText('station-progress', state.chase ? remaining + ' m' : completed.size + ' / ' + map.stations.length + ' ' + copy.workCount);
      screenText('objective', ' · ' + objective);
    }
    screenText('phase-time', night ? '18:00' : '17:59');
    screenText('phase-label', night && level.id === 'roof'
      ? (lang === 'zh' ? '黑夜 · 血月' : 'NIGHT · BLOOD MOON') : night ? copy.after : copy.before);
    $('phase-key').hidden = isMobilePlay() || Boolean(state.level.fixedNight);
    $('phase-badge').setAttribute('aria-disabled', String(Boolean(state.level.fixedNight)));
    screenText('phase-action', state.level.fixedNight ? (lang === 'zh' ? '时钟停摆' : 'Clock stopped') : night ? copy.toDay : copy.toNight);
    $('phase-badge').dataset.night = String(night);
    [...$('health').children].forEach((node, i) => node.classList.toggle('full', i < hp));
    $('health').setAttribute('aria-label', hp + ' HP');
  }
  const stamina = Math.round(state.stamina * 100);
  if (stamina !== previousStamina) {
    previousStamina = stamina;
    $('stamina').style.width = state.stamina * 100 + '%';
    $('stamina-meter').setAttribute('aria-valuenow', stamina);
  }
  const tool = state.roofCombat;
  const armed = !!tool && state.mode === 'playing' && state.life === 'alive' && !state.departing;
  const toolHUD = $('roof-tool');
  toolHUD.hidden = !armed;
  $('touch-attack').hidden = !armed;
  const result = armed && tool.feedbackTime > 0 ? tool.feedback : '';
  if ($('reticle').dataset.strike !== result) $('reticle').dataset.strike = result;
  if (armed) {
    const copy = t();
    const message = ({ hit: copy.toolHit, banished: copy.toolBanished, miss: copy.toolMiss })[result] ||
      (tool.swinging ? copy.toolSwing : copy.toolReady);
    const trigger = isMobilePlay() ? copy.strike : (lang === 'zh' ? '左键' : 'LMB') + ' / ' + binding('attack');
    const status = `${trigger} · ${copy.tool} — ${message}`;
    if (toolHUD.textContent !== status) screenText('roof-tool', status);
  }
  const target = state.mode === 'playing' ? state.getInteraction() : null;
  const shortcut = state.map.shortcut;
  const atShortcut = state.mode === 'playing' && state.life === 'alive' && shortcut &&
    state.map.at(state.x, state.z) === shortcut.pads[0];
  const prompt = target?.type === 'scene-door' ? interactionPrompt(target) :
    state.chase && (state.chase.started || !target) && state.life === 'alive' && !state.departing && state.mode === 'playing' ? pursuitPrompt() : target ? interactionPrompt(target) :
    atShortcut ? shortcut.title[Number(lang === 'zh')] + ' · ' + (isMobilePlay() ? t().shortcutTouch :
      t().shortcutKeys(binding('sprint'), binding('jump'), binding('shift'))) : '';
  if ($('interaction').textContent !== prompt) screenText('interaction', prompt);
  $('interaction').hidden = !prompt;
  const gazeWarning = $('gaze-warning');
  gazeWarning.hidden = state.mode !== 'playing' || state.life !== 'alive' || state.gaze < .08;
  if (!gazeWarning.hidden) {
    const command = state.watching ? (state.ghosts.some(ghost => ghost.charging) ? t().mourningCharge : t().mourningLook) : t().mourningBreak;
    if ($('gaze-command').textContent !== command) screenText('gaze-command', command);
    gazeWarning.dataset.breaking = String(!state.watching);
    $('gaze-fill').style.transform = 'scaleX(' + state.gaze + ')';
    $('gaze-meter').setAttribute('aria-valuenow', Math.floor(state.gaze * 20) * 5);
  }
  const execution = state.mode === 'playing' ? clerkCaptureFrame(state, state.reduceMotion, lifeTime) : null;
  const death = $('death');
  death.hidden = state.life === 'alive' || state.mode !== 'playing';
  death.classList.toggle('clerk-execution', Boolean(execution));
  $('stage').classList.toggle('clerk-capture-active', Boolean(execution));
  if (!death.hidden) {
    const deathCopy = state.life === 'dying'
      ? (state.level.mourning && state.deathCause === 'ghost' ? t().mourningContact : t()[state.deathCause])
      : state.chase ? (lang === 'zh' ? '回到中转层电梯' : 'Back at the transfer lift')
        : state.level.crimson ? t().crimsonArrival : state.level.mourning ? t().mourningRevival : t().revival;
    if ($('death-copy').textContent !== deathCopy) screenText('death-copy', deathCopy);
    if (execution) {
      death.style.opacity = 1;
      death.style.setProperty('--execution-veil', execution.veil.toFixed(3));
      death.style.setProperty('--execution-caption', execution.caption.toFixed(3));
    } else {
      const frame = ordinaryLifeShot(state.life, state.deathCause, lifeTime, state.reduceMotion);
      death.style.opacity = frame ? 1 : 0;
      death.classList.toggle('lamp-return', Boolean(frame?.revival));
      death.style.setProperty('--life-black', (frame?.black ?? 0).toFixed(3));
      death.style.setProperty('--life-caption', (frame?.caption ?? 0).toFixed(3));
    }
  }
  $('flash').style.opacity = state.reduceMotion ? 0 : state.shiftFx * .57;
}

function processEvents() {
  for (const event of state.drain()) {
    if (event.type==='duct-enter') {
      clearInput();dialogue.stop();finishCinematic();
      previousCamera=null;previousHUD='';noticeUntil=0;updateScreen(true);
    }
    if (event.type==='duct-practiced') {
      clearInput();
      if (document.pointerLockElement===canvas) document.exitPointerLock();
      updateScreen(true);requestAnimationFrame(focusResume);
    }
    if (event.type === 'sound') {
      if (!deck.active) sound.cue(event.name, event.position);
      if (event.name === 'ending') rollFilm(state.ending);
      if (event.name === 'door' && state.departing && !state.liftRide) beginCinematic('departure');
      if (['interact', 'pickup', 'door', 'room-door', 'scene-door'].includes(event.name))
        visual?.janitorHands.operate(event.name,event.position,state.level);
      if (event.name === 'mourning-bind' || event.name === 'mourning-floor') {
        visual?.air?.captureDust(state, event.name === 'mourning-floor');
        if (event.name === 'mourning-bind') visual?.air?.contactBlood(state,state.pursuer,10);
      }
    }
    if (event.type === 'roof-impact') visual?.air?.roofImpact(state, event);
    if (event.type === 'warning') { sound.cue('warning', event.ghost); notice(t().warning, 2.6); }
    if (event.type === 'blood-moon') notice(t().bloodMoon, 7);
    if (event.type === 'notice' && !(state.liftRide && event.id==='crimsonArrival')) {
      const firstLamp = event.id === 'lamp' && state.levelIndex === 0 && state.completed.size === 0 && !state.night;
      notice(t()[event.id] + (firstLamp ? ' ' + t().lampSteps : ''), firstLamp || event.id === 'mourningArrival' ? 6 : 3);
    }
    if (event.type === 'story') {
      const note=event.pair?.[lang === 'zh' ? 1 : 0] ?? t()[event.id];
      const tape=event.id==='trace' && tapes.get(state.roomIndex.get(event.room)?.title[0]);
      if (tape && state.mode==='playing' && state.life==='alive' && !state.departing && !deck.active) {
        clearInput(); deck.open(tape,note,lang,state.reduceMotion);
        if (document.pointerLockElement===canvas) document.exitPointerLock();
      } else notice(note,6);
    }
    if (event.type === 'save') saveProgress();
    if (event.type === 'lift-panel') openLiftPanel(event.source ?? 'arrival');
    if (event.type === 'lift-arrive') {
      finishCinematic();
      showLandingNotice();
      previousCamera = null;
      if (!event.walked) clearInput();
    }
    if (event.type === 'chapter' || event.type === 'backrooms') {
      const fromDoor = cinematic?.kind === 'departure';
      const riding = Boolean(event.riding || state.liftRide);
      loadChapter();
      if (!riding && fromDoor && state.mode === 'playing') beginCinematic('threshold');
    }
    if (event.type === 'mourning-guide' && event.manual) {
      noticeUntil = 0;
      $('notice').hidden = true;
    }
    if (event.type === 'death') {
      if (state.deathCause === 'ghost' && state.pursuer?.kind !== 'mourning') visual?.air?.contactBlood(state,state.pursuer,7);
      clearInput(); dialogue.stop();
    }
    if ((!state.chase || event.type==='backrooms') && !(event.type === 'sound' && event.name === 'ending')) dialogue.onGameEvent(event, state);
  }
}

function clearInput() {
  keys.clear();
  clearMobileMotion();
  for (const { button } of touchKeys.values()) button.removeAttribute('data-held');
  touchKeys.clear();
  edges = {};
  dragging = null;
  freeMouse = null;
}

function focusScene() { canvas.focus({ preventScroll: true }); }

function updateMouseLook() {
  const locked = document.pointerLockElement === canvas;
  $('stage').toggleAttribute('data-look', locked);
  $('mouse-sensitivity-row').hidden = !finePointer.matches || isMobilePlay();
  $('mouse-look').hidden = Boolean(error) || state.mode !== 'playing' || isMobilePlay() || !finePointer.matches || !canvas.requestPointerLock || locked;
  const showPause = locked ? ` · ${t().pauseLegend(binding('pause'))}` : '';
  screenText('key-legend', t().legend(movementKeys(), binding('interact')) + showPause);
}

function requestMouseLook(entering = false) {
  if ((!entering && state.mode !== 'playing') || isMobilePlay() || !finePointer.matches ||
    !canvas.requestPointerLock || document.pointerLockElement === canvas) return;
  // Request during the trusted click, before audio startup or other async work.
  // Older implementations signal a failure through pointerlockerror only.
  try { canvas.requestPointerLock()?.catch(() => {}); }
  catch { notice(t().captureFailed, 5); }
}

async function reconcileRun() {
  if (campaignState || state.mode === 'playing') return false;
  const session = storedRun;
  await session.pending;
  const latest = await openRun(storage);
  if (storedRun !== session || state.mode === 'playing') return false;
  if (latest.raw === storedRun.raw) return false;
  if (latest.issue) {
    if (storedRun.issue !== latest.issue) notice(t()[latest.issue], 5);
    storedRun.issue = latest.issue;
    return false;
  }
  const { quality, autoResolution, reduceMotion } = state;
  storedRun = latest;
  state = new Simulation3D({ progress: latest.progress });
  Object.assign(state, { quality, autoResolution, reduceMotion, difficulty: preferences.difficulty });
  dialogue.reset();
  accumulator = 0;
  lastChapter = -1;
  loadChapter();
  labels();
  return true;
}

let starting = false, focusGeneration = 0;
async function start() {
  if (error || starting || chapterDialog.open || liftDialog.open) return;
  const focusAtStart = focusGeneration;
  starting = true;
  const entering = state.mode !== 'won';
  if (entering) {
    focusScene();
    requestMouseLook(true);
    sound.setMuted(muted);
    sound.setVolume(volume);
    sound.start().catch(e => console.warn('Audio unavailable.', e));
  }
  let updated;
  try { updated = await reconcileRun(); }
  finally { starting = false; }
  if (error || focusGeneration !== focusAtStart || document.hidden || $('panel').open) {
    if (document.pointerLockElement === canvas) document.exitPointerLock();
    return;
  }
  if (state.mode === 'won' && document.pointerLockElement === canvas) document.exitPointerLock();
  if (state.mode === 'won') return showPanel('journal');
  if (state.duct?.mode==='clear') state.duct=newDuct(null,false,true);
  const fromMenu = state.mode === 'menu';
  const firstShift = fromMenu && !campaignState && !storedRun.progress;
  clearInput();
  state.mode = 'playing';
  updateScreen();
  if (updated) notice(t().newerSave, 5);
  sound.setMuted(muted);
  sound.setVolume(volume);
  focusScene();
  if (!entering) {
    requestMouseLook();
    sound.start().catch(e => console.warn('Audio unavailable.', e));
  }
  if (firstShift) {
    rollFilm('opening');
  }
  sound.update(soundState());
  dialogue.resume();
  if (!firstShift && fromMenu && !state.duct) {
    beginCinematic('threshold');
    if (state.roofCombat && state.completed.size === 0) dialogue.play('roofGuide');
  }
}

function swapChapterState(next) {
  film.cancel();
  film.holdPreview(Boolean(campaignState));
  // The title already renders a pristine entry room. The first visit to
  // that very chapter can keep the fitted set, including in-flight uploads.
  // Keep distinct simulations and save objects. Never reuse a played scene.
  const pristine=state===campaignState && state.mode==='menu' && !storedRun.progress &&
    state.level===next.level && state.level.id===lastChapter && !state.time;
  const { quality, autoResolution, reduceMotion, difficulty } = state;
  clearInput();
  state = next;
  Object.assign(state, { quality, autoResolution, reduceMotion, difficulty });
  dialogue.reset();
  finishCinematic();
  settledSuccess = null;
  accumulator = 0;
  if(!pristine)lastChapter = -1;
  else {
    visual.last=null;
    visual.overlayFrame=null;
    visual.frameBudget.resetMeasurement();
    notice(lang==='zh'?state.level.subtitleZh:state.level.subtitle,5);
  }
  loadChapter();
  labels();
}

function openChapterPicker() {
  if (starting || error || chapterDialog.open) return;
  if (state.mode === 'playing') pause();
  const zh = lang === 'zh';
  clearInput();
  screenText('chapter-picker-title', zh ? '选择关卡' : 'Choose Chapter');
  screenText('chapter-picker-note', zh ? '所有关卡直接开放。练习进度不保存，不改变主线存档。' : 'All chapters are unlocked. Practice is not saved and won’t change your campaign.');
  screenText('chapter-mobile-label', zh ? '使用移动端操作' : 'Use mobile controls');
  $('chapter-close').setAttribute('aria-label', zh ? '关闭' : 'Close');
  $('chapter-mobile').checked = isMobilePlay();
  $('chapter-mobile').disabled = isMobilePlay();
  const buttons = PRACTICE_CHAPTERS.map((choice, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.chapterId = choice.id;
    const number = document.createElement('span'); number.textContent = '0' + (i + 1);
    const title = document.createElement('strong'); title.textContent = choice.title[+zh];
    const description = document.createElement('small'); description.textContent = choice.clue[+zh];
    button.append(number, title, description);
    if(choice.id==='duct') {
      const preview=()=>{ductPreview??=practiceRun('duct',state);};
      button.addEventListener('pointerenter',preview);
      button.addEventListener('focus',preview);
    }
    button.onclick = () => {
      const next = choice.id==='duct' && ductPreview || practiceRun(choice.id, state);
      if (!next || starting) return;
      const mobile = $('chapter-mobile').checked;
      chapterDialog.close();
      campaignState ??= state;
      swapChapterState(next);
      if (mobile) activateMobilePlay();
      start();
    };
    return button;
  });
  $('chapter-list').replaceChildren(...buttons);
  chapterDialog.showModal();
  buttons[0].focus();
}

chapterDialog.addEventListener('close',()=>{ductPreview=null;});
$('choose-chapter').onclick = openChapterPicker;
$('chapter-close').onclick = () => chapterDialog.close();
$('reenter-building').onclick = () => {
  if (starting || error) return;
  if (state.reenterBuilding('roof')) {
    film.cancel();
    lastChapter = -1;
    loadChapter();
    finishCinematic();
    settledSuccess = null;
    updateScreen(true);
    focusScene();
    requestMouseLook(true);
    beginCinematic('threshold');
  }
};

function selectLiftFloor(targetId) {
  if (!liftDialog.open || state.mode !== 'playing' || state.life !== 'alive') return;
  liftDialog.close();
  focusScene();
  requestMouseLook(true);
  sound.cue('lift-call');
  visual?.janitorHands.operate();
  if (state.travelTo(targetId, { source: liftDialogSource })) {
    // No screen-wide fade: the physical cab and its boarding walk are the
    // transition. The arrival threshold reveal follows when the ride ends.
    updateHUD();
  }
}

function openLiftPanel(source = 'arrival') {
  if (starting || error || liftDialog.open || state.mode !== 'playing' || state.departing || state.life !== 'alive' || film.reel) return;
  const currentId = state.floorId?.();
  if (!currentId) return;
  liftDialogSource = source;
  clearInput();
  sound.cue('lift-call');
  visual?.janitorHands.operate();
  const zh = lang === 'zh';
  const currentFloor = floorById(currentId);
  screenText('lift-panel-title', zh ? '大楼服务电梯 · 楼层直达' : 'Building Service Lift');
  screenText('lift-panel-status', currentFloor
    ? `${currentFloor.code} · ${currentFloor.title[Number(zh)]} · ${zh ? '载重 630 kg · 服务电梯' : '630 kg · SERVICE LIFT'}`
    : '');
  const choose = isMobilePlay() ? (zh ? '轻触目标楼层' : 'Tap a floor') :
    (zh ? '按 1–5 或点击楼层' : 'Press 1–5 or click a floor');
  screenText('lift-panel-note', choose + (zh
    ? '。进梯后可走动、环视，或等候自动出梯。'
    : ' to board. Walk and look around, or stay still for automatic exit.'));
  $('lift-close').setAttribute('aria-label', zh ? '关闭' : 'Close');
  const buttons = LIFT_DIRECTORY_ORDER.map((id, index) => {
    const floor = floorById(id);
    const current = id === currentId;
    const summary = floorProgressSummary(floor, state.progress, state.levels);
    const dir = travelDirection(currentId, id);
    const button = document.createElement('button');
    button.type = 'button';
    button.dataset.floorId = id;
    button.dataset.current = String(current);
    button.disabled = current;
    const code = document.createElement('span');
    code.className = 'lift-code';
    code.textContent = floor.code;
    if (!isMobilePlay()) {
      const shortcut = document.createElement('kbd');
      shortcut.textContent = String(index + 1);
      code.prepend(shortcut);
    }
    const meta = document.createElement('span');
    meta.className = 'lift-meta';
    const title = document.createElement('strong');
    title.textContent = floor.title[+zh];
    const detail = document.createElement('small');
    if (summary.chase) {
      detail.textContent = zh ? '地下转运追逐走廊 · 直通 R3 屋顶' : 'Transfer corridor · Leads to R3 Rooftop';
    } else {
      const workText = zh ? `交接 ${summary.done}/${summary.total}` : `Tasks ${summary.done}/${summary.total}`;
      const clueText = summary.cluesTotal
        ? (zh ? ` · 线索 ${summary.cluesFound}/${summary.cluesTotal}` : ` · Records ${summary.cluesFound}/${summary.cluesTotal}`)
        : '';
      detail.textContent = workText + clueText;
    }
    meta.append(title, detail);
    const badge = document.createElement('span');
    badge.className = 'lift-dir';
    badge.textContent = current
      ? (zh ? '● 当前楼层' : '● HERE')
      : dir === 'up' ? (zh ? '▲ 上楼' : '▲ UP') : (zh ? '▼ 下楼' : '▼ DOWN');
    button.append(code, meta, badge);
    if (!current) button.onclick = () => selectLiftFloor(id);
    return button;
  });
  $('lift-floor-list').replaceChildren(...buttons);
  liftDialog.showModal();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  (buttons.find(btn => !btn.disabled) ?? buttons[0])?.focus();
}

$('lift-close').onclick = () => {
  liftDialog.close();
  focusScene();
  requestMouseLook(true);
};
liftDialog.addEventListener('close', () => { clearInput(); });
$('leave-practice').onclick = () => {
  if (!campaignState || starting) return;
  const main = campaignState;
  campaignState = null;
  swapChapterState(main);
  $('start').focus({ preventScroll: true });
};

function focusResume() {
  const active = document.activeElement;
  if (state.mode !== 'paused' || error || document.hidden || !document.hasFocus() || $('panel').open) return;
  if (active === canvas || active === document.body) $('start').focus({ preventScroll: true });
}

function pause() {
  if (state.mode !== 'playing') return;
  state.mode = 'paused';
  dialogue.pause();
  clearInput();
  if(!film.reel)saveProgress();
  if (document.pointerLockElement === canvas) document.exitPointerLock();
  updateScreen();
  requestAnimationFrame(focusResume);
}

function transitionToMenuWhenUnfocused() {
  focusGeneration++;
  if (liftDialog.open) liftDialog.close();
  if (deck.active) deck.close();
  if (state.mode === 'playing') pause();
  if(film.reel && state.mode==='won') {
    filmUnfocused=true;
    dialogue.pause();
  }
  clearInput();
  sound.update({ ...soundState(), paused: true });
}

function showPanel(view) {
  if (state.mode === 'playing') pause();
  clearInput();
  controls.cancelCapture();
  const isJournal = view === 'journal';
  $('panel').dataset.view = view;
  $('panel-edition').hidden = isJournal;
  $('settings').hidden = isJournal;
  $('journal-view').hidden = !isJournal;
  $('restart').hidden = Boolean(campaignState) || (!storedRun.progress && storedRun.issue !== 'protectedSave' && state.mode !== 'won');
  $('confirm-restart').hidden = true;
  screenText('panel-title', isJournal ? t().journal : t().settings);
  if (isJournal) {
    const records = state.progress.evidence;
    screenText('journal-summary', records.length + ' / ' + state.totalClues + ' · ' + t().evidence);
    const list = $('journal-list');
    list.replaceChildren();
    if (!records.length) screenText('journal-list', t().journalEmpty);
    const guide = state.level.crimson ? state.level.guide : state.levels.find((level, i) => level.mourning && i <= state.levelIndex)?.guide;
    if (guide) {
      const article = document.createElement('p');
      article.className = 'journal-guide';
      article.textContent = guide[lang === 'zh' ? 1 : 0];
      list.append(article);
    }
    for (const record of records) {
      const [index, id] = record.split('/');
      const article = document.createElement('article');
      article.textContent = state.levels[index].clues?.[id]?.[lang === 'zh' ? 1 : 0] ?? record;
      list.append(article);
    }
    const notes = storyRecordsFor(state.progress, lang);
    mountCarbon(list, {
      lang, evidence: records, powered: state.progress.powered,
      corrected: notes.some(note => note.id === 'the-missing-return'),
      complete: state.mode === 'won' && state.ending === 'complete',
      prints: contactSheets.get(state)
    });
    if (notes.length) {
      const heading = document.createElement('h3');
      heading.textContent = lang === 'zh' ? '交班补记' : 'Handover notes';
      list.append(heading);
      for (const note of notes) {
        const article = document.createElement('article');
        const title = document.createElement('h4'), body = document.createElement('p');
        title.textContent = note.title;
        body.textContent = note.body;
        article.append(title, body);
        list.append(article);
      }
    }
  }
  if (!$('panel').open) $('panel').showModal();
}

function soundState() {
  const run = state.chase;
  const active = run?.started && state.mode === 'playing' && state.life === 'alive' && !state.departing;
  const part = active && nextChaseObstacle(run.distance);
  return {
    x: state.x, y:state.y, z: state.z, yaw: state.yaw, night: state.night,
    hp: state.hp, stamina: state.stamina, sprinting: Boolean(state.sprint),
    lift: state.liftRide ? {
      elapsed: state.liftRide.elapsed,
      direction: state.liftRide.direction,
      phase: liftRidePose(state.liftRide, true).phase,
      moved: liftRidePose(state.liftRide, true).moving,
      to: state.liftRide.to,
    } : null,
    bloodMoon: Boolean(!state.duct && state.night && state.level.id === 'roof' && state.mode!=='won' && !film.reel),
    chase: active ? { progress: Math.min(1, run.distance / BACKROOMS_TRACK.length), elapsed: run.elapsed,
      danger: run.danger, threat: state.ghosts[0],
      footfall: state.ghosts[0]?.footfall, airborne: state.ghosts[0]?.y > .05,
      obstacle: part && part.at >= run.distance && part.at - run.distance <= BACKROOMS_TRACK.speed ? part.id : null,
      obstacleType: part?.kind ?? null } : null,
    level: state.levelIndex, tension: state.tension, ghosts: state.ghosts, crimson: Boolean(state.level.crimson),
    // The ending card is out in the street. Do not bring the rooftop
    // machinery, heartbeat or a surviving patrol back up over the decay.
    memory: Boolean(state.duct || deck.active || film.reel || state.mode==='won'),
    paused: modelBlocked || state.mode === 'paused' || state.mode === 'menu' || document.hidden || filmUnfocused || Boolean(error)
  };
}

$('start').onclick = start;
$('settings-button').onclick = () => showPanel('settings');
$('journal').onclick = () => showPanel('journal');
$('close-panel').onclick = () => $('panel').close();
$('panel').addEventListener('close', () => { controls.cancelCapture(); clearInput(); });
$('pause').onclick = pause;
$('model-retry').onclick = () => { visual?.retryCreatureAsset(); };
$('model-back').onclick = pause;
$('mouse-look').onclick = () => { focusScene(); requestMouseLook(); };
$('phase-badge').onclick = () => { edges.shift = true; focusScene(); };
$('language').onclick = () => {
  lang = lang === 'en' ? 'zh' : 'en';
  noticeUntil = 0;
  labels();
  savePrefs();
};
coarsePointer.addEventListener('change', labels);
finePointer.addEventListener('change', updateMouseLook);
window.addEventListener('lastlightmobileplay', labels);
function toggleSound() { muted = !muted; sound.setMuted(muted); labels(); savePrefs(); }
$('mute').onclick = toggleSound;
$('volume').value = String(volume);
$('volume').oninput = () => { volume = Number($('volume').value); sound.setVolume(volume); savePrefs(); };
const sensitivityControl = $('mouse-sensitivity');
sensitivityControl.value = String(mouseSensitivity);
function updateSensitivityLabel() {
  const label = Math.round(mouseSensitivity * 100) + '%';
  screenText('mouse-sensitivity-value', label);
  sensitivityControl.setAttribute('aria-valuetext', label);
}
updateSensitivityLabel();
sensitivityControl.oninput = () => {
  mouseSensitivity = Number(sensitivityControl.value);
  updateSensitivityLabel();
  savePrefs();
};
$('quality').value = state.quality;
$('quality').onchange = () => { state.quality = $('quality').value; savePrefs(); };
$('adaptive').checked = state.autoResolution;
$('adaptive').onchange = () => { state.autoResolution = $('adaptive').checked; savePrefs(); };
$('fps-visible').checked = showFps;
$('fps-visible').onchange = () => { showFps = $('fps-visible').checked; savePrefs(); };
$('reduced').checked = state.reduceMotion;
document.documentElement.toggleAttribute('data-quiet-print',state.reduceMotion);
$('reduced').onchange = () => { state.reduceMotion = $('reduced').checked; savePrefs(); };
$('restart').onclick = () => { $('confirm-restart').hidden = false; $('confirm-restart').focus(); };
$('confirm-restart').onclick = async () => {
  const button = $('confirm-restart');
  if (button.disabled || campaignState) return;
  button.disabled = true;
  let restarted;
  try { restarted = await restartRunSession(storage); }
  finally { button.disabled = false; }
  if (!restarted) {
    notice(t().saveFailed, 5);
    return;
  }
  storedRun = restarted;
  film.cancel();
  state.reset();
  state.difficulty = preferences.difficulty;
  dialogue.reset();
  lastChapter = -1;
  loadChapter();
  $('panel').close();
  start();
};
document.addEventListener('pointerlockchange', () => {
  const locked = document.pointerLockElement === canvas;
  const wasLocked = previouslyLocked;
  previouslyLocked = locked;
  // Ignore the cursor recenter event generated when pointer lock is acquired.
  skipLockedMotion = locked;
  freeMouse = null;
  if (locked && state.mode !== 'playing' && !starting) document.exitPointerLock();
  if (!locked && wasLocked && !deck.active) {
    if (state.mode === 'playing' && !modelBlocked && !liftDialog.open) pause();
    else if (!liftDialog.open) requestAnimationFrame(focusResume);
  }
  updateMouseLook();
});
document.addEventListener('pointerlockerror', () => {
  if (state.mode === 'playing') notice(t().captureFailed, 5);
});
function mouseLook(dx, dy) {
  if (modelBlocked || film.reel || deck.active) return;
  const delta = mouseLookDelta(dx, dy, mouseSensitivity);
  if (delta) state.look(delta.yaw, delta.pitch);
}

document.addEventListener('mousemove', event => {
  if (document.pointerLockElement !== canvas) return;
  if (skipLockedMotion) { skipLockedMotion = false; return; }
  mouseLook(event.movementX, event.movementY);
});
canvas.addEventListener('pointerleave', () => { freeMouse = null; });

const edgeActions = new Set(['jump', 'shift', 'interact', 'attack']);
function held(action) {
  if (touchKeys.has(action)) return true;
  for (const pressed of keys.values()) if (pressed === action) return true;
  return false;
}
function releaseJump(action) {
  if (action === 'jump' && !held(action)) edges.release = true;
}
function pressEdge(action) {
  if (action === 'jump') edges.release = false;
  edges[action] = true;
}
function pressBinding(code, repeat = false) {
  if (deck.active || $('panel').open || chapterDialog.open || liftDialog.open || $('touch-layout-editor').open) return false;
  const action = preferences.actionFor(code);
  if (action === 'mute' || action === 'journal') {
    if (!repeat) {
      if (action === 'mute') toggleSound();
      else showPanel('journal');
    }
    return true;
  }
  if (action === 'pause' && (state.mode === 'playing' || state.mode === 'paused')) {
    if (!repeat) (state.mode === 'playing' ? pause : start)();
    return true;
  }
  if (modelBlocked) return Boolean(action);
  if (state.mode !== 'playing' || !action) return false;
  if(film.reel && !repeat)endFilm('skip');
  if (!repeat && !keys.has(code)) {
    if (!held(action) && edgeActions.has(action)) pressEdge(action);
    keys.set(code, action);
  }
  return true;
}
function releaseBinding(code) {
  const action = keys.get(code);
  if (keys.delete(code)) releaseJump(action);
}
window.addEventListener('keydown', event => {
  if (deck.active) {
    if(event.defaultPrevented||event.isComposing||event.metaKey||event.ctrlKey||event.altKey)return;
    if (event.target.id === 'tape-jog' && /^(Arrow|Page|Home|End)/.test(event.code)) return;
    if (event.target.id === 'tape-pin' && ['Space','Enter','NumpadEnter'].includes(event.code)) return;
    const action=preferences.actionFor(event.code);
    const handle=event.code==='Escape'||action==='pause'?deck.close:
      action==='mute'?deck.toggleMute:event.code==='Space'||action==='interact'?deck.toggle:null;
    if(handle){event.preventDefault();if(!event.repeat)handle();}
    return;
  }
  if (liftDialog.open) {
    if (state.mode !== 'playing' || event.defaultPrevented || event.repeat || event.isComposing ||
        event.ctrlKey || event.metaKey || event.altKey || event.shiftKey) return;
    const digit = /^(?:Digit|Numpad)([1-5])$/.exec(event.code)?.[1];
    if (digit) {
      const floorId = LIFT_DIRECTORY_ORDER[Number(digit) - 1];
      if (floorId && floorId !== state.floorId?.()) {
        event.preventDefault();
        selectLiftFloor(floorId);
      }
    }
    return;
  }
  if(film.reel && !film.layer.hidden && !event.defaultPrevented && !event.repeat && !event.isComposing &&
      !event.metaKey && !event.ctrlKey && !event.altKey && !event.shiftKey &&
      ['Enter','NumpadEnter','Space'].includes(event.code) && !$('panel').open && !chapterDialog.open) {
    endFilm('skip');
    event.preventDefault();
    return;
  }
  if (state.mode === 'playing' && !event.defaultPrevented && !event.isComposing && !event.repeat &&
      !event.ctrlKey && !event.metaKey && !event.altKey && event.code === 'Enter' &&
      ['arrival','threshold'].includes(cinematic?.kind) && !cinematicLayer.hidden &&
      !document.querySelector('dialog[open]') && !event.target.closest?.('button,a,input,select,textarea')) {
    cinematicSkip.click();
    event.preventDefault();
    return;
  }
  const { code, repeat, target } = event;
  if (event.defaultPrevented || chapterDialog.open || $('panel').open || $('touch-layout-editor').open || event.isComposing || event.metaKey || event.altKey ||
    (event.ctrlKey && code !== 'ControlLeft' && code !== 'ControlRight') ||
    target.closest?.('input,select,textarea,[contenteditable]')) return;
  if (code === directoryKey() && !repeat && state.mode === 'playing' && !modelBlocked && !film.reel) {
    const near = state.getInteraction();
    if (near && ((near.type === 'door' && state.level.id !== 'roof') || near.type === 'arrival-lift')) {
      event.preventDefault();
      openLiftPanel(near.type === 'arrival-lift' ? 'arrival' : 'exit');
      return;
    }
  }
  if ((code === 'Space' || code === 'Enter' || code === 'NumpadEnter') && target.closest?.('button,a,summary')) return;
  if (pressBinding(code, repeat)) {
    event.preventDefault();
  } else if (!preferences.actionFor(code) && event.key === 'Enter' && !repeat &&
    state.mode === 'paused' && (target === canvas || target === document.body)) {
    event.preventDefault();
    start();
  }
});
window.addEventListener('keyup', event => releaseBinding(event.code));
bindRightMouse($('stage'), pressBinding, releaseBinding);
window.addEventListener('blur', transitionToMenuWhenUnfocused);
window.addEventListener('focus', () => {
  if(filmUnfocused) {
    filmUnfocused=false;
    if(state.mode==='won') { sound.update(soundState());dialogue.resume(); }
  }
});
document.addEventListener('visibilitychange', () => { if (document.hidden) transitionToMenuWhenUnfocused(); });

for (const button of document.querySelectorAll('[data-touch]')) {
  const action = button.dataset.touch;
  button.addEventListener('pointerdown', event => {
    if (modelBlocked || state.mode !== 'playing' || state.life !== 'alive' || event.button !== 0) return;
    event.preventDefault();
    button.setPointerCapture(event.pointerId);
    if (!held(action) && edgeActions.has(action)) pressEdge(action);
    if (!touchKeys.has(action)) touchKeys.set(action, { button, pointers: new Set() });
    touchKeys.get(action).pointers.add(event.pointerId);
    button.setAttribute('data-held', '');
  });
  for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
    button.addEventListener(type, event => {
      const control = touchKeys.get(action);
      if (!control?.pointers.delete(event.pointerId) || control.pointers.size) return;
      touchKeys.delete(action);
      button.removeAttribute('data-held');
      releaseJump(action);
    });
  }
  button.addEventListener('click', event => {
    if (!modelBlocked && state.mode === 'playing' && state.life === 'alive' && event.detail === 0 && edgeActions.has(action)) {
      edges[action] = true;
    }
  });
}
canvas.addEventListener('pointerdown', event => {
  if (modelBlocked) return;
  if (film.reel && event.button===0) {
    if(document.pointerLockElement===canvas)endFilm('skip');
    return;
  }
  if (state.mode === 'playing' && state.life === 'alive' && state.roofCombat && !state.departing &&
      event.button === 0 && event.pointerType === 'mouse' && !isMobilePlay()) edges.attack = true;
  if (state.mode !== 'playing' || event.button !== 0 || document.pointerLockElement === canvas || dragging) return;
  focusScene();
  if (event.pointerType === 'mouse') return;
  canvas.setPointerCapture(event.pointerId);
  dragging = { id: event.pointerId, x: event.clientX, y: event.clientY };
});
canvas.addEventListener('click', event => {
  // Use the completed mouse gesture, like the Resume and Capture buttons.
  if (event.pointerType === 'mouse' || (!event.pointerType && !coarsePointer.matches)) requestMouseLook();
});
canvas.addEventListener('pointermove', event => {
  if (modelBlocked || film.reel || deck.active) return;
  if (event.pointerType === 'mouse') {
    if (state.mode !== 'playing' || isMobilePlay() || document.pointerLockElement === canvas || liftDialog.open) {
      freeMouse = null;
      return;
    }
    const { clientX: x, clientY: y } = event;
    if (freeMouse) mouseLook(x - freeMouse.x, y - freeMouse.y);
    freeMouse = { x, y };
    return;
  }
  if (event.pointerId !== dragging?.id) return;
  state.look((event.clientX - dragging.x) * .005, (dragging.y - event.clientY) * .005);
  dragging.x = event.clientX;
  dragging.y = event.clientY;
});
for (const type of ['pointerup','pointercancel','lostpointercapture']) {
  canvas.addEventListener(type, event => { if (event.pointerId === dragging?.id) dragging = null; });
}

function keyboardInput() {
  state.look((Number(held('lookRight')) - Number(held('lookLeft'))) * STEP * 1.92,
    (Number(held('lookUp')) - Number(held('lookDown'))) * STEP * 1.2);
  const { x, z } = mobileMotion();
  const input = {
    forward: Math.max(-1, Math.min(1, Number(held('forward')) - Number(held('back')) + z)),
    side: Math.max(-1, Math.min(1, Number(held('right')) - Number(held('left')) + x)),
    sprint: held('sprint'), quiet: held('walk'), directory: isMobilePlay(), ...edges
  };
  edges = {};
  return input;
}

function releaseDuct(){
  ductView.dispose();
  ductView=null;
  visual?.frameBudget.resetMeasurement();
}

function prepareDuct() {
  // Spend only spare slices while the keeper works on the roof. On a touch
  // launch there may be no hover time. Keep the iris closed and the entire
  // simulation (including the first sound) parked until the room is ready.
  const roof=state.nextDuct && !state.liftRide && (state.departing || state.completed.size>0);
  const preview=chapterDialog.open && ductPreview?.duct;
  const run=state.duct || preview || (roof && state.nextDuct);
  if(ductView && ductView.run!==run)releaseDuct();
  if(!run || !visual || error)return false;
  if(!ductView)ductView=new DuctScene(run,visual);
  if(!ductView.ready && !modelBlocked) {
    const active=!!state.duct && state.mode!=='menu';
    ductView.prepare(active?4:preview?2.5:1,active);
  }
  return !!state.duct && !ductView.ready;
}

function frame(time) {
  const elapsed = lastFrame ? (time - lastFrame) / 1000 : 0;
  const dt = Math.min(.067, elapsed);
  lastFrame = time;
  const asset = visual?.creatureReadiness();
  // A lift ride is already a bounded loading corridor: the destination stage is
  // rebuilt behind closed steel doors while the cab keeps moving.  Do not cover
  // that physical transition with the generic model gate.  If an asset is still
  // unavailable after the doors finish opening, the next frame falls back to
  // the normal blocking overlay before the player regains control.
  state.liftReady = asset?.status === 'ready';
  const blocked = !state.duct && state.mode === 'playing' && (!state.liftRide || asset?.status === 'error') && asset?.status !== 'ready' && Boolean(visual) && !error;
  if (blocked !== modelBlocked) {
    clearInput();
    accumulator = 0;
    previousCamera = null;
    modelBlocked = blocked;
    if (blocked) {
      dialogue.pause();
    }
    else if (state.mode === 'playing') dialogue.resume();
  }
  const status = blocked ? asset.status + '/' + lang : '';
  if (status !== modelStatus) {
    modelStatus = status;
    $('model-loading').hidden = !blocked;
    if (blocked) {
      const failed = asset.status === 'error', zh = lang === 'zh';
      // A short transfer must not cost the camera lock acquired by Start.
      // A failed transfer needs the pointer for Retry and Return.
      if (failed && document.pointerLockElement === canvas) document.exitPointerLock();
      screenText('model-loading-title', failed ? (zh ? '场景未能载入' : 'The scene could not load') : (zh ? '正在准备场景' : 'Preparing the scene'));
      screenText('model-loading-copy', failed ? (zh ? '连接中断了。重试载入后继续，当前进度已保留。' : 'The connection was interrupted. Retry to continue from here. Your progress is preserved.') : (zh ? '还差一点，楼里的脚步也会等你。' : 'One moment. The footsteps in the building will wait too.'));
      screenText('model-retry', zh ? '重试载入' : 'Retry loading');
      screenText('model-back', zh ? '返回暂停菜单' : 'Back to pause menu');
      $('model-retry').hidden = !failed;
    }
  }
  const preparing=prepareDuct();
  if (state.mode === 'playing' && !error && !modelBlocked && !preparing && !liftDialog.open && !film.reel && !deck.active) {
    if (state.departing && !state.liftRide && cinematic?.kind !== 'departure') beginCinematic('departure');
    if (state.level.crimson) state.viewAspect = canvas.clientWidth / Math.max(1, canvas.clientHeight);
    accumulator += dt;
    while (accumulator >= STEP) {
      // Keep the scene still for the first slice of the reveal, then return
      // control while the title and camera settle. Do not advance the ghosts
      // or discard a queued interaction during the opaque slice.
      const departing = state.departing;
      if (!(cinematic?.kind === 'threshold' && cinematic.time < .40)) {
        if (accumulator < STEP * 2) previousCamera = cameraSnapshot(state, actorTrail);
        if (state.step(keyboardInput()) === 'lift-panel') { accumulator = 0; break; }
        // Chapter assets must be checked before any step in the new room.
        if (lastChapter !== state.level.id) { accumulator = 0; break; }
      }
      accumulator -= STEP;
      if (departing && (!state.departing || state.mode === 'won')) {
        accumulator = 0;
        break;
      }
    }
  } else accumulator = 0;
  const waiting=state.duct && (ductView?.run!==state.duct || !ductView.ready);
  const audible = soundState();
  sound.update(audible);
  ductSound(sound,!waiting && !audible.paused && state.mode==='playing'?state.duct:null);
  processEvents();
  dialogue.followTransfer(audible.chase);
  deck.tick();
  if (state.mode === 'won' && document.pointerLockElement === canvas) document.exitPointerLock();
  updateScreen();
  const filmFrame = film.update(document.hidden || filmUnfocused ? 0 : dt, state, lang, modelBlocked || !!error);
  if (typeof filmFrame==='string')endFilm(filmFrame);
  const shot = advanceCinematic(modelBlocked ? 0 : dt);
  if (time >= noticeUntil && !$('notice').hidden) $('notice').hidden = true;
  if (state.mode === 'playing' && !state.duct) renderedCamera = cameraPosition(state, previousCamera, accumulator / STEP);
  else if (state.mode !== 'paused') renderedCamera = null;
  if (ductView?.hands && ductView.run!==state.duct) releaseDuct();
  if (!state.duct) updateHUD(renderedCamera?.lifeTimer);
  if (!error && visual) {
    // Preserve the last menu exposure while the save lock is pending.
    // A late room draw here can stall Start and duplicate a film upload.
    const waitingToStart = starting && state.mode === 'menu';
    const filmCoversRoom = film.reel && (!film.layer.hidden || modelBlocked);
    if (film.reel?.kind === 'opening' && state.mode === 'playing') visual.prepareLanding(film.reel.time);
    if (filmFrame && typeof filmFrame==='object') film.draw(visual,filmFrame,state);
    else if (film.still && state.mode==='won' && !chapterDialog.open) {
      const resized=visual.resize(state.quality);
      if(resized || lastStill!==film.still || visual.renderQuality!==state.quality) {
        film.draw(visual,film.still,state);lastStill=film.still;visual.renderQuality=state.quality;
      }
    } else if (!waitingToStart && !filmCoversRoom && !deck.active) {
      lastStill=null;
      if (state.duct && (state.mode!=='menu' || state.duct.practice)) {
        if(!waiting){
          if(!ductView.hands)visual.frameBudget.resetMeasurement();
          ductView.draw(visual,state,elapsed);
        }
      } else visual.render(state, dt, elapsed, shot, renderedCamera, state.mode === 'menu' || chapterDialog.open);
    }
  }
  // Resize reads the canvas extent. Commit captions after that read so a
  // change in the chase overlay cannot force layout inside the same frame.
  ductHud(state,lang,binding,isMobilePlay(),waiting);
  const stats = visual?.frameBudget;
  const fpsLabel = showFps && stats?.fps ?
    Math.round(stats.fps) + ` FPS · ${canvas.width} × ${canvas.height}` : '';
  if ($('fps-readout').textContent !== fpsLabel) {
    screenText('fps-readout', fpsLabel);
    $('fps-readout').hidden = !fpsLabel;
  }
  requestAnimationFrame(frame);
}
labels();
requestAnimationFrame(frame);
// Read-only smoke-test and accessibility diagnostics.
refreshTouchLayout=bindMobileHud({isMobilePlay,open:pause,close:()=>{if(!document.hidden&&document.hasFocus())start();},state:()=>state.mode});
window.lastLight3D = Object.freeze({
  snapshot: () => ({
    duct: ductSnapshot(state.duct),
    chapter: state.levelIndex, scene: state.duct?'duct':state.level.id, mode: state.mode, phase: state.night ? 'night' : 'day', difficulty: state.difficulty,
    simulationTime: state.time, creatureAssets: visual?.creatureReadiness() ?? null,
    tape: deck.snapshot(),
    film: film.reel ? {...film.reel, status:film.status} : null,
    x: state.x, y: state.y, z: state.z, yaw: state.yaw, pitch: state.pitch,
    mouseLocked: document.pointerLockElement === canvas, hp: state.hp, deaths: state.progress.deaths,
    injury: { time: state.hitTime, edge: visual?.grade.uniforms.bloodEdge.value ?? 0 },
    work: [...state.completed], evidence: [...state.progress.evidence], life: state.life, deathCause: state.life === 'dying' ? state.deathCause : null,
    entryPoint: state.entryPoint, finished: Boolean(state.progress.finished),
    lift: state.liftRide ? {
      from: state.liftRide.from, to: state.liftRide.to, direction: state.liftRide.direction,
      elapsed: state.liftRide.elapsed, swapped: state.liftRide.swapped,
      stops: [...state.liftRide.stops],
      passenger: state.liftRide.passenger ? {...state.liftRide.passenger} : null,
      pose: liftRidePose(state.liftRide,state.reduceMotion),
    } : null,
    moon: visual?.moonBlood ?? 0,
    capture: state.mourningCapture ? {beat: clerkCaptureFrame(state)?.beat, time: state.lifeTimer} : null,
    roofCombat: state.roofCombat ? { ...state.roofCombat, figures: state.ghosts.map(ghost => ({
      key: ghost.key, x: ghost.x, z: ghost.z, phase: ghost.phase, active: ghost.active,
      stagger: ghost.stagger ?? 0, strikes: ghost.strikes ?? 0, banished: !!ghost.banished
    })) } : null,
    chase: state.chase ? { ...state.chase, length: BACKROOMS_TRACK.length, exiting: state.departing,
      pursuer: { x: state.ghosts[0].x, z: state.ghosts[0].z } } : null,
    gaze: state.level.mourning ? {
      amount: state.gaze, direct: state.watching, noteRead: state.mourningNoteRead,
      figures: state.ghosts.map(({ key, x, y, z, active, watching, charging, climb, flinch }) => ({ key, x, y:y??0, z, active, watching, charging, surface:climb?.surface??'floor', flinch }))
    } : null,
    dialogue: { id: dialogue.active?.id ?? null, playing: Boolean(dialogue.active?.source) },
    fps: visual?.frameBudget.fps ?? null, resolutionScale: visual?.frameBudget.scale ?? 1,
    webgl: Boolean(visual && !error), ending: state.mode === 'won' ? state.ending : null
  })
});

installTimeOffice(document.querySelector('.menu-actions'), $('chapter-list'), preferences, MOUSE_RIGHT, mobileMotion);
