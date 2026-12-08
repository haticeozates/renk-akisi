import type { BoosterReward } from '../game/levelReward';

export const rewardHasValue = (reward: BoosterReward) => reward.hints + reward.undos + reward.tubes > 0;

export const formatReward = (reward: BoosterReward) => {
  const parts = [
    reward.hints > 0 ? `+${reward.hints} ipucu` : '',
    reward.undos > 0 ? `+${reward.undos} geri alma` : '',
    reward.tubes > 0 ? `+${reward.tubes} ek tüp` : '',
  ].filter(Boolean);

  return parts.length > 0 ? parts.join(', ') : 'Yıldız yükseltince ödül açılır';
};
