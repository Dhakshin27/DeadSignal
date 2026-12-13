// All sound is synthesised with WebAudio, so the build carries no audio files.
let ctx, master, ambient, ambientFilter, thrust, noiseBuf, creakTimer;
let muted = false;

export function initAudio() {
  if (ctx) return ctx.resume();
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return;
  ctx = new AC();
  master = ctx.createGain(); master.gain.value = muted ? 0 : 0.7; master.connect(ctx.destination);
  noiseBuf = ctx.createBuffer(1, ctx.sampleRate * 2, ctx.sampleRate);
  const d = noiseBuf.getChannelData(0);
  for (let i = 0; i < d.length; i++) d[i] = Math.random() * 2 - 1;

  ambient = ctx.createGain(); ambient.gain.value = 0;
  ambientFilter = ctx.createBiquadFilter(); ambientFilter.type = 'lowpass'; ambientFilter.frequency.value = 900;
  ambient.connect(ambientFilter).connect(master);
  loop(0.16, 'lowpass', 320);                      // ventilation
  [[55, 0.09], [110.3, 0.025], [164.6, 0.012], [82.4, 0.04]].forEach(([f, g], i) => {
    const o = ctx.createOscillator(), a = ctx.createGain(), l = ctx.createOscillator(), lg = ctx.createGain();
    o.type = i ? 'sine' : 'triangle'; o.frequency.value = f; a.gain.value = g;
    l.frequency.value = 0.05 + i * 0.031; lg.gain.value = g * 0.7; l.connect(lg).connect(a.gain);
    o.connect(a).connect(ambient); o.start(); l.start();
  });
  ambient.gain.linearRampToValueAtTime(1, ctx.currentTime + 3);

  thrust = ctx.createGain(); thrust.gain.value = 0;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = 'bandpass'; f.frequency.value = 1400;
  s.connect(f).connect(thrust).connect(master); s.start();

  creakTimer = setInterval(() => {
    if (Math.random() < 0.35) tone(70 + Math.random() * 90, 0.9, 'sawtooth', 0.025, 40 + Math.random() * 50, 500);
  }, 4000);
}

function loop(gain, type, freq) {
  const s = ctx.createBufferSource(); s.buffer = noiseBuf; s.loop = true;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = gain;
  s.connect(f).connect(g).connect(ambient); s.start();
}

function tone(freq, dur, type = 'sine', gain = 0.12, endFreq, lp = 6000, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain(), f = ctx.createBiquadFilter();
  o.type = type; o.frequency.setValueAtTime(freq, t);
  if (endFreq) o.frequency.exponentialRampToValueAtTime(endFreq, t + dur);
  f.type = 'lowpass'; f.frequency.value = lp;
  g.gain.setValueAtTime(0.0001, t);
  g.gain.exponentialRampToValueAtTime(gain, t + 0.015);
  g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  o.connect(f).connect(g).connect(master); o.start(t); o.stop(t + dur + 0.05);
}

function noise(dur, gain, type, freq, delay = 0) {
  if (!ctx) return;
  const t = ctx.currentTime + delay;
  const s = ctx.createBufferSource(); s.buffer = noiseBuf;
  const f = ctx.createBiquadFilter(); f.type = type; f.frequency.value = freq;
  const g = ctx.createGain();
  g.gain.setValueAtTime(gain, t); g.gain.exponentialRampToValueAtTime(0.0001, t + dur);
  s.connect(f).connect(g).connect(master); s.start(t, Math.random()); s.stop(t + dur + 0.05);
}

export const sfx = {
  impact() { noise(2.2, 0.9, 'lowpass', 400); tone(90, 1.8, 'sine', 0.6, 28); noise(0.3, 0.5, 'highpass', 2000); tone(300, 1.2, 'sawtooth', 0.1, 60, 900, 0.15); },
  alarm() { for (let i = 0; i < 3; i++) tone(660, 0.22, 'square', 0.05, 520, 1800, i * 0.42); },
  spark() { noise(0.12, 0.12, 'highpass', 3500); noise(0.06, 0.1, 'highpass', 5000, 0.08); },
  click() { tone(1500, 0.05, 'square', 0.03); },
  page() { noise(0.09, 0.14, 'bandpass', 2400); noise(0.07, 0.08, 'highpass', 3600, 0.05); },
  door() { noise(0.9, 0.18, 'bandpass', 500); tone(120, 0.7, 'sawtooth', 0.06, 70, 600); },
  denied() { tone(220, 0.16, 'square', 0.07, null, 1200); tone(180, 0.25, 'square', 0.07, null, 1200, 0.18); },
  pickup() { [880, 1320, 1760].forEach((f, i) => tone(f, 0.25, 'sine', 0.09, null, 6000, i * 0.07)); },
  install() { noise(0.08, 0.3, 'bandpass', 1800); [440, 660, 990].forEach((f, i) => tone(f, 0.4, 'triangle', 0.08, null, 6000, 0.1 + i * 0.12)); },
  wrist() { tone(700, 0.12, 'sine', 0.08, 1100); },
  blip() { tone(1150 + Math.random() * 250, 0.035, 'sine', 0.018); },
  warn() { tone(980, 0.15, 'square', 0.06); tone(980, 0.15, 'square', 0.06, null, 6000, 0.25); },
  bump() { noise(0.25, 0.4, 'lowpass', 500); tone(100, 0.25, 'sine', 0.25, 45); },
  complete() { [262, 330, 392, 523].forEach((f, i) => tone(f, 2.6, 'sine', 0.08, null, 4000, i * 0.18)); },
};

export function setThrust(v) { if (thrust) thrust.gain.setTargetAtTime(v * 0.06, ctx.currentTime, 0.1); }
export function setOutside(out) { if (ambientFilter) ambientFilter.frequency.setTargetAtTime(out ? 160 : 900, ctx.currentTime, 0.4); }
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.7;
  return muted;
}
