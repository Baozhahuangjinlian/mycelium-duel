// MYCELIUM v2 — UI, input, campaign, deterministic screenshot modes, self-test.
// Hook: she remembers every card you plant. Feed her a false trail.

import {
  SUITS, SUIT_KEYS, CARD_BY_ID, WARDENS, BOONS, TERRAINS, LANE_NAMES,
} from "./data.js";
import {
  newMatch, wardenPick, hintPick, resolveRound, herRead, turningPoint,
  comboBonuses, laneTotal, mulberry32,
} from "./engine.js";
import { spiritSVG, suitIcon, wheelSVG, wardenSVG } from "./art.js";
import { sfx, toggleMute, muted } from "./audio.js";

const app = document.getElementById("app");
const params = new URLSearchParams(location.search);
const SHOT = params.get("shot");

// ---------- campaign progress ----------
let progress = { unlocked: 0, stars: {}, boons: [] };
try {
  const saved = JSON.parse(localStorage.getItem("mycelium-v2") || "null");
  if (saved && typeof saved.unlocked === "number") progress = saved;
} catch { /* fresh start */ }
function saveProgress() {
  try { localStorage.setItem("mycelium-v2", JSON.stringify(progress)); } catch { /* ignore */ }
}

// ---------- UI state ----------
let screen = "title";           // title | duel | boon | settlement
let duel = null;                // engine state
let planted = [null, null, null];
let plantOrder = [];
let selected = -1;              // index into playerHand
let stakeLane = -1;
let trailArmed = false;
let phase = "plant";            // plant | revealing | revealed
let revealStep = 0;
let lastRecord = null;
let displayHand = null;
let preLife = null;
let banner = "";
let bannerKind = "";
let hintLines = [];
let codexOpen = false;
let boonChoices = [];
let pendingBoonAfterWin = false;

const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
const ROMAN = ["I", "II", "III"];

function cardHTML(card, opts = {}) {
  const s = SUITS[card.suit];
  const cls = ["card", `suit-${card.suit}`, opts.cls || ""].join(" ");
  const attrs = opts.attrs || "";
  if (opts.back) {
    return `<div class="${cls} card-back" ${attrs}><div class="back-web"></div>
      <div class="back-mark">${suitIcon("spore")}</div><div class="back-word">MYCELIUM</div></div>`;
  }
  return `<div class="${cls}" ${attrs} style="--suit:${s.color};--deep:${s.deep};--pale:${s.pale}">
    <div class="card-top"><span class="card-value">${card.value}</span>${suitIcon(card.suit)}
      <span class="card-suit">${s.name}</span></div>
    <div class="card-art">${spiritSVG(card.suit, card.value)}</div>
    <div class="card-name">${esc(card.name)}</div>
    <div class="card-effect">${esc(card.effect)}</div>
  </div>`;
}

function lifePips(life, max) {
  const frac = Math.max(0, Math.min(1, life / max));
  return `<div class="life-bar"><div class="life-fill" style="width:${(frac * 100).toFixed(0)}%"></div></div>`;
}

// ---------- title / campaign ----------
function renderTitle() {
  const boonNames = progress.boons.map((id) => BOONS.find((b) => b.id === id)?.name).filter(Boolean);
  const wardenCards = WARDENS.map((w, i) => {
    const locked = i > progress.unlocked;
    const stars = progress.stars[w.id] || 0;
    return `<button class="warden-card ${locked ? "locked" : ""}" data-action="fight" data-i="${i}" ${locked ? "disabled" : ""}>
      <div class="warden-portrait">${wardenSVG(w)}</div>
      <div class="warden-name">${w.name}</div>
      <div class="warden-title">${w.title} · ♥ ${w.life}</div>
      <div class="warden-blurb">${locked ? "Beat the previous warden to unlock." : esc(w.blurb)}</div>
      <div class="warden-stars">${locked ? "🔒 LOCKED" : "★".repeat(stars) + "☆".repeat(3 - stars)}</div>
    </button>`;
  }).join("");
  app.innerHTML = `
  <section class="title-screen">
    <header class="title-head">
      <div class="title-mark">${suitIcon("spore")}${suitIcon("rain")}${suitIcon("ember")}${suitIcon("root")}</div>
      <h1>MYCELIUM</h1>
      <p class="hook">She remembers every card you plant.<br><strong>Feed her a false trail.</strong></p>
      <div class="wheel-chips">
        ${SUIT_KEYS.map((k) => `<span class="chip suit-chip" style="--suit:${SUITS[k].color};--deep:${SUITS[k].deep};--pale:${SUITS[k].pale}">
          ${suitIcon(k)} ${SUITS[k].name} ${SUITS[k].verb} ${SUITS[SUITS[k].beats].name} <b>+2</b></span>`).join("")}
      </div>
      <p class="title-sub">3 hidden lanes · 36 named spirits · combos with the arithmetic printed ·
        stake a spore to double a lane · 2 false trails per match</p>
    </header>
    <div class="warden-row">${wardenCards}</div>
    <footer class="title-foot">
      <div class="boons-owned"><span class="foot-label">Boons owned:</span>
        ${boonNames.length ? boonNames.map((n) => `<span class="chip boon-chip">✦ ${esc(n)}</span>`).join("") : "<span class='dim'>none yet — beat a warden to choose one</span>"}
      </div>
      <div class="title-buttons">
        <button class="btn primary" data-action="fight" data-i="${Math.min(progress.unlocked, 3)}">▶ Duel ${WARDENS[Math.min(progress.unlocked, 3)].name}</button>
        <button class="btn" data-action="codex">📖 How to play</button>
        <button class="btn" data-action="mute">${muted ? "🔇 Sound off" : "🔊 Sound on"} (M)</button>
      </div>
    </footer>
    ${codexOpen ? codexHTML() : ""}
  </section>`;
}

