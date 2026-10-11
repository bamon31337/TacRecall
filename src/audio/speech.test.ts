import { describe, expect, it } from 'vitest';
import { spokenRate } from './speech';

describe('spokenRate', () => {
  it('leaves slow and normal alone and makes fast clearly quicker', () => {
    expect(spokenRate(0.8)).toBe(0.8);
    expect(spokenRate(1)).toBe(1);
    expect(spokenRate(1.2)).toBeCloseTo(1.45);
  });
});
