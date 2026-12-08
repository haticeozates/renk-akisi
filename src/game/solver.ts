import {
  getAvailableMoves,
  getCompletedTubeCount,
  getExactStateKey,
  getStateKey,
  isSolved,
  pour,
  type GameState,
  type Move,
} from './waterSort';

/**
 * Exhaustive depth-first solver with a visited set.
 *
 * - `solved`: a move sequence that reaches a solved board.
 * - `unsolvable`: the whole reachable state space was searched without any
 *   cut-off, so no solution exists. This is a proof, not a guess.
 * - `limit`: the search stopped because of a node, depth or time budget.
 *   Nothing is known about solvability in that case.
 */
export type SolveLimitReason = 'nodes' | 'depth' | 'time';

export type SolveResult =
  | { status: 'solved'; moves: Move[]; explored: number }
  | { status: 'unsolvable'; explored: number }
  | { status: 'limit'; reason: SolveLimitReason; explored: number };

export interface SolveOptions {
  /** Maximum number of distinct states to expand. */
  maxNodes?: number;
  /** Maximum solution length. Paths cut here make the result `limit`. */
  maxDepth?: number;
  /** Wall-clock budget in milliseconds. */
  timeLimitMs?: number;
  /** Clock used for the time budget; injectable for tests. */
  now?: () => number;
}

export const DEFAULT_SOLVE_NODES = 120_000;

const isUniform = (tube: string[]) => tube.length > 0 && tube.every(color => color === tube[0]);

/**
 * Moves that only shuffle a tube into an empty slot (a uniform tube poured
 * whole into an empty tube, or a complete tube moved anywhere) give the same
 * board up to tube order. Skipping them never removes a solution.
 */
export const isNoOpMove = (state: GameState, move: Move) => {
  const from = state.tubes[move.from];
  const to = state.tubes[move.to];
  return to.length === 0 && isUniform(from) && move.moved === from.length;
};

const orderMoves = (state: GameState, moves: Move[]) => moves
  .map((move) => {
    const next = pour(state, move.from, move.to).state;
    const to = state.tubes[move.to];
    const from = state.tubes[move.from];
    const score = getCompletedTubeCount(next) * 100
      + (to.length > 0 ? 20 : 0)
      + (from.length === move.moved ? 6 : 0)
      + move.moved;
    return { move, next, score };
  })
  .sort((a, b) => b.score - a.score);

export const solve = (start: GameState, options: SolveOptions = {}): SolveResult => {
  const maxNodes = options.maxNodes ?? DEFAULT_SOLVE_NODES;
  const maxDepth = options.maxDepth ?? Number.POSITIVE_INFINITY;
  const now = options.now ?? (() => Date.now());
  const deadline = options.timeLimitMs !== undefined ? now() + options.timeLimitMs : Number.POSITIVE_INFINITY;

  if (isSolved(start)) return { status: 'solved', moves: [], explored: 0 };

  const visited = new Set<string>();
  const path: Move[] = [];
  let explored = 0;
  let cutByDepth = false;
  let stopReason: SolveLimitReason | null = null;

  const search = (state: GameState): boolean => {
    const key = getStateKey(state);
    if (visited.has(key)) return false;
    if (explored >= maxNodes) {
      stopReason = 'nodes';
      return false;
    }
    if ((explored & 255) === 0 && now() > deadline) {
      stopReason = 'time';
      return false;
    }
    if (path.length >= maxDepth) {
      // Do not mark as visited: a shorter path might still reach it.
      cutByDepth = true;
      return false;
    }

    visited.add(key);
    explored += 1;

    const candidates = orderMoves(
      state,
      getAvailableMoves(state).filter(move => !isNoOpMove(state, move)),
    );

    for (const { move, next } of candidates) {
      path.push(move);
      if (isSolved(next)) return true;
      if (search(next)) return true;
      path.pop();
      if (stopReason) return false;
    }
    return false;
  };

  const found = search(start);
  if (found) return { status: 'solved', moves: [...path], explored };
  if (stopReason) return { status: 'limit', reason: stopReason, explored };
  if (cutByDepth) return { status: 'limit', reason: 'depth', explored };
  return { status: 'unsolvable', explored };
};

export type HintResult =
  | { status: 'hint'; move: Move; remainingMoves: number; solution: Move[] }
  | { status: 'solved' }
  | { status: 'unsolvable' }
  | { status: 'limit'; reason: SolveLimitReason };

/** A hint is always the first move of a verified solution from this board. */
export const findHint = (state: GameState, options: SolveOptions = {}): HintResult => {
  const result = solve(state, options);
  if (result.status === 'limit') return { status: 'limit', reason: result.reason };
  if (result.status === 'unsolvable') return { status: 'unsolvable' };
  if (result.moves.length === 0) return { status: 'solved' };
  return { status: 'hint', move: result.moves[0], remainingMoves: result.moves.length, solution: result.moves };
};

/**
 * A verified solution remembered as the sequence of boards it passes.
 * Re-solving after every move could pick a different route each time, and
 * following such hints can go round in circles. Following one plan cannot.
 */
export interface HintPlan {
  /** Exact key of the board before each planned move. */
  keys: string[];
  moves: Move[];
}

