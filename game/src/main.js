// MYCELIUM game flow: campaign of four wardens, three hidden lanes a
// round, a rival that remembers your habits and counters them.
// Screens: title/campaign map -> battle -> settlement -> boon -> next.

import { WARDENS, BOONS, TERRAINS, LANE_NAMES, SUITS, spiritDeck } from './data.js';
import * as E from './engine.js';
import { battleHTML, titleHTML, settlementHTML, boonHTML, codexHTML } from './render.js';
import { sfx, toggleMute, muted } from './audio.js';
import { bindKeys } from './input.js';

const app = document.getElementById('app');
const params = new URLSearchParams(location.search);
const FAST = params.has('selftest');

function loadCampaign() {
  try {
    const saved = JSON.parse(localStorage.getItem('mycelium-campaign-v1'));
    if (saved && Array.isArray(saved.stars)) return saved;
  } catch { /* private mode: campaign just will not persist */ }
  return { unlocked: 0, stars: [0, 0, 0, 0], boons: [] };
}
function saveCampaign() {
  try { localStorage.setItem('mycelium-campaign-v1', JSON.stringify(ui.campaign)); } catch { /* ignore */ }
}

const ui = {
  screen: 'title', campaign: loadCampaign(), muted: false,
  match: null, wardenIndex: 0, plan: null, intent: null,
  placed: [null, null, null], placeOrder: [], selectedId: null,
  stakeLane: -1, rivalStakeLane: -1, stakeArmed: false,
  phase: 'place', result: null, revealStep: 0, burst: null,
  hint: null, preview: null, comboLabels: [],
  outcome: null, turningPoint: '', advice: '', boonChoices: null, nextWarden: null,
  overlay: null, biggestSwing: null,
};

function modsFromBoons() {
  const mods = { ...E.DEFAULT_MODS };
  for (const id of ui.campaign.boons) {
    if (id === 'heart') mods.lifeBonus += 6;
    if (id === 'wheel') mods.counter = 3;
    if (id === 'hand') mods.handSize = 8;
    if (id === 'stake') mods.stakeFree = true;
    if (id === 'terrain') mods.terrain = 2;
    if (id === 'combo') mods.combo = 1;
  }
  return mods;
}

function draw() {
  ui.muted = muted;
  let html = ui.screen === 'battle' ? battleHTML(ui)
    : ui.screen === 'settlement' ? settlementHTML(ui)
    : titleHTML(ui);
  if (ui.overlay === 'codex') html += codexHTML();
  if (ui.overlay === 'boon' && ui.boonChoices) html += boonHTML(ui);
  app.innerHTML = html;
}

function fitStage() {
  const scale = Math.min(innerWidth / 1280, innerHeight / 800);
  document.getElementById('stage').style.transform =
    `translate(-50%, -50%) scale(${scale})`;
}
addEventListener('resize', fitStage);

function refreshPreview() {
  const placed = ui.placed;
  if (placed.every(Boolean)) {
    const combo = E.comboInfo(placed, ui.match.mods);
    ui.comboLabels = combo.labels;
    ui.preview = placed.map((card, lane) => {
      // Preview counts what you control: value + ground + combo.
      // The counter term depends on her hidden card, so it stays a surprise.
      const foe = { suit: '__none__' };
      return E.lanePower(card, foe, ui.match.terrains[lane], combo.bonus[lane], ui.match.mods);
    });
  } else {
    ui.comboLabels = [];
    ui.preview = placed.map((card, lane) => card
      ? E.lanePower(card, { suit: '__none__' }, ui.match.terrains[lane], 0, ui.match.mods) : null);
  }
}

function startMatch(wardenIndex, seed) {
  ui.wardenIndex = wardenIndex;
  const rng = E.makeRng(seed ?? (Date.now() % 2147483647));
  ui.match = E.newMatch(WARDENS[wardenIndex], modsFromBoons(), rng);
  ui.biggestSwing = null;
  beginRound();
  ui.screen = 'battle';
  draw();
}

function beginRound() {
  const m = ui.match;
  ui.plan = E.chooseWardenPlay(m.theirHand, m.terrains, m.memory, m.warden, m.rng, m.myLife, m.theirLife);
  ui.intent = ui.plan.intent;
  ui.placed = [null, null, null];
  ui.placeOrder = [];
  ui.selectedId = null;
  ui.stakeLane = -1;
  ui.rivalStakeLane = ui.plan.stakeLane;
  ui.stakeArmed = false;
  ui.phase = 'place';
  ui.result = null;
  ui.revealStep = 0;
  ui.burst = null;
  ui.hint = null;
  refreshPreview();
}

