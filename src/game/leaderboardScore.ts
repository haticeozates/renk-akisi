export interface LeaderboardScoreInput {
  level: number;
  stars: number;
  moves: number;
}

export const calculateLeaderboardScore = ({ level, stars, moves }: LeaderboardScoreInput) => {
  const safeLevel = Math.max(0, Math.floor(Number.isFinite(level) ? level : 0));
  const safeStars = Math.max(0, Math.min(3, Math.floor(Number.isFinite(stars) ? stars : 0)));
  const safeMoves = Math.max(0, Math.floor(Number.isFinite(moves) ? moves : 0));
  const moveBonus = Math.max(0, 999 - safeMoves);

  return safeLevel * 10_000 + safeStars * 1_000 + moveBonus;
};

export const shouldReplaceLeaderboardEntry = (
  currentScore: number | null | undefined,
  nextScore: number,
) => currentScore == null || nextScore > currentScore;
