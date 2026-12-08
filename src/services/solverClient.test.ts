import { describe, expect, it } from 'vitest';
import { SolverCancelledError, SolverClient } from './solverClient';
import { handleSolverRequest } from './solverProtocol';
import { createLevel } from '../game/waterSort';

// Faz 4: the worker no longer generates levels (the game has used the fixed
// packs since Faz 3), so the generate request and its test were removed and
// the client tests below use hint requests instead.
describe('solver protocol', () => {
  it('answers hint requests with a verified hint', () => {
    const response = handleSolverRequest({ id: 2, kind: 'hint', state: createLevel(12) });
    expect(response).toMatchObject({ id: 2, kind: 'hint', result: { status: 'hint' } });
  });
});

describe('solver client (main-thread fallback, no Worker in tests)', () => {
  it('resolves requests', async () => {
    const client = new SolverClient();
    await expect(client.hint(createLevel(9))).resolves.toMatchObject({ status: 'hint' });
  });

  it('cancels pending work so an old result cannot reach a new game', async () => {
    const client = new SolverClient();
    const pending = client.hint(createLevel(9));
    client.cancelAll();
    await expect(pending).rejects.toBeInstanceOf(SolverCancelledError);
  });
});
