// Procedural spirit art: every one of the 36 cards is drawn as an SVG
// mushroom spirit — cap shape and colour by suit, spots and stature by
// value, a suit emblem (drop / flame / cap / root) told by shape as well
// as colour, so suits read at thumbnail size and for colour-blind eyes.

import { SUITS } from './data.js';

function hash(text) {
  let h = 2166136261;
  for (const ch of text) { h ^= ch.charCodeAt(0); h = Math.imul(h, 16777619); }
  return () => { h = Math.imul(h ^ (h >>> 15), 2246822519); return ((h ^ (h >>> 13)) >>> 0) / 4294967296; };
}

export function suitEmblem(suit, size = 22) {
  const c = SUITS[suit].color;
  const paths = {
    rain: `<path d="M12 2 C12 2 5 10 5 15 a7 7 0 0 0 14 0 C19 10 12 2 12 2Z" fill="${c}"/>`,
    ember: `<path d="M12 2 C14 7 19 9 19 15 a7 7 0 0 1 -14 0 C5 11 8 8 10 5 C10 8 11 9 12 10 C11 7 11 4 12 2Z" fill="${c}"/>`,
    spore: `<path d="M3 13 a9 8 0 0 1 18 0 Z" fill="${c}"/><rect x="9" y="13" width="6" height="8" rx="3" fill="#f3e5cf"/>`,
    root: `<path d="M12 3 v7 M12 10 C9 13 6 14 4 19 M12 10 c0 4 -1 7 -3 11 M12 10 c3 3 6 4 8 9 M12 10 c0 5 1 8 3 11" stroke="${c}" stroke-width="3" fill="none" stroke-linecap="round"/>`,
  };
  return `<svg class="emblem" width="${size}" height="${size}" viewBox="0 0 24 24" aria-hidden="true">${paths[suit]}</svg>`;
}

// A spirit portrait for one card. Elders (9) wear a halo ring, sprouts
// (1) are small and wide-eyed; spot count grows with value.
export function spiritArt(card) {
  const s = SUITS[card.suit];
  const rnd = hash(card.id);
  const v = card.value;
  const capW = 34 + v * 2.4;            // grander caps for grander spirits
  const capY = 46 - v * 1.1;
  const spots = Array.from({ length: Math.min(v, 7) }, () => {
    const x = 50 + (rnd() - 0.5) * capW * 1.25;
    const y = capY + rnd() * 13;
    const r = 2 + rnd() * 3.4;
    return `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="${r.toFixed(1)}" fill="#fff8ec" opacity="0.85"/>`;
  }).join('');
  const eyeY = capY + 30;
  const elder = v === 9
    ? `<circle cx="50" cy="52" r="40" fill="none" stroke="${s.color}" stroke-width="2.5" stroke-dasharray="5 6" opacity="0.9"/>` : '';
  const sprout = v === 1
    ? `<path d="M50 ${capY - 8} q-2 -10 -12 -12 M50 ${capY - 8} q2 -10 12 -12" stroke="#7ed957" stroke-width="3" fill="none" stroke-linecap="round"/>` : '';
  const accessory = {
    rain: `<path d="M22 18 q3 8 0 12 M78 14 q3 8 0 12 M64 8 q3 8 0 12" stroke="${s.color}" stroke-width="3" fill="none" stroke-linecap="round" opacity="0.8"/>`,
    ember: `<circle cx="24" cy="24" r="3" fill="${s.color}"/><circle cx="78" cy="18" r="2.4" fill="${s.color}"/><circle cx="68" cy="32" r="2" fill="#ffd166"/>`,
    spore: `<circle cx="22" cy="30" r="2.6" fill="${s.color}" opacity="0.8"/><circle cx="80" cy="26" r="3.2" fill="${s.color}" opacity="0.7"/><circle cx="72" cy="12" r="2" fill="#e9dcff"/>`,
    root: `<path d="M18 92 q6 -10 2 -20 M82 92 q-6 -10 -2 -20" stroke="${s.color}" stroke-width="3.5" fill="none" stroke-linecap="round"/>`,
  }[card.suit];
  return `<svg class="spirit" viewBox="0 0 100 100" aria-hidden="true">
    <defs><radialGradient id="g-${card.id}" cx="50%" cy="34%" r="75%">
      <stop offset="0%" stop-color="${s.color}" stop-opacity="0.5"/>
      <stop offset="100%" stop-color="${s.deep}" stop-opacity="0.12"/>
    </radialGradient></defs>
    <rect width="100" height="100" fill="url(#g-${card.id})"/>
    ${elder}${accessory}
    <path d="M38 96 q2 -26 6 -38 h12 q4 12 6 38 q-12 5 -24 0Z" fill="#f3e5cf"/>
    <ellipse cx="50" cy="${capY + 15}" rx="${capW}" ry="17" fill="${s.deep}"/>
    <path d="M${50 - capW} ${capY + 15} a${capW} ${17 + v} 0 0 1 ${capW * 2} 0 Z" fill="${s.color}"/>
    ${spots}${sprout}
    <circle cx="43" cy="${eyeY}" r="${v === 1 ? 3.6 : 2.8}" fill="#243020"/>
    <circle cx="57" cy="${eyeY}" r="${v === 1 ? 3.6 : 2.8}" fill="#243020"/>
    <circle cx="44" cy="${eyeY - 1}" r="1" fill="#fff"/><circle cx="58" cy="${eyeY - 1}" r="1" fill="#fff"/>
    <path d="M45 ${eyeY + 8} q5 ${v >= 7 ? 2 : 4} 10 0" stroke="#243020" stroke-width="2.2" fill="none" stroke-linecap="round"/>
    <circle cx="36" cy="${eyeY + 6}" r="3.4" fill="#ff9d9d" opacity="0.55"/>
    <circle cx="64" cy="${eyeY + 6}" r="3.4" fill="#ff9d9d" opacity="0.55"/>
  </svg>`;
}

