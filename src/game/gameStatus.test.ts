import { describe, expect, it } from 'vitest';
import { getGameStatus } from './gameStatus';

describe('getGameStatus', () => {
  it('returns solved for completed boards', () => {
    expect(getGameStatus({
      capacity: 2,
      tubes: [['red', 'red'], ['blue', 'blue'], []],
    })).toBe('solved');
  });

  it('returns stuck when no legal move remains', () => {
    expect(getGameStatus({
      capacity: 2,
      tubes: [['red', 'blue'], ['blue', 'red']],
    })).toBe('stuck');
  });

  it('returns playing when at least one legal move remains', () => {
    expect(getGameStatus({
      capacity: 2,
      tubes: [['red'], []],
    })).toBe('playing');
  });
});
