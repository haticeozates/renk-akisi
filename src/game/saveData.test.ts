import { describe, expect, it } from 'vitest';
import {
  createDefaultSave,
  LEGACY_KEYS,
  loadSave,
  migrateLegacySave,
  persistSave,
  SAVE_BACKUP_PREFIX,
  SAVE_KEY,
  type SaveData,
} from './saveData';
import { applyExtraTube, applyPour, applyUndo, completeLevel, installLevel } from './session';
import { createLevel, isSolved, solveLevel } from './waterSort';
import { createMemoryStorage } from './testStorage';

const playedSave = (): SaveData => {
  let save = installLevel({ ...createDefaultSave(), currentLevel: 7 }, 7, createLevel(7));
  const moves = solveLevel(save.session!.state, 300)!;
  for (const move of moves.slice(0, 3)) save = applyPour(save, move.from, move.to).save;
  save = applyExtraTube(save).save;
  save = applyUndo(save).save;
  return {
    ...save,
    settings: { palette: 'pastel', screen: 'playing', sensory: { sound: false, haptics: true } },
    player: { ...save.player, name: 'Akış' },
  };
};

describe('save round trip (page reload)', () => {
  it('restores board, history, moves, credits, settings and records exactly', () => {
    const storage = createMemoryStorage();
    const save = playedSave();
    expect(persistSave(storage, save)).toBe(true);

    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'loaded' });
    expect(loaded.save).toEqual(save);
    expect(loaded.save.session!.history).toHaveLength(2);
    expect(loaded.save.session!.moves).toBe(2);
  });

  it('can still undo after a reload', () => {
    const storage = createMemoryStorage();
    const save = playedSave();
    persistSave(storage, save);
    const undone = applyUndo(loadSave(storage).save);
    expect(undone.event).toBe('undone');
    expect(undone.save.session!.moves).toBe(1);
  });

  it('keeps a finished run credited after reload', () => {
    const storage = createMemoryStorage();
    let save = installLevel({ ...createDefaultSave(), currentLevel: 1 }, 1, createLevel(1));
    for (const move of solveLevel(save.session!.state, 50)!) save = applyPour(save, move.from, move.to).save;
    persistSave(storage, save);
    const loaded = loadSave(storage).save;
    expect(loaded.session!.completed).toBe(true);
    expect(completeLevel(loaded).event).toBeNull();
    expect(loaded.session!.lastCompletion).toEqual(save.session!.lastCompletion);
  });

  it('starts fresh without any stored data', () => {
    const loaded = loadSave(createMemoryStorage());
    expect(loaded.notice).toEqual({ kind: 'new' });
    expect(loaded.save.currentLevel).toBe(1);
    expect(loaded.save.session).toBeNull();
  });
});

const legacyStorage = (extra: Record<string, string> = {}) => createMemoryStorage({
  [LEGACY_KEYS.level]: '4',
  [LEGACY_KEYS.completed]: '3',
  [LEGACY_KEYS.bestMoves]: JSON.stringify({ 1: 9, 2: 14, 3: 20 }),
  [LEGACY_KEYS.state]: JSON.stringify(createLevel(4)),
  [LEGACY_KEYS.hintCredits]: '5',
  [LEGACY_KEYS.undoCredits]: '0',
  [LEGACY_KEYS.extraTubeCredits]: '2',
  [LEGACY_KEYS.levelRewards]: JSON.stringify({ 1: 3, 2: 2 }),
  [LEGACY_KEYS.milestoneRewards]: JSON.stringify({}),
  [LEGACY_KEYS.sessionStats]: JSON.stringify({ moves: 6 }),
  [LEGACY_KEYS.paletteMode]: 'pastel',
  [LEGACY_KEYS.screenMode]: 'playing',
  [LEGACY_KEYS.sensorySettings]: JSON.stringify({ sound: false, haptics: false }),
  [LEGACY_KEYS.playerName]: 'Deniz',
  [LEGACY_KEYS.playerId]: 'player_abcdefghij',
  [LEGACY_KEYS.localRecords]: JSON.stringify([{ id: 'player_abcdefghij', name: 'Deniz', level: 3, stars: 2, moves: 20, score: 32979 }]),
  ...extra,
});

