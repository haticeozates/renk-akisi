import { describe, expect, it } from 'vitest';
import { claimLevelReward, deserializeLevelRewards, getLevelReward, serializeLevelRewards } from './levelReward';

describe('level rewards', () => {
  it('scales rewards by star rating', () => {
    expect(getLevelReward(1)).toEqual({ hints: 0, undos: 0, tubes: 0 });
    expect(getLevelReward(2)).toEqual({ hints: 1, undos: 0, tubes: 0 });
    expect(getLevelReward(3)).toEqual({ hints: 1, undos: 1, tubes: 0 });
  });

  it('does not grant the same level reward twice', () => {
    const first = claimLevelReward({}, 4, 3);
    const second = claimLevelReward(first.claimed, 4, 3);

    expect(first.reward).toEqual({ hints: 1, undos: 1, tubes: 0 });
    expect(first.claimed[4]).toBe(3);
    expect(second.reward).toEqual({ hints: 0, undos: 0, tubes: 0 });
    expect(second.claimed[4]).toBe(3);
  });

  it('grants only the upgrade difference when a better star rating is earned', () => {
    const first = claimLevelReward({}, 6, 2);
    const upgrade = claimLevelReward(first.claimed, 6, 3);

    expect(first.reward).toEqual({ hints: 1, undos: 0, tubes: 0 });
    expect(upgrade.reward).toEqual({ hints: 0, undos: 1, tubes: 0 });
    expect(upgrade.claimed[6]).toBe(3);
  });

  it('safely serializes and deserializes claimed reward stars', () => {
    const value = serializeLevelRewards({ 1: 3, 2: 2 });

    expect(deserializeLevelRewards(value)).toEqual({ 1: 3, 2: 2 });
    expect(deserializeLevelRewards('bad-json')).toEqual({});
  });
});
