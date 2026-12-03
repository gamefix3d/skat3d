import './style.css';
import './focus.js';
import { showEndgame, hideEndgame } from './endgame.js';
import { sfx } from './sfx.js';
import { SkatGame } from './skat-engine.js';
import { SkatRenderer } from './renderer.js';
import { TABLE_THEMES, CARD_BACKS, getTableTheme, getCardBack, loadThemePrefs, saveThemePrefs } from './themes.js';

const $ = (id) => document.getElementById(id);
const game = new SkatGame();
const selectedSkat = new Set();
let aiTimer = null;
let toastTimer = null;
let endgameShown = false;

function showToast(msg) {
  const el = $('toast'); el.textContent = msg; el.classList.add('show');
  clearTimeout(toastTimer); toastTimer = setTimeout(() => el.classList.remove('show'), 2500);
}

function dealSfx() {
  sfx.play('shuffle', { vol: 0.7 });
  for (let i = 0; i < 6; i++) sfx.play('deal', { vol: 0.55, delay: 0.35 + i * 0.07 });
}

// You and (when an AI declares) both defenders count as the human side for trick/hand outcome sounds.
const humanSide = (p) => p === 0 || (game.declarer !== null && game.declarer !== 0 && p !== game.declarer);

function playSfx(res, { ai = false } = {}) {
  sfx.play('deal', { vol: ai ? 0.8 : 1 });
  if (res?.trickDone) {
    const ours = humanSide(res.winPlayer);
    sfx.play(ours ? 'chime' : 'bad', { vol: ours ? 0.8 : 0.5, delay: 0.18 });
    if (res.handOver && game.lastSummary.won === (game.declarer === 0)) sfx.play('cash', { delay: 0.5 });
  }
  if (ai && game.phase === 'play' && game.turn === 0) sfx.play('turn', { vol: 0.5, delay: 0.25 });
}

function bidSfx(res, action) {
  sfx.play('tick');
  if (res?.redealt) dealSfx();
  else if (res?.declarer !== undefined) sfx.play('flip', { delay: 0.2 }); // skat picked up
}

const renderer = new SkatRenderer($('board'), {
  onCardClick: (cardId) => {
    if (game.phase === 'skat' && game.declarer === 0) {
      if (selectedSkat.has(cardId)) { selectedSkat.delete(cardId); sfx.play('deselect'); }
      else if (selectedSkat.size < 2) { selectedSkat.add(cardId); sfx.play('select'); }
      else sfx.play('error', { vol: 0.7 });
      updateUI();
      return;
    }
    if (game.phase === 'play' && game.turn === 0) {
      const res = game.playCard(cardId);
      if (!res) { sfx.play('error', { vol: 0.7 }); showToast('Must follow lead suit'); return; }
      playSfx(res);
      updateUI();
      scheduleAi();
    }
  },
});
renderer.renderLoop();
window.addEventListener('resize', () => renderer.resize());

function updateUI() {
  const hl = game.phase === 'skat' && game.declarer === 0 ? selectedSkat : new Set();
  renderer.sync(game, hl);

  $('score-pill').textContent = `P1: ${game.scores[0]} | P2: ${game.scores[1]} | P3: ${game.scores[2]}`;
  $('mode-pill').textContent = game.mode ? `Mode: ${game.mode.toUpperCase()}` : `Bid: ${game.currentBid}`;

  $('bid-controls').classList.toggle('hidden', game.phase !== 'bid');
  $('btn-bid').disabled = game.phase !== 'bid' || game.turn !== 0;
  $('btn-pass').disabled = game.phase !== 'bid' || game.turn !== 0;
  $('btn-bid').textContent = game.highestBidder === null ? 'Bid 18' : `Bid ${game.currentBid + 2}`;
  $('declare-controls').classList.toggle('hidden', !(game.phase === 'skat' && game.declarer === 0));

  if (game.phase === 'bid') { endgameShown = false; $('status-pill').textContent = game.turn === 0 ? 'Your bid' : `P${game.turn + 1} bidding…`; }
  else if (game.phase === 'skat') { endgameShown = false; $('status-pill').textContent = game.declarer === 0 ? `Discard 2 cards (${selectedSkat.size}/2) & declare` : `P${game.declarer + 1} declaring…`; }
  else if (game.phase === 'play') { endgameShown = false; $('status-pill').textContent = game.turn === 0 ? 'Your turn to play' : `P${game.turn + 1} thinking…`; }
  else {
    const s = game.lastSummary;
    $('status-pill').textContent = s.won ? `P${s.declarer + 1} won (${s.declarerPts} pts)!` : `P${s.declarer + 1} lost (${s.declarerPts} pts)`;
    if (!endgameShown) {
      endgameShown = true;
      const humanWon = (s.declarer === 0 && s.won) || (s.declarer !== 0 && !s.won);
      showEndgame({
        container: $('board').parentElement,
        outcome: humanWon ? 'win' : 'loss',
        title: humanWon ? 'Hand Won!' : 'Hand Lost',
        subtitle: s.won ? `P${s.declarer + 1} made the contract (${s.declarerPts} pts)` : `P${s.declarer + 1} fell short (${s.declarerPts} pts)`,
        stats: [
          { label: 'P1 (You)', value: String(game.scores[0]) },
          { label: 'P2', value: String(game.scores[1]) },
          { label: 'P3', value: String(game.scores[2]) },
        ],
        onPlayAgain: () => $('btn-new-hand').click(),
        playAgainLabel: 'Next Hand',
      });
    }
  }

  $('log').replaceChildren();
  game.history.slice(-16).forEach((t, i) => {
    const li = document.createElement('li'); li.textContent = `${i + 1}. ${t}`; $('log').appendChild(li);
  });
}

