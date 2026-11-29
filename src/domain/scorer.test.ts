import { scoreIngredients } from './scorer';
import type { Concern, RatedIngredient } from './types';

interface Spec {
  concern: Concern;
  position?: number;
  percent?: number;
  estimated?: boolean;
}

/** Builds rated ingredients. Position defaults to the array index, like a real label. */
function rated(...specs: (Concern | Spec)[]): RatedIngredient[] {
  return specs.map((spec, i) => {
    const {
      concern,
      position = i,
      percent,
      estimated,
    } = typeof spec === 'string' ? ({ concern: spec } as Spec) : spec;
    return {
      kind: 'inactive',
      position,
      ...(percent !== undefined && { percent }),
      ingredient: {
        id: `i${i}`,
        name: `Ingredient ${i}`,
        aliases: [],
        kind: 'inactive',
        purpose: '',
        concern,
        seaGroups: [],
        note: '',
        ...(estimated && { estimated }),
      },
    };
  });
}

/** The score of a label with a single recognised ingredient at a given place. */
const scoreAt = (concern: Concern, position: number, percent?: number) =>
  scoreIngredients(rated({ concern, position, percent }), position + 1).score as number;

const repeat = (concern: Concern, n: number): Concern[] => Array<Concern>(n).fill(concern);
const score = (items: RatedIngredient[]) => scoreIngredients(items, items.length);

describe('scoreIngredients', () => {
  it('gives 100 when everything recognised is low concern', () => {
    const result = score(rated('low', 'low', 'low'));
    expect(result.score).toBe(100);
    expect(result.tier).toBe('good');
  });

  it('takes the full 30 off a high-concern first ingredient and 10 off a moderate one', () => {
    expect(scoreAt('high', 0)).toBe(70);
    expect(scoreAt('moderate', 0)).toBe(90);
  });

  it('never goes below zero', () => {
    const result = score(rated(...repeat('high', 12)));
    expect(result.score).toBe(0);
    expect(result.tier).toBe('upset');
  });

  describe('position weighting', () => {
    it('counts a high-concern ingredient less the further down the label it is', () => {
      const scores = [0, 1, 3, 6, 10, 20].map((p) => scoreAt('high', p));
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeGreaterThan(scores[i - 1]);
      }
    });

    it('stops shrinking so a trace ingredient still costs something', () => {
      expect(scoreAt('high', 60)).toBeLessThan(100);
      expect(scoreAt('high', 60)).toBe(scoreAt('high', 200));
    });

    it('lets a main ingredient outweigh a trace one of the same concern', () => {
      const main = score(rated('high', ...repeat('low', 14))).score as number;
      const trace = score(rated(...repeat('low', 14), 'high')).score as number;
      expect(main).toBeLessThan(trace);
    });

    it('uses label position, not the order the ingredients are passed in', () => {
      const [first, last] = rated(
        { concern: 'high', position: 0 },
        { concern: 'high', position: 9 },
      );
      expect(score([last, first]).score).toBe(score([first, last]).score);
    });

    it('counts a gap left by an unrecognised name', () => {
      const close = scoreIngredients(rated({ concern: 'high', position: 1 }), 2).score as number;
      const far = scoreIngredients(rated({ concern: 'high', position: 4 }), 5).score as number;
      expect(far).toBeGreaterThan(close);
    });
  });

  describe('stated percentages', () => {
    it('treat a 5% or larger ingredient as fully significant wherever it sits', () => {
      expect(scoreAt('high', 15, 6)).toBe(scoreAt('high', 0));
      expect(scoreAt('high', 15, 6)).toBe(70);
    });

    it('count a tiny percentage less than a first-place ingredient', () => {
      expect(scoreAt('high', 0, 0.5)).toBeGreaterThan(scoreAt('high', 0));
    });

    it('count more as the percentage grows', () => {
      const scores = [1, 2, 3, 4].map((pct) => scoreAt('moderate', 0, pct));
      for (let i = 1; i < scores.length; i++) {
        expect(scores[i]).toBeLessThan(scores[i - 1]);
      }
    });

    it('still count something at a very small percentage', () => {
      expect(scoreAt('high', 0, 0.001)).toBeLessThan(100);
    });

    it('win over position, so a stated figure beats where the name happens to sit', () => {
      expect(scoreAt('high', 0, 0.5)).toBeGreaterThan(scoreAt('high', 5));
    });
  });

  describe('tiers', () => {
    it('is good from 75 up', () => {
      expect(score(rated('moderate', 'moderate'))).toMatchObject({ score: 81, tier: 'good' });
    });

    it('is worried from 45 to 74', () => {
      const result = score(rated('high', 'moderate'));
      expect(result.score).toBeGreaterThanOrEqual(45);
      expect(result.score).toBeLessThan(75);
      expect(result.tier).toBe('worried');
    });

    it('is upset below 45', () => {
      const result = score(rated(...repeat('high', 6)));
      expect(result.score).toBeLessThan(45);
      expect(result.tier).toBe('upset');
    });
  });

  it('counts ingredients by concern level, ignoring position and percent', () => {
    const result = score(
      rated('high', 'moderate', { concern: 'moderate', percent: 0.1 }, 'low', 'low', 'low'),
    );
    expect(result.counts).toEqual({ high: 1, moderate: 2, low: 3 });
  });

  it('has a verdict that matches the tier', () => {
    expect(score(rated('low')).verdict).toBe('Looks ocean-friendlier');
    expect(score(rated('high', 'moderate')).verdict).toBe('Some ingredients of concern');
    expect(score(rated(...repeat('high', 6))).verdict).toBe('Several ingredients of high concern');
  });

  describe('coverage', () => {
    it('is the recognised ingredients out of the whole label', () => {
      const result = scoreIngredients(rated('low', 'moderate'), 5);
      expect(result.coverage).toEqual({ rated: 2, total: 5, estimated: 0 });
    });

    it('counts how many ratings are estimates', () => {
      const result = scoreIngredients(
        rated('low', { concern: 'moderate', estimated: true }, { concern: 'low', estimated: true }),
        4,
      );
      expect(result.coverage).toEqual({ rated: 3, total: 4, estimated: 2 });
    });

    it('does not let unrecognised names change the score', () => {
      const items = rated('high', 'low');
      expect(scoreIngredients(items, 2).score).toBe(scoreIngredients(items, 9).score);
    });
  });

  describe('when nothing was recognised', () => {
    it('gives no score and no tier instead of a perfect 100', () => {
      const result = scoreIngredients([], 3);
      expect(result.score).toBeNull();
      expect(result.tier).toBeNull();
      expect(result.counts).toEqual({ high: 0, moderate: 0, low: 0 });
    });

    it('still reports that none of the label was rated', () => {
      expect(scoreIngredients([], 3).coverage).toEqual({ rated: 0, total: 3, estimated: 0 });
    });

    it('says so in the verdict', () => {
      expect(scoreIngredients([], 0).verdict).toMatch(/don.t recogni[sz]e/i);
    });
  });
});
