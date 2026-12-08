import { describe, expect, it } from 'vitest';
import {
  applyExtraTube,
  applyPour,
  applyRestart,
  applyUndo,
  claimDaily,
  completeLevel,
  createSession,
  installLevel,
  openLevel,
} from './session';
import { createDefaultSave, type SaveData } from './saveData';
import { createLevel, solveLevel, type GameState } from './waterSort';
import { getDailySnapshot } from './dailyProgress';
import { getClassicBoard, getClassicLevel } from './classicPack';

// Two pours from solved: coral 0->1 then sky 1->0 solves it.
const nearlySolved: GameState = {
  capacity: 4,
  tubes: [
    ['coral', 'coral', 'coral'],
    ['sky', 'sky', 'sky', 'coral'],
    ['sky'],
    [],
  ],
};

const withLevel = (state: GameState, level = 3, base: SaveData = createDefaultSave()): SaveData => (
  installLevel({ ...base, currentLevel: level }, level, state)
);

const solveSave = (save: SaveData) => {
  const moves = solveLevel(save.session!.state, 300)!;
  return moves.reduce((current, move) => applyPour(current, move.from, move.to).save, save);
};

describe('pouring', () => {
  it('applies a valid pour and counts it as one move', () => {
    const { save, event } = applyPour(withLevel(nearlySolved), 1, 0);
    expect(event).toMatchObject({ type: 'poured', moved: 1, color: 'coral', completedTube: true });
    expect(save.session!.moves).toBe(1);
    expect(save.session!.history).toHaveLength(1);
  });

  it('rejects an invalid pour without changing anything', () => {
    const start = withLevel(nearlySolved);
    const { save, event } = applyPour(start, 0, 2);
    expect(event).toEqual({ type: 'invalid', reason: 'color-mismatch' });
    expect(save).toBe(start);
  });

  it('blocks a pour that only recreates the previous board', () => {
    const board: GameState = { capacity: 3, tubes: [['coral', 'sky', 'sky'], ['mint', 'sky']] };
    const first = applyPour(withLevel(board), 0, 1).save;
    const back = applyPour(first, 1, 0);
    expect(back.event).toEqual({ type: 'reverse-blocked' });
    expect(back.save).toBe(first);
    expect(first.session!.moves).toBe(1);
  });
});

describe('undo', () => {
  it('restores the previous board and spends one undo credit', () => {
    const start = withLevel(nearlySolved);
    const poured = applyPour(start, 1, 0).save;
    const { save, event } = applyUndo(poured);
    expect(event).toBe('undone');
    expect(save.session!.state).toEqual(nearlySolved);
    expect(save.session!.moves).toBe(0);
    expect(save.credits.undos).toBe(start.credits.undos - 1);
  });

  it('refuses without credits and keeps the board', () => {
    const poured = applyPour(withLevel(nearlySolved), 1, 0).save;
    const empty = { ...poured, credits: { ...poured.credits, undos: 0 } };
    expect(applyUndo(empty)).toEqual({ save: empty, event: 'no-credits' });
  });

  it('reports when there is nothing to undo', () => {
    expect(applyUndo(withLevel(nearlySolved)).event).toBe('nothing-to-undo');
  });
});

describe('extra tube', () => {
  it('adds a tube, costs a credit and is not a move', () => {
    const start = withLevel(nearlySolved);
    const { save, event } = applyExtraTube(start);
    expect(event).toBe('added');
    expect(save.session!.state.tubes).toHaveLength(nearlySolved.tubes.length + 1);
    expect(save.session!.moves).toBe(0);
    expect(save.session!.history).toHaveLength(0);
    expect(save.credits.tubes).toBe(start.credits.tubes - 1);
  });

  it('is not taken away again by undo', () => {
    const poured = applyPour(withLevel(nearlySolved), 2, 3).save;
    const withTube = applyExtraTube(poured).save;
    const undone = applyUndo(withTube).save;
    expect(undone.session!.state.tubes).toHaveLength(nearlySolved.tubes.length + 1);
    expect(undone.session!.state.tubes.slice(0, nearlySolved.tubes.length)).toEqual(nearlySolved.tubes);
    expect(undone.credits.tubes).toBe(withTube.credits.tubes);
  });

  it('is refused without credits', () => {
    const start = withLevel(nearlySolved);
    const empty = { ...start, credits: { ...start.credits, tubes: 0 } };
    expect(applyExtraTube(empty).event).toBe('no-credits');
  });
});

