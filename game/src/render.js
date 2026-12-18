// Rendering: every screen is a pure function of game state, returned as
// HTML. The cover frame is the battle screen mid-reveal — lane totals,
// counter wheel, the warden's intent and memory, your hand and a combo
// burst all readable in one frame.

import { SUITS, WARDENS, BOONS, LANE_NAMES, cardEffect } from './data.js';
import { spiritArt, wardenArt, suitEmblem, counterWheel } from './art.js';
import { memorySummary } from './engine.js';

const esc = (t) => String(t).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));

export function cardHTML(card, opts = {}) {
  const s = SUITS[card.suit];
  const cls = ['card', 'size-' + (opts.size || 'hand'), opts.selected ? 'selected' : '',
    opts.suggested ? 'suggested' : '', opts.dim ? 'dim' : '', opts.flip ? 'flip-in' : ''].join(' ');
  const action = opts.action ? `data-action="${opts.action}" data-id="${card.id}"` : '';
  const key = opts.key ? `<span class="keycap">${opts.key}</span>` : '';
  return `<button class="${cls}" style="--suit:${s.color};--deep:${s.deep}" ${action}
      aria-label="${esc(card.name)}, ${s.name} ${card.value}">
    <span class="card-top"><b class="card-value">${card.value}</b>${suitEmblem(card.suit, 24)}${key}</span>
    ${spiritArt(card)}
    <span class="card-name">${esc(card.name)}</span>
    <span class="card-effect">${esc(cardEffect(card))}</span>
    <span class="card-suit">${s.name.toUpperCase()}</span>
  </button>`;
}

export function cardBackHTML(warden, size = 'lane') {
  return `<div class="card size-${size} back" style="--suit:${warden.color}" aria-label="Hidden card">
    <span class="back-ring">?</span><span class="back-name">${esc(warden.name)}</span></div>`;
}

function lifePlate(label, life, max, color, art = '') {
  const pct = Math.max(0, Math.min(100, 100 * life / max));
  return `<div class="plate" style="--plate:${color}">${art}
    <div class="plate-body"><div class="plate-name">${label}</div>
    <div class="life-bar"><i style="width:${pct}%"></i></div></div>
    <div class="life-num">♥ ${life}</div></div>`;
}

function laneHTML(ui, lane) {
  const m = ui.match, terrain = m.terrains[lane];
  const placed = ui.placed[lane];
  const result = ui.result?.lanes[lane];
  const revealed = result && ui.revealStep > lane;
  const rivalCard = revealed ? result.theirs : null;
  const myCard = revealed ? result.mine : placed;
  const stakeMark = (ui.stakeLane === lane || ui.rivalStakeLane === lane)
    ? `<div class="stake-mark">⬢ STAKED ×2</div>` : '';
  let totals = '';
  if (revealed) {
    const verdict = result.winner === 'me' ? `<b class="win">YOU DEAL ${result.damage}</b>`
      : result.winner === 'them' ? `<b class="lose">SHE DEALS ${result.damage}</b>`
      : '<b class="drawn">DRAWN LANE</b>';
    totals = `<div class="lane-totals ${result.winner}">
      <span class="lt theirs">${result.theirPower.total}</span><span class="lt-vs">vs</span>
      <span class="lt mine">${result.myPower.total}</span></div>
      <div class="lane-math">her ${result.theirPower.terms.map(t => t.label).join(' ')} = ${result.theirPower.total}<br>
        you ${result.myPower.terms.map(t => t.label).join(' ')} = ${result.myPower.total}</div>
      <div class="lane-verdict">${verdict}</div>`;
  } else if (placed) {
    const preview = ui.preview?.[lane];
    totals = `<div class="lane-totals pending"><span class="lt theirs">?</span><span class="lt-vs">vs</span>
      <span class="lt mine">${preview ? preview.total : placed.value}</span></div>
      <div class="lane-math">${preview ? preview.terms.map(t => t.label).join(' ') : placed.value} · hidden rival</div>
      <div class="lane-verdict hint-text">planted — click to take back</div>`;
  } else {
    totals = `<div class="lane-totals pending"><span class="lt theirs">?</span><span class="lt-vs">vs</span>
      <span class="lt mine">–</span></div>
      <div class="lane-math">choose a card, plant it here</div>
      <div class="lane-verdict hint-text">key ${'QWE'[lane]}</div>`;
  }
  return `<section class="lane ${revealed ? 'revealed ' + result.winner : ''}" data-action="lane" data-lane="${lane}">
    <header><span class="lane-name">${LANE_NAMES[lane]} · ${esc(terrain.name)}</span>
      <span class="terrain-note">${esc(terrain.note)}</span></header>
    ${stakeMark}
    <div class="lane-cards">
      ${rivalCard ? cardHTML(rivalCard, { size: 'lane', flip: ui.revealStep === lane + 1 }) : cardBackHTML(m.warden)}
      ${myCard ? cardHTML(myCard, { size: 'lane', action: revealed ? '' : 'unplace', dim: false }) : '<div class="card size-lane empty">plant<br>here</div>'}
    </div>
    ${totals}
  </section>`;
}

