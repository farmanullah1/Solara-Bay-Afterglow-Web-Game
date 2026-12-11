export class SubtitleOverlay {
  constructor(ui = {}) {
    this.box = ui.subtitleBox || (typeof document !== 'undefined' ? document.getElementById('subtitle-box') : null);
    this.speakerEl = ui.subtitleSpeaker || (typeof document !== 'undefined' ? document.getElementById('subtitle-speaker') : null);
    this.textEl = ui.subtitleText || (typeof document !== 'undefined' ? document.getElementById('subtitle-text') : null);

    this.enabled = true;
    this.showSpeaker = true;
    this.size = 'medium'; // 'small' | 'medium' | 'large'
    this.bgOpacity = 0.72;

    this.queue = [];
    this.activeCue = null;
    this.elapsed = 0;
  }

  configure({ enabled, showSpeaker, size, bgOpacity } = {}) {
    if (enabled !== undefined) this.enabled = Boolean(enabled);
    if (showSpeaker !== undefined) this.showSpeaker = Boolean(showSpeaker);
    if (size === 'small' || size === 'medium' || size === 'large') this.size = size;
    if (bgOpacity !== undefined && Number.isFinite(Number(bgOpacity))) {
      this.bgOpacity = Math.max(0, Math.min(0.95, Number(bgOpacity)));
    }
    this._applyStyles();
    if (!this.enabled) this.clear();
  }

  _applyStyles() {
    if (!this.box) return;
    this.box.dataset.size = this.size;
    this.box.style.setProperty('--subtitle-bg-alpha', this.bgOpacity.toFixed(2));
    if (this.speakerEl) {
      this.speakerEl.classList.toggle('hidden', !this.showSpeaker);
    }
  }

  pushCue({ speaker = '', text = '', duration = 3.6, source = 'voice' } = {}) {
    if (!this.enabled || !text) return false;
    const dur = Math.max(1.2, Math.min(12, Number(duration) || Math.max(2.2, text.length * 0.055)));
    this.queue.push({ speaker, text, duration: dur, source });
    if (!this.activeCue) {
      this._startNext();
    }
    return true;
  }

  _startNext() {
    if (this.queue.length === 0) {
      this.activeCue = null;
      this.elapsed = 0;
      if (this.box) this.box.classList.add('hidden');
      return;
    }
    this.activeCue = this.queue.shift();
    this.elapsed = 0;
    this._applyStyles();
    if (this.speakerEl) {
      this.speakerEl.textContent = this.activeCue.speaker || '';
      this.speakerEl.classList.toggle('hidden', !this.showSpeaker || !this.activeCue.speaker);
    }
    if (this.textEl) {
      this.textEl.textContent = this.activeCue.text;
    }
    if (this.box) {
      this.box.classList.remove('hidden');
    }
  }

  update(dt) {
    if (!this.enabled || !this.activeCue) return;
    this.elapsed += Math.max(0, dt || 0);
    if (this.elapsed >= this.activeCue.duration) {
      this._startNext();
    }
  }

  clear() {
    this.queue.length = 0;
    this.activeCue = null;
    this.elapsed = 0;
    if (this.box) this.box.classList.add('hidden');
  }
}
