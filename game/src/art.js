// MYCELIUM v2 — procedural SVG art. Each suit has its own silhouette so the
// four spirits stay distinguishable even in greyscale:
// Rain = droplet, Ember = flame, Spore = mushroom cap, Root = tree.

import { SUITS } from "./data.js";

function pips(value, color) {
  // Small value pips arcing over the spirit; elders get a crown instead.
  if (value === 9) {
    return `<path d="M32 16 L38 6 L45 14 L50 4 L55 14 L62 6 L68 16 L66 22 L34 22 Z"
      fill="#f4c542" stroke="#8a6410" stroke-width="1.6"/>`;
  }
  let out = "";
  const n = Math.min(value, 8);
  for (let i = 0; i < n; i++) {
    const t = n === 1 ? 0.5 : i / (n - 1);
    const x = 26 + t * 48;
    const y = 14 - Math.sin(t * Math.PI) * 7;
    out += `<circle cx="${x.toFixed(1)}" cy="${y.toFixed(1)}" r="2.6" fill="${color}"/>`;
  }
  if (value === 1) {
    out += `<path d="M50 12 Q58 2 68 4 Q66 14 54 15 Z" fill="#7ed957" stroke="#2e6b1e" stroke-width="1.4"/>`;
  }
  return out;
}

function face(cx, cy, s, dark) {
  return `<circle cx="${cx - 8 * s}" cy="${cy}" r="${3.1 * s}" fill="${dark}"/>
    <circle cx="${cx + 8 * s}" cy="${cy}" r="${3.1 * s}" fill="${dark}"/>
    <circle cx="${cx - 7 * s}" cy="${cy - 1.2 * s}" r="${1.1 * s}" fill="#fff"/>
    <circle cx="${cx + 9 * s}" cy="${cy - 1.2 * s}" r="${1.1 * s}" fill="#fff"/>
    <path d="M${cx - 5 * s} ${cy + 7 * s} Q${cx} ${cy + 11 * s} ${cx + 5 * s} ${cy + 7 * s}"
      fill="none" stroke="${dark}" stroke-width="${2 * s}" stroke-linecap="round"/>`;
}

