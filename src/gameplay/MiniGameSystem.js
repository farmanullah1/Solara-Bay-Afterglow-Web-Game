import { audio } from '../audio/AudioSystem.js';
import { eventBus } from '../app/EventBus.js';

export const MINIGAME_DEFS = Object.freeze({
  arcade: {
    id: 'arcade',
    title: 'STAR VIPER 1985',
    subtitle: 'A/D or Arrows to Steer · Space to Fire · Survive Neon Drones',
    cost: 25,
    baseReward: 350,
  },
  'shooting-range': {
    id: 'shooting-range',
    title: 'BOARDWALK ARMORY RANGE',
    subtitle: 'Click Neon Targets & Bullseyes Before 25s Timer Runs Out',
    cost: 50,
    baseReward: 450,
  },
  'rc-course': {
    id: 'rc-course',
    title: 'PALM MALL RC CIRCUIT',
    subtitle: 'W/A/S/D or Arrows to Drive · Hit All 8 Atrium Gates Fast',
    cost: 40,
    baseReward: 500,
  },
});

export class MiniGameSystem {
  constructor(app = null) {
    this.app = app;
    this.activeGame = null;
    this.records = {
      arcadeHighScore: 0,
      rangeBestScore: 0,
      rcBestTime: null,
      plays: 0,
    };

    this._overlayEl = null;
    this._canvas = null;
    this._ctx = null;
    this._titleEl = null;
    this._subEl = null;
    this._scoreEl = null;
    this._timerEl = null;
    this._closeBtn = null;

    this._raf = null;
    this._lastTs = 0;
    this._keys = new Set();
    this._state = null;

    this._onKeyDown = this._onKeyDown.bind(this);
    this._onKeyUp = this._onKeyUp.bind(this);
    this._onCanvasClick = this._onCanvasClick.bind(this);
    this._loop = this._loop.bind(this);
  }

  isActive() {
    return this.activeGame !== null;
  }

  getRecords() {
    return { ...this.records };
  }

  _ensureDom() {
    if (typeof document === 'undefined' || this._overlayEl) return;
    const overlay = document.createElement('div');
    overlay.id = 'minigame-overlay';
    overlay.className = 'minigame-overlay hidden trapper-card';
    overlay.setAttribute('role', 'dialog');
    overlay.setAttribute('aria-modal', 'true');
    overlay.innerHTML = `
      <div class="minigame-header">
        <div>
          <div class="kicker">1985 PALM MIRAGE · INTERACTIVE</div>
          <h2 id="minigame-title">MINIGAME</h2>
          <p id="minigame-sub" class="minigame-sub"></p>
        </div>
        <div class="minigame-hud-stats">
          <span id="minigame-score" class="minigame-pill">SCORE 0</span>
          <span id="minigame-timer" class="minigame-pill">00.0s</span>
          <button id="minigame-close" type="button" class="btn-secondary">EXIT (ESC)</button>
        </div>
      </div>
      <div class="minigame-stage">
        <canvas id="minigame-canvas" width="640" height="380"></canvas>
      </div>
    `;
    document.body.appendChild(overlay);
    this._overlayEl = overlay;
    this._canvas = overlay.querySelector('#minigame-canvas');
    this._ctx = this._canvas ? this._canvas.getContext('2d') : null;
    this._titleEl = overlay.querySelector('#minigame-title');
    this._subEl = overlay.querySelector('#minigame-sub');
    this._scoreEl = overlay.querySelector('#minigame-score');
    this._timerEl = overlay.querySelector('#minigame-timer');
    this._closeBtn = overlay.querySelector('#minigame-close');
    if (this._closeBtn) {
      this._closeBtn.addEventListener('click', () => this.stop(false));
    }
    if (this._canvas) {
      this._canvas.addEventListener('mousedown', this._onCanvasClick);
    }
  }

