import { audio } from '../audio/AudioSystem.js';
import { eventBus } from '../app/EventBus.ts';
import { BlackjackEngine, BLACKJACK_PHASES, BLACKJACK_STAKES } from './BlackjackEngine.js';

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
  blackjack: {
    id: 'blackjack',
    title: 'NEON BLACKJACK 1985',
    subtitle: 'Club Afterglow · Dealer stands on 17 · Blackjack pays 3:2',
    cost: 0,
    baseReward: 450,
  },
  'dice-85': {
    id: 'dice-85',
    title: 'MIRAGE DICE 85',
    subtitle: 'Pick Under 7 (2×), Lucky 7 (5×), or Over 7 (2×) · Roll Twin Dice',
    cost: 0,
    baseReward: 500,
  },
  'ring-toss-85': {
    id: 'ring-toss-85',
    title: 'RING TOSS 85 · PIER BOOTH',
    subtitle: 'Time Your Ring Toss Onto Neon Bottles · Gold Center = 3× Tickets',
    cost: 20,
    baseReward: 250,
  },
  'claw-catch-85': {
    id: 'claw-catch-85',
    title: 'CLAW CATCH 85 · ARCADE BOOTH',
    subtitle: 'Move the Gantry & Drop the Claw · Grab Neon Plushies for Tickets',
    cost: 15,
    baseReward: 200,
  },
});

export const CARNIVAL_PRIZES = Object.freeze([
  { id: 'prize.cash-600', label: '$600 Cash Bundle', costTickets: 120, kind: 'cash', amount: 600 },
  { id: 'prize.gold-foil', label: 'Gold Foil Paint Voucher', costTickets: 260, kind: 'paint', value: 'gold-foil' },
  { id: 'prize.free-tune', label: 'Free Mod Bay Tune Voucher', costTickets: 180, kind: 'tune', value: 'stage-voucher' },
]);

export function shouldPauseForMiniGame(state) {
  return Boolean(state && state.activeGame !== null && state.activeGame !== undefined);
}

