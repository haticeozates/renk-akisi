/**
 * Blocks board input while a pour animation plays. It is a plain object read
 * synchronously, so a burst of taps that arrives before React re-renders is
 * still rejected: one pour at a time, no queued or doubled moves.
 */
export interface InputGate {
  /** True when input is accepted at `now` (ms). */
  isOpen: (now: number) => boolean;
  /** Closes the gate until `now + ms`. */
  holdFor: (now: number, ms: number) => void;
  /** Opens the gate at once (undo, restart, leaving the level). */
  release: () => void;
}

export const createInputGate = (): InputGate => {
  let closedUntil = 0;
  return {
    isOpen: now => now >= closedUntil,
    holdFor: (now, ms) => {
      closedUntil = Math.max(closedUntil, now + Math.max(0, ms));
    },
    release: () => {
      closedUntil = 0;
    },
  };
};