function pickCard(id) {
  if (ui.phase !== 'place') return;
  if (ui.selectedId === id) { // second tap plants into the first empty lane
    const lane = ui.placed.indexOf(null);
    if (lane >= 0) return plant(lane);
  }
  ui.selectedId = id;
  sfx.pick();
  draw();
}

function plant(lane) {
  if (ui.phase !== 'place') return;
  if (ui.stakeArmed) return setStake(lane);
  const hand = ui.match.myHand.filter(c => !ui.placed.includes(c));
  const card = hand.find(c => c.id === ui.selectedId);
  if (card && !ui.placed[lane]) {
    ui.placed[lane] = card;
    ui.placeOrder.push(lane);
    ui.selectedId = null;
    sfx.place();
  } else if (ui.placed[lane]) {
    unplace(lane);
    return;
  } else {
    return;
  }
  refreshPreview();
  draw();
}

function unplace(lane) {
  if (ui.phase !== 'place' || !ui.placed[lane]) return;
  ui.placed[lane] = null;
  ui.placeOrder = ui.placeOrder.filter(l => l !== lane);
  if (ui.stakeLane === lane) setStake(-1, true);
  sfx.click();
  refreshPreview();
  draw();
}

function setStake(lane, silent = false) {
  const m = ui.match;
  if (lane === ui.stakeLane) lane = -1; // toggle off
  if (ui.stakeLane >= 0 && !m.mods.stakeFree) m.spores++; // refund old stake
  ui.stakeLane = -1;
  if (lane >= 0) {
    if (!m.mods.stakeFree && m.spores <= 0) { if (!silent) sfx.hurt(); ui.stakeArmed = false; draw(); return; }
    if (!m.mods.stakeFree) m.spores--;
    ui.stakeLane = lane;
    if (!silent) sfx.stake();
  }
  ui.stakeArmed = false;
  draw();
}

function reveal() {
  if (ui.phase !== 'place' || !ui.placed.every(Boolean)) return;
  const m = ui.match;
  ui.phase = 'revealing';
  ui.hint = null;
  ui.result = E.resolveRound(ui.placed, ui.plan.cards, m.terrains,
    ui.stakeLane, ui.rivalStakeLane, m.mods);
  E.remember(m.memory, ui.placed);
  ui.comboLabels = ui.result.myCombo.labels;
  if (ui.result.myCombo.labels.length) m.stats.combos++;
  draw();
  const stepMs = FAST ? 0 : 820;
  const step = () => {
    if (ui.revealStep >= 3) return finishRound();
    const lane = ui.result.lanes[ui.revealStep];
    ui.revealStep++;
    sfx.flip();
    if (lane.winner === 'me') { m.theirLife -= lane.damage; m.stats.lanesWon++; sfx.hit(); }
    if (lane.winner === 'them') { m.myLife -= lane.damage; m.stats.lanesLost++; sfx.hurt(); }
    if (lane.winner === 'draw') { m.spores = Math.min(5, m.spores + 1); sfx.draw(); }
    if (lane.mine.value === 1 && lane.winner === 'them') m.spores = Math.min(5, m.spores + 1);
    if (lane.winner === 'me') m.stats.biggestHit = Math.max(m.stats.biggestHit, lane.damage);
    if (lane.lane === ui.stakeLane && lane.winner !== 'draw') {
      if (lane.winner === 'me') m.stats.stakesWon++; else m.stats.stakesLost++;
    }
    const swing = lane.winner === 'draw' ? 0 : lane.damage;
    if (!ui.biggestSwing || swing > ui.biggestSwing.damage) {
      ui.biggestSwing = { damage: swing, round: m.round, lane: lane.lane, winner: lane.winner,
        mine: lane.mine, theirs: lane.theirs, staked: lane.staked };
    }
    const combo = ui.result.myCombo.labels.find(l => l.lanes.includes(lane.lane));
    ui.burst = combo && lane.winner === 'me' ? `${combo.name} +${combo.bonus}!`
      : lane.staked && lane.damage >= 8 ? `STAKED ×2 — ${lane.damage} DAMAGE!`
      : lane.damage >= 9 ? `${lane.damage} DAMAGE!` : null;
    if (ui.burst) sfx.combo();
    draw();
    setTimeout(step, stepMs);
  };
  setTimeout(step, FAST ? 0 : 350);
}

