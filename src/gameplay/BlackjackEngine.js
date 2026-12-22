const SUITS = Object.freeze(['♠', '♥', '♦', '♣']);
const RANKS = Object.freeze(['A', '2', '3', '4', '5', '6', '7', '8', '9', '10', 'J', 'Q', 'K']);

export const BLACKJACK_STAKES = Object.freeze([50, 150, 300]);

export const BLACKJACK_PHASES = Object.freeze({
  BETTING: 'BETTING',
  DEALING: 'DEALING',
  PLAYER_TURN: 'PLAYER_TURN',
  DEALER_TURN: 'DEALER_TURN',
  ROUND_RESULT: 'ROUND_RESULT',
});

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) {
      deck.push({
        suit,
        rank,
        red: suit === '♥' || suit === '♦',
      });
    }
  }
  return deck;
}

export function shuffleDeck(deck, rng = Math.random) {
  const copy = deck.slice();
  for (let i = copy.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    const tmp = copy[i];
    copy[i] = copy[j];
    copy[j] = tmp;
  }
  return copy;
}

export function cardValue(card) {
  if (!card) return 0;
  if (card.rank === 'A') return 11;
  if (card.rank === 'K' || card.rank === 'Q' || card.rank === 'J') return 10;
  return Number(card.rank) || 0;
}

export function scoreHand(cards = []) {
  let total = 0;
  let aces = 0;
  for (const card of cards) {
    const val = cardValue(card);
    total += val;
    if (card?.rank === 'A') aces += 1;
  }
  while (total > 21 && aces > 0) {
    total -= 10;
    aces -= 1;
  }
  const isSoft = aces > 0 && total <= 21;
  const isBlackjack = cards.length === 2 && total === 21;
  return { total, isSoft, isBust: total > 21, isBlackjack };
}

/**
 * Resolves a completed blackjack hand and returns payout (total cash returned, including original stake).
 */
export function resolveRound(playerCards, dealerCards, bet = 50, { doubled = false } = {}) {
  const wager = Math.max(0, Number(bet) || 0) * (doubled ? 2 : 1);
  const p = scoreHand(playerCards);
  const d = scoreHand(dealerCards);

  if (p.isBust) {
    return { outcome: 'bust', label: 'Bust — Dealer wins', payout: 0, net: -wager, wager };
  }
  if (p.isBlackjack && !d.isBlackjack && !doubled) {
    const payout = Math.round(wager * 2.5); // 3:2 profit + stake
    return { outcome: 'blackjack', label: 'Blackjack! Pays 3:2', payout, net: payout - wager, wager };
  }
  if (d.isBlackjack && !p.isBlackjack) {
    return { outcome: 'dealer-blackjack', label: 'Dealer Blackjack', payout: 0, net: -wager, wager };
  }
  if (d.isBust) {
    const payout = wager * 2;
    return { outcome: 'dealer-bust', label: 'Dealer busts — You win', payout, net: wager, wager };
  }
  if (p.total > d.total) {
    const payout = wager * 2;
    return { outcome: 'win', label: 'You win', payout, net: wager, wager };
  }
  if (p.total < d.total) {
    return { outcome: 'lose', label: 'Dealer wins', payout: 0, net: -wager, wager };
  }
  return { outcome: 'push', label: 'Push — Stake returned', payout: wager, net: 0, wager };
}

export class BlackjackEngine {
  constructor(initialStake = 50) {
    this.stake = BLACKJACK_STAKES.includes(initialStake) ? initialStake : BLACKJACK_STAKES[0];
    this.phase = BLACKJACK_PHASES.BETTING;
    this.deck = [];
    this.playerHand = [];
    this.dealerHand = [];
    this.doubled = false;
    this.result = null;
    this.sessionProfit = 0;
  }

  setStake(amount) {
    if (this.phase !== BLACKJACK_PHASES.BETTING && this.phase !== BLACKJACK_PHASES.ROUND_RESULT) return false;
    const n = Number(amount);
    if (!BLACKJACK_STAKES.includes(n)) return false;
    this.stake = n;
    return true;
  }

  _draw(rng = Math.random) {
    if (this.deck.length === 0) {
      this.deck = shuffleDeck(createDeck(), rng);
    }
    return this.deck.pop();
  }