function codexHTML() {
  return `<div class="overlay" data-action="close-codex"><div class="codex" role="dialog" aria-label="How to play">
    <h2>How to play</h2>
    <div class="codex-cols">
      <div>
        <p><b>Plant 3 of your 7 spirits</b> face-down in the three lanes, then reveal.
        Both sides flip lane by lane; the higher total deals the <b>difference</b> as damage.
        8 rounds, or until a life total hits zero.</p>
        <p><b>Counter wheel (+2):</b> Rain douses Ember, Ember burns Spore, Spore colonises Root,
        Root drinks Rain. Value-9 <b>elders</b> counter for +3. Value-1 <b>sprouts</b> gain a spore when they lose.</p>
        <p><b>Combos</b> across your 3 planted cards, arithmetic printed on the lane:
        BLOOM (3 of a suit) +4 each · suit pair +2 · run of 3 values +3 each · twin values +2.</p>
      </div>
      <div>
        <p><b>She remembers.</b> The warden records which suit you plant in each lane and starts
        bringing the counter. Her read is shown above the lanes — believe it.</p>
        <p><b>False trail (F):</b> twice per match, lay a trail before revealing. She records the
        <i>wrong</i> suit — the one that beats what you planted — so her future counter aims at a
        habit you do not have.</p>
        <p><b>Stake (S):</b> spend a spore to double one lane's damage, win or lose.
        <b>Hint (H)</b> plants a strong trio and shows its arithmetic. <b>Undo (U)</b> unplants.</p>
        <p class="keys">Keys: <b>1–8</b> pick card · <b>Q W E</b> plant lane · <b>S</b> stake ·
        <b>F</b> false trail · <b>Enter</b> reveal / next · <b>H</b> hint · <b>U</b> undo · <b>M</b> sound</p>
      </div>
    </div>
    <button class="btn primary" data-action="close-codex">Close</button>
  </div></div>`;
}

// ---------- duel ----------
function startDuel(wardenIndex, seed = (Date.now() % 2147483647)) {
  duel = newMatch(wardenIndex, progress.boons, seed);
  planted = [null, null, null]; plantOrder = []; selected = -1;
  stakeLane = -1; trailArmed = false; phase = "plant"; lastRecord = null;
  displayHand = null; hintLines = [];
  banner = `${duel.warden.name}: “${duel.warden.taunt}”`;
  bannerKind = "taunt";
  screen = "duel";
  render();
}

function intentHTML() {
  const read = herRead(duel);
  if (phase !== "plant" && lastRecord?.falseTrail) {
    const parts = read.map((r, i) => r ? `${ROMAN[i]} ${SUITS[r.suit].name}` : `${ROMAN[i]} —`).join(" · ");
    return `<span class="intent-poison">HER READ IS POISONED — she now expects ${parts}. Her counter will aim at a gardener who isn't you.</span>`;
  }
  if (read.every((r) => !r)) {
    return `<span>HER READ: nothing yet — she is watching what you plant, lane by lane.</span>`;
  }
  const parts = read.map((r, i) => r
    ? `Lane ${ROMAN[i]} expects ${suitIcon(r.suit)} <b>${SUITS[r.suit].name}</b> → she brings ${suitIcon(SUITS[r.suit].beatenBy)} <b>${SUITS[SUITS[r.suit].beatenBy].name}</b>`
    : `Lane ${ROMAN[i]} unread`).join(" &nbsp;·&nbsp; ");
  return `<span>HER READ: ${parts}</span>`;
}

function memoryChipsHTML() {
  const read = herRead(duel);
  return `<div class="rail-box memory-box"><h3>HER MEMORY</h3>
    ${read.map((r, i) => {
      const counts = SUIT_KEYS.filter((k) => duel.memory[i][k])
        .map((k) => `<span class="mem-count">${suitIcon(k)}×${duel.memory[i][k]}</span>`).join(" ");
      return `<div class="mem-row"><span class="mem-lane">Lane ${ROMAN[i]}</span>
        ${r ? `<span class="mem-expect">expects ${suitIcon(r.suit)} <b>${SUITS[r.suit].name}</b></span>` : "<span class='dim'>no read yet</span>"}
        <span class="mem-counts">${counts}</span></div>`;
    }).join("")}
  </div>`;
}

