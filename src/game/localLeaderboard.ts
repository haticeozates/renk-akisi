import { calculateLeaderboardScore } from './leaderboardScore';

export const LOCAL_LEADERBOARD_KEY = 'renk-akisi-local-leaderboard';

// Records are kept only on this device; there is no remote leaderboard.
export interface LocalRecordEntry {
  id?: string;
  name: string;
  score: number;
  level: number;
  stars: number;
  moves: number;
}

type LeaderboardStorage = Pick<Storage, 'getItem' | 'setItem'>;

export interface LocalScoreInput {
  playerId: string;
  name: string;
  level: number;
  stars: number;
  moves: number;
}

const sanitizeEntry = (entry: Partial<LocalRecordEntry>): LocalRecordEntry | null => {
  const score = Number(entry.score);
  const level = Number(entry.level);
  const stars = Number(entry.stars);
  const moves = Number(entry.moves);
  const name = typeof entry.name === 'string' && entry.name.trim() ? entry.name.trim().slice(0, 18) : 'User';

  if (![score, level, stars, moves].every(Number.isFinite)) return null;

  return {
    id: typeof entry.id === 'string' ? entry.id : undefined,
    name,
    score: Math.max(0, Math.floor(score)),
    level: Math.max(0, Math.floor(level)),
    stars: Math.max(0, Math.min(3, Math.floor(stars))),
    moves: Math.max(0, Math.floor(moves)),
  };
};

export const readLocalLeaderboard = (storage: LeaderboardStorage): LocalRecordEntry[] => {
  try {
    const parsed = JSON.parse(storage.getItem(LOCAL_LEADERBOARD_KEY) || '[]');
    if (!Array.isArray(parsed)) return [];

    return parsed
      .map(item => sanitizeEntry(item))
      .filter((item): item is LocalRecordEntry => item !== null)
      .sort((a, b) => b.score - a.score)
      .slice(0, 10);
  } catch {
    return [];
  }
};

export const sanitizeLocalRecords = (value: unknown): LocalRecordEntry[] => {
  if (!Array.isArray(value)) return [];
  return value
    .map(item => (item && typeof item === 'object' ? sanitizeEntry(item as Partial<LocalRecordEntry>) : null))
    .filter((item): item is LocalRecordEntry => item !== null)
    .sort((a, b) => b.score - a.score)
    .slice(0, 10);
};

/** Pure version: returns the new record list without touching storage. */
export const addLocalRecord = (current: LocalRecordEntry[], input: LocalScoreInput): LocalRecordEntry[] => {
  const score = calculateLeaderboardScore(input);
  const nextEntry: LocalRecordEntry = {
    id: input.playerId,
    name: input.name.trim().slice(0, 18) || 'User',
    score,
    level: Math.max(0, Math.floor(input.level)),
    stars: Math.max(0, Math.min(3, Math.floor(input.stars))),
    moves: Math.max(0, Math.floor(input.moves)),
  };
  const existing = current.find(entry => entry.id === input.playerId);
  if (existing && existing.score >= score) return current;
  const withoutExisting = current.filter(entry => entry.id !== input.playerId);
  return [nextEntry, ...withoutExisting].sort((a, b) => b.score - a.score).slice(0, 10);
};

export const saveLocalLeaderboardEntry = (
  storage: LeaderboardStorage,
  input: LocalScoreInput,
): LocalRecordEntry[] => {
  const entries = addLocalRecord(readLocalLeaderboard(storage), input);
  storage.setItem(LOCAL_LEADERBOARD_KEY, JSON.stringify(entries));
  return entries;
};
