export class DialogueSystem {
  constructor(ui) {
    this.ui = ui;
    this.box = ui.dialogueBox;
    this.speakerEl = ui.dialogueSpeaker;
    this.textEl = ui.dialogueText;
    this.continueEl = ui.dialogueContinue;

    this.queue = [];
    this.currentLine = null;
    this.active = false;
    this.typewriterTimer = 0;
    this.typewriterIndex = 0;
    this.typewriterSpeed = 0.03; // seconds per char
    this.fullText = '';

    // Bindings
    this._onKeyDown = this._onKeyDown.bind(this);
  }

  install() {
    window.addEventListener('keydown', this._onKeyDown);
  }

  uninstall() {
    window.removeEventListener('keydown', this._onKeyDown);
  }

  _onKeyDown(e) {
    if (!this.active) return;
    if (e.code === 'Space' || e.code === 'Enter') {
      e.preventDefault();
      this.advance();
    }
  }

  // Queue a dialogue line or batch of lines
  say(speaker, text, duration = null) {
    this.queue.push({ speaker, text, duration });
    if (!this.active) this._startNext();
  }

  // Queue multiple lines in sequence
  sayBatch(lines) {
    for (const line of lines) this.queue.push(line);
    if (!this.active) this._startNext();
  }

  _startNext() {
    if (this.queue.length === 0) {
      this.hide();
      return;
    }
    this.currentLine = this.queue.shift();
    this.active = true;
    this.typewriterIndex = 0;
    this.fullText = this.currentLine.text;
    this.typewriterTimer = 0;

    this.box.classList.remove('hidden');
    this.speakerEl.textContent = this.currentLine.speaker;
    this.textEl.textContent = '';
    this.continueEl.classList.add('hidden');
  }

  advance() {
    if (!this.active || !this.currentLine) return;

    // If still typewriting, finish immediately
    if (this.typewriterIndex < this.fullText.length) {
      this.typewriterIndex = this.fullText.length;
      this.textEl.textContent = this.fullText;
      this._showContinue();
      return;
    }

    // Move to next line
    this._startNext();
  }

  _showContinue() {
    this.continueEl.classList.remove('hidden');
  }

  update(dt) {
    if (!this.active || !this.currentLine) return;

    this.typewriterTimer += dt;
    while (this.typewriterTimer >= this.typewriterSpeed && this.typewriterIndex < this.fullText.length) {
      this.typewriterTimer -= this.typewriterSpeed;
      this.typewriterIndex++;
      this.textEl.textContent = this.fullText.slice(0, this.typewriterIndex);
    }

    if (this.typewriterIndex >= this.fullText.length) {
      this._showContinue();
    }
  }

  hide() {
    this.active = false;
    this.currentLine = null;
    this.queue = [];
    this.box.classList.add('hidden');
    this.textEl.textContent = '';
    this.continueEl.classList.add('hidden');
  }

  isActive() { return this.active; }
}
