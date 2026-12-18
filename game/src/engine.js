// MYCELIUM rules engine: three hidden lanes, a four-suit counter wheel,
// visible combo arithmetic, a warden that remembers how you play.
// Pure functions only — the same code drives the game, the hint, the
// warden AI and the headless balance simulation.

import { SUITS, SUIT_IDS, TERRAINS, MAX_ROUNDS, counterOf, spiritDeck } from './data.js';

export function makeRng(seed) {
  let a = (seed >>> 0) || 1;
  return () => {
    a |= 0; a = (a + 0x6D2B79F5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

export function shuffled(deck, rng) {
  const d = deck.slice();
  for (let i = d.length - 1; i > 0; i--) {
    const j = Math.floor(rng() * (i + 1));
    [d[i], d[j]] = [d[j], d[i]];
  }
  return d;
}

export const DEFAULT_MODS = { counter: 2, terrain: 1, combo: 0, handSize: 7, stakeFree: false, lifeBonus: 0 };

// Combo bonuses across the three cards one side commits this round.
// Returns per-lane bonus plus the labels that explain it.
export function comboInfo(cards, mods = DEFAULT_MODS) {
  const bonus = [0, 0, 0];
  const labels = [];
  const bySuit = {}, byValue = {};
  cards.forEach((c, i) => {
    (bySuit[c.suit] ||= []).push(i);
    (byValue[c.value] ||= []).push(i);
  });
  for (const [suit, lanes] of Object.entries(bySuit)) {
    if (lanes.length === 3) {
      const b = 4 + mods.combo;
      lanes.forEach(i => bonus[i] += b);
      labels.push({ name: `${SUITS[suit].name.toUpperCase()} BLOOM ×3`, bonus: b, lanes });
    } else if (lanes.length === 2) {
      const b = 2 + mods.combo;
      lanes.forEach(i => bonus[i] += b);
      labels.push({ name: `${SUITS[suit].name} pair`, bonus: b, lanes });
    }
  }
  const values = cards.map(c => c.value).sort((x, y) => x - y);
  if (values[1] === values[0] + 1 && values[2] === values[1] + 1) {
    const b = 3 + mods.combo;
    [0, 1, 2].forEach(i => bonus[i] += b);
    labels.push({ name: 'MYCELIAL RUN', bonus: b, lanes: [0, 1, 2] });
  }
  for (const lanes of Object.values(byValue)) {
    if (lanes.length === 2) {
      const b = 2 + mods.combo;
      lanes.forEach(i => bonus[i] += b);
      labels.push({ name: 'Twin Caps', bonus: b, lanes });
    }
  }
  return { bonus, labels };
}

// One lane's power for `card` against `foe`, with every term named so the
// table can show the arithmetic: 7 +2 counter +3 bloom = 12.
export function lanePower(card, foe, terrain, comboBonus, mods = DEFAULT_MODS) {
  const terms = [{ label: `${card.value}`, amount: card.value }];
  let total = card.value;
  if (SUITS[card.suit].beats === foe.suit) {
    const b = card.value === 9 ? Math.max(3, mods.counter) : mods.counter;
    terms.push({ label: `+${b} ${SUITS[card.suit].verb}`, amount: b });
    total += b;
  }
  if (terrain.suit === card.suit) {
    terms.push({ label: `+${mods.terrain} ground`, amount: mods.terrain });
    total += mods.terrain;
  }
  if (comboBonus) {
    const b = comboBonus + (terrain.id === 'firefly' ? 1 : 0);
    terms.push({ label: `+${b} combo`, amount: b });
    total += b;
  }
  return { total, terms };
}

// Resolve a full round. stakeLane doubles that lane's damage both ways;
// rivalStakeLane does the same for the warden's wager.
export function resolveRound(mine, theirs, terrains, stakeLane = -1, rivalStakeLane = -1,
                             myMods = DEFAULT_MODS, theirMods = DEFAULT_MODS) {
  const myCombo = comboInfo(mine, myMods);
  const theirCombo = comboInfo(theirs, theirMods);
  const lanes = mine.map((card, i) => {
    const foe = theirs[i], terrain = terrains[i];
    const a = lanePower(card, foe, terrain, myCombo.bonus[i], myMods);
    const b = lanePower(foe, card, terrain, theirCombo.bonus[i], theirMods);
    let damage = Math.abs(a.total - b.total);
    if (damage > 0 && terrain.id === 'stone') damage += 1;
    const staked = i === stakeLane || i === rivalStakeLane;
    if (staked) damage *= 2;
    return {
      lane: i, mine: card, theirs: foe, terrain,
      myPower: a, theirPower: b, damage, staked,
      winner: a.total > b.total ? 'me' : a.total < b.total ? 'them' : 'draw',
    };
  });
  return { lanes, myCombo, theirCombo };
}

export function pickTerrains(rng) {
  return shuffled(TERRAINS, rng).slice(0, 3);
}

// --- The warden's memory of how you play -------------------------------
// memory[lane][suit] = times you committed that suit there.
export function emptyMemory() {
  return [0, 1, 2].map(() => Object.fromEntries(SUIT_IDS.map(s => [s, 0])));
}
export function remember(memory, cards) {
  cards.forEach((c, i) => memory[i][c.suit]++);
}
export function favouriteInLane(memory, lane) {
  let best = null, count = 0, total = 0;
  for (const suit of SUIT_IDS) {
    total += memory[lane][suit];
    if (memory[lane][suit] > count) { count = memory[lane][suit]; best = suit; }
  }
  return total >= 2 && count >= 2 ? { suit: best, count, total } : null;
}
export function memorySummary(memory) {
  const reads = [];
  for (let lane = 0; lane < 3; lane++) {
    const fav = favouriteInLane(memory, lane);
    if (fav) reads.push({ lane, ...fav });
  }
  return reads;
}

// Expected power of the card you will commit to a lane, as the warden
// models it: average value 5, suit drawn from its memory of you.
function expectedPlayerPower(memory, lane, foeCard, terrain, skill) {
  let suitWeights = SUIT_IDS.map(s => 1 + skill * 2.2 * (memory[lane][s] || 0));
  const sum = suitWeights.reduce((x, y) => x + y, 0);
  suitWeights = suitWeights.map(w => w / sum);
  let expected = 5; // average committed value, plus combo expectation below
  SUIT_IDS.forEach((suit, i) => {
    if (SUITS[suit].beats === foeCard.suit) expected += 2 * suitWeights[i];
    if (terrain.suit === suit) expected += 1 * suitWeights[i];
  });
  return expected + 1.1; // typical combo share
}

// The warden commits three cards from its hand. It enumerates every
// assignment, scores expected damage against its model of you (memory
// included), and blurs the choice by its skill: Pip guesses, Mother Cap
// does not. Returns the assignment and an honest intent telegraph.
export function chooseWardenPlay(hand, terrains, memory, warden, rng, myLife, theirLife) {
  const options = [];
  for (let a = 0; a < hand.length; a++)
    for (let b = 0; b < hand.length; b++) if (b !== a)
      for (let c = 0; c < hand.length; c++) if (c !== a && c !== b) {
        const cards = [hand[a], hand[b], hand[c]];
        const combo = comboInfo(cards);
        let score = 0;
        cards.forEach((card, lane) => {
          const mine = card.value
            + (terrainBonus(card, terrains[lane]))
            + combo.bonus[lane]
            + counterExpectation(card, memory, lane, warden.skill);
          const yours = expectedPlayerPower(memory, lane, card, terrains[lane], warden.skill);
          const diff = mine - yours;
          // Winning a lane by a little beats wasting a 9: value damage,
          // penalise overkill, fear losing big.
          score += diff > 0 ? Math.min(diff, 6) : diff * 1.25;
          if (warden.bias === card.suit) score += 0.15;
        });
        options.push({ cards, score });
      }
  options.sort((x, y) => y.score - x.score);
  const spread = Math.max(1, Math.round((1 - warden.skill) * 14));
  const pick = options[Math.floor(Math.pow(rng(), 1.6) * Math.min(spread, options.length))];
  const cards = pick.cards;
  // Stake the lane it likes best, if this warden gambles.
  let stakeLane = -1;
  if (warden.stake) {
    let best = -Infinity;
    cards.forEach((card, lane) => {
      const edge = card.value - expectedPlayerPower(memory, lane, card, terrains[lane], warden.skill);
      if (edge > best) { best = edge; stakeLane = lane; }
    });
    if (best < 1.5) stakeLane = -1;
  }
  return { cards, stakeLane, intent: intentFor(cards, memory, warden) };
}
function terrainBonus(card, terrain) { return terrain.suit === card.suit ? 1 : 0; }
function counterExpectation(card, memory, lane, skill) {
  const weights = SUIT_IDS.map(s => 1 + skill * 2.2 * (memory[lane][s] || 0));
  const sum = weights.reduce((x, y) => x + y, 0);
  const prey = SUITS[card.suit].beats;
  return 2 * weights[SUIT_IDS.indexOf(prey)] / sum;
}

// What the table tells you before you commit: where she stacks, and what
// she has read in you. Honest by construction — it names her real plan's
// strongest lane and her real memory.
export function intentFor(cards, memory, warden) {
  const strongest = cards.indexOf(cards.reduce((m, c) => c.value > m.value ? c : m, cards[0]));
  const reads = memorySummary(memory);
  const laneWord = ['the left lane', 'the middle lane', 'the right lane'][strongest];
  let read = null;
  if (reads.length) {
    const r = reads.sort((x, y) => y.count - x.count)[0];
    const laneName = ['left', 'middle', 'right'][r.lane];
    read = `you keep planting ${SUITS[r.suit].name} on the ${laneName} (${r.count}×) — she brings ${SUITS[counterOf(r.suit)].name}`;
  }
  return {
    stackLane: strongest,
    stackSuit: cards[strongest].suit,
    text: `${warden.name} stacks ${laneWord}`,
    read,
  };
}

// Your hint: arithmetic, not orders. Scores every assignment against the
// telegraphed intent (stacked lane is strong, others are average) and
// explains the best one's lanes.
export function hintFor(hand, terrains, intent, mods = DEFAULT_MODS) {
  const expected = [0, 1, 2].map(lane => ({
    value: lane === intent.stackLane ? 7.5 : 4.5,
    suit: lane === intent.stackLane ? intent.stackSuit : null,
  }));
  let best = null;
  for (let a = 0; a < hand.length; a++)
    for (let b = 0; b < hand.length; b++) if (b !== a)
      for (let c = 0; c < hand.length; c++) if (c !== a && c !== b) {
        const cards = [hand[a], hand[b], hand[c]];
        const combo = comboInfo(cards, mods);
        let score = 0;
        const lines = cards.map((card, lane) => {
          let power = card.value + combo.bonus[lane] + terrainBonus(card, terrains[lane]) * (mods.terrain - 1 + 1);
          if (expected[lane].suit && SUITS[card.suit].beats === expected[lane].suit) power += mods.counter;
          const foe = expected[lane].value + 1.1;
          const diff = power - foe;
          score += diff > 0 ? Math.min(diff, 6) : diff * 1.25;
          return `${['L', 'M', 'R'][lane]} ${card.name} ${card.value}` +
            (combo.bonus[lane] ? `+${combo.bonus[lane]} combo` : '') +
            ` ≈ ${Math.round(power)} vs ~${Math.round(foe)}`;
        });
        if (!best || score > best.score) best = { cards, score, lines, combo };
      }
  return best;
}

// A full match state, used by the game and the balance simulation alike.
export function newMatch(warden, mods, rng) {
  const draw = (deck, n) => deck.splice(0, n);
  const myDeck = shuffled(spiritDeck(), rng);
  const theirDeck = shuffled(spiritDeck(), rng);
  return {
    warden, mods, rng, round: 1, phase: 'place',
    myLife: 24 + mods.lifeBonus, theirLife: warden.life,
    myMaxLife: 24 + mods.lifeBonus, theirMaxLife: warden.life,
    myHand: draw(myDeck, mods.handSize), theirHand: draw(theirDeck, 7),
    myDeck, theirDeck, myDiscard: [], theirDiscard: [],
    terrains: pickTerrains(rng), memory: emptyMemory(),
    spores: 2, history: [], stats: { lanesWon: 0, lanesLost: 0, biggestHit: 0, combos: 0, stakesWon: 0, stakesLost: 0 },
  };
}

export function refill(match) {
  const drawTo = (hand, deck, discard, n) => {
    while (hand.length < n) {
      if (!deck.length) { deck.push(...shuffled(discard.splice(0), match.rng)); }
      if (!deck.length) break;
      hand.push(deck.pop());
    }
  };
  drawTo(match.myHand, match.myDeck, match.myDiscard, match.mods.handSize);
  drawTo(match.theirHand, match.theirDeck, match.theirDiscard, 7);
}

export function matchWinner(match) {
  if (match.theirLife <= 0 && match.myLife > 0) return 'me';
  if (match.myLife <= 0 && match.theirLife > 0) return 'them';
  if (match.myLife <= 0 && match.theirLife <= 0) return match.myLife >= match.theirLife ? 'me' : 'them';
  if (match.round > MAX_ROUNDS) return match.myLife > match.theirLife ? 'me' : match.myLife < match.theirLife ? 'them' : 'draw';
  return null;
}