describe('restart', () => {
  it('returns to the start board, clears history and keeps spent credits spent', () => {
    let save = withLevel(nearlySolved);
    save = applyPour(save, 2, 3).save;
    save = applyExtraTube(save).save;
    const restarted = applyRestart(save);
    expect(restarted.event).toBe('restarted');
    expect(restarted.save.session!.state).toEqual(nearlySolved);
    expect(restarted.save.session!.history).toEqual([]);
    expect(restarted.save.session!.moves).toBe(0);
    expect(restarted.save.credits.tubes).toBe(save.credits.tubes);
  });

  it('asks for regeneration when the start board is unknown (migrated save)', () => {
    const save = withLevel(nearlySolved);
    const migrated = { ...save, session: { ...save.session!, initialState: null } };
    const restarted = applyRestart(migrated);
    expect(restarted.event).toBe('needs-generation');
    expect(restarted.save.session).toBeNull();
  });
});

describe('level completion', () => {
  it('credits a solved run exactly once', () => {
    const solved = solveSave(withLevel(createLevel(3)));
    expect(solved.session!.completed).toBe(true);
    expect(getDailySnapshot(solved.daily).solvedToday).toBe(1);
    // A second completion attempt (re-render, reload, repeated effect) changes nothing.
    expect(completeLevel(solved)).toEqual({ save: solved, event: null });
    // Further pours on a finished board are ignored.
    expect(applyPour(solved, 0, 1)).toEqual({ save: solved, event: { type: 'ignored' } });
  });

  // Faz 4: tutorial 3 has a new board whose stars come from its own 6-move
  // solution. The old board (createLevel(3)) solved by DFS no longer earns the
  // stars that pay a reward, so the test now plays the pack board with its
  // verified solution. What it checks is unchanged: no second reward.
  const solveWithPackSolution = (save: SaveData) => getClassicLevel(save.currentLevel)!.solution
    .reduce((current, move) => applyPour(current, move.from, move.to).save, save);

  it('does not pay the same level reward twice when the level is replayed', () => {
    const first = solveWithPackSolution(withLevel(getClassicBoard(3)!));
    const reward = first.session!.lastCompletion!.reward;
    const replay = solveWithPackSolution(installLevel(first, 3, getClassicBoard(3)!));
    const summary = replay.session!.lastCompletion!;
    expect(summary.stars).toBe(first.session!.lastCompletion!.stars);
    expect(summary.reward).toEqual({ hints: 0, undos: 0, tubes: 0 });
    expect(summary.rewardAlreadyClaimed).toBe(true);
    expect(replay.credits.hints).toBe(first.credits.hints);
    expect(reward.hints).toBeGreaterThan(0);
  });

  it('keeps the record badge for a new best and not for a worse run', () => {
    const first = solveSave(withLevel(createLevel(3)));
    expect(first.session!.lastCompletion!.isRecord).toBe(true);
    // Replay with two extra wasted moves.
    let slow = installLevel(first, 3, createLevel(3));
    slow = applyPour(slow, 0, 4).save;
    slow = applyPour(slow, 4, 5).save;
    slow = solveSave(slow);
    const summary = slow.session!.lastCompletion!;
    expect(summary.isRecord).toBe(false);
    expect(summary.bestMoves).toBe(first.session!.lastCompletion!.moves);
    expect(slow.progress.bestMoves[3]).toBe(first.session!.lastCompletion!.moves);
  });

  // Faz 4: the old single-row record list is no longer shown, so nothing new
  // is written to it (requested). Per-level records live in levelRecords.
  it('keeps the personal record per level and no longer writes the retired list', () => {
    const solved = solveSave(withLevel(createLevel(3)));
    expect(solved.records).toHaveLength(0);
    expect(solved.levelRecords!['3']).toMatchObject({ completions: 1, bestMoves: solved.session!.moves });
  });

  it('marks a session that starts on a solved board as already credited', () => {
    expect(createSession(1, { capacity: 1, tubes: [['coral'], []] }).completed).toBe(true);
  });
});

describe('level switching and stale results', () => {
  it('ignores a generated board for a level the player already left', () => {
    const save = { ...createDefaultSave(), currentLevel: 9 };
    expect(installLevel(save, 8, createLevel(8))).toBe(save);
  });

  it('does not open locked levels', () => {
    expect(openLevel(createDefaultSave(), 5).event).toBe('locked');
    const opened = openLevel(createDefaultSave(), 1);
    expect(opened.event).toBe('opened');
    expect(opened.save.session).toBeNull();
  });

  it('pays the daily reward once', () => {
    let save = createDefaultSave();
    for (const level of [1, 2, 3]) save = solveSave(withLevel(createLevel(level), level, save));
    const claimed = claimDaily(save);
    expect(claimed.event).toBe(true);
    expect(claimDaily(claimed.save)).toEqual({ save: claimed.save, event: false });
  });
});
