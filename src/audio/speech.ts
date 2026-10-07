import type { Direction, Item } from '../data/types';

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

export function speechSupported(): boolean {
  return typeof window !== 'undefined' && 'speechSynthesis' in window;
}

function pickVoice(): SpeechSynthesisVoice | undefined {
  const voices = window.speechSynthesis.getVoices().filter((v) => v.lang.startsWith('en'));
  return voices.find((v) => v.lang === 'en-US' && v.localService) ?? voices.find((v) => v.lang === 'en-US') ?? voices[0];
}

/** Speaks text and resolves when finished (or immediately if speech is unavailable). */
export function speak(text: string, rate = 1): Promise<void> {
  if (!speechSupported()) return Promise.resolve();
  const synth = window.speechSynthesis;
  synth.cancel();
  return new Promise((resolve) => {
    const u = new SpeechSynthesisUtterance(text);
    u.rate = rate;
    const voice = pickVoice();
    if (voice) u.voice = voice;
    u.onend = () => resolve();
    u.onerror = () => resolve();
    synth.speak(u);
  });
}

export function stopSpeaking(): void {
  if (speechSupported()) window.speechSynthesis.cancel();
}

/** iOS only allows speech after a user gesture; call this from a tap handler before auto-playing prompts. */
export function unlockSpeech(): void {
  if (!speechSupported()) return;
  const u = new SpeechSynthesisUtterance(' ');
  u.volume = 0;
  window.speechSynthesis.speak(u);
}
