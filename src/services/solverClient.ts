import type { GameState } from '../game/waterSort';
import type { HintResult } from '../game/solver';
import { handleSolverRequest, type SolverRequest, type SolverResponse } from './solverProtocol';

export class SolverCancelledError extends Error {
  constructor() {
    super('Solver request cancelled');
    this.name = 'SolverCancelledError';
  }
}

type Pending = {
  request: SolverRequest;
  resolve: (response: SolverResponse) => void;
  reject: (error: Error) => void;
};
type RequestBody = SolverRequest extends infer R ? (R extends SolverRequest ? Omit<R, 'id'> : never) : never;

/**
 * Talks to the solver worker. `cancelAll()` terminates the worker, so a
 * search for an old board can never finish and overwrite the new game.
 * Without Worker support it falls back to the main thread (slower, same result).
 */
export class SolverClient {
  private worker: Worker | null = null;
  private workerUnavailable = typeof Worker === 'undefined';
  private nextId = 1;
  private pending = new Map<number, Pending>();

  hint(state: GameState): Promise<HintResult> {
    return this.send({ kind: 'hint', state }).then((response) => {
      if (response.kind !== 'hint') throw new Error(response.kind === 'error' ? response.message : 'Unexpected solver response');
      return response.result;
    });
  }

  /** Rejects every pending request and stops any search in progress. */
  cancelAll() {
    this.worker?.terminate();
    this.worker = null;
    const pending = [...this.pending.values()];
    this.pending.clear();
    pending.forEach(entry => entry.reject(new SolverCancelledError()));
  }

  dispose() {
    this.cancelAll();
  }

  private send(body: RequestBody): Promise<SolverResponse> {
    const request = { ...body, id: this.nextId++ } as SolverRequest;
    return new Promise<SolverResponse>((resolve, reject) => {
      this.pending.set(request.id, { request, resolve, reject });
      const worker = this.getWorker();
      if (worker) {
        worker.postMessage(request);
        return;
      }
      // Fallback: run after the current frame so the UI can show "loading".
      setTimeout(() => this.settle(handleSolverRequest(request)), 0);
    });
  }

  private settle(response: SolverResponse) {
    const entry = this.pending.get(response.id);
    if (!entry) return; // cancelled meanwhile
    this.pending.delete(response.id);
    entry.resolve(response);
  }

  private getWorker(): Worker | null {
    if (this.workerUnavailable) return null;
    if (this.worker) return this.worker;
    try {
      const worker = new Worker(new URL('../workers/solver.worker.ts', import.meta.url), { type: 'module' });
      worker.onmessage = (event: MessageEvent<SolverResponse>) => this.settle(event.data);
      worker.onerror = () => {
        // Worker could not load or crashed: answer pending requests on the main thread.
        this.workerUnavailable = true;
        this.worker = null;
        worker.terminate();
        this.failoverPending();
      };
      this.worker = worker;
      return worker;
    } catch {
      this.workerUnavailable = true;
      return null;
    }
  }

  private failoverPending() {
    // Requests already sent to the dead worker are answered on the main thread.
    [...this.pending.values()].forEach(({ request }) => {
      setTimeout(() => this.settle(handleSolverRequest(request)), 0);
    });
  }
}