export class MiniGameSystem {
  constructor(app = null) {
    this.app = app;
    this.activeGame = null;
    this._priorPaused = false;
    this._audioDucked = false;
    this.records = {
      arcadeHighScore: 0,
      rangeBestScore: 0,
      rcBestTime: null,
      blackjackProfit: 0,
      diceProfit: 0,
      tickets: 0,
      unlockedPrizes: [],
      clawGrabs: 0,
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
    this._bjControlsEl = null;
    this._dealerTimer = null;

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
        <canvas id="minigame-canvas" width="640" height="380" aria-label="Interactive mini-game canvas"></canvas>
      </div>
      <div id="minigame-bj-controls" class="minigame-bj-controls hidden" role="group" aria-label="Blackjack actions"></div>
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
    this._bjControlsEl = overlay.querySelector('#minigame-bj-controls');
    if (this._closeBtn) {
      this._closeBtn.addEventListener('click', () => this.stop(false));
    }
    if (this._canvas) {
      this._canvas.addEventListener('mousedown', this._onCanvasClick);
    }
  }

  _clearDealerTimer() {
    if (this._dealerTimer && typeof window !== 'undefined' && typeof window.clearTimeout === 'function') {
      window.clearTimeout(this._dealerTimer);
    }
    this._dealerTimer = null;
  }

  _syncBlackjackControls() {
    const host = this._bjControlsEl;
    if (!host) return;
    if (this.activeGame === 'dice-85' && this._state) {
      this._syncDiceControls();
      return;
    }
    if (this.activeGame === 'ring-toss-85' && this._state) {
      this._syncRingTossControls();
      return;
    }
    if (this.activeGame === 'claw-catch-85' && this._state) {
      this._syncClawControls();
      return;
    }
    if (this.activeGame !== 'blackjack' || !this._state?.engine) {
      host.classList.add('hidden');
      host.innerHTML = '';
      return;
    }
    const eng = this._state.engine;
    const snap = eng.getSnapshot();
    const cash = this.app?.economy ? this.app.economy.getCash() : 9999;
    host.classList.remove('hidden');
    host.innerHTML = '';

    const makeBtn = (label, primary, disabled, onClick, extraClass = '', pressed = null) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = `${primary ? 'btn-primary' : 'btn-secondary'}${extraClass ? ` ${extraClass}` : ''}`;
      btn.textContent = label;
      btn.disabled = Boolean(disabled);
      if (pressed !== null) {
        btn.setAttribute('aria-pressed', pressed ? 'true' : 'false');
        btn.dataset.active = pressed ? 'true' : 'false';
      }
      btn.addEventListener('click', onClick);
      host.appendChild(btn);
    };

    if (snap.phase === BLACKJACK_PHASES.BETTING || snap.phase === BLACKJACK_PHASES.ROUND_RESULT) {
      for (const stake of BLACKJACK_STAKES) {
        const selected = snap.stake === stake;
        makeBtn(`$${stake}`, selected, cash < stake, () => {
          eng.setStake(stake);
          this._syncBlackjackControls();
        }, 'minigame-bj-stake', selected);
      }
      const dealLabel = snap.phase === BLACKJACK_PHASES.ROUND_RESULT ? 'Play Again' : 'Deal';
      makeBtn(dealLabel, true, cash < snap.stake, () => {
        if (this.app?.economy) {
          if (!this.app.economy.spendCash(snap.stake, 'blackjack:bet')) {
            this.app.hud?.toast?.(`NEED $${snap.stake} TO DEAL`);
            return;
          }
          if (this.app.playerState) this.app.playerState.cash = this.app.economy.getCash();
        }
        eng.deal();
        audio.playBeep(640, 'triangle', 0.08);
        this._handleBlackjackPostAction();
      });
      makeBtn('Exit', false, false, () => this.stop(false));
    } else if (snap.phase === BLACKJACK_PHASES.PLAYER_TURN) {
      makeBtn('Hit', true, false, () => {
        eng.hit();
        audio.playBeep(720, 'triangle', 0.06);
        this._handleBlackjackPostAction();
      });
      makeBtn('Stand', false, false, () => {
        eng.stand();
        this._handleBlackjackPostAction();
      });
      makeBtn('Double', false, !snap.canDouble || cash < snap.stake, () => {
        if (this.app?.economy) {
          if (!this.app.economy.spendCash(snap.stake, 'blackjack:double')) return;
          if (this.app.playerState) this.app.playerState.cash = this.app.economy.getCash();
        }
        eng.doubleDown();
        audio.playBeep(520, 'triangle', 0.09);
        this._handleBlackjackPostAction();
      });
    } else if (snap.phase === BLACKJACK_PHASES.DEALER_TURN) {
      const waitLabel = document.createElement('span');
      waitLabel.className = 'minigame-bj-wait';
      waitLabel.textContent = 'Dealer drawing...';
      host.appendChild(waitLabel);
    }
  }

