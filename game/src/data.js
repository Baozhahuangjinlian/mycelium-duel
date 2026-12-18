// MYCELIUM data: suits on a counter wheel, 36 named spirit cards,
// four wardens of the clearing, lane terrains and campaign boons.

export const SUITS = {
  rain:  { id: 'rain',  name: 'Rain',  beats: 'ember', verb: 'douses',     color: '#4db8e8', deep: '#1668a0', shape: 'drop'  },
  ember: { id: 'ember', name: 'Ember', beats: 'spore', verb: 'burns',      color: '#ff9a3d', deep: '#b34a12', shape: 'flame' },
  spore: { id: 'spore', name: 'Spore', beats: 'root',  verb: 'colonises',  color: '#c792ff', deep: '#6d3bbd', shape: 'cap'   },
  root:  { id: 'root',  name: 'Root',  beats: 'rain',  verb: 'drinks',     color: '#7ed957', deep: '#2e7d32', shape: 'root'  },
};
export const SUIT_IDS = Object.keys(SUITS);
// Wheel order for display: rain -> ember -> spore -> root -> rain.
export const WHEEL = ['rain', 'ember', 'spore', 'root'];
export function counterOf(suit) { // the suit that beats `suit`
  return WHEEL[(WHEEL.indexOf(suit) + 3) % 4];
}

const NAMES = {
  rain:  ['Drizzle Imp', 'Puddle Sprite', 'Mist Walker', 'Brook Singer', 'Rain Herald',
          'Storm Cousin', 'Monsoon Aunt', 'Flood Elder', 'The First Rain'],
  ember: ['Spark Mite', 'Cinder Imp', 'Ash Dancer', 'Coal Sprite', 'Hearth Keeper',
          'Brand Herald', 'Pyre Cousin', 'Wildfire Aunt', 'The First Ember'],
  spore: ['Dust Mote', 'Spore Imp', 'Cap Sprite', 'Gill Singer', 'Bloom Herald',
          'Veil Dancer', 'Colony Cousin', 'Pale Aunt', 'The First Spore'],
  root:  ['Rootlet', 'Moss Imp', 'Fern Sprite', 'Bark Singer', 'Grove Keeper',
          'Deep Herald', 'Stone Cousin', 'Elderwood Aunt', 'The First Root'],
};

export function cardEffect(card) {
  const s = SUITS[card.suit];
  if (card.value === 1) return 'Sprout: lose its lane, gain a spore.';
  if (card.value === 9) return `Elder: ${s.verb} ${SUITS[s.beats].name} for +3.`;
  return `${s.name} ${s.verb} ${SUITS[s.beats].name}: +2.`;
}

// The full 36-card spirit deck: four suits, values 1-9.
export function spiritDeck() {
  const deck = [];
  for (const suit of SUIT_IDS)
    for (let value = 1; value <= 9; value++)
      deck.push({ id: `${suit}-${value}`, suit, value, name: NAMES[suit][value - 1] });
  return deck;
}

export const TERRAINS = [
  { id: 'fern',    name: 'Fern Hollow',  suit: 'root',  note: 'Root +1' },
  { id: 'ash',     name: 'Ash Bed',      suit: 'ember', note: 'Ember +1' },
  { id: 'puddle',  name: 'Puddle Ring',  suit: 'rain',  note: 'Rain +1' },
  { id: 'drift',   name: 'Spore Drift',  suit: 'spore', note: 'Spore +1' },
  { id: 'stone',   name: 'Stone Ring',   suit: null,    note: 'winner +1 dmg' },
  { id: 'firefly', name: 'Firefly Bank', suit: null,    note: 'combos +1 here' },
];

export const WARDENS = [
  { id: 'pip', name: 'PIP', title: 'the Toadstool Rascal', life: 20, skill: 0.25, stake: false,
    bias: 'spore', color: '#c792ff', quote: '“Bet you can’t catch a spore!”',
    trait: 'Plays for fun. Barely reads you.' },
  { id: 'sedge', name: 'SISTER SEDGE', title: 'Keeper of the Fern Hollow', life: 24, skill: 0.55, stake: false,
    bias: 'root', color: '#7ed957', quote: '“The roots remember every footstep.”',
    trait: 'Loves her terrain. Starts to read you.' },
  { id: 'jack', name: 'CINDER JACK', title: 'the Ash-Bed Gambler', life: 26, skill: 0.78, stake: true,
    bias: 'ember', color: '#ff9a3d', quote: '“Double or nothing, little sprout.”',
    trait: 'Stakes spores. Reads your favourite lane.' },
  { id: 'mother', name: 'MOTHER CAP', title: 'Warden of the Whole Clearing', life: 30, skill: 1.0, stake: true,
    bias: null, color: '#ff6b9d', quote: '“I have watched you grow. I know your habits.”',
    trait: 'Remembers everything. Counters your habits.' },
];

export const BOONS = [
  { id: 'heart',   name: 'Heartwood Charm', icon: '♥', text: '+6 max life and heal 6, every match.' },
  { id: 'wheel',   name: 'Sharper Wheel',   icon: '◎', text: 'Your counter bonus is +3 instead of +2.' },
  { id: 'hand',    name: 'Wide Cap',        icon: '✋', text: 'Draw up to 8 cards instead of 7.' },
  { id: 'stake',   name: 'Free Stake',      icon: '⬢', text: 'Staking a lane costs no spore.' },
  { id: 'terrain', name: 'Home Ground',     icon: '⌂', text: 'Terrain bonuses for you are +2.' },
  { id: 'combo',   name: 'Deep Network',    icon: '✦', text: 'All your combo bonuses are +1.' },
];

export const LANE_NAMES = ['LEFT', 'MIDDLE', 'RIGHT'];
export const MAX_ROUNDS = 8;
export const BASE_LIFE = 24;
