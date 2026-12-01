export const SUITS = ['clubs', 'spades', 'hearts', 'diamonds'];
export const SUIT_SYMBOL = { clubs: '♣', spades: '♠', hearts: '♥', diamonds: '♦' };
export const RANKS = [7, 8, 9, 10, 11, 12, 13, 14];
export const RANK_LABEL = { 7: '7', 8: '8', 9: '9', 10: '10', 11: 'J', 12: 'Q', 13: 'K', 14: 'A' };

export const BASE_VALUES = { clubs: 12, spades: 11, hearts: 10, diamonds: 9, grand: 24, null: 23 };
export const CARD_POINTS = { 14: 11, 10: 10, 13: 4, 12: 3, 11: 2, 9: 0, 8: 0, 7: 0 };

const PLAIN_ORDER = [7, 8, 9, 12, 13, 10, 14]; // J is trump in suit/grand
const NULL_ORDER = [7, 8, 9, 10, 11, 12, 13, 14];
const JACK_SUIT_ORDER = ['diamonds', 'hearts', 'spades', 'clubs']; // low -> high

export function isTrump(card, mode) {
  if (mode === 'null') return false;
  if (card.rank === 11) return true; // all Jacks are trump
  return card.suit === mode;
}

export function effectiveSuit(card, mode) {
  if (isTrump(card, mode)) return 'trump';
  return card.suit;
}

export function cardStrength(card, mode, leadEffSuit) {
  if (mode === 'null') {
    if (card.suit !== leadEffSuit) return 0;
    return 10 + NULL_ORDER.indexOf(card.rank);
  }
  if (isTrump(card, mode)) {
    if (card.rank === 11) return 200 + JACK_SUIT_ORDER.indexOf(card.suit);
    return 100 + PLAIN_ORDER.indexOf(card.rank);
  }
  if (card.suit === leadEffSuit) return 10 + PLAIN_ORDER.indexOf(card.rank);
  return 0;
}

