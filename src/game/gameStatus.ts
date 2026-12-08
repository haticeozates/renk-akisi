import { getAvailableMoves, getExactStateKey, isSolved, pour, type GameState } from './waterSort';
import { isNoOpMove } from './solver';

export type GameStatus = 'playing' | 'stuck' | 'solved';

export const getGameStatus = (state: GameState): GameStatus => {
  if (isSolved(state)) return 'solved';
  return getAvailableMoves(state).length > 0 ? 'playing' : 'stuck';
};

/**
 * Moves that change the board in a meaningful way: no tube-order shuffles
 * and no pour that simply recreates the previous board (that would be a
 * free undo and an endless back-and-forth loop).
 */
export const getProductiveMoves = (state: GameState, previous?: GameState | null) => {
  const previousKey = previous ? getExactStateKey(previous) : null;
  return getAvailableMoves(state).filter((move) => {
    if (isNoOpMove(state, move)) return false;
    if (previousKey === null) return true;
    return getExactStateKey(pour(state, move.from, move.to).state) !== previousKey;
  });
};

/** Like getGameStatus, but a board with only pointless moves left is stuck. */
export const getBoardStatus = (state: GameState, previous?: GameState | null): GameStatus => {
  if (isSolved(state)) return 'solved';
  return getProductiveMoves(state, previous).length > 0 ? 'playing' : 'stuck';
};