  _handleBlackjackPostAction() {
    if (this.activeGame !== 'blackjack' || !this._state?.engine) return;
    const eng = this._state.engine;
    const snap = eng.getSnapshot();
    this._syncBlackjackControls();

    if (snap.phase === BLACKJACK_PHASES.DEALER_TURN) {
      this._clearDealerTimer();
      if (typeof window !== 'undefined' && typeof window.setTimeout === 'function') {
        this._dealerTimer = window.setTimeout(() => {
          this._dealerTimer = null;
          if (this.activeGame !== 'blackjack' || !this._state?.engine) return;
          eng.stepDealer();
          audio.playBeep(580, 'triangle', 0.06);
          this._handleBlackjackPostAction();
        }, 550);
      }
      return;
    }

    if (snap.phase === BLACKJACK_PHASES.ROUND_RESULT && snap.result) {
      this._clearDealerTimer();
      if (snap.result.payout > 0 && this.app?.economy) {
        this.app.economy.addCash(snap.result.payout, 'blackjack:payout');
        if (this.app.playerState) this.app.playerState.cash = this.app.economy.getCash();
      }
      this.records.blackjackProfit = Number(this.records.blackjackProfit || 0) + snap.result.net;
      this._state.score = this.records.blackjackProfit;
      if (snap.result.net > 0) audio.playBeep(880, 'triangle', 0.14);
      else if (snap.result.net < 0) audio.playBeep(240, 'sawtooth', 0.12);
      this._syncBlackjackControls();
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
      this._syncBlackjackControls();
      if (typeof window !== 'undefined') {
        window.addEventListener('keydown', this._onKeyDown);
        window.addEventListener('keyup', this._onKeyUp);
      }
      this._lastTs = typeof performance !== 'undefined' ? performance.now() : Date.now();
      this._loop(this._lastTs);
    }

    this._priorPaused = Boolean(this.app?.paused);
    if (this.app) {
      this.app.paused = true;
      if (this.app.audioManager && typeof this.app.audioManager.duck === 'function') {
        this.app.audioManager.duck('worldSfx', 0.2, 0.2);
        this.app.audioManager.duck('vehicle', 0.2, 0.2);
        this.app.audioManager.duck('radio', 0.2, 0.2);
        this._audioDucked = true;
      }
      eventBus.emit('game:paused', { paused: true, reason: 'minigame' });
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
    } else if (gameId === 'blackjack') {
      this._state = {
        score: this.records.blackjackProfit || 0,
        engine: new BlackjackEngine(50),
      };
    } else if (gameId === 'dice-85') {
      this._state = {
        score: this.records.diceProfit || 0,
        stake: 50,
        dieA: 3,
        dieB: 4,
        lastPick: null,
        lastNet: 0,
        lastMsg: 'Choose a stake and call Under 7, Lucky 7, or Over 7',
      };
    } else if (gameId === 'ring-toss-85') {
      this._state = {
        score: this.records.tickets || 0,
        ringsLeft: 5,
        streak: 0,
        aimPhase: 0,
        power: 0.65,
        lastRingX: 320,
        lastRingY: 185,
        lastResult: 'Align aim and toss at the glowing gold bottle!',
      };
    } else if (gameId === 'claw-catch-85') {
      this._state = {
        score: this.records.tickets || 0,
        clawX: 320,
        clawDir: 1,
        triesLeft: 3,
        lastMsg: 'Press Drop Claw when aligned with a glowing plushie!',
        prizes: [
          { x: 160, label: 'FLAMINGO', tickets: 45, rarity: 'common', color: '#ff3fa4' },
          { x: 320, label: 'GOLD SHARK', tickets: 120, rarity: 'rare', color: '#fde047' },
          { x: 480, label: 'TURBO PALM', tickets: 65, rarity: 'uncommon', color: '#34d399' },
        ],
      };
    }
  }

  _syncDiceControls() {
    const host = this._bjControlsEl;
    if (!host || this.activeGame !== 'dice-85' || !this._state) return;
    const st = this._state;
    const cash = this.app?.economy ? this.app.economy.getCash() : 9999;
    host.classList.remove('hidden');
    host.innerHTML = '';
    const makeBtn = (label, primary, disabled, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = primary ? 'btn-primary' : 'btn-secondary';
      btn.textContent = label;
      btn.disabled = Boolean(disabled);
      btn.addEventListener('click', onClick);
      host.appendChild(btn);
    };
    for (const amt of [25, 50, 100, 250]) {
      makeBtn(`$${amt}`, st.stake === amt, cash < amt, () => {
        st.stake = amt;
        this._syncDiceControls();
      });
    }
    const callBet = (pick, label) => {
      makeBtn(label, true, cash < st.stake, () => {
        this.rollDice85(pick, st.stake);
        this._syncDiceControls();
        this._draw();
      });
    };
    callBet('under', 'Under 7 (2×)');
    callBet('seven', 'Lucky 7 (5×)');
    callBet('over', 'Over 7 (2×)');
    makeBtn('Exit', false, false, () => this.stop(false));
  }

