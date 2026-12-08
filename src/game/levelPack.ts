import type { GameState, Move } from './waterSort';
import type { LevelMetrics } from './levelMetrics';

export type LevelTier = 'tutorial' | 'easy' | 'medium' | 'hard' | 'expert' | 'master';

export const TIER_LABELS: Record<LevelTier, string> = {
  tutorial: 'Öğretici',
  easy: 'Kolay',
  medium: 'Orta',
  hard: 'Zor',
  expert: 'Uzman',
  master: 'Usta',
};

/** Level ranges of the classic pack, as agreed for Faz 3. */
export const TIER_RANGES: Array<{ tier: LevelTier; from: number; to: number }> = [
  { tier: 'tutorial', from: 1, to: 5 },
  { tier: 'easy', from: 6, to: 20 },
  { tier: 'medium', from: 21, to: 40 },
  { tier: 'hard', from: 41, to: 60 },
  { tier: 'expert', from: 61, to: 80 },
  { tier: 'master', from: 81, to: 100 },
];

export const tierForLevel = (level: number): LevelTier => (
  TIER_RANGES.find(range => level >= range.from && level <= range.to)?.tier ?? 'master'
);

export interface StarThresholds {
  /** At most this many moves: 3 stars. */
  three: number;
  /** At most this many moves: 2 stars. Anything more still earns 1 star. */
  two: number;
}

/**
 * Thresholds from the proven shortest solution length L:
 * 3 stars up to L + max(1, round(0.1·L)), 2 stars up to L + max(3, round(0.35·L)).
 */
export const starThresholdsFor = (shortest: number): StarThresholds => ({
  three: shortest + Math.max(1, Math.round(shortest * 0.1)),
  two: shortest + Math.max(3, Math.round(shortest * 0.35)),
});

/** A finished level always earns at least one star; moves never end the game. */
export const starsForMoves = (moves: number, thresholds: StarThresholds) => {
  if (moves <= thresholds.three) return 3;
  if (moves <= thresholds.two) return 2;
  return 1;
};

export const STAR_LABELS: Record<number, string> = {
  3: 'Usta akış',
  2: 'Temiz çözüm',
  1: 'Tamamlandı',
};

/** Compact stored form: a solution is a list of [from, to] pairs. */
export interface StoredLevel {
  id: string;
  /** Id of the earlier board this level replaced, if any (Faz 4 tutorials). */
  replaces?: string;
  number: number;
  tier: LevelTier;
  board: string[][];
  /** Akış Kilidi: key colour per tube (null = no lock). Classic levels have none. */
  locks?: (string | null)[];
  capacity: number;
  solution: Array<[number, number]>;
  solutionMoves: number;
  /** True only when the search proved that no shorter solution exists. */
  solutionIsShortest: boolean;
  stars: StarThresholds;
  metrics: LevelMetrics;
  fingerprint: string;
}

export interface StoredPack {
  packId: string;
  formatVersion: number;
  levels: StoredLevel[];
}

export interface LevelDefinition extends Omit<StoredLevel, 'board' | 'solution'> {
  board: GameState;
  solution: Move[];
}