function railHTML(ui) {
  const m = ui.match;
  const reads = memorySummary(m.memory).slice(0, 2);
  const memory = reads.length
    ? reads.map(r => `<div class="memory-chip">👁 ${LANE_NAMES[r.lane]} <b style="color:${SUITS[r.suit].color}">${SUITS[r.suit].name} ×${r.count}</b> → ${SUITS[{ rain: 'root', ember: 'rain', spore: 'ember', root: 'spore' }[r.suit]].name} counters</div>`).join('')
    : '<div class="memory-chip quiet">👁 She is still learning your habits…</div>';
  const comboRows = ui.comboLabels?.length
    ? ui.comboLabels.map(l => `<div class="combo-live">✦ ${esc(l.name)} +${l.bonus} each</div>`).join('')
    : '';
  return `<aside class="rail">
    <div class="rail-title">COUNTER WHEEL · +2</div>
    ${counterWheel(92)}
    <div class="wheel-verbs">Rain→Ember→Spore→Root→Rain<br>
      <i>douses · burns · colonises · drinks</i></div>
    <div class="rail-title">COMBOS (your 3 cards)</div>
    <div class="combo-table">
      <span>Same suit ×3 <b>BLOOM +4</b></span><span>Run of 3 values <b>+3</b></span>
      <span>Suit pair <b>+2</b></span><span>Twin values <b>+2</b></span>
    </div>
    ${comboRows}
    <div class="rail-title">HER MEMORY OF YOU</div>
    ${memory}
  </aside>`;
}

export function battleHTML(ui) {
  const m = ui.match;
  const hand = m.myHand.filter(c => !ui.placed.includes(c));
  const ready = ui.placed.every(Boolean);
  const intent = ui.intent;
  const burst = ui.burst ? `<div class="burst${ui.burstStatic ? ' static' : ''}">${esc(ui.burst)}</div>` : '';
  const hintBox = ui.hint ? `<div class="hint-box">💡 ${ui.hint.lines.map(esc).join(' &nbsp;·&nbsp; ')}
    <span class="hint-note">arithmetic, not orders — stake the lane you trust</span></div>` : '';
  return `<div class="screen battle">
    <header class="topbar">
      ${lifePlate('YOU · Keeper of the Clearing', m.myLife, m.myMaxLife, '#7ed957')}
      <div class="round-badge">ROUND ${Math.min(m.round, 8)} / 8<div class="spores">⬢ spores ${m.spores}</div></div>
      ${lifePlate(`${esc(m.warden.name)} · ${esc(m.warden.title)}`, m.theirLife, m.theirMaxLife, m.warden.color, wardenArt(m.warden, 52))}
    </header>
    <div class="intent-bar"><span class="intent-main">⚠ ${esc(intent.text)}</span>
      ${intent.read ? `<span class="intent-read">READS YOU: ${esc(intent.read)}</span>` : ''}
      <span class="intent-quote">${esc(m.warden.quote)}</span></div>
    <div class="arena">
      <div class="lanes">${[0, 1, 2].map(lane => laneHTML(ui, lane)).join('')}</div>
      ${railHTML(ui)}
    </div>
    ${hintBox}
    <footer class="hand-row">
      <div class="hand">${hand.map((card, i) => cardHTML(card, {
        action: 'pick', key: i + 1,
        selected: ui.selectedId === card.id,
        suggested: ui.hint?.cards.includes(card),
      })).join('')}</div>
      <div class="actions">
        <button class="btn primary wide" data-action="reveal" ${ready && ui.phase === 'place' ? '' : 'disabled'}>
          ${ui.phase === 'place' ? 'REVEAL LANES ⏎' : 'REVEALING…'}</button>
        <button class="btn wide" data-action="stake-mode" ${ready && ui.phase === 'place' ? '' : 'disabled'}>
          ⬢ Stake a lane ×2 (S)${ui.stakeArmed ? ' — pick lane!' : ''}</button>
        <button class="btn" data-action="hint">💡 Hint (H)</button>
        <button class="btn" data-action="undo">↩ Undo (U)</button>
        <button class="btn ghost" data-action="codex">📖 Codex</button>
        <button class="btn ghost" data-action="mute">${ui.muted ? '🔇 Muted' : '🔊 Sound'} (M)</button>
        <button class="btn ghost wide" data-action="quit">✕ Leave duel</button>
      </div>
    </footer>
    ${burst}
  </div>`;
}

