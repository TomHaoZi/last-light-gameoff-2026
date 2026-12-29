// Installed after both games' input handlers. Read accepted events only; never
// capture a pointer, dispatch an action or write the game's data-held flag.
export function install(bindings, MOUSE_RIGHT, mobileMotion) {
  const surface = document.querySelector('#stage #hud .touch, .viewport .touch');
  if (!surface) return;
  const hud = surface.closest('#hud');
  const overlay = document.getElementById('overlay');
  const stick = surface.querySelector('#mobile-stick');
  const buttons = new Map(Array.from(surface.querySelectorAll('button[data-action], button[data-touch]'),
    node => [node.dataset.action || node.dataset.touch, node]));
  const sources = new Map();
  const passive = { passive: true };


  function bearing(x, z) {
    const load = Math.min(1, Math.hypot(x, z));
    if (load) stick.style.setProperty('--ll-bearing', `${Math.atan2(x, z)}rad`);
    stick.style.setProperty('--ll-load', String(load));
  }
  function showSources() {
    const down = new Set(sources.values());
    for (const [action, button] of buttons) button.toggleAttribute('data-ll-pressed', down.has(action));
    if (!stick) return;
    const x = Number(down.has('right')) - Number(down.has('left'));
    const z = Number(down.has('forward')) - Number(down.has('back'));
    stick.toggleAttribute('data-ll-direction', !!(x || z));
    if ((x || z) && !stick.hasAttribute('data-held')) bearing(x, z);
  }
  function release(id) {
    if (sources.delete(id)) showSources();
  }
  function clear() {
    if (!sources.size) return;
    sources.clear();
    showSources();
  }

  // Classic doesn't expose held pointers. Keep distinct sources so lifting
  // one finger cannot release another finger or a key on the same action.
  if (!hud) {
    surface.addEventListener('pointerdown', event => {
      const button = event.target.closest('button[data-action]');
      if (!button || event.button !== 0 || !event.defaultPrevented) return;
      sources.set(event.pointerId, button.dataset.action);
      showSources();
    }, passive);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      surface.addEventListener(type, event => release(event.pointerId), passive);
    }
    document.getElementById('game')?.addEventListener('blur', clear);
  }
  if (stick) {
    const follow = () => {
      const { x, z } = mobileMotion();
      bearing(x, z);
    };
    let owner = null;
    stick.addEventListener('pointerdown', event => {
      if (!event.defaultPrevented || !stick.hasPointerCapture(event.pointerId)) return;
      owner = event.pointerId;
      follow();
    }, passive);
    stick.addEventListener('pointermove', event => {
      if (event.pointerId === owner) follow();
    }, passive);
    for (const type of ['pointerup', 'pointercancel', 'lostpointercapture']) {
      stick.addEventListener(type, event => {
        if (event.pointerId !== owner) return;
        owner = null;
        showSources();
      }, passive);
    }
  }

  // Use the shared binding resolver (including alternate slots and RMB), not
  // localized key names. Use the live resolver even when storage is unavailable.
  function reflect(event, code) {
    if (!event.defaultPrevented || event.repeat || sources.has(code) ||
        document.documentElement.dataset.mobilePlay !== 'true' ||
        (hud ? hud.hidden : !overlay?.classList.contains('hidden')) || document.querySelector('dialog[open]')) return;
    const action = bindings.actionFor(code);
    if (!buttons.has(action)) return;
    sources.set(code, action);
    showSources();
  }
  window.addEventListener('keydown', event => reflect(event, event.code), passive);
  window.addEventListener('keyup', event => release(event.code), passive);
  window.addEventListener('mousedown', event => { if (event.button === 2) reflect(event, MOUSE_RIGHT); }, passive);
  window.addEventListener('mouseup', event => { if (event.button === 2) release(MOUSE_RIGHT); }, passive);
  window.addEventListener('blur', clear);
  document.addEventListener('visibilitychange', () => { if (document.hidden) clear(); });
  // Pause/edit can clear the game without a keyup. Watch just its visibility
  // switch, never the HUD subtree or attributes updated by the simulation.
  if (hud || overlay) new MutationObserver(clear).observe(hud || overlay, {
    attributes: true, attributeFilter: [hud ? 'hidden' : 'class']
  });
}
