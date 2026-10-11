import { KittenTTS, loadNpz } from 'kitten-tts-js';
import * as ort from 'onnxruntime-web';
import { audioContext } from './radio';
import { bindRadioStop, currentRadioGeneration } from './speech';
import { trimSpokenTail } from './trimSpeech';
import type { Speaker } from '../state/settings';

/**
 * Radio calls are spoken by a small neural voice, then played through a handheld speaker.
 * The phone's own voice cannot be reshaped: browsers will not route it into Web Audio.
 * The voice model downloads the first time a radio call plays and is kept on the device.
 *
 * Bruno (male) and Luna (female) are the steadier of the built-in voices, closer to a
 * dispatcher than a bright announcer. The channel is a small speaker: lows and the horn
 * brightness cut, a cone bump around 1 kHz, hard limiting, hiss, and a squelch tail.
 */

const MODEL_URL = 'https://huggingface.co/KittenML/kitten-tts-nano-0.8-int8/resolve/main/kitten_tts_nano_v0_8.onnx';
const VOICES_URL = 'https://huggingface.co/KittenML/kitten-tts-nano-0.8-int8/resolve/main/voices.npz';
const CACHE = 'tacrecall-radio-voice';

const RADIO_VOICE: Record<Speaker, string> = { female: 'Luna', male: 'Bruno' };

const VOICE_CONFIG = {
  sample_rate: 24000,
  speed_priors: {
    'expr-voice-2-f': 0.8,
    'expr-voice-2-m': 0.8,
    'expr-voice-3-m': 0.8,
    'expr-voice-3-f': 0.8,
    'expr-voice-4-m': 0.9,
    'expr-voice-4-f': 0.8,
    'expr-voice-5-m': 0.8,
    'expr-voice-5-f': 0.8,
  },
  voice_aliases: {
    Bella: 'expr-voice-2-f',
    Jasper: 'expr-voice-2-m',
    Luna: 'expr-voice-3-f',
    Bruno: 'expr-voice-3-m',
    Rosie: 'expr-voice-4-f',
    Hugo: 'expr-voice-4-m',
    Kiki: 'expr-voice-5-f',
    Leo: 'expr-voice-5-m',
  },
};

type InferenceInputs = {
  input_ids: number[];
  style: ArrayLike<number>;
  styleDim: number;
  speed: number;
};

type RadioEngine = {
  _session: { run(feeds: Record<string, ort.Tensor>): Promise<Record<string, { data: Float32Array }>> };
  _runInference(inputs: InferenceInputs): Promise<Float32Array>;
  generate(text: string, opts: { voice: string; speed: number }): Promise<{ toAudioBuffer(ctx: AudioContext): AudioBuffer }>;
};

/** The bundled voice trims a fixed fifth of a second off every clip, which cuts off the last digit. */
function keepLastSyllable(model: RadioEngine): RadioEngine {
  const session = model._session;
  model._runInference = async ({ input_ids, style, styleDim, speed }) => {
    const results = await session.run({
      input_ids: new ort.Tensor('int64', BigInt64Array.from(input_ids, (n) => BigInt(n)), [1, input_ids.length]),
      style: new ort.Tensor('float32', new Float32Array(style), [1, styleDim]),
      speed: new ort.Tensor('float32', new Float32Array([speed]), [1]),
    });
    const waveform = results.waveform?.data;
    const samples = waveform && waveform.length ? waveform : longestChannel(results);
    return trimSpokenTail(samples, VOICE_CONFIG.sample_rate);
  };
  return model;
}

function longestChannel(results: Record<string, { data: Float32Array }>): Float32Array {
  let best = new Float32Array();
  for (const value of Object.values(results)) {
    if (value.data?.length > best.length) best = new Float32Array(value.data);
  }
  return best;
}

let enginePromise: Promise<RadioEngine> | null = null;
let stopCurrent: (() => void) | null = null;

bindRadioStop(() => stopCurrent?.());

ort.env.wasm.numThreads = 1;
ort.env.wasm.proxy = false;
ort.env.wasm.wasmPaths = `${import.meta.env.BASE_URL}ort/`;

export function prepareRadioVoice(): Promise<void> {
  return engine().then(() => undefined);
}

async function cachedBuffer(url: string): Promise<ArrayBuffer> {
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(CACHE);
    const hit = await cache.match(url);
    if (hit) return hit.arrayBuffer();
  }
  const resp = await fetch(url);
  if (!resp.ok) throw new Error(`Radio voice download failed (${resp.status})`);
  const buf = await resp.arrayBuffer();
  if (typeof caches !== 'undefined') {
    const cache = await caches.open(CACHE);
    await cache.put(url, new Response(buf.slice(0)));
  }
  return buf;
}

async function engine(): Promise<RadioEngine> {
  if (!enginePromise) {
    enginePromise = (async () => {
      const [modelBuffer, voicesBuffer] = await Promise.all([cachedBuffer(MODEL_URL), cachedBuffer(VOICES_URL)]);
      const session = await ort.InferenceSession.create(modelBuffer, { executionProviders: ['wasm'] });
      const voices = await loadNpz(voicesBuffer);
      const model = new (KittenTTS as unknown as new (session: unknown, voices: unknown, config: unknown) => RadioEngine)(
        session,
        voices,
        VOICE_CONFIG,
      );
      return keepLastSyllable(model);
    })().catch((err) => {
      enginePromise = null;
      throw err;
    });
  }
  return enginePromise;
}