  rollDice85(pick = 'over', stake = 50, rng = Math.random) {
    if (this.activeGame !== 'dice-85' || !this._state) return null;
    const cleanStake = Math.max(10, Math.round(Number(stake) || 50));
    const cleanPick = pick === 'under' || pick === 'seven' || pick === 'over' ? pick : 'over';
    if (this.app?.economy && !this.app.economy.spendCash(cleanStake, 'dice-85:bet')) {
      this.app.hud?.toast?.(`NEED $${cleanStake} TO ROLL`);
      return null;
    }
    const dieA = 1 + Math.floor(rng() * 6);
    const dieB = 1 + Math.floor(rng() * 6);
    const sum = dieA + dieB;
    let won = false;
    let mult = 0;
    if (cleanPick === 'under' && sum < 7) { won = true; mult = 2; }
    else if (cleanPick === 'over' && sum > 7) { won = true; mult = 2; }
    else if (cleanPick === 'seven' && sum === 7) { won = true; mult = 5; }
    const payout = won ? cleanStake * mult : 0;
    const net = payout - cleanStake;
    if (payout > 0 && this.app?.economy) {
      this.app.economy.addCash(payout, 'dice-85:payout');
    }
    if (this.app?.playerState && this.app?.economy) {
      this.app.playerState.cash = this.app.economy.getCash();
    }
    this.records.diceProfit = Number(this.records.diceProfit || 0) + net;
    this._state.dieA = dieA;
    this._state.dieB = dieB;
    this._state.lastPick = cleanPick;
    this._state.lastNet = net;
    this._state.score = this.records.diceProfit;
    this._state.lastMsg = won
      ? `ROLLED ${sum} · WIN +$${net} (${mult}×)`
      : `ROLLED ${sum} · HOUSE WINS -$${cleanStake}`;
    audio.playBeep(won ? 880 : 220, won ? 'triangle' : 'sawtooth', 0.12);
    return { dieA, dieB, sum, pick: cleanPick, stake: cleanStake, won, payout, net };
  }

  _syncRingTossControls() {
    const host = this._bjControlsEl;
    if (!host || this.activeGame !== 'ring-toss-85' || !this._state) return;
    const st = this._state;
    host.classList.remove('hidden');
    host.innerHTML = '';
    const makeBtn = (label, primary, disabled, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = primary ? 'btn-primary' : 'btn-secondary';
      btn.textContent = label;
      btn.disabled = Boolean(disabled);
      btn.addEventListener('click', onClick);
      host.appendChild(btn);
    };
    const aimOffset = Math.sin(st.aimPhase || 0) * 0.9;
    makeBtn(st.ringsLeft > 0 ? `Toss Ring (${st.ringsLeft} left)` : 'Out of Rings', true, st.ringsLeft <= 0, () => {
      this.tossRing85(aimOffset, 0.7);
      this._syncRingTossControls();
      this._draw();
    });
    makeBtn('Buy 5 Rings ($20)', false, st.ringsLeft > 0, () => {
      if (this.app?.economy && !this.app.economy.spendCash(20, 'ring-toss:refill')) {
        this.app.hud?.toast?.('NEED $20 FOR 5 RINGS');
        return;
      }
      st.ringsLeft = 5;
      st.lastResult = 'Fresh stack of 5 neon rings!';
      this._syncRingTossControls();
      this._draw();
    });
    for (const prize of CARNIVAL_PRIZES) {
      const owned = Array.isArray(this.records.unlockedPrizes) && this.records.unlockedPrizes.includes(prize.id);
      const canBuy = (this.records.tickets || 0) >= prize.costTickets && (prize.kind === 'cash' || !owned);
      makeBtn(
        owned && prize.kind !== 'cash' ? `${prize.label} (CLAIMED)` : `${prize.label} · ${prize.costTickets}T`,
        false,
        !canBuy,
        () => {
          const res = this.redeemCarnivalPrize(prize.id, this.app?.economy || null);
          if (res.ok) this.app?.hud?.toast?.(`REDEEMED ${prize.label.toUpperCase()}`);
          this._syncRingTossControls();
          this._draw();
        },
      );
    }
    makeBtn('Exit', false, false, () => this.stop(false));
  }

