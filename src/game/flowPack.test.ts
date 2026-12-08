import { describe, expect, it } from 'vitest';
import { getAllPackLevels, getPackBoard, getPackLevelCount } from './packs';
import { arePuzzlesEquivalent, boardFingerprint, measureLevel, puzzleSignature } from './levelMetrics';
import { starThresholdsFor } from './levelPack';
import { createHintPlan, findHint, getPlannedHint, solveOptimal } from './solver';
import { getProductiveMoves } from './gameStatus';
import { isSolved, isTubeLocked, pour, type GameState, type Move } from './waterSort';
import { HINT_NODE_BUDGET } from '../services/solverProtocol';
import { getLevelInfo } from '../ui/levelInfo';

const levels = getAllPackLevels('flow');

const replay = (start: GameState, solution: Array<{ from: number; to: number }>) => {
  const boards: GameState[] = [start];
  let state = start;
  for (const move of solution) {
    const result = pour(state, move.from, move.to);
    if (!result.valid) return null;
    state = result.state;
    boards.push(state);
  }
  return boards;
};

describe('Akış Kilidi pack', () => {
  it('has 10 levels with stable ids, apart from the classic pack', () => {
    expect(getPackLevelCount('flow')).toBe(10);
    levels.forEach((level, index) => {
      expect(level.number).toBe(index + 1);
      expect(level.id).toBe(`flow-${String(index + 1).padStart(3, '0')}`);
      expect(boardFingerprint(level.board)).toBe(level.fingerprint);
    });
    expect(new Set(levels.map(level => level.fingerprint)).size).toBe(10);
  });

  it('starts every level with at least one closed lock whose key colour is not inside it', () => {
    levels.forEach((level) => {
      const locks = level.board.locks!;
      expect(locks).toHaveLength(level.board.tubes.length);
      const locked = locks.map((_, index) => index).filter(index => isTubeLocked(level.board, index));
      expect(locked.length).toBeGreaterThan(0);
      locked.forEach(index => expect(level.board.tubes[index]).not.toContain(locks[index]));
    });
  });

  it('replays every stored solution to a solved board', () => {
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution);
      expect(boards).not.toBeNull();
      expect(isSolved(boards!.at(-1)!)).toBe(true);
      expect(level.solution).toHaveLength(level.solutionMoves);
      expect(level.stars).toEqual(starThresholdsFor(level.solutionMoves));
    });
  });

  it('calls a solution shortest only when A* proves it', () => {
    levels.forEach((level) => {
      const result = solveOptimal(level.board, { maxNodes: 400_000 });
      if (level.solutionIsShortest) {
        expect(result.status).toBe('optimal');
        if (result.status === 'optimal') expect(result.moves.length).toBe(level.solutionMoves);
      }
      expect(getLevelInfo(level.number, 'flow')!.solutionLabel).toBe(level.solutionIsShortest ? 'en kısa çözüm' : 'doğrulanmış çözüm');
    });
  }, 60_000);

  it('makes the locks matter on every level', () => {
    levels.forEach((level) => {
      const open: GameState = { capacity: level.board.capacity, tubes: level.board.tubes.map(tube => [...tube]) };
      const free = solveOptimal(open);
      expect(free.status).toBe('optimal');
      if (free.status !== 'optimal') return;
      const shorter = free.moves.length < level.solutionMoves;
      const blocked = replay(level.board, free.moves) === null;
      expect(shorter || blocked, `level ${level.number}`).toBe(true);
    });
  });

  it('stores metrics that match a fresh measurement and rise strictly', () => {
    levels.forEach((level, index) => {
      expect(measureLevel(level.board, level.solution, level.metrics.searchNodes)).toEqual(level.metrics);
      if (index > 0) expect(level.metrics.score).toBeGreaterThan(levels[index - 1].metrics.score);
    });
  });

  it('has no two equivalent levels, locks included', () => {
    for (let a = 0; a < levels.length; a += 1) {
      for (let b = a + 1; b < levels.length; b += 1) {
        const same = puzzleSignature(levels[a].board) === puzzleSignature(levels[b].board)
          && arePuzzlesEquivalent(levels[a].board, levels[b].board);
        expect(same).toBe(false);
      }
    }
  });

  it('tells locked boards apart from the same tubes without locks', () => {
    const level = levels[0].board;
    const open: GameState = { capacity: level.capacity, tubes: level.tubes.map(tube => [...tube]) };
    expect(arePuzzlesEquivalent(level, open)).toBe(false);
  });

  it('never blocks a solution move and never calls a solution board a dead end', () => {
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution)!;
      level.solution.forEach((move: Move, index) => {
        const previous = index > 0 ? boards[index - 1] : null;
        expect(getProductiveMoves(boards[index], previous).some(m => m.from === move.from && m.to === move.to)).toBe(true);
      });
      [0, Math.floor(level.solutionMoves / 2)].forEach((index) => {
        expect(findHint(boards[index], { maxNodes: HINT_NODE_BUDGET }).status).toBe('hint');
      });
    });
  }, 60_000);

  it('solves every level by following hints from the start board', () => {
    levels.forEach((level) => {
      const plan = createHintPlan(level.board, level.solution);
      let state = getPackBoard('flow', level.number)!;
      let steps = 0;
      while (!isSolved(state) && steps <= level.solutionMoves) {
        const hint = getPlannedHint(plan, state);
        expect(hint?.status).toBe('hint');
        if (hint?.status !== 'hint') break;
        state = pour(state, hint.move.from, hint.move.to).state;
        steps += 1;
      }
      expect(isSolved(state)).toBe(true);
      expect(steps).toBe(level.solutionMoves);
    });
  });
});
