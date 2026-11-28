import { scoreIngredients } from './scorer';
import type { Concern, RatedIngredient } from './types';

function rated(...concerns: Concern[]): RatedIngredient[] {
  return concerns.map((concern, i) => ({
    kind: 'inactive',
    ingredient: {
      id: `i${i}`,
      name: `Ingredient ${i}`,
      aliases: [],
      kind: 'inactive',
      purpose: '',
      concern,
      seaGroups: [],
      note: '',
    },
  }));
}

const repeat = (concern: Concern, n: number): Concern[] => Array<Concern>(n).fill(concern);

describe('scoreIngredients', () => {
  it('gives 100 when everything recognised is low concern', () => {
    const result = scoreIngredients(rated('low', 'low', 'low'));
    expect(result.score).toBe(100);
    expect(result.tier).toBe('good');
  });

  it('takes 22 off per high-concern ingredient and 8 per moderate one', () => {
    expect(scoreIngredients(rated('high')).score).toBe(78);
    expect(scoreIngredients(rated('moderate')).score).toBe(92);
    expect(scoreIngredients(rated('high', 'moderate', 'low')).score).toBe(70);
  });

  it('never goes below zero', () => {
    const result = scoreIngredients(rated(...repeat('high', 6)));
    expect(result.score).toBe(0);
    expect(result.tier).toBe('upset');
  });

  describe('tiers', () => {
    it('is good from 75 up', () => {
      expect(scoreIngredients(rated(...repeat('moderate', 3)))).toMatchObject({
        score: 76,
        tier: 'good',
      });
    });

    it('is worried from 45 to 74', () => {
      expect(scoreIngredients(rated(...repeat('moderate', 4)))).toMatchObject({
        score: 68,
        tier: 'worried',
      });
      expect(scoreIngredients(rated('high', ...repeat('moderate', 4)))).toMatchObject({
        score: 46,
        tier: 'worried',
      });
    });

    it('is upset below 45', () => {
      expect(scoreIngredients(rated(...repeat('moderate', 7)))).toMatchObject({
        score: 44,
        tier: 'upset',
      });
    });
  });

  it('counts ingredients by concern level', () => {
    const result = scoreIngredients(rated('high', 'moderate', 'moderate', 'low', 'low', 'low'));
    expect(result.counts).toEqual({ high: 1, moderate: 2, low: 3 });
  });

  it('has a verdict that matches the tier', () => {
    expect(scoreIngredients(rated('low')).verdict).toBe('Looks ocean-friendlier');
    expect(scoreIngredients(rated(...repeat('moderate', 4))).verdict).toBe(
      'Some ingredients of concern',
    );
    expect(scoreIngredients(rated(...repeat('high', 3))).verdict).toBe(
      'Several ingredients of high concern',
    );
  });

  describe('when nothing was recognised', () => {
    it('gives no score and no tier instead of a perfect 100', () => {
      const result = scoreIngredients([]);
      expect(result.score).toBeNull();
      expect(result.tier).toBeNull();
      expect(result.counts).toEqual({ high: 0, moderate: 0, low: 0 });
    });

    it('says so in the verdict', () => {
      expect(scoreIngredients([]).verdict).toMatch(/don.t recogni[sz]e/i);
    });
  });
});
