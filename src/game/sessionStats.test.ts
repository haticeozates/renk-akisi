import { describe, expect, it } from 'vitest';
import { deserializeSessionStats, serializeSessionStats } from './sessionStats';

describe('session stats persistence', () => {
  it('serializes and deserializes current move count', () => {
    const value = serializeSessionStats({ moves: 14 });

    expect(deserializeSessionStats(value)).toEqual({ moves: 14 });
  });

  it('falls back to zero for corrupt or invalid saved stats', () => {
    expect(deserializeSessionStats('not-json')).toEqual({ moves: 0 });
    expect(deserializeSessionStats(JSON.stringify({ moves: -4 }))).toEqual({ moves: 0 });
    expect(deserializeSessionStats(JSON.stringify({ moves: '8' }))).toEqual({ moves: 0 });
  });
});
