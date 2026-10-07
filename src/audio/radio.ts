export type StaticLevel = 'off' | 'light' | 'heavy';

const LEVEL_GAIN: Record<StaticLevel, number> = { off: 0, light: 0.05, heavy: 0.16 };

let ctx: AudioContext | null = null;
let noise: { source: AudioBufferSourceNode; gain: GainNode } | null = null;

function context(): AudioContext | null {
  if (typeof window === 'undefined') return null;
  const Ctor = window.AudioContext ?? (window as unknown as { webkitAudioContext?: typeof AudioContext }).webkitAudioContext;
  if (!Ctor) return null;
  ctx ??= new Ctor();
  return ctx;
}

/** Must be called from a tap handler on iOS before any static can play. */
export function unlockAudio(): void {
  const c = context();
  if (c && c.state === 'suspended') void c.resume();
}

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, c.sampleRate * seconds, c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function bandpassed(c: AudioContext, source: AudioNode): AudioNode {
  const hp = c.createBiquadFilter();
  hp.type = 'highpass';
  hp.frequency.value = 400;
  const lp = c.createBiquadFilter();
  lp.type = 'lowpass';
  lp.frequency.value = 3200;
  source.connect(hp);
  hp.connect(lp);
  return lp;
}

/** A short burst of noise, like a radio keying up or releasing. */
export function squelch(level: StaticLevel): void {
  const c = context();
  if (!c || level === 'off') return;
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, 0.2);
  const gain = c.createGain();
  const peak = LEVEL_GAIN[level] * 3;
  gain.gain.setValueAtTime(peak, c.currentTime);
  gain.gain.exponentialRampToValueAtTime(0.001, c.currentTime + 0.18);
  bandpassed(c, src).connect(gain);
  gain.connect(c.destination);
  src.start();
  src.stop(c.currentTime + 0.2);
}

export function startStatic(level: StaticLevel): void {
  stopStatic();
  const c = context();
  if (!c || level === 'off') return;
  const source = c.createBufferSource();
  source.buffer = noiseBuffer(c, 2);
  source.loop = true;
  const gain = c.createGain();
  gain.gain.value = LEVEL_GAIN[level];
  bandpassed(c, source).connect(gain);
  gain.connect(c.destination);
  source.start();
  noise = { source, gain };
}

export function stopStatic(): void {
  if (!noise) return;
  try {
    noise.source.stop();
  } catch {
    // Already stopped.
  }
  noise.gain.disconnect();
  noise = null;
}
