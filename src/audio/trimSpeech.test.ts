import { describe, expect, it } from 'vitest';
import { trimSpokenTail } from './trimSpeech';

describe('trimSpokenTail', () => {
  it('keeps a quiet final syllable sitting in the last fifth of a second', () => {
    const rate = 24000;
    const samples = new Float32Array(rate * 2);
    for (let i = rate; i < rate * 1.5; i++) samples[i] = 0.2;
    const syllableAt = samples.length - 5000;
    for (let i = syllableAt; i < syllableAt + 3000; i++) samples[i] = 0.03 * Math.sin(i);
    const kept = trimSpokenTail(samples, rate);
    expect(kept.length).toBeGreaterThan(syllableAt + 3000);
    expect(kept.length).toBeLessThan(samples.length);
    expect(kept[syllableAt + 1500]).not.toBe(0);
  });
});
