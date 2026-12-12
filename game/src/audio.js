// All sound is synthesized with WebAudio: soft footsteps, shard chimes, gate
// rumbles, a sentinel heartbeat that quickens as it nears, and a slow
// gamelan-flavoured pentatonic ambience. No audio files, no network.
let ctx = null;
let master = null;
let muted = false;
let ambienceTimer = null;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return ctx; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain();
    master.gain.value = muted ? 0 : 0.5;
    master.connect(ctx.destination);
  } catch { ctx = null; }
  return ctx;
}

export function setMuted(value) {
  muted = value;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
export function isMuted() { return muted; }

function tone(freq, dur, type = 'sine', gain = 0.16, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  const g = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, t0);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(0, t0);
  g.gain.linearRampToValueAtTime(gain, t0 + 0.012);
  g.gain.exponentialRampToValueAtTime(0.0001, t0 + dur);
  osc.connect(g); g.connect(master);
  osc.start(t0); osc.stop(t0 + dur + 0.05);
}

function noiseBurst(dur, gain = 0.08, lowpass = 900) {
  if (!ctx || muted) return;
  const len = Math.floor(ctx.sampleRate * dur);
  const buffer = ctx.createBuffer(1, len, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < len; i++) data[i] = (Math.random() * 2 - 1) * (1 - i / len);
  const src = ctx.createBufferSource(); src.buffer = buffer;
  const filter = ctx.createBiquadFilter(); filter.type = 'lowpass'; filter.frequency.value = lowpass;
  const g = ctx.createGain(); g.gain.value = gain;
  src.connect(filter); filter.connect(g); g.connect(master);
  src.start();
}

export const sfx = {
  step() { noiseBurst(0.05, 0.035, 700); },
  bump() { tone(90, 0.09, 'triangle', 0.12, 60); },
  chalk() { noiseBurst(0.08, 0.06, 2400); },
  shard() { tone(880, 0.35, 'sine', 0.16); tone(1318, 0.45, 'sine', 0.12, null, 0.09); },
  key() { tone(1568, 0.2, 'triangle', 0.14); tone(2093, 0.3, 'triangle', 0.1, null, 0.08); },
  torch() { noiseBurst(0.25, 0.07, 1600); tone(523, 0.3, 'sine', 0.08); },
  gateOpen() { tone(98, 0.7, 'sawtooth', 0.07, 65); noiseBurst(0.6, 0.09, 400); },
  exitUnlocked() { [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.5, 'sine', 0.13, null, i * 0.11)); },
  mistTrap() { tone(392, 0.5, 'sine', 0.12, 196); noiseBurst(0.45, 0.1, 600); },
  caught() { tone(220, 0.6, 'sawtooth', 0.12, 110); tone(233, 0.6, 'sawtooth', 0.08, 116, 0.05); },
  heartbeat(intensity) { tone(58, 0.14, 'sine', 0.05 + intensity * 0.16, 45); },
  levelWin() { [392, 523, 659, 784].forEach((f, i) => tone(f, 0.6, 'triangle', 0.14, null, i * 0.13)); },
  finalWin() { [392, 523, 659, 784, 1046, 1318].forEach((f, i) => tone(f, 0.8, 'triangle', 0.14, null, i * 0.15)); },
};

// Slow slendro-ish pentatonic plucks over a low gong, quiet enough to think in.
const GAMELAN_SCALE = [262, 294, 330, 392, 440, 523, 587];
let ambienceStep = 0;

export function startAmbience() {
  if (!ctx || ambienceTimer) return;
  const pluck = () => {
    if (!muted) {
      const note = GAMELAN_SCALE[Math.floor(Math.random() * GAMELAN_SCALE.length)];
      tone(note, 1.6, 'sine', 0.035);
      tone(note * 2.02, 0.9, 'sine', 0.012);
      if (ambienceStep % 8 === 0) tone(98, 3.2, 'sine', 0.05);
      ambienceStep++;
    }
    ambienceTimer = setTimeout(pluck, 1400 + Math.random() * 1600);
  };
  pluck();
}

export function stopAmbience() {
  if (ambienceTimer) clearTimeout(ambienceTimer);
  ambienceTimer = null;
}
