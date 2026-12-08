/*
 * "Unlocked" and "solved" are different things. `progress.completed` is the
 * unlock frontier (the highest level reached; old saves can carry it over
 * without a record for every level below it). A level is solved only when it
 * has a per-level record. Ranks and "pack complete" use solved levels.
 */
import type { LevelRecord } from './saveData';

/** Unique solved levels 1..levelCount (records outside the pack are ignored). */
export const solvedLevelNumbers = (records: Record<string, LevelRecord> | undefined, levelCount: number): number[] => (
  Object.keys(records ?? {})
    .map(Number)
    .filter(level => Number.isInteger(level) && level >= 1 && level <= levelCount)
    .sort((a, b) => a - b)
);

export const countSolvedLevels = (records: Record<string, LevelRecord> | undefined, levelCount: number) => (
  solvedLevelNumbers(records, levelCount).length
);

/** Levels of the pack that still have no record, in order. */
export const missingLevels = (records: Record<string, LevelRecord> | undefined, levelCount: number): number[] => {
  const solved = new Set(solvedLevelNumbers(records, levelCount));
  return Array.from({ length: levelCount }, (_, index) => index + 1).filter(level => !solved.has(level));
};

export const isPackFullySolved = (records: Record<string, LevelRecord> | undefined, levelCount: number) => (
  levelCount > 0 && countSolvedLevels(records, levelCount) === levelCount
);
