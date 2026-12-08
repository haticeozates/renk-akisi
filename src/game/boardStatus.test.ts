import { describe, expect, it } from 'vitest';
import { getBoardStatus, getProductiveMoves } from './gameStatus';
import { getAvailableMoves, getExactStateKey, pour } from './waterSort';

// Capacity 3: pouring 0 -> 1 moves only one x (one free slot). Pouring back
// 1 -> 0 then moves one x again and recreates the previous board exactly.
const previous = { capacity: 3, tubes: [['w', 'x', 'x'], ['y', 'x']] };
const current = pour(previous, 0, 1).state;

describe('board status with loop protection', () => {
  it('recognises the back-and-forth pour', () => {
    expect(getExactStateKey(pour(current, 1, 0).state)).toBe(getExactStateKey(previous));
    expect(getAvailableMoves(current)).toEqual([{ from: 1, to: 0, moved: 1 }]);
  });

  it('does not count a pour that recreates the previous board', () => {
    expect(getProductiveMoves(current, previous)).toEqual([]);
  });

  it('is stuck when only a reversing move remains', () => {
    expect(getBoardStatus(current, previous)).toBe('stuck');
  });

  it('is stuck when only whole-tube shuffles into empty tubes remain', () => {
    expect(getBoardStatus({ capacity: 2, tubes: [['a'], ['b'], []] })).toBe('stuck');
  });

  it('keeps playing when a real move exists', () => {
    expect(getBoardStatus({ capacity: 4, tubes: [['a', 'b'], ['b'], []] })).toBe('playing');
  });
});
