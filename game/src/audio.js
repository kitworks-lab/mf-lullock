const SCALE = [0, 2, 4, 7, 9];
const BASE = 196;

export function createAudio() {
  let ctx = null;
  let master = null;
  let filter = null;
  let noiseGain = null;
  let muted = false;
  let stillness = 0.08;

  const level = () => (muted ? 0 : 0.5 * (1 - 0.82 * stillness));
  const cutoff = () => 2400 - 1900 * stillness;

  function noiseBuffer(context) {
    const length = context.sampleRate * 4;
    const buffer = context.createBuffer(1, length, context.sampleRate);
    const data = buffer.getChannelData(0);
    let b0 = 0, b1 = 0, b2 = 0, seed = 12345;
    for (let i = 0; i < length; i++) {
      seed = (Math.imul(seed, 1664525) + 1013904223) >>> 0;
      const white = seed / 2147483648 - 1;
      b0 = 0.99765 * b0 + white * 0.099046;
      b1 = 0.963 * b1 + white * 0.2965164;
      b2 = 0.57 * b2 + white * 1.0526913;
      data[i] = (b0 + b1 + b2 + white * 0.1848) * 0.11;
    }
    return buffer;
  }

  function start() {
    if (ctx) {
      if (ctx.state === 'suspended') ctx.resume();
      return true;
    }
    const Context = window.AudioContext || window.webkitAudioContext;
    if (!Context) return false;
    ctx = new Context();
    master = ctx.createGain();
    master.gain.value = 0;
    filter = ctx.createBiquadFilter();
    filter.type = 'lowpass';
    filter.frequency.value = cutoff();
    filter.Q.value = 0.4;
    noiseGain = ctx.createGain();
    noiseGain.gain.value = 0.16;
    const source = ctx.createBufferSource();
    source.buffer = noiseBuffer(ctx);
    source.loop = true;
    source.connect(noiseGain).connect(filter);
    filter.connect(master).connect(ctx.destination);
    source.start();
    master.gain.setTargetAtTime(level(), ctx.currentTime, 1.5);
    return true;
  }

  function sync() {
    if (!ctx) return;
    master.gain.setTargetAtTime(level(), ctx.currentTime, 0.6);
    filter.frequency.setTargetAtTime(cutoff(), ctx.currentTime, 0.6);
  }

  function voice(freq, delay, peak, decay, type = 'sine') {
    if (!ctx || muted) return;
    const now = ctx.currentTime + delay;
    const osc = ctx.createOscillator();
    const overtone = ctx.createOscillator();
    const gain = ctx.createGain();
    const overGain = ctx.createGain();
    osc.type = type;
    osc.frequency.value = freq;
    overtone.type = 'sine';
    overtone.frequency.value = freq * 2.01;
    overGain.gain.value = 0.18;
    gain.gain.setValueAtTime(0.0001, now);
    gain.gain.linearRampToValueAtTime(peak, now + 0.012);
    gain.gain.exponentialRampToValueAtTime(0.0001, now + decay);
    osc.connect(gain);
    overtone.connect(overGain).connect(gain);
    gain.connect(filter);
    osc.start(now);
    overtone.start(now);
    osc.stop(now + decay + 0.05);
    overtone.stop(now + decay + 0.05);
  }

  const note = (degree, octave = 0) => BASE * Math.pow(2, (SCALE[((degree % 5) + 5) % 5] + 12 * (octave + Math.floor(degree / 5))) / 12);

  function tick(ring, speed) {
    const degree = 4 - ring + (Math.random() < 0.0 ? 1 : 0);
    voice(note(degree, 1), 0, 0.05 * Math.min(1, 0.4 + speed), 0.9);
  }

  function settle(seam) {
    const root = 2 - seam;
    [0, 2, 4].forEach((step, i) => voice(note(root + step), i * 0.18, 0.07, 3.2));
  }

  function finale() {
    [0, 2, 4, 5, 7].forEach((step, i) => voice(note(step - 5), i * 0.35, 0.06, 5));
  }

  return {
    start,
    tick,
    settle,
    finale,
    setStillness(value) {
      stillness = value;
      sync();
    },
    toggleMute() {
      muted = !muted;
      sync();
      return muted;
    },
    get muted() {
      return muted;
    },
    get started() {
      return ctx !== null;
    },
  };
}