  tossRing85(aimOffset = 0, power = 0.7) {
    if (this.activeGame !== 'ring-toss-85' || !this._state) return null;
    const st = this._state;
    if (st.ringsLeft <= 0) {
      return { ok: false, reason: 'no_rings', ticketsEarned: 0, totalTickets: this.records.tickets || 0 };
    }
    st.ringsLeft -= 1;
    const off = Math.max(-1, Math.min(1, Number(aimOffset) || 0));
    const pwr = Math.max(0, Math.min(1, Number(power) || 0.7));
    const dist = Math.abs(off) + Math.abs(pwr - 0.72) * 0.45;
    let tier = 'miss';
    let baseTickets = 0;
    if (dist <= 0.16) {
      tier = 'gold';
      baseTickets = 60;
    } else if (dist <= 0.42) {
      tier = 'inner';
      baseTickets = 30;
    } else if (dist <= 0.68) {
      tier = 'outer';
      baseTickets = 12;
    }
    if (baseTickets > 0) {
      st.streak = (st.streak || 0) + 1;
    } else {
      st.streak = 0;
    }
    const streakBonus = baseTickets > 0 ? Math.min(3, Math.floor((st.streak - 1) / 2)) * 10 : 0;
    const ticketsEarned = (tier === 'gold' ? baseTickets * 3 : baseTickets) + streakBonus;
    this.records.tickets = Math.max(0, (Number(this.records.tickets) || 0) + ticketsEarned);
    st.score = this.records.tickets;
    st.lastRingX = 320 + off * 185;
    st.lastRingY = 185 + (0.72 - pwr) * 110;
    st.lastResult = tier === 'gold'
      ? `GOLD BOTTLE 3×! +${ticketsEarned} TICKETS`
      : baseTickets > 0
        ? `RINGER (${tier.toUpperCase()})! +${ticketsEarned} TICKETS`
        : 'BOUNCED OFF! TRY AGAIN';
    audio.playBeep(baseTickets > 0 ? (tier === 'gold' ? 980 : 720) : 200, baseTickets > 0 ? 'triangle' : 'sawtooth', 0.11);
    return {
      ok: true,
      tier,
      streak: st.streak,
      ticketsEarned,
      totalTickets: this.records.tickets,
      ringsLeft: st.ringsLeft,
    };
  }

  redeemCarnivalPrize(prizeId, economy = null) {
    const prize = CARNIVAL_PRIZES.find((p) => p.id === prizeId);
    if (!prize) return { ok: false, reason: 'missing' };
    const tickets = Number(this.records.tickets) || 0;
    if (tickets < prize.costTickets) return { ok: false, reason: 'insufficient_tickets' };
    if (!Array.isArray(this.records.unlockedPrizes)) this.records.unlockedPrizes = [];
    if (prize.kind !== 'cash' && this.records.unlockedPrizes.includes(prize.id)) {
      return { ok: false, reason: 'already_claimed' };
    }
    this.records.tickets = tickets - prize.costTickets;
    if (prize.kind === 'cash') {
      economy?.addCash?.(prize.amount, `carnival:${prize.id}`);
      if (this.app?.playerState && economy?.getCash) {
        this.app.playerState.cash = economy.getCash();
      }
    } else {
      this.records.unlockedPrizes.push(prize.id);
    }
    if (this._state && this.activeGame === 'ring-toss-85') {
      this._state.score = this.records.tickets;
    }
    audio.playBeep(920, 'triangle', 0.14);
    return { ok: true, prize, remainingTickets: this.records.tickets };
  }