function trailBoxHTML() {
  const charges = duel.trailCharges;
  const pips = "●".repeat(charges) + "○".repeat(Math.max(0, 2 - charges));
  const state = trailArmed
    ? `<div class="trail-state laid">FALSE TRAIL LAID — she'll remember a lie</div>`
    : phase !== "plant" && lastRecord?.falseTrail
      ? `<div class="trail-state laid">TRAIL LAID — her memory is poisoned</div>`
      : `<div class="trail-state">not laid — press <b>F</b> before reveal</div>`;
  return `<div class="rail-box trail-box ${trailArmed || (phase !== "plant" && lastRecord?.falseTrail) ? "armed" : ""}">
    <h3>FALSE TRAIL <span class="trail-pips">${pips}</span></h3>
    ${state}
    <div class="trail-sub">${charges} charge${charges === 1 ? "" : "s"} left · inverts what she records</div>
  </div>`;
}

function laneHTML(lane) {
  const inReveal = phase !== "plant" && lastRecord;
  const rec = inReveal ? lastRecord.lanes[lane] : null;
  const terrain = rec ? rec.terrain : duel.terrains[lane];
  const shown = rec && revealStep > lane;
  const myId = planted[lane];
  const staked = rec ? rec.staked : stakeLane === lane;
  let foeSlot, mySlot, totals, arith;
  if (rec) {
    foeSlot = shown ? cardHTML(rec.wCard, { cls: "lane-card foe" }) : cardHTML(rec.wCard, { cls: "lane-card", back: true });
    mySlot = shown ? cardHTML(rec.pCard, { cls: "lane-card mine" }) : cardHTML(rec.pCard, { cls: "lane-card", back: true });
    if (shown) {
      const verdict = rec.winner === "player" ? `<span class="dmg win">−${rec.dmg} to her${rec.staked ? " (staked ×2)" : ""}</span>`
        : rec.winner === "warden" ? `<span class="dmg lose">−${rec.dmg} to you${rec.staked ? " (staked ×2)" : ""}</span>`
        : `<span class="dmg tie">tied — no damage</span>`;
      totals = `<div class="lane-totals"><span class="total foe-total">${rec.w.total}</span>
        <span class="vs">vs</span><span class="total my-total">${rec.p.total}</span></div>${verdict}`;
      arith = `<div class="arith foe-arith">her: ${esc(rec.w.text)}</div>
               <div class="arith my-arith">you: ${esc(rec.p.text)}</div>`;
    } else {
      totals = `<div class="lane-totals"><span class="total dim-total">?</span><span class="vs">vs</span><span class="total dim-total">?</span></div>`;
      arith = `<div class="arith dim">revealing…</div>`;
    }
  } else {
    foeSlot = `<div class="slot foe-slot">${wardenSVG(duel.warden, "slot-warden")}<div class="slot-label">her card is hidden</div></div>`;
    mySlot = myId
      ? cardHTML(CARD_BY_ID[myId], { cls: "lane-card mine planted", attrs: `data-action="unplant" data-lane="${lane}" title="Click to unplant"` })
      : `<button class="slot my-slot" data-action="plant" data-lane="${lane}">
           <span class="slot-plus">＋</span><span class="slot-label">plant here (${"QWE"[lane]})</span></button>`;
    totals = `<div class="lane-totals"><span class="total dim-total">?</span><span class="vs">vs</span>
      <span class="total ${myId ? "my-total" : "dim-total"}">${myId ? CARD_BY_ID[myId].value : "?"}</span></div>`;
    arith = `<div class="arith dim">${myId ? esc(CARD_BY_ID[myId].effect) : "pick a card, then a lane"}</div>`;
  }
  return `<div class="lane ${staked ? "staked" : ""}">
    <div class="lane-head"><span class="lane-name">${LANE_NAMES[lane]}</span>
      <span class="terrain-chip" title="${esc(terrain.name)}">${terrain.suit ? suitIcon(terrain.suit) : ""} ${esc(terrain.name)} · ${esc(terrain.text)}</span>
      ${staked ? `<span class="stake-flag">STAKED ×2</span>` : ""}
    </div>
    ${foeSlot}${totals}${mySlot}${arith}
    ${phase === "plant" ? `<button class="btn small stake-btn" data-action="stake" data-lane="${lane}" ${duel.spores <= 0 && stakeLane !== lane ? "disabled" : ""}>
      ${stakeLane === lane ? "✕ Unstake" : "⚑ Stake lane ×2 (1 spore)"}</button>` : ""}
  </div>`;
}

