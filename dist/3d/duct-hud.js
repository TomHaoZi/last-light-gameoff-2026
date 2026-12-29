import { DUCT_FORKS, DUCT_PIPES, ductFade } from './duct-run.js';

const set=(elem,value)=>{if(elem.textContent!==value)elem.textContent=value;};
const pair=(zh,a,b)=>zh?b:a;
const names=[['BURNER','燃烧室'],['STACK','烟道'],['FEED','供水'],['FILTER','过滤器'],
  ['BYPASS','旁路'],['CINDER','灰仓'],['RELIEF','泄压区'],['EJECT','排风口']];

export function ductInstructions(zh) {
  return pair(zh,'Follow the lit grille and the boot prints. Jump the striped pipes. Shift to blow it back.',
    '跟着亮风栅和鞋印走。跳过黄黑管道，切换昼夜可以逼退它。');
}

function hint(d,zh,key,touch,classic) {
  const say=(a,b)=>pair(zh,a,b);
  if(d.mode==='arrival')return [d.age<2.2?say('MECHANICAL LEVEL  /  RETURN AIR','锅炉夹层　／　回风系统'):say('ARANEA    •    17:59','管中影　·　17:59'),
    say('The Last Duct','最后的管道'),d.age<2.2?say('“I left one fan on for you.”  — Gary','“我给你留了一台风机。”　—— 加里'):say('Its clock stopped at the same minute.','它的钟，也停在那一分钟。')];
  if(d.mode==='ready') {
    const steer=touch?(classic?'←  →':say('Stick','摇杆')):key('left')+' / '+key('right');
    return [say('FOLLOW THE LIT GRILLE  /  LOOK FOR BOOT PRINTS','选亮着的风栅　／　看地上的鞋印'),
      d.attempts||d.mark?say('Back at junction 0','回到岔口 0')+(d.mark+1):say('The Last Duct','最后的管道'),
      touch ? steer+say('  Run & steer  ·  ↑  Jump  ·  ◐  Repel','  起跑选路  ·  ↑ 跳跃  ·  ◐ 逼退') :
        key('interact')+say('  Run   ·   ','  起跑　·　')+steer+say('  Steer   ·   ','  选路　·　')+
        key('jump')+say('  Jump   ·   ','  跳跃　·　')+key('shift')+say('  Repel','  逼退')];
  }
  if(d.mode==='capture' && d.age>1.21) {
    return ['',d.failed==='caught'?say('It caught you.','它追上你了。'):d.failed==='divider'?say('Pick a side.','别撞上隔墙。'):say('No air here.','这条风道停了。'),
      d.failed==='caught'?say('Jump the pipes. Shift to buy time.','跳过管道，切换昼夜能争取时间。'):say('Trust the amber light.','跟着琥珀色的灯走。')];
  }
  if(d.mode==='release' && d.age>1.23 && d.age<4.35) {
    return [say('08  /  08     •     18:00','08  /  08　　18:00'),
      say('One last breath.','大楼松开了手。'),say('“Go on. I’ve got the door.”  — G.','“走吧。门我替你顶着。”　—— 加里')];
  }
  if(d.mode!=='run')return ['','',''];
  const gap=DUCT_PIPES[d.pipe]-d.distance;
  const fork=DUCT_FORKS[d.next]-d.distance;
  const jump=touch?'↑':key('jump');
  if(gap>0 && gap<d.speed*.96 && d.y===0) {
    const now=gap<d.speed*.55;
    return ['', '',jump+(now?say('   JUMP','　跳！'):say('   PIPE AHEAD','　前方有管道'))];
  }
  if(d.gap<3.5 && !d.cool)return ['','',(touch?'◐':key('shift'))+say('   REVERSE THE FAN','　反转风机')];
  if(fork<15 && fork>1.5 && !d.side && (d.next===0 || d.attempts>0 || fork<6)) {
    return ['','',(touch?'←  →':key('left')+'   /   '+key('right'))+say('    Follow the light','　跟着灯走')];
  }
  if(d.distance<7 && !d.attempts && !classic)return ['','',(touch?say('Hold glance','按住回头'):key('walk'))+say('   Look back','　回头看')];
  return ['','',''];
}

export function mountDuctHud(host,classic=false) {
  const panel=document.createElement('div');
  panel.className='duct-strip';
  panel.hidden=true;
  panel.innerHTML='<div class="duct-rim"></div><div class="duct-iris"></div>'+
    '<div class="duct-location"><span></span><i></i></div>'+
    '<div class="duct-sub" role="status"><small></small><b></b><span></span></div>';
  host.append(panel);
  const [rim,iris,slug,sub]=panel.children;
  let shade = -1, danger = -1;
  return (state,lang,key,touch,preparing=false)=>{
    const d=state.duct,zh=lang==='zh',live=d && state.mode==='playing';
    if(panel.hidden===Boolean(live)) {
      panel.hidden=!live;
      host.toggleAttribute('data-duct',!!live);
    }
    if(!live)return;
    const mode=d.mode;
    if(panel.dataset.action!==mode)panel.dataset.action=mode;
    const controls=touch?'touch':'keyboard';
    if(panel.dataset.controls!==controls) panel.dataset.controls=controls;
    const fade = preparing ? 1 : +ductFade(d).toFixed(3);
    // Quantise the final 8-bit alpha, leaving the shadow itself cached.
    const edge = Math.round(255 * .42 * d.pressure * d.pressure);
    if (shade !== fade) { shade = fade; iris.style.opacity = fade; }
    if (danger !== edge) { danger = edge; rim.style.opacity = edge / 255; }
    const station=d.next-Number(!!d.locked);
    const i=Math.min(7,station);
    const place=names[i][Number(zh)];
    const ahead=station<8;
    const phase=d.night?'18:00':'17:59';
    set(slug.firstChild,phase+'   /   '+(ahead?('0'+(i+1)+'   '+place):pair(zh,'EXIT','出口')));
    set(slug.lastChild,(d.cool>0?pair(zh,'RECHARGING','风机蓄压'):pair(zh,'PURGE READY','风机就绪'))+
        (d.practice?pair(zh,'    •    PRACTICE','　·　练习'):''));
    const line=hint(d,zh,key,touch,classic);
    for(let i=0;i<3;i++)set(sub.children[i],line[i]);
    const show = line.some(Boolean);
    if (sub.hidden === show) sub.hidden = !show;
  };
}