function scheduleAi() {
  clearTimeout(aiTimer);
  if (game.phase === 'over') return;
  if (game.phase === 'bid' && game.turn !== 0) {
    aiTimer = setTimeout(() => {
      const b = game.chooseAiBid();
      bidSfx(game.bid(b), b);
      updateUI();
      scheduleAi();
    }, 400);
  } else if (game.phase === 'skat' && game.declarer !== 0) {
    aiTimer = setTimeout(() => {
      const { discardIds, mode } = game.chooseAiDiscardAndMode();
      game.declareGame(discardIds, mode);
      sfx.play('lock');
      updateUI();
      scheduleAi();
    }, 500);
  } else if (game.phase === 'play' && game.turn !== 0) {
    aiTimer = setTimeout(() => { playSfx(game.playCard(game.chooseAiCard().id), { ai: true }); updateUI(); scheduleAi(); }, 420);
  }
}

$('btn-bid').addEventListener('click', () => { bidSfx(game.bid('bid'), 'bid'); updateUI(); scheduleAi(); });
$('btn-pass').addEventListener('click', () => { bidSfx(game.bid('pass'), 'pass'); updateUI(); scheduleAi(); });
document.querySelectorAll('[data-mode]').forEach((b) =>
  b.addEventListener('click', () => {
    if (selectedSkat.size !== 2) { sfx.play('error', { vol: 0.7 }); showToast('Select 2 cards to discard into the Skat first'); return; }
    game.declareGame([...selectedSkat], b.dataset.mode);
    sfx.play('lock');
    selectedSkat.clear();
    updateUI();
    scheduleAi();
  })
);
$('btn-new-hand').addEventListener('click', () => { hideEndgame($('board').parentElement); endgameShown = false; clearTimeout(aiTimer); selectedSkat.clear(); game.resetHand(); dealSfx(); updateUI(); scheduleAi(); });

document.querySelectorAll('.tab-btn').forEach((b) =>
  b.addEventListener('click', () => {
    const t = b.dataset.tab;
    document.querySelectorAll('.tab-btn').forEach((x) => x.setAttribute('aria-selected', String(x.dataset.tab === t)));
    $('panel-play').classList.toggle('hidden', t !== 'play');
    $('panel-play').classList.toggle('flex', t === 'play');
    $('panel-learn').classList.toggle('hidden', t !== 'learn');
    $('panel-learn').classList.toggle('flex', t === 'learn');
  })
);

let prefs = loadThemePrefs();
for (const t of TABLE_THEMES) { const o = document.createElement('option'); o.value = t.id; o.textContent = t.name; $('table-theme').appendChild(o); }
for (const b of CARD_BACKS) { const o = document.createElement('option'); o.value = b.id; o.textContent = b.name; $('back-theme').appendChild(o); }
$('table-theme').value = prefs.tableId; $('back-theme').value = prefs.backId;
renderer.setTableTheme(getTableTheme(prefs.tableId)); renderer.setCardBack(getCardBack(prefs.backId));
$('table-theme').addEventListener('change', () => { prefs = { ...prefs, tableId: $('table-theme').value }; renderer.setTableTheme(getTableTheme(prefs.tableId)); saveThemePrefs(prefs); });
$('back-theme').addEventListener('change', () => { prefs = { ...prefs, backId: $('back-theme').value }; renderer.setCardBack(getCardBack(prefs.backId)); saveThemePrefs(prefs); });

updateUI();
scheduleAi();
