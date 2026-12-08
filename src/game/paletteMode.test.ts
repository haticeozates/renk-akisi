import { describe, expect, it } from 'vitest';
import { deserializePaletteMode, serializePaletteMode } from './paletteMode';

describe('palette mode persistence', () => {
  it('keeps valid palette modes', () => {
    expect(deserializePaletteMode('vivid')).toBe('vivid');
    expect(deserializePaletteMode('pastel')).toBe('pastel');
  });

  it('falls back to vivid for missing or invalid values', () => {
    expect(deserializePaletteMode(null)).toBe('vivid');
    expect(deserializePaletteMode('space')).toBe('vivid');
  });

  it('serializes the selected palette mode', () => {
    expect(serializePaletteMode('pastel')).toBe('pastel');
  });
});