const BODIES = {
  rain(c, v) {
    const grow = 0.9 + v * 0.02;
    return `<g transform="translate(50 58) scale(${grow}) translate(-50 -58)">
      <path d="M50 12 C50 12 24 46 24 66 A26 24 0 0 0 76 66 C76 46 50 12 50 12 Z"
        fill="${c.color}" stroke="${c.deep}" stroke-width="3"/>
      <path d="M50 26 C50 26 34 50 34 64 A16 14 0 0 0 66 64 C66 50 50 26 50 26 Z" fill="${c.pale}" opacity="0.55"/>
      <ellipse cx="38" cy="58" rx="5" ry="9" fill="#ffffff" opacity="0.75" transform="rotate(-18 38 58)"/>
      ${face(50, 66, 1, c.deep)}
      <path d="M18 92 Q28 86 38 92 T58 92 T78 92" fill="none" stroke="${c.color}" stroke-width="3.4" stroke-linecap="round"/>
      <path d="M26 99 Q34 94 42 99 T58 99 T74 99" fill="none" stroke="${c.deep}" stroke-width="2.6" stroke-linecap="round" opacity="0.6"/>
    </g>`;
  },
  ember(c, v) {
    const grow = 0.9 + v * 0.02;
    return `<g transform="translate(50 60) scale(${grow}) translate(-50 -60)">
      <path d="M50 6 C56 24 78 34 78 62 A28 27 0 0 1 22 62 C22 46 32 38 38 28 C40 36 44 40 47 42 C44 30 46 16 50 6 Z"
        fill="${c.color}" stroke="${c.deep}" stroke-width="3"/>
      <path d="M50 34 C55 46 66 50 66 65 A16 15 0 0 1 34 65 C34 52 44 46 50 34 Z" fill="#f6a83b"/>
      <path d="M50 52 C53 58 58 60 58 67 A8 8 0 0 1 42 67 C42 60 47 57 50 52 Z" fill="#ffe08a"/>
      ${face(50, 66, 0.95, c.deep)}
      <ellipse cx="50" cy="95" rx="24" ry="4.5" fill="${c.deep}" opacity="0.35"/>
      <circle cx="28" cy="30" r="2.4" fill="#f6a83b"/><circle cx="72" cy="24" r="2" fill="#f6a83b"/>
      <circle cx="78" cy="44" r="1.7" fill="${c.color}"/>
    </g>`;
  },
  spore(c, v) {
    const grow = 0.9 + v * 0.02;
    const spots = [[36, 34, 6], [56, 26, 7.5], [68, 40, 5], [46, 44, 4.4], [26, 46, 3.6]]
      .slice(0, 2 + Math.ceil(v / 2))
      .map(([x, y, r]) => `<circle cx="${x}" cy="${y}" r="${r}" fill="${c.pale}" opacity="0.9"/>`).join("");
    return `<g transform="translate(50 58) scale(${grow}) translate(-50 -58)">
      <path d="M38 56 L36 84 Q36 92 44 92 L56 92 Q64 92 64 84 L62 56 Z" fill="#f3e6cf" stroke="#8a6d3b" stroke-width="2.6"/>
      <path d="M12 56 A38 34 0 0 1 88 56 Q88 62 80 62 L20 62 Q12 62 12 56 Z"
        fill="${c.color}" stroke="${c.deep}" stroke-width="3"/>
      ${spots}
      ${face(50, 74, 0.9, "#43245e")}
      <ellipse cx="50" cy="97" rx="26" ry="4" fill="${c.deep}" opacity="0.3"/>
      <circle cx="20" cy="78" r="2" fill="${c.pale}"/><circle cx="82" cy="72" r="2.4" fill="${c.pale}"/>
      <circle cx="76" cy="86" r="1.6" fill="${c.pale}"/>
    </g>`;
  },
  root(c, v) {
    const grow = 0.9 + v * 0.02;
    const fruit = [[34, 30], [62, 24], [70, 42], [28, 46], [50, 18]]
      .slice(0, 1 + Math.ceil(v / 2))
      .map(([x, y]) => `<circle cx="${x}" cy="${y}" r="3.4" fill="#e4572e" stroke="#7c2410" stroke-width="1.2"/>`).join("");
    return `<g transform="translate(50 58) scale(${grow}) translate(-50 -58)">
      <path d="M44 92 L46 58 L40 44 M54 92 L54 58 L62 42" fill="none" stroke="#6b4423" stroke-width="7" stroke-linecap="round"/>
      <path d="M42 92 Q34 98 26 97 M50 94 Q50 100 44 101 M58 92 Q66 98 74 97" fill="none" stroke="#6b4423" stroke-width="4" stroke-linecap="round"/>
      <circle cx="34" cy="38" r="17" fill="${c.color}" stroke="${c.deep}" stroke-width="2.6"/>
      <circle cx="66" cy="36" r="18" fill="${c.color}" stroke="${c.deep}" stroke-width="2.6"/>
      <circle cx="50" cy="24" r="19" fill="#5cb866" stroke="${c.deep}" stroke-width="2.6"/>
      ${fruit}
      ${face(50, 68, 0.9, "#3a2410")}
    </g>`;
  },
};

export function spiritSVG(suit, value, cls = "") {
  const c = SUITS[suit];
  return `<svg class="spirit ${cls}" viewBox="0 0 100 104" role="img" aria-label="${c.name} spirit">
    ${BODIES[suit](c, value)}${pips(value, c.deep)}</svg>`;
}

