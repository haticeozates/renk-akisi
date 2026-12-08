import { describe, expect, it } from 'vitest';
import { createHintPlan, findHint, getPlannedHint, isNoOpMove, solve, type HintPlan } from './solver';
import { createLevel, generateLevel, getStateKey, isSolved, pour, type GameState } from './waterSort';

const applyMoves = (state: GameState, moves: { from: number; to: number }[]) => moves.reduce((current, move) => {
  const result = pour(current, move.from, move.to);
  expect(result.valid).toBe(true);
  return result.state;
}, state);

describe('solver', () => {
  it('returns a move list that really solves the board', () => {
    for (const level of [1, 6, 12, 25, 60]) {
      const state = createLevel(level);
      const result = solve(state);
      expect(result.status).toBe('solved');
      if (result.status !== 'solved') return;
      expect(isSolved(applyMoves(state, result.moves))).toBe(true);
    }
  });

  it('proves unsolvable boards only after an exhaustive search', () => {
    const result = solve({ capacity: 4, tubes: [['a', 'b', 'a', 'b'], ['b', 'a', 'b', 'a']] });
    expect(result.status).toBe('unsolvable');
  });

  it('reports a node budget as a limit, never as unsolvable', () => {
    const result = solve(createLevel(40), { maxNodes: 1 });
    expect(result).toMatchObject({ status: 'limit', reason: 'nodes' });
  });

  it('reports a timeout as a limit, never as unsolvable', () => {
    let clock = 0;
    const result = solve(createLevel(40), { timeLimitMs: 5, now: () => (clock += 10) });
    expect(result).toMatchObject({ status: 'limit', reason: 'time' });
  });

  it('reports a depth cut-off as a limit, never as unsolvable', () => {
    const result = solve(createLevel(30), { maxDepth: 1 });
    expect(result).toMatchObject({ status: 'limit', reason: 'depth' });
  });

  it('treats whole-tube shuffles into an empty tube as no-ops', () => {
    const state = { capacity: 4, tubes: [['a', 'a'], [], ['b', 'a']] };
    expect(isNoOpMove(state, { from: 0, to: 1, moved: 2 })).toBe(true);
    expect(getStateKey(pour(state, 0, 1).state)).toBe(getStateKey(state));
    expect(isNoOpMove(state, { from: 2, to: 1, moved: 1 })).toBe(false);
  });
});

describe('hint', () => {
  it('gives a legal first move of a verified solution', () => {
    const state = createLevel(18);
    const hint = findHint(state);
    expect(hint.status).toBe('hint');
    if (hint.status !== 'hint') return;
    expect(hint.solution[0]).toEqual(hint.move);
    expect(isSolved(applyMoves(state, hint.solution))).toBe(true);
  });

  it('solves the level when the player follows every hint (no loops)', () => {
    for (const level of [7, 18, 33, 52]) {
      let state = createLevel(level);
      let plan: HintPlan | null = null;
      let steps = 0;
      while (!isSolved(state)) {
        let hint = getPlannedHint(plan, state);
        if (!hint) {
          hint = findHint(state);
          if (hint.status === 'hint') plan = createHintPlan(state, hint.solution);
        }
        expect(hint.status).toBe('hint');
        if (hint.status !== 'hint') return;
        const result = pour(state, hint.move.from, hint.move.to);
        expect(result.valid).toBe(true);
        state = result.state;
        steps += 1;
        expect(steps).toBeLessThan(300);
      }
    }
  });

  it('drops the plan when the player leaves it', () => {
    const state = createLevel(18);
    const hint = findHint(state);
    if (hint.status !== 'hint') throw new Error('expected a hint');
    const plan = createHintPlan(state, hint.solution);
    expect(getPlannedHint(plan, state)).toMatchObject({ move: hint.move });
    expect(getPlannedHint(plan, { capacity: 4, tubes: [['coral'], []] })).toBeNull();
  });

  it('says honestly when the board cannot be solved', () => {
    expect(findHint({ capacity: 2, tubes: [['a', 'b'], ['b', 'a']] })).toEqual({ status: 'unsolvable' });
  });

  it('says honestly when the search budget ran out', () => {
    expect(findHint(createLevel(40), { maxNodes: 1 })).toMatchObject({ status: 'limit' });
  });
});

describe('level generation', () => {
  it('reports failure instead of falling back to a tutorial level', () => {
    const result = generateLevel(30, { maxNodes: 1, maxAttempts: 3 });
    expect(result).toMatchObject({ status: 'failed', attempts: 3, limitReached: 3 });
  });

  it('can continue with later attempts on retry', () => {
    const first = generateLevel(30);
    const retry = generateLevel(30, { attemptOffset: 5 });
    expect(first.status).toBe('ok');
    expect(retry.status).toBe('ok');
    if (retry.status === 'ok') expect(retry.attempt).toBeGreaterThanOrEqual(5);
  });
});
