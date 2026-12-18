// MYCELIUM v2 — pure rules engine. No DOM: the same module drives the UI,
// the headless self-test and the balance simulation.

import {
  SUITS, SUIT_KEYS, CARDS, CARD_BY_ID, WARDENS, TERRAINS,
  PLAYER_LIFE, MAX_ROUNDS, HAND_SIZE, START_SPORES, TRAIL_CHARGES,
} from "./data.js";

export function mulberry32(seed) {
  let a = seed >>> 0;
  return function () {
    a |= 0; a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffledDeck(rng) {
  const deck = CARDS.map((c) => c.id);
  for (let i = deck.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [deck[i], deck[j]] = [deck[j], deck[i]];
  }
  return deck;
}

export function hasBoon(state, id) { return state.boons.includes(id); }

// Combo bonuses across the three committed cards, returned per lane index.
// BLOOM x3 same suit +4 each (boon: +5); suit pair +2 to the pair;
// run of 3 consecutive values +3 each; twin values +2 to the twins.
export function comboBonuses(cards, bloomBonus = 4) {
  const bonus = [0, 0, 0];
  const labels = [];
  const suits = cards.map((c) => c.suit);
  const values = cards.map((c) => c.value);
  if (suits[0] === suits[1] && suits[1] === suits[2]) {
    for (let i = 0; i < 3; i++) bonus[i] += bloomBonus;
    labels.push({ kind: "bloom", text: `${SUITS[suits[0]].name.toUpperCase()} BLOOM ×3 +${bloomBonus} each` });
  } else {
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (suits[i] === suits[j]) {
          bonus[i] += 2; bonus[j] += 2;
          labels.push({ kind: "pair", text: `${SUITS[suits[i]].name} pair +2` });
        }
      }
    }
  }
  const sorted = [...values].sort((a, b) => a - b);
  if (sorted[1] === sorted[0] + 1 && sorted[2] === sorted[1] + 1) {
    for (let i = 0; i < 3; i++) bonus[i] += 3;
    labels.push({ kind: "run", text: `Run ${sorted[0]}-${sorted[1]}-${sorted[2]} +3 each` });
  } else {
    for (let i = 0; i < 3; i++) {
      for (let j = i + 1; j < 3; j++) {
        if (values[i] === values[j]) {
          bonus[i] += 2; bonus[j] += 2;
          labels.push({ kind: "twin", text: `Twins (${values[i]} & ${values[j]}) +2` });
        }
      }
    }
  }
  return { bonus, labels };
}

// Full arithmetic for one lane, one side. Returns total + printable parts.
export function laneTotal(card, foeCard, comboBonus, terrain, counterBonus = 2) {
  const parts = [`${card.value}`];
  let total = card.value;
  if (SUITS[card.suit].beats === foeCard.suit) {
    const c = card.value === 9 ? counterBonus + 1 : counterBonus;
    total += c;
    parts.push(`+${c} counter`);
  }
  if (comboBonus) { total += comboBonus; parts.push(`+${comboBonus} combo`); }
  if (terrain && terrain.suit === card.suit && terrain.bonus) {
    total += terrain.bonus;
    parts.push(`+${terrain.bonus} ${terrain.name}`);
  }
  return { total, text: `${parts.join(" ")} = ${total}` };
}

export function newMatch(wardenIndex, boons = [], seed = 1) {
  const rng = mulberry32(seed);
  const warden = WARDENS[wardenIndex];
  const handSize = HAND_SIZE + (boons.includes("hand") ? 1 : 0);
  const state = {
    wardenIndex, warden, boons: [...boons], seed, rng,
    round: 1, maxRounds: MAX_ROUNDS,
    playerLife: PLAYER_LIFE + (boons.includes("heart") ? 4 : 0),
    wardenLife: warden.life,
    playerDeck: shuffledDeck(rng), wardenDeck: shuffledDeck(rng),
    playerHand: [], wardenHand: [],
    spores: START_SPORES + (boons.includes("pouch") ? 2 : 0),
    trailCharges: TRAIL_CHARGES + (boons.includes("trail") ? 1 : 0),
    trailsLaid: 0,
    // Her memory: per lane, counts of the suits she believes you plant there.
    memory: [ {}, {}, {} ],
    terrains: [], history: [], over: false, winner: null,
    stats: { lanesWon: 0, lanesLost: 0, lanesTied: 0, combos: 0, stakes: 0, damageDealt: 0, damageTaken: 0 },
  };
  drawUp(state, "player", handSize);
  drawUp(state, "warden", HAND_SIZE);
  state.terrains = rollTerrains(rng);
  return state;
}

function drawUp(state, side, size) {
  const deck = side === "player" ? state.playerDeck : state.wardenDeck;
  const hand = side === "player" ? state.playerHand : state.wardenHand;
  while (hand.length < size && deck.length) hand.push(deck.pop());
}

