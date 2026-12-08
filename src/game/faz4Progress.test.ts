import { describe, expect, it } from 'vitest';
import { getClassicBoard, getClassicLevel } from './classicPack';
import { getPackBoard, getPackLevel } from './packs';
import {
  createDefaultSave,
  loadSave,
  persistSave,
  SAVE_KEY,
  SAVE_V3_BACKUP_KEY,
  SAVE_VERSION,
  type LevelRecord,
  type SaveData,
} from './saveData';
import {
  activePackOf,
  applyPour,
  applyRestart,
  claimDaily,
  consumeHint,
  installLevel,
  openLevel,
  packSlot,
  switchPack,
} from './session';
import { createTodayKey, getDailySnapshot } from './dailyProgress';
import { getLevelNodes } from './levelProgress';
import { getBoardStatus } from './gameStatus';
import { createMemoryStorage } from './testStorage';

const playLevel = (save: SaveData) => {
  const pack = activePackOf(save);
  const level = getPackLevel(pack, save.currentLevel)!;
  return level.solution.reduce((current, move) => applyPour(current, move.from, move.to).save, save);
};

const open = (save: SaveData, level: number) => {
  const opened = openLevel(save, level);
  expect(opened.event).toBe('opened');
  return installLevel(opened.save, level, getPackBoard(activePackOf(save), level)!);
};

const classicAt = (level: number, completed = level - 1) => {
  const base = createDefaultSave();
  return installLevel(
    { ...base, currentLevel: level, progress: { ...base.progress, completed } },
    level,
    getClassicBoard(level)!,
  );
};

describe('separate progress for the classic and Akış Kilidi packs', () => {
  it('starts the Akış Kilidi pack at level 1 and keeps the classic board parked', () => {
    let save = classicAt(12);
    const first = getClassicLevel(12)!.solution[0];
    save = applyPour(save, first.from, first.to).save;

    const flow = switchPack(save, 'flow');
    expect(activePackOf(flow)).toBe('flow');
    expect(flow.currentLevel).toBe(1);
    expect(flow.session).toBeNull();
    expect(flow.progress.completed).toBe(0);
    expect(flow.parked!.classic!.session!.moves).toBe(1);

    const back = switchPack(flow, 'classic');
    expect(back.currentLevel).toBe(12);
    expect(back.session).toEqual(save.session);
    expect(back.progress.completed).toBe(11);
  });

  it('records a finished Akış Kilidi level only in its own pack', () => {
    let save = switchPack(classicAt(12), 'flow');
    save = installLevel(save, 1, getPackBoard('flow', 1)!);
    expect(save.session!.levelId).toBe('flow-001');
    save = playLevel(save);
    const summary = save.session!.lastCompletion!;
    expect(summary.levelId).toBe('flow-001');
    expect(summary.stars).toBe(3);
    expect(packSlot(save, 'flow').levelRecords['1'].bestStars).toBe(3);
    expect(packSlot(save, 'flow').completed).toBe(1);
    expect(packSlot(save, 'classic').levelRecords['1']).toBeUndefined();
    expect(packSlot(save, 'classic').completed).toBe(11);
  });

  it('pays level rewards per pack, so classic claims do not block the other pack', () => {
    let classic = playLevel(classicAt(6));
    expect(classic.session!.lastCompletion!.reward.hints).toBeGreaterThan(0);
    let flow = installLevel(switchPack(classic, 'flow'), 1, getPackBoard('flow', 1)!);
    flow = playLevel(flow);
    expect(flow.session!.lastCompletion!.rewardAlreadyClaimed).toBe(false);
    classic = switchPack(flow, 'classic');
    expect(classic.progress.levelStars[6]).toBe(3);
  });

  it('keeps both packs through a reload', () => {
    const storage = createMemoryStorage();
    let save = switchPack(classicAt(9), 'flow');
    save = playLevel(installLevel(save, 1, getPackBoard('flow', 1)!));
    persistSave(storage, save);
    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'loaded' });
    expect(loaded.save).toEqual(save);
  });

  it('has no level 11 in the Akış Kilidi pack and marks level 10 as its end', () => {
    let save = switchPack(createDefaultSave(), 'flow');
    save = { ...save, progress: { ...save.progress, completed: 10 } };
    expect(openLevel(save, 11).event).toBe('missing');
    // Faz 6 (deliberate change): the pack is complete only when levels 1-9
    // were really solved too (records), not just unlocked. See faz6Progress.test.ts.
    const levelRecords = Object.fromEntries(Array.from({ length: 9 }, (_, index) => [String(index + 1), { bestStars: 3, bestMoves: 10, bestUnassistedMoves: 10, bestUnassistedStars: 3, completions: 1 }]));
    save = open({ ...save, levelRecords, progress: { ...save.progress, completed: 9 } }, 10);
    save = playLevel(save);
    expect(save.session!.lastCompletion!.packComplete).toBe(true);
    expect(save.session!.lastCompletion!.lastLevel).toBe(true);
  });

  it('unlocks Akış Kilidi levels one after another', () => {
    let save = switchPack(createDefaultSave(), 'flow');
    expect(openLevel(save, 2).event).toBe('locked');
    save = playLevel(installLevel(save, 1, getPackBoard('flow', 1)!));
    expect(openLevel(save, 2).event).toBe('opened');
  });
});