// A warden portrait: a bigger, moodier spirit in the warden's colour.
export function wardenArt(warden, size = 84) {
  const rnd = hash(warden.id);
  const spots = Array.from({ length: 9 }, () =>
    `<circle cx="${(20 + rnd() * 60).toFixed(0)}" cy="${(18 + rnd() * 22).toFixed(0)}" r="${(2.5 + rnd() * 4).toFixed(1)}" fill="#fff8ec" opacity="0.8"/>`).join('');
  const crown = warden.id === 'mother'
    ? `<path d="M32 16 l6 -10 6 8 6 -12 6 12 6 -8 6 10 q-18 6 -36 0Z" fill="#ffd166"/>` : '';
  return `<svg class="warden-art" width="${size}" height="${size}" viewBox="0 0 100 100" aria-hidden="true">
    <circle cx="50" cy="50" r="48" fill="${warden.color}" opacity="0.18"/>
    <path d="M34 98 q3 -30 7 -44 h18 q4 14 7 44 q-16 6 -32 0Z" fill="#f3e5cf"/>
    <path d="M6 44 a44 34 0 0 1 88 0 Z" fill="${warden.color}"/>
    ${spots}${crown}
    <circle cx="41" cy="66" r="3.4" fill="#243020"/><circle cx="59" cy="66" r="3.4" fill="#243020"/>
    <path d="M43 78 q7 ${warden.id === 'pip' ? 6 : 3} 14 0" stroke="#243020" stroke-width="2.6" fill="none" stroke-linecap="round"/>
  </svg>`;
}

// The counter wheel: four suits in a ring, arrows naming each verb.
export function counterWheel(size = 168) {
  const pos = { rain: [50, 16], ember: [81, 50], spore: [50, 81], root: [19, 50] };
  const order = ['rain', 'ember', 'spore', 'root'];
  const arrows = order.map((suit, i) => {
    const [x1, y1] = pos[suit], [x2, y2] = pos[order[(i + 1) % 4]];
    const mx = (x1 + x2) / 2 + (y2 - y1) * 0.16, my = (y1 + y2) / 2 - (x2 - x1) * 0.16;
    return `<path d="M${x1} ${y1} Q${mx} ${my} ${x2} ${y2}" fill="none" stroke="${SUITS[suit].color}" stroke-width="2.6" marker-end="url(#ah)"/>`;
  }).join('');
  const nodes = order.map(suit => {
    const [x, y] = pos[suit];
    return `<g transform="translate(${x - 13} ${y - 13})">
      <circle cx="13" cy="13" r="14.5" fill="#16281c" stroke="${SUITS[suit].color}" stroke-width="2.4"/>
      <g transform="translate(3.4 3.4) scale(0.8)">${suitEmblem(suit, 24).replace(/<svg[^>]*>|<\/svg>/g, '')}</g>
      <text x="13" y="40" text-anchor="middle" class="wheel-label" fill="${SUITS[suit].color}">${SUITS[suit].name}</text></g>`;
  }).join('');
  return `<svg class="wheel" width="${size}" height="${size}" viewBox="0 0 100 100" role="img"
    aria-label="Counter wheel: Rain douses Ember, Ember burns Spore, Spore colonises Root, Root drinks Rain">
    <defs><marker id="ah" markerWidth="7" markerHeight="7" refX="5" refY="3" orient="auto">
      <path d="M0 0 L6 3 L0 6 Z" fill="#e8f3df"/></marker></defs>${arrows}${nodes}</svg>`;
}