function renderDuel() {
  const w = duel.warden;
  const hand = displayHand || duel.playerHand;
  const life = phase === "revealing" && preLife ? preLife : { p: duel.playerLife, w: duel.wardenLife };
  const plantedCount = planted.filter(Boolean).length;
  const handHTML = hand.map((id, i) => {
    const card = CARD_BY_ID[id];
    const used = planted.includes(id);
    return `<div class="hand-wrap">` + cardHTML(card, {
      cls: `hand-card ${used ? "used" : ""} ${selected === i ? "selected" : ""}`,
      attrs: `data-action="pick" data-i="${i}" title="Key ${i + 1}"`,
    }) + `<span class="hand-key">${i + 1}</span></div>`;
  }).join("");
  app.innerHTML = `
  <section class="duel-screen">
    <header class="duel-head">
      <div class="combatant you">
        <div class="combatant-label">YOU</div>
        <div class="life-num">${life.p}</div>${lifePips(life.p, 34)}
        <div class="resources">🍄 ${duel.spores} spores · 🐾 ${duel.trailCharges} trails</div>
      </div>
      <div class="duel-mid">
        <div class="round-label">ROUND ${phase !== "plant" && lastRecord ? lastRecord.round : Math.min(duel.round, duel.maxRounds)} / ${duel.maxRounds}</div>
        <div class="duel-title">MYCELIUM</div>
        <div class="duel-sub">plant 3 · she remembers · feed her a false trail</div>
      </div>
      <div class="combatant her">
        <div class="combatant-label">${w.name} <span class="dim">${w.title}</span></div>
        <div class="life-num">${life.w}</div>${lifePips(life.w, w.life)}
        <div class="resources">${phase === "plant" ? "she has planted in secret" : "revealed"}</div>
      </div>
    </header>
    <div class="intent-bar">${intentHTML()}</div>
    <div class="banner banner-${bannerKind}">${banner || "&nbsp;"}</div>
    <div class="duel-main">
      <div class="lanes">${[0, 1, 2].map(laneHTML).join("")}</div>
      <aside class="rail">
        <div class="rail-box wheel-box"><h3>COUNTER WHEEL +2</h3>${wheelSVG(196)}</div>
        ${memoryChipsHTML()}
        ${trailBoxHTML()}
      </aside>
    </div>
    <footer class="duel-foot">
      <div class="hand">${handHTML}</div>
      <div class="controls">
        ${phase === "plant" ? `
          <button class="btn primary big" data-action="reveal" ${plantedCount === 3 ? "" : "disabled"}>
            ▶ REVEAL (${plantedCount}/3 planted)</button>
          <button class="btn ${trailArmed ? "trail-on" : ""}" data-action="trail" ${duel.trailCharges <= 0 ? "disabled" : ""}>
            🐾 False trail ${trailArmed ? "LAID ✓" : "(F)"}</button>
          <div class="control-row">
            <button class="btn small" data-action="hint">💡 Hint (H)</button>
            <button class="btn small" data-action="undo">↩ Undo (U)</button>
            <button class="btn small" data-action="codex">📖</button>
            <button class="btn small" data-action="mute">${muted ? "🔇" : "🔊"}</button>
            <button class="btn small" data-action="quit">✕</button>
          </div>` : phase === "revealing" ? `
          <button class="btn primary big" disabled>Revealing…</button>` : `
          <button class="btn primary big" data-action="next">${duel.over ? "▶ See the result" : `▶ Round ${duel.round}`}</button>
          <div class="control-row">
            <button class="btn small" data-action="codex">📖</button>
            <button class="btn small" data-action="mute">${muted ? "🔇" : "🔊"}</button>
            <button class="btn small" data-action="quit">✕</button>
          </div>`}
        ${hintLines.length && phase === "plant" ? `<div class="hint-lines">${hintLines.map((l) => `<div>${esc(l)}</div>`).join("")}</div>` : ""}
      </div>
    </footer>
    ${codexOpen ? codexHTML() : ""}
  </section>`;
}

// ---------- settlement & boons ----------
function adviceLine() {
  const read = herRead(duel);
  const strongest = read.map((r, i) => ({ r, i })).filter((x) => x.r).sort((a, b) => b.r.count - a.r.count)[0];
  const trailNote = duel.trailsLaid
    ? `You laid ${duel.trailsLaid} false trail${duel.trailsLaid > 1 ? "s" : ""} — her memory still holds the lie.`
    : "You never laid a false trail — she read you like an open book.";
  if (duel.winner === "player") {
    return `${trailNote} ${strongest ? `She was sure you'd plant ${SUITS[strongest.r.suit].name} in Lane ${ROMAN[strongest.i]}. You didn't have to.` : ""}`;
  }
  return `${trailNote} ${strongest ? `Her strongest read: ${SUITS[strongest.r.suit].name} in Lane ${ROMAN[strongest.i]} (×${strongest.r.count}). Break the habit — or poison it with a trail.` : "Vary your suits per lane so she can't build a read."}`;
}

