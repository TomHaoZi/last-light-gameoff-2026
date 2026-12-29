// The brass scale is concentric with the engraved watch, not the viewport.
// scripts/garys-watch.mjs uses a 1000 × 1700 plate with its pin at (500,1190).
function dial(relic) {
  const mount = document.createElement('div');
  mount.className = 'escapement';
  const ticks = [];
  for (let i = -24; i <= 24; i++) {
    const end = i % 6 === 0 ? 514 : i % 3 === 0 ? 506 : 499;
    ticks.push(`<path transform="rotate(${i * 2.5})" d="M-491 0H-${end}"/>`);
  }
  // Only constant geometry, never menu text or data from a save.
  mount.innerHTML = `<svg viewBox="-500 -500 1000 1000" class="vernier" fill="none" stroke="currentColor">
    <path d="M-242 419.16A484 484 0 0 1-242-419.16 M251-434.74A502 502 0 0 1 502 0" opacity=".6" stroke-width="1.6"/>
    <path d="M-445 274A523 523 0 0 1-445-274" opacity=".48" stroke-width="1.5"/>
    <g stroke-width="3">${ticks.join('')}</g>
    <g transform="rotate(180)" stroke-width="2" opacity=".48">${ticks.slice(24).join('')}</g>
    <g class="detent"><path d="M-544 0l16-9 49 9-49 9Z" fill="#99341d" stroke-width="3"/>
      <path d="M-544 0H-482L-528-5Z" fill="#ffd999"/><circle cx="-528" r="3" fill="#241611"/></g>
  </svg>
  <svg viewBox="-500 -500 1000 1000" class="seconds">
    <path d="M0-337L-3-285 -2-20H2L3-285Z M-2 20V57H2V20Z M-2 81V89H2V81Z" fill="#9d180d" stroke="#420e06" stroke-width="1.5"/>
    <circle cy="69" r="12" fill="none" stroke="#93130b" stroke-width="5"/>
    <path d="M-1-24V-305" stroke="#f45f2a" stroke-width="1.6"/>
  </svg><div class="watch-glass"></div><div class="door-light"></div>`;
  relic.append(mount);
  return mount;
}

export function installMovement(actions) {
  const screen = actions.closest('#intro,#overlay');
  const watch = dial(screen.querySelector('.relic'));
  const glass = watch.querySelector('.watch-glass');
  const quiet = matchMedia('(prefers-reduced-motion: reduce)');
  const still = () => quiet.matches || document.documentElement.hasAttribute('data-quiet-print');
  // A single moving highlight. Native links and buttons retain their bounds.
  function seat() {
    const rows = [...actions.children].filter(e => !e.hidden && !e.disabled && e.offsetHeight);
    const row = rows.find(e=>e.hasAttribute('data-hand')) || rows[0];
    if (!row) return;
    const i = rows.indexOf(row);
    actions.style.setProperty('--pointer-y',`${row.offsetTop + row.offsetHeight / 2}px`);
    actions.style.setProperty('--pointer-h',`${row.offsetHeight}px`);
    watch.style.setProperty('--stop-angle',`${rows.length > 1 ? 45 - i * 90 / (rows.length - 1) : 0}deg`);
    actions.toggleAttribute('data-indexed',true);
  }
  new MutationObserver(seat).observe(actions,{attributes:true,subtree:true,attributeFilter:['data-hand','hidden','disabled']});
  new ResizeObserver(seat).observe(actions);
  seat();
  screen.addEventListener('pointermove',event=>{
    if (event.pointerType!=='mouse' || still() || !watch.offsetWidth) return;
    glass.style.transform=`translateX(${(event.clientX / innerWidth - .5) * 48}%)`;
  },{passive:true});
  screen.addEventListener('pointerleave',()=>glass.style.removeProperty('transform'));
}

// One slot per actual job; never stamp on load, retry, elevator arrival or rewind.
export function createPunches(hud) {
  const strip = document.createElement('span');
  strip.className='clock-punches';
  strip.setAttribute('aria-hidden','true');
  hud.querySelector('#floor-label').after(strip);
  let level, count, time, live;
  return state=>{
    const next=state.completed.size;
    const active=state.mode==='playing' && state.life==='alive' && !state.liftRide && !state.chase && !state.departing;
    const stamp=active && live && state.level===level && state.time>=time && next>count;
    time=state.time;
    if (active===live && next===count && state.level===level) return;
    live=active;level=state.level;count=next;
    const total=state.map.stations.length;
    strip.hidden=!active || !total;
    if(strip.hidden)return;
    if(strip.childElementCount!==total)strip.replaceChildren(...Array.from({length:total},()=>document.createElement('i')));
    for(let i=0;i<total;i++){
      const slot=strip.children[i];
      slot.toggleAttribute('data-done',i<next);
      slot.toggleAttribute('data-struck',!!stamp && i===next-1);
    }
  };
}
