import { describe, expect, it } from 'vitest';
import { readLocalLeaderboard, saveLocalLeaderboardEntry, LOCAL_LEADERBOARD_KEY } from './localLeaderboard';

const createStorage = () => {
  const data = new Map<string, string>();
  return {
    getItem: (key: string) => data.get(key) ?? null,
    setItem: (key: string, value: string) => data.set(key, value),
  };
};

describe('local leaderboard', () => {
  it('saves and sorts local scores', () => {
    const storage = createStorage();

    saveLocalLeaderboardEntry(storage, { playerId: 'a', name: 'A', level: 2, stars: 1, moves: 30 });
    saveLocalLeaderboardEntry(storage, { playerId: 'b', name: 'B', level: 4, stars: 3, moves: 20 });

    expect(readLocalLeaderboard(storage).map(entry => entry.name)).toEqual(['B', 'A']);
  });

  it('keeps the best score for the same player', () => {
    const storage = createStorage();

    saveLocalLeaderboardEntry(storage, { playerId: 'a', name: 'A', level: 5, stars: 3, moves: 10 });
    saveLocalLeaderboardEntry(storage, { playerId: 'a', name: 'A lower', level: 1, stars: 1, moves: 80 });

    const entries = readLocalLeaderboard(storage);
    expect(entries).toHaveLength(1);
    expect(entries[0].name).toBe('A');
  });

  it('ignores broken stored data', () => {
    const storage = createStorage();
    storage.setItem(LOCAL_LEADERBOARD_KEY, '{bad');

    expect(readLocalLeaderboard(storage)).toEqual([]);
  });

  it('never injects entries that were not saved on this device', () => {
    const storage = createStorage();

    saveLocalLeaderboardEntry(storage, { playerId: 'a', name: 'A', level: 3, stars: 2, moves: 25 });

    expect(readLocalLeaderboard(storage).map(entry => entry.id)).toEqual(['a']);
  });
});