function renderSettlement() {
  const w = duel.warden;
  const won = duel.winner === "player";
  const draw = duel.winner === "draw";
  const tp = turningPoint(duel);
  const tpText = tp ? `Round ${tp.round}: you dealt ${tp.damageToWarden}, took ${tp.damageToPlayer}` +
    (tp.pCombo.length ? ` — ${tp.pCombo.map((c) => c.text).join(" + ")}` : "") +
    (tp.falseTrail ? " — and laid a false trail she never noticed" : "") + "." : "—";
  const s = duel.stats;
  const stats = [
    ["Rounds", duel.history.length], ["Lanes won / lost / tied", `${s.lanesWon} / ${s.lanesLost} / ${s.lanesTied}`],
    ["Damage dealt", s.damageDealt], ["Damage taken", s.damageTaken],
    ["Combos landed", s.combos], ["Lanes staked", s.stakes],
    ["False trails laid", duel.trailsLaid], ["Final life", `${duel.playerLife} vs ${duel.wardenLife}`],
  ];
  app.innerHTML = `
  <section class="settlement ${won ? "won" : "lost"}">
    <div class="settle-head">
      <div class="settle-portrait">${wardenSVG(w)}</div>
      <div>
        <h1 class="settle-title">${won ? "VICTORY" : draw ? "STALEMATE" : "DEFEAT"}</h1>
        <p class="settle-sub">${won ? `${w.name} bows to the better gardener.` : draw ? "The undergrowth keeps both secrets." : `${w.name} read you to the last card.`}</p>
        <p class="settle-quote">“${won ? "You planted lies among the roots. Clever." : w.taunt}”</p>
      </div>
      <div class="settle-life"><span>YOU ${duel.playerLife}</span><span class="vs">vs</span><span>${w.name} ${duel.wardenLife}</span></div>
    </div>
    <div class="stats-grid">${stats.map(([k, v]) => `<div class="stat"><div class="stat-v">${v}</div><div class="stat-k">${k}</div></div>`).join("")}</div>
    <div class="turning"><h3>TURNING POINT</h3><p>${esc(tpText)}</p></div>
    <div class="advice"><h3>HER READ OF YOU</h3><p>${esc(adviceLine())}</p></div>
    <div class="settle-buttons">
      ${pendingBoonAfterWin ? `<button class="btn primary big" data-action="boon">✦ Choose your boon</button>` : ""}
      <button class="btn ${pendingBoonAfterWin ? "" : "primary"} big" data-action="rematch">↻ Rematch ${w.name}</button>
      ${won && duel.wardenIndex < 3 ? `<button class="btn big" data-action="next-warden">▶ Face ${WARDENS[duel.wardenIndex + 1].name}</button>` : ""}
      <button class="btn big" data-action="campaign">Campaign</button>
    </div>
    ${codexOpen ? codexHTML() : ""}
  </section>`;
}

function renderBoon() {
  app.innerHTML = `
  <section class="boon-screen">
    <h1 class="boon-title">✦ Choose a boon ✦</h1>
    <p class="hook small-hook">The mycelium rewards a gardener who lies well. Pick one — it stays for every match.</p>
    <div class="boon-row">
      ${boonChoices.map((b) => `<button class="boon-card" data-action="take-boon" data-id="${b.id}">
        <div class="boon-icon">✦</div><div class="boon-name">${b.name}</div>
        <div class="boon-text">${b.text}</div></button>`).join("")}
    </div>
    <button class="btn" data-action="campaign">Skip for now</button>
  </section>`;
}

function render() {
  if (screen === "title") renderTitle();
  else if (screen === "duel") renderDuel();
  else if (screen === "boon") renderBoon();
  else if (screen === "settlement") renderSettlement();
  fitStage();
}

function fitStage() {
  const stage = document.getElementById("stage");
  const scale = Math.min(window.innerWidth / 1280, window.innerHeight / 800, 1.6);
  stage.style.transform = `translate(-50%, -50%) scale(${scale})`;
}
window.addEventListener("resize", fitStage);

