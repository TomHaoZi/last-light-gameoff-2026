import { LEVELS } from './levels.js';

export const CRIMSON_ARCHIVE = {
  id: 'crimson-archive', theme: 'office', mourning: true, crimson: true, fixedNight: true,
  title: 'THE RED ARCHIVE', zh: '红色档案室',
  subtitle: '03 / SEALED RECORDS · BELOW F4', subtitleZh: '03 / 封存档案 · 四楼夹层',
  objective: 'Keep her on screen. Release all three latches across the halls and wings, then reach the exit.',
  objectiveZh: '让她留在画面里。解开中廊、东翼与南翼的三道封存门闩，再退回出口。',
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
    '#.........#...#...#',
    '#...S...#.#.###.###',
    '#...L...#.#...B...#',
    '#...E...#.###.###.#',
    '#######.#.....#...#',
    '#.......###.###.#.#',
    '#.#####...C.....#.#',
    '#.......#.#####...#',
    '###################',
  ],
  messages: {
    A: ['The corridor latch releases. Across the hall, her fingers haven’t moved.', '中廊门闩开了。走廊另一端，她的手指一动不动。'],
    B: ['The east-wing latch drops with a metallic clang. Something scrapes behind the partition.', '东翼档案间的门闩重重落下。隔断后面传来抓挠声。'],
    C: ['The south-loop latch gives way. The exit door unlocks—watch every corner on the way back.', '南翼回廊的最后一道门闩解开了。出口已解锁——回程盯紧每一个拐角。'],
  },
  guide: ['THIS ONE IS DIFFERENT. As long as she remains visible anywhere on screen, she cannot move. A wall or a turn of your head is enough for her to rush—use the iron shutters to buy time while you release all three latches.',
    '这一次不一样。只要还能在画面里看见她，她就不能动。墙挡住她，或者你转开视线，她就会扑过来。解开分散在中廊、东翼与南翼的三道门闩，必要时拉下铁闸门拖延她。'],
};

export const hasCrimsonArchive = levels => levels === LEVELS;
