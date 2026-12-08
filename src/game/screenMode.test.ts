import { describe, expect, it } from 'vitest';
import { getInitialScreenMode, serializeScreenMode } from './screenMode';

describe('screen mode', () => {
  it('starts on the menu unless a valid screen was saved', () => {
    expect(getInitialScreenMode(null)).toBe('menu');
    expect(getInitialScreenMode('bad')).toBe('menu');
  });

  it('restores a valid saved screen mode', () => {
    expect(getInitialScreenMode('playing')).toBe('playing');
    expect(getInitialScreenMode('menu')).toBe('menu');
  });

  it('serializes only supported modes', () => {
    expect(serializeScreenMode('playing')).toBe('playing');
  });
});