// ---------- actions ----------
function plant(lane) {
  if (phase !== "plant" || selected < 0) return;
  const id = duel.playerHand[selected];
  if (!id || planted.includes(id)) return;
  if (planted[lane]) plantOrder = plantOrder.filter((l) => l !== lane);
  planted[lane] = id;
  plantOrder.push(lane);
  selected = duel.playerHand.findIndex((h) => !planted.includes(h));
  hintLines = [];
  sfx.plant();
  render();
}
function unplant(lane) {
  if (phase !== "plant" || !planted[lane]) return;
  planted[lane] = null;
  plantOrder = plantOrder.filter((l) => l !== lane);
  sfx.unplant();
  render();
}
function doHint() {
  if (phase !== "plant") return;
  const hint = hintPick(duel);
  planted = [...hint.ids];
  plantOrder = [0, 1, 2];
  hintLines = hint.lines;
  banner = hint.labels.length
    ? `Hint plants a combo: ${hint.labels.map((l) => l.text).join(" + ")} — arithmetic on the right.`
    : "Hint plants for the counter wheel — arithmetic on the right. Rearrange freely.";
  bannerKind = "hint";
  sfx.pick();
  render();
}
function doReveal(instant = false) {
  if (phase !== "plant" || planted.some((p) => !p)) return;
  const wardenIds = wardenPick(duel);
  displayHand = [...duel.playerHand];
  preLife = { p: duel.playerLife, w: duel.wardenLife };
  lastRecord = resolveRound(duel, [...planted], wardenIds, { stakeLane, falseTrail: trailArmed });
  phase = instant ? "revealed" : "revealing";
  revealStep = instant ? 3 : 0;
  const burst = lastRecord.pCombo.length
    ? lastRecord.pCombo.map((c) => c.text + "!").join("  ·  ")
    : lastRecord.wCombo.length ? `Her combo: ${lastRecord.wCombo.map((c) => c.text).join(" + ")}` : "";
  banner = [burst, lastRecord.falseTrail ? "🐾 FALSE TRAIL LAID — she recorded the wrong suits" : "",
    `Damage: you deal ${lastRecord.damageToWarden}, take ${lastRecord.damageToPlayer}.`]
    .filter(Boolean).join(" &nbsp;·&nbsp; ");
  bannerKind = lastRecord.pCombo.length ? "burst" : lastRecord.falseTrail ? "trail" : "result";
  if (!instant) {
    sfx.flip();
    const step = () => {
      revealStep++;
      const lane = lastRecord.lanes[revealStep - 1];
      if (lane.winner === "player") sfx.win(); else if (lane.winner === "warden") sfx.hurt();
      if (revealStep >= 3) {
        phase = "revealed";
        if (lastRecord.pCombo.length) sfx.combo();
        render();
      } else { render(); setTimeout(step, 520); }
    };
    render();
    setTimeout(step, 420);
  } else render();
}
function doNext() {
  if (phase !== "revealed") return;
  if (duel.over) { finishMatch(); return; }
  planted = [null, null, null]; plantOrder = []; selected = -1;
  stakeLane = -1; trailArmed = false; phase = "plant"; lastRecord = null;
  displayHand = null; hintLines = [];
  banner = `Round ${duel.round}. ${duel.trailCharges > 0 ? "A false trail is still in your pocket (F)." : "No false trails left — she reads true now."}`;
  bannerKind = "taunt";
  render();
}
function finishMatch() {
  const won = duel.winner === "player";
  if (won) {
    const margin = duel.playerLife - duel.wardenLife;
    const stars = margin >= 14 ? 3 : margin >= 7 ? 2 : 1;
    progress.stars[duel.warden.id] = Math.max(progress.stars[duel.warden.id] || 0, stars);
    progress.unlocked = Math.max(progress.unlocked, Math.min(3, duel.wardenIndex + 1));
    const unowned = BOONS.filter((b) => !progress.boons.includes(b.id));
    pendingBoonAfterWin = unowned.length > 0;
    const rng = mulberry32(duel.seed + duel.wardenIndex * 977);
    boonChoices = [...unowned].sort(() => rng() - 0.5).slice(0, 3);
    sfx.fanfare();
  } else {
    pendingBoonAfterWin = false;
    sfx.lose();
  }
  saveProgress();
  screen = "settlement";
  render();
}

document.addEventListener("click", (ev) => {
  const el = ev.target.closest("[data-action]");
  if (!el || el.disabled) return;
  const action = el.dataset.action;
  if (action === "fight") { sfx.pick(); startDuel(Number(el.dataset.i)); }
  else if (action === "codex") { codexOpen = true; render(); }
  else if (action === "close-codex") { if (ev.target === el || el.tagName === "BUTTON") { codexOpen = false; render(); } }
  else if (action === "mute") { toggleMute(); render(); }
  else if (action === "pick" && phase === "plant") {
    const i = Number(el.dataset.i);
    if (!planted.includes(duel.playerHand[i])) { selected = i; sfx.pick(); render(); }
  }
  else if (action === "plant") plant(Number(el.dataset.lane));
  else if (action === "unplant") unplant(Number(el.dataset.lane));
  else if (action === "stake" && phase === "plant") {
    const lane = Number(el.dataset.lane);
    stakeLane = stakeLane === lane ? -1 : lane;
    if (stakeLane >= 0) sfx.stake();
    render();
  }
  else if (action === "trail" && phase === "plant" && duel.trailCharges > 0) {
    trailArmed = !trailArmed;
    if (trailArmed) sfx.trail();
    banner = trailArmed
      ? "🐾 False trail laid. Whatever you plant, she will record the suit that beats it."
      : "False trail lifted. She will record the truth this round.";
    bannerKind = "trail";
    render();
  }
  else if (action === "hint") doHint();
  else if (action === "undo" && phase === "plant") {
    const lane = plantOrder[plantOrder.length - 1];
    if (lane !== undefined) unplant(lane);
  }
  else if (action === "reveal") doReveal();
  else if (action === "next") doNext();
  else if (action === "quit" || action === "campaign") { screen = "title"; codexOpen = false; render(); }
  else if (action === "rematch") startDuel(duel.wardenIndex);
  else if (action === "next-warden") startDuel(duel.wardenIndex + 1);
  else if (action === "boon") { screen = "boon"; render(); }
  else if (action === "take-boon") {
    if (!progress.boons.includes(el.dataset.id)) progress.boons.push(el.dataset.id);
    pendingBoonAfterWin = false;
    saveProgress();
    screen = "title";
    render();
  }
});

