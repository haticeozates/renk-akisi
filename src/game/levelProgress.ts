import { getDifficulty } from './waterSort';

export type LevelStatus = 'complete' | 'current' | 'open' | 'locked';

export interface LevelNode {
  level: number;
  status: LevelStatus;
  stars: number;
  bestMoves?: number;
}

interface LevelNodeOptions {
  currentLevel: number;
  completed: number;
  bestMoves: Record<string, number>;
  count?: number;
  /** Earned stars per level. When given, stars come from here instead of the legacy formula. */
  stars?: Record<string, number>;
  /** Last level that exists (the classic pack has 100). */
  maxLevel?: number;
}

export const canOpenLevel = (level: number, completed: number) => level <= completed + 1;

export const getLevelStars = (level: number, moves?: number) => {
  if (!moves) return 0;

  const target = getDifficulty(level).parMoves;
  if (moves <= target) return 3;
  if (moves <= Math.ceil(target * 1.25)) return 2;
  return 1;
};

export const getLevelNodes = ({
  currentLevel,
  completed,
  bestMoves,
  count = 12,
  stars,
  maxLevel,
}: LevelNodeOptions): LevelNode[] => {
  const length = maxLevel !== undefined ? Math.max(0, Math.min(count, maxLevel)) : count;
  const lastStart = maxLevel !== undefined ? Math.max(1, maxLevel - length + 1) : Number.POSITIVE_INFINITY;
  const start = Math.min(lastStart, Math.max(1, currentLevel - Math.floor(count / 2)));

  return Array.from({ length }, (_, index) => {
    const level = start + index;
    const best = bestMoves[level];
    // With per-level stars, "complete" means this board was really solved;
    // an unlocked level whose board changed (Faz 4 tutorials) is only open.
    const done = stars ? (stars[String(level)] ?? 0) > 0 : level <= completed;
    const status: LevelStatus = level === currentLevel
      ? 'current'
      : done
        ? 'complete'
        : canOpenLevel(level, completed)
          ? 'open'
          : 'locked';

    return {
      level,
      status,
      stars: stars ? (stars[String(level)] ?? 0) : getLevelStars(level, best),
      ...(best ? { bestMoves: best } : {}),
    };
  });
};
