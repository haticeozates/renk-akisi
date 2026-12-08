import { describe, expect, it } from 'vitest';
import { getPackBoard, getPackLevel, getPackLevelCount, type PackKind } from './packs';
import { createDefaultSave, loadSave, persistSave, type LevelRecord, type SaveData } from './saveData';
import { applyPour, installLevel, openLevel, packSlot, switchPack } from './session';
import { getPlayerRank } from './playerRank';
import { countSolvedLevels, isPackFullySolved, missingLevels } from './packCompletion';
import { completedPackLevels } from '../ui/levelInfo';
import { getLevelMap } from '../ui/levelMap';
import { createMemoryStorage } from './testStorage';

const RECORD: LevelRecord = { bestStars: 3, bestMoves: 10, bestUnassistedMoves: 10, bestUnassistedStars: 3, completions: 1 };

const recordsFor = (levels: number[]) => Object.fromEntries(levels.map(level => [String(level), { ...RECORD }]));
const range = (from: number, to: number) => Array.from({ length: to - from + 1 }, (_, index) => from + index);

/** A save on the last level of `pack` with every level unlocked but only `solved` levels recorded. */
const atLastLevel = (pack: PackKind, solved: number[]): SaveData => {
  const count = getPackLevelCount(pack);
  let save = createDefaultSave();
  if (pack === 'flow') save = switchPack(save, 'flow');
  save = {
    ...save,
    currentLevel: count,
    session: null,
    progress: { ...save.progress, completed: count },
    levelRecords: recordsFor(solved),
  };
  return installLevel(save, count, getPackBoard(pack, count)!);
};

const solveCurrent = (save: SaveData, pack: PackKind) => {
  let next = save;
  let last = null;
  for (const move of getPackLevel(pack, next.currentLevel)!.solution) {
    const result = applyPour(next, move.from, move.to);
    next = result.save;
    last = result.event;
  }
  expect(last?.type).toBe('solved');
  return { save: next, summary: last?.type === 'solved' ? last.summary : null };
};

describe('Faz 6: solved levels are not unlocked levels', () => {
  it('ranks by unique solved classic levels, not by the unlock frontier', () => {
    // An old save can carry the frontier to 100 with only a few records (Faz 4 tutorials).
    const save: SaveData = { ...createDefaultSave(), progress: { ...createDefaultSave().progress, completed: 100 }, levelRecords: recordsFor([1, 2, 6, 7]) };
    expect(completedPackLevels(save, 'classic')).toBe(4);
    expect(getPlayerRank(completedPackLevels(save, 'classic')).title).toBe('Damla');
    // The old counter would have claimed the top rank.
    expect(getPlayerRank(save.progress.completed).title).toBe('Akış Efsanesi');
  });

  it('counts each level once and ignores records outside the pack', () => {
    const records = { ...recordsFor([1, 2, 3]), '0': RECORD, '101': RECORD, abc: RECORD } as Record<string, LevelRecord>;
    expect(countSolvedLevels(records, 100)).toBe(3);
    expect(missingLevels(recordsFor(range(1, 9)), 10)).toEqual([10]);
    expect(isPackFullySolved(recordsFor(range(1, 10)), 10)).toBe(true);
    expect(isPackFullySolved({}, 0)).toBe(false);
  });

  it('keeps unlocks open on the map while showing only real solves as complete', () => {
    const save: SaveData = { ...createDefaultSave(), currentLevel: 8, progress: { ...createDefaultSave().progress, completed: 7 }, levelRecords: recordsFor([1, 2, 6, 7]) };
    const map = getLevelMap(save, 'classic');
    const status = (level: number) => map.sections.flatMap(section => section.nodes).find(node => node.level === level)!.status;
    expect(map.solved).toBe(4);
    expect(status(3)).toBe('open');
    expect(status(6)).toBe('complete');
    expect(status(8)).toBe('current');
    expect(status(9)).toBe('locked');
  });
});

describe('Faz 6: last level versus the whole pack', () => {
  it.each(['classic', 'flow'] as const)('%s: solving the last level with gaps is not "pack complete"', (pack) => {
    const count = getPackLevelCount(pack);
    const before = atLastLevel(pack, range(1, count - 1).filter(level => level !== 3));
    const { save, summary } = solveCurrent(before, pack);
    expect(summary?.lastLevel).toBe(true);
    expect(summary?.packComplete).toBe(false);
    expect(summary?.missingLevels).toEqual([3]);
    // Unlocks, credits and the new record are kept.
    expect(save.progress.completed).toBe(count);
    expect(save.levelRecords?.[String(count)]?.completions).toBe(1);
    expect(save.credits.hints).toBeGreaterThanOrEqual(before.credits.hints);
  });

  it.each(['classic', 'flow'] as const)('%s: the pack is complete when every level is solved', (pack) => {
    const count = getPackLevelCount(pack);
    const { summary } = solveCurrent(atLastLevel(pack, range(1, count - 1)), pack);
    expect(summary?.lastLevel).toBe(true);
    expect(summary?.packComplete).toBe(true);
    expect(summary?.missingLevels).toEqual([]);
  });

  it('is not the last level anywhere else', () => {
    let save = installLevel({ ...createDefaultSave(), currentLevel: 1 }, 1, getPackBoard('classic', 1)!);
    const { summary } = solveCurrent(save, 'classic');
    expect(summary?.lastLevel).toBe(false);
    expect(summary?.packComplete).toBe(false);
    expect(summary?.missingLevels).toBeUndefined();
    save = createDefaultSave();
    expect(packSlot(save, 'flow').completed).toBe(0);
  });

  it('keeps the completion summary fields across a reload', () => {
    const { save } = solveCurrent(atLastLevel('flow', [1, 2, 4, 5, 6, 7, 8, 9]), 'flow');
    const storage = createMemoryStorage();
    persistSave(storage, save);
    const loaded = loadSave(storage);
    expect(loaded.save.session?.lastCompletion?.missingLevels).toEqual([3]);
    expect(loaded.save.session?.lastCompletion?.packComplete).toBe(false);
    expect(loaded.save.session?.lastCompletion?.lastLevel).toBe(true);
  });
});

describe('Faz 6: both packs can be played from the first level to the last', () => {
  it.each(['classic', 'flow'] as const)('%s: every level opens in turn, is solved by its stored solution, and the pack ends complete', (pack) => {
    const count = getPackLevelCount(pack);
    let save = pack === 'flow' ? switchPack(createDefaultSave(), 'flow') : createDefaultSave();
    let summary = null;
    for (let level = 1; level <= count; level += 1) {
      if (level > 1) {
        const opened = openLevel(save, level);
        expect(opened.event).toBe('opened');
        save = opened.save;
      }
      save = installLevel(save, level, getPackBoard(pack, level)!);
      const solved = solveCurrent(save, pack);
      save = solved.save;
      summary = solved.summary;
      expect(summary?.packComplete).toBe(level === count);
      // The next level was locked until this one was solved.
      if (level < count) expect(openLevel({ ...save, progress: { ...save.progress, completed: level - 1 } }, level + 1).event).toBe('locked');
    }
    expect(summary?.lastLevel).toBe(true);
    expect(countSolvedLevels(save.levelRecords, count)).toBe(count);
    if (pack === 'classic') expect(getPlayerRank(completedPackLevels(save, 'classic')).title).toBe('Akış Efsanesi');
  });
});
