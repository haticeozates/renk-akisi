export interface BoosterReward {
  hints: number;
  undos: number;
  tubes: number;
}

export type LevelRewardClaims = Record<number, number>;

const emptyReward = (): BoosterReward => ({ hints: 0, undos: 0, tubes: 0 });

export const getLevelReward = (stars: number): BoosterReward => {
  const safeStars = Math.max(0, Math.min(3, Math.floor(stars)));
  if (safeStars >= 3) return { hints: 1, undos: 1, tubes: 0 };
  if (safeStars >= 2) return { hints: 1, undos: 0, tubes: 0 };
  return emptyReward();
};

const subtractReward = (current: BoosterReward, previous: BoosterReward): BoosterReward => ({
  hints: Math.max(0, current.hints - previous.hints),
  undos: Math.max(0, current.undos - previous.undos),
  tubes: Math.max(0, current.tubes - previous.tubes),
});

export const claimLevelReward = (claims: LevelRewardClaims, level: number, stars: number) => {
  const safeLevel = Math.max(1, Math.floor(level));
  const safeStars = Math.max(0, Math.min(3, Math.floor(stars)));
  const previousStars = Math.max(0, claims[safeLevel] || 0);

  if (safeStars <= previousStars) {
    return {
      claimed: { ...claims, [safeLevel]: previousStars },
      reward: emptyReward(),
      upgraded: false,
    };
  }

  return {
    claimed: { ...claims, [safeLevel]: safeStars },
    reward: subtractReward(getLevelReward(safeStars), getLevelReward(previousStars)),
    upgraded: previousStars > 0,
  };
};

export const serializeLevelRewards = (claims: LevelRewardClaims) => JSON.stringify(claims);

export const deserializeLevelRewards = (value: string | null): LevelRewardClaims => {
  if (!value) return {};
  try {
    const parsed = JSON.parse(value);
    if (!parsed || typeof parsed !== 'object' || Array.isArray(parsed)) return {};

    return Object.fromEntries(
      Object.entries(parsed)
        .map(([level, stars]) => [Number(level), Number(stars)])
        .filter(([level, stars]) => Number.isInteger(level) && level > 0 && Number.isInteger(stars) && stars >= 0 && stars <= 3),
    );
  } catch {
    return {};
  }
};