document.addEventListener("keydown", (ev) => {
  const key = ev.key.toLowerCase();
  if (key === "m") { toggleMute(); render(); return; }
  if (key === "escape") { codexOpen = false; render(); return; }
  if (screen !== "duel") return;
  if (phase === "plant") {
    if (/^[1-8]$/.test(key)) {
      const i = Number(key) - 1;
      if (duel.playerHand[i] && !planted.includes(duel.playerHand[i])) { selected = i; sfx.pick(); render(); }
    } else if (key === "q") plant(0);
    else if (key === "w") plant(1);
    else if (key === "e") plant(2);
    else if (key === "s") {
      stakeLane = stakeLane >= 2 ? -1 : stakeLane + 1;
      if (stakeLane >= 0 && duel.spores <= 0) stakeLane = -1;
      if (stakeLane >= 0) sfx.stake();
      render();
    } else if (key === "f" && duel.trailCharges > 0) {
      trailArmed = !trailArmed;
      if (trailArmed) sfx.trail();
      banner = trailArmed ? "🐾 False trail laid. She will record the suit that beats what you plant."
        : "False trail lifted.";
      bannerKind = "trail";
      render();
    } else if (key === "h") doHint();
    else if (key === "u") { const lane = plantOrder[plantOrder.length - 1]; if (lane !== undefined) unplant(lane); }
    else if (key === "c") { codexOpen = !codexOpen; render(); }
    else if (key === "enter") doReveal();
  } else if (phase === "revealed" && key === "enter") doNext();
});

// ---------- deterministic screenshot states ----------
function shotCover() {
  progress = { unlocked: 2, stars: { pip: 3, sedge: 2 }, boons: ["heart"] };
  duel = newMatch(2, progress.boons, 20261218);
  duel.memory = [{ rain: 2 }, { root: 2 }, { rain: 1, ember: 1 }];
  duel.terrains = [TERRAINS[2], TERRAINS[4], TERRAINS[0]]; // Rich Loam, Still Air, Wet Hollow
  duel.playerHand = ["spore-8", "spore-6", "spore-4", "rain-7", "ember-5", "root-3", "rain-2"];
  duel.wardenHand = ["root-6", "ember-4", "rain-8", "spore-3", "root-2", "ember-8", "rain-4"];
  duel.round = 5;
  duel.spores = 2; duel.trailCharges = 2;
  planted = ["spore-8", "spore-6", "spore-4"];
  trailArmed = true; stakeLane = -1;
  displayHand = [...duel.playerHand];
  preLife = { p: 17, w: 14 };
  lastRecord = resolveRound(duel, [...planted], ["root-6", "ember-4", "rain-8"],
    { stakeLane: -1, falseTrail: true });
  // Stage the frame: round 5, life totals mid-match, hand as planted-from.
  duel.playerLife = 16; duel.wardenLife = 6;
  duel.playerHand = ["rain-7", "ember-5", "root-3", "rain-2"];
  displayHand = duel.playerHand;
  phase = "revealed"; revealStep = 3;
  banner = `SPORE BLOOM ×3 +4 each! &nbsp;·&nbsp; 🐾 FALSE TRAIL LAID — she recorded Ember, Ember, Ember &nbsp;·&nbsp; Damage: you deal ${lastRecord.damageToWarden}, take ${lastRecord.damageToPlayer}.`;
  bannerKind = "burst";
  screen = "duel";
  render();
}

function shotTitle() {
  progress = { unlocked: 2, stars: { pip: 3, sedge: 2 }, boons: ["heart", "trail"] };
  screen = "title";
  render();
}

function stagedSettlement(won) {
  progress = { unlocked: 3, stars: { pip: 3, sedge: 2, jack: 1 }, boons: ["heart", "trail"] };
  duel = newMatch(won ? 2 : 3, progress.boons, 424242);
  // Play a real bot match so history/stats/turning point are genuine,
  // then stage the final life totals for the frame.
  let guard = 0;
  while (!duel.over && guard++ < 12) {
    const hint = hintPick(duel);
    resolveRound(duel, hint.ids, wardenPick(duel),
      { stakeLane: duel.spores > 0 && duel.round === 3 ? 1 : -1, falseTrail: duel.round === 2 || duel.round === 5 });
  }
  duel.winner = won ? "player" : "warden";
  const startLife = 30 + (progress.boons.includes("heart") ? 4 : 0);
  duel.playerLife = won ? Math.max(1, startLife - duel.stats.damageTaken) : 0;
  duel.wardenLife = won ? 0 : Math.max(3, duel.warden.life - duel.stats.damageDealt);
  pendingBoonAfterWin = won;
  screen = "settlement";
  render();
}

