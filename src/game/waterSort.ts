import { solve, type SolveLimitReason } from './solver';

export type ColorId = string;

export interface GameState {
  tubes: ColorId[][];
  capacity: number;
  /**
   * Akış Kilidi: `locks[i]` is the colour that opens tube i, or null. A locked
   * tube can neither give nor take liquid until some tube is completed in its
   * key colour. Classic boards have no `locks` field at all.
   */
  locks?: (ColorId | null)[];
}

export interface PourResult {
  valid: boolean;
  state: GameState;
  moved: number;
  reason?: 'same-tube' | 'empty-source' | 'full-target' | 'color-mismatch' | 'locked';
}

export interface Move {
  from: number;
  to: number;
  moved: number;
}

export interface Difficulty {
  label: 'Kolay' | 'Orta' | 'Zor';
  colorCount: number;
  emptyTubeCount: number;
  parMoves: number;
}

export const COLORS = [
  'coral',
  'sky',
  'mint',
  'sun',
  'grape',
  'rose',
  'teal',
  'amber',
] as const;

export const cloneState = (state: GameState): GameState => ({
  capacity: state.capacity,
  tubes: state.tubes.map(tube => [...tube]),
  ...(state.locks ? { locks: [...state.locks] } : {}),
});

const seededRandom = (seed: number) => {
  let value = seed || 1;
  return () => {
    value = (value * 1664525 + 1013904223) % 4294967296;
    return value / 4294967296;
  };
};

const topColor = (tube: ColorId[]) => tube[tube.length - 1];

const sameTopRunLength = (tube: ColorId[]) => {
  const top = topColor(tube);
  let count = 0;
  for (let i = tube.length - 1; i >= 0; i -= 1) {
    if (tube[i] !== top) break;
    count += 1;
  }
  return count;
};

const isCompleteTube = (tube: ColorId[], capacity: number) => (
  tube.length === capacity && tube.every(color => color === tube[0])
);

const hasCompleteTubeOf = (state: GameState, color: ColorId) => state.tubes.some(tube => (
  tube.length === state.capacity && tube.every(layer => layer === color)
));

/**
 * A lock opens once a tube of its key colour is complete. All four layers of
 * that colour then sit together and can only move as one block, so an opened
 * lock never closes again: the lock state follows from the board alone, which
 * keeps undo, restart, saving and the solver consistent for free.
 */
export const isTubeLocked = (state: GameState, index: number) => {
  const key = state.locks?.[index];
  return key != null && !hasCompleteTubeOf(state, key);
};

/** Lock part of a tube's key; empty for an open (or absent) lock. */
const lockTag = (state: GameState, index: number) => (isTubeLocked(state, index) ? `#${state.locks![index]}` : '');

/** Key that ignores tube order: boards that differ only by tube order share it. */
export const getStateKey = (state: GameState) => (
  state.tubes
    .map((tube, index) => tube.join(',') + lockTag(state, index))
    .sort()
    .join('|')
);

/** Key that keeps tube order: two boards share it only if they look identical. */
export const getExactStateKey = (state: GameState) => (
  `${state.capacity}:${state.tubes.map((tube, index) => tube.join(',') + lockTag(state, index)).join('|')}`
);

export const pour = (state: GameState, fromIndex: number, toIndex: number): PourResult => {
  const next = cloneState(state);
  const from = next.tubes[fromIndex];
  const to = next.tubes[toIndex];

  if (fromIndex === toIndex) return { valid: false, state: next, moved: 0, reason: 'same-tube' };
  if (!from || !to) return { valid: false, state: next, moved: 0, reason: 'empty-source' };
  if (isTubeLocked(state, fromIndex) || isTubeLocked(state, toIndex)) {
    return { valid: false, state: next, moved: 0, reason: 'locked' };
  }
  if (from.length === 0) return { valid: false, state: next, moved: 0, reason: 'empty-source' };
  if (to.length >= next.capacity) return { valid: false, state: next, moved: 0, reason: 'full-target' };
  if (to.length > 0 && topColor(to) !== topColor(from)) {
    return { valid: false, state: next, moved: 0, reason: 'color-mismatch' };
  }

  const movable = Math.min(sameTopRunLength(from), next.capacity - to.length);
  for (let i = 0; i < movable; i += 1) {
    to.push(from.pop()!);
  }

  return { valid: true, state: next, moved: movable };
};

