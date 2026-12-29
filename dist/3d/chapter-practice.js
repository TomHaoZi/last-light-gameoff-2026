import { decodeLevel, LEVELS } from './levels.js';
import { Simulation3D } from './simulation.js';

export const PRACTICE_CHAPTERS = [
  { id: 'boiler', chapter: 0, title: ['The Boiler Room', '锅炉房'], clue: ['Learn to use the phase bridges and shut down the machinery.', '利用昼夜切换过桥，关闭锅炉设备。'] },
  { id: 'office', chapter: 1, title: ['Gary’s Office', '档案办公室'], clue: ['Set the record straight. If you hear her crying, keep your eyes down.', '修正档案。听见她哭时，别和她对视。'] },
  { id: 'crimson', chapter: 1, crimson: true, title: ['The Red Archive', '红色档案室'], clue: ['Keep her in the frame. The dark hides what moves.', '别让她离开画面。黑暗会藏住她的脚步。'] },
  { id: 'annex', chapter: 1, annex: true, title: ['Annex Pursuit', 'Annex 追逐'], clue: ['Run, jump and switch bridges while something closes in.', '跑、跳、切换桥面，甩开身后的追逐者。'] },
  { id: 'roof', chapter: 2, title: ['The Rooftop', '屋顶'], clue: ['Restore the garden and reach the exit. The wrench only works up here.', '恢复屋顶花园并抵达出口。只有这里能用扳手反击。'] },
  { id: 'duct', chapter: 2, title: ['The Last Duct', '最后的管道'], clue: ['Eight forks above the boiler. Follow the lit grilles and dirty footprints.', '锅炉上方，八道岔口。认准亮着的风栅和沾灰的鞋印。'] }
];

export function practiceRun(id, settings) {
  const choice = PRACTICE_CHAPTERS.find(item => item.id === id);
  if (!choice) return null;
  const work = {};
  // Previous chapter tasks supply route context only. No evidence, powered exit,
  // checkpoints, deaths or ending are inherited from the player's campaign.
  LEVELS.forEach((level, i) => {
    if (i < choice.chapter || i === choice.chapter && (choice.annex || choice.crimson)) work[i] = decodeLevel(level).stations.map(tile => tile.key);
  });
  const sim = new Simulation3D({ progress: { schema: 1, chapter: choice.chapter, backrooms: choice.annex, crimson: choice.crimson, work } });
  for (const key of ['quality', 'autoResolution', 'reduceMotion', 'difficulty']) sim[key] = settings[key];
  if (choice.id==='duct') sim.enterDuct(true);
  return sim;
}