export function titleHTML(ui) {
  const c = ui.campaign;
  const wardens = WARDENS.map((w, i) => {
    const locked = i > c.unlocked;
    const stars = '★'.repeat(c.stars[i] || 0) + '☆'.repeat(3 - (c.stars[i] || 0));
    return `<button class="warden-card ${locked ? 'locked' : ''}" data-action="challenge" data-index="${i}" ${locked ? 'disabled' : ''}>
      ${wardenArt(w, 96)}
      <div class="warden-name" style="color:${w.color}">${locked ? '???' : esc(w.name)}</div>
      <div class="warden-title">${locked ? 'Beat the warden before her' : esc(w.title)}</div>
      <div class="warden-stars">${locked ? '🔒' : stars}</div>
      <div class="warden-trait">${locked ? '' : esc(w.trait)}</div>
      <div class="warden-life">♥ ${w.life}</div>
    </button>`;
  }).join('');
  const boons = c.boons.length
    ? c.boons.map(id => { const b = BOONS.find(x => x.id === id); return `<span class="boon-chip">${b.icon} ${esc(b.name)}</span>`; }).join('')
    : '<span class="boon-chip quiet">No boons yet — win a duel, choose one</span>';
  return `<div class="screen title-screen">
    <div class="title-glow"></div>
    <h1 class="game-title">MYCELIUM</h1>
    <p class="tagline">A card duel of the undergrowth. Plant three spirits in three hidden lanes —
      <b>the warden remembers how you play, and counters it.</b></p>
    <div class="title-rules">
      <span>🌧 Rain douses Ember</span><span>🔥 Ember burns Spore</span>
      <span>🍄 Spore colonises Root</span><span>🌿 Root drinks Rain</span>
      <span class="rule-strong">Counter = +2 · Combos stack · Stake a lane to double it</span>
    </div>
    <div class="campaign-label">THE FOUR WARDENS OF THE CLEARING — beat one, take a boon, face the next</div>
    <div class="warden-row">${wardens}</div>
    <div class="boon-row">${boons}</div>
    <div class="title-actions">
      <button class="btn primary big" data-action="continue">▶ Challenge ${esc(WARDENS[Math.min(c.unlocked, 3)].name)}</button>
      <button class="btn big" data-action="codex">📖 How to play</button>
      <button class="btn big ghost" data-action="mute">${ui.muted ? '🔇 Sound off' : '🔊 Sound on'}</button>
      ${c.unlocked > 0 || c.boons.length ? '<button class="btn big ghost" data-action="reset">↺ New campaign</button>' : ''}
    </div>
    <p class="title-foot">36 illustrated spirit cards · 3 hidden lanes · a rival that reads you ·
      keyboard: 1–8 pick, Q/W/E plant, S stake, Enter reveal</p>
  </div>`;
}