describe('legacy (version 1) migration', () => {
  it('maps every old key into the new document', () => {
    const save = migrateLegacySave(legacyStorage());
    expect(save.currentLevel).toBe(4);
    expect(save.session).toMatchObject({ level: 4, moves: 6, history: [], initialState: null, completed: false });
    expect(save.session!.state).toEqual(createLevel(4));
    expect(save.progress).toEqual({
      completed: 3,
      bestMoves: { 1: 9, 2: 14, 3: 20 },
      levelStars: { 1: 3, 2: 2 },
      milestoneClaims: {},
    });
    expect(save.credits).toEqual({ hints: 5, undos: 0, tubes: 2 });
    expect(save.settings).toEqual({ palette: 'pastel', screen: 'playing', sensory: { sound: false, haptics: false } });
    expect(save.player).toEqual({ id: 'player_abcdefghij', name: 'Deniz' });
    expect(save.records).toHaveLength(1);
  });

  it('never deletes or rewrites the old keys', () => {
    const storage = legacyStorage();
    const before = new Map(storage.data);
    const loaded = loadSave(storage);
    expect(loaded.notice).toEqual({ kind: 'migrated' });
    expect(storage.data).toEqual(before);
  });

  it('treats an old solved board as already rewarded', () => {
    const solved = { capacity: 4, tubes: [['coral', 'coral', 'coral', 'coral'], []] };
    expect(isSolved(solved)).toBe(true);
    const save = migrateLegacySave(legacyStorage({ [LEGACY_KEYS.state]: JSON.stringify(solved) }));
    expect(save.session!.completed).toBe(true);
    expect(completeLevel(save).event).toBeNull();
  });

  it('ignores a damaged old board instead of crashing', () => {
    const save = migrateLegacySave(legacyStorage({ [LEGACY_KEYS.state]: '{"tubes":[["???"]],"capacity":4}' }));
    expect(save.session).toBeNull();
    expect(save.currentLevel).toBe(4);
  });
});

describe('damaged saves are backed up, not deleted', () => {
  it('backs up an unreadable document and falls back to legacy data', () => {
    const storage = legacyStorage({ [SAVE_KEY]: '{not json' });
    const loaded = loadSave(storage, new Date('2026-12-08T10:00:00Z'));
    expect(loaded.notice).toEqual({ kind: 'unreadable', backupKey: `${SAVE_BACKUP_PREFIX}2026-12-08T10:00:00.000Z` });
    expect(storage.getItem(`${SAVE_BACKUP_PREFIX}2026-12-08T10:00:00.000Z`)).toBe('{not json');
    expect(storage.getItem(SAVE_KEY)).toBe('{not json');
    expect(loaded.save.currentLevel).toBe(4);
  });

  it('repairs a partly damaged document and keeps a backup of the original', () => {
    const storage = createMemoryStorage();
    const save = playedSave();
    const damaged = JSON.parse(JSON.stringify(save));
    damaged.session.history[0] = { capacity: 4, tubes: 'broken' };
    damaged.credits.hints = -3;
    const raw = JSON.stringify(damaged);
    storage.setItem(SAVE_KEY, raw);

    const loaded = loadSave(storage, new Date('2026-12-08T11:00:00Z'));
    expect(loaded.notice.kind).toBe('repaired');
    expect(storage.getItem(`${SAVE_BACKUP_PREFIX}2026-12-08T11:00:00.000Z`)).toBe(raw);
    expect(loaded.save.session!.state).toEqual(save.session!.state);
    // Undo history after the broken entry survives; nothing before it can be undone.
    expect(loaded.save.session!.history).toEqual(save.session!.history.slice(1));
    expect(loaded.save.credits.hints).toBe(3);
  });

  it('rejects boards with unknown colours or overfull tubes', () => {
    const storage = createMemoryStorage();
    const save = playedSave();
    const damaged = JSON.parse(JSON.stringify(save));
    damaged.session.state.tubes[0] = ['coral', 'coral', 'coral', 'coral', 'coral'];
    storage.setItem(SAVE_KEY, JSON.stringify(damaged));
    const loaded = loadSave(storage);
    expect(loaded.notice.kind).toBe('repaired');
    expect(loaded.save.session).toBeNull();
    expect(loaded.save.currentLevel).toBe(7);
  });
});