describe('simplified rewards', () => {
  it('counts a level towards the optional daily goal once per day', () => {
    let save = playLevel(classicAt(6));
    expect(getDailySnapshot(save.daily).solvedToday).toBe(1);
    save = playLevel(open(save, 6));
    save = playLevel(open(save, 6));
    expect(getDailySnapshot(save.daily).solvedToday).toBe(1);
    save = playLevel(open(save, 7));
    expect(getDailySnapshot(save.daily).solvedToday).toBe(2);
    expect(save.dailyLevels).toEqual({ date: createTodayKey(), keys: ['classic:classic-006', 'classic:classic-007'] });
  });

  it('starts a new list of counted levels on a new day', () => {
    const yesterday = { ...classicAt(6), dailyLevels: { date: '2000-01-01', keys: ['classic:classic-006'] } };
    const save = playLevel(yesterday);
    expect(save.dailyLevels).toEqual({ date: createTodayKey(), keys: ['classic:classic-006'] });
  });

  it('pays the daily reward only after three different levels', () => {
    let save = playLevel(classicAt(6));
    for (let replay = 0; replay < 3; replay += 1) save = playLevel(open(save, 6));
    expect(claimDaily(save).event).toBe(false);
    save = playLevel(open(save, 7));
    save = playLevel(open(save, 8));
    expect(claimDaily(save).event).toBe(true);
  });

  it('does not pay a level reward again on a replay the same day', () => {
    const first = playLevel(classicAt(6));
    const replay = playLevel(open(first, 6));
    expect(replay.session!.lastCompletion!.reward).toEqual({ hints: 0, undos: 0, tubes: 0 });
    expect(replay.credits).toEqual(first.credits);
  });

  it('lets a player without any help credits keep playing and restart freely', () => {
    let save = { ...classicAt(20), credits: { hints: 0, undos: 0, tubes: 0 } };
    expect(consumeHint(save)).toBe(save);
    const first = getClassicLevel(20)!.solution[0];
    save = applyPour(save, first.from, first.to).save;
    const restarted = applyRestart(save);
    expect(restarted.event).toBe('restarted');
    expect(restarted.save.credits).toEqual({ hints: 0, undos: 0, tubes: 0 });
    expect(getBoardStatus(restarted.save.session!.state)).toBe('playing');
    expect(playLevel(restarted.save).session!.completed).toBe(true);
  });
});

const record = (bestMoves: number, bestStars: number): LevelRecord => ({
  bestStars,
  bestMoves,
  bestUnassistedMoves: bestMoves,
  bestUnassistedStars: bestStars,
  completions: 1,
});

/** A version 3 save as Faz 3 wrote it (pack classic-v1, old tutorials 3-5). */
const v3Document = (patch: Partial<SaveData> = {}) => {
  const base = createDefaultSave();
  const save: Record<string, unknown> = {
    ...base,
    version: 3,
    packId: 'classic-v1',
    currentLevel: 12,
    progress: {
      completed: 11,
      bestMoves: { 1: 2, 2: 4, 3: 10, 4: 14, 5: 13, 7: 6 },
      levelStars: { 1: 3, 3: 3, 4: 2, 7: 3 },
      milestoneClaims: { 5: true, 10: true },
    },
    credits: { hints: 7, undos: 4, tubes: 3 },
    levelRecords: {
      1: record(2, 3),
      2: record(4, 3),
      3: record(10, 3),
      4: record(14, 3),
      5: record(13, 3),
      7: record(6, 3),
    },
    weekly: { weekKey: '2026-W49', solved: 4, movesSpent: 80, claimedWeekKey: null },
    ...patch,
  };
  delete save.activePack;
  delete save.parked;
  delete save.dailyLevels;
  delete save.tutorialArchive;
  return JSON.stringify(save);
};

