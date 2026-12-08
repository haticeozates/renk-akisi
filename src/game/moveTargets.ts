import { getExactStateKey, isTubeLocked, pour, type GameState } from './waterSort';

/**
 * Tubes the selected tube can pour into right now, by the same rules as a
 * real pour: colours, space, Akış Kilidi locks, and the session rule that a
 * pour may not simply undo the previous move (that is what Geri Al is for).
 */
export const getValidTargets = (state: GameState, from: number, previous: GameState | null = null): number[] => {
  const previousKey = previous ? getExactStateKey(previous) : null;
  const targets: number[] = [];
  state.tubes.forEach((_, to) => {
    if (to === from) return;
    const result = pour(state, from, to);
    if (!result.valid) return;
    if (previousKey !== null && getExactStateKey(result.state) === previousKey) return;
    targets.push(to);
  });
  return targets;
};

/** Tubes whose lock was closed before and is open after a move: they play the unlock animation. */
export const getOpenedLocks = (before: GameState, after: GameState): number[] => (
  after.tubes
    .map((_, index) => index)
    .filter(index => index < before.tubes.length && isTubeLocked(before, index) && !isTubeLocked(after, index))
);
