import { describe, expect, it } from 'vitest';
import {
  addExtraTube,
  createLevel,
  getAvailableMoves,
  getCompletedTubeCount,
  getDifficulty,
  getHintMove,
  isSolved,
  pour,
  solveLevel,
} from './waterSort';

describe('water sort engine', () => {
  it('pours matching top colors into available space', () => {
    const state = {
      tubes: [
        ['red', 'red'],
        ['blue', 'red'],
        [],
      ],
      capacity: 4,
    };

    const result = pour(state, 0, 1);

    expect(result.valid).toBe(true);
    expect(result.state.tubes).toEqual([
      [],
      ['blue', 'red', 'red', 'red'],
      [],
    ]);
  });

  it('rejects pouring onto a different top color', () => {
    const state = {
      tubes: [
        ['red'],
        ['blue'],
        [],
      ],
      capacity: 4,
    };

    const result = pour(state, 0, 1);

    expect(result.valid).toBe(false);
    expect(result.state.tubes).toEqual(state.tubes);
  });

  it('detects solved tubes when every non-empty tube is one full color', () => {
    expect(isSolved({
      tubes: [
        ['red', 'red', 'red', 'red'],
        ['blue', 'blue', 'blue', 'blue'],
        [],
      ],
      capacity: 4,
    })).toBe(true);
  });

  it('creates deterministic levels from the level number', () => {
    expect(createLevel(7)).toEqual(createLevel(7));
    expect(createLevel(7).tubes.length).toBeGreaterThan(4);
  });

  it('creates levels with the expected number of color tubes and empty tubes', () => {
    const difficulty = getDifficulty(10);
    const state = createLevel(10);

    expect(state.tubes).toHaveLength(difficulty.colorCount + difficulty.emptyTubeCount);
    expect(state.tubes.filter(tube => tube.length === 0)).toHaveLength(difficulty.emptyTubeCount);
    expect(state.tubes.flat()).toHaveLength(difficulty.colorCount * state.capacity);
  });

  it('creates levels that are not already solved', () => {
    for (let level = 1; level <= 24; level += 1) {
      expect(isSolved(createLevel(level))).toBe(false);
    }
  });

  it('creates the first 100 levels from a guaranteed solvable path', () => {
    for (let level = 1; level <= 100; level += 1) {
      const solution = solveLevel(createLevel(level), 220);

      expect(solution).not.toBeNull();
      expect(solution!.length).toBeGreaterThan(0);
      expect(solution!.length).toBeLessThanOrEqual(220);
    }
  });

  it('lists every legal pour without mutating the state', () => {
    const state = {
      tubes: [
        ['red'],
        ['blue', 'red'],
        [],
      ],
      capacity: 4,
    };

    const moves = getAvailableMoves(state);

    expect(moves).toEqual([
      { from: 0, to: 1, moved: 1 },
      { from: 0, to: 2, moved: 1 },
      { from: 1, to: 0, moved: 1 },
      { from: 1, to: 2, moved: 1 },
    ]);
    expect(state.tubes).toEqual([
      ['red'],
      ['blue', 'red'],
      [],
    ]);
  });

  it('prefers a hint that moves onto a matching color before an empty tube', () => {
    const state = {
      tubes: [
        ['red'],
        ['blue', 'red'],
        [],
      ],
      capacity: 4,
    };

    expect(getHintMove(state)).toEqual({ from: 0, to: 1, moved: 1 });
  });

  it('describes difficulty from the level number', () => {
    expect(getDifficulty(1).label).toBe('Kolay');
    expect(getDifficulty(7).label).toBe('Orta');
    expect(getDifficulty(16).label).toBe('Zor');
  });

  it('adds one extra empty tube without mutating the current board', () => {
    const state = {
      tubes: [
        ['red'],
        ['blue'],
        [],
      ],
      capacity: 4,
    };

    const next = addExtraTube(state);

    expect(next.tubes).toEqual([
      ['red'],
      ['blue'],
      [],
      [],
    ]);
    expect(state.tubes).toEqual([
      ['red'],
      ['blue'],
      [],
    ]);
  });

  it('counts only full single-color tubes as completed tubes', () => {
    expect(getCompletedTubeCount({
      tubes: [
        ['red', 'red', 'red', 'red'],
        ['blue', 'blue', 'red', 'blue'],
        ['mint', 'mint'],
        [],
      ],
      capacity: 4,
    })).toBe(1);
  });
});