function finishRound() {
  const m = ui.match;
  m.myHand = m.myHand.filter(c => !ui.placed.includes(c));
  m.theirHand = m.theirHand.filter(c => !ui.plan.cards.includes(c));
  m.myDiscard.push(...ui.placed);
  m.theirDiscard.push(...ui.plan.cards);
  m.round++;
  const winner = E.matchWinner(m);
  if (winner) return settle(winner);
  m.spores = Math.min(5, m.spores + 1);
  m.terrains = E.pickTerrains(m.rng);
  E.refill(m);
  beginRound();
  draw();
}

function settle(outcome) {
  const m = ui.match;
  ui.outcome = outcome;
  ui.screen = 'settlement';
  const swing = ui.biggestSwing;
  ui.turningPoint = swing && swing.damage > 0
    ? `Round ${swing.round}, ${LANE_NAMES[swing.lane].toLowerCase()} lane: your ${swing.mine.name} ` +
      `(${SUITS[swing.mine.suit].name} ${swing.mine.value}) met her ${swing.theirs.name} ` +
      `(${SUITS[swing.theirs.suit].name} ${swing.theirs.value}) for ${swing.damage} damage` +
      `${swing.staked ? ' on a staked lane' : ''} — ${swing.winner === 'me' ? 'the blow that broke her' : 'the blow that broke you'}.`
    : 'No single blow decided it — the lanes traded evenly to the end.';
  const reads = E.memorySummary(m.memory);
  ui.advice = outcome === 'me'
    ? (reads.length
      ? `She read your ${SUITS[reads[0].suit].name} habit on the ${LANE_NAMES[reads[0].lane].toLowerCase()} — the next warden will read faster. Vary your planting.`
      : 'You never gave her a habit to read. Keep it that way.')
    : (reads.length
      ? `She countered your ${SUITS[reads[0].suit].name} on the ${LANE_NAMES[reads[0].lane].toLowerCase()} (${reads[0].count} times). Plant a different suit there, or bait her counter and counter it back.`
      : 'Watch her intent bar: when she stacks a lane, concede it cheaply and take the other two.');
  ui.boonChoices = null;
  ui.nextWarden = null;
  if (outcome === 'me') {
    sfx.win();
    const firstWin = (ui.campaign.stars[ui.wardenIndex] || 0) === 0;
    const stars = m.myLife >= m.myMaxLife * 0.66 ? 3 : m.myLife >= m.myMaxLife * 0.33 ? 2 : 1;
    ui.campaign.stars[ui.wardenIndex] = Math.max(ui.campaign.stars[ui.wardenIndex] || 0, stars);
    ui.campaign.unlocked = Math.max(ui.campaign.unlocked, Math.min(3, ui.wardenIndex + 1));
    if (ui.wardenIndex < 3) ui.nextWarden = ui.wardenIndex + 1;
    const unowned = BOONS.filter(b => !ui.campaign.boons.includes(b.id));
    if (firstWin && unowned.length) {
      ui.boonChoices = E.shuffled(unowned, m.rng).slice(0, 3);
    }
    saveCampaign();
  } else {
    sfx.lose();
  }
  draw();
}

