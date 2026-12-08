import { describe, expect, it } from 'vitest';
import { getClassicBoard, getClassicLevel } from './classicPack';
import {
  createDefaultSave,
  LEGACY_KEYS,
  loadSave,
  persistSave,
  SAVE_KEY,
  SAVE_V2_BACKUP_KEY,
  SAVE_VERSION,
  type SaveData,
} from './saveData';
import {
  applyExtraTube,
  applyPour,
  applyRestart,
  applyUndo,
  consumeHint,
  installLevel,
  MAX_EXTRA_TUBES_PER_LEVEL,
  openLevel,
} from './session';
import { getLevelNodes } from './levelProgress';
import { getProductiveMoves } from './gameStatus';
import { createLevel, pour, isSolved } from './waterSort';
import { createMemoryStorage } from './testStorage';

const atLevel = (level: number, base: SaveData = createDefaultSave()): SaveData => installLevel(
  { ...base, currentLevel: level, progress: { ...base.progress, completed: Math.max(base.progress.completed, level - 1) } },
  level,
  getClassicBoard(level)!,
);

const playSolution = (save: SaveData) => {
  const level = getClassicLevel(save.currentLevel)!;
  let next = save;
  let event = null;
  for (const move of level.solution) ({ save: next, event } = applyPour(next, move.from, move.to));
  return { save: next, event };
};

/** Simulates a long run: the move counter as if the player had wandered first. */
const inflateMoves = (save: SaveData, extra: number): SaveData => ({
  ...save,
  session: { ...save.session!, moves: save.session!.moves + extra },
});

describe('stars from the verified solution', () => {
  it('gives three stars for the shortest solution and records it', () => {
    const { save, event } = playSolution(atLevel(12));
    expect(event?.type).toBe('solved');
    if (event?.type !== 'solved') return;
    const level = getClassicLevel(12)!;
    expect(event.summary.stars).toBe(3);
    expect(event.summary.shortestMoves).toBe(level.solutionMoves);
    expect(event.summary.levelId).toBe('classic-012');
    expect(save.levelRecords!['12']).toMatchObject({
      bestStars: 3,
      bestMoves: level.solutionMoves,
      bestUnassistedMoves: level.solutionMoves,
      bestUnassistedStars: 3,
      completions: 1,
    });
  });

  it('still gives at least one star for a long solution; moves never end the game', () => {
    const level = getClassicLevel(30)!;
    const save = inflateMoves(atLevel(30), level.stars.two + 40);
    expect(save.session!.completed).toBe(false);
    const { save: done, event } = playSolution(save);
    expect(event?.type).toBe('solved');
    if (event?.type !== 'solved') return;
    expect(event.summary.stars).toBe(1);
    expect(done.levelRecords!['30'].bestStars).toBe(1);
    expect(isSolved(done.session!.state)).toBe(true);
  });

  it('gives two stars between the thresholds', () => {
    const level = getClassicLevel(45)!;
    const save = inflateMoves(atLevel(45), level.stars.two - level.solutionMoves);
    const { event } = playSolution(save);
    if (event?.type !== 'solved') throw new Error('not solved');
    expect(event.summary.moves).toBe(level.stars.two);
    expect(event.summary.stars).toBe(2);
  });

  it('keeps the best stars and moves when a later run is worse', () => {
    let save = playSolution(atLevel(15)).save;
    save = openLevel(save, 15).save;
    save = installLevel(save, 15, getClassicBoard(15)!);
    save = inflateMoves(save, 30);
    const { save: worse } = playSolution(save);
    expect(worse.levelRecords!['15'].bestStars).toBe(3);
    expect(worse.levelRecords!['15'].bestMoves).toBe(getClassicLevel(15)!.solutionMoves);
    expect(worse.levelRecords!['15'].completions).toBe(2);
  });
});

describe('help is recorded and kept apart', () => {
  it('counts hints, undos and extra tubes on the run', () => {
    let save = atLevel(20);
    save = consumeHint(save);
    const first = getClassicLevel(20)!.solution[0];
    save = applyPour(save, first.from, first.to).save;
    save = applyUndo(save).save;
    save = applyExtraTube(save).save;
    expect(save.session!.assists).toEqual({ hints: 1, undos: 1, tubes: 1 });
  });

  it('does not count an assisted solution as an unassisted record', () => {
    let save = consumeHint(atLevel(18));
    const { save: done, event } = playSolution(save);
    if (event?.type !== 'solved') throw new Error('not solved');
    expect(event.summary.assisted).toBe(true);
    expect(event.summary.isUnassistedRecord).toBe(false);
    expect(done.levelRecords!['18'].bestUnassistedMoves).toBeNull();
    expect(done.levelRecords!['18'].bestUnassistedStars).toBe(0);
    expect(done.levelRecords!['18'].bestStars).toBe(3);

    save = installLevel(openLevel(done, 18).save, 18, getClassicBoard(18)!);
    const { save: clean, event: cleanEvent } = playSolution(save);
    if (cleanEvent?.type !== 'solved') throw new Error('not solved');
    expect(cleanEvent.summary.isUnassistedRecord).toBe(true);
    expect(clean.levelRecords!['18'].bestUnassistedMoves).toBe(getClassicLevel(18)!.solutionMoves);
  });

  it('allows one extra tube per level, and the next run may use one again', () => {
    expect(MAX_EXTRA_TUBES_PER_LEVEL).toBe(1);
    let save = { ...atLevel(22), credits: { hints: 0, undos: 0, tubes: 5 } };
    save = applyExtraTube(save).save;
    const second = applyExtraTube(save);
    expect(second.event).toBe('limit');
    expect(second.save).toBe(save);
    expect(save.credits.tubes).toBe(4);

    const restarted = applyRestart(save).save;
    expect(restarted.session!.extraTubesUsed).toBe(0);
    expect(applyExtraTube(restarted).event).toBe('added');
  });
});

