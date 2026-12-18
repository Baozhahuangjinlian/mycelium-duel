// MYCELIUM v2 — static game data: suits, the 36 named spirits, wardens, boons.

export const SUITS = {
  rain:  { key: "rain",  name: "Rain",  verb: "douses",     beats: "ember", beatenBy: "root",
           color: "#3fa7d6", deep: "#14506e", pale: "#cdeffb", glyph: "droplet" },
  ember: { key: "ember", name: "Ember", verb: "burns",      beats: "spore", beatenBy: "rain",
           color: "#e4572e", deep: "#7c2410", pale: "#ffd9c4", glyph: "flame" },
  spore: { key: "spore", name: "Spore", verb: "colonises",  beats: "root",  beatenBy: "ember",
           color: "#8e5bb5", deep: "#43245e", pale: "#ecd9ff", glyph: "cap" },
  root:  { key: "root",  name: "Root",  verb: "drinks",     beats: "rain",  beatenBy: "spore",
           color: "#4c9a52", deep: "#1e4d26", pale: "#d3f2cf", glyph: "tree" },
};
export const SUIT_KEYS = ["rain", "ember", "spore", "root"];

// One named spirit per suit per value 1..9. Value 9 = elder (counters for +3),
// value 1 = sprout (gains a spore when its lane is lost).
const NAMES = {
  rain:  ["Pipkin", "Drizzle", "Puddle", "Brooklet", "Shower", "Cascade", "Monsoon", "Deluge", "Grandmother Rain"],
  ember: ["Sparklet", "Cinder", "Kindling", "Bonfire", "Wildfire", "Pyre", "Furnace", "Inferno", "Grandfather Ember"],
  spore: ["Button", "Puffball", "Inkcap", "Morel", "Chanterelle", "Fly Agaric", "Deathcap", "Truffle King", "Mother of Caps"],
  root:  ["Seedling", "Sapling", "Bramble", "Hazel", "Rowan", "Oakheart", "Ironwood", "Worldroot", "Oldest Tree"],
};

function effectLine(suit, value) {
  const s = SUITS[suit];
  if (value === 9) return `Elder: ${s.verb} ${SUITS[s.beats].name} for +3`;
  if (value === 1) return "Sprout: lose lane, gain 1 spore";
  return `${s.verb} ${SUITS[s.beats].name} +2`;
}

export const CARDS = [];
for (const suit of SUIT_KEYS) {
  for (let value = 1; value <= 9; value++) {
    CARDS.push({
      id: `${suit}-${value}`,
      suit,
      value,
      name: NAMES[suit][value - 1],
      effect: effectLine(suit, value),
    });
  }
}
export const CARD_BY_ID = Object.fromEntries(CARDS.map((c) => [c.id, c]));

export const WARDENS = [
  { id: "pip",    name: "PIP",         title: "the Puddle Imp",      suit: "rain",
    life: 29, skill: 0.35, memoryWeight: 0.5,
    blurb: "Barely remembers yesterday. A gentle first lesson.",
    taunt: "I wrote your habits on a leaf. It got wet." },
  { id: "sedge",  name: "SISTER SEDGE", title: "Keeper of the Fen",  suit: "root",
    life: 34, skill: 0.55, memoryWeight: 0.8,
    blurb: "Counts your plantings like rosary beads.",
    taunt: "Three lanes, child. I have seen all your favourites." },
  { id: "jack",   name: "CINDER JACK",  title: "the Ash Gambler",    suit: "ember",
    life: 36, skill: 0.75, memoryWeight: 1.1,
    blurb: "Bets on your habits — and usually collects.",
    taunt: "You always feed the middle lane. Everyone does." },
  { id: "mother", name: "MOTHER CAP",   title: "First of the Mycelium", suit: "spore",
    life: 38, skill: 0.92, memoryWeight: 1.5,
    blurb: "She is the network. Every card you plant, she feels.",
    taunt: "Plant, little gardener. I am already underneath." },
];

export const BOONS = [
  { id: "heart",  name: "Heartwood Charm", text: "+4 life every match", icon: "heart" },
  { id: "pouch",  name: "Deep Spore Pouch", text: "Start with +2 spores to stake", icon: "pouch" },
  { id: "trail",  name: "Third False Trail", text: "+1 false-trail charge per match", icon: "trail" },
  { id: "bloom",  name: "Bloom Sigil", text: "BLOOM (3 of a suit) gives +5, not +4", icon: "bloom" },
  { id: "elder",  name: "Elder's Respect", text: "Your counters give +3 (elders +4)", icon: "elder" },
  { id: "hand",   name: "Wide Basket", text: "Hold 8 cards instead of 7", icon: "basket" },
];

// Rotating lane terrains: one per lane, re-drawn each round.
export const TERRAINS = [
  { id: "wet",    name: "Wet Hollow",   suit: "rain",  bonus: 1, text: "Rain +1" },
  { id: "ash",    name: "Ash Bed",      suit: "ember", bonus: 1, text: "Ember +1" },
  { id: "loam",   name: "Rich Loam",    suit: "spore", bonus: 1, text: "Spore +1" },
  { id: "grove",  name: "Old Grove",    suit: "root",  bonus: 1, text: "Root +1" },
  { id: "still",  name: "Still Air",    suit: null,    bonus: 0, text: "no bonus" },
];

export const LANE_NAMES = ["I · West Hollow", "II · The Crossing", "III · East Rise"];
export const PLAYER_LIFE = 30;
export const MAX_ROUNDS = 8;
export const HAND_SIZE = 7;
export const START_SPORES = 2;
export const TRAIL_CHARGES = 2;
