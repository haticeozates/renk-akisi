import { describe, expect, it } from 'vitest';
import {
  addExtraTube,
  getAvailableMoves,
  getExactStateKey,
  getStateKey,
  isSolved,
  isTubeLocked,
  pour,
  type GameState,
} from './waterSort';
import { findHint, solve, solveOptimal } from './solver';
import { getBoardStatus } from './gameStatus';
import { createDefaultSave, loadSave, parseGameState, persistSave } from './saveData';
import { applyExtraTube, applyPour, applyRestart, applyUndo, installLevel } from './session';
import { createMemoryStorage } from './testStorage';

// Tube 2 is locked by coral and holds sky; coral is completed in two pours.
const board = (): GameState => ({
  capacity: 4,
  tubes: [
    ['coral', 'coral', 'coral'],
    ['sky', 'sky', 'sky', 'coral'],
    ['sky'],
    [],
  ],
  locks: [null, null, 'coral', null],
});

describe('Akış Kilidi rules', () => {
  it('refuses to pour into or out of a locked tube', () => {
    const state = board();
    expect(isTubeLocked(state, 2)).toBe(true);
    expect(pour(state, 2, 3)).toMatchObject({ valid: false, reason: 'locked' });
    expect(pour(state, 1, 2)).toMatchObject({ valid: false, reason: 'locked' });
    expect(getAvailableMoves(state).some(move => move.from === 2 || move.to === 2)).toBe(false);
  });

  it('opens the lock when a tube of the key colour is completed', () => {
    const opened = pour(board(), 1, 0).state;
    expect(opened.tubes[0]).toEqual(['coral', 'coral', 'coral', 'coral']);
    expect(isTubeLocked(opened, 2)).toBe(false);
    const finished = pour(opened, 2, 1);
    expect(finished.valid).toBe(true);
    expect(isSolved(finished.state)).toBe(true);
  });

  it('never closes an opened lock again, even when the completed tube moves', () => {
    const opened = pour(board(), 1, 0).state;
    const moved = pour(opened, 0, 3).state;
    expect(moved.tubes[3]).toEqual(['coral', 'coral', 'coral', 'coral']);
    expect(isTubeLocked(moved, 2)).toBe(false);
  });

  it('counts the lock in the board keys, and an open lock like no lock', () => {
    const locked = board();
    const unlockedTwin: GameState = { capacity: 4, tubes: locked.tubes.map(tube => [...tube]) };
    expect(getStateKey(locked)).not.toBe(getStateKey(unlockedTwin));
    expect(getExactStateKey(locked)).not.toBe(getExactStateKey(unlockedTwin));
    const opened = pour(locked, 1, 0).state;
    const openedTwin = pour(unlockedTwin, 1, 0).state;
    expect(getStateKey(opened)).toBe(getStateKey(openedTwin));
  });

  it('leaves classic boards (no locks) with exactly the old keys', () => {
    const classic: GameState = { capacity: 4, tubes: [['coral', 'sky'], ['sky'], []] };
    expect(getExactStateKey(classic)).toBe('4:coral,sky|sky|');
    expect(getStateKey(classic)).toBe(['coral,sky', 'sky', ''].sort().join('|'));
    expect(pour(classic, 0, 1).valid).toBe(true);
  });

  it('gives an extra tube without a lock', () => {
    const extended = addExtraTube(board());
    expect(extended.locks).toEqual([null, null, 'coral', null, null]);
    expect(isTubeLocked(extended, 4)).toBe(false);
  });

  it('reports a board whose only moves touch locked tubes as stuck', () => {
    const stuck: GameState = {
      capacity: 2,
      tubes: [['coral', 'sky'], ['sky', 'coral'], []],
      locks: [null, null, 'sky'],
    };
    expect(getBoardStatus(stuck)).toBe('stuck');
  });
});

describe('Akış Kilidi and the solver', () => {
  it('finds solutions that respect the locks', () => {
    const result = solveOptimal(board());
    expect(result.status).toBe('optimal');
    if (result.status !== 'optimal') return;
    expect(result.moves).toHaveLength(2);
    // The first move must be the one that opens the lock (coral completed).
    expect([result.moves[0].from, result.moves[0].to]).toEqual([1, 0]);
    const end = result.moves.reduce((state, move) => {
      const step = pour(state, move.from, move.to);
      expect(step.valid).toBe(true);
      return step.state;
    }, board());
    expect(isSolved(end)).toBe(true);
    const dfs = solve(board());
    expect(dfs.status).toBe('solved');
  });

  it('proves a lock deadlock unsolvable, in agreement with A*', () => {
    // Coral is needed to open tube 1, but one coral sits inside tube 1 itself.
    const deadlock: GameState = {
      capacity: 2,
      tubes: [['coral', 'sky'], ['sky', 'coral'], [], []],
      locks: [null, 'coral', null, null],
    };
    expect(solve(deadlock).status).toBe('unsolvable');
    expect(solveOptimal(deadlock).status).toBe('unsolvable');
    expect(findHint(deadlock).status).toBe('unsolvable');
  });

  it('gives a hint that is a legal move on a locked board', () => {
    const hint = findHint(board());
    expect(hint.status).toBe('hint');
    if (hint.status === 'hint') expect(pour(board(), hint.move.from, hint.move.to).valid).toBe(true);
  });
});

describe('Akış Kilidi in a session', () => {
  const started = () => installLevel({ ...createDefaultSave(), currentLevel: 1 }, 1, board());

  it('keeps the locks in the start board, so restart locks again', () => {
    let save = started();
    expect(save.session!.initialState!.locks).toEqual([null, null, 'coral', null]);
    save = applyPour(save, 1, 0).save;
    expect(isTubeLocked(save.session!.state, 2)).toBe(false);
    save = applyRestart(save).save;
    expect(isTubeLocked(save.session!.state, 2)).toBe(true);
  });

  it('locks the tube again when the opening pour is undone', () => {
    let save = started();
    save = applyPour(save, 1, 0).save;
    save = applyUndo(save).save;
    expect(isTubeLocked(save.session!.state, 2)).toBe(true);
    expect(applyPour(save, 2, 3).event).toEqual({ type: 'invalid', reason: 'locked' });
  });

  it('adds the extra tube unlocked to the board and its history', () => {
    let save = started();
    save = applyPour(save, 1, 0).save;
    save = applyExtraTube(save).save;
    expect(save.session!.state.locks).toHaveLength(5);
    expect(save.session!.history[0].locks).toEqual([null, null, 'coral', null, null]);
  });

  it('saves and restores locks exactly', () => {
    const storage = createMemoryStorage();
    const save = applyPour(started(), 3, 3).save;
    persistSave(storage, save);
    const loaded = loadSave(storage).save;
    expect(loaded.session!.state.locks).toEqual([null, null, 'coral', null]);
    expect(isTubeLocked(loaded.session!.state, 2)).toBe(true);
  });

  it('rejects broken lock data instead of guessing', () => {
    expect(parseGameState({ capacity: 4, tubes: [['coral'], []], locks: ['coral'] })).toBeNull();
    expect(parseGameState({ capacity: 4, tubes: [['coral'], []], locks: ['purple', null] })).toBeNull();
    expect(parseGameState({ capacity: 4, tubes: [['coral'], []], locks: [null, 'coral'] })).toEqual({
      capacity: 4,
      tubes: [['coral'], []],
      locks: [null, 'coral'],
    });
  });
});