  deal(rng = Math.random, fixedDeck = null) {
    this.deck = Array.isArray(fixedDeck) ? fixedDeck.slice() : shuffleDeck(createDeck(), rng);
    this.playerHand = [];
    this.dealerHand = [];
    this.doubled = false;
    this.result = null;
    this.phase = BLACKJACK_PHASES.DEALING;

    this.playerHand.push(this._draw(rng));
    this.dealerHand.push(this._draw(rng));
    this.playerHand.push(this._draw(rng));
    this.dealerHand.push(this._draw(rng));

    const pScore = scoreHand(this.playerHand);
    const dScore = scoreHand(this.dealerHand);
    if (pScore.isBlackjack || dScore.isBlackjack) {
      this.result = resolveRound(this.playerHand, this.dealerHand, this.stake, { doubled: false });
      this.sessionProfit += this.result.net;
      this.phase = BLACKJACK_PHASES.ROUND_RESULT;
    } else {
      this.phase = BLACKJACK_PHASES.PLAYER_TURN;
    }
    return this.getSnapshot();
  }

  hit(rng = Math.random) {
    if (this.phase !== BLACKJACK_PHASES.PLAYER_TURN) return null;
    this.playerHand.push(this._draw(rng));
    const pScore = scoreHand(this.playerHand);
    if (pScore.isBust) {
      this.result = resolveRound(this.playerHand, this.dealerHand, this.stake, { doubled: this.doubled });
      this.sessionProfit += this.result.net;
      this.phase = BLACKJACK_PHASES.ROUND_RESULT;
    } else if (pScore.total === 21) {
      this.phase = BLACKJACK_PHASES.DEALER_TURN;
    }
    return this.getSnapshot();
  }

  stand() {
    if (this.phase !== BLACKJACK_PHASES.PLAYER_TURN) return null;
    this.phase = BLACKJACK_PHASES.DEALER_TURN;
    return this.getSnapshot();
  }

  canDouble() {
    return this.phase === BLACKJACK_PHASES.PLAYER_TURN && this.playerHand.length === 2 && !this.doubled;
  }

  doubleDown(rng = Math.random) {
    if (!this.canDouble()) return null;
    this.doubled = true;
    this.playerHand.push(this._draw(rng));
    const pScore = scoreHand(this.playerHand);
    if (pScore.isBust) {
      this.result = resolveRound(this.playerHand, this.dealerHand, this.stake, { doubled: true });
      this.sessionProfit += this.result.net;
      this.phase = BLACKJACK_PHASES.ROUND_RESULT;
    } else {
      this.phase = BLACKJACK_PHASES.DEALER_TURN;
    }
    return this.getSnapshot();
  }

  /**
   * Draws one dealer card if dealer total < 17; otherwise resolves the round.
   */
  stepDealer(rng = Math.random) {
    if (this.phase !== BLACKJACK_PHASES.DEALER_TURN) return null;
    const dScore = scoreHand(this.dealerHand);
    if (dScore.total < 17) {
      this.dealerHand.push(this._draw(rng));
      return this.getSnapshot();
    }
    this.result = resolveRound(this.playerHand, this.dealerHand, this.stake, { doubled: this.doubled });
    this.sessionProfit += this.result.net;
    this.phase = BLACKJACK_PHASES.ROUND_RESULT;
    return this.getSnapshot();
  }

  resetForNextHand() {
    this.phase = BLACKJACK_PHASES.BETTING;
    this.playerHand = [];
    this.dealerHand = [];
    this.doubled = false;
    this.result = null;
    return this.getSnapshot();
  }

  getSnapshot() {
    return {
      phase: this.phase,
      stake: this.stake,
      doubled: this.doubled,
      playerHand: this.playerHand.slice(),
      dealerHand: this.dealerHand.slice(),
      playerScore: scoreHand(this.playerHand),
      dealerScore: scoreHand(this.dealerHand),
      hideDealerHoleCard: this.phase === BLACKJACK_PHASES.PLAYER_TURN,
      result: this.result ? { ...this.result } : null,
      sessionProfit: this.sessionProfit,
      canDouble: this.canDouble(),
    };
  }
}
