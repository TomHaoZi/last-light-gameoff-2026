// A tracing in the margin of the journal. No chapter numbers, visits, or
// unearned evidence are used to identify a particular document.
const pairs = [ ['0/1','fire-order'], ['0/2','gary-lamp'], ['1/1','public-list'],
  ['1/2','handover'], ['2/1','evacuation'], ['2/2','emergency-circuit'] ];
export function impression({lang, evidence, powered, corrected, complete, prints}) {
  const words = (en,zh) => lang === 'zh' ? zh : en;
  const marks = pairs.map(keys => keys.some(key => evidence.includes(key)));
  const shot = prints?.get('03')?.frame;
  const matched = shot >= 48 && shot < 72;
  const line = complete ? words('18:01   ALL CLEAR','18:01　全员撤离') :
    matched ? words('17:59:59   WEST DOOR','17:59:59　西门') :
    corrected ? words('18:00   ON DUTY','18:00　仍在岗') :
    marks[0] ? words('18:00   MANUAL','18:00　手动放行') : '';
  const note = complete ? words('This time I waited for him to put his lunch down before I turned the key.','这一次，我等他放下饭盒，才转动钥匙。') :
    matched ? words('I know those two cuts in the card. He was on the wrong side of the door.','工卡上那两道斜口，我认得。他站在门的另一边。') :
    corrected ? words('He held the door so I could run. I was the one who left.','他撑着门让我跑。走掉的那个人，是我。') :
    marks[1] ? words('His duty lamp was still lit. I remember changing that bulb.','他的值班灯还亮着。那只灯泡是我换的。') :
    marks[0] ? words('Someone pulled the release from inside. Whose hand was it?','有人从里面拉开了门。那是谁的手？') :
    words('I used to punch his card right after mine. That night I heard the press just once.','以前打完我的卡，紧接着就是他的。那晚，机器只响了一次。');
  return {marks, line, note, powered, complete};
}
export function mountCarbon(list, data) {
  const zh = data.lang === 'zh';
  const {marks,line,note,powered,complete} = impression(data);
  function el(tag, name, text) {
    const n = document.createElement(tag); n.className = name;
    if (text) n.textContent = text;
    return n;
  }
  const sleeve = el('section','carbon-sleeve');
  const ticket = el('div','carbon-ticket');
  ticket.append(el('b','carbon-name','GARY   /   052'),el('span','carbon-out', zh?'17:59　离岗':'17:59   OUT'));
  const second = el('span','carbon-strike',line);
  second.toggleAttribute('data-sealed',complete);
  const holes = el('div','carbon-holes');
  holes.setAttribute('aria-hidden','true');
  for (const mark of marks) holes.append(el('i',mark?'filed':''));
  ticket.append(second,holes);
  const leaf = el('div','carbon-leaf');
  const text = el('div','carbon-note',note);
  const flip = el('button','carbon-turn'); flip.type='button';
  const legend = el('span','carbon-lamp',powered ? (zh?'出口灯 · 独立供电':'Exit · independent') : (zh?'出口灯 · 未接独立电源':'Exit · no independent supply'));
  legend.toggleAttribute('data-lit',!!powered);
  const turn = open => {
    sleeve.toggleAttribute('data-open',open);
    second.setAttribute('aria-hidden',String(!open && !complete));
    text.hidden = !open;
    flip.setAttribute('aria-expanded',String(open));
    flip.textContent = open ? (zh?'收起复写联':'Fold back') : (zh?'揭开复写联':'Lift carbon copy');
  };
  flip.onclick = () => turn(!sleeve.hasAttribute('data-open'));
  leaf.append(legend,flip,text); sleeve.append(ticket,leaf);
  turn(complete);
  if (data.prints?.size) {
    const strip = el('div','carbon-prints');
    for (const {tape,frame,image:original} of [...data.prints.values()].sort((a,b)=>a.tape.number.localeCompare(b.tape.number))) {
      const still = el('figure','carbon-print');
      const image = el('canvas','carbon-image'); image.width=640; image.height=360;
      const caption = `VHS ${tape.number} · ${tape.title[+zh]} / ${String(frame).padStart(3,'0')}`;
      image.setAttribute('role','img'); image.setAttribute('aria-label',caption);
      image.getContext('2d').drawImage(original,0,0);
      still.append(image,el('figcaption','',caption)); strip.append(still);
    }
    sleeve.append(strip,el('small','carbon-session',zh?'每卷留一帧，仅在本次游玩中保留。':'One frame per tape, kept for this session only.'));
  }
  list.prepend(sleeve);
}
