import { describe, expect, it } from 'vitest';
import { CLASSIC_LEVEL_COUNT, getAllClassicLevels, getClassicBoard, getClassicLevel } from './classicPack';
import { arePuzzlesEquivalent, boardFingerprint, measureLevel, puzzleSignature } from './levelMetrics';
import { starThresholdsFor, starsForMoves, tierForLevel, TIER_RANGES } from './levelPack';
import { createHintPlan, findHint, getPlannedHint, solveOptimal } from './solver';
import { getProductiveMoves } from './gameStatus';
import { getAvailableMoves, getTutorialLevel, isSolved, pour, type GameState } from './waterSort';
import { HINT_NODE_BUDGET } from '../services/solverProtocol';

const levels = getAllClassicLevels();

const replay = (start: GameState, solution: Array<{ from: number; to: number }>) => {
  const boards: GameState[] = [start];
  let state = start;
  for (const move of solution) {
    const result = pour(state, move.from, move.to);
    expect(result.valid).toBe(true);
    state = result.state;
    boards.push(state);
  }
  return boards;
};

describe('classic pack: shape', () => {
  it('has exactly 100 levels numbered 1..100', () => {
    expect(CLASSIC_LEVEL_COUNT).toBe(100);
    levels.forEach((level, index) => expect(level.number).toBe(index + 1));
  });

  it('gives every level a stable unique id and fingerprint', () => {
    const ids = new Set(levels.map(level => level.id));
    const prints = new Set(levels.map(level => level.fingerprint));
    expect(ids.size).toBe(100);
    expect(prints.size).toBe(100);
    levels.forEach((level) => {
      // Faz 4: replaced tutorials 3-5 carry new ids (suffix "b") and name the board they replace.
      const base = `classic-${String(level.number).padStart(3, '0')}`;
      expect(level.id).toBe(level.replaces ? `${base}b` : base);
      if (level.replaces) expect(level.replaces).toBe(base);
      expect(boardFingerprint(level.board)).toBe(level.fingerprint);
    });
  });

  it('puts every level in the agreed tier', () => {
    expect(TIER_RANGES.map(range => [range.from, range.to])).toEqual([[1, 5], [6, 20], [21, 40], [41, 60], [61, 80], [81, 100]]);
    levels.forEach(level => expect(level.tier).toBe(tierForLevel(level.number)));
  });

  it('uses only standard 4-layer tubes, no locked or different-size tubes', () => {
    levels.forEach((level) => {
      expect(level.board.capacity).toBe(4);
      level.board.tubes.forEach(tube => expect(tube.length).toBeLessThanOrEqual(4));
      const counts = new Map<string, number>();
      level.board.tubes.flat().forEach(color => counts.set(color, (counts.get(color) ?? 0) + 1));
      counts.forEach(count => expect(count).toBe(4));
    });
  });

  // Faz 4: only tutorials 1-2 keep their boards; 3-5 were simplified on request.
  it('keeps tutorial boards 1-2 as before and replaces exactly 3-5', () => {
    for (let number = 1; number <= 2; number += 1) expect(getClassicBoard(number)).toEqual(getTutorialLevel(number));
    for (let number = 3; number <= 5; number += 1) expect(getClassicBoard(number)).not.toEqual(getTutorialLevel(number));
    expect(levels.filter(level => level.replaces).map(level => level.number)).toEqual([3, 4, 5]);
  });

  it('hands out fresh copies of the start board', () => {
    const board = getClassicBoard(10)!;
    board.tubes[0].push('changed');
    expect(getClassicBoard(10)!.tubes[0]).not.toContain('changed');
    expect(getClassicBoard(101)).toBeNull();
    expect(getClassicLevel(0)).toBeNull();
  });
});

describe('classic pack: verified solutions', () => {
  it('replays every stored solution to a solved board with the game engine', () => {
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution);
      expect(isSolved(boards.at(-1)!)).toBe(true);
      expect(level.solution).toHaveLength(level.solutionMoves);
      expect(isSolved(level.board)).toBe(false);
    });
  });

  it('proves every stored solution shortest with an independent A* run', () => {
    levels.forEach((level) => {
      const result = solveOptimal(level.board, { maxNodes: 400_000 });
      expect(result.status).toBe('optimal');
      if (result.status === 'optimal') expect(result.moves.length).toBe(level.solutionMoves);
      expect(level.solutionIsShortest).toBe(true);
    });
  }, 120_000);

  it('derives star thresholds from the shortest solution', () => {
    levels.forEach((level) => {
      expect(level.stars).toEqual(starThresholdsFor(level.solutionMoves));
      expect(starsForMoves(level.solutionMoves, level.stars)).toBe(3);
      expect(level.stars.three).toBeLessThan(level.stars.two);
      expect(starsForMoves(level.stars.two + 50, level.stars)).toBe(1);
    });
  });

  it('stores metrics that match a fresh measurement', () => {
    levels.forEach((level) => {
      expect(measureLevel(level.board, level.solution, level.metrics.searchNodes)).toEqual(level.metrics);
    });
  });
});

