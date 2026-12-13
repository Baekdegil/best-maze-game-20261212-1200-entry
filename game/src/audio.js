// Synthesised WebAudio: no audio files. A soft lantern-room pad under
// footsteps, keys, bells and gates. Starts on the first user gesture.
let ctx = null, master = null, muted = false, padOn = false;

export function ensureAudio() {
  if (ctx) { if (ctx.state === 'suspended') ctx.resume(); return; }
  try {
    ctx = new (window.AudioContext || window.webkitAudioContext)();
    master = ctx.createGain(); master.gain.value = 0.5; master.connect(ctx.destination);
    startPad();
  } catch { ctx = null; }
}
export function toggleMute() {
  muted = !muted;
  if (master) master.gain.value = muted ? 0 : 0.5;
  return muted;
}
function tone(freq, dur, type = 'sine', vol = 0.2, slideTo = null, delay = 0) {
  if (!ctx || muted) return;
  const t0 = ctx.currentTime + delay;
  const o = ctx.createOscillator(), g = ctx.createGain();
  o.type = type; o.frequency.setValueAtTime(freq, t0);
  if (slideTo) o.frequency.exponentialRampToValueAtTime(slideTo, t0 + dur);
  g.gain.setValueAtTime(vol, t0);
  g.gain.exponentialRampToValueAtTime(0.001, t0 + dur);
  o.connect(g); g.connect(master); o.start(t0); o.stop(t0 + dur + 0.02);
}
function noise(dur, vol = 0.15, freq = 800) {
  if (!ctx || muted) return;
  const n = Math.floor(ctx.sampleRate * dur);
  const buf = ctx.createBuffer(1, n, ctx.sampleRate);
  const d = buf.getChannelData(0);
  for (let i = 0; i < n; i++) d[i] = (Math.random() * 2 - 1) * (1 - i / n);
  const src = ctx.createBufferSource(); src.buffer = buf;
  const f = ctx.createBiquadFilter(); f.type = 'lowpass'; f.frequency.value = freq;
  const g = ctx.createGain(); g.gain.value = vol;
  src.connect(f); f.connect(g); g.connect(master); src.start();
}
function startPad() { // two detuned low sines: the deep humming
  if (!ctx || padOn) return; padOn = true;
  for (const [freq, vol] of [[98, 0.035], [147.5, 0.022], [196, 0.014]]) {
    const o = ctx.createOscillator(), g = ctx.createGain(), lfo = ctx.createOscillator(), lg = ctx.createGain();
    o.type = 'sine'; o.frequency.value = freq; g.gain.value = vol;
    lfo.frequency.value = 0.07 + freq / 4000; lg.gain.value = vol * 0.5;
    lfo.connect(lg); lg.connect(g.gain);
    o.connect(g); g.connect(master); o.start(); lfo.start();
  }
}
export function playEvent(name) {
  if (!ctx || muted) return;
  switch (name) {
    case 'start': tone(392, 0.25, 'triangle', 0.2); tone(587, 0.35, 'triangle', 0.2, null, 0.12); break;
    case 'key': tone(880, 0.18, 'triangle', 0.25); tone(1318, 0.3, 'triangle', 0.25, null, 0.1); break;
    case 'gem': tone(1568, 0.16, 'sine', 0.2, 2093); break;
    case 'oil': tone(523, 0.2, 'sine', 0.18, 784); break;
    case 'bellPickup': tone(1046, 0.3, 'sine', 0.2); break;
    case 'chest': [784, 988, 1175, 1568].forEach((f, i) => tone(f, 0.28, 'triangle', 0.22, null, i * 0.09)); break;
    case 'portal': tone(392, 0.55, 'sine', 0.24, 1568); tone(1568, 0.4, 'sine', 0.14, 587, 0.3); break;
    case 'bell': tone(659, 1.1, 'sine', 0.3); tone(987, 0.9, 'sine', 0.16, null, 0.02);
                 tone(1318, 0.7, 'sine', 0.1, null, 0.04); break;
    case 'gate': noise(0.5, 0.2, 300); tone(130, 0.55, 'sawtooth', 0.08, 87); break;
    case 'hurt': tone(220, 0.3, 'sawtooth', 0.22, 110); noise(0.2, 0.18, 600); break;
    case 'shears': tone(1175, 0.14, 'triangle', 0.2, 1568); tone(1568, 0.2, 'triangle', 0.18, null, 0.08); break;
    case 'vine': noise(0.35, 0.16, 1400); tone(660, 0.25, 'triangle', 0.16, 990, 0.05); break;
    case 'crumble': noise(0.55, 0.22, 260); tone(98, 0.5, 'sine', 0.2, 55); break;
    case 'achievement': [1046, 1318, 1568].forEach((f, i) => tone(f, 0.3, 'triangle', 0.2, null, i * 0.09)); break;
    case 'waypoint': tone(740, 0.08, 'sine', 0.08); break;
    case 'clear': [523, 659, 784, 1046].forEach((f, i) => tone(f, 0.35, 'triangle', 0.22, null, i * 0.13)); break;
    case 'victory': [523, 659, 784, 1046, 1318, 1568].forEach((f, i) => tone(f, 0.5, 'triangle', 0.24, null, i * 0.16)); break;
    case 'gameover': tone(392, 0.7, 'triangle', 0.22, 196); tone(196, 1.1, 'sine', 0.2, 98, 0.4); break;
  }
}
export function footstep(sprint) { noise(0.05, sprint ? 0.05 : 0.032, 500); }
