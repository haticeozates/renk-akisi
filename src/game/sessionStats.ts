export interface SessionStats {
  moves: number;
}

export const createEmptySessionStats = (): SessionStats => ({ moves: 0 });

export const serializeSessionStats = (stats: SessionStats) => JSON.stringify({
  moves: Math.max(0, Math.floor(stats.moves)),
});

export const deserializeSessionStats = (value: string | null): SessionStats => {
  if (!value) return createEmptySessionStats();

  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) {
      return createEmptySessionStats();
    }

    const moves = (parsed as Partial<SessionStats>).moves;
    if (typeof moves !== 'number' || !Number.isInteger(moves) || moves < 0) {
      return createEmptySessionStats();
    }

    return { moves };
  } catch {
    return createEmptySessionStats();
  }
};
