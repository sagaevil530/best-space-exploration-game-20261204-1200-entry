// Ember Reach — sound: every beep, chime and drone is synthesized here.
// One clear job: WebAudio effects and a quiet generative music bed, no audio files.

const MUSIC_CHORDS = [
  [110.0, 164.81, 220.0],
  [87.31, 130.81, 174.61],
  [98.0, 146.83, 196.0],
  [123.47, 164.81, 246.94],
];

export function createAudio() {
  return {
    ctx: null,
    master: null,
    musicGain: null,
    thrustGain: null,
    thrustSource: null,
    muted: false,
    musicTimer: null,
    chordIndex: 0,
  };
}

export function ensureAudio(audio) {
  if (audio.ctx) {
    if (audio.ctx.state === 'suspended') audio.ctx.resume();
    return;
  }
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return;
  const ctx = new Ctx();
  audio.ctx = ctx;
  audio.master = ctx.createGain();
  audio.master.gain.value = audio.muted ? 0 : 0.9;
  audio.master.connect(ctx.destination);

  // Thrust: a looped noise buffer through a low-pass filter, gain follows thrust.
  const buffer = ctx.createBuffer(1, ctx.sampleRate, ctx.sampleRate);
  const data = buffer.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  const source = ctx.createBufferSource();
  source.buffer = buffer;
  source.loop = true;
  const filter = ctx.createBiquadFilter();
  filter.type = 'lowpass';
  filter.frequency.value = 320;
  audio.thrustGain = ctx.createGain();
  audio.thrustGain.gain.value = 0;
  source.connect(filter);
  filter.connect(audio.thrustGain);
  audio.thrustGain.connect(audio.master);
  source.start();
  audio.thrustSource = source;

  // Music bed: one slow chord every few seconds, two soft triangle voices.
  audio.musicGain = ctx.createGain();
  audio.musicGain.gain.value = 0.05;
  audio.musicGain.connect(audio.master);
  audio.musicTimer = window.setInterval(() => {
    if (audio.muted || !audio.ctx) return;
    const chord = MUSIC_CHORDS[audio.chordIndex % MUSIC_CHORDS.length];
    audio.chordIndex++;
    chord.forEach((freq) => {
      const osc = ctx.createOscillator();
      osc.type = 'triangle';
      osc.frequency.value = freq;
      const gain = ctx.createGain();
      gain.gain.setValueAtTime(0, ctx.currentTime);
      gain.gain.linearRampToValueAtTime(0.5, ctx.currentTime + 1.2);
      gain.gain.linearRampToValueAtTime(0, ctx.currentTime + 5.2);
      osc.connect(gain);
      gain.connect(audio.musicGain);
      osc.start();
      osc.stop(ctx.currentTime + 5.4);
    });
  }, 4200);
}

export function setThrustSound(audio, amount) {
  if (!audio.ctx || !audio.thrustGain) return;
  audio.thrustGain.gain.setTargetAtTime(amount * 0.16, audio.ctx.currentTime, 0.08);
}

export function toggleMute(audio) {
  audio.muted = !audio.muted;
  if (audio.master) audio.master.gain.value = audio.muted ? 0 : 0.9;
  return audio.muted;
}

function tone(audio, freq, duration, type = 'sine', volume = 0.2, slideTo = null, delay = 0) {
  if (!audio.ctx || audio.muted) return;
  const ctx = audio.ctx;
  const start = ctx.currentTime + delay;
  const osc = ctx.createOscillator();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, start);
  if (slideTo) osc.frequency.exponentialRampToValueAtTime(slideTo, start + duration);
  const gain = ctx.createGain();
  gain.gain.setValueAtTime(0, start);
  gain.gain.linearRampToValueAtTime(volume, start + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.001, start + duration);
  osc.connect(gain);
  gain.connect(audio.master);
  osc.start(start);
  osc.stop(start + duration + 0.05);
}

export function playSfx(audio, name) {
  if (!audio.ctx) return;
  switch (name) {
    case 'click':
      tone(audio, 660, 0.07, 'square', 0.08);
      break;
    case 'scanStart':
      tone(audio, 880, 0.25, 'sine', 0.14, 1320);
      break;
    case 'scanDone':
      tone(audio, 523.25, 0.18, 'sine', 0.16);
      tone(audio, 783.99, 0.3, 'sine', 0.16, null, 0.12);
      tone(audio, 1046.5, 0.4, 'sine', 0.12, null, 0.24);
      break;
    case 'harvest':
      tone(audio, 392, 0.15, 'triangle', 0.16);
      tone(audio, 587.33, 0.2, 'triangle', 0.16, null, 0.1);
      break;
    case 'damage':
      tone(audio, 140, 0.3, 'sawtooth', 0.22, 60);
      break;
    case 'dock':
      tone(audio, 330, 0.2, 'sine', 0.14);
      tone(audio, 440, 0.25, 'sine', 0.14, null, 0.14);
      break;
    case 'buy':
      tone(audio, 987.77, 0.12, 'sine', 0.14);
      tone(audio, 1318.5, 0.22, 'sine', 0.12, null, 0.08);
      break;
    case 'error':
      tone(audio, 220, 0.2, 'square', 0.1, 180);
      break;
    case 'reveal':
      tone(audio, 261.63, 0.5, 'sine', 0.14);
      tone(audio, 392.0, 0.5, 'sine', 0.12, null, 0.2);
      tone(audio, 523.25, 0.9, 'sine', 0.14, null, 0.4);
      break;
    case 'victory':
      [523.25, 659.25, 783.99, 1046.5].forEach((f, i) => tone(audio, f, 0.5, 'triangle', 0.16, null, i * 0.16));
      break;
    case 'flare':
      tone(audio, 110, 0.6, 'sawtooth', 0.12, 220);
      break;
    default:
      break;
  }
}
