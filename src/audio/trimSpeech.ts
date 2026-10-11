/**
 * Drop only the quiet tail of a synthesized clip.
 * The voice model ends with a fixed cut of the last 5,000 samples (about a fifth of a
 * second). On a short call that cut lands in the last digit, so "twenty-three" loses "three".
 */
export function trimSpokenTail(samples: Float32Array, sampleRate: number): Float32Array {
  const frame = Math.floor(sampleRate * 0.02);
  const pad = Math.floor(sampleRate * 0.05);
  const threshold = 0.012;
  if (frame < 1 || samples.length <= frame) return samples;
  for (let i = samples.length - frame; i >= 0; i -= frame) {
    let sum = 0;
    for (let j = 0; j < frame; j++) sum += samples[i + j] * samples[i + j];
    if (Math.sqrt(sum / frame) > threshold) {
      const end = Math.min(samples.length, i + frame + pad);
      return end === samples.length ? samples : samples.slice(0, end);
    }
  }
  return samples;
}
