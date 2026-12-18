// Tiny WebAudio synth: card thocks, flips, combo chimes, damage thuds.
// No audio files — every sound is a few oscillators, made on the spot.

let ctx = null;
export let muted = false;
export function toggleMute() { muted = !muted; return muted; }

function ensure() {
  if (!ctx) { try { ctx = new (window.AudioContext || window.webkitAudioContext)(); } catch { ctx = null; } }
  if (ctx && ctx.state === 'suspended') ctx.resume();
  return ctx;
}

function tone(freq, dur, type = 'sine', gain = 0.16, when = 0, slide = 0) {
  if (muted || !ensure()) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator(), g = ctx.createGain();
  osc.type = type; osc.frequency.setValueAtTime(freq, t);
  if (slide) osc.frequency.exponentialRampToValueAtTime(Math.max(30, freq + slide), t + dur);
  g.gain.setValueAtTime(gain, t);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  osc.connect(g).connect(ctx.destination);
  osc.start(t); osc.stop(t + dur + 0.02);
}

export const sfx = {
  pick:   () => tone(620, 0.07, 'triangle', 0.1),
  place:  () => { tone(180, 0.12, 'sine', 0.22, 0, -70); tone(920, 0.05, 'triangle', 0.06); },
  flip:   () => tone(440, 0.14, 'triangle', 0.12, 0, 520),
  combo:  () => [523, 659, 784, 1047].forEach((f, i) => tone(f, 0.22, 'triangle', 0.14, i * 0.07)),
  hit:    () => { tone(120, 0.24, 'sawtooth', 0.16, 0, -60); tone(70, 0.3, 'sine', 0.24); },
  hurt:   () => tone(220, 0.26, 'sawtooth', 0.13, 0, -130),
  draw:   () => tone(392, 0.16, 'sine', 0.1),
  stake:  () => { tone(784, 0.12, 'square', 0.07); tone(1175, 0.18, 'square', 0.07, 0.09); },
  win:    () => [392, 523, 659, 784, 1047].forEach((f, i) => tone(f, 0.4, 'triangle', 0.16, i * 0.13)),
  lose:   () => [392, 330, 262, 196].forEach((f, i) => tone(f, 0.42, 'triangle', 0.15, i * 0.16)),
  click:  () => tone(520, 0.06, 'triangle', 0.08),
};