export function rollTerrains(rng) {
  const pool = [...TERRAINS];
  const out = [];
  for (let i = 0; i < 3; i++) out.push(pool.splice(Math.floor(rng() * pool.length), 1)[0]);
  return out;
}

// What she expects you to plant in each lane (null = no read yet).
export function herRead(state) {
  return state.memory.map((lane) => {
    let best = null, bestN = 0;
    for (const suit of SUIT_KEYS) {
      const n = lane[suit] || 0;
      if (n > bestN) { best = suit; bestN = n; }
    }
    return best ? { suit: best, count: bestN } : null;
  });
}

// Score a candidate 3-card lane assignment for `side` against a prediction
// of the foe: foeSuits[lane] (may be null) and foeValue (expected value).
function evaluateAssignment(state, side, cards, foeSuits, foeValue) {
  const bloom = side === "player" && hasBoon(state, "bloom") ? 5 : 4;
  const counter = side === "player" && hasBoon(state, "elder") ? 3 : 2;
  const { bonus, labels } = comboBonuses(cards, bloom);
  let score = 0;
  for (let lane = 0; lane < 3; lane++) {
    const card = cards[lane];
    const foeSuit = foeSuits[lane];
    let mine = card.value + bonus[lane];
    if (state.terrains[lane].suit === card.suit) mine += state.terrains[lane].bonus;
    let foe = foeValue;
    if (foeSuit) {
      if (SUITS[card.suit].beats === foeSuit) mine += card.value === 9 ? counter + 1 : counter;
      if (SUITS[foeSuit].beats === card.suit) foe += 2;
    }
    const diff = mine - foe;
    // Damage is what counts; a small bonus for winning the lane outright,
    // and keep a little value in hand economy (don't burn elders for nothing).
    score += diff > 0 ? diff * 1.6 + 1.2 : diff * 1.6;
    score -= card.value * 0.04;
  }
  if (labels.length) score += 0.6;
  return score;
}

function allAssignments(handIds) {
  const out = [];
  const n = handIds.length;
  for (let i = 0; i < n; i++) for (let j = 0; j < n; j++) for (let k = 0; k < n; k++) {
    if (i === j || j === k || i === k) continue;
    out.push([handIds[i], handIds[j], handIds[k]]);
  }
  return out;
}

// The warden picks her three cards: she counters the suits her memory
// expects, with skill controlling how close to optimal (and how much she
// trusts her memory) she plays.
export function wardenPick(state) {
  const read = herRead(state);
  const foeSuits = read.map((r, lane) => {
    if (!r) return null;
    // Trust in memory scales with warden and with how often she's seen it.
    const trust = Math.min(0.95, state.warden.memoryWeight * (0.35 + 0.22 * r.count));
    return state.rng() < trust ? r.suit : null;
  });
  const cands = allAssignments(state.wardenHand).map((ids) => ({
    ids, score: evaluateAssignment(state, "warden", ids.map((id) => CARD_BY_ID[id]), foeSuits, 5.2),
  }));
  cands.sort((a, b) => b.score - a.score);
  // Skill: probability of taking the true best; otherwise sample near the top.
  const skill = state.warden.skill;
  let pick;
  if (state.rng() < skill) pick = cands[0];
  else {
    const span = Math.max(2, Math.floor(cands.length * (1 - skill) * 0.5));
    pick = cands[Math.floor(Math.pow(state.rng(), 1.6) * span)];
  }
  return pick.ids;
}

// Greedy hint/bot for the player: optimises against her telegraphed intent
// (she brings the counter to what she expects) at an expected value.
export function hintPick(state) {
  const read = herRead(state);
  const foeSuits = read.map((r) => (r ? SUITS[r.suit].beatenBy : state.warden.suit));
  let best = null;
  for (const ids of allAssignments(state.playerHand)) {
    const cards = ids.map((id) => CARD_BY_ID[id]);
    const score = evaluateAssignment(state, "player", cards, foeSuits, 5.2);
    if (!best || score > best.score) best = { ids, score, cards };
  }
  const bloom = hasBoon(state, "bloom") ? 5 : 4;
  const { bonus, labels } = comboBonuses(best.cards, bloom);
  const lines = best.cards.map((card, lane) => {
    const foeSuit = foeSuits[lane];
    const parts = [`${card.value}`];
    let total = card.value;
    if (SUITS[card.suit].beats === foeSuit) {
      const c = card.value === 9 ? (hasBoon(state, "elder") ? 4 : 3) : (hasBoon(state, "elder") ? 3 : 2);
      total += c; parts.push(`+${c} counter`);
    }
    if (bonus[lane]) { total += bonus[lane]; parts.push(`+${bonus[lane]} combo`); }
    if (state.terrains[lane].suit === card.suit && state.terrains[lane].bonus) {
      total += state.terrains[lane].bonus; parts.push(`+${state.terrains[lane].bonus} terrain`);
    }
    return `Lane ${["I", "II", "III"][lane]}: ${card.name} ${parts.join(" ")} = ${total} vs her expected ${SUITS[foeSuit].name}`;
  });
  return { ids: best.ids, lines, labels };
}

