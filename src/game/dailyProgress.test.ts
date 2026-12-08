import { describe, expect, it } from 'vitest';
import { claimDailyReward, getDailySnapshot, recordDailySolve, type DailyProgress } from './dailyProgress';

describe('daily progress', () => {
  it('starts a first visit with no reward until the target is reached', () => {
    const snapshot = getDailySnapshot(null, '2026-06-29');

    expect(snapshot.streak).toBe(0);
    expect(snapshot.solvedToday).toBe(0);
    expect(snapshot.target).toBe(3);
    expect(snapshot.canClaim).toBe(false);
  });

  it('records solved levels toward the daily target', () => {
    const first = recordDailySolve(null, '2026-06-29');
    const second = recordDailySolve(first, '2026-06-29');
    const snapshot = getDailySnapshot(second, '2026-06-29');

    expect(snapshot.solvedToday).toBe(2);
    expect(snapshot.canClaim).toBe(false);
  });

  it('allows claiming after the daily target is reached and prevents double claim', () => {
    const ready = recordDailySolve(recordDailySolve(recordDailySolve(null, '2026-06-29'), '2026-06-29'), '2026-06-29');
    const progress = claimDailyReward(ready, '2026-06-29');
    const snapshot = getDailySnapshot(progress, '2026-06-29');

    expect(progress.streak).toBe(1);
    expect(progress.lastClaimDate).toBe('2026-06-29');
    expect(snapshot.canClaim).toBe(false);
    expect(snapshot.reward).toEqual({ hints: 1, undos: 1, tubes: 1 });
  });

  it('continues the streak on the next calendar day', () => {
    const previous: DailyProgress = {
      lastClaimDate: '2026-06-29',
      solvedDate: '2026-06-30',
      solvedToday: 3,
      streak: 2,
      totalClaims: 2,
    };

    const progress = claimDailyReward(previous, '2026-06-30');

    expect(progress.streak).toBe(3);
    expect(progress.totalClaims).toBe(3);
    expect(progress.lastClaimDate).toBe('2026-06-30');
  });

  it('resets the streak after a missed day', () => {
    const previous: DailyProgress = {
      lastClaimDate: '2026-06-27',
      solvedDate: '2026-06-30',
      solvedToday: 3,
      streak: 4,
      totalClaims: 4,
    };

    const progress = claimDailyReward(previous, '2026-06-30');

    expect(progress.streak).toBe(1);
    expect(progress.totalClaims).toBe(5);
  });

  it('starts daily solve progress over on a new date', () => {
    const previous: DailyProgress = {
      lastClaimDate: '2026-06-29',
      solvedDate: '2026-06-29',
      solvedToday: 3,
      streak: 1,
      totalClaims: 1,
    };

    const progress = recordDailySolve(previous, '2026-06-30');

    expect(progress.solvedDate).toBe('2026-06-30');
    expect(progress.solvedToday).toBe(1);
  });
});