describe('classic pack: no duplicates', () => {
  it('has no two levels equal up to colour names or tube order', () => {
    for (let a = 0; a < levels.length; a += 1) {
      for (let b = a + 1; b < levels.length; b += 1) {
        const same = puzzleSignature(levels[a].board) === puzzleSignature(levels[b].board)
          && arePuzzlesEquivalent(levels[a].board, levels[b].board);
        expect(same, `levels ${a + 1} and ${b + 1}`).toBe(false);
      }
    }
  });

  it('recognises a renamed and reordered copy as the same puzzle', () => {
    const board = levels[40].board;
    const rename = new Map<string, string>();
    const renamed: GameState = {
      capacity: board.capacity,
      tubes: [...board.tubes].reverse().map(tube => tube.map((color) => {
        if (!rename.has(color)) rename.set(color, `x${rename.size}`);
        return rename.get(color)!;
      })),
    };
    expect(arePuzzlesEquivalent(board, renamed)).toBe(true);
  });
});

describe('classic pack: difficulty', () => {
  it('raises the measured difficulty score strictly from level 6 to 100', () => {
    for (let number = 7; number <= 100; number += 1) {
      expect(getClassicLevel(number)!.metrics.score).toBeGreaterThan(getClassicLevel(number - 1)!.metrics.score);
    }
  });

  it('never gets easier on average from one tier to the next', () => {
    const averages = TIER_RANGES.slice(1).map((range) => {
      const slice = levels.slice(range.from - 1, range.to);
      return slice.reduce((sum, level) => sum + level.solutionMoves, 0) / slice.length;
    });
    for (let index = 1; index < averages.length; index += 1) expect(averages[index]).toBeGreaterThan(averages[index - 1]);
  });
});

describe('classic pack: solver agrees with the game rules', () => {
  it('never blocks a move of the verified solution and never calls its boards dead ends', () => {
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution);
      level.solution.forEach((move, index) => {
        const board = boards[index];
        const previous = index > 0 ? boards[index - 1] : null;
        // The move is offered to the player ...
        expect(getAvailableMoves(board).some(m => m.from === move.from && m.to === move.to)).toBe(true);
        // ... and the stuck detector does not hide it.
        expect(getProductiveMoves(board, previous).some(m => m.from === move.from && m.to === move.to)).toBe(true);
      });
    });
  });

  it('keeps the shortest remaining distance consistent along every solution path', () => {
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution);
      [0, Math.floor(level.solutionMoves / 2), level.solutionMoves - 1].forEach((index) => {
        const result = solveOptimal(boards[index]);
        expect(result.status).toBe('optimal');
        if (result.status === 'optimal') expect(result.moves.length).toBe(level.solutionMoves - index);
      });
    });
  }, 120_000);

  it('gives no false dead-end with the in-game hint budget on solvable boards', () => {
    let limited = 0;
    levels.forEach((level) => {
      const boards = replay(level.board, level.solution);
      [0, Math.floor(level.solutionMoves / 2)].forEach((index) => {
        const result = findHint(boards[index], { maxNodes: HINT_NODE_BUDGET });
        expect(result.status).not.toBe('unsolvable');
        if (result.status === 'limit') limited += 1;
        if (result.status === 'hint') {
          const end = replay(boards[index], result.solution).at(-1)!;
          expect(isSolved(end)).toBe(true);
        }
      });
    });
    // A budget cut is reported honestly as "limit", never as a dead end.
    expect(limited).toBe(0);
  }, 120_000);

  it('solves every level by following hints from the start board', () => {
    levels.forEach((level) => {
      const plan = createHintPlan(level.board, level.solution);
      let state = level.board;
      let steps = 0;
      while (!isSolved(state)) {
        const hint = getPlannedHint(plan, state);
        expect(hint?.status).toBe('hint');
        if (hint?.status !== 'hint') break;
        state = pour(state, hint.move.from, hint.move.to).state;
        steps += 1;
        expect(steps).toBeLessThanOrEqual(level.solutionMoves);
      }
      expect(steps).toBe(level.solutionMoves);
    });
  });

  it('agrees with A* about every first-move detour: a dead end is real, otherwise hints recover', () => {
    let deadEnds = 0;
    let recovered = 0;
    [8, 25, 50, 70, 90].forEach((number) => {
      const level = getClassicLevel(number)!;
      const first = level.solution[0];
      const detours = getProductiveMoves(level.board).filter(move => move.from !== first.from || move.to !== first.to);
      expect(detours.length).toBeGreaterThan(0);
      detours.forEach((detour) => {
        const start = pour(level.board, detour.from, detour.to).state;
        const proof = solveOptimal(start);
        expect(proof.status).not.toBe('limit');
        const hint = findHint(start, { maxNodes: HINT_NODE_BUDGET });
        if (proof.status === 'unsolvable') {
          // The in-game solver may only call it a dead end when it really is one.
          expect(hint.status).toBe('unsolvable');
          deadEnds += 1;
          return;
        }
        expect(hint.status).toBe('hint');
        let state = start;
        let plan = null as ReturnType<typeof createHintPlan> | null;
        for (let steps = 0; !isSolved(state); steps += 1) {
          expect(steps).toBeLessThan(200);
          let next = getPlannedHint(plan, state);
          if (!next) {
            const fresh = findHint(state, { maxNodes: HINT_NODE_BUDGET });
            expect(fresh.status).toBe('hint');
            if (fresh.status !== 'hint') return;
            plan = createHintPlan(state, fresh.solution);
            next = fresh;
          }
          if (next.status !== 'hint') return;
          state = pour(state, next.move.from, next.move.to).state;
        }
        recovered += 1;
      });
    });
    expect(recovered).toBeGreaterThan(0);
    expect(deadEnds + recovered).toBeGreaterThan(5);
  }, 120_000);
});
