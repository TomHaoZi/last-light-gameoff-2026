import { LEVELS } from './levels.js';

export const CRIMSON_ARCHIVE = {
  id: 'crimson-archive', theme: 'office', mourning: true, crimson: true, fixedNight: true,
  title: 'THE RED ARCHIVE', zh: '红色档案室',
  subtitle: '03 / SEALED RECORDS · BELOW F4', subtitleZh: '03 / 封存档案 · 四楼夹层',
  objective: 'Keep her on screen. Release both latches, then back toward the exit.',
  objectiveZh: '让她留在画面里。解开两道门闩，倒退到出口。',
  spawnYaw: 0,
  // The witness corridor keeps its original grid coordinates. Offset openings
  // connect it to two loops, but never create a straight sightline across them.
  rows: [
    '###################',
    '#.......#.........#',
    '#...J.....##.###..#',
    '###...###....#....#',
    '#.......#.##.#.#..#',
    '#..#.#..#.#....#..#',
    '#...A...#.#.####..#',
    '#..#.#..#...#.....#',
    '#...B.....#...#...#',
    '#...S...#.#.###.###',
    '#...L...#.#.......#',
    '#...E...#.###.###.#',
    '#######.#.....#...#',
    '#.......###.###.#.#',
    '#.#####.........#.#',
    '#.......#.#####...#',
    '###################',
  ],
  messages: {
    A: ['The inner latch releases. Across the corridor, her fingers haven’t moved.', '里面那道门闩开了。走廊另一端，她的手指一动不动。'],
    B: ['The outer latch releases. Find the door behind you without turning around.', '外侧的门闩开了。别回头，摸到身后的门。'],
  },
  guide: ['THIS ONE IS DIFFERENT. As long as she remains visible anywhere on screen, she cannot move. A wall or a turn of your head is enough for her to rush. Walk backward to the exit.',
    '这一次不一样。只要还能在画面里看见她，她就不能动。墙挡住她，或者你转开视线，她就会扑过来。倒退着找出口。'],
};

export const hasCrimsonArchive = levels => levels === LEVELS;