describe('progress through the pack', () => {
  it('unlocks levels one after another and replays completed ones', () => {
    const save = playSolution(atLevel(3)).save;
    expect(save.progress.completed).toBe(3);
    expect(openLevel(save, 5).event).toBe('locked');
    expect(openLevel(save, 4).event).toBe('opened');
    expect(openLevel(save, 2).event).toBe('opened');
  });

  it('has no level 101', () => {
    const save = { ...createDefaultSave(), progress: { ...createDefaultSave().progress, completed: 100 } };
    expect(openLevel(save, 101).event).toBe('missing');
    expect(openLevel(save, 100).event).toBe('opened');
  });

  // Faz 6 (deliberate change): "pack complete" now needs a record for every
  // level, not only an unlock frontier of 99. Levels 1-99 are therefore given
  // records here; the frontier-only case is tested in faz6Progress.test.ts,
  // where solving level 100 is the last level but not the whole pack.
  it('marks the end of the pack when level 100 is finished and every level is solved', () => {
    const base = createDefaultSave();
    const levelRecords = Object.fromEntries(Array.from({ length: 99 }, (_, index) => [String(index + 1), { bestStars: 3, bestMoves: 10, bestUnassistedMoves: 10, bestUnassistedStars: 3, completions: 1 }]));
    const save = atLevel(100, { ...base, levelRecords, progress: { ...base.progress, completed: 99 } });
    const { save: done, event } = playSolution(save);
    if (event?.type !== 'solved') throw new Error('not solved');
    expect(event.summary.packComplete).toBe(true);
    expect(event.summary.lastLevel).toBe(true);
    expect(done.progress.completed).toBe(100);
  });

  it('does not call level 99 the end of the pack', () => {
    const { event } = playSolution(atLevel(99));
    if (event?.type !== 'solved') throw new Error('not solved');
    expect(event.summary.packComplete).toBe(false);
  });

  it('shows the level road with real stars and stops at level 100', () => {
    const nodes = getLevelNodes({ currentLevel: 99, completed: 98, bestMoves: {}, count: 12, stars: { '97': 2 }, maxLevel: 100 });
    expect(nodes).toHaveLength(12);
    expect(nodes.at(-1)!.level).toBe(100);
    expect(nodes.find(node => node.level === 97)!.stars).toBe(2);
    expect(nodes.find(node => node.level === 96)!.stars).toBe(0);
  });

  it('never blocks a productive move of the stored solution in a session', () => {
    let save = atLevel(60);
    for (const move of getClassicLevel(60)!.solution) {
      const previous = save.session!.history.at(-1) ?? null;
      expect(getProductiveMoves(save.session!.state, previous).some(m => m.from === move.from && m.to === move.to)).toBe(true);
      const result = applyPour(save, move.from, move.to);
      expect(['poured', 'solved']).toContain(result.event.type);
      save = result.save;
    }
  });
});

const v2Document = (patch: Partial<SaveData> = {}): string => {
  const save: Record<string, unknown> = { ...createDefaultSave(), version: 2, ...patch };
  delete save.packId;
  delete save.levelRecords;
  delete save.legacy;
  return JSON.stringify(save);
};