// Resolve one round. playerIds/wardenIds are lane-ordered card ids.
// opts: { stakeLane: -1|0|1|2, falseTrail: bool }
export function resolveRound(state, playerIds, wardenIds, opts = {}) {
  const stakeLane = opts.stakeLane ?? -1;
  const falseTrail = !!opts.falseTrail && state.trailCharges > 0;
  const pCards = playerIds.map((id) => CARD_BY_ID[id]);
  const wCards = wardenIds.map((id) => CARD_BY_ID[id]);
  const pCombo = comboBonuses(pCards, hasBoon(state, "bloom") ? 5 : 4);
  const wCombo = comboBonuses(wCards, 4);
  const pCounter = hasBoon(state, "elder") ? 3 : 2;
  const lanes = [];
  let damageToWarden = 0, damageToPlayer = 0;
  for (let lane = 0; lane < 3; lane++) {
    const p = laneTotal(pCards[lane], wCards[lane], pCombo.bonus[lane], state.terrains[lane], pCounter);
    const w = laneTotal(wCards[lane], pCards[lane], wCombo.bonus[lane], state.terrains[lane], 2);
    const staked = lane === stakeLane;
    let dmg = 0, winner = "tie";
    if (p.total > w.total) { winner = "player"; dmg = (p.total - w.total) * (staked ? 2 : 1); damageToWarden += dmg; }
    else if (w.total > p.total) { winner = "warden"; dmg = (w.total - p.total) * (staked ? 2 : 1); damageToPlayer += dmg; }
    lanes.push({ lane, pCard: pCards[lane], wCard: wCards[lane], p, w, winner, dmg, staked,
                 terrain: state.terrains[lane] });
    if (winner === "player") state.stats.lanesWon++;
    else if (winner === "warden") state.stats.lanesLost++;
    else state.stats.lanesTied++;
    // Sprouts: a value-1 spirit that loses its lane returns a spore.
    if (winner === "warden" && pCards[lane].value === 1) state.spores++;
  }
  if (stakeLane >= 0) { state.spores = Math.max(0, state.spores - 1); state.stats.stakes++; }
  if (pCombo.labels.length) state.stats.combos++;
  state.stats.damageDealt += damageToWarden;
  state.stats.damageTaken += damageToPlayer;
  state.wardenLife -= damageToWarden;
  state.playerLife -= damageToPlayer;

  // Her memory updates AFTER the reveal — this is what a false trail poisons.
  // Normally she records the suit you planted; on a false trail she records
  // the suit that BEATS it, so her future counter aims at a phantom habit.
  const recorded = pCards.map((card, lane) => {
    const suit = falseTrail ? SUITS[card.suit].beatenBy : card.suit;
    state.memory[lane][suit] = (state.memory[lane][suit] || 0) + 1;
    return suit;
  });
  if (falseTrail) { state.trailCharges--; state.trailsLaid++; }

  // Hands: committed cards leave, draw back up.
  state.playerHand = state.playerHand.filter((id) => !playerIds.includes(id));
  state.wardenHand = state.wardenHand.filter((id) => !wardenIds.includes(id));
  const handSize = HAND_SIZE + (hasBoon(state, "hand") ? 1 : 0);
  drawUp(state, "player", handSize);
  drawUp(state, "warden", HAND_SIZE);

  const record = {
    round: state.round, lanes, pCombo: pCombo.labels, wCombo: wCombo.labels,
    damageToWarden, damageToPlayer, falseTrail, recorded,
    playerLife: state.playerLife, wardenLife: state.wardenLife,
    swing: damageToWarden - damageToPlayer,
  };
  state.history.push(record);
  state.round++;
  state.terrains = rollTerrains(state.rng);

  if (state.wardenLife <= 0 || state.playerLife <= 0 || state.round > state.maxRounds) {
    state.over = true;
    state.winner = state.wardenLife <= 0 && state.playerLife > 0 ? "player"
      : state.playerLife <= 0 && state.wardenLife > 0 ? "warden"
      : state.playerLife > state.wardenLife ? "player"
      : state.wardenLife > state.playerLife ? "warden" : "draw";
  }
  return record;
}

export function turningPoint(state) {
  if (!state.history.length) return null;
  return [...state.history].sort((a, b) => Math.abs(b.swing) - Math.abs(a.swing))[0];
}
