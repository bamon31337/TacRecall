import type { Direction, Item } from '../data/types';
import type { Sound, Speaker } from '../state/settings';
import { unlockAudio } from './radio';

const SPOKEN_REPLACEMENTS: [RegExp, string][] = [
  [/\//g, ' or '],
  [/\bDOA\b/g, 'D.O.A.'],
  [/\bHQ\b/g, 'H.Q.'],
  [/\bEMA\b/g, 'E.M.A.'],
  [/\bK9\b/g, 'K-9'],
  [/\bATV\b/g, 'A.T.V.'],
  [/\bVIP\b/g, 'V.I.P.'],
  [/\bLEADS\b/g, 'Leeds'],
];

const FEMALE_NAMES = ['samantha', 'victoria', 'allison', 'ava', 'susan', 'zoe', 'karen', 'moira', 'tessa', 'serena', 'fiona', 'kathy', 'veena'];
const MALE_NAMES = ['alex', 'daniel', 'aaron', 'fred', 'nathan', 'evan', 'tom', 'bruce', 'ralph', 'rishi', 'albert', 'junior'];

export function speakableMeaning(meaning: string): string {
  let out = meaning;
  for (const [re, rep] of SPOKEN_REPLACEMENTS) out = out.replace(re, rep);
  // Shouted entries (for example "EMERGENCY TRAFFIC ONLY") read better in sentence case.
  if (out === out.toUpperCase()) out = out.charAt(0) + out.slice(1).toLowerCase();
  return out;
}

export function speakableNumber(number: string): string {
  return number.replace(/^(\d+)([A-Z])$/, '$1 $2');
}

export function promptSpeech(item: Item, direction: Direction, kindLabel: string): string {
  return direction === 'forward' ? `${kindLabel} ${speakableNumber(item.number)}` : speakableMeaning(item.meaning);
}

/** Number and meaning together, for a card where both are already on screen. */
export function itemSpeech(item: Item, kindLabel: string): string {
  return `${kindLabel} ${speakableNumber(item.number)}. ${speakableMeaning(item.meaning)}`;
}

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function namedVoice(voices: SpeechSynthesisVoice[], names: string[]): SpeechSynthesisVoice | undefined {
  for (const name of names) {
    const hit = voices.find((v) => v.name.toLowerCase().includes(name));
    if (hit) return hit;
  }
  return undefined;
}

/** An English voice of the requested gender, preferring one installed on the device. */
export function pickVoice(speaker: Speaker): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('en'));
  const wanted = speaker === 'male' ? MALE_NAMES : FEMALE_NAMES;
  const other = speaker === 'male' ? FEMALE_NAMES : MALE_NAMES;
  return (
    namedVoice(voices, wanted) ??
    voices.find((v) => v.lang === 'en-US' && !other.some((n) => v.name.toLowerCase().includes(n))) ??
    voices.find((v) => !other.some((n) => v.name.toLowerCase().includes(n))) ??
    voices[0]
  );
}

function whenVoices(): Promise<void> {
  if (!speechSupported() || window.speechSynthesis.getVoices().length) return Promise.resolve();
  return new Promise((resolve) => {
    const done = () => {
      window.speechSynthesis.removeEventListener('voiceschanged', done);
      resolve();
    };
    window.speechSynthesis.addEventListener('voiceschanged', done);
    window.speechSynthesis.getVoices();
    setTimeout(done, 400);
  });
}

/**
 * Settings stores slow / normal / fast as 0.8 / 1 / 1.2.
 * Fast at 1.2 is only a little quicker than normal, and the radio voice
 * comes out close enough that the two sound the same. Stretch that step.
 */
export function spokenRate(setting: number): number {
  if (setting > 1) return 1 + (setting - 1) * 2.25;
  return setting;
}

/**
 * Speaks with the sound chosen in Settings. Call from a tap so iOS will allow playback.
 * Returns which sound actually played. Radio falls back to clear if the voice does not load.
 */
export async function playSound(text: string, opts: { sound: Sound; rate: number; speaker: Speaker }): Promise<'clear' | 'radio'> {
  unlockSpeech();
  if (opts.sound === 'radio') {
    unlockAudio();
    return speakRadio(text, opts.rate, opts.speaker);
  }
  await speak(text, opts.rate, opts.speaker);
  return 'clear';
}

/** Speaks with the phone's own voice. Resolves when finished, or immediately if speech is unavailable. */
export async function speak(text: string, rate = 1, speaker: Speaker = 'female'): Promise<void> {
  if (!speechSupported()) return;
  await whenVoices();
  const synth = window.speechSynthesis;
  synth.cancel();
  await new Promise<void>((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = spokenRate(rate);
    const voice = pickVoice(speaker);
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

let radioGeneration = 0;

/** Bumps when a new call starts and when playback is stopped, so a cancelled call never begins. */
export function currentRadioGeneration(): number {
  return radioGeneration;
}

/**
 * Same words, run through a radio channel. Falls back to the phone's voice if the radio engine fails.
 * Returns which one actually played.
 */
export async function speakRadio(text: string, rate = 1, speaker: Speaker = 'female'): Promise<'radio' | 'clear'> {
  // Claim this call before the first await. Opening a question stops the previous
  // prompt immediately, and that stop can land while this import is still pending.
  const generation = ++radioGeneration;
  try {
    const { playRadio } = await import('./radioVoice');
    if (generation !== radioGeneration) return 'radio';
    await playRadio(text, spokenRate(rate), speaker, generation);
    return 'radio';
  } catch (err) {
    if (generation !== radioGeneration) return 'radio';
    console.warn('Radio voice failed; using clear speech.', err);
    await speak(text, rate, speaker);
    return 'clear';
  }
}

export function prepareRadio(): Promise<void> {
  return import('./radioVoice').then((m) => m.prepareRadioVoice());
}

let stopRadio: (() => void) | null = null;

/** Registered by the radio engine once it has loaded, so leaving a question can cut the call off. */
export function bindRadioStop(fn: () => void): void {
  stopRadio = fn;
}

export function stopSpeaking(): void {
  radioGeneration += 1;
  if (speechSupported()) window.speechSynthesis.cancel();
  stopRadio?.();
}

/** iOS only allows speech after a user gesture; call this from a tap handler before auto-playing prompts. */
export function unlockSpeech(): void {
  if (!speechSupported()) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
