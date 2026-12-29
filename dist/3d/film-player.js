import { REEL, lastMinute, reelCues } from './last-minute.js';
import { memoryMixer } from './film-sound.js';

// A single optional set for both sides of the story. The campaign retains the
// only game clock and the only save. A failed prop download must not strand
// the player or prevent a completed game from being reopened.
export class FilmPlayer {
  constructor(sound, dialogue, contact) {
    this.contact = contact;
    this.mixer = memoryMixer(sound);
    this.dialogue = dialogue;
    this.reel = null;
    this.still = null;
    this.set = null;
    this.layer = document.getElementById('memory');
    this.copy = document.getElementById('memory-copy');
    this.skip = document.getElementById('memory-skip');
    this.stage = document.getElementById('stage');
    this.status = 'idle';
  }
  // Practice and an early Skip can both interrupt an in-flight street
  // set. Suspend its GPU work at the next frame boundary. All requests
  // share one hold and one cast, including a later ending or replay.
  holdPreview(hold) {
    if (!hold) {
      this.resumePreview?.();
      this.previewWait = this.resumePreview = null;
    } else if (this.status === 'loading' && !this.previewWait) {
      this.previewWait = new Promise(resolve => { this.resumePreview = resolve; });
    }
  }
  prepare(view) {
    // A practice run can also reach an ending or request a replay.
    this.holdPreview(false);
    if (!view || this.status === 'ready' || this.status === 'loading') return;
    this.status = 'loading';
    this.loading = import('./film-stage.js')
      .then(({ stageLastMinute }) => stageLastMinute(view, () => this.previewWait))
      .then((stage) => {
        this.set = stage;
        this.status = 'ready';
      })
      .catch((error) => {
        this.status = 'failed';
        console.warn('Street scene unavailable. Retaining the in-room handover.', error);
      });
  }
  play(kind, view) {
    if (!REEL[kind] || this.reel || !view) return;
    this.prepare(view);
    this.dialogue.stop();
    const lines = reelCues(kind, 0, REEL[kind])
      .filter(cue => cue.startsWith('!')).map(cue => 'film-' + cue.slice(1));
    if (kind === 'opening') lines.push('boilerGuide');
    this.dialogue.preload(lines);
    this.still = null;
    this.reel = { kind, time: 0, wait: 0, shot: null };
    this.layer.style.setProperty('--exposure', '1');
    this.copy.textContent = '';
    this.copy.style.opacity = '0';
    this.layer.hidden = false;
    this.stage.dataset.reel = kind;
  }
  detach() {
    const kind = this.reel?.kind;
    this.mixer.close(kind !== 'opening' && this.reel?.time >= REEL[kind]);
    this.dialogue.stop();
    this.layer.hidden = true;
    this.layer.removeAttribute('data-loading');
    delete this.stage.dataset.reel;
    this.reel = null;
    return kind;
  }
  close(state, lang) {
    const kind = this.detach();
    // Enter during the load caption can precede the first shot. Don't
    // reflect the film's unused shaders under the first playable frames.
    if (kind === 'opening' && !this.set) this.holdPreview(true);
    if (kind && kind !== 'opening' && this.set) {
      // Freeze the last exposure at exactly the same dolly position.
      this.still = lastMinute(kind, REEL[kind], state.reduceMotion, lang, state.progress.powered, state.progress.evidence?.length);
    }
    return kind;
  }
  cancel() {
    if (this.reel) this.detach();
    this.still = null;
  }
  update(dt, state, lang, blocked) {
    const session = this.reel;
    if (!session) return;
    const { kind } = session;
    const intro = kind === 'opening',
      zh = lang === 'zh';
    const parked = state.mode === 'paused' || blocked;
    this.layer.hidden = parked;
    if (parked) {
      delete this.stage.dataset.reel;
      return;
    }
    this.stage.dataset.reel = kind;
    const skipping = zh ? (intro ? '跳过片头' : '跳过片尾') : intro ? 'Skip opening' : 'Skip ending';
    const legend = skipping + '  ↵';
    if (this.skip.textContent !== legend) this.skip.textContent = legend;
    if (this.dialogue.caption.parentNode !== this.layer) this.layer.append(this.dialogue.caption);
    if (this.status === 'failed' || session.wait >= 12) return 'fallback';
    if (!this.set) {
      session.wait += dt;
      this.layer.dataset.loading = '';
      this.copy.style.opacity = '1';
      this.copy.textContent = zh ? '正在载入街景…' : 'Preparing West Street…';
      return;
    }
    this.layer.removeAttribute('data-loading');
    const from = session.time;
    session.time = Math.min(REEL[kind], from + dt);
    const f = lastMinute(kind, session.time, state.reduceMotion, lang, state.progress.powered, state.progress.evidence?.length, this.contact?.(state));
    session.shot = f.shot;
    this.layer.style.setProperty('--exposure', f.black.toFixed(3));
    if (this.copy.textContent !== f.caption) this.copy.textContent = f.caption;
    this.copy.style.opacity = f.captionAlpha.toFixed(3);
    this.mixer.score(kind, from, session.time);
    for (const cue of reelCues(kind, from, session.time)) {
      if (cue.startsWith('!')) this.dialogue.play('film-' + cue.slice(1), { repeat: true });
      else this.mixer.play(cue, kind);
    }
    if (session.time >= REEL[kind]) return 'end';
    return f;
  }
  draw(view, frame, state) {
    view.resize(state.quality);
    this.set.render(frame, state.quality);
  }
}
