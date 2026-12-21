// Written journal inserts. These are not transcripts of the existing recordings.
// Unlock from established progress so old saves need no migration or new flags.
const workDone = (progress, chapter, id) => progress.work?.[chapter]?.includes(id) === true;
const chapterPassed = (progress, chapter) => progress.finished === true || Number(progress.chapter) > chapter;
const found = (progress, key) => progress.evidence?.includes(key) === true;
const atRoof = progress => Number(progress.chapter) >= 2 || progress.finished === true;

const RECORDS = [
  {
    id: 'the-stopped-minute',
    unlock: progress => found(progress, '0/1') || workDone(progress, 0, 'C') || chapterPassed(progress, 0),
    title: ['17:59 / 18:00 — the control log', '17:59 / 18:00——控制记录'],
    body: [
      '17:59: the fire interlock closed the doors. 18:00: someone released it from inside. The day shift and the ruined night are two records of the same minute, twelve years ago. Switching between them cannot undo the fire. It can show what the final report left out.',
      '17:59，消防联锁封闭了门。18:00，有人从门内手动解除。白天的值班现场与黑夜的废墟，都是十二年前同一分钟留下的记录。切换不能撤销那场火灾，但能看见最终报告删掉的部分。'
    ]
  },
  {
    id: 'the-missing-return',
    unlock: progress => found(progress, '1/2') || workDone(progress, 1, 'B') || chapterPassed(progress, 1),
    title: ['Gary’s handover — the return nobody counted', 'Gary 的交班簿——没有被登记的折返'],
    body: [
      'Gary reached the stairwell, then went back to hold the interlock. The public list counted his first departure and never recorded his return. Eli and the others got out through the doors he kept open. The lunchbox and rooftop plants were the shift Eli promised to take over. Finishing it is a promise kept, not a way to bring Gary back.',
      'Gary 到过楼梯间，又折返回去守住手动联锁。公开名单记下了第一次离岗，却没有登记他的返回。伊莱和其他人从他撑开的门逃了出去。饭盒与屋顶植物，是伊莱答应接过的那一班。完成交班是在兑现承诺，不是让 Gary 复活。'
    ]
  },
  {
    id: 'the-sisters-on-duty',
    unlock: progress => found(progress, '1/1') || progress.crimson === true || progress.crimsonWork?.length > 0 || chapterPassed(progress, 1),
    title: ['An unfiled roster — two sisters', '未归档的值班页——两姐妹'],
    body: [
      'One sister helped the injured and counted evacuees in the upstairs office. The younger kept the original handovers in the red archive below. The switchboard calls asking for a sister never connected. On the back of the ticket, two numbers in different hands: 04 → 03, 03 → 04. Both operators marked the same minute. Neither woman was entered as still inside. Upstairs, the same white figure repeats along the evacuation route: thirty traces of the clerk trying to count everybody, not thirty different sisters. If the centre of your view meets any trace’s body, however far away, she rushes you: look away and keep clear. In the red archive, the keeper moves when she is out of sight: keep her on screen. Their cries belong to the same night; their rules are different.',
      '姐姐在楼上的办公室照料伤者、登记撤离人数；妹妹在下层红色档案室保管原始交班簿。总机里寻找姐姐的呼叫始终没有接通。话单背面有两种笔迹：04 拨 03，03 拨 04。两笔记的都是 17:59。两人都没有被登记为仍在楼内。楼上，白色身影沿疏散通道反复出现：三十道残影，是档案员一次次清点人数留下的记忆，不是三十位姐妹。准星中心对上任何一道残影的身体，无论多远，她都会冲来；要移开视线，并保持距离。下层的守档者会在离开画面后移动，要让她留在视野里。同一夜留下的哭声，却有相反的规则。'
    ]
  },
  {
    id: 'the-transfer-route',
    unlock: progress => progress.backrooms === true ||
      ['A', 'B', 'C'].every(id => progress.crimsonWork?.includes(id)) || atRoof(progress),
    title: ['Records transfer — do not seal the last door', '档案转运——别封上最后一扇门'],
    body: [
      'The sealed archive opens into the records transfer floor. This was the remaining evacuation route, not a way back to the offices. Its long corridor repeats the closure order. The pursuing shadow is that unfinished order, not Gary or either sister. Carry the corrected account forward. Keep moving, clear the obstacles, and cross the green-lit fire door; only then does this part of the route stop repeating.',
      '封存档案室通向档案中转层。这里是当年最后的疏散通道，不是返回办公室的捷径。长廊仍在重复封门命令，身后的追逐阴影就是那道未完成的命令，不是 Gary，也不是两姐妹。带着补正的记录往前走，跨过障碍，冲过绿灯防火门，这一段通道才会停止重演。'
    ]
  },
  {
    id: 'the-independent-light',
    unlock: progress => atRoof(progress) || found(progress, '2/1') || found(progress, '2/2') || progress.powered === true,
    title: ['Eli’s last check — a name and a way out', '伊莱的最后检查——名字与出口'],
    body: [
      'Completing the handover lets me leave. It does not settle who was left behind. The evidence has to stay together, and the exit light needs its independent supply; switching the rest of the building must not close their way out. If either is missing, I can still reach the street, but a window will remain lit. I will check the journal before I open the final door.',
      '完成交班，我就能离开。但这还没有回答谁被留在了楼里。证据必须齐全，出口灯也必须接上独立电源，不能再随整栋楼的切换熄灭。少了任何一项，我仍能走到街上，却会有一扇窗继续亮着。打开最后一扇门前，我要再核对一次日志。'
    ]
  }
];