export const isSolved = (state: GameState) => state.tubes.every((tube) => {
  if (tube.length === 0) return true;
  if (tube.length !== state.capacity) return false;
  return tube.every(color => color === tube[0]);
});

export const getCompletedTubeCount = (state: GameState) => (
  state.tubes.filter(tube => isCompleteTube(tube, state.capacity)).length
);

export const getAvailableMoves = (state: GameState): Move[] => {
  const moves: Move[] = [];

  state.tubes.forEach((from, fromIndex) => {
    if (from.length === 0) return;
    if (isCompleteTube(from, state.capacity)) return;

    state.tubes.forEach((to, toIndex) => {
      const result = pour(state, fromIndex, toIndex);
      if (!result.valid) return;

      moves.push({ from: fromIndex, to: toIndex, moved: result.moved });
    });
  });

  return moves;
};

const scoreMove = (state: GameState, move: Move) => {
  const from = state.tubes[move.from];
  const to = state.tubes[move.to];
  const sourceEmpties = from.length === move.moved ? 2 : 0;
  const matchingStack = to.length > 0 ? 8 : 0;
  const fillsTube = to.length + move.moved === state.capacity ? 5 : 0;
  const largerRun = move.moved > 1 ? move.moved : 0;
  return matchingStack + fillsTube + sourceEmpties + largerRun;
};

export const getHintMove = (state: GameState): Move | null => {
  const moves = getAvailableMoves(state);
  if (moves.length === 0) return null;

  return [...moves].sort((a, b) => scoreMove(state, b) - scoreMove(state, a))[0];
};

/**
 * Legacy helper kept for compatibility: returns a solution of at most
 * `maxSteps` moves, or null when none was found within the search budget.
 * Use `solve()` from ./solver to tell "unsolvable" apart from "limit reached".
 */
export const solveLevel = (state: GameState, maxSteps = 180): Move[] | null => {
  const result = solve(state, { maxDepth: maxSteps });
  return result.status === 'solved' ? result.moves : null;
};

export const getDifficulty = (level: number): Difficulty => {
  const safeLevel = Math.max(1, Math.floor(level));
  const colorCount = Math.min(3 + Math.floor((safeLevel - 1) / 3), COLORS.length);
  const emptyTubeCount = safeLevel < 8 ? 2 : 3;
  const label = safeLevel < 6 ? 'Kolay' : safeLevel < 14 ? 'Orta' : 'Zor';
  return {
    label,
    colorCount,
    emptyTubeCount,
    parMoves: colorCount * 4 + Math.floor(safeLevel * 1.4),
  };
};

export const addExtraTube = (state: GameState): GameState => ({
  capacity: state.capacity,
  tubes: [...state.tubes.map(tube => [...tube]), []],
  ...(state.locks ? { locks: [...state.locks, null] } : {}),
});

