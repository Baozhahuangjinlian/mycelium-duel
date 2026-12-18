// MYCELIUM v2 — tiny WebAudio sfx, no assets. M toggles mute.

let ctx = null;
let unlocked = false;
if (typeof window !== "undefined") {
  const unlock = () => { unlocked = true; };
  window.addEventListener("pointerdown", unlock, { once: true });
  window.addEventListener("keydown", unlock, { once: true });
}
export let muted = false;
try { muted = localStorage.getItem("mycelium-muted") === "1"; } catch { /* private mode */ }

export function toggleMute() {
  muted = !muted;
  try { localStorage.setItem("mycelium-muted", muted ? "1" : "0"); } catch { /* ignore */ }
  return muted;
}

function tone(freq, dur = 0.12, type = "sine", gain = 0.12, delay = 0, slide = 0) {
  if (muted || !unlocked) return;
  try {
    ctx = ctx || new (window.AudioContext || window.webkitAudioContext)();
    if (ctx.state === "suspended") ctx.resume();
    const t = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const g = ctx.createGain();
    osc.type = type;
    osc.frequency.setValueAtTime(freq, t);
    if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(40, freq + slide), t + dur);
    g.gain.setValueAtTime(gain, t);
    g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
    osc.connect(g).connect(ctx.destination);
    osc.start(t); osc.stop(t + dur + 0.02);
  } catch { /* audio is decoration */ }
}

export const sfx = {
  pick: () => tone(620, 0.07, "triangle", 0.08),
  plant: () => { tone(240, 0.12, "sine", 0.14, 0, -90); tone(480, 0.08, "triangle", 0.06, 0.03); },
  unplant: () => tone(420, 0.08, "triangle", 0.07, 0, -140),
  flip: () => tone(880, 0.09, "triangle", 0.09, 0, 320),
  win: () => [523, 659, 784].forEach((f, i) => tone(f, 0.16, "triangle", 0.11, i * 0.09)),
  lose: () => [392, 330, 262].forEach((f, i) => tone(f, 0.18, "sine", 0.11, i * 0.1)),
  combo: () => [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.14, "triangle", 0.1, i * 0.07)),
  stake: () => { tone(196, 0.2, "square", 0.05); tone(294, 0.2, "square", 0.05, 0.08); },
  trail: () => { tone(740, 0.1, "sine", 0.09, 0, -260); tone(520, 0.12, "sine", 0.09, 0.1, -180); },
  hurt: () => tone(150, 0.16, "sawtooth", 0.06, 0, -60),
  fanfare: () => [523, 659, 784, 1047, 784, 1047].forEach((f, i) => tone(f, 0.22, "triangle", 0.12, i * 0.13)),
};