  _syncClawControls() {
    const host = this._bjControlsEl;
    if (!host || this.activeGame !== 'claw-catch-85' || !this._state) return;
    const st = this._state;
    host.classList.remove('hidden');
    host.innerHTML = '';
    const makeBtn = (label, primary, disabled, onClick) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = primary ? 'btn-primary' : 'btn-secondary';
      btn.textContent = label;
      btn.disabled = Boolean(disabled);
      btn.addEventListener('click', onClick);
      host.appendChild(btn);
    };
    makeBtn(st.triesLeft > 0 ? `Drop Claw (${st.triesLeft} left)` : 'Out of Tries', true, st.triesLeft <= 0, () => {
      this.dropClaw85(st.clawX);
      this._syncClawControls();
      this._draw();
    });
    makeBtn('Buy 3 Tries ($15)', false, st.triesLeft > 0, () => {
      if (this.app?.economy && !this.app.economy.spendCash(15, 'claw:refill')) {
        this.app.hud?.toast?.('NEED $15 FOR 3 TRIES');
        return;
      }
      st.triesLeft = 3;
      st.lastMsg = 'Fresh claw tokens loaded!';
      this._syncClawControls();
      this._draw();
    });
    makeBtn('Exit', false, false, () => this.stop(false));
  }

  dropClaw85(x = null) {
    if (this.activeGame !== 'claw-catch-85' || !this._state) return null;
    const st = this._state;
    if (st.triesLeft <= 0) return { ok: false, reason: 'no_tries', ticketsEarned: 0 };
    st.triesLeft -= 1;
    const dropX = x === null ? st.clawX : Number(x) || 320;
    let grabbed = null;
    for (const p of st.prizes) {
      if (Math.abs(dropX - p.x) <= 34) {
        grabbed = p;
        break;
      }
    }
    const ticketsEarned = grabbed ? grabbed.tickets : 0;
    if (grabbed) {
      this.records.tickets = (Number(this.records.tickets) || 0) + ticketsEarned;
      this.records.clawGrabs = (Number(this.records.clawGrabs) || 0) + 1;
      st.score = this.records.tickets;
      st.lastMsg = `GRABBED ${grabbed.label}! +${ticketsEarned} TICKETS`;
      audio.playBeep(920, 'triangle', 0.14);
    } else {
      st.lastMsg = 'SLIPPED OFF! TRY AGAIN';
      audio.playBeep(200, 'sawtooth', 0.1);
    }
    return { ok: true, grabbed, ticketsEarned, totalTickets: this.records.tickets, triesLeft: st.triesLeft };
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
    } else if (this.activeGame === 'ring-toss-85') {
      st.aimPhase = (st.aimPhase || 0) + safeDt * 2.15;
    } else if (this.activeGame === 'claw-catch-85') {
      st.clawX += st.clawDir * 190 * safeDt;
      if (st.clawX > 540) { st.clawX = 540; st.clawDir = -1; }
      if (st.clawX < 100) { st.clawX = 100; st.clawDir = 1; }
    }
    return null;
  }

  _draw() {
    if (!this._ctx || !this._state) return;
    const ctx = this._ctx;
    const st = this._state;

    if (this.activeGame === 'blackjack' && st.engine) {
      this._drawBlackjack(ctx, st.engine.getSnapshot());
      return;
    }
    if (this.activeGame === 'dice-85') {
      ctx.fillStyle = '#0d2621';
      ctx.fillRect(0, 0, 640, 380);
      ctx.strokeStyle = 'rgba(94, 234, 212, 0.35)';
      ctx.lineWidth = 3;
      ctx.strokeRect(24, 24, 592, 332);
      const drawDie = (x, y, val) => {
        ctx.fillStyle = '#f8f3e6';
        ctx.fillRect(x, y, 92, 92);
        ctx.strokeStyle = '#142033';
        ctx.lineWidth = 3;
        ctx.strokeRect(x, y, 92, 92);
        ctx.fillStyle = '#0f172a';
        ctx.font = '800 44px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.textBaseline = 'middle';
        ctx.fillText(String(val), x + 46, y + 48);
      };
      drawDie(200, 120, st.dieA);
      drawDie(348, 120, st.dieB);
      ctx.fillStyle = '#fde047';
      ctx.font = '700 20px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.lastMsg || 'CALL THE ROLL', 320, 272);
      if (this._scoreEl) {
        const profit = Number(this.records.diceProfit || 0);
        this._scoreEl.textContent = `P/L ${profit >= 0 ? '+' : ''}$${profit}`;
      }
      if (this._timerEl) this._timerEl.textContent = `STAKE $${st.stake}`;
      return;
    }
    if (this.activeGame === 'ring-toss-85') {
      ctx.fillStyle = '#120b24';
      ctx.fillRect(0, 0, 640, 380);
      ctx.strokeStyle = '#ff3fa4';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, 600, 340);

      // Carnival bottles rack (gold center = 3x tickets)
      const bottles = [
        { x: 150, y: 185, color: '#38bdf8', label: '12T' },
        { x: 235, y: 185, color: '#34d399', label: '30T' },
        { x: 320, y: 185, color: '#fde047', label: 'GOLD 3×' },
        { x: 405, y: 185, color: '#34d399', label: '30T' },
        { x: 490, y: 185, color: '#38bdf8', label: '12T' },
      ];
      for (const b of bottles) {
        ctx.fillStyle = b.color;
        ctx.beginPath();
        ctx.arc(b.x, b.y, 20, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#0f172a';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(b.label, b.x, b.y + 38);
      }

      // Oscillating aim reticle
      const aimX = 320 + Math.sin(st.aimPhase || 0) * 165;
      ctx.strokeStyle = '#00f0ff';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.arc(aimX, 185, 28, 0, Math.PI * 2);
      ctx.stroke();

      // Last thrown ring
      ctx.strokeStyle = '#ff3fa4';
      ctx.lineWidth = 4;
      ctx.beginPath();
      ctx.arc(st.lastRingX || 320, st.lastRingY || 185, 24, 0, Math.PI * 2);
      ctx.stroke();

      ctx.fillStyle = '#f8fafc';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.lastResult || 'TOSS THE RING!', 320, 310);

      if (this._scoreEl) this._scoreEl.textContent = `TICKETS ${this.records.tickets || 0}`;
      if (this._timerEl) this._timerEl.textContent = `RINGS ${st.ringsLeft}`;
      return;
    }
    if (this.activeGame === 'claw-catch-85') {
      ctx.fillStyle = '#0c1326';
      ctx.fillRect(0, 0, 640, 380);
      ctx.strokeStyle = '#5eead4';
      ctx.lineWidth = 4;
      ctx.strokeRect(20, 20, 600, 340);

      // Overhead gantry & claw cable
      ctx.strokeStyle = '#94a3b8';
      ctx.lineWidth = 3;
      ctx.beginPath();
      ctx.moveTo(st.clawX, 24);
      ctx.lineTo(st.clawX, 118);
      ctx.stroke();
      ctx.fillStyle = '#00f0ff';
      ctx.fillRect(st.clawX - 18, 114, 36, 10);

      // Plushies on floor
      for (const p of st.prizes) {
        ctx.fillStyle = p.color;
        ctx.beginPath();
        ctx.arc(p.x, 255, 24, 0, Math.PI * 2);
        ctx.fill();
        ctx.fillStyle = '#e2e8f0';
        ctx.font = '700 11px system-ui, sans-serif';
        ctx.textAlign = 'center';
        ctx.fillText(`${p.label} (${p.tickets}T)`, p.x, 296);
      }

      ctx.fillStyle = '#fde047';
      ctx.font = '700 17px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(st.lastMsg || 'DROP THE CLAW!', 320, 336);
      if (this._scoreEl) this._scoreEl.textContent = `TICKETS ${this.records.tickets || 0}`;
      if (this._timerEl) this._timerEl.textContent = `TRIES ${st.triesLeft}`;
      return;
    }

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

  _drawBlackjack(ctx, snap) {
    // Authentic emerald-slate casino felt table with subtle radial vignette
    const grad = ctx.createRadialGradient(320, 175, 40, 320, 190, 360);
    grad.addColorStop(0, '#11503f');
    grad.addColorStop(1, '#0b3b2e');
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, 640, 380);

    // Table brass trim rail
    ctx.strokeStyle = '#d4af37';
    ctx.lineWidth = 4;
    ctx.strokeRect(14, 14, 612, 352);
    ctx.strokeStyle = 'rgba(212, 175, 55, 0.25)';
    ctx.lineWidth = 1.5;
    ctx.strokeRect(24, 24, 592, 332);

    const drawCard = (x, y, card, faceDown = false) => {
      ctx.save();
      ctx.shadowColor = 'rgba(0,0,0,0.38)';
      ctx.shadowBlur = 8;
      ctx.shadowOffsetY = 4;
      ctx.fillStyle = faceDown ? '#1e293b' : '#f8fafc';
      ctx.beginPath();
      if (typeof ctx.roundRect === 'function') ctx.roundRect(x, y, 68, 98, 7);
      else ctx.rect(x, y, 68, 98);
      ctx.fill();
      ctx.restore();

      if (faceDown) {
        ctx.strokeStyle = '#d4af37';
        ctx.lineWidth = 2;
        ctx.strokeRect(x + 6, y + 6, 56, 86);
        ctx.fillStyle = '#334155';
        ctx.fillRect(x + 12, y + 12, 44, 74);
        return;
      }

      ctx.strokeStyle = '#cbd5e1';
      ctx.lineWidth = 1.5;
      ctx.strokeRect(x, y, 68, 98);
      ctx.fillStyle = card.red ? '#dc2626' : '#0f172a';
      ctx.font = '700 18px system-ui, sans-serif';
      ctx.textAlign = 'left';
      ctx.fillText(card.rank, x + 8, y + 22);
      ctx.font = '700 30px system-ui, sans-serif';
      ctx.textAlign = 'center';
      ctx.fillText(card.suit, x + 34, y + 60);
      ctx.font = '700 15px system-ui, sans-serif';
      ctx.textAlign = 'right';
      ctx.fillText(card.rank, x + 60, y + 90);
    };

    // Dealer row
    ctx.fillStyle = '#e2e8f0';
    ctx.font = '700 13px system-ui, sans-serif';
    ctx.textAlign = 'center';
    const dealerLabel = snap.hideDealerHoleCard
      ? 'DEALER'
      : `DEALER · ${snap.dealerScore.total}${snap.dealerScore.isBust ? ' BUST' : ''}`;
    ctx.fillText(dealerLabel, 320, 48);

    const dStartX = 320 - (snap.dealerHand.length * 78 - 10) / 2;
    snap.dealerHand.forEach((card, i) => {
      drawCard(dStartX + i * 78, 60, card, snap.hideDealerHoleCard && i === 1);
    });

    // Center rule text / outcome banner
    ctx.fillStyle = snap.result
      ? (snap.result.net > 0 ? '#fde047' : (snap.result.net < 0 ? '#fca5a5' : '#f8fafc'))
      : 'rgba(248, 250, 252, 0.72)';
    ctx.font = snap.result ? '800 20px system-ui, sans-serif' : '600 13px system-ui, sans-serif';
    const centerMsg = snap.result
      ? `${snap.result.label} (${snap.result.net >= 0 ? '+' : ''}$${snap.result.net})`
      : (snap.phase === BLACKJACK_PHASES.BETTING ? 'Choose a stake and press Deal' : 'BLACKJACK PAYS 3 TO 2 · DEALER STANDS ON 17');
    ctx.fillText(centerMsg, 320, 198);

    // Player row
    const pStartX = 320 - (snap.playerHand.length * 78 - 10) / 2;
    snap.playerHand.forEach((card, i) => {
      drawCard(pStartX + i * 78, 224, card, false);
    });
    ctx.fillStyle = '#f8fafc';
    ctx.font = '700 13px system-ui, sans-serif';
    const playerLabel = snap.playerHand.length === 0
      ? `BET $${snap.stake}`
      : `YOU · ${snap.playerScore.total}${snap.playerScore.isSoft ? ' (SOFT)' : ''}${snap.playerScore.isBust ? ' BUST' : ''} · BET $${snap.stake * (snap.doubled ? 2 : 1)}`;
    ctx.fillText(playerLabel, 320, 346);

    const cash = this.app?.economy ? this.app.economy.getCash() : 0;
    const profit = Number(this.records.blackjackProfit || 0);
    if (this._scoreEl) this._scoreEl.textContent = `BANK $${cash} · P/L ${profit >= 0 ? '+' : ''}$${profit}`;
    if (this._timerEl) this._timerEl.textContent = `STAKE $${snap.stake * (snap.doubled ? 2 : 1)}`;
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

    this._clearDealerTimer();
    if (this._bjControlsEl) {
      this._bjControlsEl.classList.add('hidden');
      this._bjControlsEl.innerHTML = '';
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
      const nextPaused = Boolean(this._priorPaused);
      this.app.paused = nextPaused;
      if (this._audioDucked && this.app.audioManager && typeof this.app.audioManager.duck === 'function') {
        this.app.audioManager.duck('worldSfx', 1.0, 0.25);
        this.app.audioManager.duck('vehicle', 1.0, 0.25);
        this.app.audioManager.duck('radio', 1.0, 0.25);
        this._audioDucked = false;
      }
      eventBus.emit('game:paused', { paused: nextPaused, reason: 'minigame' });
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

  end(awardPayout = false) {
    return this.stop(awardPayout);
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
      blackjackProfit: Number.isFinite(r.blackjackProfit) ? Math.round(r.blackjackProfit) : 0,
      diceProfit: Number.isFinite(r.diceProfit) ? Math.round(r.diceProfit) : 0,
      tickets: Number.isFinite(r.tickets) ? Math.max(0, Math.round(r.tickets)) : 0,
      unlockedPrizes: Array.isArray(r.unlockedPrizes) ? r.unlockedPrizes.map(String) : [],
      clawGrabs: Number.isFinite(r.clawGrabs) ? Math.max(0, Math.round(r.clawGrabs)) : 0,
      plays: Number.isFinite(r.plays) ? Math.max(0, Math.round(r.plays)) : 0,
    };
  }
}