export function suitIcon(suit, cls = "") {
  const c = SUITS[suit];
  const shapes = {
    rain: `<path d="M12 2 C12 2 4 12 4 17 A8 7.5 0 0 0 20 17 C20 12 12 2 12 2 Z" fill="${c.color}" stroke="${c.deep}" stroke-width="1.6"/>`,
    ember: `<path d="M12 1 C14 7 20 9 20 16 A8 8 0 0 1 4 16 C4 11 7 9 9 6 C10 9 11 10 12 11 C11 7 11 4 12 1 Z" fill="${c.color}" stroke="${c.deep}" stroke-width="1.6"/>`,
    spore: `<path d="M2 14 A10 9 0 0 1 22 14 Z" fill="${c.color}" stroke="${c.deep}" stroke-width="1.6"/><path d="M9 14 L8.6 21 L15.4 21 L15 14 Z" fill="#f3e6cf" stroke="#8a6d3b" stroke-width="1.4"/><circle cx="9" cy="9" r="2" fill="${c.pale}"/><circle cx="15" cy="7" r="1.6" fill="${c.pale}"/>`,
    root: `<circle cx="12" cy="8" r="6.5" fill="${c.color}" stroke="${c.deep}" stroke-width="1.6"/><path d="M12 13 L12 22 M12 22 L7 23 M12 22 L17 23" stroke="#6b4423" stroke-width="2.6" stroke-linecap="round" fill="none"/>`,
  };
  return `<svg class="suit-icon ${cls}" viewBox="0 0 24 24" aria-hidden="true">${shapes[suit]}</svg>`;
}

// The counter wheel: four suit nodes, labelled arrows Rain→Ember→Spore→Root→Rain.
export function wheelSVG(size = 190) {
  const pos = { rain: [100, 26], ember: [174, 100], spore: [100, 174], root: [26, 100] };
  const order = ["rain", "ember", "spore", "root"];
  let arrows = "";
  for (let i = 0; i < 4; i++) {
    const a = order[i], b = order[(i + 1) % 4];
    const [x1, y1] = pos[a], [x2, y2] = pos[b];
    const mx = (x1 + x2) / 2, my = (y1 + y2) / 2;
    const dx = mx - 100, dy = my - 100;
    const len = Math.hypot(dx, dy) || 1;
    const lx = mx + (dx / len) * 27, ly = my + (dy / len) * 27;
    const ang = Math.atan2(y2 - y1, x2 - x1);
    const sx = x1 + Math.cos(ang) * 30, sy = y1 + Math.sin(ang) * 30;
    const ex = x2 - Math.cos(ang) * 34, ey = y2 - Math.sin(ang) * 34;
    arrows += `<path d="M${sx} ${sy} Q${mx} ${my} ${ex} ${ey}" fill="none" stroke="${SUITS[a].color}"
        stroke-width="4" stroke-linecap="round" marker-end="url(#wh-arrow)"/>
      <text x="${lx}" y="${ly}" class="wheel-verb" text-anchor="middle">${SUITS[a].verb}</text>`;
  }
  let nodes = "";
  for (const suit of order) {
    const [x, y] = pos[suit];
    nodes += `<g transform="translate(${x - 24} ${y - 24})">
      <circle cx="24" cy="24" r="25" fill="${SUITS[suit].pale}" stroke="${SUITS[suit].deep}" stroke-width="2.4"/>
      <g transform="translate(7 3) scale(1.42)">${suitIcon(suit).replace(/<svg[^>]*>|<\/svg>/g, "")}</g>
    </g>
    <text x="${x}" y="${y + 40}" class="wheel-name" text-anchor="middle" fill="${SUITS[suit].deep}">${SUITS[suit].name}</text>`;
  }
  return `<svg class="wheel" viewBox="-14 -14 228 228" width="${size}" height="${size}" role="img"
      aria-label="Counter wheel: Rain douses Ember, Ember burns Spore, Spore colonises Root, Root drinks Rain">
    <defs><marker id="wh-arrow" viewBox="0 0 10 10" refX="8" refY="5" markerWidth="5.5" markerHeight="5.5" orient="auto-start-reverse">
      <path d="M0 0 L10 5 L0 10 Z" fill="#5b4a2f"/></marker></defs>
    ${arrows}${nodes}</svg>`;
}