// ---------- self-test ----------
function selftest() {
  const checks = [];
  const ok = (name, cond) => checks.push([name, !!cond]);
  const C = (id) => CARD_BY_ID[id];
  // combos
  ok("bloom +4 each", comboBonuses([C("spore-8"), C("spore-6"), C("spore-4")]).bonus.join() === "4,4,4");
  ok("pair +2", comboBonuses([C("rain-8"), C("rain-6"), C("root-4")]).bonus.join() === "2,2,0");
  ok("run +3 each", comboBonuses([C("rain-4"), C("ember-5"), C("root-6")]).bonus.join() === "3,3,3");
  ok("twin +2", comboBonuses([C("rain-5"), C("ember-5"), C("root-2")]).bonus.join() === "2,2,0");
  // counter wheel + elder
  ok("rain counters ember +2", laneTotal(C("rain-5"), C("ember-5"), 0, TERRAINS[4]).total === 7);
  ok("elder counters +3", laneTotal(C("rain-9"), C("ember-5"), 0, TERRAINS[4]).total === 12);
  ok("no counter vs root", laneTotal(C("rain-5"), C("root-5"), 0, TERRAINS[4]).total === 5);
  ok("terrain +1", laneTotal(C("spore-5"), C("rain-5"), 0, TERRAINS[2]).total === 6);
  // false trail inverts memory
  const m = newMatch(1, [], 777);
  m.playerHand = ["spore-8", "spore-6", "rain-4", "ember-2", "root-3", "rain-7", "ember-5"];
  m.wardenHand = ["root-7", "ember-5", "rain-6", "spore-3", "root-2", "ember-8", "rain-4"];
  const before = m.trailCharges;
  const rec = resolveRound(m, ["spore-8", "spore-6", "rain-4"], ["root-7", "ember-5", "rain-6"],
    { falseTrail: true, stakeLane: 0 });
  ok("trail recorded inverted (spore→ember, rain→root)",
    rec.recorded.join() === "ember,ember,root" && m.memory[0].ember === 1 && !m.memory[0].spore);
  ok("trail charge spent", m.trailCharges === before - 1 && m.trailsLaid === 1);
  ok("stake doubles lane damage", rec.lanes[0].dmg === (rec.lanes[0].p.total - rec.lanes[0].w.total) * 2);
  // sprout gains spore on lane loss
  const m2 = newMatch(0, [], 888);
  m2.playerHand = ["rain-1", "ember-2", "root-3", "rain-7", "ember-5", "spore-4", "root-6"];
  m2.wardenHand = ["ember-9", "rain-2", "spore-2", "root-4", "ember-3", "rain-5", "spore-6"];
  const sporesBefore = m2.spores;
  resolveRound(m2, ["rain-1", "ember-2", "root-3"], ["ember-9", "rain-2", "spore-2"], {});
  ok("sprout loss gains spore", m2.spores === sporesBefore + 1);
  // hint + warden pick are legal trios
  const m3 = newMatch(3, [], 999);
  const hint = hintPick(m3);
  ok("hint trio legal", hint.ids.length === 3 && new Set(hint.ids).size === 3 &&
    hint.ids.every((id) => m3.playerHand.includes(id)) && hint.lines.length === 3);
  const wp = wardenPick(m3);
  ok("warden trio legal", wp.length === 3 && new Set(wp).size === 3);
  // full bot matches terminate with a winner vs every warden
  for (let wi = 0; wi < 4; wi++) {
    const mm = newMatch(wi, [], 1000 + wi);
    let g = 0;
    while (!mm.over && g++ < 20) {
      resolveRound(mm, hintPick(mm).ids, wardenPick(mm),
        { falseTrail: mm.round === 2, stakeLane: mm.spores > 0 && mm.round === 4 ? 0 : -1 });
    }
    ok(`match vs ${WARDENS[wi].name} terminates`, mm.over && ["player", "warden", "draw"].includes(mm.winner));
  }
  // UI flow: start, hint-plant, trail, reveal, next
  startDuel(0, 31337);
  doHint();
  ok("UI hint plants 3", planted.every(Boolean));
  trailArmed = true;
  doReveal(true);
  ok("UI reveal resolves", phase === "revealed" && lastRecord && duel.history.length === 1);
  ok("UI trail poisoned memory", lastRecord.falseTrail === true);
  doNext();
  ok("UI next round", phase === "plant" && duel.round === 2);
  // keyboard flow: pick/plant QWE, F trail, U undo, H hint, S stake, Enter reveal
  startDuel(1, 555);
  const key = (k) => document.dispatchEvent(new KeyboardEvent("keydown", { key: k }));
  key("1"); key("q"); key("2"); key("w"); key("3"); key("e");
  ok("keyboard plants 3 lanes", planted.every(Boolean));
  key("f");
  ok("keyboard F arms false trail", trailArmed === true);
  key("u");
  ok("keyboard U undoes", planted.filter(Boolean).length === 2);
  key("h");
  ok("keyboard H hint replants", planted.every(Boolean) && hintLines.length === 3);
  key("s");
  ok("keyboard S stakes lane I", stakeLane === 0);
  key("enter");
  ok("keyboard Enter reveals with trail+stake",
    phase === "revealing" && lastRecord.falseTrail === true && lastRecord.lanes[0].staked === true);
  const failed = checks.filter(([, pass]) => !pass);
  const text = failed.length
    ? `SELFTEST FAIL ${failed.map(([n]) => n).join("; ")}`
    : `SELFTEST OK ${checks.length} checks`;
  console.log(text);
  document.title = text;
  const div = document.createElement("div");
  div.id = "selftest-result";
  div.textContent = text;
  document.body.appendChild(div);
}

// ---------- boot ----------
if (SHOT === "cover") shotCover();
else if (SHOT === "title") shotTitle();
else if (SHOT === "victory") stagedSettlement(true);
else if (SHOT === "defeat") stagedSettlement(false);
else if (params.has("selftest")) { render(); selftest(); }
else render();
fitStage();
