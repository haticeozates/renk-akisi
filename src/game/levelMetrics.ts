import { getExactStateKey, pour, type GameState, type Move } from './waterSort';
import { movesLowerBound } from './solver';
import { getProductiveMoves } from './gameStatus';

/*
 * Difficulty is measured, not assumed. Each metric is computed from the
 * board and its proven shortest solution; the score combines them.
 */

export interface LevelMetrics {
  colors: number;
  emptyTubes: number;
  /** Length of the proven shortest solution. */
  solutionMoves: number;
  /** Adjacent layers of different colours (how mixed the tubes are). */
  mixing: number;
  /** Admissible lower bound at the start: sum over colours of (tubes holding it - 1). */
  fragmentation: number;
  /** Average number of meaningful moves available along the shortest solution. */
  avgChoices: number;
  /** States the shortest-path search had to expand (search effort). */
  searchNodes: number;
  /** Akış Kilidi: tubes locked at the start (absent for classic levels). */
  lockedTubes?: number;
  score: number;
}

export const countMixing = (state: GameState) => state.tubes.reduce((sum, tube) => {
  let boundaries = 0;
  for (let index = 1; index < tube.length; index += 1) if (tube[index] !== tube[index - 1]) boundaries += 1;
  return sum + boundaries;
}, 0);

export const averageChoices = (start: GameState, solution: Move[]) => {
  if (solution.length === 0) return 0;
  let state = start;
  let previous: GameState | null = null;
  let total = 0;
  for (const move of solution) {
    total += getProductiveMoves(state, previous).length;
    previous = state;
    state = pour(state, move.from, move.to).state;
  }
  return total / solution.length;
};

/**
 * Weighted sum, documented in docs/DENGE-RAPORU.md:
 * moves + mixing + 3·log2(search nodes) + 2·average choices + 8·(2 − empty tubes).
 */
export const difficultyScore = (metrics: Omit<LevelMetrics, 'score'>) => (
  metrics.solutionMoves
  + metrics.mixing
  + 3 * Math.log2(Math.max(1, metrics.searchNodes))
  + 2 * metrics.avgChoices
  + 8 * (2 - metrics.emptyTubes)
);

export const measureLevel = (start: GameState, solution: Move[], searchNodes: number): LevelMetrics => {
  const base = {
    colors: new Set(start.tubes.flat()).size,
    emptyTubes: start.tubes.filter(tube => tube.length === 0).length,
    solutionMoves: solution.length,
    mixing: countMixing(start),
    fragmentation: movesLowerBound(start),
    avgChoices: Math.round(averageChoices(start, solution) * 100) / 100,
    searchNodes,
    ...(start.locks ? { lockedTubes: start.locks.filter(Boolean).length } : {}),
  };
  return { ...base, score: Math.round(difficultyScore(base) * 100) / 100 };
};

/* ------------------------------------------------------------------ */
/* Puzzle equivalence: same puzzle up to colour names and tube order   */
/* ------------------------------------------------------------------ */

/** Pattern of a tube with colours renamed by first appearance, e.g. "abab". */
const tubePattern = (tube: string[]) => {
  const names = new Map<string, string>();
  return tube.map((color) => {
    if (!names.has(color)) names.set(color, String.fromCharCode(97 + names.size));
    return names.get(color)!;
  }).join('');
};

/** Invariant under recolouring and tube reordering; equal for equivalent puzzles. */
export const puzzleSignature = (state: GameState) => (
  `${state.capacity}|${state.tubes.map((tube, index) => tubePattern(tube) + (state.locks?.[index] ? '^' : '')).sort().join(',')}`
);

/** Tube as text after renaming colours; a lock (Akış Kilidi) is renamed too. */
const mappedTube = (state: GameState, index: number, map: (color: string) => string) => {
  const lock = state.locks?.[index];
  return `${state.tubes[index].map(map).join(',')}@${lock ? map(lock) : ''}`;
};

/** Exact test: is there a colour renaming that turns `a` into `b` (tube order ignored)? */
export const arePuzzlesEquivalent = (a: GameState, b: GameState) => {
  if (a.capacity !== b.capacity || a.tubes.length !== b.tubes.length) return false;
  if (puzzleSignature(a) !== puzzleSignature(b)) return false;
  const colorsA = [...new Set(a.tubes.flat())];
  const colorsB = [...new Set(b.tubes.flat())];
  if (colorsA.length !== colorsB.length) return false;
  const target = b.tubes.map((_, index) => mappedTube(b, index, color => color)).sort().join('|');
  const mapping = new Map<string, string>();
  const used = new Set<string>();

  const tryAssign = (index: number): boolean => {
    if (index === colorsA.length) {
      const mapped = a.tubes.map((_, index) => mappedTube(a, index, color => mapping.get(color) ?? `?${color}`)).sort().join('|');
      return mapped === target;
    }
    for (const candidate of colorsB) {
      if (used.has(candidate)) continue;
      mapping.set(colorsA[index], candidate);
      used.add(candidate);
      if (tryAssign(index + 1)) return true;
      used.delete(candidate);
    }
    mapping.delete(colorsA[index]);
    return false;
  };

  return tryAssign(0);
};

export const boardFingerprint = (state: GameState) => {
  // FNV-1a over the exact board, for integrity checks of the stored pack.
  let hash = 0x811c9dc5;
  const text = getExactStateKey(state);
  for (let index = 0; index < text.length; index += 1) {
    hash ^= text.charCodeAt(index);
    hash = Math.imul(hash, 0x01000193) >>> 0;
  }
  return hash.toString(16).padStart(8, '0');
};
