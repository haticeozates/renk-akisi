import { describe, expect, it } from 'vitest';
import { getHapticPattern, getSfxProfile } from './sensoryFeedback';

describe('sensory feedback', () => {
  it('returns no haptic pattern when haptics are disabled', () => {
    expect(getHapticPattern('pour', false)).toBeNull();
  });

  it('uses short and gentle haptic patterns', () => {
    expect(getHapticPattern('pour', true)).toEqual(8);
    expect(getHapticPattern('invalid', true)).toEqual([10, 24, 10]);
    expect(getHapticPattern('complete', true)).toEqual([16, 34, 18]);
  });

  it('keeps generated sfx profiles low volume and short', () => {
    expect(getSfxProfile('pour')).toMatchObject({ volume: 0.045, durationMs: 170 });
    expect(getSfxProfile('invalid')).toMatchObject({ volume: 0.035, durationMs: 90 });
    expect(getSfxProfile('complete')).toMatchObject({ volume: 0.05, durationMs: 220 });
  });
});