  start(gameId) {
    const def = MINIGAME_DEFS[gameId];
    if (!def) return false;
    if (this.activeGame) this.stop(false);

    if (this.app?.economy && def.cost > 0) {
      if (!this.app.economy.spendCash(def.cost, `minigame:${gameId}`)) {
        this.app.hud?.toast?.(`NEED $${def.cost} TO PLAY ${def.title}`);
        return false;
      }
      if (this.app.playerState) {
        this.app.playerState.cash = this.app.economy.getCash();
      }
    }

    this.activeGame = gameId;
    this.records.plays += 1;
    this._keys.clear();
    this._initGameState(gameId);

    if (typeof document !== 'undefined') {
      this._ensureDom();
      if (document.pointerLockElement && typeof document.exitPointerLock === 'function') {
        try { document.exitPointerLock(); } catch {}
      }
      if (this._titleEl) this._titleEl.textContent = def.title;
      if (this._subEl) this._subEl.textContent = def.subtitle;
      if (this._overlayEl) this._overlayEl.classList.remove('hidden');
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
      }
      this._lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._loop(this._lastTs);
    }

    if (this.app) {
      this.app.paused = true;
    }
    audio.playBeep(740, 'triangle', 0.12);
    eventBus.emit('minigame:started', { gameId });
    return true;
  }

  _initGameState(gameId) {
    if (gameId === 'arcade') {
      const enemies = [];
      for (let r = 0; r < 3; r++) {
        for (let c = 0; c < 8; c++) {
          enemies.push({ x: 90 + c * 62, y: 55 + r * 38, alive: true, row: r });
        }
      }
      this._state = {
        score: 0,
        lives: 3,
        wave: 1,
        timeLeft: 45,
        playerX: 320,
        fireCooldown: 0,
        bullets: [],
        enemyBullets: [],
        enemies,
        enemyDir: 1,
        enemyShootTimer: 1.0,
      };
    } else if (gameId === 'shooting-range') {
      this._state = {
        score: 0,
        hits: 0,
        shots: 0,
        timeLeft: 25,
        targets: [
          { x: 140, y: 150, vx: 95, r: 26, gold: false, hitFlash: 0 },
          { x: 340, y: 210, vx: -130, r: 22, gold: true, hitFlash: 0 },
          { x: 500, y: 130, vx: 115, r: 26, gold: false, hitFlash: 0 },
        ],
      };
    } else if (gameId === 'rc-course') {
      const gates = [
        { x: 180, y: 80 },
        { x: 470, y: 80 },
        { x: 550, y: 190 },
        { x: 470, y: 300 },
        { x: 320, y: 250 },
        { x: 160, y: 300 },
        { x: 85, y: 190 },
        { x: 180, y: 130 },
      ];
      this._state = {
        score: 0,
        elapsed: 0,
        timeLeft: 35,
        carX: 110,
        carY: 110,
        carAngle: 0,
        carSpeed: 0,
        gateIndex: 0,
        gates,
      };
    }
  }

  _onKeyDown(e) {
    if (!this.activeGame) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      this.stop(false);
      return;
    }
    this._keys.add(e.code);
    if (['ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight', 'Space'].includes(e.code)) {
      e.preventDefault();
    }
  }

  _onKeyUp(e) {
    this._keys.delete(e.code);
  }

  _onCanvasClick(e) {
    if (this.activeGame !== 'shooting-range' || !this._canvas || !this._state) return;
    const rect = this._canvas.getBoundingClientRect();
    const scaleX = this._canvas.width / Math.max(1, rect.width);
    const scaleY = this._canvas.height / Math.max(1, rect.height);
    const mx = (e.clientX - rect.left) * scaleX;
    const my = (e.clientY - rect.top) * scaleY;

    this._state.shots += 1;
    let hit = false;
    for (const t of this._state.targets) {
      const dist = Math.hypot(mx - t.x, my - t.y);
      if (dist <= t.r + 4) {
        const bullseye = dist <= t.r * 0.42;
        const pts = (t.gold ? 200 : 100) + (bullseye ? 100 : 0);
        this._state.score += pts;
        this._state.hits += 1;
        t.hitFlash = 0.25;
        t.x = 70 + Math.random() * 500;
        t.y = 75 + Math.random() * 230;
        t.vx = (Math.random() < 0.5 ? -1 : 1) * (95 + Math.random() * 110);
        hit = true;
        audio.playBeep(bullseye ? 980 : 720, 'triangle', 0.08);
        break;
      }
    }
    if (!hit) {
      audio.playBeep(180, 'sawtooth', 0.05);
    }
  }

  step(dt) {
    if (!this.activeGame || !this._state) return null;
    const safeDt = Math.min(0.05, Math.max(0.001, dt || 0.016));
    const st = this._state;

    if (this.activeGame === 'arcade') {
      st.timeLeft = Math.max(0, st.timeLeft - safeDt);
      const left = this._keys.has('ArrowLeft') || this._keys.has('KeyA');
      const right = this._keys.has('ArrowRight') || this._keys.has('KeyD');
      if (left) st.playerX = Math.max(36, st.playerX - 280 * safeDt);
      if (right) st.playerX = Math.min(604, st.playerX + 280 * safeDt);

      st.fireCooldown = Math.max(0, st.fireCooldown - safeDt);
      if ((this._keys.has('Space') || this._keys.has('ArrowUp') || this._keys.has('KeyW')) && st.fireCooldown <= 0) {
        st.bullets.push({ x: st.playerX, y: 332 });
        st.fireCooldown = 0.22;
        audio.playBeep(820, 'square', 0.04);
      }

      for (const b of st.bullets) b.y -= 420 * safeDt;
      st.bullets = st.bullets.filter((b) => b.y > -10);

      let edgeHit = false;
      for (const en of st.enemies) {
        if (!en.alive) continue;
        en.x += st.enemyDir * (48 + st.wave * 14) * safeDt;
        if (en.x < 40 || en.x > 600) edgeHit = true;
      }
      if (edgeHit) {
        st.enemyDir *= -1;
        for (const en of st.enemies) en.y += 14;
      }

      for (const b of st.bullets) {
        for (const en of st.enemies) {
          if (!en.alive) continue;
          if (Math.hypot(b.x - en.x, b.y - en.y) < 20) {
            en.alive = false;
            b.y = -99;
            st.score += (3 - en.row) * 50 + 50;
            audio.playBeep(520, 'triangle', 0.05);
            break;
          }
        }
      }

      st.enemyShootTimer -= safeDt;
      const aliveEnemies = st.enemies.filter((e) => e.alive);
      if (aliveEnemies.length === 0) {
        st.wave += 1;
        st.score += 300;
        for (let r = 0; r < 3; r++) {
          for (let c = 0; c < 8; c++) {
            st.enemies.push({ x: 90 + c * 62, y: 55 + r * 38, alive: true, row: r });
          }
        }
      } else if (st.enemyShootTimer <= 0) {
        st.enemyShootTimer = Math.max(0.4, 1.05 - st.wave * 0.12);
        const shooter = aliveEnemies[Math.floor(Math.random() * aliveEnemies.length)];
        st.enemyBullets.push({ x: shooter.x, y: shooter.y + 12 });
      }

      for (const eb of st.enemyBullets) {
        eb.y += 230 * safeDt;
        if (Math.hypot(eb.x - st.playerX, eb.y - 344) < 18) {
          eb.y = 999;
          st.lives -= 1;
          audio.playBeep(140, 'sawtooth', 0.12);
        }
      }
      st.enemyBullets = st.enemyBullets.filter((b) => b.y < 395);

      if (st.lives <= 0 || st.timeLeft <= 0) {
        return this.stop(true);
      }
    } else if (this.activeGame === 'shooting-range') {
      st.timeLeft = Math.max(0, st.timeLeft - safeDt);
      for (const t of st.targets) {
        t.x += t.vx * safeDt;
        if (t.x < 50 || t.x > 590) t.vx *= -1;
        if (t.hitFlash > 0) t.hitFlash = Math.max(0, t.hitFlash - safeDt);
      }
      if (st.timeLeft <= 0) {
        return this.stop(true);
      }
    } else if (this.activeGame === 'rc-course') {
      st.elapsed += safeDt;
      st.timeLeft = Math.max(0, st.timeLeft - safeDt);
      const accel = this._keys.has('KeyW') || this._keys.has('ArrowUp') ? 1 : (this._keys.has('KeyS') || this._keys.has('ArrowDown') ? -0.6 : 0);
      const steer = (this._keys.has('KeyD') || this._keys.has('ArrowRight') ? 1 : 0) - (this._keys.has('KeyA') || this._keys.has('ArrowLeft') ? 1 : 0);

      st.carSpeed = Math.max(-110, Math.min(240, st.carSpeed + accel * 290 * safeDt));
      if (accel === 0) st.carSpeed *= Math.pow(0.25, safeDt);
      st.carAngle += steer * 3.4 * (0.4 + Math.min(1, Math.abs(st.carSpeed) / 140)) * safeDt;
      st.carX = Math.max(24, Math.min(616, st.carX + Math.cos(st.carAngle) * st.carSpeed * safeDt));
      st.carY = Math.max(24, Math.min(356, st.carY + Math.sin(st.carAngle) * st.carSpeed * safeDt));

      const gate = st.gates[st.gateIndex];
      if (gate && Math.hypot(st.carX - gate.x, st.carY - gate.y) < 28) {
        st.gateIndex += 1;
        st.score += 150;
        audio.playBeep(680 + st.gateIndex * 55, 'triangle', 0.08);
        if (st.gateIndex >= st.gates.length) {
          st.score += Math.round(st.timeLeft * 25);
          return this.stop(true);
        }
      }
      if (st.timeLeft <= 0) {
        return this.stop(st.gateIndex > 0);
      }
    }
    return null;
  }

  _draw() {
    if (!this._ctx || !this._state) return;
    const ctx = this._ctx;
    const st = this._state;
    ctx.fillStyle = '#0e071a';
    ctx.fillRect(0, 0, 640, 380);

    // 1985 retro perspective grid
    ctx.strokeStyle = 'rgba(0, 240, 255, 0.14)';
    ctx.lineWidth = 1;
    for (let x = 0; x <= 640; x += 40) {
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, 380);
      ctx.stroke();
    }
    for (let y = 0; y <= 380; y += 40) {
      ctx.beginPath();
      ctx.moveTo(0, y);
      ctx.lineTo(640, y);
      ctx.stroke();
    }

    if (this.activeGame === 'arcade') {
      // Player Star Viper
      ctx.fillStyle = '#00f0ff';
      ctx.beginPath();
      ctx.moveTo(st.playerX, 330);
      ctx.lineTo(st.playerX - 16, 356);
      ctx.lineTo(st.playerX + 16, 356);
      ctx.closePath();
      ctx.fill();

      // Lasers
      ctx.fillStyle = '#ff3fa4';
      for (const b of st.bullets) ctx.fillRect(b.x - 2, b.y - 8, 4, 14);
      ctx.fillStyle = '#ffb347';
      for (const eb of st.enemyBullets) ctx.fillRect(eb.x - 3, eb.y - 5, 6, 10);

      // Enemies
      for (const en of st.enemies) {
        if (!en.alive) continue;
        ctx.fillStyle = en.row === 0 ? '#ff3fa4' : (en.row === 1 ? '#ffb347' : '#5eead4');
        ctx.fillRect(en.x - 14, en.y - 10, 28, 18);
      }

      if (this._scoreEl) this._scoreEl.textContent = `SCORE ${st.score} · LIVES ${st.lives}`;
      if (this._timerEl) this._timerEl.textContent = `${st.timeLeft.toFixed(1)}s`;
    } else if (this.activeGame === 'shooting-range') {
      for (const t of st.targets) {
        ctx.fillStyle = t.hitFlash > 0 ? '#ffffff' : (t.gold ? '#ffb347' : '#ff3fa4');
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0e071a';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.56, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#00f0ff';
        ctx.beginPath();
        ctx.arc(t.x, t.y, t.r * 0.28, 0, Math.PI * 2);
        ctx.fill();
      }
      if (this._scoreEl) this._scoreEl.textContent = `SCORE ${st.score} · HITS ${st.hits}`;
      if (this._timerEl) this._timerEl.textContent = `${st.timeLeft.toFixed(1)}s`;
    } else if (this.activeGame === 'rc-course') {
      // Atrium cones & track outline
      ctx.strokeStyle = 'rgba(255, 63, 164, 0.35)';
      ctx.lineWidth = 4;
      ctx.strokeRect(54, 48, 532, 284);

      st.gates.forEach((g, idx) => {
        const isNext = idx === st.gateIndex;
        const done = idx < st.gateIndex;
        ctx.strokeStyle = done ? '#4ade80' : (isNext ? '#00f0ff' : 'rgba(255,255,255,0.22)');
        ctx.lineWidth = isNext ? 4 : 2;
        ctx.beginPath();
        ctx.arc(g.x, g.y, isNext ? 22 : 16, 0, Math.PI * 2);
        ctx.stroke();
      });

      // RC Car
      ctx.save();
      ctx.translate(st.carX, st.carY);
      ctx.rotate(st.carAngle);
      ctx.fillStyle = '#ff3fa4';
      ctx.fillRect(-14, -8, 28, 16);
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(4, -6, 8, 12);
      ctx.restore();

      if (this._scoreEl) this._scoreEl.textContent = `GATES ${st.gateIndex}/${st.gates.length}`;
      if (this._timerEl) this._timerEl.textContent = `${st.timeLeft.toFixed(1)}s`;
    }
  }

  _loop(ts) {
    if (!this.activeGame) return;
    const dt = (ts - this._lastTs) / 1000;
    this._lastTs = ts;
    const finished = this.step(dt);
    if (finished) return;
    this._draw();
    if (typeof window !== 'undefined' && typeof window.requestAnimationFrame === 'function') {
      this._raf = window.requestAnimationFrame(this._loop);
    }
  }

  stop(awardPayout = false) {
    if (!this.activeGame) return null;
    const gameId = this.activeGame;
    const st = this._state || {};
    const def = MINIGAME_DEFS[gameId];
    let payout = 0;

    if (awardPayout && def) {
      if (gameId === 'arcade') {
        if (st.score > this.records.arcadeHighScore) this.records.arcadeHighScore = st.score;
        payout = Math.min(1800, Math.round((st.score || 0) * 0.45));
      } else if (gameId === 'shooting-range') {
        if (st.score > this.records.rangeBestScore) this.records.rangeBestScore = st.score;
        payout = Math.min(1600, Math.round((st.score || 0) * 0.55));
      } else if (gameId === 'rc-course') {
        const completed = st.gateIndex >= (st.gates?.length || 8);
        if (completed) {
          const t = Number((st.elapsed || 0).toFixed(2));
          if (this.records.rcBestTime === null || t < this.records.rcBestTime) {
            this.records.rcBestTime = t;
          }
          payout = def.baseReward + Math.round((st.timeLeft || 0) * 20);
        } else {
          payout = (st.gateIndex || 0) * 35;
        }
      }
      if (payout > 0 && this.app?.economy) {
        this.app.economy.addCash(payout, `minigame:${gameId}`);
        if (this.app.playerState) {
          this.app.playerState.cash = this.app.economy.getCash();
        }
      }
    }

    if (this._raf && typeof window !== 'undefined' && typeof window.cancelAnimationFrame === 'function') {
      window.cancelAnimationFrame(this._raf);
      this._raf = null;
    }
    if (typeof window !== 'undefined') {
      window.removeEventListener('keydown', this._onKeyDown);
      window.removeEventListener('keyup', this._onKeyUp);
    }
    if (this._overlayEl) {
      this._overlayEl.classList.add('hidden');
    }
    this.activeGame = null;
    this._state = null;
    if (this.app) {
      this.app.paused = false;
    }
    if (awardPayout && payout > 0) {
      this.app?.hud?.toast?.(`${def.title} · WON $${payout}`);
    } else {
      this.app?.hud?.toast?.(`${def?.title || 'MINIGAME'} EXITED`);
    }
    const result = { gameId, score: st.score || 0, payout, records: this.getRecords() };
    eventBus.emit('minigame:completed', result);
    return result;
  }

  toSaveData() {
    return {
      miniGameRecords: { ...this.records },
    };
  }

  fromSaveData(data) {
    if (!data || !data.miniGameRecords || typeof data.miniGameRecords !== 'object') return;
    const r = data.miniGameRecords;
    this.records = {
      arcadeHighScore: Number.isFinite(r.arcadeHighScore) ? Math.max(0, Math.round(r.arcadeHighScore)) : 0,
      rangeBestScore: Number.isFinite(r.rangeBestScore) ? Math.max(0, Math.round(r.rangeBestScore)) : 0,
      rcBestTime: Number.isFinite(r.rcBestTime) ? Math.max(0, Number(r.rcBestTime)) : null,
      plays: Number.isFinite(r.plays) ? Math.max(0, Math.round(r.plays)) : 0,
    };
  }
}
