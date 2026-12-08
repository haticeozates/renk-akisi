import { describe, expect, it } from 'vitest';
import { getPlayerRank } from './playerRank';

describe('player rank', () => {
  it('starts new players at the first rank', () => {
    expect(getPlayerRank(0)).toMatchObject({
      title: 'Damla',
      nextTitle: 'Akışçı',
      remaining: 5,
      percent: 0,
    });
  });

  it('progresses toward the next rank', () => {
    expect(getPlayerRank(10)).toMatchObject({
      title: 'Akışçı',
      nextTitle: 'Tüp Ustası',
      remaining: 5,
      percent: 50,
    });
  });

  it('caps completed players at the final rank', () => {
    expect(getPlayerRank(80)).toMatchObject({
      title: 'Akış Efsanesi',
      nextTitle: null,
      percent: 100,
    });
  });
});
