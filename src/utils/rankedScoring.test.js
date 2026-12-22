import { RANKED_TIERS, getRankedPointsForTier, previewRankedMatchPoints } from './rankedScoring';

describe('frontend rankedScoring utilities', () => {
  test('returns exact points per win for every Ranked tier', () => {
    const expected = {
      Bronze: 0,
      Silver: 10,
      Gold: 13,
      Diamond: 18,
      Mythic: 25,
      Legendary: 38,
      Masters: 50,
      Pro: 70
    };
    RANKED_TIERS.forEach((entry) => {
      expect(getRankedPointsForTier(entry.tier)).toBe(expected[entry.tier]);
    });
    expect(getRankedPointsForTier('Mythic III')).toBe(25);
    expect(getRankedPointsForTier('Legendary II')).toBe(38);
  });

  test('awards 0 points for losses and Bronze wins', () => {
    expect(previewRankedMatchPoints('Bronze', 'Win')).toBe(0);
    expect(previewRankedMatchPoints('Masters', 'Loss')).toBe(0);
    expect(previewRankedMatchPoints('Pro', 'defeat')).toBe(0);
    expect(previewRankedMatchPoints('Pro', 'Win')).toBe(70);
  });
});
