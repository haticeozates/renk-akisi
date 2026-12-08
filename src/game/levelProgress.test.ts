import { describe, expect, it } from 'vitest';
import { canOpenLevel, getLevelNodes } from './levelProgress';

describe('level progress', () => {
  it('locks levels beyond the next available level', () => {
    expect(canOpenLevel(4, 2)).toBe(false);
    expect(canOpenLevel(3, 2)).toBe(true);
  });

  it('builds a compact level road around the current level', () => {
    const nodes = getLevelNodes({
      currentLevel: 4,
      completed: 3,
      bestMoves: { 1: 10, 2: 18, 3: 40 },
      count: 6,
    });

    expect(nodes.map(node => node.level)).toEqual([1, 2, 3, 4, 5, 6]);
    expect(nodes.map(node => node.status)).toEqual(['complete', 'complete', 'complete', 'current', 'locked', 'locked']);
    expect(nodes[0].stars).toBe(3);
    expect(nodes[2].stars).toBeGreaterThanOrEqual(1);
  });

  it('centers later level roads without going below level one', () => {
    const nodes = getLevelNodes({
      currentLevel: 14,
      completed: 14,
      bestMoves: {},
      count: 8,
    });

    expect(nodes[0].level).toBe(10);
    expect(nodes.at(-1)?.level).toBe(17);
    expect(nodes.at(-1)?.status).toBe('locked');
  });
});
