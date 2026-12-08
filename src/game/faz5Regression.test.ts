import { createHash } from 'node:crypto';
import { afterEach, describe, expect, it, vi } from 'vitest';
import classicPack from '../levels/classicPack.json';
import flowPack from '../levels/flowLockPack.json';
import { getPackBoard, getPackLevel } from './packs';
import { createDefaultSave, loadSave, persistSave, type SaveData } from './saveData';
import { applyPour, applyUndo, claimDaily, installLevel, switchPack } from './session';
import { createTodayKey, getDailySnapshot, recordDailySolve } from './dailyProgress';
import { isTubeLocked } from './waterSort';
import { createMemoryStorage } from './testStorage';

const reload = (save: SaveData) => {
  const storage = createMemoryStorage();
  persistSave(storage, save);
  const result = loadSave(storage);
  expect(result.notice.kind).toBe('loaded');
  return result.save;
};

const lockedTubes = (save: SaveData) => {
  const state = save.session!.state;
  return state.tubes.map((_, index) => index).filter(index => isTubeLocked(state, index));
};

/** Plays the stored solution of Akış Kilidi level 1 until its first lock opens. */
const flowLevelOneWithOpenLock = () => {
  const level = getPackLevel('flow', 1)!;
  let save = switchPack(createDefaultSave(), 'flow');
  save = installLevel(save, 1, getPackBoard('flow', 1)!);
  const closedAtStart = lockedTubes(save);
  expect(closedAtStart.length).toBeGreaterThan(0);
  for (const move of level.solution) {
    save = applyPour(save, move.from, move.to).save;
    if (lockedTubes(save).length < closedAtStart.length) return { save, closedAtStart };
  }
  throw new Error('The stored solution never opens a lock');
};

describe('Faz 5 regression: Akış Kilidi locks across a reload', () => {
  it('keeps an opened lock open after saving and loading again', () => {
    const { save, closedAtStart } = flowLevelOneWithOpenLock();
    const opened = closedAtStart.filter(index => !lockedTubes(save).includes(index));
    const loaded = reload(save);
    expect(loaded.activePack).toBe('flow');
    opened.forEach(index => expect(isTubeLocked(loaded.session!.state, index)).toBe(false));
    expect(loaded.session!.state).toEqual(save.session!.state);
  });

  it('closes the lock again when the opening pour is undone after a reload', () => {
    const { save, closedAtStart } = flowLevelOneWithOpenLock();
    const loaded = reload(save);
    const undone = applyUndo(loaded);
    expect(undone.event).toBe('undone');
    expect(lockedTubes(undone.save)).toEqual(closedAtStart);
    // The reloaded undo history still holds the locks, so a second reload agrees.
    expect(lockedTubes(reload(undone.save))).toEqual(closedAtStart);
  });
});

describe('Faz 5 regression: optional daily reward', () => {
  afterEach(() => {
    vi.useRealTimers();
  });

  const withThreeSolvesToday = (save: SaveData) => {
    let daily = save.daily;
    for (let index = 0; index < 3; index += 1) daily = recordDailySolve(daily);
    return { ...save, daily };
  };

  it('pays the daily reward once, also after a reload', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 10, 0, 0));
    const ready = withThreeSolvesToday(createDefaultSave());
    const first = claimDaily(ready);
    expect(first.event).toBe(true);
    expect(first.save.credits).toEqual({
      hints: ready.credits.hints + 1,
      undos: ready.credits.undos + 1,
      tubes: ready.credits.tubes + 1,
    });

    const second = claimDaily(first.save);
    expect(second.event).toBe(false);
    expect(second.save).toBe(first.save);

    const again = claimDaily(reload(first.save));
    expect(again.event).toBe(false);
    expect(again.save.credits).toEqual(first.save.credits);
  });

  it('starts a new day empty, pays again after three new solves and continues the streak', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 23, 50, 0));
    const claimed = claimDaily(withThreeSolvesToday(createDefaultSave())).save;
    expect(claimed.daily!.streak).toBe(1);

    vi.setSystemTime(new Date(2026, 11, 9, 0, 5, 0));
    const nextDay = reload(claimed);
    expect(getDailySnapshot(nextDay.daily)).toMatchObject({ solvedToday: 0, canClaim: false, streak: 1 });
    expect(claimDaily(nextDay).event).toBe(false);

    const paid = claimDaily(withThreeSolvesToday(nextDay));
    expect(paid.event).toBe(true);
    expect(paid.save.daily!.lastClaimDate).toBe(createTodayKey());
    expect(paid.save.daily!.streak).toBe(2);
  });

  it('restarts the streak after a skipped day', () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date(2026, 11, 8, 12, 0, 0));
    const claimed = claimDaily(withThreeSolvesToday(createDefaultSave())).save;
    vi.setSystemTime(new Date(2026, 11, 10, 12, 0, 0));
    const paid = claimDaily(withThreeSolvesToday(reload(claimed)));
    expect(paid.event).toBe(true);
    expect(paid.save.daily!.streak).toBe(1);
  });
});

describe('Faz 5 regression: the 110 level boards stay as they were', () => {
  // SHA-256 of [id, board, locks, capacity] for every level, taken at commit 14e174e.
  const boardsHash = (levels: Array<{ id: string; board: unknown; locks?: unknown; capacity: number }>) => createHash('sha256')
    .update(JSON.stringify(levels.map(level => [level.id, level.board, level.locks ?? null, level.capacity])))
    .digest('hex');

  it('keeps all 100 classic and 10 Akış Kilidi boards byte for byte', () => {
    expect(classicPack.levels).toHaveLength(100);
    expect(flowPack.levels).toHaveLength(10);
    expect(boardsHash(classicPack.levels)).toBe('a98febd7e96071aea6c0572958c0d5fd70c9987de1435a6ec3e357fe7c7ec8c2');
    expect(boardsHash(flowPack.levels)).toBe('227a40e44fcde9ce0b36e8809ed849714ac74230adbd62d79dd1dbdf5df38e41');
  });
});
