import { afterEach, describe, expect, it, vi } from 'vitest';
import { createEffectTimers, type TimerApi } from './effectTimers';
import { createTodayKey, getDailySnapshot, msUntilNextDay, recordDailySolve } from './dailyProgress';
import { getPackBoard, getPackLevel } from './packs';
import { createDefaultSave, type SaveData } from './saveData';
import { applyPour, applyRestart, applyUndo, claimDaily, hintStillApplies, installLevel, openLevel } from './session';
import { createInputGate } from './inputGate';

/** Manual clock for timer tests. */
const fakeTimers = () => {
  let now = 0;
  let nextId = 1;
  const queue = new Map<number, { at: number; action: () => void }>();
  const api: TimerApi = {
    set: (action, ms) => {
      const id = nextId++;
      queue.set(id, { at: now + ms, action });
      return id;
    },
    clear: id => {
      queue.delete(id);
    },
  };
  const advance = (ms: number) => {
    now += ms;
    [...queue.entries()]
      .filter(([, entry]) => entry.at <= now)
      .sort((a, b) => a[1].at - b[1].at)
      .forEach(([id, entry]) => {
        if (!queue.has(id)) return;
        queue.delete(id);
        entry.action();
      });
  };
  return { api, advance, pending: () => queue.size };
};

const startLevel = (level: number): SaveData => (
  installLevel({ ...createDefaultSave(), currentLevel: level, progress: { ...createDefaultSave().progress, completed: 100 } }, level, getPackBoard('classic', level)!)
);

describe('Faz 6: effect timers of an old board', () => {
  it('runs effects normally while the board stays', () => {
    const clock = fakeTimers();
    const timers = createEffectTimers(clock.api);
    const seen: string[] = [];
    timers.later(() => seen.push('celebrate'), 450);
    timers.later(() => seen.push('unlock'), 480);
    clock.advance(500);
    expect(seen).toEqual(['celebrate', 'unlock']);
    expect(timers.size).toBe(0);
  });

  it('drops every pending effect when the level, the run or the screen changes', () => {
    const clock = fakeTimers();
    const timers = createEffectTimers(clock.api);
    const seen: string[] = [];
    timers.later(() => seen.push('old celebrate'), 450);
    timers.later(() => seen.push('old unlock'), 1500);
    clock.advance(100);
    timers.clearAll(); // new level / restart / undo / back to menu
    clock.advance(5000);
    expect(seen).toEqual([]);
    expect(clock.pending()).toBe(0);
    // New effects after the reset still work.
    timers.later(() => seen.push('new'), 10);
    clock.advance(10);
    expect(seen).toEqual(['new']);
  });
});

describe('Faz 6: one pour per tap, even when taps or drags pile up', () => {
  it('ignores a second tap and a drop that arrive during the pour', () => {
    const gate = createInputGate();
    gate.holdFor(1000, 640);
    expect(gate.isOpen(1001)).toBe(false); // fast second tap
    expect(gate.isOpen(1500)).toBe(false); // drag released mid-pour
    expect(gate.isOpen(1640)).toBe(true);
  });

  it('applies the same pour only once to the game state', () => {
    const save = startLevel(6);
    const move = getPackLevel('classic', 6)!.solution[0];
    const first = applyPour(save, move.from, move.to);
    expect(first.event.type === 'poured' || first.event.type === 'solved').toBe(true);
    // A duplicate of the same pour on the new board is either invalid or a no-op reverse; it never counts twice.
    const second = applyPour(first.save, move.from, move.to);
    if (second.event.type === 'poured') expect(second.save.session!.moves).toBe(2);
    else expect(second.save.session!.moves).toBe(1);
  });
});

describe('Faz 6: hint answers that arrive late', () => {
  const level = 12;
  const askedOn = (save: SaveData) => save.session!.state;

  it('applies on the same board', () => {
    const save = startLevel(level);
    expect(hintStillApplies(save, askedOn(save))).toBe(true);
  });

  it('is dropped after a pour, an undo, a level change or a finished run', () => {
    const save = startLevel(level);
    const asked = askedOn(save);
    const move = getPackLevel('classic', level)!.solution[0];
    const poured = applyPour(save, move.from, move.to).save;
    expect(hintStillApplies(poured, asked)).toBe(false);

    const askedAfterPour = askedOn(poured);
    const undone = applyUndo(poured).save;
    expect(hintStillApplies(undone, askedAfterPour)).toBe(false);

    const otherLevel = openLevel(save, level + 1).save;
    expect(hintStillApplies(otherLevel, asked)).toBe(false);
    const installed = installLevel(otherLevel, level + 1, getPackBoard('classic', level + 1)!);
    expect(hintStillApplies(installed, asked)).toBe(false);

    let solved = save;
    for (const step of getPackLevel('classic', level)!.solution) solved = applyPour(solved, step.from, step.to).save;
    expect(hintStillApplies(solved, askedOn(solved))).toBe(false);
  });

  it('a restart returns the same start board, where an answer for that board is still right', () => {
    const save = startLevel(level);
    const asked = askedOn(save);
    const move = getPackLevel('classic', level)!.solution[0];
    const restarted = applyRestart(applyPour(save, move.from, move.to).save).save;
    expect(hintStillApplies(restarted, asked)).toBe(true);
  });
});

describe('Faz 6: midnight while the app is open', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  it('counts the time to the next local midnight', () => {
    expect(msUntilNextDay(new Date(2026, 11, 8, 23, 59, 30))).toBe(30_000);
    expect(msUntilNextDay(new Date(2026, 11, 8, 0, 0, 0))).toBe(24 * 60 * 60 * 1000);
    // Never a zero-length timer.
    expect(msUntilNextDay(new Date(2026, 11, 8, 23, 59, 59, 999))).toBe(1000);
  });

  it('moves the daily goal to the new day without losing yesterday\'s claim', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 23, 58));
    const yesterday = createTodayKey();
    let save = createDefaultSave();
    save = { ...save, daily: recordDailySolve(recordDailySolve(recordDailySolve(save.daily, yesterday), yesterday), yesterday) };
    expect(getDailySnapshot(save.daily, yesterday).canClaim).toBe(true);
    save = claimDaily(save).save;
    expect(getDailySnapshot(save.daily, yesterday).canClaim).toBe(false);

    vi.setSystemTime(new Date(2026, 11, 9, 0, 0, 1));
    const today = createTodayKey();
    expect(today).not.toBe(yesterday);
    const snapshot = getDailySnapshot(save.daily, today);
    expect(snapshot.solvedToday).toBe(0);
    expect(snapshot.canClaim).toBe(false);
    // A stale "claim" pressed after midnight with yesterday's screen pays nothing.
    expect(claimDaily(save).event).toBe(false);
  });

  it('a reward still unclaimed at midnight cannot be taken on the new day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 23, 59));
    const yesterday = createTodayKey();
    let save = createDefaultSave();
    save = { ...save, daily: recordDailySolve(recordDailySolve(recordDailySolve(save.daily, yesterday), yesterday), yesterday) };
    vi.setSystemTime(new Date(2026, 11, 9, 0, 0, 5));
    const before = save.credits;
    const result = claimDaily(save);
    expect(result.event).toBe(false);
    expect(result.save.credits).toEqual(before);
  });
});