export function storyRecordsFor(progress = {}, language = 'en') {
  const index = language === 'zh' ? 1 : 0;
  return RECORDS.filter(record => record.unlock(progress)).map(record => ({
    id: record.id, title: record.title[index], body: record.body[index]
  }));
}

const ENDINGS = {
  normal: [
    'The boiler is quiet. Gary’s lunch is at his door. The plants have water. You kept your promise and reached the street; the clock moves to 18:01. But the account is still incomplete, or the exit light has no independent power. One high window stays lit. Your shift is over. Theirs is not.',
    '锅炉安静了，Gary 的饭盒放在门边，植物也浇过水。你兑现了承诺，走到街上；时钟终于跳到 18:01。但记录还不完整，或出口灯尚未接上独立电源。高处仍有一扇窗亮着。你的班结束了，他们的还没有。'
  ],
  complete: [
    'The record now includes Gary’s return and the people still inside. The exit light stays on when the building goes dark. The sisters leave their desks; the shadows follow the open route. Gary takes his lunchbox last. At 18:01, Eli writes the final line: EVERYONE HAS LEFT. You did not undo the fire. You stopped leaving them in it.',
    '记录终于补上了 Gary 的折返，也补上了当时仍在楼里的人。整栋楼暗下去，出口灯却没有熄灭。两姐妹离开值班位置，影子沿敞开的通道向外走。Gary 最后拿起饭盒。18:01，伊莱写下最后一行：所有人，已离开。你没有改写火灾，而是不再把他们留在里面。'
  ]
};

export function storyEndingCopy(ending, language = 'en', progress) {
  if (ending === 'normal' && progress) {
    const n = progress.evidence.length;
    const zh = language === 'zh';
    const record = n < 6 ? (zh ? `我只带出了 ${n}/6 份记录。` : `I brought out ${n} of the six records. `)
      : (zh ? '六份记录都在。' : 'I have all six records. ');
    const light = progress.powered ? (zh ? '出口灯一直亮着。' : 'The exit stayed lit. ')
      : (zh ? '没接独立电源，出口灯随总闸熄灭了。' : 'Without independent power the exit went dark. ');
    return zh ? `18:01。饭盒送到了，花也浇了。${record}${light}高处仍有一扇窗亮着。Gary 问，都出去了吗？我把钥匙攥在手里，没敢说“是”。`
      : `18:01. Lunch delivered, plants watered. ${record}${light}One high window stays lit. Gary asks if everyone got out. I close my hand around the key. I can’t say yes.`;
  }
  return ENDINGS[ending === 'complete' ? 'complete' : 'normal'][language === 'zh' ? 1 : 0];
}

export const STORY_TRANSITIONS = {
  archive: [
    'A second roster is filed below. Upstairs: look away. Below: keep the keeper in sight. The journal records why.',
    '另一份值班页封存在楼下。楼上要移开视线，楼下要盯住守档者。缘由已记入日志。'
  ],
  transfer: [
    'The records must leave by the transfer floor. Follow the green fire door. Do not turn back.',
    '档案要从中转层送出去。沿绿灯防火门方向跑，不要折返。'
  ],
  roof: [
    'The route is open. Finish the promise, gather the missing record, and leave the exit light on independent power.',
    '通道已经打开。完成承诺，补齐记录，把出口灯留在独立电源上。'
  ]
};
