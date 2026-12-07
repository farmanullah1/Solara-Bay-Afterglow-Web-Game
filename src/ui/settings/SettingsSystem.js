export class SettingsSystem {
  constructor(ui, audio, renderer, gameApp) {
    this.ui = ui;
    this.audio = audio;
    this.renderer = renderer;
    this.app = gameApp;
    this.panel = ui.settingsScreen;
    this.closeBtn = ui.settingsCloseButton;

    // Defaults
    this.settings = {
      pixelRatio: 100,
      shadows: true,
      postProcessing: 'medium', // 'low' | 'medium' | 'high'
      volumeMaster: 100,
      volumeSfx: 100,
      subtitles: true,
      highContrast: false,
      reducedMotion: false,
      uiScale: 100,
    };

    this._bindUI();
    this._load();
    this._apply();
  }

  _bindUI() {
    // Graphics
    this.ui.sliderPixelRatio.addEventListener('input', (e) => {
      this.settings.pixelRatio = parseInt(e.target.value, 10);
      this.ui.settingPixelRatio.textContent = `${this.settings.pixelRatio}%`;
      this._applyPixelRatio();
    });
    this.ui.toggleShadows.addEventListener('change', (e) => {
      this.settings.shadows = e.target.checked;
      this._applyShadows();
    });
    this.ui.selectPostProcessing.addEventListener('change', (e) => {
      this.settings.postProcessing = e.target.value;
      this._applyPostProcessing();
    });

    // Audio
    this.ui.sliderVolumeMaster.addEventListener('input', (e) => {
      this.settings.volumeMaster = parseInt(e.target.value, 10);
      this.ui.settingVolumeMaster.textContent = `${this.settings.volumeMaster}%`;
      this._applyAudio();
    });
    this.ui.sliderVolumeSfx.addEventListener('input', (e) => {
      this.settings.volumeSfx = parseInt(e.target.value, 10);
      this.ui.settingVolumeSfx.textContent = `${this.settings.volumeSfx}%`;
      this._applyAudio();
    });

    // Accessibility
    this.ui.toggleSubtitles.addEventListener('change', (e) => {
      this.settings.subtitles = e.target.checked;
      this._applyAccessibility();
    });
    this.ui.toggleHighContrast.addEventListener('change', (e) => {
      this.settings.highContrast = e.target.checked;
      this._applyAccessibility();
    });
    this.ui.toggleReducedMotion.addEventListener('change', (e) => {
      this.settings.reducedMotion = e.target.checked;
      this._applyAccessibility();
    });
    this.ui.sliderUiScale.addEventListener('input', (e) => {
      this.settings.uiScale = parseInt(e.target.value, 10);
      this.ui.settingUiScale.textContent = `${this.settings.uiScale}%`;
      this._applyUiScale();
    });

    this.closeBtn.addEventListener('click', () => this.hide());
  }

  _apply() {
    this._applyPixelRatio();
    this._applyShadows();
    this._applyPostProcessing();
    this._applyAudio();
    this._applyAccessibility();
    this._applyUiScale();
  }

  _applyPixelRatio() {
    const scale = this.settings.pixelRatio / 100;
    const base = Math.min(window.devicePixelRatio || 1, 1.5);
    this.renderer.setPixelRatio(base * scale);
    this.renderer.resize();
  }

  _applyShadows() {
    if (this.renderer.renderer) {
      this.renderer.renderer.shadowMap.enabled = this.settings.shadows;
    }
  }

  _applyPostProcessing() {
    if (this.renderer.postProcessor) {
      this.renderer.postProcessor.setQuality(this.settings.postProcessing);
    }
  }

  _applyAudio() {
    const master = this.settings.volumeMaster / 100;
    const sfx = this.settings.volumeSfx / 100;
    if (this.audio && this.audio.master && this.audio.master.gain) {
      this.audio.master.gain.value = master * 0.45;
    }
    if (this.app && this.app.audioManager) {
      this.app.audioManager.setBusVolume('sfx', sfx);
    }
  }

  _applyAccessibility() {
    document.body.classList.toggle('high-contrast', this.settings.highContrast);
    document.body.classList.toggle('reduced-motion', this.settings.reducedMotion);
  }

  _applyUiScale() {
    const scale = this.settings.uiScale / 100;
    document.documentElement.style.setProperty('--ui-scale', scale.toString());
  }

  show() {
    this.panel.classList.remove('hidden');
    if (this.app) this.app.paused = true;
  }

  hide() {
    this.panel.classList.add('hidden');
    if (this.app) this.app.paused = false;
  }

  isVisible() {
    return !this.panel.classList.contains('hidden');
  }

  toggle() {
    if (this.isVisible()) this.hide(); else this.show();
  }

  _load() {
    try {
      const raw = localStorage.getItem('solara-bay-settings-v1');
      if (raw) {
        const parsed = JSON.parse(raw);
        this.settings = { ...this.settings, ...parsed };
        // Sync UI
        this.ui.sliderPixelRatio.value = this.settings.pixelRatio;
        this.ui.settingPixelRatio.textContent = `${this.settings.pixelRatio}%`;
        this.ui.toggleShadows.checked = this.settings.shadows;
        this.ui.selectPostProcessing.value = this.settings.postProcessing;
        this.ui.sliderVolumeMaster.value = this.settings.volumeMaster;
        this.ui.settingVolumeMaster.textContent = `${this.settings.volumeMaster}%`;
        this.ui.sliderVolumeSfx.value = this.settings.volumeSfx;
        this.ui.settingVolumeSfx.textContent = `${this.settings.volumeSfx}%`;
        this.ui.toggleSubtitles.checked = this.settings.subtitles;
        this.ui.toggleHighContrast.checked = this.settings.highContrast;
        this.ui.toggleReducedMotion.checked = this.settings.reducedMotion;
        this.ui.sliderUiScale.value = this.settings.uiScale;
        this.ui.settingUiScale.textContent = `${this.settings.uiScale}%`;
      }
    } catch (e) {
      console.warn('Failed to load settings:', e);
    }
  }

  save() {
    try {
      localStorage.setItem('solara-bay-settings-v1', JSON.stringify(this.settings));
    } catch (e) {
      console.warn('Failed to save settings:', e);
    }
  }
}