const actions = {
  'pick': (el) => pickCard(el.dataset.id),
  'lane': (el) => plant(Number(el.dataset.lane)),
  'unplace': (el) => unplace(ui.placed.findIndex(c => c && c.id === el.dataset.id)),
  'reveal': () => reveal(),
  'stake-mode': () => { ui.stakeArmed = !ui.stakeArmed; sfx.click(); draw(); },
  'hint': () => {
    if (ui.phase !== 'place') return;
    ui.hint = E.hintFor(ui.match.myHand.filter(c => !ui.placed.includes(c)).concat(ui.placed.filter(Boolean)),
      ui.match.terrains, ui.intent, ui.match.mods);
    sfx.click(); draw();
  },
  'undo': () => {
    if (ui.stakeLane >= 0) return setStake(-1);
    const lane = ui.placeOrder[ui.placeOrder.length - 1];
    if (lane !== undefined) unplace(lane);
  },
  'challenge': (el) => { sfx.click(); startMatch(Number(el.dataset.index)); },
  'continue': () => { sfx.click(); startMatch(Math.min(ui.campaign.unlocked, 3)); },
  'rematch': () => { sfx.click(); startMatch(ui.wardenIndex); },
  'boon': () => { ui.overlay = 'boon'; sfx.click(); draw(); },
  'take-boon': (el) => {
    ui.campaign.boons.push(el.dataset.id);
    ui.boonChoices = null;
    ui.overlay = null;
    saveCampaign();
    sfx.combo();
    draw();
  },
  'codex': () => { ui.overlay = 'codex'; sfx.click(); draw(); },
  'close-codex': () => { ui.overlay = null; draw(); },
  'mute': () => { toggleMute(); draw(); },
  'quit': () => { ui.screen = 'title'; ui.overlay = null; sfx.click(); draw(); },
  'reset': () => {
    ui.campaign = { unlocked: 0, stars: [0, 0, 0, 0], boons: [] };
    saveCampaign(); draw();
  },
};
app.addEventListener('click', (event) => {
  const el = event.target.closest('[data-action]');
  if (el && actions[el.dataset.action]) actions[el.dataset.action](el, event);
});
bindKeys({
  pick: (i) => {
    if (ui.screen !== 'battle') return;
    const hand = ui.match.myHand.filter(c => !ui.placed.includes(c));
    if (hand[i]) pickCard(hand[i].id);
  },
  lane: (lane) => { if (ui.screen === 'battle') plant(lane); },
  confirm: () => { if (ui.screen === 'battle') reveal(); },
  stake: () => { if (ui.screen === 'battle') actions['stake-mode'](); },
  hint: () => { if (ui.screen === 'battle') actions.hint(); },
  undo: () => { if (ui.screen === 'battle') actions.undo(); },
  mute: () => actions.mute(),
  escape: () => { if (ui.overlay) { ui.overlay = null; draw(); } },
});

// --- Deterministic screenshot states (real game code, pre-played) ------
const DECK = Object.fromEntries(spiritDeck().map(c => [c.id, c]));
const C = (id) => DECK[id];
const T = (id) => TERRAINS.find(t => t.id === id);

function shotCover() {
  ui.campaign = { unlocked: 2, stars: [3, 2, 0, 0], boons: [] };
  ui.wardenIndex = 2;
  const m = E.newMatch(WARDENS[2], modsFromBoons(), E.makeRng(42));
  m.round = 4; m.myLife = 18; m.theirLife = 6; m.spores = 2;
  m.terrains = [T('puddle'), T('drift'), T('fern')];
  ui.match = m;
  ui.placed = [C('spore-6'), C('spore-4'), C('spore-7')];
  m.myHand = [...ui.placed, C('rain-8'), C('ember-9'), C('root-3'), C('rain-2')];
  const theirs = [C('root-8'), C('ember-6'), C('root-4')];
  ui.plan = { cards: theirs, stakeLane: -1 };
  ui.stakeLane = 2; ui.rivalStakeLane = -1;
  m.memory[0].spore = 3; m.memory[0].ember = 1; m.memory[1].ember = 2; m.memory[2].rain = 2;
  ui.intent = { stackLane: 1, stackSuit: 'ember',
    text: 'CINDER JACK stacks the middle lane',
    read: 'you plant Spore left (3×) — she brings Ember' };
  ui.result = E.resolveRound(ui.placed, theirs, m.terrains, 2, -1, m.mods);
  ui.comboLabels = ui.result.myCombo.labels;
  ui.revealStep = 3;
  ui.phase = 'revealing';
  ui.burst = 'SPORE BLOOM ×3 +4!';
  ui.burstStatic = true;
  ui.screen = 'battle';
  draw();
}
function shotTitle() {
  ui.campaign = { unlocked: 2, stars: [3, 2, 0, 0], boons: ['wheel', 'heart'] };
  ui.screen = 'title';
  draw();
}
function shotSettlement(won) {
  ui.campaign = { unlocked: won ? 2 : 3, stars: [3, 2, won ? 0 : 2, 0], boons: ['wheel', 'heart'] };
  ui.wardenIndex = won ? 1 : 3;
  const m = E.newMatch(WARDENS[ui.wardenIndex], modsFromBoons(), E.makeRng(7));
  m.round = won ? 7 : 9; m.myLife = won ? 15 : 0; m.theirLife = won ? 0 : 11;
  m.stats = won
    ? { lanesWon: 11, lanesLost: 5, biggestHit: 9, combos: 4, stakesWon: 2, stakesLost: 0 }
    : { lanesWon: 7, lanesLost: 12, biggestHit: 6, combos: 2, stakesWon: 0, stakesLost: 2 };
  ui.match = m;
  ui.outcome = won ? 'me' : 'them';
  ui.turningPoint = won
    ? 'Round 5, right lane: your Bloom Herald (Spore 5) met her Grove Keeper (Root 5) for 9 damage on a staked lane — the blow that broke her.'
    : 'Round 6, left lane: your Brand Herald (Ember 6) met her Monsoon Aunt (Rain 7) for 8 damage on a staked lane — the blow that broke you.';
  ui.advice = won
    ? 'She read your Spore habit on the left — the next warden will read faster. Vary your planting.'
    : 'She countered your Ember on the left (4 times). Plant a different suit there, or bait her counter and counter it back.';
  ui.boonChoices = won ? BOONS.slice(2, 5) : null;
  ui.nextWarden = won ? 2 : null;
  ui.screen = 'settlement';
  draw();
}