export function createDeck() {
  const deck = [];
  for (const suit of SUITS) {
    for (const rank of RANKS) deck.push({ rank, suit, id: `${rank}-${suit}` });
  }
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(Math.random() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export class SkatGame {
  constructor() {
    this.scores = [0, 0, 0];
    this.dealer = 0;
    this.resetHand();
  }

  resetHand(forcedDeck = null) {
    const deck = forcedDeck ? forcedDeck.slice() : createDeck();
    this.hands = [deck.slice(0, 10), deck.slice(10, 20), deck.slice(20, 30)];
    this.skat = deck.slice(30, 32);
    this.phase = 'bid'; // 'bid' | 'skat' | 'play' | 'over'
    this.turn = (this.dealer + 1) % 3;
    this.passed = [false, false, false];
    this.currentBid = 18;
    this.highestBidder = null;
    this.declarer = null;
    this.mode = null; // 'clubs' | 'spades' | 'hearts' | 'diamonds' | 'grand' | 'null'
    this.trick = [];
    this.cardPoints = [0, 0, 0];
    this.tricksWon = [0, 0, 0];
    this.history = [];
    this.lastSummary = null;
  }

  bid(action, amount = null) {
    if (this.phase !== 'bid') return false;
    const p = this.turn;
    if (action === 'pass') {
      this.passed[p] = true;
      this.history.push(`P${p + 1} passed`);
    } else {
      const val = amount || (this.highestBidder === null ? 18 : this.currentBid + 2);
      this.currentBid = val;
      this.highestBidder = p;
      this.history.push(`P${p + 1} bid ${val}`);
    }

    const active = [0, 1, 2].filter((i) => !this.passed[i]);
    if (active.length === 0) {
      // Everyone passed -> redeal
      this.dealer = (this.dealer + 1) % 3;
      this.resetHand();
      return { redealt: true };
    }
    if (active.length === 1 && this.highestBidder !== null) {
      this.declarer = this.highestBidder;
      this.phase = 'skat';
      this.turn = this.declarer;
      this.hands[this.declarer].push(...this.skat);
      this.skat = [];
      return { declarer: this.declarer };
    }

    let next = (p + 1) % 3;
    while (this.passed[next]) next = (next + 1) % 3;
    this.turn = next;
    return { next };
  }

  declareGame(discardIds, mode) {
    if (this.phase !== 'skat' || !BASE_VALUES[mode]) return false;
    const hand = this.hands[this.declarer];
    if (discardIds.length !== 2) return false;
    const disc = discardIds.map((id) => hand.find((c) => c.id === id)).filter(Boolean);
    if (disc.length !== 2 || disc[0].id === disc[1].id) return false;

    this.hands[this.declarer] = hand.filter((c) => !discardIds.includes(c.id));
    this.skat = disc;
    this.mode = mode;
    this.phase = 'play';
    this.turn = (this.dealer + 1) % 3;
    this.history.push(`P${this.declarer + 1} declared ${mode.toUpperCase()}`);
    return true;
  }

  legalCards(player = this.turn) {
    if (this.phase !== 'play') return [];
    const hand = this.hands[player];
    if (this.trick.length === 0) return hand.slice();

    const leadEff = effectiveSuit(this.trick[0].card, this.mode);
    const matching = hand.filter((c) => effectiveSuit(c, this.mode) === leadEff);
    return matching.length > 0 ? matching : hand.slice();
  }

  playCard(cardId) {
    if (this.phase !== 'play') return null;
    const legal = this.legalCards(this.turn);
    const card = legal.find((c) => c.id === cardId);
    if (!card) return null;

    const p = this.turn;
    this.hands[p] = this.hands[p].filter((c) => c.id !== cardId);
    this.trick.push({ player: p, card });

    if (this.trick.length < 3) {
      this.turn = (p + 1) % 3;
      return { trickDone: false };
    }

    const leadEff = effectiveSuit(this.trick[0].card, this.mode);
    let winPlay = this.trick[0];
    let bestStr = cardStrength(winPlay.card, this.mode, leadEff);
    for (let i = 1; i < 3; i++) {
      const str = cardStrength(this.trick[i].card, this.mode, leadEff);
      if (str > bestStr) {
        bestStr = str;
        winPlay = this.trick[i];
      }
    }

    const pts = this.trick.reduce((s, t) => s + CARD_POINTS[t.card.rank], 0);
    this.cardPoints[winPlay.player] += pts;
    this.tricksWon[winPlay.player] += 1;
    this.history.push(`P${winPlay.player + 1} won trick (+${pts})`);

    this.trick = [];
    this.turn = winPlay.player;

    const over = this.hands[0].length === 0 || (this.mode === 'null' && this.tricksWon[this.declarer] > 0);
    if (over) {
      this._scoreHand();
    }
    return { trickDone: true, winPlayer: winPlay.player, pts, handOver: over };
  }

  _scoreHand() {
    this.phase = 'over';
    const d = this.declarer;
    const skatPts = this.skat.reduce((s, c) => s + CARD_POINTS[c.rank], 0);
    const declarerPts = this.cardPoints[d] + skatPts;

    let won;
    if (this.mode === 'null') {
      won = this.tricksWon[d] === 0;
    } else {
      won = declarerPts >= 61;
    }

    const gameVal = Math.max(this.currentBid, BASE_VALUES[this.mode]);
    const delta = won ? gameVal : -gameVal * 2;
    this.scores[d] += delta;
    this.lastSummary = { declarer: d, mode: this.mode, won, declarerPts, delta };
  }

  chooseAiBid() {
    const jacks = this.hands[this.turn].filter((c) => c.rank === 11).length;
    if (this.highestBidder === null && jacks >= 1) return 'bid';
    if (this.currentBid < 22 && jacks >= 2) return 'bid';
    return 'pass';
  }

  chooseAiDiscardAndMode() {
    const h = this.hands[this.declarer];
    const counts = {};
    for (const s of SUITS) counts[s] = h.filter((c) => c.suit === s && c.rank !== 11).length;
    const bestSuit = SUITS.slice().sort((a, b) => counts[b] - counts[a])[0];
    const sorted = h.slice().sort((a, b) => {
      const at = isTrump(a, bestSuit) ? 100 : CARD_POINTS[a.rank];
      const bt = isTrump(b, bestSuit) ? 100 : CARD_POINTS[b.rank];
      return at - bt;
    });
    return { discardIds: [sorted[0].id, sorted[1].id], mode: bestSuit };
  }

  chooseAiCard() {
    const legal = this.legalCards(this.turn);
    legal.sort((a, b) => CARD_POINTS[b.rank] - CARD_POINTS[a.rank]);
    return legal[0];
  }
}
