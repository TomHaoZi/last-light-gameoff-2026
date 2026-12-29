import {install as installTouch} from './motion-touch.js';
import {installMovement} from './motion-office.js';

// The title scene keeps running behind the printing. The pointer is never
// captured here. A page or a binding editor keeps its normal keyboard behaviour.
export function installTimeOffice(actions, chapters, bindings, rightMouse, mobileMotion) {
  installTouch(bindings, rightMouse, mobileMotion);
  installMovement(actions);
  const choices = list => [...list.children].filter(e => e.matches('a,button:enabled') && !e.hidden && e.getClientRects().length);
  const point = (list,event) => {
      const item = event.target.closest('a,button:enabled');
      if (!item || item.parentElement !== list || item.hasAttribute('data-hand')) return;
      list.querySelector('[data-hand]')?.removeAttribute('data-hand');
      item.setAttribute('data-hand','');
  };
  for (const list of [actions, chapters]) {
    // Focusing a row scrolls a short dialog under a stationary pointer.
    // A resulting pointerover must never change the chapter being selected.
    list.addEventListener('pointermove', e=>{
      if (e.pointerType === 'touch') return;
      point(list,e);
      // Keep native Enter and Space on the highlighted row. Never steal
      // focus from an unrelated control or scroll a short picker on hover.
      const row = e.target.closest('a,button:enabled');
      if (row?.parentElement === list && list.contains(document.activeElement) && row !== document.activeElement) {
        row.focus({preventScroll:true});
      }
    });
    list.addEventListener('pointerdown', e=>point(list,e));
    list.addEventListener('focusin', e=>point(list,e));
    if (list === actions) {
      const reset = () => list.querySelector('[data-hand]')?.removeAttribute('data-hand');
      list.addEventListener('pointerleave', () => {
        if (list.contains(document.activeElement)) point(list,{target:document.activeElement});
        else reset();
      });
      list.addEventListener('focusout', reset);
    }
  }
  window.addEventListener('keydown', event => {
    if (event.defaultPrevented || event.isComposing || event.metaKey || event.altKey || event.ctrlKey || event.shiftKey) return;
    const indexKey = ['ArrowDown','ArrowUp','Home','End'].includes(event.key);
    const enter = event.key === 'Enter';
    if (!indexKey && !enter) return;
    const panel = document.querySelector('dialog[open]');
    if (panel && !panel.contains(chapters)) return;
    const list = panel ? chapters : actions;
    const target = document.activeElement;
    if (target?.closest('input,select,summary,textarea,[contenteditable]')) return;
    if (!panel && !list.closest('#intro:not([hidden]),#overlay:not(.hidden)')) return;
    if (getComputedStyle(list).visibility !== 'visible') return;
    if (enter && target?.closest('button,a') && !list.contains(target)) return;
    const items = choices(list), count = items.length;
    if (!count) return;
    const selected = items.findIndex(e=>e.hasAttribute('data-hand'));
    const pos = selected < 0 ? 0 : selected;
    // Keep native activation for the focused row, even for assistive input.
    if (enter && target === items[pos]) return;
    event.preventDefault();
    if (enter) {
      if (!event.repeat) items[pos].click();
      return;
    }
    const jump = { Home: 0, End: count-1, ArrowUp: (pos+count-1)%count, ArrowDown: (pos+1)%count };
    const targetItem=items[jump[event.key]];
    targetItem.focus();
    point(list,{target:targetItem});
  });
}

// The simulation clock stops in pause. No real-time callbacks can fire in a
// later room, hide a new objective during loading, or affect a saved run.
export function createBriefing(hud) {
  let room, task, alive, until = 0, previous = -1, expanded;
  return (state, goal) => {
    const {time, level, chase, liftRide, life} = state;
    const nowAlive = life === 'alive';
    if (level !== room || time < previous || goal !== task || alive !== nowAlive) {
      until = time + (level === room ? 6 : 9);
      room = level;
      task = goal;
      alive = nowAlive;
    }
    previous = time;
    // Distance, panic and lift prompts have their own priority and timing.
    const show = !nowAlive || Boolean(liftRide) || (chase ? !chase.started : time < until);
    if (expanded !== show) {
      expanded = show;
      hud.toggleAttribute('data-brief',show);
    }
  };
}
