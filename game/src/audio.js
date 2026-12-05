// Synthesised sound only: no audio files, no network. Everything is an
// oscillator or filtered noise through one WebAudio graph, started on the
// first key press or click (the browser's autoplay rule).
let ctx = null;
let muted = false;
let engineOsc = null;
let engineGain = null;
let noiseBuffer = null;

function ensure() {
  if (ctx !== null) return ctx;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  ctx = new AC();
  noiseBuffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = noiseBuffer.getChannelData(0);
  for (let i = 0; i < data.length; i += 1) data[i] = Math.random() * 2 - 1;
  engineOsc = ctx.createOscillator();
  engineOsc.type = 'sawtooth';
  engineOsc.frequency.value = 42;
  engineGain = ctx.createGain();
  engineGain.gain.value = 0;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  engineOsc.connect(filter);
  filter.connect(engineGain);
  engineGain.connect(ctx.destination);
  engineOsc.start();
  return ctx;
}

/** Call from the first user gesture; also resumes a suspended context. */
export function unlockAudio() {
  const c = ensure();
  if (c !== null && c.state === 'suspended') void c.resume();
}

export function setMuted(value) {
  muted = value;
  if (engineGain !== null) engineGain.gain.value = 0;
}
export function isMuted() {
  return muted;
}

/** Engine hum follows throttle: 0 is silent, 1 is full burn. */
export function engineHum(throttle) {
  if (muted || ctx === null || engineGain === null || engineOsc === null) return;
  const t = ctx.currentTime;
  engineGain.gain.setTargetAtTime(throttle * 0.05, t, 0.08);
  engineOsc.frequency.setTargetAtTime(42 + throttle * 46, t, 0.08);
}

function blip(freq, seconds, type, volume, when = 0) {
  if (muted || ctx === null) return;
  const t = ctx.currentTime + when;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.value = freq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, t);
  gain.gain.linearRampToValueAtTime(volume, t + 0.015);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(t);
  osc.stop(t + seconds + 0.05);
}

function noiseBurst(seconds, volume, filterFreq) {
  if (muted || ctx === null || noiseBuffer === null) return;
  const t = ctx.currentTime;
  const src = ctx.createBufferSource();
  src.buffer = noiseBuffer;
  const filter = ctx.createBiquadFilter();
  filter.type = 'bandpass';
  filter.frequency.value = filterFreq;
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(volume, t);
  gain.gain.exponentialRampToValueAtTime(0.0001, t + seconds);
  src.connect(filter);
  filter.connect(gain);
  gain.connect(ctx.destination);
  src.start(t);
  src.stop(t + seconds);
}

export function playScan() {
  ensure();
  blip(880, 0.5, 'sine', 0.12);
  blip(1320, 0.4, 'sine', 0.07, 0.08);
}

export function playSurvey() {
  ensure();
  blip(523, 0.18, 'triangle', 0.12);
  blip(659, 0.18, 'triangle', 0.12, 0.1);
  blip(784, 0.3, 'triangle', 0.14, 0.2);
}

export function playDiscovery() {
  ensure();
  const notes = [523, 659, 784, 1047];
  notes.forEach((n, i) => blip(n, 0.45, 'triangle', 0.13, i * 0.09));
  noiseBurst(0.5, 0.05, 2400);
}

export function playThud() {
  ensure();
  noiseBurst(0.18, 0.16, 220);
  blip(70, 0.2, 'sine', 0.18);
}

export function playDock() {
  ensure();
  blip(440, 0.15, 'sine', 0.1);
  blip(660, 0.25, 'sine', 0.1, 0.12);
}

export function playAlarm() {
  ensure();
  blip(220, 0.22, 'square', 0.05);
  blip(220, 0.22, 'square', 0.05, 0.28);
}
