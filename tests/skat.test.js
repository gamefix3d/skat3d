import test from 'node:test';
import assert from 'node:assert/strict';
import { SkatGame, isTrump, cardStrength } from '../src/skat-engine.js';

test('skat deals 10 cards per player and 2 in the skat', () => {
  const g = new SkatGame();
  assert.equal(g.phase, 'bid');
  assert.equal(g.hands.every((h) => h.length === 10), true);
  assert.equal(g.skat.length, 2);
});

test('all four jacks are trump in suit and grand games, and Clubs Jack is highest', () => {
  assert.equal(isTrump({ rank: 11, suit: 'diamonds' }, 'hearts'), true);
  assert.equal(isTrump({ rank: 11, suit: 'clubs' }, 'grand'), true);
  assert.equal(isTrump({ rank: 11, suit: 'clubs' }, 'null'), false);
  assert.ok(cardStrength({ rank: 11, suit: 'clubs' }, 'hearts', 'hearts') > cardStrength({ rank: 14, suit: 'hearts' }, 'hearts', 'hearts'));
});

test('bidding, skat discard, declaration, and 10-trick play complete cleanly', () => {
  const g = new SkatGame();
  g.bid('bid', 18);
  g.bid('pass');
  g.bid('pass');
  assert.equal(g.phase, 'skat');
  assert.equal(g.hands[g.declarer].length, 12);

  const { discardIds, mode } = g.chooseAiDiscardAndMode();
  assert.equal(g.declareGame(discardIds, mode), true);
  assert.equal(g.phase, 'play');
  assert.equal(g.hands[g.declarer].length, 10);

  while (g.phase === 'play') {
    const c = g.chooseAiCard();
    g.playCard(c.id);
  }
  assert.equal(g.phase, 'over');
  assert.ok(g.lastSummary !== null);
});
