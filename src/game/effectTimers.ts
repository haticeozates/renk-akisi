/*
 * Timers for purely visual effects (shake, celebration, unlock glow). They
 * belong to one board: when the level, the run or the screen changes they are
 * all cancelled, so an old animation can never touch a new board.
 */
export interface TimerApi {
  set: (action: () => void, ms: number) => number;
  clear: (id: number) => void;
}

const browserTimers: TimerApi = {
  set: (action, ms) => window.setTimeout(action, ms),
  clear: id => window.clearTimeout(id),
};

export const createEffectTimers = (api: TimerApi = browserTimers) => {
  const pending = new Set<number>();
  return {
    /** Runs `action` after `ms` unless the timers are cleared first. */
    later(action: () => void, ms: number) {
      const id = api.set(() => {
        pending.delete(id);
        action();
      }, ms);
      pending.add(id);
    },
    clearAll() {
      pending.forEach(id => api.clear(id));
      pending.clear();
    },
    get size() {
      return pending.size;
    },
  };
};

export type EffectTimers = ReturnType<typeof createEffectTimers>;
