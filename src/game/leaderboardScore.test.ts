import { describe, expect, it } from 'vitest';
import { calculateLeaderboardScore, shouldReplaceLeaderboardEntry } from './leaderboardScore';

describe('leaderboard score', () => {
  it('prioritizes completed level over move count', () => {
    expect(calculateLeaderboardScore({ level: 5, stars: 1, moves: 80 }))
      .toBeGreaterThan(calculateLeaderboardScore({ level: 4, stars: 3, moves: 1 }));
  });

  it('uses stars as the first tie breaker', () => {
    expect(calculateLeaderboardScore({ level: 6, stars: 3, moves: 40 }))
      .toBeGreaterThan(calculateLeaderboardScore({ level: 6, stars: 2, moves: 1 }));
  });

  it('rewards fewer moves when level and stars match', () => {
    expect(calculateLeaderboardScore({ level: 6, stars: 2, moves: 12 }))
      .toBeGreaterThan(calculateLeaderboardScore({ level: 6, stars: 2, moves: 36 }));
  });

  it('keeps the best known entry only', () => {
    expect(shouldReplaceLeaderboardEntry(120_000, 125_000)).toBe(true);
    expect(shouldReplaceLeaderboardEntry(130_000, 125_000)).toBe(false);
    expect(shouldReplaceLeaderboardEntry(null, 125_000)).toBe(true);
  });
});
