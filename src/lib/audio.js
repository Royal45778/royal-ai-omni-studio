// Offline procedural Web Audio API soundscape generator (zero external MP3 files).
// Produces gentle cosmic pads, soft rain/wind shimmer, and delicate chime reactions.

let audioCtx = null;
let activeNodes = null;

function ensureCtx() {
  if (typeof window === 'undefined') return null;
  const AC = window.AudioContext || window.webkitAudioContext;
  if (!AC) return null;
  if (!audioCtx) audioCtx = new AC();
  if (audioCtx.state === 'suspended') audioCtx.resume().catch(() => {});
  return audioCtx;
}

export function playChime(freq = 587.33, type = 'sine', volume = 0.045) {
  const ctx = ensureCtx();
  if (!ctx) return;
  const now = ctx.currentTime;
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, now);
  osc.frequency.exponentialRampToValueAtTime(freq * 1.02, now + 0.35);
  gain.gain.setValueAtTime(0.0001, now);
  gain.gain.exponentialRampToValueAtTime(volume, now + 0.04);
  gain.gain.exponentialRampToValueAtTime(0.0001, now + 0.65);
  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(now);
  osc.stop(now + 0.7);
}

export function playTapHeartSound() {
  playChime(523.25, 'sine', 0.035);
  setTimeout(() => playChime(659.25, 'sine', 0.03), 70);
  setTimeout(() => playChime(783.99, 'triangle', 0.025), 140);
}

export function startAmbientPad(mood = 'Calm') {
  stopAmbientPad();
  const ctx = ensureCtx();
  if (!ctx) return false;

  const master = ctx.createGain();
  master.gain.setValueAtTime(0.0001, ctx.currentTime);
  master.gain.exponentialRampToValueAtTime(0.055, ctx.currentTime + 1.2);
  master.connect(ctx.destination);

  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.setValueAtTime(mood === 'Dance' ? 780 : 460, ctx.currentTime);
  filter.connect(master);

  const chords = {
    Sweet: [261.63, 329.63, 392.0, 493.88],
    Joy: [293.66, 369.99, 440.0, 554.37],
    Calm: [220.0, 261.63, 329.63, 392.0],
    Wise: [196.0, 246.94, 293.66, 369.99],
    Fierce: [220.0, 261.63, 329.63, 440.0],
    Mystic: [246.94, 293.66, 369.99, 440.0],
    Alert: [233.08, 293.66, 349.23, 440.0],
  };
  const notes = chords[mood] || chords.Calm;

  const oscs = notes.map((f, idx) => {
    const osc = ctx.createOscillator();
    osc.type = idx % 2 === 0 ? 'sine' : 'triangle';
    osc.frequency.setValueAtTime(f * 0.5, ctx.currentTime);
    osc.detune.setValueAtTime((idx - 1.5) * 6, ctx.currentTime);
    const g = ctx.createGain();
    g.gain.setValueAtTime(0.22 / notes.length, ctx.currentTime);
    osc.connect(g);
    g.connect(filter);
    osc.start();
    return osc;
  });

  // Subtle breathing LFO
  const lfo = ctx.createOscillator();
  const lfoGain = ctx.createGain();
  lfo.frequency.setValueAtTime(0.18, ctx.currentTime);
  lfoGain.gain.setValueAtTime(140, ctx.currentTime);
  lfo.connect(lfoGain);
  lfoGain.connect(filter.frequency);
  lfo.start();

  activeNodes = { oscs, lfo, master };
  return true;
}

export function stopAmbientPad() {
  if (!activeNodes || !audioCtx) return;
  try {
    const { oscs, lfo, master } = activeNodes;
    const now = audioCtx.currentTime;
    master.gain.cancelScheduledValues(now);
    master.gain.setTargetAtTime(0.0001, now, 0.15);
    setTimeout(() => {
      try {
        oscs.forEach((o) => o.stop());
        lfo.stop();
        master.disconnect();
      } catch {
        // Already stopped
      }
    }, 500);
  } catch {
    // Ignore audio teardown issues
  }
  activeNodes = null;
}
