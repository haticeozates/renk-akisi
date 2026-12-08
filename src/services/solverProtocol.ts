import type { GameState } from '../game/waterSort';
import { findHint, type HintResult } from '../game/solver';

export const HINT_NODE_BUDGET = 150_000;
export const HINT_TIME_LIMIT_MS = 4_000;

// Levels come from the fixed packs (Faz 3); the worker only analyses boards.
export type SolverRequest = { id: number; kind: 'hint'; state: GameState };

export type SolverResponse =
  | { id: number; kind: 'hint'; result: HintResult }
  | { id: number; kind: 'error'; message: string };

/** Shared by the worker and the main-thread fallback. */
export const handleSolverRequest = (request: SolverRequest): SolverResponse => {
  try {
    return {
      id: request.id,
      kind: 'hint',
      result: findHint(request.state, { maxNodes: HINT_NODE_BUDGET, timeLimitMs: HINT_TIME_LIMIT_MS }),
    };
  } catch (error) {
    return { id: request.id, kind: 'error', message: error instanceof Error ? error.message : String(error) };
  }
};