function clipCurve(): Float32Array<ArrayBuffer> {
  const n = 512;
  const curve = new Float32Array(new ArrayBuffer(n * 4));
  for (let i = 0; i < n; i++) {
    const x = (i / (n - 1)) * 2 - 1;
    curve[i] = Math.tanh(x * 1.6);
  }
  return curve;
}

const CLIP = clipCurve();

function biquad(c: AudioContext, type: BiquadFilterType, frequency: number, q = 0.7): BiquadFilterNode {
  const f = c.createBiquadFilter();
  f.type = type;
  f.frequency.value = frequency;
  f.Q.value = q;
  return f;
}

function noiseBuffer(c: AudioContext, seconds: number): AudioBuffer {
  const buf = c.createBuffer(1, Math.ceil(c.sampleRate * seconds), c.sampleRate);
  const data = buf.getChannelData(0);
  for (let i = 0; i < data.length; i++) data[i] = Math.random() * 2 - 1;
  return buf;
}

function burst(c: AudioContext, when: number, seconds: number, peak: number): void {
  const src = c.createBufferSource();
  src.buffer = noiseBuffer(c, seconds);
  const hp = biquad(c, 'highpass', 700);
  const lp = biquad(c, 'lowpass', 2400);
  const gain = c.createGain();
  gain.gain.setValueAtTime(peak, when);
  gain.gain.exponentialRampToValueAtTime(0.001, when + seconds);
  src.connect(hp);
  hp.connect(lp);
  lp.connect(gain);
  gain.connect(c.destination);
  src.start(when);
  src.stop(when + seconds + 0.02);
}

/** Speaks through a small, heavily limited speaker with receiver hiss and a squelch tail. */
export async function playRadio(text: string, rate: number, speaker: Speaker, generation: number): Promise<void> {
  const stale = () => generation !== currentRadioGeneration();
  if (stale()) return;
  const c = audioContext();
  if (!c) throw new Error('This browser has no audio.');
  if (c.state === 'suspended') await c.resume();
  if (stale()) return;
  stopCurrent?.();

  const tts = await engine();
  if (stale()) return;
  const spoken = await tts.generate(text, {
    voice: RADIO_VOICE[speaker],
    speed: Math.min(2, Math.max(0.6, rate * 1.35)),
  });
  if (stale()) return;
  const audioBuf = spoken.toAudioBuffer(c);

  const src = c.createBufferSource();
  src.buffer = audioBuf;
  const hp = biquad(c, 'highpass', 480);
  const hp2 = biquad(c, 'highpass', 480);
  const cone = biquad(c, 'peaking', 1050, 1.3);
  cone.gain.value = 4;
  const lp = biquad(c, 'lowpass', 2300);
  const lp2 = biquad(c, 'lowpass', 2600);
  const shaper = c.createWaveShaper();
  shaper.curve = CLIP;
  shaper.oversample = '2x';
  const comp = c.createDynamicsCompressor();
  comp.threshold.value = -28;
  comp.knee.value = 4;
  comp.ratio.value = 12;
  comp.attack.value = 0.003;
  comp.release.value = 0.11;
  const voiceGain = c.createGain();
  voiceGain.gain.value = 0.9;

  src.connect(hp);
  hp.connect(hp2);
  hp2.connect(cone);
  cone.connect(lp);
  lp.connect(lp2);
  lp2.connect(shaper);
  shaper.connect(comp);
  comp.connect(voiceGain);
  voiceGain.connect(c.destination);

  const bed = c.createBufferSource();
  bed.buffer = noiseBuffer(c, 2);
  bed.loop = true;
  const bedHp = biquad(c, 'highpass', 800);
  const bedLp = biquad(c, 'lowpass', 2200);
  const bedGain = c.createGain();
  bedGain.gain.value = 0.03;
  bed.connect(bedHp);
  bedHp.connect(bedLp);
  bedLp.connect(bedGain);
  bedGain.connect(c.destination);

  const t0 = c.currentTime + 0.04;
  const voiceAt = t0 + 0.08;
  const voiceEnd = voiceAt + audioBuf.duration;
  const tail = voiceEnd + 0.18;

  burst(c, t0, 0.045, 0.28);
  burst(c, voiceEnd, 0.07, 0.1);
  bedGain.gain.setValueAtTime(0.03, t0);
  bedGain.gain.setValueAtTime(0.03, voiceEnd);
  bedGain.gain.exponentialRampToValueAtTime(0.001, tail);

  let settled = false;
  let resolveDone: () => void = () => {};
  const done = new Promise<void>((resolve) => {
    resolveDone = () => {
      if (settled) return;
      settled = true;
      resolve();
    };
  });

  const halt = () => {
    try {
      src.stop();
    } catch {
      /* already stopped */
    }
    try {
      bed.stop();
    } catch {
      /* already stopped */
    }
    resolveDone();
  };
  stopCurrent = halt;
  bed.onended = () => {
    if (stopCurrent === halt) stopCurrent = null;
    resolveDone();
  };

  bed.start(t0);
  src.start(voiceAt);
  bed.stop(tail);
  src.stop(voiceEnd + 0.01);
  return done;
}
