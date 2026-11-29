import { type FactSheet } from './facts.ts';
import { rate } from './rating-rules.ts';

// The median is what the rule rates; the lowest is set equal so these tests read simply.
const withToxicity = (medianMgPerL: number, results = 5): FactSheet => ({
  aquaticToxicity: { lowestMgPerL: medianMgPerL, medianMgPerL, results },
  sources: ['ecotox'],
});

describe('rate', () => {
  describe('from aquatic toxicity', () => {
    it.each([
      [0.01, 'high'],
      [0.5, 'high'],
      [5, 'moderate'],
      [50, 'low'],
    ])('rates %s mg/L as %s', (mgPerL, concern) => {
      expect(rate(withToxicity(mgPerL))).toMatchObject({ ok: true, concern });
    });

    // 1 and 10 mg/L both belong to the moderate band.
    it.each([
      [0.999, 'high'],
      [1, 'moderate'],
      [10, 'moderate'],
      [10.001, 'low'],
    ])('rates the boundary value %s mg/L as %s', (mgPerL, concern) => {
      expect(rate(withToxicity(mgPerL))).toMatchObject({ ok: true, concern });
    });

    it('states the measured value in the reason', () => {
      expect(rate(withToxicity(0.25))).toMatchObject({ reason: expect.stringContaining('0.25 mg/L') });
    });
  });

  describe('which number decides', () => {
    it('rates from the median result, not the lowest one', () => {
      const facts: FactSheet = {
        aquaticToxicity: { lowestMgPerL: 0.001, medianMgPerL: 50, results: 20 },
        sources: ['ecotox'],
      };
      expect(rate(facts)).toMatchObject({ ok: true, concern: 'low' });
    });

    it('needs at least 3 results, so a rating never rests on one or two tests', () => {
      expect(rate(withToxicity(0.5, 2))).toEqual({ ok: false, reason: 'no_data' });
      expect(rate(withToxicity(0.5, 3))).toMatchObject({ ok: true, concern: 'high' });
    });

    it('reports no data when the median or the result count is missing', () => {
      const noMedian: FactSheet = { aquaticToxicity: { lowestMgPerL: 0.5, results: 9 }, sources: [] };
      const noCount: FactSheet = { aquaticToxicity: { lowestMgPerL: 0.5, medianMgPerL: 0.5 }, sources: [] };
      expect(rate(noMedian)).toEqual({ ok: false, reason: 'no_data' });
      expect(rate(noCount)).toEqual({ ok: false, reason: 'no_data' });
    });

    it('says how many results the median comes from', () => {
      expect(rate(withToxicity(2, 7))).toMatchObject({ reason: expect.stringContaining('7 results') });
    });

    it('still applies a regulation match when there are too few results to rate from', () => {
      const facts: FactSheet = {
        ...withToxicity(500, 1),
        regulations: [{ region: 'Hawaii', summary: 'Banned.' }],
      };
      expect(rate(facts)).toMatchObject({ ok: true, concern: 'high' });
    });
  });

  describe('with nothing to rate from', () => {
    it('reports no data for an empty fact sheet', () => {
      expect(rate({ sources: [] })).toEqual({ ok: false, reason: 'no_data' });
    });

    it('reports no data when sources only gave a name and functions', () => {
      const facts: FactSheet = {
        officialName: 'Niacinamide',
        cosmeticFunctions: ['SKIN CONDITIONING'],
        sources: ['pubchem', 'cosing'],
      };
      expect(rate(facts)).toEqual({ ok: false, reason: 'no_data' });
    });

    // A value that can't be a real measurement must not turn into a confident rating.
    it.each([
      ['NaN', Number.NaN],
      ['Infinity', Number.POSITIVE_INFINITY],
      ['zero', 0],
      ['negative', -3],
    ])('treats a %s toxicity value as no data', (_label, value) => {
      expect(rate(withToxicity(value))).toEqual({ ok: false, reason: 'no_data' });
    });

    it('still applies a regulation match when the toxicity value is unusable', () => {
      const facts: FactSheet = {
        ...withToxicity(Number.NaN),
        regulations: [{ region: 'Palau', summary: 'Banned.' }],
      };
      expect(rate(facts)).toMatchObject({ ok: true, concern: 'high' });
    });
  });

  describe('with a regulation match', () => {
    const hawaii = { region: 'Hawaii', summary: 'Sale of sunscreens containing it is banned.' };

    it('forces high even when the toxicity data says low', () => {
      const facts: FactSheet = { ...withToxicity(500), regulations: [hawaii], sources: ['ecotox', 'regulations'] };
      expect(rate(facts)).toMatchObject({ ok: true, concern: 'high' });
    });

    it('rates high when there is a regulation match and no toxicity data', () => {
      expect(rate({ regulations: [hawaii], sources: ['regulations'] })).toMatchObject({
        ok: true,
        concern: 'high',
      });
    });

    it('names the region in the reason', () => {
      expect(rate({ regulations: [hawaii], sources: ['regulations'] })).toMatchObject({
        reason: expect.stringContaining('Hawaii'),
      });
    });

    it('is not a regulation match when the list is empty', () => {
      expect(rate({ ...withToxicity(500), regulations: [] })).toMatchObject({ concern: 'low' });
    });
  });
});