describe('upgrading version 3 saves (tutorials 3-5 replaced)', () => {
  it('archives the old tutorial records and keeps everything else', () => {
    const raw = v3Document();
    const storage = createMemoryStorage({ [SAVE_KEY]: raw });
    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'upgraded', backupKey: SAVE_V3_BACKUP_KEY });
    expect(storage.data.get(SAVE_V3_BACKUP_KEY)).toBe(raw);
    expect(storage.data.get(SAVE_KEY)).toBe(raw);

    const save = loaded.save;
    expect(save.version).toBe(SAVE_VERSION);
    expect(save.packId).toBe('classic-v2');
    expect(activePackOf(save)).toBe('classic');
    // Records of unchanged levels stay; replaced boards are not completed.
    expect(Object.keys(save.levelRecords!).sort()).toEqual(['1', '2', '7']);
    expect(save.progress.bestMoves).toEqual({ 1: 2, 2: 4, 7: 6 });
    expect(save.progress.levelStars).toEqual({ 1: 3, 7: 3 });
    // The old records are archived, not deleted.
    expect(save.tutorialArchive).toMatchObject({
      fromPack: 'classic-v1',
      bestMoves: { 3: 10, 4: 14, 5: 13 },
      levelStars: { 3: 3, 4: 2 },
      session: null,
    });
    expect(Object.keys(save.tutorialArchive!.levelRecords).sort()).toEqual(['3', '4', '5']);
    // Unlocks, current level, credits and retired data stay.
    expect(save.progress.completed).toBe(11);
    expect(save.currentLevel).toBe(12);
    expect(save.credits).toEqual({ hints: 7, undos: 4, tubes: 3 });
    expect(save.progress.milestoneClaims).toEqual({ 5: true, 10: true });
    expect(save.weekly).toEqual({ weekKey: '2026-W49', solved: 4, movesSpent: 80, claimedWeekKey: null });
  });

  it('leaves the replaced tutorials open but not completed on the level road', () => {
    const save = loadSave(createMemoryStorage({ [SAVE_KEY]: v3Document() })).save;
    const stars: Record<string, number> = {};
    Object.entries(save.levelRecords!).forEach(([level, entry]) => { stars[level] = entry.bestStars; });
    const nodes = getLevelNodes({ currentLevel: 1, completed: save.progress.completed, bestMoves: {}, count: 12, stars, maxLevel: 100 });
    expect(nodes.find(node => node.level === 2)!.status).toBe('complete');
    expect(nodes.find(node => node.level === 4)!.status).toBe('open');
    expect(nodes.find(node => node.level === 7)!.status).toBe('complete');
    expect(openLevel(save, 4).event).toBe('opened');
  });

  it('archives an open board of an old tutorial and keeps one of an unchanged level', () => {
    const oldBoard = { capacity: 4, tubes: [['coral', 'sky', 'coral'], ['sky', 'coral', 'sky'], ['coral', 'sky'], [], []] };
    const oldSession = {
      level: 4,
      levelId: 'classic-004',
      initialState: oldBoard,
      state: oldBoard,
      history: [],
      moves: 0,
      extraTubesUsed: 0,
      completed: false,
      lastCompletion: null,
    };
    const archived = loadSave(createMemoryStorage({ [SAVE_KEY]: v3Document({ currentLevel: 4, session: oldSession as never }) })).save;
    expect(archived.session).toBeNull();
    expect(archived.currentLevel).toBe(4);
    expect(archived.tutorialArchive!.session).toMatchObject({ level: 4, levelId: 'classic-004' });

    const kept = installLevel({ ...createDefaultSave(), currentLevel: 12 }, 12, getClassicBoard(12)!).session!;
    const unchanged = loadSave(createMemoryStorage({ [SAVE_KEY]: v3Document({ session: kept }) })).save;
    expect(unchanged.session).toEqual(kept);
    expect(unchanged.tutorialArchive!.session).toBeNull();
  });

  it('plays the new tutorial board afterwards and records it as new', () => {
    let save = loadSave(createMemoryStorage({ [SAVE_KEY]: v3Document() })).save;
    save = playLevel(open(save, 4));
    expect(save.session!.lastCompletion!.levelId).toBe('classic-004b');
    expect(save.levelRecords!['4']).toMatchObject({ completions: 1, bestMoves: getClassicLevel(4)!.solutionMoves });
    expect(save.session!.lastCompletion!.rewardAlreadyClaimed).toBe(false);
  });

  it('does not archive anything for a save without progress on the old tutorials', () => {
    const save = loadSave(createMemoryStorage({ [SAVE_KEY]: v3Document({ levelRecords: {}, progress: { completed: 0, bestMoves: {}, levelStars: {}, milestoneClaims: {} } }) })).save;
    expect(save.tutorialArchive).toBeNull();
  });

  it('upgrades a repaired version 3 document too, after backing it up', () => {
    const damaged = JSON.parse(v3Document());
    damaged.currentLevel = 'twelve';
    const storage = createMemoryStorage({ [SAVE_KEY]: JSON.stringify(damaged) });
    const loaded = loadSave(storage, new Date('2026-12-08T10:00:00Z'));
    expect(loaded.notice.kind).toBe('repaired');
    expect(loaded.save.version).toBe(SAVE_VERSION);
    expect(loaded.save.tutorialArchive).not.toBeNull();
    expect(storage.data.get('renk-akisi-save-backup-2026-12-08T10:00:00.000Z')).toBe(JSON.stringify(damaged));
  });
});