describe('upgrading older saves to the classic pack', () => {
  it('keeps a copy of the version 2 document and archives procedural progress', () => {
    const procedural = installLevel({ ...createDefaultSave(), currentLevel: 31 }, 31, createLevel(31));
    const raw = v2Document({
      currentLevel: 31,
      session: procedural.session,
      progress: { completed: 30, bestMoves: { 1: 2, 2: 4, 12: 30 }, levelStars: { 1: 3, 12: 2 }, milestoneClaims: { 10: true } as never },
    });
    const storage = createMemoryStorage({ [SAVE_KEY]: raw });
    const loaded = loadSave(storage);

    expect(loaded.notice).toEqual({ kind: 'upgraded', backupKey: SAVE_V2_BACKUP_KEY });
    expect(storage.data.get(SAVE_V2_BACKUP_KEY)).toBe(raw);
    expect(storage.data.get(SAVE_KEY)).toBe(raw);

    const save = loaded.save;
    expect(save.version).toBe(SAVE_VERSION);
    // Old level 12 is a different puzzle from classic level 12: nothing is mapped onto it.
    expect(save.progress.bestMoves[12]).toBeUndefined();
    expect(save.levelRecords!['12']).toBeUndefined();
    // Tutorials 1-5 are the same boards, so they carry over and are marked as imported.
    expect(save.progress.completed).toBe(5);
    expect(save.currentLevel).toBe(6);
    expect(save.levelRecords!['1']).toMatchObject({ bestMoves: 2, importedFromLegacy: true, bestUnassistedMoves: null });
    // The open procedural board is not shown as a classic level, but it is kept.
    expect(save.session).toBeNull();
    expect(save.legacy).toMatchObject({ fromVersion: 2, currentLevel: 31, completed: 30 });
    expect(save.legacy!.bestMoves).toEqual({ 1: 2, 2: 4, 12: 30 });
    expect(save.legacy!.session!.level).toBe(31);
    expect(save.progress.milestoneClaims).toEqual({ 10: true });
  });

  // Faz 4: records carry over only for tutorial boards that are still the
  // same (1-2); unlocks up to tutorial 5 stay. Updated from "1-5 completed".
  it('carries records of unchanged tutorials and keeps unlocks, also without move counts', () => {
    const storage = createMemoryStorage({
      [SAVE_KEY]: v2Document({
        currentLevel: 8,
        progress: { completed: 7, bestMoves: { 1: 3 }, levelStars: { 2: 2 }, milestoneClaims: {} },
      }),
    });
    const save = loadSave(storage).save;
    expect(Object.keys(save.levelRecords!).sort()).toEqual(['1', '2']);
    expect(save.levelRecords!['1'].bestMoves).toBe(3);
    expect(save.levelRecords!['2']).toMatchObject({ bestMoves: null, bestStars: 2, importedFromLegacy: true });
    expect(save.progress.completed).toBe(5);
    expect(openLevel(save, 4).event).toBe('opened');

    // A reload keeps those records, and a new run fills in the real move count.
    persistSave(storage, save);
    const reloaded = loadSave(storage);
    expect(reloaded.notice).toEqual({ kind: 'loaded' });
    expect(reloaded.save.levelRecords).toEqual(save.levelRecords);
    const replay = installLevel(openLevel(reloaded.save, 4).save, 4, getClassicBoard(4)!);
    const { save: done } = playSolution(replay);
    expect(done.levelRecords!['4'].bestMoves).toBe(getClassicLevel(4)!.solutionMoves);
    expect(done.levelRecords!['4'].importedFromLegacy).toBeUndefined();
  });

  it('keeps an open tutorial board as it is', () => {
    const tutorial = installLevel({ ...createDefaultSave(), currentLevel: 3 }, 3, getClassicBoard(3)!);
    const first = getClassicLevel(3)!.solution[0];
    const played = applyPour({ ...tutorial, progress: { ...tutorial.progress, completed: 2 } }, first.from, first.to).save;
    const storage = createMemoryStorage({ [SAVE_KEY]: v2Document({ ...played, version: 2 }) });
    const save = loadSave(storage).save;
    expect(save.currentLevel).toBe(3);
    expect(save.session!.moves).toBe(1);
    expect(save.session!.state).toEqual(pour(getClassicBoard(3)!, first.from, first.to).state);
    expect(save.session!.levelId).toBe('classic-003b');
  });

  it('upgrades version 1 keys all the way and leaves them in place', () => {
    const storage = createMemoryStorage({
      [LEGACY_KEYS.level]: '14',
      [LEGACY_KEYS.completed]: '13',
    });
    const before = new Map(storage.data);
    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'migrated' });
    expect(loaded.save.version).toBe(SAVE_VERSION);
    expect(loaded.save.legacy).toMatchObject({ fromVersion: 2, completed: 13, currentLevel: 14 });
    expect(loaded.save.currentLevel).toBe(6);
    expect(storage.data).toEqual(before);
  });

  it('loads a version 3 save without touching it again', () => {
    const storage = createMemoryStorage();
    const save = playSolution(atLevel(7)).save;
    persistSave(storage, save);
    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'loaded' });
    expect(loaded.save).toEqual(save);
    expect(storage.data.has(SAVE_V2_BACKUP_KEY)).toBe(false);
  });

  it('starts a new player on classic level 1 with no legacy archive', () => {
    const loaded = loadSave(createMemoryStorage());
    expect(loaded.save.currentLevel).toBe(1);
    expect(loaded.save.legacy).toBeNull();
    expect(loaded.save.levelRecords).toEqual({});
  });
});
