import { floorById, LIFT_DIRECTORY_ORDER } from './building-lift.js';
import { liftRidePose } from './lift-ride.js';

const legends = {
  opening: ['Opening', '开门中'], boarding: ['Boarding', '进梯中'],
  close: ['Closing', '关门中'], up: ['Going up', '上行中'], down: ['Going down', '下行中'],
  arrived: ['Arrived', '已到达'],
};

function legendFor(pose, direction) {
  if (pose.arrived) return pose.phase === 'exit' && pose.doorOpen < 1 ? 'opening' : 'arrived';
  if (pose.phase === 'enter') return pose.doorOpen < 1 ? 'opening' : 'boarding';
  return pose.phase === 'close' ? 'close' : direction;
}

function guidance({ zh, touch, forward, left, back, right, use }, mode) {
  if (mode === 'leaving') return '';
  if (mode === 'exit') {
    if (touch) return zh ? '走出轿厢或点「互动」' : 'Walk out or tap Use';
    return zh ? `走出轿厢或按 ${use} 离开` : `Walk out or press ${use}`;
  }
  if (touch) return zh ? '摇杆走动 · 上滑抬头' : 'Stick to walk · Drag up to look up';
  const keys = [forward, left, back, right].join(' ');
  return zh ? `${keys} 走动 · 鼠标环视` : `${keys} walk · Mouse to look`;
}

// The watch and the original room/objective nodes remain owned by game.js.
// The annunciator occupies the same space only while the passenger is aboard.
export function createShiftDial(hud) {
  const card = hud.querySelector('.status-card');
  function part(parent, name, text = '') {
    const node = hud.ownerDocument.createElement('span');
    node.className = `shift-${name}`;
    node.textContent = text;
    parent.append(node);
    return node;
  }

  const cab = part(card, 'cab');
  cab.hidden = true;
  const plate = part(cab, 'plate');
  plate.setAttribute('aria-hidden', 'true');
  const line = part(plate, 'line');
  const arrow = part(line, 'arrow');
  const drum = part(part(line, 'window'), 'drum');
  const doors = part(line, 'doors');
  const legend = part(line, 'legend');
  const strip = part(plate, 'strip');
  const to = part(strip, 'to');
  const lamps = LIFT_DIRECTORY_ORDER.map(id => part(strip, 'stop', floorById(id).code));
  const hint = part(cab, 'hint');
  const current = part(cab, 'spoken');
  // Announce the route and arrival, not a burst of intermediate shaft codes.
  const announcement = part(card, 'spoken');
  announcement.setAttribute('role', 'status');
  announcement.setAttribute('aria-atomic', 'true');

  hint.setAttribute('aria-hidden', 'true');
  let lastRide, lastShift, lastReduced, lastCode, lastGap, lastStage, lastLanguage;
  let previousControls = '';
  return function update(state, controls) {
    const shift = state.night ? 'night' : 'day';
    if (shift !== lastShift) hud.dataset.shiftDial = lastShift = shift;
    const reduced = Boolean(state.reduceMotion);
    if (lastReduced !== reduced) hud.toggleAttribute('data-dial-still', lastReduced = reduced);

    const ride = state.liftRide;
    if (!ride) {
      if (lastRide) {
        hud.removeAttribute('data-in-cab');
        cab.hidden = true;
        announcement.textContent = '';
        lastRide = null;
      }
      return;
    }

    const { zh, touch, forward, left, back, right, use } = controls;
    const pose = liftRidePose(ride, true);
    const down = ride.direction === 'down';
    const stage = legendFor(pose, down ? 'down' : 'up');
    const manual = ride.passenger?.exploring && !ride.passenger.assisted;
    const mode = pose.arrived && pose.doorOpen >= 1 ? (manual ? 'exit' : 'leaving') : 'explore';
    const fresh = lastRide !== ride;
    const language = zh ? 1 : 0;
    const translated = fresh || lastLanguage !== language;
    if (fresh) {
      hud.setAttribute('data-in-cab', '');
      cab.hidden = false;
      arrow.textContent = down ? '▼' : '▲';
      for (const [i, lamp] of lamps.entries()) lamp.toggleAttribute('data-lit', LIFT_DIRECTORY_ORDER[i] === ride.to);
      // A single strip wound in shaft order, also for descending journeys.
      const stops = [...ride.stops];
      if (down) stops.reverse();
      drum.textContent = stops.join('\n');
    }
    const changedFloor = fresh || lastCode !== pose.currentCode;
    if (changedFloor) {
      const row = down ? ride.stops.length - 1 - pose.stopIndex : pose.stopIndex;
      drum.style.transform = `translateY(${-100 * row}%)`;
      lastCode = pose.currentCode;
    }
    // The miniature leaves have six detents. No animation runs on a wall clock.
    const gap = reduced ? Number(pose.doorOpen >= 1) * 5 : Math.round(pose.doorOpen * 5);
    if (gap !== lastGap) {
      doors.style.setProperty('--opening', `${gap * 17}%`);
      lastGap = gap;
    }
    if (translated) to.textContent = zh ? '至' : 'To';
    if (translated || stage !== lastStage || changedFloor) {
      const text = legends[stage][language];
      if (translated || stage !== lastStage) legend.textContent = text;
      current.textContent = `${pose.currentCode} · ${text}`;
      lastStage = stage;
    }

    const keys = touch ? 'touch' : `${forward}/${left}/${back}/${right}/${use}`;
    const signature = `${mode}/${pose.arrived}/${keys}`;
    if (translated || signature !== previousControls) {
      previousControls = signature;
      cab.toggleAttribute('data-arrived', pose.arrived);
      const instruction = guidance(controls, mode);
      if (hint.textContent !== instruction) hint.textContent = instruction;
      const target = floorById(ride.to).code;
      const route = pose.arrived ? (zh ? `已到达 ${target}` : `Arrived at ${target}`) :
        (zh ? `电梯${down ? '下行' : '上行'}至 ${target}` : `Lift ${down ? 'down' : 'up'} to ${target}`);
      // Allow the doors to clear before announcing which exit action is available.
      if (!pose.arrived || mode !== 'explore') {
        announcement.textContent = instruction ? `${route} · ${instruction}` : route;
      }
    }
    lastRide = ride;
    lastLanguage = language;
  };
}
