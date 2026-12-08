import { describe, expect, it, vi } from 'vitest';
import {
  createGuestPlayerName,
  getOrCreatePlayerName,
  resolveEditablePlayerName,
  getOrCreatePlayerId,
} from './playerIdentity';

const createMemoryStorage = (initial: Record<string, string> = {}) => {
  const values = new Map(Object.entries(initial));

  return {
    getItem: vi.fn((key: string) => values.get(key) ?? null),
    setItem: vi.fn((key: string, value: string) => {
      values.set(key, value);
    }),
  };
};

describe('player identity', () => {
  it('creates a readable guest name for leaderboard users', () => {
    expect(createGuestPlayerName(() => 0.33)).toMatch(/^User-[A-Z0-9]{6}$/);
  });

  it('persists a generated name on first entry', () => {
    const storage = createMemoryStorage();

    const name = getOrCreatePlayerName(storage, () => 0.56);

    expect(name).toMatch(/^User-[A-Z0-9]{6}$/);
    expect(storage.setItem).toHaveBeenCalledWith('renk-akisi-player-name', name);
  });

  it('keeps an existing edited name', () => {
    const storage = createMemoryStorage({ 'renk-akisi-player-name': 'Deniz' });

    expect(getOrCreatePlayerName(storage)).toBe('Deniz');
    expect(storage.setItem).not.toHaveBeenCalled();
  });

  it('falls back to the current name when the edit field is blank', () => {
    expect(resolveEditablePlayerName('   ', 'User-Z9Y8X7')).toBe('User-Z9Y8X7');
  });

  it('persists a stable anonymous player id for leaderboard documents', () => {
    const storage = createMemoryStorage();

    const id = getOrCreatePlayerId(storage, () => 0.2);

    expect(id).toMatch(/^player_[a-z0-9]{10}$/);
    expect(storage.setItem).toHaveBeenCalledWith('renk-akisi-player-id', id);
    expect(getOrCreatePlayerId(storage)).toBe(id);
  });
});