const tutorialLevels: GameState[] = [
  {
    capacity: 4,
    tubes: [
      ['coral', 'coral', 'coral'],
      ['sky', 'sky', 'sky', 'coral'],
      ['sky'],
      [],
      [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['coral', 'coral', 'sky'],
      ['sky', 'sky', 'coral'],
      ['mint', 'mint', 'mint', 'mint'],
      ['coral', 'sky'],
      [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['coral', 'sky', 'coral'],
      ['sky', 'mint', 'sky'],
      ['mint', 'coral', 'mint'],
      ['coral', 'sky', 'mint'],
      [],
      [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['coral', 'sky', 'mint', 'coral'],
      ['sky', 'mint', 'sun', 'sky'],
      ['mint', 'sun', 'coral', 'mint'],
      ['sun', 'coral', 'sky', 'sun'],
      [],
      [],
    ],
  },
  {
    capacity: 4,
    tubes: [
      ['coral', 'sky', 'mint', 'sun'],
      ['sky', 'mint', 'sun', 'coral'],
      ['mint', 'sun', 'coral', 'sky'],
      ['sun', 'coral', 'sky', 'mint'],
      [],
      [],
    ],
  },
];

const shuffleColors = (colors: ColorId[], random: () => number) => {
  const shuffled = [...colors];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swapIndex = Math.floor(random() * (index + 1));
    [shuffled[index], shuffled[swapIndex]] = [shuffled[swapIndex], shuffled[index]];
  }
  return shuffled;
};

const createCandidateLevel = (level: number, attempt: number): GameState => {
  const capacity = 4;
  const difficulty = getDifficulty(level);
  const colors = COLORS.slice(0, difficulty.colorCount);
  const random = seededRandom(level * 9973 + attempt * 7919);
  const pool = shuffleColors(colors.flatMap(color => Array.from({ length: capacity }, () => color)), random);
  const filledTubes = Array.from({ length: difficulty.colorCount }, (_, tubeIndex) => (
    pool.slice(tubeIndex * capacity, tubeIndex * capacity + capacity)
  ));

  return {
    capacity,
    tubes: [...filledTubes, ...Array.from({ length: difficulty.emptyTubeCount }, () => [])],
  };
};

export const getTutorialLevel = (level: number): GameState | null => {
  const tutorial = tutorialLevels[level - 1];
  return tutorial ? cloneState(tutorial) : null;
};

export interface GenerateOptions {
  /** First attempt index; a retry can continue after the previous batch. */
  attemptOffset?: number;
  maxAttempts?: number;
  /** Solver budget for each candidate. */
  maxNodes?: number;
}

export type GenerateResult =
  | { status: 'ok'; state: GameState; attempt: number; solutionLength: number }
  | {
    status: 'failed';
    attempts: number;
    unsolvable: number;
    limitReached: number;
    lastLimitReason: SolveLimitReason | null;
  };

/**
 * Builds a level and only accepts a board for which the solver found a
 * solution. It never substitutes a different level when generation fails.
 */
export const generateLevel = (level: number, options: GenerateOptions = {}): GenerateResult => {
  const tutorial = getTutorialLevel(level);
  if (tutorial) return { status: 'ok', state: tutorial, attempt: 0, solutionLength: 0 };

  const attemptOffset = options.attemptOffset ?? 0;
  const maxAttempts = options.maxAttempts ?? 28;
  const maxNodes = options.maxNodes ?? 60_000;
  let unsolvable = 0;
  let limitReached = 0;
  let lastLimitReason: SolveLimitReason | null = null;

  for (let attempt = attemptOffset; attempt < attemptOffset + maxAttempts; attempt += 1) {
    const candidate = createCandidateLevel(level, attempt);
    if (isSolved(candidate) || getAvailableMoves(candidate).length === 0) {
      unsolvable += 1;
      continue;
    }

    const result = solve(candidate, { maxNodes });
    if (result.status === 'solved') {
      return { status: 'ok', state: candidate, attempt, solutionLength: result.moves.length };
    }
    if (result.status === 'unsolvable') unsolvable += 1;
    else {
      limitReached += 1;
      lastLimitReason = result.reason;
    }
  }

  return { status: 'failed', attempts: maxAttempts, unsolvable, limitReached, lastLimitReason };
};

export class LevelGenerationError extends Error {
  constructor(public readonly level: number, public readonly result: GenerateResult) {
    super(`Level ${level} could not be generated`);
    this.name = 'LevelGenerationError';
  }
}

/** Synchronous, deterministic level creation. Throws instead of falling back. */
export const createLevel = (level: number): GameState => {
  const result = generateLevel(level);
  if (result.status !== 'ok') throw new LevelGenerationError(level, result);
  return result.state;
};
