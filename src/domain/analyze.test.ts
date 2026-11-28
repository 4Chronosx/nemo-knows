import { SAMPLE_LABELS } from '../data/samples';
import { analyzeLabel } from './analyze';

const [sunscreenA, sunscreenB, scrub] = SAMPLE_LABELS;
const ids = (text: string) => analyzeLabel(text).rated.map((r) => r.ingredient.id);

describe('analyzeLabel', () => {
  describe('sample labels', () => {
    it('rates the chemical sunscreen as upsetting', () => {
      const result = analyzeLabel(sunscreenA.ingredients, sunscreenA.name);
      expect(result.productName).toBe(sunscreenA.name);
      expect(result.counts).toEqual({ high: 2, moderate: 6, low: 4 });
      expect(result.score).toBe(8);
      expect(result.tier).toBe('upset');
      expect(result.unknown).toEqual([]);
      expect(result.isEmpty).toBe(false);
    });

    it('rates the mineral sunscreen as good', () => {
      const result = analyzeLabel(sunscreenB.ingredients);
      expect(result.counts).toEqual({ high: 0, moderate: 0, low: 8 });
      expect(result.score).toBe(100);
      expect(result.tier).toBe('good');
      expect(result.unknown).toEqual([]);
    });

    it('rates the scrub body wash as upsetting', () => {
      const result = analyzeLabel(scrub.ingredients);
      expect(result.counts).toEqual({ high: 2, moderate: 4, low: 3 });
      expect(result.score).toBe(24);
      expect(result.tier).toBe('upset');
    });
  });

  it('lists the most concerning ingredients first, keeping label order within a level', () => {
    expect(ids('Water, Fragrance, Triclosan, Glycerin, EDTA, Polyethylene')).toEqual([
      'triclosan',
      'microplastic',
      'fragrance',
      'edta',
      'water',
      'glycerin',
    ]);
  });

  it('reports names it does not recognise, without scoring them', () => {
    const result = analyzeLabel('Water, Hyaluronic Acid, Glycerin, Niacinamide');
    expect(result.unknown).toEqual(['Hyaluronic Acid', 'Niacinamide']);
    expect(result.counts).toEqual({ high: 0, moderate: 0, low: 2 });
    expect(result.score).toBe(100);
  });

  it('counts two names for the same ingredient once', () => {
    expect(ids('Octinoxate, Ethylhexyl Methoxycinnamate, Fragrance, Parfum')).toEqual([
      'octinoxate',
      'fragrance',
    ]);
  });

  it('carries the stated percentage', () => {
    const [first] = analyzeLabel('Oxybenzone 6%, Water').rated;
    expect(first.percent).toBe(6);
  });

  describe('active and inactive', () => {
    it('uses the label section when the label has one', () => {
      const result = analyzeLabel('Active ingredients: Zinc Oxide. Inactive ingredients: Water');
      expect(result.rated.map((r) => [r.ingredient.id, r.kind])).toEqual([
        ['zinc', 'active'],
        ['water', 'inactive'],
      ]);
    });

    it('falls back to the database tag when the label has no sections', () => {
      const result = analyzeLabel('Zinc Oxide, Water');
      expect(result.rated.map((r) => r.kind)).toEqual(['active', 'inactive']);
    });
  });

  describe('nothing to analyse', () => {
    it.each(['', '   ', '\n\n', 'Ingredients:', ', ; ,'])('flags %j as empty', (text) => {
      const result = analyzeLabel(text);
      expect(result.isEmpty).toBe(true);
      expect(result.score).toBeNull();
      expect(result.rated).toEqual([]);
      expect(result.unknown).toEqual([]);
    });

    it('is not empty when only unknown names are given, but has no score', () => {
      const result = analyzeLabel('Hyaluronic Acid');
      expect(result.isEmpty).toBe(false);
      expect(result.score).toBeNull();
      expect(result.tier).toBeNull();
      expect(result.unknown).toEqual(['Hyaluronic Acid']);
    });
  });
});