// Distinct warden portraits (bold silhouettes, not recolours of one another).
export function wardenSVG(warden, cls = "") {
  const bodies = {
    pip: `<path d="M50 14 C50 14 26 48 26 66 A24 22 0 0 0 74 66 C74 48 50 14 50 14 Z" fill="#3fa7d6" stroke="#14506e" stroke-width="3"/>
      <path d="M30 34 Q50 22 70 34 L66 42 Q50 32 34 42 Z" fill="#f4c542" stroke="#8a6410" stroke-width="2"/>
      ${face(50, 66, 1.05, "#14506e")}
      <path d="M18 92 Q30 85 42 92 T66 92 T86 92" fill="none" stroke="#3fa7d6" stroke-width="4" stroke-linecap="round"/>`,
    sedge: `<path d="M28 96 Q30 58 50 54 Q70 58 72 96 Z" fill="#2e6b3a" stroke="#1e4d26" stroke-width="3"/>
      <circle cx="50" cy="42" r="17" fill="#f3e6cf" stroke="#8a6d3b" stroke-width="2.6"/>
      <path d="M34 40 Q30 12 24 6 M42 28 Q40 8 36 2 M50 26 Q50 6 48 0 M58 28 Q62 8 66 2 M66 40 Q72 14 78 8"
        fill="none" stroke="#4c9a52" stroke-width="4.4" stroke-linecap="round"/>
      ${face(50, 44, 0.8, "#1e4d26")}
      <circle cx="50" cy="74" r="5" fill="#f4c542" stroke="#8a6410" stroke-width="1.6"/>`,
    jack: `<path d="M50 22 C56 38 76 46 76 68 A26 24 0 0 1 24 68 C24 52 34 44 40 36 C42 42 45 45 47 46 C45 36 47 28 50 22 Z"
        fill="#e4572e" stroke="#7c2410" stroke-width="3"/>
      <ellipse cx="50" cy="26" rx="30" ry="7" fill="#3a2410"/>
      <path d="M34 26 L38 8 L62 8 L66 26 Z" fill="#54371c" stroke="#3a2410" stroke-width="2.4"/>
      <rect x="36" y="19" width="28" height="6" fill="#f4c542"/>
      ${face(50, 68, 1, "#7c2410")}
      <rect x="38" y="84" width="10" height="14" rx="2" fill="#fff8ea" stroke="#8a6d3b" transform="rotate(-10 43 91)"/>
      <rect x="54" y="84" width="10" height="14" rx="2" fill="#fff8ea" stroke="#8a6d3b" transform="rotate(10 59 91)"/>`,
    mother: `<path d="M36 58 L34 90 Q34 97 42 97 L58 97 Q66 97 66 90 L64 58 Z" fill="#f3e6cf" stroke="#8a6d3b" stroke-width="2.6"/>
      <path d="M6 58 A44 40 0 0 1 94 58 Q94 65 85 65 L15 65 Q6 65 6 58 Z" fill="#8e5bb5" stroke="#43245e" stroke-width="3"/>
      <circle cx="32" cy="36" r="7" fill="#ecd9ff"/><circle cx="58" cy="26" r="8.5" fill="#ecd9ff"/>
      <circle cx="74" cy="44" r="5.5" fill="#ecd9ff"/><circle cx="44" cy="48" r="4.6" fill="#ecd9ff"/>
      <path d="M38 14 L44 4 L50 12 L56 4 L62 14 L60 19 L40 19 Z" fill="#f4c542" stroke="#8a6410" stroke-width="1.6"/>
      ${face(50, 76, 1, "#43245e")}
      <circle cx="16" cy="80" r="2.4" fill="#ecd9ff"/><circle cx="86" cy="76" r="2.8" fill="#ecd9ff"/>
      <circle cx="80" cy="92" r="2" fill="#ecd9ff"/>`,
  };
  return `<svg class="warden-art ${cls}" viewBox="0 0 100 104" role="img" aria-label="${warden.name}">
    ${bodies[warden.id] || bodies.pip}</svg>`;
}