export const createHintPlan = (start: GameState, moves: Move[]): HintPlan => {
  const keys: string[] = [];
  let state = start;
  for (const move of moves) {
    keys.push(getExactStateKey(state));
    state = pour(state, move.from, move.to).state;
  }
  return { keys, moves: [...moves] };
};

/** The planned hint for this board, if the player is still on the plan. */
export const getPlannedHint = (plan: HintPlan | null, state: GameState): HintResult | null => {
  if (!plan) return null;
  const index = plan.keys.lastIndexOf(getExactStateKey(state));
  if (index < 0) return null;
  const solution = plan.moves.slice(index);
  return { status: 'hint', move: solution[0], remainingMoves: solution.length, solution };
};

/* ------------------------------------------------------------------ */
/* Shortest solutions (A*)                                             */
/* ------------------------------------------------------------------ */

export type OptimalResult =
  | { status: 'optimal'; moves: Move[]; explored: number }
  | { status: 'unsolvable'; explored: number }
  | { status: 'limit'; reason: SolveLimitReason; explored: number };

/**
 * Lower bound on the moves still needed: every colour must end in a single
 * tube, and one pour moves one colour out of at most one tube. So the sum of
 * (tubes holding the colour - 1) never overestimates. It changes by at most
 * one per move (consistent), which makes A* return a proven shortest path.
 */
export const movesLowerBound = (state: GameState) => {
  const tubesPerColor = new Map<string, number>();
  for (const tube of state.tubes) {
    for (const color of new Set(tube)) tubesPerColor.set(color, (tubesPerColor.get(color) ?? 0) + 1);
  }
  let bound = 0;
  tubesPerColor.forEach(count => {
    bound += count - 1;
  });
  return bound;
};

interface HeapEntry {
  f: number;
  g: number;
  key: string;
}

class MinHeap {
  private items: HeapEntry[] = [];

  get size() {
    return this.items.length;
  }

  // Lower f first; on ties prefer deeper nodes (larger g) to reach goals sooner.
  private less(a: HeapEntry, b: HeapEntry) {
    return a.f < b.f || (a.f === b.f && a.g > b.g);
  }

  push(entry: HeapEntry) {
    const items = this.items;
    items.push(entry);
    let index = items.length - 1;
    while (index > 0) {
      const parent = (index - 1) >> 1;
      if (!this.less(items[index], items[parent])) break;
      [items[index], items[parent]] = [items[parent], items[index]];
      index = parent;
    }
  }

  pop(): HeapEntry | undefined {
    const items = this.items;
    if (items.length === 0) return undefined;
    const top = items[0];
    const last = items.pop()!;
    if (items.length > 0) {
      items[0] = last;
      let index = 0;
      for (;;) {
        const left = index * 2 + 1;
        const right = left + 1;
        let best = index;
        if (left < items.length && this.less(items[left], items[best])) best = left;
        if (right < items.length && this.less(items[right], items[best])) best = right;
        if (best === index) break;
        [items[index], items[best]] = [items[best], items[index]];
        index = best;
      }
    }
    return top;
  }
}

interface NodeRecord {
  g: number;
  state: GameState;
  parent: string | null;
  move: Move | null;
  closed: boolean;
}

/** Proven shortest solution, or an honest limit. Counts every pour as one move. */
export const solveOptimal = (start: GameState, options: SolveOptions = {}): OptimalResult => {
  const maxNodes = options.maxNodes ?? 400_000;
  const now = options.now ?? (() => Date.now());
  const deadline = options.timeLimitMs !== undefined ? now() + options.timeLimitMs : Number.POSITIVE_INFINITY;

  const startKey = getStateKey(start);
  const nodes = new Map<string, NodeRecord>([[startKey, { g: 0, state: start, parent: null, move: null, closed: false }]]);
  const open = new MinHeap();
  open.push({ f: movesLowerBound(start), g: 0, key: startKey });
  let explored = 0;

  while (open.size > 0) {
    const entry = open.pop()!;
    const node = nodes.get(entry.key)!;
    if (node.closed || entry.g !== node.g) continue;

    if (isSolved(node.state)) {
      const moves: Move[] = [];
      let key: string | null = entry.key;
      while (key) {
        const record: NodeRecord = nodes.get(key)!;
        if (record.move) moves.push(record.move);
        key = record.parent;
      }
      return { status: 'optimal', moves: moves.reverse(), explored };
    }

    node.closed = true;
    explored += 1;
    if (explored > maxNodes) return { status: 'limit', reason: 'nodes', explored };
    if ((explored & 255) === 0 && now() > deadline) return { status: 'limit', reason: 'time', explored };

    for (const move of getAvailableMoves(node.state)) {
      if (isNoOpMove(node.state, move)) continue;
      const next = pour(node.state, move.from, move.to).state;
      const key = getStateKey(next);
      const g = node.g + 1;
      const existing = nodes.get(key);
      if (existing && (existing.closed || existing.g <= g)) continue;
      nodes.set(key, { g, state: next, parent: entry.key, move, closed: false });
      open.push({ f: g + movesLowerBound(next), g, key });
    }
  }

  return { status: 'unsolvable', explored };
};