export function settlementHTML(ui) {
  const m = ui.match, won = ui.outcome === 'me', draw = ui.outcome === 'draw';
  const s = m.stats;
  const stars = won ? (m.myLife >= m.myMaxLife * 0.66 ? 3 : m.myLife >= m.myMaxLife * 0.33 ? 2 : 1) : 0;
  const banner = draw ? 'THE CLEARING STAYS HERS' : won ? 'VICTORY — THE CLEARING IS YOURS' : 'DEFEAT — THE ROOTS CLOSE OVER YOU';
  return `<div class="screen settlement ${won ? 'won' : 'lost'}">
    <div class="settle-head">${wardenArt(m.warden, 120)}
      <div><h2 class="settle-banner">${banner}</h2>
      <div class="settle-sub">${esc(m.warden.name)} · final life &nbsp;♥ you ${Math.max(0, m.myLife)} — ${Math.max(0, m.theirLife)} her
        &nbsp;·&nbsp; ${'★'.repeat(stars)}${'☆'.repeat(3 - stars)}</div>
      <p class="settle-quote">${won ? '“Hmph. The network grows through you now.”' : esc(m.warden.quote)}</p></div>
    </div>
    <div class="settle-grid">
      <div class="stat"><b>${s.lanesWon}</b><span>lanes won</span></div>
      <div class="stat"><b>${s.lanesLost}</b><span>lanes lost</span></div>
      <div class="stat"><b>${s.biggestHit}</b><span>biggest hit</span></div>
      <div class="stat"><b>${s.combos}</b><span>combos landed</span></div>
      <div class="stat"><b>${s.stakesWon}–${s.stakesLost}</b><span>stakes won–lost</span></div>
      <div class="stat"><b>${Math.min(m.round - 1, 8)}</b><span>rounds played</span></div>
    </div>
    <div class="turning-point"><span class="tp-label">TURNING POINT</span> ${esc(ui.turningPoint)}</div>
    <div class="advice">🌱 ${esc(ui.advice)}</div>
    <div class="title-actions">
      ${won && ui.boonChoices ? '<button class="btn primary big" data-action="boon">✦ Choose your boon</button>' : ''}
      ${won && !ui.boonChoices && ui.nextWarden ? `<button class="btn primary big" data-action="challenge" data-index="${ui.nextWarden}">▶ Face ${esc(WARDENS[ui.nextWarden].name)}</button>` : ''}
      <button class="btn big" data-action="rematch">↻ Rematch ${esc(m.warden.name)}</button>
      <button class="btn big ghost" data-action="quit">⌂ Campaign map</button>
    </div>
  </div>`;
}

export function boonHTML(ui) {
  return `<div class="overlay"><div class="panel">
    <h2>✦ The network offers a boon — choose one</h2>
    <div class="boon-choices">${ui.boonChoices.map(b => `
      <button class="boon-card" data-action="take-boon" data-id="${b.id}">
        <div class="boon-icon">${b.icon}</div><div class="boon-name">${esc(b.name)}</div>
        <p>${esc(b.text)}</p></button>`).join('')}
    </div></div></div>`;
}

export function codexHTML() {
  return `<div class="overlay"><div class="panel codex">
    <h2>📖 How to duel in the undergrowth</h2>
    <div class="codex-cols">
      <div>${counterWheel(190)}
        <p class="wheel-verbs">Rain <i>douses</i> Ember · Ember <i>burns</i> Spore<br>
        Spore <i>colonises</i> Root · Root <i>drinks</i> Rain</p></div>
      <div class="codex-text">
        <p><b>Each round</b> you and the warden secretly plant one card in each of the
        <b>three lanes</b>. Lanes reveal one by one. Higher lane power wins the lane and
        deals the <b>difference</b> as damage. First to 0 life falls; after 8 rounds,
        higher life wins.</p>
        <p><b>Lane power</b> = card value <b>+2</b> if your suit counters hers (the wheel)
        <b>+1</b> on matching ground <b>+ combo</b>. Every term is printed on the lane:
        <i>7 +2 burns +3 combo = 12</i>.</p>
        <p><b>Combos</b> across your three planted cards: same suit ×3 <b>BLOOM +4 each</b>,
        a run of three values <b>+3 each</b>, a suit pair or twin values <b>+2 each</b>.</p>
        <p><b>Stake a spore ⬢</b> to double one lane's damage — both ways. Drawn lanes and
        fallen Sprouts (value 1) earn spores. Elders (value 9) counter for +3.</p>
        <p><b>She remembers.</b> The warden tracks which suits you plant in which lane and
        brings the counter. Her intent bar tells you where she stacks and what she has
        read — believe it, then break your habit.</p>
        <p><b>Keys:</b> 1–8 pick · Q/W/E plant · S stake · Enter reveal · H hint · U undo · M mute.</p>
      </div>
    </div>
    <button class="btn primary big" data-action="close-codex">Back to the clearing</button>
  </div></div>`;
}