// --- Headless self-test: rules, AI, hint and a full UI match -----------
function selfTest() {
  const checks = [];
  const ok = (name, cond) => checks.push(`${cond ? 'ok' : 'FAIL'} ${name}`);
  const rng = E.makeRng(1234);
  ok('deck is 36', spiritDeck().length === 36);
  const bloom = E.comboInfo([C('spore-3'), C('spore-5'), C('spore-8')]);
  ok('bloom +4 each', bloom.bonus.every(b => b === 4));
  const run = E.comboInfo([C('rain-4'), C('ember-5'), C('root-6')]);
  ok('run +3 each', run.bonus.every(b => b === 3));
  const res = E.resolveRound([C('rain-7'), C('ember-2'), C('root-2')],
    [C('ember-6'), C('spore-2'), C('rain-2')], [T('stone'), T('ash'), T('fern')]);
  ok('rain douses ember 9 vs 6', res.lanes[0].myPower.total === 9 && res.lanes[0].winner === 'me');
  ok('stone ring +1 damage', res.lanes[0].damage === 4);
  const m = E.newMatch(WARDENS[3], E.DEFAULT_MODS, rng);
  E.remember(m.memory, [C('ember-5'), C('rain-3'), C('root-4')]);
  E.remember(m.memory, [C('ember-7'), C('rain-2'), C('root-6')]);
  const plan = E.chooseWardenPlay(m.theirHand, m.terrains, m.memory, WARDENS[3], rng, 24, 30);
  ok('warden commits 3 distinct', new Set(plan.cards.map(c => c.id)).size === 3);
  ok('intent reads ember habit', (plan.intent.read || '').includes('Ember'));
  const hint = E.hintFor(m.myHand, m.terrains, plan.intent, m.mods);
  ok('hint gives 3 cards + arithmetic', hint.cards.length === 3 && hint.lines.length === 3);
  // Full UI match vs Pip with the hint bot, through the real actions.
  startMatch(0, 20261218);
  let guard = 0;
  const playRound = () => {
    if (ui.screen === 'settlement' || guard++ > 12) {
      ok('ui match reaches settlement', ui.screen === 'settlement');
      ok('stats recorded', ui.match.stats.lanesWon + ui.match.stats.lanesLost > 0);
      const passed = checks.every(c => c.startsWith('ok'));
      document.title = passed ? 'SELFTEST OK' : 'SELFTEST FAIL';
      const div = document.createElement('div');
      div.id = 'selftest-result';
      div.textContent = (passed ? 'SELFTEST OK ' : 'SELFTEST FAIL ') + checks.join(' | ');
      document.body.appendChild(div);
      return;
    }
    const h = E.hintFor(ui.match.myHand, ui.match.terrains, ui.intent, ui.match.mods);
    h.cards.forEach((card, lane) => { ui.selectedId = card.id; plant(lane); });
    actions.hint();
    reveal();
    setTimeout(playRound, 30);
  };
  playRound();
}

fitStage();
const shot = params.get('shot');
if (shot === 'cover') shotCover();
else if (shot === 'title') shotTitle();
else if (shot === 'victory') shotSettlement(true);
else if (shot === 'defeat') shotSettlement(false);
else draw();
if (params.has('selftest')) selfTest();
