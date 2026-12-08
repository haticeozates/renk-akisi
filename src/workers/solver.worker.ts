import { handleSolverRequest, type SolverRequest } from '../services/solverProtocol';

// Runs hint and dead-end search off the main thread.
const scope = self as unknown as {
  onmessage: ((event: MessageEvent<SolverRequest>) => void) | null;
  postMessage: (message: unknown) => void;
};

scope.onmessage = (event) => {
  scope.postMessage(handleSolverRequest(event.data));
};
